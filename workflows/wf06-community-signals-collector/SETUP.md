# Setup Guide: Community Signals Collector

**Time to install:** ~15 minutes
**Prerequisites:** n8n (v1.60+), Supabase, Serper account

---

## Before you start

- [ ] n8n instance running
- [ ] Supabase with `topics` and `workflow_kill_switch` tables (from WF2/WF3 setup)
- [ ] Serper account with enough budget (see pricing note below)
- [ ] `topics` table populated
- [ ] Notification channel ready

### Pricing heads-up

This workflow uses **3 Serper queries per topic** — more than any other L1 collector. Budget accordingly:

| Topics tracked | Queries/month | Serper plan needed |
|---|---|---|
| Under 50 | Under 600 | Free tier OK |
| 50-200 | 600-2,400 | Free tier + upgrade reminder |
| 200-1000 | 2,400-12,000 | Starter ($50/mo) |
| 1000+ | 12,000+ | Pro ($375/mo) or custom |

---

## Step 1 — Serper API key

Reuse from WF3/WF4/WF5 if you have it. Otherwise:
1. Sign up at https://serper.dev/
2. Copy key from https://serper.dev/dashboard
3. Paste into `.env` in Step 4

---

## Step 2 — Supabase schema

Add the `community_signals` table:

```sql
CREATE TABLE IF NOT EXISTS community_signals (
  id SERIAL PRIMARY KEY,
  topic_id INTEGER REFERENCES topics(id),
  title TEXT,
  url TEXT NOT NULL,
  snippet TEXT,
  source_platform TEXT NOT NULL,
  post_type TEXT NOT NULL,
  search_position INTEGER,
  published_date TEXT,
  scan_week INTEGER,
  scan_year INTEGER,
  collected_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(topic_id, url)
);

CREATE INDEX IF NOT EXISTS idx_community_signals_topic ON community_signals(topic_id);
CREATE INDEX IF NOT EXISTS idx_community_signals_platform ON community_signals(source_platform);
CREATE INDEX IF NOT EXISTS idx_community_signals_type ON community_signals(post_type);

-- Register workflow in kill switch
INSERT INTO workflow_kill_switch (workflow_id, enabled)
VALUES ('wf06-community-signals-collector', true)
ON CONFLICT DO NOTHING;
```

Also make sure `topic_weekly_stats` table has the community-related columns (it should if you already ran WF2 setup). If not, add:

```sql
ALTER TABLE topic_weekly_stats
ADD COLUMN IF NOT EXISTS community_signals_found INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS community_signals_new INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS reddit_signals INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS twitter_signals INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS quora_signals INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS community_questions INTEGER DEFAULT 0;
```

---

## Step 3 — Copy environment template

```bash
cd workflows/wf06-community-signals-collector
cp .env.example .env
```

Fill in Serper, Supabase, notification channel. Key new variable: `PLATFORMS` — defaults to `reddit.com,twitter.com,quora.com` but you can add or remove.

---

## Step 4 — Customize platforms (optional)

The default platforms are reddit, twitter, and quora. You can customize `.env` → `PLATFORMS`:

```
PLATFORMS=reddit.com,twitter.com,quora.com,news.ycombinator.com
```

**Cost impact:** each added platform = one more Serper query per topic per run. Be mindful of budget.

**Other platforms worth considering:**
- `news.ycombinator.com` — Hacker News (tech discussions)
- `producthunt.com` — product launches and reviews
- `indiehackers.com` — bootstrapper conversations
- `dev.to` — developer blog posts with community comments
- `medium.com` — longer-form community content (heavy on Medium users)

---

## Step 5 — Customize post classification (optional)

Default classification uses built-in regex patterns. You can override via `.env` → `POST_TYPE_PATTERNS` (JSON).

Example:
```json
{
  "question": ["how|what|why", "cómo|qué|por qué"],
  "tip": ["tip|hack|pro tip", "consejo|truco"],
  "complaint": ["broken|frustrated|problem", "problema|error"]
}
```

Each category has regex patterns per language. Leave empty (`{}`) to use built-in defaults.

---

## Step 6 — Import workflow into n8n

Import `import.json` (generated after refactor). Don't activate yet.

---

## Step 7 — Configure env vars in n8n

Same approach as other workflows.

---

## Step 8 — Smoke test

### Happy path
1. Ensure 2-3 topics are `active`
2. n8n → **Community Signals Collector** → Manual Trigger → Execute Node
3. Wait 2-3 minutes (3 platforms × 2-3 topics)
4. Verify:
   - [ ] `community_signals` gains 20-50 rows
   - [ ] Posts split across `source_platform` values (reddit/twitter/quora)
   - [ ] Posts classified into different `post_type` values
   - [ ] `topic_weekly_stats` updated with community columns
   - [ ] No error alerts

### Dedup test
Run it twice:
1. First run: N1 new rows
2. Second run: nearly 0 new rows (most updated)

### Failure test
1. Set `SERPER_API_KEY=invalid`
2. Trigger → retries → error workflow → alert
3. Restore key

---

## Step 9 — Activate schedule

Toggle Active ON. Next run: Saturday 6am.

---

## Step 10 — Document deployment

Create `deployments/{{company}}.md`.

---

## You're done 🎉

Query `community_signals` to find content ideas:

```sql
-- Most common complaints this week (great for content angles)
SELECT title, source_platform, topic_id
FROM community_signals
WHERE post_type = 'complaint' AND scan_week = EXTRACT(WEEK FROM NOW())
ORDER BY topic_id;

-- Unanswered community questions (high-value content opportunities)
SELECT title, source_platform, url
FROM community_signals
WHERE post_type = 'question' AND scan_week = EXTRACT(WEEK FROM NOW())
LIMIT 30;
```

---

## Need help?

- [HANDOVER.md](./HANDOVER.md) → Support escalation
- [REFACTOR.md](./REFACTOR.md) → Tuning parameters
