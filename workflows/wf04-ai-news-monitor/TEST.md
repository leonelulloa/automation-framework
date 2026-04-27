# Tests: AI News Monitor v2.0.0

**Last run:** 2026-04-11 (initial productization — not yet executed)
**Tester:** Leonel Ulloa
**Environment:** dev

---

## Test philosophy

Same 4-layer model: happy path + failure modes + kill switch + idempotency.

Minimum to ship: happy path + 2 failure modes + kill switch.

---

## 1. Happy path test

**Proves:** Scanner runs the full query list, fetches news from Serper, deduplicates by URL, writes to `news_articles`.

### Setup
1. Ensure `.env` is configured
2. Verify kill switch row: `SELECT * FROM workflow_kill_switch WHERE workflow_id = 'wf04-ai-news-monitor';`
3. Note baseline: `SELECT COUNT(*) FROM news_articles;` → `N_before`

### Steps
1. n8n → **AI News Monitor** → Manual Trigger → Execute Node
2. Wait 60-90 seconds (18 queries × ~3 seconds each)
3. Verify:
   - [ ] Workflow finishes without errors
   - [ ] `news_articles` has new rows: `N_after - N_before > 10`
   - [ ] Articles span multiple `news_type` values
   - [ ] `rate_limit_log` has 18 new rows
   - [ ] Summary includes `by_category` with all 4-5 categories
   - [ ] No error alerts

### Verify
```sql
-- Recent articles
SELECT source_domain, news_type, COUNT(*)
FROM news_articles
WHERE collected_at > NOW() - INTERVAL '5 minutes'
GROUP BY source_domain, news_type
ORDER BY count DESC;

-- Category distribution
SELECT news_type, COUNT(*)
FROM news_articles
WHERE collected_at > NOW() - INTERVAL '5 minutes'
GROUP BY news_type;
```

**Last run:** ⏸️ NOT YET RUN (pending refactor)

---

## 2. Failure mode tests

### 2a. Invalid Serper API key

**Setup:**
1. `cp .env .env.backup`
2. Set `SERPER_API_KEY=invalid-12345`
3. Restart n8n
4. Trigger workflow

**Expected:**
- [ ] First query fails with 401
- [ ] Retries 3 times with backoff
- [ ] Error workflow fires
- [ ] Alert arrives with: failed query text, HTTP status, Serper response body
- [ ] No rows written to `news_articles`
- [ ] No partial data — workflow exits cleanly

**Cleanup:** Restore `.env`, re-run happy path

**Last run:** ⏸️ Not yet run

---

### 2b. Serper budget exhausted

**Setup:**
1. Set `SERPER_MONTHLY_BUDGET_QUERIES=10` temporarily
2. Trigger workflow

**Expected:**
- [ ] First 10 queries succeed
- [ ] Query 11 detects budget overrun before hitting Serper
- [ ] Workflow throws `SERPER BUDGET EXCEEDED: 11/10 queries`
- [ ] Alert fires immediately
- [ ] Workflow exits with 10 queries processed, 8 skipped
- [ ] `rate_limit_log` shows 10 entries (not 18)

**Cleanup:** Restore `SERPER_MONTHLY_BUDGET_QUERIES=500`

**Last run:** ⏸️ Not yet run

---

### 2c. Invalid query list JSON

**Setup:**
1. Set `NEWS_SEARCH_QUERIES=[{ broken json`
2. Trigger workflow

**Expected:**
- [ ] Query list parse fails at first node
- [ ] Workflow throws `QUERY LIST PARSE ERROR: {specific JSON error}`
- [ ] Alert fires
- [ ] No Serper calls made (no budget wasted)

**Cleanup:** Restore valid JSON

**Last run:** ⏸️ Not yet run

---

### 2d. Empty query list

**Setup:**
1. Set `NEWS_SEARCH_QUERIES=[]`
2. Trigger workflow

**Expected:**
- [ ] Workflow detects empty list
- [ ] Logs a warning and exits cleanly (not an error — just "nothing to do")
- [ ] Summary returns `queries_used: 0, new_news: 0`

**Cleanup:** Restore default query list

**Last run:** ⏸️ Not yet run

---

## 3. Kill switch test

**Setup:**
```sql
UPDATE workflow_kill_switch
SET enabled = false, reason = 'Kill test'
WHERE workflow_id = 'wf04-ai-news-monitor';
```
Trigger workflow.

**Expected:**
- [ ] Exits at first node
- [ ] Error: `KILL SWITCH ACTIVE: Kill test`
- [ ] Zero Serper calls (verify via `SELECT COUNT(*) FROM rate_limit_log WHERE called_at > NOW() - INTERVAL '5 minutes';`)
- [ ] Alert fires

**Cleanup:**
```sql
UPDATE workflow_kill_switch SET enabled = true, reason = NULL
WHERE workflow_id = 'wf04-ai-news-monitor';
```

**Last run:** ⏸️ Not yet run

---

## 4. Idempotency test

**Proves:** Running twice in quick succession doesn't create duplicate `news_articles`.

**Setup:**
1. Run happy path. Note `N1 = COUNT(*) FROM news_articles`
2. Wait 1 minute
3. Run happy path again. Note `N2`

**Expected:**
- [ ] `N2 - N1` is small (a few genuinely new articles from the past minute, rest are updates)
- [ ] Stories seen in both runs have `times_seen = 2`
- [ ] `last_seen_at` updated to most recent run
- [ ] No duplicate URLs in `news_articles` (enforced by unique constraint)

**Last run:** ⏸️ Not yet run

---

## Full test pass checklist

- [ ] 1. Happy path
- [ ] 2a. Invalid API key
- [ ] 2b. Budget exhausted
- [ ] 2c. Invalid query list JSON
- [ ] 2d. Empty query list
- [ ] 3. Kill switch
- [ ] 4. Idempotency

**Minimum to ship:** 1 + 2a + 2b + 3 all pass.
