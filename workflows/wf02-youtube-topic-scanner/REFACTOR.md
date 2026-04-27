# Refactor Spec: YouTube Topic Scanner v1 → v2

**Purpose:** This document is the complete specification of every code change needed to bring the current WF2 workflow.json to production grade. When Leo says "refactor wf02", I apply these changes and generate a new `workflow.json`.

**Read this file if:** you want to know *exactly* what's changing in the workflow code without reading n8n JSON. Everything is described in plain English + small code snippets.

**Current version:** 1.0 (internal L7AI use)
**Target version:** 2.0 (productized)
**Estimated implementation time:** 3-4 hours (my work, not yours)

---

## What we're changing, at a glance

Eleven discrete changes. I'll walk through each one and what it protects against.

---

## §1. Move all secrets to environment variables

### What's wrong now
In the current workflow, two secrets are pasted directly into Code nodes:
- `SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiI...'`
- `API_KEY = 'AIza...REDACTED'` (real key was hardcoded)

This means:
- Rotation requires editing the workflow in multiple places
- The workflow JSON cannot be safely committed to git
- If the workflow is exported and shared, the secrets leak
- Fails PRODUCTION.md → S1 and S2 (both P0)

### What we change
Every reference to the hardcoded value becomes:
```js
const SUPABASE_KEY = $env.SUPABASE_SERVICE_KEY;
const SUPABASE_URL = $env.SUPABASE_URL;
const API_KEY = $env.YOUTUBE_API_KEY;
```

The `.env.example` documents all three.

### What this protects against
- Leaked credentials if workflow export is shared
- Broken rotation when keys need updating
- Compliance failures on any security audit

---

## §2. Add kill switch check as the first node

### What's wrong now
The workflow immediately starts fetching topics and calling YouTube. If something's wrong (runaway, debugging, emergency stop), there's no way to halt it without editing n8n.

### What we add
A new Code node named `Kill Switch Check` placed BEFORE `Get Topics`:

```js
const SUPABASE_URL = $env.SUPABASE_URL;
const SUPABASE_KEY = $env.SUPABASE_SERVICE_KEY;
const WORKFLOW_ID = $env.WORKFLOW_ID || 'wf02-youtube-scanner';

const response = await this.helpers.httpRequest({
  method: 'GET',
  url: `${SUPABASE_URL}/rest/v1/workflow_kill_switch?workflow_id=eq.${WORKFLOW_ID}&select=enabled,reason`,
  headers: {
    'apikey': SUPABASE_KEY,
    'Authorization': `Bearer ${SUPABASE_KEY}`
  },
  timeout: 10000
});

if (!response || response.length === 0) {
  throw new Error(`KILL SWITCH NOT CONFIGURED: no row found for ${WORKFLOW_ID} in workflow_kill_switch`);
}

if (!response[0].enabled) {
  throw new Error(`KILL SWITCH ACTIVE: ${response[0].reason || 'disabled'}`);
}

return [{ json: { kill_switch_ok: true } }];
```

### What this protects against
- Runaway workflows that can't be stopped remotely
- Emergency situations where you need to halt all clients at once
- Testing scenarios where you want to temporarily disable

---

## §3. Add timeouts and retries to all HTTP calls

### What's wrong now
Current `this.helpers.httpRequest` calls have no `timeout` and no retry logic. A hanging YouTube API call blocks forever. A transient blip = workflow failure.

### What we change
Every HTTP call wrapped in a retry helper:

```js
async function httpWithRetry(options, retries = parseInt($env.HTTP_MAX_RETRIES || '3')) {
  const timeout = parseInt($env.HTTP_TIMEOUT_MS || '30000');

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await this.helpers.httpRequest({ ...options, timeout });
    } catch (err) {
      if (attempt === retries) throw err;
      // Don't retry 4xx errors (those won't fix themselves)
      if (err.response?.status >= 400 && err.response?.status < 500 && err.response?.status !== 429) throw err;
      // Exponential backoff with jitter
      const delay = Math.min(1000 * Math.pow(2, attempt - 1), 10000);
      const jitter = Math.random() * 300;
      await new Promise(r => setTimeout(r, delay + jitter));
    }
  }
}
```

