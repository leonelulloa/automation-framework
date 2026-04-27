# Tests: YouTube Topic Scanner v2.0.0

**Last run:** 2026-04-11 (initial productization)
**Last tester:** Leonel Ulloa
**Test environment:** dev

---

## Test philosophy

The scanner is tested at 4 levels before shipping:
1. **Happy path** — does it scan real topics and produce correct output?
2. **Failure modes** — does it handle API failures, quota exhaustion, bad keywords?
3. **Kill switch** — can we stop it?
4. **Rate limiter** — does it refuse to run past its daily cap?

Minimum to ship: happy path + 2 failure modes + kill switch all pass.

---

## 1. Happy path test

**What it proves:** The scanner fetches real topics, calls YouTube, calculates outlier scores, and writes to Supabase correctly.

### Setup
1. In your Supabase `topics` table, insert 2-3 test topics:
   ```sql
   INSERT INTO topics (keyword, language, status) VALUES
     ('n8n tutorial', 'en', 'active'),
     ('ai for business', 'en', 'active'),
     ('automatización n8n', 'es', 'active');
   ```
2. Make sure your `.env` is configured and n8n has the env vars loaded
3. Ensure kill switch row exists: `SELECT * FROM workflow_kill_switch WHERE workflow_id = 'wf02-youtube-scanner';`

### Steps
1. Open n8n → **YouTube Topic Scanner**
2. Click the **Manual Trigger** node
3. Click **Execute Node**
4. Wait for execution to complete (should be under 60 seconds for 3 topics)

### Expected behavior
- [ ] Workflow completes without errors
- [ ] `youtube_videos` table gains 15-30 new rows (3 topics × ~5-10 videos each)
- [ ] Each row has `outlier_score` populated (not null, typically 0.1-10.0)
- [ ] `topic_weekly_stats` gains 3 rows (one per topic, current week)
- [ ] No error alerts in notification channel
- [ ] Execution summary returns something like: `{ videos_new: 20, videos_updated: 0, weekly_stats_saved: 3, topics_processed: 3 }`

### How to verify
```sql
-- Should return 15-30 rows
SELECT * FROM youtube_videos WHERE collected_at > NOW() - INTERVAL '5 minutes';

-- Should return 3 rows
SELECT * FROM topic_weekly_stats WHERE scan_week = EXTRACT(WEEK FROM NOW()) AND scan_year = EXTRACT(YEAR FROM NOW());
```

### Last run result
```
Date: 2026-04-11 15:30
Tester: Leonel Ulloa
Result: ⏸️ NOT YET RUN (refactor pending — see REFACTOR.md)
Evidence: will be saved to /evidence/test-runs/happy-path-2026-04-11/
```

---

## 2. Failure mode tests

### 2a. Invalid YouTube API key

**What it proves:** The workflow handles auth failures gracefully — retries then escalates, no partial data.

**Setup:**
1. Back up `.env`: `cp .env .env.backup`
2. Set `YOUTUBE_API_KEY=AIzaInvalidKey12345`
3. Restart n8n (or reload env vars)
4. Trigger the workflow

**Expected behavior:**
- [ ] First API call fails with `403 API key not valid`
- [ ] Retry logic retries 3 times with exponential backoff
- [ ] After 3 failures, workflow throws structured error
- [ ] Error workflow fires and sends alert to notification channel
- [ ] Alert contains: `workflow_id`, `topic_keyword` that failed, `YouTube API response body`, timestamp
- [ ] No rows written to `youtube_videos` or `topic_weekly_stats`

**Cleanup:**
1. `cp .env.backup .env` → restart n8n
2. Re-run happy path to confirm recovery

**Last run:** ⏸️ Not yet run

---

### 2b. YouTube quota exhausted (simulated)

**What it proves:** The workflow detects quota exhaustion and stops cleanly instead of hammering the API with failing calls.

**Setup:**
1. In `.env`, set `YOUTUBE_DAILY_QUOTA=1` (so the limit trips after 1 unit)
2. Trigger the workflow

