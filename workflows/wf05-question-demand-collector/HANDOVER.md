# Handover: Question Demand Collector

**Client:** {{CLIENT_NAME}}
**Handover date:** {{DATE}}
**Workflow version:** 2.0.0
**Delivered by:** Leonel Ulloa / L715 Studio

---

## What you're receiving

- ✅ `import.json` ready for your n8n
- ✅ `SETUP.md` 10-step install guide
- ✅ `.env.example` documented
- ✅ Loom walkthrough: {{LOOM_URL}}
- ✅ This handover document
- ✅ `SLA.md` signed service terms
- ✅ `AUDIT.md` verified production readiness

---

## Handover checklist

- [ ] Your n8n instance is running (v1.60+)
- [ ] I walked you through `SETUP.md` on screenshare
- [ ] You have a Serper account (or reused WF3/WF4 key)
- [ ] You understand Serper pricing (2,500 free, then $50/mo Starter)
- [ ] You created the `forum_questions` table
- [ ] You customized `STACK_SITES_EN` / `STACK_SITES_ES` if needed
- [ ] You imported the workflow and set all env vars
- [ ] You ran smoke test and verified `forum_questions` got rows from BOTH sources (PAA + Stack Exchange)
- [ ] You confirmed alerts arrive in your notification channel
- [ ] You tested the kill switch
- [ ] You know how to read the `forum_questions` table for content research

---

## Customizing Stack Exchange sites

The workflow defaults to 3 sites for English (`stackoverflow`, `superuser`, `webapps`) and 1 for Spanish (`es.stackoverflow`).

To add a new site:
1. Find the site ID at https://api.stackexchange.com/docs/sites
2. Add to `.env` → `STACK_SITES_EN` (comma-separated)
3. Restart n8n

Useful sites by niche:
- Legal tech → `law.stackexchange`
- Audio production → `sound.stackexchange`
- Photography → `photo.stackexchange`
- Ubuntu/Linux → `askubuntu`
- Math → `math.stackexchange`
- Writing → `writing.stackexchange`
- Gaming → `gaming.stackexchange`
- Cooking → `cooking.stackexchange`

---

## Credential handover procedure

Same 3 options as other workflows. Credentials never leave your instance after handover.

**Emergency Serper rotation:** https://serper.dev/dashboard → Settings → Regenerate → update `.env` → restart.

---

## Update cadence

Same as WF3/WF4:
- Monthly: bug fixes and small improvements
- Breaking updates: 30 days notice with migration guide
- Emergency: within 48h of discovery

---

## Support escalation

- **Self-service:** notification channel → README → execution history → Serper dashboard → SE status page
- **Standard support:** {{email | slack}} per SLA.md
- **Critical:** {{emergency_channel}}, 4h response

---

## Knowledge transfer

### The big picture
Question Demand Collector runs every Sunday at 9am. For each `active` topic, it:
1. Queries Google via Serper — extracts "People Also Ask" boxes and "Related Searches"
2. Queries Stack Exchange — fetches real questions with votes from 3 English sites (or 1 Spanish site)
3. Combines and deduplicates
4. Saves to `forum_questions`

The best questions are the ones with high Stack Exchange vote counts — those are questions real developers/users have actually upvoted.

### Reading the questions table

Top questions by votes (Stack Exchange):
```sql
SELECT question_text, vote_count, answer_count, source_url, topic_id
FROM forum_questions
WHERE source_platform = 'stack_exchange' AND last_seen_at > NOW() - INTERVAL '7 days'
ORDER BY vote_count DESC
LIMIT 20;
```

Google PAA questions (what Google thinks people search for):
```sql
SELECT question_text, topic_id, scan_week
FROM forum_questions
WHERE source_platform = 'people_also_ask' AND last_seen_at > NOW() - INTERVAL '7 days'
ORDER BY topic_id;
```

### The 3 things never to do
1. Edit the workflow in n8n UI without exporting JSON to git
2. Disable kill switch permanently
3. Hardcode any secret in a node

### The 3 things always to do
1. Watch notification channel first week
2. Query `forum_questions` weekly to find content ideas
3. Rotate Serper key every 90 days

---

## Acceptance

**Delivered by:** Leonel Ulloa / L715 Studio
Signature: _______________ Date: {{DATE}}

**Received by:** {{CLIENT_NAME}}
Signature: _______________ Date: {{DATE}}
