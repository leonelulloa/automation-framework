# Refactor Spec: Blog Supply Gap Scanner v1 → v2

**Purpose:** Complete spec of every code change needed to bring the current WF3 workflow.json to production grade.

**Read this file if:** you want to know exactly what's changing without reading n8n JSON.

**Current version:** 1.0 (internal L7AI use)
**Target version:** 2.0 (productized)
**Estimated implementation time:** 3-4 hours

---

## Overview

Eleven changes. Same structure as the WF2 refactor with adjustments for Serper being a paid API.

---

## §1. Move all secrets to environment variables

### What's wrong now
Hardcoded in Code nodes:
- `SERPER_KEY = '9e73ee10df9052e09aa43f0bb21059229d6c3ffe'`
- `SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiI...'`
- `SUPABASE_URL = '...'`

### What we change
```js
const SERPER_KEY = $env.SERPER_API_KEY;
const SUPABASE_KEY = $env.SUPABASE_SERVICE_KEY;
const SUPABASE_URL = $env.SUPABASE_URL;
```

### What this protects against
- Leaked credentials from exports/screenshots
- Rotation pain across multiple node copies
- Serper key exposed (and Serper has NO per-key caps — a leaked key can burn thousands of dollars on a paid plan)

---

## §2. Add kill switch check as first node

Identical to WF2 §2. First node reads `workflow_kill_switch` table for `workflow_id='wf03-blog-supply-scanner'`. If `enabled=false`, throw `KILL SWITCH ACTIVE` and exit.

---

## §3. Add timeouts and retries to all HTTP calls

Identical pattern to WF2 §3. Wrap every `httpRequest` in `httpWithRetry` with:
- Configurable timeout from `$env.HTTP_TIMEOUT_MS` (default 30s)
- Max 3 retries from `$env.HTTP_MAX_RETRIES`
- Exponential backoff with jitter
- Don't retry 4xx errors (except 429)

### Serper-specific consideration
Serper's 429 response includes a `retry-after` header. Respect it:
```js
if (err.response?.status === 429) {
  const retryAfter = parseInt(err.response.headers['retry-after'] || '60');
  await new Promise(r => setTimeout(r, retryAfter * 1000));
}
```

---

## §4. Link to global error workflow

Set `settings.errorWorkflow` to the shared `WF-Error-Handler` workflow. Same as WF2 §4.

---

## §5. Dead-letter queue for failed topics

Same pattern as WF2. When a topic fails after retries, insert into `workflow_dead_letter_queue`:
```js
await logDLQ('wf03-blog-supply-scanner', `topic:${topic.id}`, err.message, {
  topic: topic.keyword,
  serper_response: err.response?.data
});
```

### Why this matters for WF3
Serper charges per query. A topic that fails after 3 retries costs 3x one query. Tracking in DLQ means you can manually exclude chronically-failing topics to stop wasting budget.

---

## §6. Serper quota + budget tracking (C1, C2, C5)

### What's wrong now
No tracking of Serper usage. A runaway could exhaust plan limits in minutes. No spend alerts.

### What we add

#### 6a. Per-run query counter
Before each Serper call:
```js
const MAX_PER_RUN = parseInt($env.MAX_QUERIES_PER_RUN || '50');
if (queriesThisRun >= MAX_PER_RUN) {
  throw new Error(`RATE LIMIT: ${queriesThisRun}/${MAX_PER_RUN} queries this run — refusing to exceed`);
}
```

#### 6b. Monthly budget tracker
At start of run, check total Serper queries this calendar month:
```js
const budget = parseInt($env.SERPER_MONTHLY_BUDGET_QUERIES || '2500');
const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();

const { data } = await httpWithRetry.call(this, {
  method: 'GET',
  url: `${SUPABASE_URL}/rest/v1/rate_limit_log?workflow_id=eq.wf03-blog-supply-scanner&called_at=gte.${monthStart}&select=id`,
  headers: sbHeaders
});

const usedThisMonth = data.length;
const topicsInThisRun = topics.length;

if (usedThisMonth + topicsInThisRun > budget) {
  throw new Error(`SERPER BUDGET EXCEEDED: ${usedThisMonth + topicsInThisRun}/${budget} queries for this month`);
}
```

#### 6c. Log every query
After each Serper call, log:
```js
await httpWithRetry.call(this, {
  method: 'POST',
  url: `${SUPABASE_URL}/rest/v1/rate_limit_log`,
  headers: sbHeaders,
  body: { workflow_id: 'wf03-blog-supply-scanner' }
});
```

#### 6d. Warn at 80%
After logging, if `usedThisMonth > 0.8 * budget`:
```js
await notify('warn', 'Serper budget 80%', `Used ${usedThisMonth}/${budget} queries this month. Runway ~${budget - usedThisMonth} queries.`);
```

### What this protects against
- Runaway scans burning the entire plan in minutes
- Silent budget exhaustion with no warning
- Inability to forecast when you'll run out

---

## §7. Batch size sanity check