Every call site changes from:
```js
const data = await this.helpers.httpRequest({ method: 'GET', url: '...' });
```
to:
```js
const data = await httpWithRetry.call(this, { method: 'GET', url: '...' });
```

### What this protects against
- Workflows hanging forever on slow APIs
- Single-blip failures that would have recovered on retry
- Rate limit responses (429) that retry with backoff
- Auth errors (401/403) that correctly fail-fast instead of wastefully retrying

---

## §4. Link the workflow to a global error workflow

### What's wrong now
`settings.errorWorkflow` is unset. When the workflow fails, the error disappears into execution history. No alerting.

### What we change
Two things:
1. In the workflow's Settings → Error Workflow, link to a shared workflow called `WF-Error-Handler`
2. Create `WF-Error-Handler` if it doesn't exist (one workflow for the whole framework)

The error handler receives the failed execution and routes an alert to `NOTIFICATION_CHANNEL`.

### What this protects against
- Silent failures nobody notices until weekly scans stop producing data
- Debugging sessions that start with "when did this break?" instead of "here's the error"

---

## §5. Add dead-letter queue for failed topics

### What's wrong now
If 1 of 50 topics fails (e.g., topic keyword contains invalid characters), the error is pushed to an array and returned — but nothing tracks it over time. Same topic fails next week, same silent handling.

### What we add
A `workflow_dead_letter_queue` table:
```sql
CREATE TABLE workflow_dead_letter_queue (
  id SERIAL PRIMARY KEY,
  workflow_id TEXT NOT NULL,
  item_reference TEXT,         -- e.g., topic_id or keyword
  error_message TEXT,
  error_details JSONB,
  first_failed_at TIMESTAMPTZ,
  last_failed_at TIMESTAMPTZ,
  fail_count INTEGER DEFAULT 1,
  resolved_at TIMESTAMPTZ,
  resolved_notes TEXT
);
```

When a topic fails, insert or increment:
```js
await this.helpers.httpRequest({
  method: 'POST',
  url: `${SUPABASE_URL}/rest/v1/workflow_dead_letter_queue`,
  headers: { ...sbHeaders, 'Prefer': 'resolution=merge-duplicates' },
  body: {
    workflow_id: 'wf02-youtube-scanner',
    item_reference: `topic:${topic.id}`,
    error_message: err.message,
    error_details: { topic: topic.keyword, api_response: err.response?.data },
    first_failed_at: new Date().toISOString(),
    last_failed_at: new Date().toISOString()
  }
});
```

### What this protects against
- Silently failing topics nobody notices
- Persistent bugs that hit the same data week after week
- Inability to retry failed items later

---

## §6. Add YouTube quota tracking

### What's wrong now
YouTube allocates 10,000 units/day across ALL tools using the same Google Cloud project. Without tracking, a runaway could exhaust quota in minutes, breaking other workflows.

### What we add
Every YouTube call debits a counter in the `rate_limit_log` table with a `cost` column:
```sql
ALTER TABLE rate_limit_log ADD COLUMN IF NOT EXISTS cost INTEGER DEFAULT 1;
```

Before every YouTube call:
```js
async function checkQuota() {
  const dailyLimit = parseInt($env.YOUTUBE_DAILY_QUOTA || '8000');
  const today = new Date().toISOString().slice(0, 10);

  const response = await httpWithRetry.call(this, {
    method: 'GET',
    url: `${SUPABASE_URL}/rest/v1/rpc/quota_used_today`,
    body: { workflow_id: 'wf02-youtube-scanner', day: today }
  });

  if (response.total >= dailyLimit) {
    throw new Error(`YOUTUBE QUOTA EXCEEDED: ${response.total}/${dailyLimit} units used today`);
  }
}

// Call checkQuota() at the start of every YouTube call
// After the call, log the cost:
await logQuotaUse(SEARCH_UNITS); // search.list = 100 units
```

