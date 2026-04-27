# Setup Guide: YouTube Topic Scanner

**Time to install:** ~25 minutes
**Prerequisites:** A running n8n instance (self-hosted or cloud, version 1.60+)

---

## Before you start — the checklist

- [ ] You have an n8n instance running
- [ ] You have admin access to create credentials in n8n
- [ ] You have a Google Cloud account (free tier works)
- [ ] You have a Supabase account (free tier works) or equivalent PostgreSQL database
- [ ] You have ~25 minutes of uninterrupted time
- [ ] You have a list of keywords you want to track (minimum 1, maximum 200 per run)

---

## Step 1 — Get your YouTube Data API key

The scanner needs access to YouTube's API to search for videos and read stats.

1. Go to https://console.cloud.google.com/
2. Create a new project (or use an existing one)
3. Enable the **YouTube Data API v3**:
   - Navigate to APIs & Services → Library
   - Search for "YouTube Data API v3"
   - Click Enable
4. Create an API key:
   - APIs & Services → Credentials → Create Credentials → API Key
   - Copy the key — you'll paste it into `.env` in step 4
5. **Restrict the key** (recommended):
   - Click the pencil icon next to your new key
   - Under "API restrictions", select "Restrict key" and choose only YouTube Data API v3
   - Save

**Quota:** Free tier gives you 10,000 units/day. This workflow uses ~2,300 units per weekly run with 20 topics, so you're well under the limit.

**Spend cap:** YouTube API is free within quota. If you exceed quota, calls are rejected — you don't get charged. No billing setup needed.

---

## Step 2 — Get your Supabase credentials (or equivalent PostgreSQL)

The scanner stores topics, videos, and weekly stats in a database.

### If using Supabase (recommended)
1. Go to https://supabase.com/ → Create a new project
2. Once the project is ready, go to Project Settings → API
3. Copy these two values:
   - **Project URL** (looks like `https://abcdefghij.supabase.co`)
   - **service_role secret** (starts with `eyJhbG...`) — ⚠️ this is different from the `anon` key. Use `service_role` for the workflow.
4. Paste both into `.env` (step 4)

### Database schema
Run this SQL in Supabase → SQL Editor (or in your PostgreSQL client):

```sql
-- Topics you want to track
CREATE TABLE IF NOT EXISTS topics (
  id SERIAL PRIMARY KEY,
  keyword TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'en',
  project_id INTEGER,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Videos found by the scanner
CREATE TABLE IF NOT EXISTS youtube_videos (
  id SERIAL PRIMARY KEY,
  video_id TEXT NOT NULL UNIQUE,
  topic_id INTEGER REFERENCES topics(id),
  title TEXT,
  channel_id TEXT,
  channel_name TEXT,
  channel_subscribers INTEGER,
  view_count BIGINT,
  like_count INTEGER,
  comment_count INTEGER,
  published_at TIMESTAMPTZ,
  duration TEXT,
  tags TEXT[],
  outlier_score NUMERIC,
  first_seen_at TIMESTAMPTZ,
  last_seen_at TIMESTAMPTZ,
  times_seen INTEGER DEFAULT 1,
  prev_view_count BIGINT DEFAULT 0,
  view_velocity BIGINT DEFAULT 0,
  collected_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_youtube_videos_topic ON youtube_videos(topic_id);
CREATE INDEX IF NOT EXISTS idx_youtube_videos_outlier ON youtube_videos(outlier_score DESC);

-- Weekly aggregate stats per topic
CREATE TABLE IF NOT EXISTS topic_weekly_stats (
  id SERIAL PRIMARY KEY,
  topic_id INTEGER REFERENCES topics(id),
  scan_week INTEGER NOT NULL,
  scan_year INTEGER NOT NULL,
  scan_date DATE NOT NULL,
  yt_videos_found INTEGER DEFAULT 0,
  yt_new_videos INTEGER DEFAULT 0,
  yt_returning_videos INTEGER DEFAULT 0,
  yt_avg_views BIGINT DEFAULT 0,
  yt_max_views BIGINT DEFAULT 0,
  yt_avg_outlier NUMERIC DEFAULT 0,
  yt_max_outlier NUMERIC DEFAULT 0,
  yt_total_engagement BIGINT DEFAULT 0,
  demand_trend TEXT,
  UNIQUE(topic_id, scan_week, scan_year)
);

-- Kill switch table (shared across all workflows)
CREATE TABLE IF NOT EXISTS workflow_kill_switch (
  workflow_id TEXT PRIMARY KEY,
  enabled BOOLEAN DEFAULT true,
  disabled_by TEXT,
  disabled_at TIMESTAMPTZ,
  reason TEXT
);

-- Rate limit log (shared)
CREATE TABLE IF NOT EXISTS rate_limit_log (
  id SERIAL PRIMARY KEY,
  workflow_id TEXT NOT NULL,
  called_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rate_limit_lookup ON rate_limit_log(workflow_id, called_at DESC);

-- Register this workflow in the kill switch table
INSERT INTO workflow_kill_switch (workflow_id, enabled)
VALUES ('wf02-youtube-scanner', true)
ON CONFLICT DO NOTHING;
```

---

## Step 3 — Populate the topics table

Add the keywords you want to track:

```sql
INSERT INTO topics (keyword, language, status) VALUES
  ('your keyword 1', 'en', 'active'),
  ('your keyword 2', 'en', 'active'),
  ('your spanish keyword', 'es', 'active');
```

