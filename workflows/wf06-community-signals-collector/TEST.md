# Tests: Community Signals Collector v2.0.0

**Last run:** 2026-04-11 (initial productization)
**Tester:** Leonel Ulloa
**Environment:** dev

---

## Test philosophy

Same 4-layer model. WF6 has a unique failure mode: **platform drift** — Google sometimes returns results from wrong platforms (e.g., a `site:reddit.com` query that returns a twitter.com URL because of aggregator sites).

Minimum to ship: happy path + 3 failure modes + kill switch.

---

## 1. Happy path test

**Proves:** Collector runs 3 platform queries per topic, classifies posts, deduplicates, writes to `community_signals`.

### Setup
1. Ensure 2-3 active topics exist
2. Verify `.env` configured
3. Note `N_before = SELECT COUNT(*) FROM community_signals`

### Steps
1. n8n → **Community Signals Collector** → Manual Trigger → Execute Node
2. Wait 2-3 minutes (3 platforms × 3 topics × ~10 seconds = ~90 seconds minimum)
3. Verify:
   - [ ] Workflow finishes without errors
   - [ ] `community_signals` has new rows
   - [ ] Posts distributed across `reddit`, `twitter`, `quora`
   - [ ] Multiple `post_type` values (questions, discussions, tips, etc.)
   - [ ] `topic_weekly_stats` updated with community columns
   - [ ] Summary shows `by_type` and `by_platform` breakdowns
   - [ ] No error alerts

### Verify
```sql
-- Platform distribution
SELECT source_platform, COUNT(*)
FROM community_signals
WHERE collected_at > NOW() - INTERVAL '5 minutes'
GROUP BY source_platform;

-- Type distribution
SELECT post_type, COUNT(*)
FROM community_signals
WHERE collected_at > NOW() - INTERVAL '5 minutes'
GROUP BY post_type
ORDER BY count DESC;
```

**Last run:** ⏸️ NOT YET RUN

---

## 2. Failure mode tests

### 2a. Invalid Serper API key

Standard failure test. Set `SERPER_API_KEY=invalid`, trigger, expect retries + error workflow + alert.

**Last run:** ⏸️ Not yet run

---

### 2b. Serper budget exhausted

**Setup:** `SERPER_MONTHLY_BUDGET_QUERIES=10`, trigger with 5+ topics.

**Expected:**
- [ ] First few queries succeed
- [ ] Budget check detects `11/10` after first topic's 3 queries
- [ ] Workflow throws `SERPER BUDGET EXCEEDED` on topic 4's first platform query
- [ ] Alert fires
- [ ] Workflow exits cleanly with 3 topics × 3 platforms = 9 queries successful + 1 deferred

**Cleanup:** Restore `SERPER_MONTHLY_BUDGET_QUERIES=2500`

**Last run:** ⏸️ Not yet run

---

### 2c. Batch size anomaly

Standard test. Insert 200 dummy topics, trigger, expect `TOPIC COUNT ANOMALY`.

**Last run:** ⏸️ Not yet run

---

### 2d. Platform drift detection (unique to WF6)

**Proves:** The workflow correctly filters out Google results that don't match the queried platform.

**Setup:**
Query Google for `site:reddit.com n8n` manually and observe that sometimes Google returns URLs from aggregators (e.g., news.google.com, archive.org, linkding). These should be filtered.

Trigger the workflow against a topic with a common keyword.

**Expected:**
- [ ] Workflow receives mixed results from Google
- [ ] Domain filter removes non-matching platforms (e.g., `archive.org` result excluded from reddit batch)
- [ ] Only pure `reddit.com`, `twitter.com`, `quora.com` URLs land in `community_signals`
- [ ] Summary includes a note about filtered results

### Verification
```sql
-- Every row in community_signals should match its source_platform
SELECT source_platform, url
FROM community_signals
WHERE source_platform = 'reddit' AND url NOT LIKE '%reddit.com%'
LIMIT 5;
-- Expected: 0 rows
```

**Last run:** ⏸️ Not yet run

---

### 2e. Classification validation

**Proves:** Post types are classified correctly based on content.

**Setup:**
After a happy path run, query:
```sql
-- Check that "questions" actually look like questions
SELECT title, post_type FROM community_signals
WHERE post_type = 'question'
LIMIT 20;
```

**Expected:**
- [ ] Most titles contain question words (how, what, why, etc.)
- [ ] False positives < 10%
- [ ] False negatives can be checked by:
  ```sql
  SELECT title, post_type FROM community_signals
  WHERE title LIKE '%how%' OR title LIKE '%why%'
  AND post_type != 'question'
  LIMIT 20;
  ```

**This test is qualitative** — spot-check for accuracy, not binary pass/fail.

**Last run:** ⏸️ Not yet run

---

## 3. Kill switch test

Standard test. Flip `enabled=false`, trigger, expect exit at first node.

**Last run:** ⏸️ Not yet run

---

## 4. Idempotency test

Run happy path twice in succession. Verify:
- [ ] `N2 - N1` is small
- [ ] No duplicate URLs
- [ ] Scan week/year tracked correctly on returning rows

**Last run:** ⏸️ Not yet run

---

## Full test pass checklist

- [ ] 1. Happy path
- [ ] 2a. Invalid API key
- [ ] 2b. Budget exhausted
- [ ] 2c. Batch anomaly
- [ ] 2d. Platform drift
- [ ] 2e. Classification validation
- [ ] 3. Kill switch
- [ ] 4. Idempotency

**Minimum to ship:** 1 + 2a + 2b + 3 all pass.
