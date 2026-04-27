# Refactor Spec: Community Signals Collector v1 → v2

**Purpose:** Complete spec of every code change needed for production grade.

**Current:** 1.0 (hardcoded platforms, hardcoded classification)
**Target:** 2.0 (productized with configurable everything)
**Estimated effort:** 3-4 hours

---

## Overview

Twelve changes. Most similar to WF3 but with 2 unique configurability additions: platforms list and classification patterns.

---

## §1. Move secrets to environment variables

Same as WF3/WF4/WF5. Replace hardcoded `SERPER_KEY` and `SUPABASE_KEY` with `$env.*` references.

Fixes S1, S2.

---

## §2. Kill switch as first node

Same pattern. Check `workflow_kill_switch` for `wf06-community-signals-collector`.

Fixes R4.

---

## §3. Timeouts and retries

Same `httpWithRetry` wrapper as WF3/WF4. Respects 429 `retry-after` headers.

Fixes R2, R3.

---

## §4. Error workflow linked

Set `settings.errorWorkflow = 'WF-Error-Handler'`.

Fixes R1.

---

## §5. Dead-letter queue

Failed topic+platform combinations go to `workflow_dead_letter_queue`:
```
{ workflow_id: 'wf06-community-signals-collector', item_reference: `topic:${topic.id}:${platform}`, ... }
```

Fixes R6.

---

## §6. Serper budget tracking (C1, C2, C5) — CRITICAL for WF6

### Why extra attention for WF6

This workflow consumes 3x as many Serper queries per topic as WF3/WF5. Without tight budget controls, it's the workflow most likely to burn through a client's plan unexpectedly.

### Changes

Same pattern as WF3/WF4/WF5 but with calculated pre-check:

```js
// BEFORE starting the run, estimate the full cost
const platforms = ($env.PLATFORMS || 'reddit.com,twitter.com,quora.com').split(',').map(p => p.trim());
const topics = await fetchActiveTopics();
const estimatedQueries = topics.length * platforms.length;

// Check if this run would exceed monthly budget
const monthlyUsed = await getMonthlyUsage('wf06-community-signals-collector');
const monthlyBudget = parseInt($env.SERPER_MONTHLY_BUDGET_QUERIES || '2500');

if (monthlyUsed + estimatedQueries > monthlyBudget) {
  throw new Error(
    `SERPER BUDGET PRE-CHECK FAILED: this run would use ${estimatedQueries} queries, ` +
    `monthly total would be ${monthlyUsed + estimatedQueries}/${monthlyBudget}. ` +
    `Either reduce MAX_TOPICS_PER_RUN or raise SERPER_MONTHLY_BUDGET_QUERIES.`
  );
}

// Warn at 80% threshold
const warnThreshold = monthlyBudget * (parseInt($env.BUDGET_WARN_PERCENT || '80') / 100);
if (monthlyUsed + estimatedQueries > warnThreshold) {
  await notify('warn', 'Serper budget 80%', `This run will take you to ${monthlyUsed + estimatedQueries}/${monthlyBudget}`);
}
```

**This pre-check is unique to WF6 because the per-topic multiplier is 3x.** Catching the overrun BEFORE running is cheaper than catching it mid-loop.

Fixes C1, C2, C5.

---

## §7. Batch size sanity check

Same as WF3 but with platform multiplier awareness:
```js
const MAX_TOPICS = parseInt($env.MAX_TOPICS_PER_RUN || '50');
const MAX_QUERIES = parseInt($env.MAX_QUERIES_PER_RUN || '150');

const estimatedQueries = topics.length * platforms.length;
if (estimatedQueries > MAX_QUERIES) {
  throw new Error(`WOULD EXCEED MAX_QUERIES_PER_RUN: ${estimatedQueries} > ${MAX_QUERIES}`);
}

if (topics.length > MAX_TOPICS * 2) {
  throw new Error(`TOPIC COUNT ANOMALY: ${topics.length}`);
}
```

Fixes C3.

---

## §8. Circuit breaker

Same pattern. Tracks errors in last 5 minutes, trips after 5, cools for 30.

For WF6, a single topic failure across all 3 platforms counts as 1 error (not 3) — we want to trip on systemic failures, not on per-topic noise.

Fixes C4.

---

## §9. Dry-run mode

```js
const DRY_RUN = $env.DRY_RUN === 'true';
if (DRY_RUN) {
  return mockPlatformResults(topic, platform); // returns 5 fake results per platform
}
```

**Especially valuable for WF6** because each real test run burns 3x the queries of other workflows.

Fixes C6.

---

## §10. Structured logging + error context

Same as other workflows. Every log includes `platform` and `topic_id` fields for easy filtering.

