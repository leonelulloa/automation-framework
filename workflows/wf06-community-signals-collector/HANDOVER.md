# Handover: Community Signals Collector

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
- [ ] **You understand this workflow is the HIGHEST Serper consumer** (3 queries per topic per run)
- [ ] You have a Serper account with appropriate plan tier for your topic count
- [ ] You created the `community_signals` table
- [ ] You added community columns to `topic_weekly_stats`
- [ ] You customized `PLATFORMS` if needed (default: reddit, twitter, quora)
- [ ] You customized `POST_TYPE_PATTERNS` if your niche has different language
- [ ] You imported the workflow and set all env vars
- [ ] You ran smoke test and verified `community_signals` got rows from all 3 platforms
- [ ] You confirmed alerts arrive in your notification channel
- [ ] You tested the kill switch

---

## Budget planning — the most important customization

This workflow uses 3x more Serper queries than WF3 or WF5. Plan accordingly:

| Your topics | Monthly queries (this workflow only) | Recommended Serper plan |
|---|---|---|
| Under 20 | Under 240 | Free tier |
| 20-50 | 240-600 | Free tier + watch usage |
| 50-200 | 600-2,400 | Free tier — exhausts in ~1 month |
| 200-1000 | 2,400-12,000 | **Starter ($50/mo)** |
| 1000+ | 12,000+ | **Pro ($375/mo) or custom** |

**Critical:** If you also run WF3, WF4, WF5 on the same Serper key, their usage ADDS to this. Track cumulative monthly usage across all 4 workflows.

---

## Customizing platforms

The default platforms are `reddit.com, twitter.com, quora.com`. You can:

### Add a platform
Edit `.env` → `PLATFORMS=reddit.com,twitter.com,quora.com,news.ycombinator.com`
- Each added platform = +1 Serper query per topic per run
- So adding Hacker News turns 60 queries/run into 80 queries/run for 20 topics

### Remove a platform
If Twitter/X isn't producing useful results anymore (it's shrinking in Google's index), remove it:
`PLATFORMS=reddit.com,quora.com`
- Now: 40 queries/run for 20 topics (33% savings)

### Add niche platforms
- Tech → `news.ycombinator.com`, `dev.to`, `stackexchange.com`
- Products → `producthunt.com`, `indiehackers.com`
- General discussion → `medium.com`

---

## Customizing post classification

Defaults cover English and Spanish. For other languages OR domain-specific vocabulary, override `POST_TYPE_PATTERNS`:

```json
{
  "question": {
    "en": "\\b(how|why|can you|is it)",
    "fr": "\\b(comment|pourquoi|peut-on)"
  },
  "complaint": {
    "en": "\\b(broken|frustrated|issue)",
    "fr": "\\b(cassé|frustré|problème)"
  }
}
```

Adds French support in one env var change.

---

## Credential handover

Same as other workflows — 3 options (self-install / temporary access / shared vault). Credentials never leave your instance after handover.

**Emergency Serper rotation:** https://serper.dev/dashboard → Regenerate → update `.env` → restart.

---

## Update cadence

- Monthly: bug fixes, new platform support
- Breaking: 30 days notice with migration guide
- Emergency: within 48h

---

## Support escalation

- **Self-service:** notification channel → README → execution history → Serper dashboard
- **Standard:** {{email | slack}} per SLA.md
- **Critical:** {{emergency_channel}}, 4h response

---

## Knowledge transfer

### The big picture
Community Signals Collector runs every Saturday at 6am. For each active topic, it queries Google for each platform (e.g., `site:reddit.com n8n automation`), extracts the top 10 community posts, classifies each by type (question/tip/complaint/etc), and saves to `community_signals`.

### Reading the signals table

**Most useful queries:**

```sql
-- Recent complaints (great for content angles)
SELECT title, source_platform, topic_id, url
FROM community_signals
WHERE post_type = 'complaint'
AND last_seen_at > NOW() - INTERVAL '7 days'
ORDER BY topic_id, scan_week DESC;

-- Unanswered community questions
SELECT title, source_platform, url, topic_id
FROM community_signals
WHERE post_type = 'question'
AND scan_week = EXTRACT(WEEK FROM NOW())
LIMIT 30;

-- Platform distribution for a topic
SELECT source_platform, post_type, COUNT(*)
FROM community_signals
WHERE topic_id = 42
GROUP BY source_platform, post_type
ORDER BY source_platform;
```

### The 3 things never to do
1. Ignore the Serper budget — this workflow burns it fastest
2. Add too many platforms without increasing `SERPER_MONTHLY_BUDGET_QUERIES`
3. Disable the pre-check — it exists to prevent surprise bills

### The 3 things always to do
1. Watch notification channel first 2 weeks
2. Review `community_signals` weekly for content ideas
3. Monitor Serper dashboard monthly to confirm usage matches expectation

---

## Acceptance

**Delivered by:** Leonel Ulloa / L715 Studio
Signature: _______________ Date: {{DATE}}

**Received by:** {{CLIENT_NAME}}
Signature: _______________ Date: {{DATE}}
