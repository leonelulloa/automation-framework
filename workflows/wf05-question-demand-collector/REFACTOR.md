# Refactor Spec: Question Demand Collector v1 → v2

**Purpose:** Complete spec of every code change needed for production grade.

**Current:** 1.0 (internal, dual API, no safety nets)
**Target:** 2.0 (productized with per-API safety)
**Estimated effort:** 3-4 hours

---

## Overview

Twelve changes. Same base pattern as WF3/WF4 but adapted for the dual-API design (Serper + Stack Exchange run in parallel per topic, each with independent rate limiting).

---

## §1. Move secrets to environment variables

### Current
```js
const SERPER_KEY = '9e73ee10df9052e09aa43f0bb21059229d6c3ffe';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiI...';
```

### Refactored
```js
const SERPER_KEY = $env.SERPER_API_KEY;
const SUPABASE_KEY = $env.SUPABASE_SERVICE_KEY;
const SUPABASE_URL = $env.SUPABASE_URL;
const SE_KEY = $env.STACK_EXCHANGE_KEY || null; // optional
```

Fixes S1, S2.

---

## §2. Kill switch as first node

Same pattern as WF2/WF3/WF4. Check `workflow_kill_switch` for `wf05-question-demand-collector`, throw if disabled.

Fixes R4.

---

## §3. Timeouts and retries on all HTTP calls (dual API)

### What's unique for WF5

This workflow calls TWO different APIs per topic — Serper and Stack Exchange. Each has different rate limits and retry behaviors:
- **Serper:** respects `retry-after` header on 429
- **Stack Exchange:** returns `backoff` field in the response body, expects client to wait that many seconds before next request

### Refactored

Two `httpWithRetry` wrappers, one per API:

```js
// Serper — same as WF3/WF4
async function serperRequest(options, retries = 3) {
  const timeout = parseInt($env.HTTP_TIMEOUT_MS || '30000');
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await this.helpers.httpRequest({ ...options, timeout });
    } catch (err) {
      if (err.response?.status === 429) {
        const retryAfter = parseInt(err.response.headers['retry-after'] || '60');
        await new Promise(r => setTimeout(r, retryAfter * 1000));
        continue;
      }
      if (attempt === retries || (err.response?.status >= 400 && err.response?.status < 500)) throw err;
      await new Promise(r => setTimeout(r, 1000 * Math.pow(2, attempt - 1) + Math.random() * 300));
    }
  }
}

// Stack Exchange — respects backoff field
async function seRequest(options, retries = 3) {
  const timeout = parseInt($env.HTTP_TIMEOUT_MS || '30000');
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const resp = await this.helpers.httpRequest({ ...options, timeout });

      // SE returns "backoff" in success responses when you should slow down
      if (resp.backoff) {
        console.log(JSON.stringify({ stage: 'se_backoff', seconds: resp.backoff }));
        await new Promise(r => setTimeout(r, resp.backoff * 1000));
      }
      return resp;
    } catch (err) {
      if (attempt === retries) throw err;
      // SE throttle returns 503 or 429
      const wait = err.response?.status === 503 ? 60 : Math.pow(2, attempt);
      await new Promise(r => setTimeout(r, wait * 1000));
    }
  }
}
```

### Per-second throttling for SE

```js
let lastSECall = 0;
async function throttledSECall(options) {
  const rateLimit = parseInt($env.SE_RATE_LIMIT_PER_SEC || '5');
  const minInterval = 1000 / rateLimit;
  const now = Date.now();
  const wait = Math.max(0, lastSECall + minInterval - now);
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  lastSECall = Date.now();
  return seRequest.call(this, options);
}
```

Fixes R2, R3.

---

## §4. Error workflow linked

Set `settings.errorWorkflow = 'WF-Error-Handler'`. Same as all other workflows.

Fixes R1.

---

## §5. Dead-letter queue

Failed topics (either API) go to `workflow_dead_letter_queue` with the specific API that failed:
```js
{
  workflow_id: 'wf05-question-demand-collector',
  item_reference: `topic:${topic.id}:${failed_api}`,
  error_message: err.message,
  error_details: { topic: topic.keyword, api: 'serper|stack_exchange', response: err.response?.data }
}
```

Fixes R6.

---

## §6. Serper budget tracking (C1, C2, C5)

Same as WF3/WF4. Per-run cap + monthly budget tracker + alert at 80%.

Note: Stack Exchange is free, so no budget tracking needed for SE — but we still need the per-second rate limit from §3.

Fixes C1, C2, C5.