Same as WF2 §7. After fetching topics:
```js
const MAX = parseInt($env.MAX_TOPICS_PER_RUN || '50');
if (topics.length > MAX * 2) {
  throw new Error(`TOPIC COUNT ANOMALY: ${topics.length} active topics`);
}
const toProcess = topics.slice(0, MAX);
const deferred = topics.length - MAX;
if (deferred > 0) {
  console.log(JSON.stringify({ stage: 'batch_cap', processing: MAX, deferred }));
}
```

---

## §8. Circuit breaker

Same pattern as WF2 §8. Track errors in `workflow_errors` table with 5-minute window. If 5+ errors, trip breaker for 30 minutes.

---

## §9. Dry-run mode

```js
const DRY_RUN = $env.DRY_RUN === 'true';
if (DRY_RUN) {
  return mockSerperResponse(topic); // returns 10 fake results
}
```

Dry run is especially valuable for WF3 because Serper queries cost money. Running tests without a dry mode burns real budget.

---

## §10. Structured logging + error context

Same as WF2 §10. Every `console.log` becomes a JSON object. Every error captures topic + Serper response + retry count.

---

## §11. Notification channel abstraction

Same as WF2 §11. Shared `notify(severity, title, body)` helper that routes to `NOTIFICATION_CHANNEL` (slack/telegram/email/webhook).

### WF3-specific notifications
- `warn` when Serper budget crosses 80%
- `error` when budget exceeded
- `error` when rate limiter trips
- `error` when kill switch active
- `info` (optional) when run completes with summary: X articles found, Y topics processed, supply gaps identified

---

## §12. Configurable domain blocklist (new — WF3 specific)

### What's wrong now
The blocklist is hardcoded in the Code node:
```js
const BLOCKED_DOMAINS = [
  'youtube.com', 'youtu.be',
  'reddit.com', ...
];
```

To add a domain, you have to edit the workflow, re-import, re-deploy.

### What we change
Read from env var:
```js
const BLOCKED_DOMAINS = ($env.BLOCKED_DOMAINS || 'youtube.com,reddit.com,...').split(',').map(d => d.trim());
```

### What this enables
- Clients can customize the blocklist without editing code
- Different clients can block different domains (e.g., an SEO agency might block Wikipedia, a news aggregator might NOT block it)
- Easy to add new domains as they appear

---

## §13. Configurable supply scoring thresholds (new)

### What's wrong now
Hardcoded thresholds:
```js
if (blogCount <= 1) { level = 'GAP'; score = 100; }
else if (blogCount <= 3) { level = 'LOW'; score = 80; }
// ...
```

### What we change
```js
const GAP_MAX = parseInt($env.SUPPLY_GAP_MAX || '1');
const LOW_MAX = parseInt($env.SUPPLY_LOW_MAX || '3');
const MODERATE_MAX = parseInt($env.SUPPLY_MODERATE_MAX || '5');
const HIGH_MAX = parseInt($env.SUPPLY_HIGH_MAX || '7');

if (blogCount <= GAP_MAX) { level = 'GAP'; score = 100; }
else if (blogCount <= LOW_MAX) { level = 'LOW'; score = 80; }
// ...
```

### What this enables
Clients can tune the scoring to their market. A SEO consultant targeting high-volume competitive keywords might move thresholds up; a blogger targeting niche topics might move them down.

---

## Summary table: changes by PRODUCTION.md item

| Change | Fixes items | Tier |
|---|---|---|
| §1 Move secrets to env | S1, S2 | P0 |
| §2 Kill switch | R4 | P0 |
| §3 Timeouts + retries | R2, R3 | P0 |
| §4 Error workflow | R1 | P0 |
| §5 Dead-letter queue | R6 | P1 |
| §6 Serper budget tracking | C1, C2, C5 | P0 / P1 |
| §7 Batch sanity check | C3 | P0 |
| §8 Circuit breaker | C4 | P1 |
| §9 Dry-run mode | C6 | P2 |
| §10 Structured logs | O1, O2 | P1 |
| §11 Notification channel | DL2 | P1 |
| §12 Configurable blocklist | (new) | Quality |
| §13 Configurable thresholds | (new) | Quality |

**After refactor:** all P0 items pass, 12/14 P1 items pass, 2/3 P2 items pass. Verdict: ✅ PRODUCTION READY.

---

## How to apply this refactor

When ready:
1. Say **"refactor wf03"**
2. I fetch the current workflow.json, apply all 13 changes, produce new `workflow.json` + `import.json`
3. You import into n8n, set env vars, run smoke tests per TEST.md
4. Re-run AUDIT.md — all ⏸️ REFACTOR items flip to ✅
5. Workflow is v2.0.0 and production ready

---

## Risks during refactor

- **Serper budget during testing:** Running the full test suite against all active topics costs 20-50 Serper queries (~$0.05). Use `DRY_RUN=true` for the first test pass.
- **Database migrations:** §6 needs the `rate_limit_log` table (already created in WF2 setup if you ran it). §5 needs `workflow_dead_letter_queue` (shared across all workflows, create once).
- **Blocklist migration:** If you had custom blocked domains, make sure to copy them into `.env` → `BLOCKED_DOMAINS` before switching off the hardcoded list.
