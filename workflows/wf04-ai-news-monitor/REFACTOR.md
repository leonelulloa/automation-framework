# Refactor Spec: AI News Monitor v1 → v2

**Purpose:** Complete spec of every code change needed to bring WF4 to production grade.

**Current:** 1.0 (hardcoded query list, no safety nets)
**Target:** 2.0 (configurable, production grade)
**Estimated effort:** 2-3 hours

---

## Overview

Eleven changes. Same structure as WF3 plus one unique to WF4: the query list must become configurable.

---

## §1. Move secrets to environment variables

### Current
```js
const SERPER_KEY = '9e73ee10df9052e09aa43f0bb21059229d6c3ffe';
```

### Refactored
```js
const SERPER_KEY = $env.SERPER_API_KEY;
const SUPABASE_KEY = $env.SUPABASE_SERVICE_KEY;
const SUPABASE_URL = $env.SUPABASE_URL;
```

Fixes S1, S2.

---

## §2. Kill switch as first node

Same pattern as WF2/WF3. First node reads `workflow_kill_switch` for `wf04-ai-news-monitor`. Throws `KILL SWITCH ACTIVE` if disabled.

Fixes R4.

---

## §3. Timeouts and retries on all HTTP calls

Same `httpWithRetry` wrapper as WF2/WF3. Serper /news endpoint has same rate limits as /search.

Respect `retry-after` header on 429 responses.

Fixes R2, R3.

---

## §4. Error workflow link

Set `settings.errorWorkflow = 'WF-Error-Handler'`.

Fixes R1.

---

## §5. Dead-letter queue

Failed queries go to `workflow_dead_letter_queue` with:
```js
{ workflow_id: 'wf04-ai-news-monitor', item_reference: `query:${query.query}`, ... }
```

Fixes R6.

---

## §6. Serper budget tracking

Same 4 sub-steps as WF3 §6:
- Per-run cap (`MAX_QUERIES_PER_RUN=25`)
- Monthly budget tracker (`SERPER_MONTHLY_BUDGET_QUERIES=500`)
- Log every query to `rate_limit_log`
- Alert at 80% of budget

**WF4 specific:** query list already has a hardcoded size of 18 but the cap should accommodate client customization. Default `MAX_QUERIES_PER_RUN=25` gives headroom.

Fixes C1, C2, C5.

---

## §7. Query list validation (batch sanity)

### What's wrong now
The scanner iterates through `newsSearches` (hardcoded array) with no validation.

### Refactored
```js
let queries;
try {
  queries = JSON.parse($env.NEWS_SEARCH_QUERIES);
} catch (err) {
  throw new Error(`QUERY LIST PARSE ERROR: ${err.message}`);
}

if (!Array.isArray(queries)) {
  throw new Error('QUERY LIST INVALID: expected JSON array');
}

if (queries.length === 0) {
  console.log(JSON.stringify({ stage: 'query_list', action: 'empty_list', exiting_clean: true }));
  return []; // Not an error, just nothing to do
}

const MAX = parseInt($env.MAX_QUERIES_PER_RUN || '25');
if (queries.length > MAX) {
  throw new Error(`QUERY LIST TOO LARGE: ${queries.length} queries but MAX_QUERIES_PER_RUN=${MAX}`);
}

// Validate each entry has required fields
for (const [i, q] of queries.entries()) {
  if (!q.query || typeof q.query !== 'string') {
    throw new Error(`QUERY LIST INVALID at index ${i}: missing or invalid 'query' field`);
  }
  if (!q.category) q.category = 'uncategorized';
  if (!q.tags) q.tags = [];
  if (!q.lang) q.lang = 'en';
}
```

Fixes C3.

---

## §8. Circuit breaker

Same pattern as WF3 §8. Tracks errors in last 5 minutes, trips for 30 minutes after 5 failures.

Fixes C4.

---

## §9. Dry-run mode

```js
const DRY_RUN = $env.DRY_RUN === 'true';
if (DRY_RUN) {
  return mockNewsResponse(query); // returns 3 fake news items
}
```

Dry run is especially valuable for WF4 because every refactor test could burn ~18 Serper queries otherwise.

Fixes C6.

---

## §10. Structured logging + error context

Same as WF2/WF3 §10. All `console.log` becomes JSON objects. All errors capture:
```js
{
  workflow: 'wf04-ai-news-monitor',
  execution_id: $execution.id,
  stage: 'fetch_news',
  query: q.query,
  category: q.category,
  api_response: err.response?.data,
  retry_attempt: attempt
}
```

Fixes O1, O2.

---

## §11. Notification channel abstraction

Same `notify(severity, title, body)` helper as WF2/WF3. Routes to `$env.NOTIFICATION_CHANNEL`.

### WF4-specific alerts
- `info` (optional): run summary showing counts per category
- `warn` at 80% Serper budget
- `error` on budget exceeded, rate limit trip, kill switch trip, query list parse error, circuit breaker trip

Fixes DL2.

---

## §12. Make the query list configurable (new — WF4 specific)

### What's wrong now
The `newsSearches` array is hardcoded inside a Code node. Clients can't customize without editing JS.

### Refactored
The query list lives in `$env.NEWS_SEARCH_QUERIES` as a JSON array. The workflow parses it at the start of every run.

### What this enables
- Clients customize their query list by editing `.env`
- Different clients can track completely different news (legal tech news, climate tech news, fintech news)
- No code changes required for customization
- Clients can add/remove queries without asking for a new workflow version

### Migration for existing deployments
If a deployment has the hardcoded queries and is being upgraded to v2:
1. Export the current array from the old Code node
2. Paste into `.env` → `NEWS_SEARCH_QUERIES`
3. Import the new workflow
4. Restart n8n to reload env vars
5. Smoke test to confirm the queries still run

---

## Summary table

| Change | Fixes items | Tier |
|---|---|---|
| §1 Move secrets to env | S1, S2 | P0 |
| §2 Kill switch | R4 | P0 |
| §3 Timeouts + retries | R2, R3 | P0 |
| §4 Error workflow | R1 | P0 |
| §5 Dead-letter queue | R6 | P1 |
| §6 Serper budget tracking | C1, C2, C5 | P0 / P1 |
| §7 Query list validation | C3 | P0 |
| §8 Circuit breaker | C4 | P1 |
| §9 Dry-run mode | C6 | P2 |
| §10 Structured logs | O1, O2 | P1 |
| §11 Notification channel | DL2 | P1 |
| §12 Configurable query list | (new) | Quality |

**After refactor:** all P0 items pass, 12/14 P1 items pass, 2/3 P2 items pass. Verdict: ✅ PRODUCTION READY.

---

## How to apply

1. Say **"refactor wf04"**
2. I apply all 12 changes to the current workflow.json
3. You import, set env vars (especially the full NEWS_SEARCH_QUERIES JSON), run tests
4. Re-run AUDIT.md — all ⏸️ flip to ✅

---

## Risks during refactor

- **Budget burn during testing:** The full test suite runs ~18 queries per happy path pass. Use `DRY_RUN=true` for first 2-3 test passes, then do real runs.
- **JSON escaping in `.env`:** The `NEWS_SEARCH_QUERIES` value is a multi-line JSON array. Some shells choke on unquoted multiline env vars. Use a single-line JSON string or set it in docker-compose.yml as a YAML block instead.
- **Migration from v1:** Existing deployments have the hardcoded query list. Document the migration step (copy to `.env`) clearly in the version bump.