---

## §7. Batch size sanity check

Same as WF3 §7. After fetching topics:
```js
const MAX = parseInt($env.MAX_TOPICS_PER_RUN || '50');
if (topics.length > MAX * 2) {
  throw new Error(`TOPIC COUNT ANOMALY: ${topics.length}`);
}
```

Fixes C3.

---

## §8. Circuit breaker (dual — one per API)

### What's unique for WF5

Two independent circuit breakers:
- **Serper circuit breaker** — trips when Serper fails 5 times in 5 min, cools for 30 min
- **SE circuit breaker** — trips when SE fails 5 times in 5 min, cools for 30 min

When only one breaker is open, the workflow continues with the other API:
```js
if (serperBreakerOpen && !seBreakerOpen) {
  console.log('Serper tripped, running with SE only');
  // Skip Serper calls, run SE calls
}
if (seBreakerOpen && !serperBreakerOpen) {
  console.log('SE tripped, running with Serper only');
  // Skip SE calls, run Serper calls
}
if (serperBreakerOpen && seBreakerOpen) {
  throw new Error('BOTH CIRCUIT BREAKERS OPEN — exiting');
}
```

This is the **degraded mode** pattern — partial failure is better than total failure.

Fixes C4.

---

## §9. Dry-run mode

```js
const DRY_RUN = $env.DRY_RUN === 'true';
if (DRY_RUN) {
  return mockSerperWithPAA(topic);
}
```

Same fake-data pattern as WF3/WF4. For SE requests, mock with 3 fake questions per topic.

Fixes C6.

---

## §10. Structured logging + error context

Same pattern as WF2/WF3/WF4. Every log includes `api: 'serper' | 'stack_exchange'` for dual-API visibility.

Fixes O1, O2.

---

## §11. Notification channel abstraction

Same `notify()` helper as WF2/WF3/WF4.

### WF5-specific alerts
- `info` summary: total questions inserted, split by source (PAA, Related, SE)
- `warn` at 80% Serper budget
- `warn` when one breaker trips but the other works (degraded mode)
- `error` when both breakers open OR workflow can't proceed

Fixes DL2.

---

## §12. Configurable Stack Exchange site lists (new — WF5 specific)

### What's wrong now
Hardcoded:
```js
const SE_SITES = ['stackoverflow', 'superuser', 'webapps'];
```

### Refactored
```js
const SE_SITES_EN = ($env.STACK_SITES_EN || 'stackoverflow,superuser,webapps').split(',').map(s => s.trim());
const SE_SITES_ES = ($env.STACK_SITES_ES || 'es.stackoverflow').split(',').map(s => s.trim());

function getSitesForLang(lang) {
  return lang === 'es' ? SE_SITES_ES : SE_SITES_EN;
}
```

### What this enables
Clients can add/remove SE sites based on their domain:
- A legal tech client adds `law.stackexchange`
- A music production client adds `sound.stackexchange`
- A photography client adds `photo.stackexchange`

---

## Summary table

| Change | Fixes | Tier |
|---|---|---|
| §1 Env vars for secrets | S1, S2 | P0 |
| §2 Kill switch | R4 | P0 |
| §3 Dual-API timeouts + retries | R2, R3 | P0 |
| §4 Error workflow | R1 | P0 |
| §5 Dead-letter queue | R6 | P1 |
| §6 Serper budget tracking | C1, C2, C5 | P0 / P1 |
| §7 Batch sanity check | C3 | P0 |
| §8 Dual circuit breakers | C4 | P1 |
| §9 Dry-run mode | C6 | P2 |
| §10 Structured logs | O1, O2 | P1 |
| §11 Notification channel | DL2 | P1 |
| §12 Configurable SE sites | (new) | Quality |

**After refactor:** all P0 pass, 12/14 P1 pass, 2/3 P2 pass. Verdict: ✅ PRODUCTION READY.

---

## How to apply

1. Say **"refactor wf05"**
2. I apply all 12 changes
3. You import, set env vars, run tests
4. Re-run AUDIT.md

---

## Risks during refactor

- **Dual-API complexity:** the degraded mode pattern (one breaker open, other works) is the trickiest part. Test thoroughly with the unique "mixed source failure" test case in TEST.md §2e.
- **Rate limit testing:** simulating SE throttles requires either real throttling (expensive) or mock responses (needs the DRY_RUN plumbing to work for SE too).
- **Migration for existing deployments:** if hardcoded `SE_SITES` values differ from defaults, copy them into `STACK_SITES_EN` before upgrading.
