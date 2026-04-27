# Setup Guide: AI News Monitor

**Time to install:** ~15 minutes
**Prerequisites:** n8n (v1.60+), Supabase, Serper account

---

## Before you start

- [ ] n8n instance running
- [ ] Supabase account (or PostgreSQL equivalent)
- [ ] Serper account (reuse from WF3 if you have it)
- [ ] Notification channel configured (Slack, Telegram, email, or webhook)
- [ ] The kill switch table already exists (from WF2 or WF3 setup)

---

## Step 1 — Get your Serper API key

If you already ran WF3 setup, you have this. Reuse the same key — same Serper account can power multiple workflows.

Otherwise:
1. Sign up at https://serper.dev/
2. Copy key from https://serper.dev/dashboard
3. Paste into `.env` in Step 4

---

## Step 2 — Supabase schema

Add the `news_articles` table to your existing Supabase database:

```sql
CREATE TABLE IF NOT EXISTS news_articles (
  id SERIAL PRIMARY KEY,
  url TEXT NOT NULL UNIQUE,
  title TEXT,
  snippet TEXT,
  source_domain TEXT,
  published_date TEXT,
  news_type TEXT,
  search_query TEXT,
  relevance_tags TEXT[],
  first_seen_at TIMESTAMPTZ,
  last_seen_at TIMESTAMPTZ,
  times_seen INTEGER DEFAULT 1,
  content_status TEXT DEFAULT 'new',
  collected_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_news_articles_type ON news_articles(news_type);
CREATE INDEX IF NOT EXISTS idx_news_articles_collected ON news_articles(collected_at DESC);

-- Register this workflow in kill switch
INSERT INTO workflow_kill_switch (workflow_id, enabled)
VALUES ('wf04-ai-news-monitor', true)
ON CONFLICT DO NOTHING;
```

**Note:** If you haven't run WF2 or WF3 setup yet, you also need `workflow_kill_switch` and `rate_limit_log` tables. See WF2's `SETUP.md` → Step 2 for the base SQL.

---

## Step 3 — Copy environment template

```bash
cd workflows/wf04-ai-news-monitor
cp .env.example .env
```

Fill in:
- `SERPER_API_KEY` — from Step 1
- `SUPABASE_URL`, `SUPABASE_SERVICE_KEY` — from your Supabase project
- `NOTIFICATION_CHANNEL` + corresponding creds
- `NEWS_SEARCH_QUERIES` — the JSON array of search queries (defaults to 18, can customize)

**Never commit `.env` to git.**

---

## Step 4 — Customize the search query list (optional)

The default list has 18 queries across releases, business, marketing, and industry news. You can edit `NEWS_SEARCH_QUERIES` in `.env` to:

- **Remove** queries you don't care about (e.g., remove Spanish queries if you're English-only)
- **Add** queries specific to your niche (e.g., `"AI for dental clinics"`)
- **Replace** generic queries with competitor-specific ones (e.g., `"OpenAI new release"` → `"[your company] new release"`)

The JSON format:
```json
[
  { "query": "new AI tool released", "category": "release", "tags": ["ai_tools"] },
  { "query": "ChatGPT new feature update", "category": "update", "tags": ["chatgpt", "model_update"] }
]
```

Categories: `release`, `update`, `integration`, `funding`, `pricing`.

---

## Step 5 — Import into n8n

1. n8n → Workflows → Import from File
2. Select `import.json` (generated after REFACTOR.md is applied)
3. Workflow appears as **AI News Monitor**
4. Don't activate yet

---

## Step 6 — Configure env vars in n8n

Same approach as WF2/WF3 — either docker-compose env vars or n8n Credentials for n8n Cloud.

---

## Step 7 — Choose notification channel

Set `NOTIFICATION_CHANNEL` in `.env` to `slack`, `telegram`, `email`, or `webhook`. Fill corresponding credentials.

---

## Step 8 — Smoke test

### Happy path test
1. n8n → **AI News Monitor** → Manual Trigger → Execute Node
2. Wait 1-2 minutes
3. Verify:
   - [ ] Workflow completes without errors
   - [ ] `news_articles` table has new rows (typically 40-90, depending on news cycle)
   - [ ] Articles are distributed across `news_type` categories
   - [ ] Summary shows counts by category
   - [ ] No error alerts

### Verify dedup
Run it again immediately:
1. Note `SELECT COUNT(*) FROM news_articles;` → `N1`
2. Trigger workflow
3. Note count → `N2`
4. Expected: `N2 - N1` is small (most articles already exist → updated not inserted)

### Failure test
1. Set `SERPER_API_KEY=invalid` in `.env`
2. Trigger workflow
3. Verify retries → error workflow fires → alert arrives
4. Restore key

---

## Step 9 — Activate schedule

1. Open workflow → toggle **Active** ON
2. Verify next run is Sunday, Wednesday, OR Friday 8am (whichever comes first)

---

## Step 10 — Document deployment

Create `deployments/{{your-company}}.md`:

```markdown
# Deployment: {{Company}}

Deployed: {{date}}
n8n instance: {{URL}}
Custom queries: {{count}} (edited from default 18)
Notification: {{channel}}
Serper plan: {{free | starter | pro}}
```

---

## You're done 🎉

News Monitor runs 3x/week automatically. Check notification channel for the first week to catch any setup issues.

Read the `news_articles` table daily/weekly to spot trends. Articles with `times_seen > 2` are viral across multiple runs.

---

## Need help?

- See [HANDOVER.md](./HANDOVER.md) → Support escalation
- See [REFACTOR.md](./REFACTOR.md) for tuning parameters
