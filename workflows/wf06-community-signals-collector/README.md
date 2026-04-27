# Community Signals Collector

**Internal workflow ID:** WF6 (`iIdb9vgXHRh4oBA7`)
**Version:** 2.0.0 (productized)
**Owner:** Leonel Ulloa / L715 Studio
**Last audit:** 2026-04-11 ([AUDIT.md](./AUDIT.md))
**Status:** 🟢 PRODUCTION READY (after refactor — see REFACTOR.md)
**Tested n8n versions:** 1.60+

---

## Purpose

**Community Signals Collector** listens to what people are saying about your tracked topics on the platforms where real conversations happen — Reddit, Twitter/X, and Quora. It runs Google searches with site filters to surface discussions, questions, tips, complaints, and resources from the community, then classifies each result so you can quickly see what kind of conversation each post is.

**Who this workflow is for:**
- Content creators who want to know what their audience is actually talking about
- Product managers tracking user complaints and feature requests
- Marketing teams spotting viral discussions before they peak
- Anyone tired of manually scrolling Reddit and Twitter looking for signals

**What problem it solves:** Native search on Reddit, Twitter, and Quora is either bad (Reddit's search) or API-gated (Twitter/X). The workaround is to use Google with site filters — Google indexes community content well and returns it in a structured way. This workflow automates that across 3 platforms for an unlimited list of topics, weekly.

**What success looks like:**
- Weekly feed of community discussions across 3 major platforms
- Automatic classification: question / tip / complaint / resource / announcement / discussion
- Language-aware classification (English + Spanish)
- Deduplicated by URL across runs

---

## Walkthrough video

🎥 `{{LOOM_URL_TBD}}` — post-refactor recording

---

## Trigger

- **Scheduled:** Every Saturday at 6:00 AM (cron: `0 6 * * 6`)
- **Manual:** On-demand via n8n UI

Why Saturday 6am: community posts from the prior week are fully indexed by Google by then. Earlier runs miss Thursday/Friday posts.

---

## Inputs

Reads from the `topics` table — same as WF2/WF3/WF5.

---

## Outputs

### `community_signals` table

Every community post is deduplicated by `(topic_id, url)`:

| Column | What it captures |
|---|---|
| `topic_id` | Which topic matched |
| `title` | Post title (from Google's SERP) |
| `url` | Direct link to the post |
| `snippet` | Google's excerpt |
| `source_platform` | `reddit`, `twitter`, `quora` |
| `post_type` | `question`, `tip`, `complaint`, `resource`, `announcement`, `discussion` |
| `search_position` | Where it ranked in Google's results (1-10) |
| `published_date` | Google's date metadata (often null) |
| `scan_week`, `scan_year` | Temporal tracking |

### `topic_weekly_stats` table (updated)

- `community_signals_found` — total posts this week
- `community_signals_new` — new this week
- `reddit_signals` / `twitter_signals` / `quora_signals` — platform-specific counts
- `community_questions` — posts classified as questions

---

## Post classification

The workflow classifies each post into one of 6 categories via regex pattern matching:

| Category | English patterns | Spanish patterns |
|---|---|---|
| **question** | how/what/why/when/where/which/can i/should i/is it/does/do you/has anyone/anyone know/help with/advice/recommend | cómo/qué/por qué/porque/cuándo/dónde/cuál/puedo/debería/alguien/ayuda/consejo/recomend |
| **tip** | tip/trick/hack/pro tip | consejo/truco |
| **complaint** | problem/issue/broken/bug/error/fail/frustrat | problema/error/fallo |
| **resource** | guide/tutorial/resource/tool/list | guía/tutorial/herramienta/lista |
| **announcement** | announce/launch/release/new/update/introducing | anunci/lanz/nueva?o? |
| **discussion** | (default if no match) | (default) |

**Tip:** Classification rules are configurable — you can add or remove patterns via `.env` → `POST_TYPE_PATTERNS`.

---

## External services used

| Service | Purpose | Paid? | Cost per run |
|---|---|---|---|
| **Serper API** (`/search` with site filters) | Google search restricted to reddit/twitter/quora | **YES** | ~$0.06 per 20 topics |
| **Supabase** | Stores signals + stats | Free tier | $0 |
| **Notification channel** | Alerts | Varies | $0 |

**IMPORTANT — budget planning:**

This workflow is the **highest Serper consumer** of all L1 workflows:
- 20 topics × 3 platforms = **60 Serper queries per run**
- 4 weekly runs/month = **240 queries/month** per 20 topics

| Topics | Queries/week | Queries/month | Free tier exhausts in |
|---|---|---|---|
| 10 | 30 | 120 | ~21 months |
| 20 | 60 | 240 | ~10 months |
| 50 | 150 | 600 | ~4 months |
| 100 | 300 | 1,200 | ~2 months |
| 200 | 600 | 2,400 | ~1 month (exactly the free tier) |

**If you track 100+ topics,** plan to upgrade to Starter tier ($50/mo for 50K queries).

---

## How to run

### Automatic
Runs Saturday at 6am in your n8n timezone.

### Manual
n8n → **Community Signals Collector** → Manual Trigger → Execute Node. Wait 3-8 min for 20 topics.

---

## How to debug

### Common errors

| Error | Cause | Fix |
|---|---|---|
| `401 Unauthorized` | Bad Serper key | Rotate in `.env` |
| `429 Too Many Requests` | Serper plan limit | Upgrade plan or wait |
| `KILL SWITCH ACTIVE` | Disabled | Re-enable |
| `SERPER BUDGET EXCEEDED` | Monthly cap hit | Wait for reset or raise cap |
| `PLATFORM MISMATCH` | Google returned off-platform results | Normal — filtered in code, not an error |

### Reading the summary

```json
{
  "message": "Community Signals Collector Complete",
  "signals_saved": 127,
  "by_type": {
    "question": 34,
    "discussion": 42,
    "tip": 11,
    "complaint": 18,
    "resource": 15,
    "announcement": 7
  },
  "by_platform": {
    "reddit": 58,
    "twitter": 41,
    "quora": 28
  },
  "queries_used": 60
}
```

---

## Rollback

Same 8-step procedure as WF2.

---

## Architecture

See [architecture.mermaid](./architecture.mermaid).

Flow: `Schedule → Kill switch → Serper budget → Rate limiter → Fetch topics → For each topic: (query reddit + query twitter + query quora → classify posts → dedup) → Smart save → Weekly stats → Notify`

---

## Security, Testing, Handover

- [SECURITY.md](./SECURITY.md)
- [TEST.md](./TEST.md) — happy path + 4 failure modes + kill switch
- [HANDOVER.md](./HANDOVER.md)
- [REFACTOR.md](./REFACTOR.md) — 12 code changes + configurable classification

---

## Change log

| Version | Date | Changes |
|---|---|---|
| 1.0 | 2026-02-16 | Initial L7AI version with hardcoded platforms and classification rules |
| 2.0 | 2026-04-11 | Productized — env vars, kill switch, Serper budget, configurable platforms + classification, structured logs, docs |
