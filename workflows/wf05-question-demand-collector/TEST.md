# Tests: Question Demand Collector v2.0.0

**Last run:** 2026-04-11 (initial productization)
**Tester:** Leonel Ulloa
**Environment:** dev

---

## Test philosophy

Same 4-layer model. Plus one new failure mode unique to WF5: Stack Exchange throttling (the 2nd API).

Minimum to ship: happy path + 3 failure modes (bad Serper key, SE throttle, kill switch).

---

## 1. Happy path test

**Proves:** Collector queries both APIs (Serper PAA + Stack Exchange), deduplicates, writes to `forum_questions`.

### Setup
1. Ensure 3 `active` topics in `topics` table
2. Verify `.env` configured
3. Note `N_before = SELECT COUNT(*) FROM forum_questions`

### Steps
1. n8n → **Question Demand Collector** → Manual Trigger → Execute Node
2. Wait 2-3 minutes
3. Verify:
   - [ ] Workflow completes without errors
   - [ ] `forum_questions` gains 20-80 rows (varies by topic)
   - [ ] Questions split across `source_platform`: `people_also_ask`, `related_search`, `stack_exchange`
   - [ ] Stack Exchange questions have `vote_count`, `answer_count`, `view_count` populated
   - [ ] Google PAA questions have `vote_count=0` (SE-only field)
   - [ ] `topic_weekly_stats.forum_questions_found` updated
   - [ ] No error alerts

### Verify
```sql
-- Distribution by source
SELECT source_platform, COUNT(*) FROM forum_questions
WHERE collected_at > NOW() - INTERVAL '5 minutes'
GROUP BY source_platform;

-- Top voted SE questions
SELECT question_text, vote_count, source_url
FROM forum_questions
WHERE source_platform = 'stack_exchange'
AND collected_at > NOW() - INTERVAL '5 minutes'
ORDER BY vote_count DESC
LIMIT 5;
```

**Last run:** ⏸️ NOT YET RUN

---

## 2. Failure mode tests

### 2a. Invalid Serper API key

**Setup:** Same as WF3/WF4 — set `SERPER_API_KEY=invalid`

**Expected:**
- [ ] Serper requests fail with 401 → retried → error workflow fires → alert
- [ ] Stack Exchange requests still succeed (they're independent)
- [ ] `forum_questions` gains some rows (SE-only) but not PAA rows
- [ ] Alert clearly indicates Serper failure, not SE

**This is a useful test:** proves the dual-API design is resilient — one API failing doesn't kill the whole workflow.

**Last run:** ⏸️ Not yet run

---

### 2b. Stack Exchange throttled

**Setup:**
1. Set `SE_RATE_LIMIT_PER_SEC=1` (very slow)
2. Set `CIRCUIT_BREAKER_THRESHOLD=2` (quick trip)
3. Trigger workflow against 20+ topics

**Expected:**
- [ ] SE requests start completing normally
- [ ] Somewhere between topic 5-10, SE starts returning 503 throttles
- [ ] Workflow respects `retry-after` header and backs off
- [ ] If throttled twice in a row, circuit breaker trips
- [ ] Alert fires: `SE CIRCUIT BREAKER OPEN`
- [ ] Serper queries continue (independent API)
- [ ] Eventually workflow exits cleanly with partial data

**Cleanup:** Restore `SE_RATE_LIMIT_PER_SEC=5` and `CIRCUIT_BREAKER_THRESHOLD=5`.

**Last run:** ⏸️ Not yet run

---

### 2c. Serper budget exhausted

Same as WF3 §2b. Set `SERPER_MONTHLY_BUDGET_QUERIES=5`, trigger, expect `SERPER BUDGET EXCEEDED` after 5 queries.

**Last run:** ⏸️ Not yet run

---

### 2d. Batch size anomaly

Same as WF3 §2c. Insert 200+ dummy topics, trigger, expect `TOPIC COUNT ANOMALY`.

**Last run:** ⏸️ Not yet run

---

### 2e. Mixed source failure (unique to WF5)

**Proves:** If Serper succeeds but SE fails for a single topic, the workflow continues and saves Serper data only (best-effort per topic).

**Setup:**
1. Temporarily block SE at the network level OR set `STACK_SITES_EN=nonexistent-site`
2. Trigger workflow

**Expected:**
- [ ] Serper PAA data is saved successfully
- [ ] SE requests fail with 400 (invalid site) or network error
- [ ] Workflow captures the SE failure per topic without stopping
- [ ] Summary shows non-zero `total_paa_questions` and zero `total_stack_questions`
- [ ] Warning alert fires (not error — partial success)

**Cleanup:** Restore `STACK_SITES_EN=stackoverflow,superuser,webapps`

**Last run:** ⏸️ Not yet run

---

## 3. Kill switch test

Same pattern as WF2/WF3/WF4. Flip `enabled=false`, trigger, verify exit at first node, re-enable.

**Last run:** ⏸️ Not yet run

---

## 4. Idempotency test

**Setup:** Run happy path twice.

**Expected:**
- [ ] Second run mostly UPDATEs existing `forum_questions` rows (increments `times_seen`)
- [ ] Very few new rows (only questions that genuinely appeared since last run)
- [ ] No constraint violations (unique key is `(topic_id, question_text, source_platform)`)

**Last run:** ⏸️ Not yet run

---

## Full test pass checklist

- [ ] 1. Happy path
- [ ] 2a. Invalid Serper key
- [ ] 2b. SE throttle
- [ ] 2c. Serper budget
- [ ] 2d. Batch anomaly
- [ ] 2e. Mixed source failure
- [ ] 3. Kill switch
- [ ] 4. Idempotency

**Minimum to ship:** 1 + 2a + 2b + 3 all pass.