**Tips:**
- Start with 5-20 topics to test. You can add more later.
- Use specific keywords (e.g., "n8n tutorial" is better than "automation")
- Mix languages if needed — the scanner handles each topic's language independently
- Set `status='paused'` on topics you want to temporarily skip without deleting

---

## Step 4 — Copy the environment template

1. Copy `.env.example` to `.env` in the workflow folder:
   ```bash
   cp .env.example .env
   ```
2. Open `.env` in a text editor
3. Fill in each value using the keys you got in Steps 1 and 2

**⚠️ Never commit `.env` to git.** Only `.env.example` is safe to commit.

---

## Step 5 — Import BOTH workflows into n8n

This product ships with **two** workflow files. Both must be imported:

### 5a. Import the error handler FIRST
1. In n8n, go to **Workflows** → **Import from File**
2. Select `error-handler.json` from this folder
3. The workflow appears as **"WF2 Error Handler — YouTube Scanner"**
4. Note the new workflow's ID (visible in the URL: `n8n.yoursite.com/workflow/XXXX`)

### 5b. Import the main workflow
1. In n8n, go to **Workflows** → **Import from File**
2. Select `workflow.json` (or `import.json`) from this folder
3. The workflow appears as **"WF2 - YouTube Scanner (Production)"**
4. Open its **Settings** (gear icon) → set **Error Workflow** to the error handler you just imported in step 5a
5. **Do not activate it yet** — we need to configure credentials first

**Why two files?** n8n requires error handlers to be separate workflows (it's an n8n architecture rule). The error handler catches any unhandled errors from the main workflow and sends you an alert via your configured notification channel (Telegram, Slack, email, or webhook). Without it, errors are silent.

---

## Step 6 — Configure n8n credentials

The workflow reads all secrets from `.env`, but n8n needs those env vars loaded into its own environment. There are two ways:

### Option A: Set as n8n environment variables (recommended for self-hosted)
Edit your n8n docker-compose.yml or system env vars and add everything from `.env`:
```yaml
environment:
  - YOUTUBE_API_KEY=${YOUTUBE_API_KEY}
  - SUPABASE_URL=${SUPABASE_URL}
  - SUPABASE_SERVICE_KEY=${SUPABASE_SERVICE_KEY}
  - NOTIFICATION_CHANNEL=${NOTIFICATION_CHANNEL}
  - SLACK_WEBHOOK_URL=${SLACK_WEBHOOK_URL}
  # ... etc
```
Then restart n8n.

### Option B: n8n Credentials (for n8n Cloud)
n8n Cloud doesn't support custom env vars. Instead, create credentials:
1. n8n → Credentials → New → Header Auth → Name: `YouTube API` → Value: your key
2. n8n → Credentials → New → Supabase API → paste URL + service_role key
3. Edit the imported workflow → update node references to use these credentials

---

## Step 7 — Choose your notification channel

The workflow sends alerts for errors and kill-switch trips.

In your `.env`, set:
```
NOTIFICATION_CHANNEL=slack
```

Options: `slack`, `telegram`, `email`, `webhook`.

Then fill in the credentials for the channel you chose (see `.env.example` for each).

---

## Step 8 — Smoke test

Before activating the weekly schedule, run a manual smoke test.

### Happy path test
1. Go to n8n → **YouTube Topic Scanner**
2. Click the **Manual Trigger** node → **Execute Node**
3. Wait for the workflow to finish (1-5 min depending on topic count)
4. Check Supabase:
   - `youtube_videos` should have new rows
   - `topic_weekly_stats` should have one row per active topic
5. Check your notification channel — should NOT receive an error

### Failure path test
1. Deliberately break the YouTube key: set `YOUTUBE_API_KEY=invalid-key` in `.env` temporarily
2. Trigger the workflow manually
3. Verify:
   - The workflow retries 3 times
   - The error workflow fires
   - An alert arrives in your notification channel
4. Restore the real key
5. Re-run the happy path to confirm recovery

---

## Step 9 — Activate the schedule

Once smoke tests pass:

1. Open the workflow in n8n
2. Toggle **Active** → ON
3. The next scheduled run will fire on Sunday at 6am (your n8n instance timezone)
4. Verify by checking n8n → Workflows → the schedule shows "Next run: {{date}}"

---

## Step 10 — Document your deployment

Inside `deployments/` in this workflow folder, create `my-company.md`:

```markdown
# Deployment: {{Your company}}

**Deployed:** {{date}}
**Deployed by:** {{your name}}
**n8n instance:** {{URL}}
**Topics tracked:** {{number}}
**Notification channel:** {{slack|telegram|email|webhook}}

## Custom configuration
- MAX_TOPICS_PER_RUN: 50
- NOTIFICATION_CHANNEL: slack
- Schedule: Sunday 6am ET

## Credentials location
Stored in: {{1Password | Bitwarden | etc}}
```

---

## You're done 🎉

The scanner is now running weekly in your n8n instance.

**What to check in the first week:**
- Does the Sunday run fire automatically?
- Does `youtube_videos` accumulate data?
- Does `topic_weekly_stats` get one row per topic per week?
- Do you see any error alerts?

If everything is clean for the first two weeks, you can forget about it — it runs itself from here.

---

## Need help?

- **Stuck on setup?** See [HANDOVER.md](./HANDOVER.md) → Support escalation
- **Want to see how it was built?** See [README.md](./README.md) and [architecture.mermaid](./architecture.mermaid)
- **Want to tune it?** See [REFACTOR.md](./REFACTOR.md) for every configurable parameter
