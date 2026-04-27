# Blog Supply Gap Scanner

**Internal workflow ID:** WF3 (`cw5jHuwWIMH0xxt0`)
**Version:** 2.0.0 (productized)
**Owner:** Leonel Ulloa / L715 Studio
**Last audit:** 2026-04-11 ([AUDIT.md](./AUDIT.md))
**Status:** 🟢 PRODUCTION READY (after refactor — see REFACTOR.md)
**Tested n8n versions:** 1.60+

---

## Purpose

**Blog Supply Gap Scanner** identifies topics with **low written content competition** by scanning Google for each of your tracked keywords and filtering out social media noise (YouTube, Reddit, Twitter, LinkedIn, Facebook, etc.) to reveal only *real* blog articles. Fewer blog articles in the top 10 = bigger opportunity for content creators to dominate the space.

**Who this workflow is for:**
- SEO teams looking for low-competition keywords
- Bloggers and content marketers picking topics to dominate
- Content intelligence pipelines that need supply-side signals
- Agencies doing keyword research for clients

**What problem it solves:** When you search Google for a keyword and see 10 results, it matters *what kind* of results they are. A top-10 filled with social media posts and Quora threads means nobody has written a proper blog article — that's a gap. Manually filtering this for 20+ keywords every week is tedious. This workflow automates it.

**What success looks like:**
- Weekly, automated supply scoring for an unlimited list of keywords
- Clear "GAP / LOW / MODERATE / HIGH / SATURATED" labels per topic
- Historical tracking so you can see when topics get saturated
- Written article URLs saved so you can study what the competition looks like

---

## Walkthrough video

🎥 `{{LOOM_URL_TBD}}` — to be recorded after first deployment

---

## Trigger

**How this workflow starts:**
- **Scheduled:** Every Sunday at 7:00 AM (cron: `0 7 * * 0`)
- **Manual:** Can be triggered on-demand

Why this cadence: Blog supply doesn't change rapidly. Weekly scans give enough signal for trend detection without burning Serper quota.

---

## Inputs

Same as WF2: reads from the `topics` table in your database. Each row = one keyword scanned.

| Column | Type | Required | Description |
|---|---|---|---|
| `id` | integer | ✅ | Unique topic ID |
| `keyword` | text | ✅ | Search term |
| `language` | text | ✅ | `en` or `es` |
| `status` | text | ✅ | `active` (scanned) or `paused` (skipped) |

---

## Outputs

### 1. `blog_articles` table

Every blog article found is inserted (or updated if seen before):

| Column | What it captures |
|---|---|
| `url` | Full URL (unique constraint) |
| `topic_id` | Which topic matched |
| `title`, `snippet` | Article title and Google's excerpt |
| `source_domain` | e.g., `medium.com`, `example.com` |
| `published_date` | From Google's metadata (often null) |
| `times_seen` | How many weekly scans have found this article |
| `first_seen_at`, `last_seen_at` | Tracking timestamps |

### 2. `topic_weekly_stats` table (updated)

The scanner writes these fields per topic per week:

| Column | What it means |
|---|---|
| `blog_articles_found` | Number of *real* blog articles in top 10 Google results (after filter) |
| `blog_new_articles` | How many are brand-new this week |
| `supply_trend` | `new` / `growing` / `shrinking` / `stable` |

### 3. Per-topic supply score (in memory, returned in summary)

| Supply level | # of blog articles | Score | Interpretation |
|---|---|---|---|
| 🟢 **GAP** | 0-1 | 100 | Nobody has written about this. Write first, dominate. |
| 🟢 **LOW** | 2-3 | 80 | Thin competition. Great opportunity. |
| 🟡 **MODERATE** | 4-5 | 55 | Some competition. Differentiation matters. |
| 🔴 **HIGH** | 6-7 | 30 | Crowded space. Need a unique angle. |
| 🔴 **SATURATED** | 8-10 | 10 | Don't bother unless you have a radically better take. |

---

## External services used