### What this protects against
- Runaway scans burning all daily quota in minutes
- Breaking other unrelated workflows that share the same YouTube project
- Silent quota exhaustion you only discover when next week's scan fails

---

## §7. Add batch size sanity check

### What's wrong now
The workflow iterates `active` topics with no upper limit. If someone fat-fingers an INSERT and adds 10,000 topics, the workflow tries to process all of them — burning quota, burning time, burning API calls.

### What we add
After `Get Topics`, a validation step:

```js
const MAX = parseInt($env.MAX_TOPICS_PER_RUN || '50');
const topics = items.map(i => i.json);

if (topics.length === 0) {
  console.log('[WF2] No active topics found — exiting');
  return [];
}

if (topics.length > MAX * 2) {
  // Alert and exit — something is clearly wrong
  throw new Error(`TOPIC COUNT ANOMALY: ${topics.length} active topics (expected <= ${MAX * 2}). Investigate for bulk insert bug.`);
}

// Soft cap: process MAX, defer the rest to the next run
const toProcess = topics.slice(0, MAX);
const deferred = topics.length - MAX;

if (deferred > 0) {
  console.log(`[WF2] Processing ${MAX}/${topics.length}, ${deferred} deferred to next run`);
}

return toProcess.map(t => ({ json: t }));
```

### What this protects against
- Runaway processing when upstream data grows unexpectedly
- Fat-finger inserts that multiply data volume
- Slow workflows that used to run in 2 min and now run in 2 hours

---

## §8. Add circuit breaker

### What's wrong now
If YouTube is down, the workflow retries every topic 3 times, burns quota, fails all of them, and sends 50 alerts. No circuit.

### What we add
Before each YouTube call, check a circuit breaker:

```js
async function checkCircuit() {
  const threshold = parseInt($env.CIRCUIT_BREAKER_THRESHOLD || '5');
  const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();

  const { data: breaker } = await httpWithRetry.call(this, {
    method: 'GET',
    url: `${SUPABASE_URL}/rest/v1/circuit_breakers?workflow_id=eq.wf02-youtube-scanner`,
    ...
  });

  if (breaker?.[0]?.open_until && new Date(breaker[0].open_until) > new Date()) {
    throw new Error(`CIRCUIT BREAKER OPEN until ${breaker[0].open_until}`);
  }

  const { data: errors } = await httpWithRetry.call(this, {
    method: 'GET',
    url: `${SUPABASE_URL}/rest/v1/workflow_errors?workflow_id=eq.wf02-youtube-scanner&created_at=gt.${fiveMinAgo}&select=id`,
    ...
  });

  if (errors.length >= threshold) {
    // Trip the breaker
    const cooldownMin = parseInt($env.CIRCUIT_BREAKER_COOLDOWN_MINUTES || '30');
    await httpWithRetry.call(this, {
      method: 'POST',
      url: `${SUPABASE_URL}/rest/v1/circuit_breakers`,
      body: {
        workflow_id: 'wf02-youtube-scanner',
        open_until: new Date(Date.now() + cooldownMin * 60 * 1000).toISOString(),
        reason: `${errors.length} errors in 5min`
      }
    });
    throw new Error(`CIRCUIT BREAKER TRIPPED: ${errors.length} errors in 5min — cooling down ${cooldownMin}min`);
  }
}
```

### What this protects against
- Cascading failures when YouTube is down
- Wasted quota calling a broken API
- Alert spam from 50 failed topics

---

## §9. Add dry-run mode

### What's wrong now
Testing requires either:
- A real test topic + burning quota
- Or editing the workflow to mock things

Both are painful.

### What we add
A `DRY_RUN` env var:

```js
const DRY_RUN = $env.DRY_RUN === 'true';

if (DRY_RUN) {
  console.log(`[WF2] DRY RUN: fetching topic "${topic.keyword}" — skipping YouTube API`);
  // Return fake data that passes through the rest of the workflow
  return mockYouTubeResponse(topic);
} else {
  return await httpWithRetry.call(this, { /* real call */ });
}
```

