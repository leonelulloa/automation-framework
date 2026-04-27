# Handover: AI News Monitor

**Client:** {{CLIENT_NAME}}
**Handover date:** {{DATE}}
**Workflow version:** 2.0.0
**Delivered by:** Leonel Ulloa / L715 Studio

---

## What you're receiving

- ✅ `import.json` ready for your n8n
- ✅ `SETUP.md` 10-step install guide
- ✅ `.env.example` with fully documented variables
- ✅ Default `NEWS_SEARCH_QUERIES` list (18 queries, customizable)
- ✅ Loom walkthrough: {{LOOM_URL}}
- ✅ This handover document
- ✅ `SLA.md` signed service terms
- ✅ `AUDIT.md` verified production readiness

---

## Handover checklist

- [ ] You have your own n8n instance (v1.60+)
- [ ] I walked you through `SETUP.md` on screenshare
- [ ] You created your Serper account (or reused existing from WF3)
- [ ] You understand Serper pricing (2,500 free → $50/mo Starter)
- [ ] You created the `news_articles` table in Supabase
- [ ] You customized `NEWS_SEARCH_QUERIES` if needed, or kept the defaults
- [ ] You imported the workflow and set all env vars
- [ ] You ran smoke test and verified `news_articles` got new rows
- [ ] You confirmed alerts arrive in your chosen notification channel
- [ ] You tested the kill switch
- [ ] You know the 3x/week schedule (Sun/Wed/Fri 8am)

---

## Customizing the news queries

This is the most important customization for this workflow. Your default `NEWS_SEARCH_QUERIES` has 18 AI-focused queries. You can:

### Add a new query
Edit `.env`, add an object to the JSON array:
```json
{ "query": "AI for dental clinics", "category": "release", "tags": ["healthcare", "ai_tools"] }
```
Restart n8n.

### Remove a query you don't care about
Delete the corresponding object from the JSON array. Restart n8n.

### Replace the whole list (different niche)
Wipe the array and fill it with your niche-specific queries:
```json
[
  { "query": "new legal tech tool", "category": "release", "tags": ["legal"] },
  { "query": "law firm software update", "category": "update", "tags": ["legal"] }
]
```

**Cost impact:** more queries = more Serper usage. Keep under `MAX_QUERIES_PER_RUN` (default 25).

---

## Credential handover procedure

Same as WF2/WF3. 3 options (self-install / temporary access / shared vault). Credentials never leave your instance after handover.

Emergency rotation: regenerate at https://serper.dev/dashboard, update `.env`, restart, verify with happy path.

---

## Update cadence

- **Monthly:** Bug fixes and small improvements
- **Breaking updates:** 30 days notice, migration guide included
- **Emergency patches:** Within 48h of discovery (security, budget protection)

---

## Support escalation

Same as WF2/WF3:
- **Self-service:** Check notification channel, README → How to debug, execution history
- **Standard support:** {{email | slack}} per SLA.md
- **Critical:** {{emergency_channel}}, 4h response

---

## Knowledge transfer

### The big picture
AI News Monitor runs 3 times per week at 8am. It executes a list of ~18 search queries on Google News (via Serper), deduplicates articles by URL, and writes everything to `news_articles`. Articles that appear in multiple runs have `times_seen > 1` — those are "sticky" stories, often signals of a trending topic.

### Reading the news_articles table
Daily digest query:
```sql
SELECT news_type, title, source_domain, times_seen
FROM news_articles
WHERE last_seen_at > NOW() - INTERVAL '7 days'
ORDER BY times_seen DESC, last_seen_at DESC
LIMIT 50;
```

Stories with `times_seen > 2` are what you want to pay attention to — they've been picked up by multiple search queries, meaning they're being covered broadly.

### The 3 things never to do
1. Set `MAX_QUERIES_PER_RUN` higher than your Serper plan allows
2. Put the full Serper key directly in a Code node (use `$env` always)
3. Disable the kill switch permanently

### The 3 things always to do
1. Watch notification channel for the first 2 weeks
2. Review the `news_articles` table weekly to spot trends
3. Tune the query list quarterly to match your evolving interests

---

## Acceptance

**Delivered by:** Leonel Ulloa / L715 Studio
Signature: _______________ Date: {{DATE}}

**Received by:** {{CLIENT_NAME}}
Signature: _______________ Date: {{DATE}}