| Service | Purpose | Paid? | Cost per run (est.) |
|---|---|---|---|
| **Serper API** | Google search results | **YES — paid** | ~$0.015 per 20 topics |
| **Supabase (PostgreSQL)** | Stores topics, articles, stats | Free tier works | $0 |
| **Notification channel** | Error alerts | Varies | $0 |

**Total estimated cost per run:** ~$0.02 (for 20 topics)
**Expected runs per week:** 1 (scheduled)
**Estimated monthly cost:** ~$0.10 at 20 topics

**Serper pricing (2026):**
- Free tier: 2,500 queries on signup
- Starter: $50/month for 50,000 queries ($0.001/query)
- The scanner uses **1 query per active topic**. 50 topics/week = 200/month = free tier lasts ~12 months.

---

## How to run this workflow

### Automatic
Runs every Sunday at 7:00 AM in your n8n instance's timezone. No manual action needed.

### Manual trigger
1. Open n8n → **Blog Supply Gap Scanner**
2. Click the **Manual Trigger** node → **Execute Node**
3. Wait 1-3 minutes depending on topic count
4. Check the final node's output — returns a supply analysis for every topic

---

## How to debug

### If the workflow fails

1. **Check notification channel** — error alert contains the failed topic and Serper response
2. **Open n8n → Executions → find the failed run** — look at the node with the red indicator
3. **Check Serper dashboard** at `https://serper.dev/dashboard` — are you over quota?
4. **Check the kill switch** — is this workflow's row in `workflow_kill_switch` set to `enabled=true`?

### Common errors and fixes

| Error | Cause | Fix |
|---|---|---|
| `401 Unauthorized` | Serper API key invalid or expired | Rotate key in `.env` and restart n8n |
| `429 Too Many Requests` | Monthly Serper plan limit hit | Wait for reset or upgrade plan |
| `KILL SWITCH ACTIVE` | Workflow disabled | Re-enable in kill switch table |
| `BATCH SIZE ANOMALY` | Topic count exceeds `MAX_TOPICS_PER_RUN` | Raise the cap OR investigate unexpected INSERTs |
| `CIRCUIT BREAKER OPEN` | 5+ errors in 5 minutes | Wait 30 min OR manually close breaker |

### Reading the summary

The final node returns a sorted list of supply analyses:

```json
{
  "message": "Blog Supply Scanner Complete",
  "articles_new": 42,
  "topics_processed": 20,
  "social_media_filtered": 87,
  "top_opportunities": [
    { "keyword": "n8n migration tool", "blog_articles": 1, "supply_level": "GAP", "supply_score": 100 },
    { "keyword": "ai for legal research", "blog_articles": 2, "supply_level": "LOW", "supply_score": 80 }
  ]
}
```

`top_opportunities` is sorted descending — the first items are the biggest gaps.

---

## Rollback

Same 8-step procedure as WF2 (see WF2 README.md for the full list). Pause workflow → flip kill switch → `git checkout` previous version → re-import → smoke test → re-enable.

---

## SLA

See [SLA.md](./SLA.md) for full terms when delivered to a client. Internal default: critical=4h/24h, non-critical=24h/weekly.

---

## Architecture

See [architecture.mermaid](./architecture.mermaid).

Flow: `Schedule → Kill switch → Serper quota check → Batch sanity → For each topic: (Serper query → domain filter → dedup) → Smart save → Weekly supply stats → Notify`

---

## Security

See [SECURITY.md](./SECURITY.md) for credentials inventory, rotation schedule, and least-privilege documentation.

---

## Testing

See [TEST.md](./TEST.md) for happy path + 4 failure modes + idempotency test.

---

## Handover & refactor

See [HANDOVER.md](./HANDOVER.md) for client delivery and [REFACTOR.md](./REFACTOR.md) for the 11 production-grade code changes.

---

## Change log

| Version | Date | Changes |
|---|---|---|
| 1.0 | 2026-02-16 | Initial workflow (internal L7AI use) |
| 2.0 | 2026-04-11 | Productized — env vars, kill switch, Serper quota tracker, batch cap, circuit breaker, spend cap, structured logs, docs |