### What this protects against
- Burning real quota during testing
- Fear of running workflows in dev

---

## §10. Structured logging + error context

### What's wrong now
`console.log` messages are strings. Errors have only `.message`. Debugging a week-old failure is painful.

### What we change
Every log becomes a structured object:
```js
console.log(JSON.stringify({
  workflow: 'wf02-youtube-scanner',
  execution_id: $execution.id,
  level: 'info',
  stage: 'fetch_videos',
  topic_id: topic.id,
  topic_keyword: topic.keyword,
  videos_found: videos.length,
  timestamp: new Date().toISOString()
}));
```

Every error captures full context:
```js
throw Object.assign(new Error(errorMsg), {
  workflow: 'wf02-youtube-scanner',
  execution_id: $execution.id,
  stage: 'fetch_videos',
  topic_id: topic.id,
  topic_keyword: topic.keyword,
  api_response: err.response?.data,
  retry_attempt: attempt,
  original_error: err.message
});
```

### What this protects against
- Unparseable log streams
- "I have no idea what the input was when it failed"
- Post-mortems that start with "let me guess"

---

## §11. Notification channel abstraction

### What's wrong now
The current workflow sends zero notifications. No alerts, no digests, nothing.

### What we add
A shared Code node pattern that routes to whichever channel the client configured:

```js
async function notify(severity, title, body) {
  const channel = $env.NOTIFICATION_CHANNEL || 'slack';

  const formatted = {
    telegram: `${severity === 'error' ? '❌' : '✅'} *${title}*\n\n${body}`,
    slack: { text: `*${title}*\n${body}`, attachments: [...] },
    email: { subject: `[${severity}] ${title}`, body },
    webhook: { severity, title, body, timestamp: new Date().toISOString() }
  };

  switch (channel) {
    case 'telegram': return sendTelegram(formatted.telegram);
    case 'slack':    return sendSlack(formatted.slack);
    case 'email':    return sendEmail(formatted.email);
    case 'webhook':  return sendWebhook(formatted.webhook);
  }
}
```

### What this protects against
- Silent failures
- Clients who can't configure their preferred channel
- Alert fatigue (structured alerts are easier to filter)

---

## Summary table: changes by PRODUCTION.md item

| Change | Fixes item(s) | Tier |
|---|---|---|
| §1 Move secrets to env | S1, S2 | P0 |
| §2 Kill switch | R4 | P0 |
| §3 Timeouts + retries | R2, R3 | P0 |
| §4 Error workflow | R1 | P0 |
| §5 Dead-letter queue | R6 | P1 |
| §6 YouTube quota tracker | C2 | P0 (because quota IS a hard limit) |
| §7 Batch sanity check | C3 | P0 |
| §8 Circuit breaker | C4 | P1 |
| §9 Dry-run mode | C6 | P2 |
| §10 Structured logs | O1, O2 | P1 |
| §11 Notification channel | DL2 | P1 |

**After refactor:** all P0 items pass, 12/14 P1 items pass, 2/3 P2 items pass. Verdict becomes ✅ PRODUCTION READY.

---

## How to apply this refactor

When you're ready:

1. Say: **"refactor wf02"**
2. I read this file, fetch the current workflow.json from n8n, apply all 11 changes, and produce a new `workflow.json` + `import.json` in this folder
3. You import it into n8n, set up the env vars, and run the smoke tests in TEST.md
4. We re-run AUDIT.md — all ⏸️ REFACTOR items should flip to ✅
5. Workflow is now v2.0.0 and production ready

---

## Risks during refactor

- **Database schema additions** — §5 (DLQ) and §6 (quota tracking) require new Supabase tables. I'll include the migration SQL.
- **Test environment** — strongly recommend testing the refactored workflow in a dev n8n instance first, not prod. If prod is your only instance, use `DRY_RUN=true` for the first run.
- **Quota burn during testing** — if you run the refactored scanner against all ~60 L7AI topics during testing, you'll use ~6,900 units. Stay under one test run per day OR test with a subset of topics.
