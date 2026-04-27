# Setup Guide: Blog Supply Gap Scanner

**Time to install:** ~20 minutes
**Prerequisites:** A running n8n instance (version 1.60+) + a Supabase account (or PostgreSQL database)

---

## Before you start — the checklist

- [ ] n8n instance running (self-hosted or cloud)
- [ ] Admin access to create credentials in n8n
- [ ] A Serper account (2,500 free queries on signup)
- [ ] A Supabase account (free tier works)
- [ ] WF2 - YouTube Topic Scanner is already installed (shares the `topics` and `workflow_kill_switch` tables)
- [ ] Your keyword list (minimum 1)

---

## Step 1 — Get your Serper API key

The scanner uses Serper to query Google search results.

1. Go to https://serper.dev/
2. Sign up for an account (free, no credit card for 2,500 queries)
3. Go to https://serper.dev/dashboard
4. Copy the **API Key** shown at the top (starts with a hex string)
5. Paste it into `.env` in Step 4 as `SERPER_API_KEY`

**Pricing reference:**
- Free: 2,500 queries on signup (used once, then you need a plan)
- Starter: $50/month → 50,000 queries → $0.001/query
- Pro: $375/month → 500,000 queries → $0.00075/query

For a 20-topic weekly scan you use 20 queries/week = 80/month. Even the free tier lasts ~30 months if this is your only usage.

---

## Step 2 — Set your Serper spend cap ⚠️ IMPORTANT

Serper does not have a dashboard-level hard cap — it stops at your plan limit. Monitor via:

1. Go to https://serper.dev/dashboard
2. Check "Credits remaining" — if you're on the free tier, watch that number
3. If you move to a paid plan, you can cap via your chosen tier (lower plan = lower max spend)

**For workflow-level protection:** this workflow has its own rate limiter (`MAX_QUERIES_PER_RUN`) that refuses to proceed past a documented cap. This is your safety net — see Step 6.

---

## Step 3 — Supabase setup

If you already ran WF2 setup, the `topics` and `workflow_kill_switch` tables already exist. Just add the Blog Supply Scanner tables:

```sql
-- Blog articles found by the scanner
CREATE TABLE IF NOT EXISTS blog_articles (
  id SERIAL PRIMARY KEY,
  url TEXT NOT NULL UNIQUE,
  topic_id INTEGER REFERENCES topics(id),
  title TEXT,
  snippet TEXT,
  source_domain TEXT,
  published_date TEXT,
  first_seen_at TIMESTAMPTZ,
  last_seen_at TIMESTAMPTZ,
  times_seen INTEGER DEFAULT 1,
  collected_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_blog_articles_topic ON blog_articles(topic_id);
CREATE INDEX IF NOT EXISTS idx_blog_articles_domain ON blog_articles(source_domain);

-- Register this workflow in the kill switch table
INSERT INTO workflow_kill_switch (workflow_id, enabled)
VALUES ('wf03-blog-supply-scanner', true)
ON CONFLICT DO NOTHING;
```

**If you didn't run WF2 setup yet,** first copy the base SQL from WF2's `SETUP.md` Step 2 (topics, workflow_kill_switch, rate_limit_log tables). Then add the Blog Supply SQL above.

---

## Step 4 — Copy the environment template

```bash
cd workflows/wf03-blog-supply-scanner
cp .env.example .env
```

Open `.env` and fill in:
- `SERPER_API_KEY` — from Step 1
- `SUPABASE_URL` and `SUPABASE_SERVICE_KEY` — same as WF2
- `NOTIFICATION_CHANNEL` + corresponding channel creds
- Tuning parameters (usually keep defaults)

**⚠️ Never commit `.env` to git.**

---

## Step 5 — Import the workflow into n8n

1. n8n → Workflows → Import from File
2. Select `import.json` from this folder (will be generated after REFACTOR.md is applied)
3. Workflow appears as **Blog Supply Gap Scanner**
4. Don't activate yet — configure credentials first

---

## Step 6 — Configure n8n environment variables

Same approach as WF2 — either set via docker-compose env vars or n8n Credentials. See WF2's SETUP.md Step 6 for full details.

---

## Step 7 — Choose your notification channel

Set `NOTIFICATION_CHANNEL=slack` (or telegram/email/webhook) in `.env`. Configure the corresponding channel credentials.

---

## Step 8 — Smoke test

### Happy path test
1. Ensure your `topics` table has 2-3 `active` rows
2. Open n8n → **Blog Supply Gap Scanner**
3. Click Manual Trigger → Execute Node
4. Wait for completion (under 60 seconds for 3 topics)
5. Verify:
   - [ ] Workflow finishes without errors
   - [ ] `blog_articles` table gains new rows (typically 5-15 per topic, after social filtering)
   - [ ] `topic_weekly_stats.blog_articles_found` is updated for each topic
   - [ ] Final node returns a `top_opportunities` list sorted by supply score

### Failure path test
1. Set `SERPER_API_KEY=invalid-key-12345` in `.env`
2. Restart n8n
3. Trigger manually
4. Verify:
   - [ ] First request fails with 401
   - [ ] Retry logic retries 3 times with backoff
   - [ ] Error workflow fires
   - [ ] Alert arrives in notification channel
5. Restore the real key
6. Re-run happy path to confirm recovery

### Budget test
1. Set `MAX_QUERIES_PER_RUN=2` temporarily
2. Trigger with 5+ topics
3. Verify:
   - [ ] Workflow processes only 2 topics
   - [ ] Notification says "3 topics deferred to next run"
4. Restore `MAX_QUERIES_PER_RUN=50`

---

## Step 9 — Activate the schedule

1. Open the workflow
2. Toggle **Active** → ON
3. Verify next scheduled run appears (Sunday 7am)

---

## Step 10 — Document your deployment

Create `deployments/{{your-company}}.md` with deployment date, keywords tracked, notification channel, and Serper plan tier.

---

## You're done 🎉

The scanner will run weekly on Sunday at 7am. Watch the notification channel for the first 2 weeks, then it runs itself.

---

## Need help?

- Stuck on setup? See [HANDOVER.md](./HANDOVER.md) → Support escalation
- Want to understand the architecture? [architecture.mermaid](./architecture.mermaid)
- Want to tune? [REFACTOR.md](./REFACTOR.md) lists every configurable parameter