Fixes O1, O2.

---

## §11. Notification channel abstraction

Same `notify()` helper as all other workflows.

### WF6-specific alerts
- `warn` at 80% Serper budget (more important for WF6 than other workflows)
- `info` weekly summary: total signals, split by platform and post_type
- `error` on pre-check budget failure (unique to WF6)

Fixes DL2.

---

## §12. Configurable platforms list (new — WF6 specific)

### What's wrong now
Hardcoded:
```js
const PLATFORMS = [
  { name: 'reddit', site: 'reddit.com' },
  { name: 'twitter', site: 'twitter.com' },
  { name: 'quora', site: 'quora.com' }
];
```

### Refactored
```js
const platformStrings = ($env.PLATFORMS || 'reddit.com,twitter.com,quora.com').split(',').map(p => p.trim());
const platforms = platformStrings.map(site => ({
  name: site.replace(/\.com$|\.org$|\.net$/, ''), // derive name from domain
  site: site
}));
```

### What this enables
Clients can add niche platforms via `.env`:
- `news.ycombinator.com` (tech)
- `producthunt.com` (product launches)
- `medium.com` (long-form content with comments)
- `dev.to` (developer community)

---

## §13. Configurable post classification patterns (new — WF6 specific)

### What's wrong now
Hardcoded regex:
```js
const questionPatterns = {
  en: /\b(how|what|why|...)/i,
  es: /\b(cómo|como|qué|...)/i
};
```

### Refactored
```js
const defaultPatterns = {
  question: {
    en: '\\b(how|what|why|when|where|which|can i|should i|...)',
    es: '\\b(cómo|como|qué|por qué|porque|...)'
  },
  tip: {
    en: '\\b(tip|trick|hack|pro tip)',
    es: '\\b(consejo|truco)'
  },
  // ... etc
};

// Allow override via env
let patterns = defaultPatterns;
try {
  const override = JSON.parse($env.POST_TYPE_PATTERNS || '{}');
  if (Object.keys(override).length > 0) {
    patterns = { ...defaultPatterns, ...override };
  }
} catch (err) {
  console.log(JSON.stringify({ stage: 'classification', warn: 'Could not parse POST_TYPE_PATTERNS, using defaults', error: err.message }));
}

// Compile regexes
const compiledPatterns = Object.entries(patterns).reduce((acc, [category, langs]) => {
  acc[category] = {};
  for (const [lang, pattern] of Object.entries(langs)) {
    acc[category][lang] = new RegExp(pattern, 'i');
  }
  return acc;
}, {});
```

### What this enables
Different niches have different vocabulary patterns. A legal niche might want:
```json
{
  "question": { "en": "\\b(can you sue|is it legal|liability|contract)" },
  "complaint": { "en": "\\b(unfair|violated|breach|discriminat)" }
}
```

---

## Summary table

| Change | Fixes | Tier |
|---|---|---|
| §1 Env vars for secrets | S1, S2 | P0 |
| §2 Kill switch | R4 | P0 |
| §3 Timeouts + retries | R2, R3 | P0 |
| §4 Error workflow | R1 | P0 |
| §5 Dead-letter queue | R6 | P1 |
| §6 Serper budget tracking with pre-check | C1, C2, C5 | P0 / P1 |
| §7 Batch sanity check | C3 | P0 |
| §8 Circuit breaker | C4 | P1 |
| §9 Dry-run mode | C6 | P2 |
| §10 Structured logs | O1, O2 | P1 |
| §11 Notification channel | DL2 | P1 |
| §12 Configurable platforms | (new) | Quality |
| §13 Configurable classification | (new) | Quality |

**After refactor:** all P0 pass, 12/14 P1 pass, 2/3 P2 pass. Verdict: ✅ PRODUCTION READY.

---

## How to apply

1. Say **"refactor wf06"**
2. I apply all 13 changes
3. You import, set env vars (especially PLATFORMS + POST_TYPE_PATTERNS if customized), run tests
4. Re-run AUDIT.md

---

## Risks during refactor

- **Budget burn during testing:** Every happy path test = topics × platforms queries. Use `DRY_RUN=true` for first 2-3 test passes. A single real test on 5 topics × 3 platforms = 15 queries.
- **Platform-specific Google search quirks:** `site:twitter.com` behavior has changed multiple times post-Musk. Test each platform individually after refactor.
- **Migration for existing deployments:** If current deployments have custom classification hardcoded, copy patterns to `POST_TYPE_PATTERNS` env var before upgrading.
- **Classification validation:** After refactor, spot-check the `post_type` classifications to make sure the regex-based approach still works with your content. Adjust patterns in `.env` as needed.
