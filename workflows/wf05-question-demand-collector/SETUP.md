# Setup Guide: Question Demand Collector

**Time to install:** ~20 minutes
**Prerequisites:** n8n (v1.60+), Supabase, Serper account

---

## Before you start

- [ ] n8n instance running
- [ ] Supabase with `topics` and `workflow_kill_switch` tables (from WF2/WF3 setup)
- [ ] Serper account (reuse from WF3/WF4 if you have it)
- [ ] `topics` table has `active` rows with keywords
- [ ] Notification channel configured

---

## Step 1 — Serper API key

Reuse from WF3 or WF4 if you have it. Otherwise sign up at https://serper.dev/ and grab the key.

The same Serper key powers multiple workflows — track cumulative monthly usage across all of them.

---

## Step 2 — Supabase schema

Add the `forum_questions` table:

```sql
CREATE TABLE IF NOT EXISTS forum_questions (
  id SERIAL PRIMARY KEY,
  topic_id INTEGER REFERENCES topics(id),
  question_text TEXT NOT NULL,
  source_platform TEXT NOT NULL,
  source_url TEXT,
  snippet TEXT,
  vote_count INTEGER DEFAULT 0,
  answer_count INTEGER DEFAULT 0,
  view_count INTEGER DEFAULT 0,
  is_answered BOOLEAN DEFAULT false,
  scan_week INTEGER,
  scan_year INTEGER,
  first_seen_at TIMESTAMPTZ,
  last_seen_at TIMESTAMPTZ,
  times_seen INTEGER DEFAULT 1,
  collected_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(topic_id, question_text, source_platform)
);

CREATE INDEX IF NOT EXISTS idx_forum_questions_topic ON forum_questions(topic_id);
CREATE INDEX IF NOT EXISTS idx_forum_questions_source ON forum_questions(source_platform);
CREATE INDEX IF NOT EXISTS idx_forum_questions_votes ON forum_questions(vote_count DESC);

-- Register workflow in kill switch
INSERT INTO workflow_kill_switch (workflow_id, enabled)
VALUES ('wf05-question-demand-collector', true)
ON CONFLICT DO NOTHING;
```

If you haven't run WF2 setup yet, also create the base tables (see WF2 `SETUP.md` → Step 2).

---

## Step 3 — Copy environment template

```bash
cd workflows/wf05-question-demand-collector
cp .env.example .env
```

Fill in Serper key, Supabase credentials, notification channel. The Stack Exchange API requires no authentication.

---

## Step 4 — Configure Stack Exchange sites (optional)

By default, WF5 scans 3 Stack Exchange sites for English topics and 1 for Spanish:
- English: `stackoverflow`, `superuser`, `webapps`
- Spanish: `es.stackoverflow`

You can customize this in `.env` via `STACK_SITES_EN` and `STACK_SITES_ES`. Add any Stack Exchange site:
- `serverfault` (sysadmin questions)
- `askubuntu` (Linux)
- `english.stackexchange` (English language questions)
- `workplace.stackexchange` (workplace advice)
- Full list at https://api.stackexchange.com/docs/sites

---

## Step 5 — Import workflow into n8n

Import `import.json` (generated after refactor). Don't activate yet.

---

## Step 6 — Configure env vars in n8n

Same approach as WF2/WF3/WF4 — docker-compose env vars or n8n Credentials.

---

## Step 7 — Notification channel

Set `NOTIFICATION_CHANNEL` in `.env` and fill corresponding creds.

---

## Step 8 — Smoke test

### Happy path
1. Ensure 2-3 `active` topics exist
2. n8n → **Question Demand Collector** → Manual Trigger → Execute Node
3. Wait 2-3 min (Stack Exchange adds latency)
4. Verify:
   - [ ] `forum_questions` has new rows
   - [ ] Questions split across `source_platform` values (PAA + Stack Exchange)
   - [ ] `topic_weekly_stats.forum_questions_found` updated
   - [ ] No error alerts

### Failure path
1. Set `SERPER_API_KEY=invalid`
2. Trigger
3. Verify retries → error workflow fires → alert arrives
4. Restore key

### Stack Exchange throttle test
1. Run the workflow 3 times in rapid succession (manually)
2. Expect: 3rd run may hit SE throttling, workflow should detect the 503/429 and back off gracefully
3. Verify: the run eventually completes or fails cleanly (no infinite retries)

---

## Step 9 — Activate schedule

Toggle workflow → Active ON. Next run: Sunday 9am.

---

## Step 10 — Document deployment

Create `deployments/{{company}}.md`.

---

## You're done 🎉

The collector runs weekly on Sunday at 9am. Query the `forum_questions` table to find content ideas:

```sql
-- Most-asked questions this week
SELECT question_text, source_platform, vote_count
FROM forum_questions
WHERE scan_week = EXTRACT(WEEK FROM NOW()) AND scan_year = EXTRACT(YEAR FROM NOW())
ORDER BY vote_count DESC NULLS LAST
LIMIT 20;
```

---

## Need help?

- [HANDOVER.md](./HANDOVER.md) → Support escalation
- [REFACTOR.md](./REFACTOR.md) → Tuning parameters
