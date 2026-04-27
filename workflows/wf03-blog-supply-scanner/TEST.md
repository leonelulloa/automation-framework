# Tests: Blog Supply Gap Scanner v2.0.0

**Last run:** 2026-04-11 (initial productization)
**Tester:** Leonel Ulloa
**Environment:** dev

---

## Test philosophy

Same 4-layer model as WF2: happy path + failure modes + kill switch + idempotency.

Minimum to ship: happy path + 2 failure modes + kill switch.

---

## 1. Happy path test

**Proves:** Scanner queries Serper, filters social media, deduplicates, and writes to Supabase correctly.

### Setup
1. Ensure `topics` table has 2-3 `active` rows with English keywords
2. Verify `.env` is configured
3. Verify kill switch row: `SELECT * FROM workflow_kill_switch WHERE workflow_id = 'wf03-blog-supply-scanner';`
4. Note current row count: `SELECT COUNT(*) FROM blog_articles;` → `N_before`

### Steps
1. n8n → **Blog Supply Gap Scanner** → Manual Trigger → Execute Node
2. Wait ~60 seconds
3. Verify results:
   - [ ] No errors in execution
   - [ ] `blog_articles` table has new rows: `N_after - N_before > 0`
   - [ ] `topic_weekly_stats.blog_articles_found` is updated for each topic
   - [ ] Summary output includes `top_opportunities` sorted by supply score
   - [ ] `social_media_filtered` in summary > 0 (means filter is working — social results were excluded)
   - [ ] No error alerts in notification channel

### How to verify
```sql
-- Should return new rows
SELECT * FROM blog_articles WHERE collected_at > NOW() - INTERVAL '5 minutes';

-- Should have rows for this week
SELECT topic_id, blog_articles_found, supply_trend
FROM topic_weekly_stats
WHERE scan_week = EXTRACT(WEEK FROM NOW()) AND scan_year = EXTRACT(YEAR FROM NOW());
```

### Last run
```
Date: 2026-04-11 — ⏸️ NOT YET RUN (refactor pending)
```

---

## 2. Failure mode tests

### 2a. Invalid Serper API key

**Setup:**
1. `cp .env .env.backup`
2. Set `SERPER_API_KEY=invalid-12345`
3. Restart n8n
4. Trigger workflow

**Expected:**
- [ ] First request fails with 401
- [ ] Retries 3 times with exponential backoff
- [ ] Error workflow fires
- [ ] Alert arrives in notification channel
- [ ] Alert contains: topic that failed, HTTP status, Serper response body
- [ ] No rows written to `blog_articles`

**Cleanup:** `cp .env.backup .env` → restart → re-run happy path

**Last run:** ⏸️ Not yet run

---

### 2b. Serper monthly budget exhausted (simulated)

**Setup:**
1. Set `SERPER_MONTHLY_BUDGET_QUERIES=1` temporarily
2. Trigger workflow (should fail on the 2nd topic)

**Expected:**
- [ ] First topic processes normally
- [ ] Before 2nd topic, quota check detects budget hit
- [ ] Workflow throws `SERPER BUDGET EXCEEDED: 2/1 queries this month`
- [ ] Alert fires immediately
- [ ] Workflow exits cleanly with 1 topic completed, rest skipped

**Cleanup:** Restore `SERPER_MONTHLY_BUDGET_QUERIES=2500`

**Last run:** ⏸️ Not yet run

---

### 2c. Batch size anomaly

**Setup:**
1. Temporarily insert dummy topics: `INSERT INTO topics (keyword, language, status) SELECT 'test-' || i, 'en', 'active' FROM generate_series(1,200) i;`
2. Keep `MAX_TOPICS_PER_RUN=50`
3. Trigger workflow

**Expected:**
- [ ] Batch size check detects 200+ active topics
- [ ] Since 200 > 2x the cap, workflow throws `TOPIC COUNT ANOMALY`
- [ ] Alert fires
- [ ] No Serper queries made

**Cleanup:** `DELETE FROM topics WHERE keyword LIKE 'test-%';`

**Last run:** ⏸️ Not yet run

---

### 2d. Domain filter sanity

**Proves:** The social media filter actually filters social media.

**Setup:**
1. Insert a test topic that would return lots of social media in Google:
   ```sql
   INSERT INTO topics (keyword, language, status) VALUES ('elon musk tweets', 'en', 'active');
   ```
2. Trigger workflow

**Expected:**
- [ ] Scanner runs the query
- [ ] Summary shows `social_media_filtered > 5` (most results should be Twitter/X, Reddit, YouTube)
- [ ] Only rows from non-social domains land in `blog_articles`
- [ ] No rows in `blog_articles` should have `source_domain` matching the blocklist

### Verification query
```sql
SELECT source_domain, COUNT(*)
FROM blog_articles
WHERE topic_id = (SELECT id FROM topics WHERE keyword = 'elon musk tweets')
GROUP BY source_domain;
-- Should NOT include: youtube.com, twitter.com, reddit.com, etc.
```

**Cleanup:** `DELETE FROM topics WHERE keyword = 'elon musk tweets';`

**Last run:** ⏸️ Not yet run

---

## 3. Kill switch test

**Setup:**
```sql
UPDATE workflow_kill_switch SET enabled = false, reason = 'Kill test'
WHERE workflow_id = 'wf03-blog-supply-scanner';
```
Trigger workflow.

**Expected:**
- [ ] Workflow exits at first node
- [ ] Error: `KILL SWITCH ACTIVE: Kill test`
- [ ] No Serper calls (verify in Serper dashboard — credits unchanged)
- [ ] Alert fires

**Cleanup:**
```sql
UPDATE workflow_kill_switch SET enabled = true, reason = NULL
WHERE workflow_id = 'wf03-blog-supply-scanner';
```

**Last run:** ⏸️ Not yet run

---

## 4. Idempotency test

**Proves:** Running twice on the same day doesn't create duplicate `blog_articles`.

**Setup:**
1. Run happy path. Note `N1 = COUNT(*) FROM blog_articles`
2. Wait 1 minute
3. Run happy path again. Note `N2 = COUNT(*) FROM blog_articles`

**Expected:**
- [ ] `N2 - N1` is near zero — most articles were UPDATED not inserted
- [ ] `times_seen` increments for articles seen in both runs
- [ ] `last_seen_at` updates to more recent timestamp
- [ ] No duplicate URLs (enforced by unique constraint)

**Last run:** ⏸️ Not yet run

---

## Full test pass checklist

- [ ] 1. Happy path
- [ ] 2a. Invalid API key
- [ ] 2b. Budget exhausted
- [ ] 2c. Batch anomaly
- [ ] 2d. Domain filter sanity
- [ ] 3. Kill switch
- [ ] 4. Idempotency

**Minimum to ship:** 1 + 2a + 2b + 3 all pass.
