# AI News Monitor

**Internal workflow ID:** WF4 (`iOEjStK6WnzKHmh6`)
**Version:** 2.0.0 (productized)
**Owner:** Leonel Ulloa / L715 Studio
**Last audit:** 2026-04-11 ([AUDIT.md](./AUDIT.md))
**Status:** 🟢 PRODUCTION READY (after refactor — see REFACTOR.md)
**Tested n8n versions:** 1.60+

---

## Purpose

**AI News Monitor** scans Google News three times per week for the latest releases, updates, funding announcements, and integrations across the AI ecosystem. It maintains a deduplicated, structured news database you can query for trends, content inspiration, or competitor tracking.

**Who this workflow is for:**
- Content creators covering AI (needs fresh stories three times a week)
- Marketing teams tracking AI competitor launches
- Investors monitoring AI fundraising activity
- Product managers watching integration announcements
- Anyone who's tired of manually Googling "what happened in AI this week"

**What problem it solves:** Keeping up with the AI news cycle is a full-time job. This workflow runs 18 targeted search queries across 4 categories (releases, business, marketing, industry) every Sunday/Wednesday/Friday at 8am, deduplicates results by URL, tracks stories that keep appearing (signaling they're "breakout"), and stores everything in a queryable database.

**What success looks like:**
- A fresh news feed 3x/week with zero manual work
- Deduplication across runs (so "OpenAI launches X" doesn't show up 12 times)
- Returning-story detection (sticky news = viral news)
- Multi-language support (English + Spanish out of the box)

---

## Walkthrough video

🎥 `{{LOOM_URL_TBD}}` — to be recorded after first deployment

---

## Trigger

**How this workflow starts:**
- **Scheduled:** Sunday / Wednesday / Friday at 8:00 AM (cron: `0 8 * * 0,3,5`)
- **Manual:** Can be triggered on-demand

Why this cadence: AI news moves fast but not minute-to-minute. 3 runs per week catches major stories without spamming Serper. Total monthly API usage is ~234 queries — well within the free 2,500 tier.

---

## Inputs

### No database inputs (different from WF2 / WF3)

Unlike WF2 and WF3, this workflow does NOT read from a `topics` table. Instead, it uses a **configurable search query list** — 18 predefined searches across 4 categories.

In v2.0 (after refactor), the query list lives in `.env` as a JSON array, so you can edit without touching code.

### Default search queries (18 total)

**Category 1: AI tool releases & updates (5 queries)**
- `new AI tool released`
- `ChatGPT new feature update`
- `Claude AI update announcement`
- `Google Gemini new feature`
- `AI model release announcement`

**Category 2: AI for business (3 queries)**
- `AI integration business software`
- `AI automation tool small business`
- `no-code AI tool launched`

**Category 3: Marketing AI (3 queries)**
- `AI social media marketing tool`
- `AI content creation tool update`
- `AI video generation tool`

**Category 4: Industry news (3 queries)**
- `AI company funding raised`
- `AI pricing change free tier`
- `AI API new feature developer`

**Category 5: Spanish market (4 queries)**
- `herramienta inteligencia artificial nueva`
- `actualización ChatGPT novedad`
- `IA para negocios nueva integración`
- `automatización inteligencia artificial empresa`

**Tip:** You can add, remove, or replace queries via `.env` → `NEWS_SEARCH_QUERIES` (JSON array).

---

## Outputs

### `news_articles` table

Every news article is deduplicated by URL. Returning stories have `times_seen` incremented:

| Column | What it captures |
|---|---|
| `url` | Full URL (unique constraint) |
| `title` | Article headline |
| `snippet` | Google News excerpt |
| `source_domain` | e.g., `techcrunch.com`, `theverge.com` |
| `published_date` | From Google (often "2 hours ago") |
| `news_type` | `release` / `update` / `integration` / `funding` / `pricing` |
| `search_query` | Which query matched this article (for traceability) |
| `relevance_tags` | Tags like `['ai_tools', 'chatgpt']` |
| `times_seen` | How many runs found this article (sticky = viral) |
| `first_seen_at`, `last_seen_at` | Tracking timestamps |

### Run summary (returned by final node)

```json
{
  "message": "AI News Monitor Complete",
  "new_news": 23,
  "updated_news": 8,
  "by_category": {
    "release": 11,
    "update": 6,
    "funding": 4,
    "integration": 2
  },
  "queries_used": 18,
  "top_stories": [...]
}
```

---

## External services used

| Service | Purpose | Paid? | Cost per run |
|---|---|---|---|
| **Serper API** (`/news` endpoint) | Google News results | **YES** | ~$0.018 per 18 queries |
| **Supabase** | Stores `news_articles` | Free tier | $0 |
| **Notification channel** | Error alerts | Varies | $0 |

**Monthly cost estimate:**
- 3 runs/week × 4 weeks × 18 queries = 216 queries/month
- On Starter plan ($50/mo / 50K queries): ~$0.22/month of usage
- Free tier (2,500 queries): lasts ~11 months

---

## How to run this workflow

### Automatic
Fires Sun / Wed / Fri at 8am in your n8n instance's timezone.

### Manual trigger
1. n8n → **AI News Monitor** → Manual Trigger → Execute Node
2. Wait 1-2 minutes
3. Check output: summary shows new/updated counts and top stories

### Trigger from outside (optional — not enabled by default)
This workflow does NOT expose a webhook in v2.0 because it's schedule-driven only. If you want to trigger from outside (e.g., from a Slack slash command), you can add a Webhook Trigger via the n8n UI and link it to the same downstream nodes.

---

## How to debug

### If the workflow fails

1. **Check notification channel** for the error
2. **Open n8n → Executions** → find the failed run
3. **Check which query failed** — the error object includes `search_query`
4. **Check Serper dashboard** at https://serper.dev/dashboard — any plan issues?
5. **Check kill switch** — is `wf04-ai-news-monitor` row set to `enabled=true`?

### Common errors

| Error | Cause | Fix |
|---|---|---|
| `401 Unauthorized` | Serper key invalid | Rotate key, update `.env`, restart |
| `429 Too Many Requests` | Serper plan limit | Wait or upgrade plan |
| `KILL SWITCH ACTIVE` | Disabled deliberately | Re-enable in kill switch table |
| `QUERY LIST EMPTY` | `NEWS_SEARCH_QUERIES` env var is empty or invalid JSON | Fix `.env` |
| `SERPER BUDGET EXCEEDED` | Monthly query budget hit | Wait for reset or raise `SERPER_MONTHLY_BUDGET_QUERIES` |

---

## Rollback

Standard 8-step rollback procedure (same as WF2, WF3). Pause → flip kill switch → `git checkout` previous → re-import → smoke test → re-enable.

---

## SLA

See [SLA.md](./SLA.md).

---

## Architecture

See [architecture.mermaid](./architecture.mermaid).

Flow: `Schedule → Kill switch → Serper budget check → Rate limiter → Load query list → For each query: (Serper news query → extract articles → tag with category) → Dedup by URL → Smart save (insert new / update returning) → Notify summary`

---

## Security

See [SECURITY.md](./SECURITY.md).

---

## Testing

See [TEST.md](./TEST.md) — happy path + 4 failure modes + kill switch + idempotency.

---

## Handover & refactor

See [HANDOVER.md](./HANDOVER.md) and [REFACTOR.md](./REFACTOR.md).

---

## Change log

| Version | Date | Changes |
|---|---|---|
| 1.0 | 2026-02-16 | Initial internal L7AI version with hardcoded queries |
| 2.0 | 2026-04-11 | Productized — env vars, configurable query list, kill switch, Serper budget tracking, batch cap, structured logs, docs |
