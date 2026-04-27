# Question Demand Collector

**Internal workflow ID:** WF5 (`QrUIifx731ieYGOJ`)
**Version:** 2.0.0 (productized)
**Owner:** Leonel Ulloa / L715 Studio
**Last audit:** 2026-04-11 ([AUDIT.md](./AUDIT.md))
**Status:** 🟢 PRODUCTION READY (after refactor — see REFACTOR.md)
**Tested n8n versions:** 1.60+

---

## Purpose

**Question Demand Collector** captures the real questions people are asking about your tracked topics — from Google's "People Also Ask" boxes, from Google's "Related Searches", and from Stack Exchange sites (Stack Overflow, Super User, Web Apps, and the Spanish counterparts). All questions are deduplicated, scored by vote count where available, and saved with their source for traceability.

**Who this workflow is for:**
- Content creators who want to write what people are *actually* asking
- SEO teams building FAQ content
- Product managers tracking user confusion
- Anyone who wants to turn "what real humans type into Google" into content briefs

**What problem it solves:** You can't write content that answers questions if you don't know what questions people have. Manually searching Google for every keyword, reading the PAA boxes, and checking Stack Exchange takes hours per topic. This workflow does it weekly on autopilot.

**What success looks like:**
- Hundreds of real, human-asked questions per topic per week
- Deduplication across sources (a question on both Google PAA and Stack Exchange appears once with both sources noted)
- Engagement signals (Stack Exchange votes, answer counts, view counts)
- Language-aware handling (English questions from US Stack sites, Spanish questions from es.stackoverflow)

---

## Walkthrough video

🎥 `{{LOOM_URL_TBD}}` — post-refactor recording

---

## Trigger

- **Scheduled:** Every Sunday at 9:00 AM (cron: `0 9 * * 0`)
- **Manual:** On-demand via n8n UI

Why this cadence: PAA boxes change slowly. Stack Exchange questions for a given keyword stabilize after a few weeks. Weekly scans catch new questions without spamming either source.

---

## Inputs

Reads from the `topics` table — same as WF2 and WF3.

| Column | Required | Description |
|---|---|---|
| `id`, `keyword`, `language`, `status` | ✅ | See WF2 README |

---

## Outputs

### `forum_questions` table

Every question found is deduplicated by `(topic_id, question_text, source_platform)`:

| Column | What it captures |
|---|---|
| `topic_id` | Which topic this question matches |
| `question_text` | The actual question |
| `source_platform` | `people_also_ask`, `related_search`, or `stack_exchange` |
| `source_url` | Link to the source (for SE questions, the Stack thread) |
| `snippet` | First few sentences of the answer (when available) |
| `vote_count` | Stack Exchange score (null for Google sources) |
| `answer_count` | Stack Exchange answer count (null for Google sources) |
| `view_count` | Stack Exchange view count (null for Google) |
| `is_answered` | Stack Exchange flag (null for Google) |
| `first_seen_at`, `last_seen_at`, `times_seen` | Tracking |
| `scan_week`, `scan_year` | Temporal tracking |

### `topic_weekly_stats` table (updated)

- `forum_questions_found` — total questions this week
- `forum_new_questions` — new this week

---

## External services used

| Service | Purpose | Paid? | Cost per run |
|---|---|---|---|
| **Serper API** (`/search`) | Google SERP with PAA + Related Searches | **YES** | ~$0.02 per 20 topics |
| **Stack Exchange API** | Questions from SE sites | Free (rate-limited) | $0 |
| **Supabase** | Stores questions + stats | Free tier | $0 |
| **Notification channel** | Alerts | Varies | $0 |

**Rate limit notes:**
- **Serper:** Same as WF3/WF4 — shared monthly budget if you reuse the key
- **Stack Exchange:** 30 requests/second unauthenticated; ~10K requests/day. Well beyond our usage.

**Cost estimate:**
- 20 topics × 1 Serper query = 20 queries/week = 80/month → $0.08/mo on Starter plan
- Stack Exchange is free

---

## How to run

### Automatic
Runs Sunday at 9am in your n8n timezone.

### Manual trigger
1. n8n → **Question Demand Collector** → Manual Trigger → Execute Node
2. Wait 2-5 minutes (20 topics × ~10 seconds each — Stack Exchange adds latency)
3. Summary shows total questions found, split by source

---

## How to debug

### Common errors

| Error | Cause | Fix |
|---|---|---|
| `401 Unauthorized` (Serper) | Bad Serper key | Rotate in `.env` |
| `503 Stack Exchange throttled` | Hit SE rate limit | Workflow waits 60s and retries (built-in) |
| `BUDGET EXCEEDED` | Monthly Serper budget hit | Wait for reset or raise budget |
| `KILL SWITCH ACTIVE` | Disabled | Re-enable in kill switch table |
| `No questions for topic X` | PAA missing + SE has no matches | Normal — not every topic yields questions every week |

### Reading the summary

```json
{
  "message": "Question Demand Collector Complete",
  "questions_inserted": 142,
  "questions_updated": 38,
  "topics_processed": 20,
  "total_paa_questions": 87,
  "total_stack_questions": 93,
  "top_question_topics": [
    { "keyword": "n8n automation", "total_questions": 28, "paa_questions": 12, "stack_questions": 16, "sample_questions": [...] }
  ]
}
```

---

## Rollback

Same 8-step procedure as WF2.

---

## Architecture

See [architecture.mermaid](./architecture.mermaid).

Flow: `Schedule → Kill switch → Serper budget + SE rate check → Fetch topics → For each topic: (Serper PAA + Related → classify questions → SE API per site → combine) → Smart save → Weekly stats → Notify`

---

## Security, Testing, Handover

- [SECURITY.md](./SECURITY.md) — credentials, rotation, SE throttling policy
- [TEST.md](./TEST.md) — 5 failure modes including dual API
- [HANDOVER.md](./HANDOVER.md) — client delivery
- [REFACTOR.md](./REFACTOR.md) — 12 code changes

---

## Change log

| Version | Date | Changes |
|---|---|---|
| 1.0 | 2026-02-16 | Initial L7AI version |
| 2.0 | 2026-04-11 | Productized — dual API safety, SE-specific rate handling, docs |