**Expected behavior:**
- [ ] Rate limiter detects quota exceeded after first call
- [ ] Workflow throws `YOUTUBE QUOTA EXCEEDED` error
- [ ] Workflow exits cleanly (no partial processing of topics)
- [ ] Alert fires with the message "YouTube quota hit limit X with Y calls"
- [ ] `rate_limit_log` table shows the call that tripped the limit

**Cleanup:**
1. Restore `YOUTUBE_DAILY_QUOTA=8000` in `.env`
2. Re-run happy path

**Last run:** ⏸️ Not yet run

---

### 2c. Batch size sanity check

**What it proves:** If the `topics` table suddenly has 10,000 entries, the workflow refuses to process more than `MAX_TOPICS_PER_RUN` and alerts.

**Setup:**
1. Temporarily insert 100 dummy topics: `INSERT INTO topics (keyword, language, status) SELECT 'test-' || i, 'en', 'active' FROM generate_series(1,100) i;`
2. Set `MAX_TOPICS_PER_RUN=50` in `.env`
3. Trigger the workflow

**Expected behavior:**
- [ ] Input validation step sees 100+ active topics
- [ ] Since 100 < hard cap, processes only the first 50 (not an error)
- [ ] Alert fires: "100 active topics detected, processing 50 per run — next 50 will be processed on next run"
- [ ] No error, just a notice

**Alternative:** If you set `MAX_TOPICS_PER_RUN=30` and topics = 100, expect:
- [ ] Input validation detects batch > threshold
- [ ] Workflow processes 30, logs a warning
- [ ] Returns summary noting 70 topics deferred

**Cleanup:**
1. `DELETE FROM topics WHERE keyword LIKE 'test-%';`
2. Reset `MAX_TOPICS_PER_RUN=50`

**Last run:** ⏸️ Not yet run

---

## 3. Kill switch test

**What it proves:** You can stop this workflow instantly from any database client.

**Setup:**
1. Flip the kill switch:
   ```sql
   UPDATE workflow_kill_switch
   SET enabled = false, reason = 'Kill switch test', disabled_at = NOW()
   WHERE workflow_id = 'wf02-youtube-scanner';
   ```
2. Trigger the workflow

**Expected behavior:**
- [ ] Workflow exits at the very first node
- [ ] Error: `KILL SWITCH ACTIVE: Kill switch test`
- [ ] No downstream nodes execute
- [ ] No YouTube API calls made (verify: check Google Cloud console quota usage — should be zero new units)
- [ ] Alert fires (kill switch trips always notify)

**Cleanup:**
1. Re-enable:
   ```sql
   UPDATE workflow_kill_switch
   SET enabled = true, reason = NULL, disabled_at = NULL
   WHERE workflow_id = 'wf02-youtube-scanner';
   ```
2. Re-run happy path

**Last run:** ⏸️ Not yet run

---

## 4. Idempotency test

**What it proves:** Running the scanner twice on the same day doesn't create duplicate `youtube_videos` rows — instead it UPDATEs existing ones with fresh stats.

**Setup:**
1. Run happy path once. Note `SELECT COUNT(*) FROM youtube_videos;` — call it `N1`
2. Wait 1 minute
3. Run happy path again. Note `SELECT COUNT(*) FROM youtube_videos;` — call it `N2`

**Expected behavior:**
- [ ] `N2 - N1` should be small or zero — the same videos should be UPDATED, not duplicated
- [ ] `times_seen` should increment for videos seen in both runs
- [ ] `last_seen_at` should be more recent for updated videos
- [ ] `view_velocity` should reflect the delta since first scan

**Last run:** ⏸️ Not yet run

---

## Running all tests at once

When you run a full test pass, tick these boxes:

- [ ] 1. Happy path
- [ ] 2a. Invalid API key
- [ ] 2b. Quota exhausted
- [ ] 2c. Batch size sanity
- [ ] 3. Kill switch
- [ ] 4. Idempotency

**Minimum to ship:** 1 + 2a + 2b + 3 all pass.

---

## Test evidence folder

All test logs live in:
```
./evidence/test-runs/{{date}}-{{test-name}}/
├── input.json          (what was sent)
├── output.json         (what came back)
├── execution.log       (n8n execution export)
└── notes.md            (observations)
```

Keep these for 30 days for audit defense.
