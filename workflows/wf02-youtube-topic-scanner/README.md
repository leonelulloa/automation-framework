# YouTube Topic Scanner

**Internal workflow ID:** WF2 (`xfSlOP2iZh4me9SI`)
**Version:** 2.0.0 (productized)
**Owner:** Leonel Ulloa / L715 Studio
**Last audit:** 2026-04-11 ([AUDIT.md](./AUDIT.md))
**Status:** 🟢 PRODUCTION READY (after refactor — see REFACTOR.md)
**Tested n8n versions:** 1.60+

---

## Purpose

**YouTube Topic Scanner** finds the highest-performing videos for any list of keywords, over the last 30 days, and scores them by how much they outperformed their channel's average — the **outlier score**. It tracks these videos week-over-week so you can see which topics are heating up, cooling down, or stable.

**Who this workflow is for:**
- Content creators picking which topics to cover next
- SEO teams tracking competitors' viral videos
- Content intelligence pipelines (like L7AI) that score topics by demand
- Agencies doing research-driven content planning

**What problem it solves:** Searching YouTube manually for "what's performing well on topic X" is slow, biased, and impossible at scale. This workflow automates discovery + outlier scoring + week-over-week tracking for an unlimited list of topics.

**What success looks like:**
- A weekly, automated feed of the top 5 videos per topic, scored by outlier performance
- Rising/declining trend detection
- Historical data you can query to answer "was this topic hot 3 months ago?"

---

## Walkthrough video

🎥 `{{LOOM_URL_TBD}}` — to be recorded after first deployment

---

## Trigger

**How this workflow starts:**
- **Scheduled:** Every Sunday at 6:00 AM (cron: `0 6 * * 0`)
- **Manual:** Can be triggered on-demand from the n8n UI

Why this cadence: YouTube's top videos don't change minute by minute. Weekly scans give enough signal for trend detection without burning quota.

---

## Inputs

The workflow reads from a **topics table** in your database. Each row defines one keyword to scan.

### Topics table schema (required)

| Column | Type | Required | Description |
|---|---|---|---|
| `id` | integer | ✅ | Unique topic ID |
| `keyword` | text | ✅ | The search term (e.g., "AI for small business") |
| `language` | text | ✅ | `en` or `es` — determines YouTube region and results language |
| `project_id` | integer | ⚪ | Optional — for grouping topics by project |
| `status` | text | ✅ | `active` (scanned) or `paused` (skipped) |

**Example rows:**
```
id | keyword                    | language | status
---|----------------------------|----------|--------
1  | AI for small business      | en       | active
2  | Claude vs ChatGPT          | en       | active
3  | automatización con IA      | es       | active
4  | n8n tutorials              | en       | paused
```

### Runtime inputs
None — the workflow is fully autonomous once configured. It reads the topics table on every run.

---

## Outputs

### 1. `youtube_videos` table (new or updated rows)

Every video found is inserted as new or updated if it was seen before:

| Column | What it captures |
|---|---|
| `video_id` | YouTube video ID (unique) |
| `topic_id` | Which topic this video matched |
| `title`, `channel_name`, `channel_subscribers` | Basic metadata |
| `view_count`, `like_count`, `comment_count` | Current engagement metrics |
| `outlier_score` | How much this video outperformed its channel's average (1.0 = average, 5.0 = 5x channel average) |
| `times_seen` | How many weekly scans have found this video |
| `view_velocity` | New views since last scan (detects viral acceleration) |
| `first_seen_at`, `last_seen_at` | Tracking timestamps |

### 2. `topic_weekly_stats` table (aggregated per topic per week)

| Column | What it captures |
|---|---|
| `topic_id`, `scan_week`, `scan_year` | Unique key |
| `yt_videos_found`, `yt_new_videos` | Volume metrics |
| `yt_avg_views`, `yt_max_views` | Performance summary |
| `yt_avg_outlier`, `yt_max_outlier` | Outlier performance |
| `yt_total_engagement` | Likes + comments across all videos |
| `demand_trend` | `rising` / `stable` / `declining` / `new` |

---

## External services used

| Service | Purpose | Paid? | Cost per run (est.) |
|---|---|---|---|
| **YouTube Data API v3** | Search videos, get video/channel stats | Free with quota | 0 (within 10K/day quota) |
| **Supabase (PostgreSQL)** | Stores topics, videos, weekly stats | Free tier works | $0 |
| **Notification channel** | Error alerts (Slack/Telegram/email) | Varies | $0 |

**Total estimated cost per run:** $0 (all within free tiers)
**Expected runs per week:** 1 (scheduled weekly scan)
**Estimated monthly cost:** $0

**YouTube quota usage per run:**
- `search.list`: 100 units per topic × typical 20 topics = 2,000 units
- `videos.list`: 1 unit × ~5 videos per topic × 20 topics = 100 units
- `channels.list`: 1 unit × ~unique channels per topic × 20 topics = ~200 units
- **Total per weekly run: ~2,300 units (of 10,000 daily quota)**

---

## How to run this workflow

### Automatic (normal operation)
The workflow runs automatically every Sunday at 6am in your n8n instance's timezone. No manual action required.

### Manual trigger (ad hoc scan)
1. Go to n8n → Workflows → **YouTube Topic Scanner**
2. Click the **Manual Trigger** node
3. Click **Execute Node**
4. Wait 2-10 minutes (depends on topic count)
5. Check output in the Weekly Stats node — it returns a summary

### Trigger after adding new topics
If you add topics to the table mid-week and want immediate coverage, use the manual trigger. The next scheduled run will also pick them up automatically.

---

## How to debug

### If the workflow fails

1. **Check the notification channel** — the error alert contains the failed topic, the error message, and often the fix hint.
2. **Open n8n → Executions → find the failed run** — click into it to see which node failed.
3. **Look at the error object** — it contains:
   - The topic being scanned when the error hit
   - The YouTube API response (if the error came from the API)
   - The Supabase response (if it came from the database)
4. **Check YouTube quota usage** at `https://console.cloud.google.com/apis/api/youtube.googleapis.com/quotas`
5. **Check the kill switch** — has `workflow_kill_switch` table got `enabled=true` for this workflow?

### Common errors and fixes

| Error message | Cause | Fix |
|---|---|---|
| `403 quotaExceeded` | Daily YouTube quota used | Wait until quota resets at midnight Pacific time, or request a quota increase from Google |
| `400 invalidArgument` | Topic keyword contains invalid characters | Check the `topics` table — strip any weird characters or emojis |
| `KILL SWITCH ACTIVE` | Workflow deliberately disabled | Check `workflow_kill_switch` table and flip `enabled` to `true` if you meant to re-enable |
| `No topics found` | All topics are `paused` or table is empty | Add `active` topics to the `topics` table |
| `Rate limiter tripped` | Workflow is making more calls than expected | Check for a bug in topic iteration; the default limit is 10 runs per day |

### Reading the weekly digest

At the end of every run, the Weekly Stats node returns a summary object:

```json
{
  "message": "YouTube Scanner Complete",
  "videos_new": 47,
  "videos_updated": 23,
  "weekly_stats_saved": 20,
  "topics_processed": 20,
  "topics_skipped": 0,
  "scan_errors": [],
  "scan_week": "2026-W15"
}
```

If `topics_skipped > 0` or `scan_errors` is not empty, investigate.

---

## Rollback

If a new version of this workflow breaks in production:

1. **Pause the workflow:** toggle Active → OFF in n8n
2. **Flip the kill switch:** `UPDATE workflow_kill_switch SET enabled = false WHERE workflow_id = 'wf02-youtube-scanner';`
3. **Re-import the previous version:**
   ```bash
   git log workflow.json
   git checkout <previous-commit> -- workflow.json
   ```
4. **Import into n8n:** Workflows → Import from File → select `workflow.json`
5. **Smoke test** with a single topic
6. **Re-enable kill switch:** `UPDATE workflow_kill_switch SET enabled = true WHERE workflow_id = 'wf02-youtube-scanner';`
7. **Re-activate** the workflow
8. **Post-mortem:** document what went wrong in `evidence/incidents/{{date}}.md`

---

## SLA

See [SLA.md](./SLA.md) for the full service level agreement when delivered to a client.

Internal default:
- Critical bug (scanner completely down): response 4h, fix 24h
- Non-critical bug: response 24h, fix within weekly release
- Feature request: reviewed monthly

---

## Architecture

See [architecture.mermaid](./architecture.mermaid) for the system diagram.

High-level flow: `Schedule trigger → Kill switch check → Fetch active topics → For each topic: (YouTube search → video stats → channel stats → outlier calc) → Smart save (insert/update) → Weekly stats aggregation → Notify`

---

## Security

See [SECURITY.md](./SECURITY.md) for:
- Credentials inventory (YouTube API key, Supabase service key)
- Rotation schedule
- Quota management strategy

---

## Testing

See [TEST.md](./TEST.md) for:
- Happy path test (real topic, verify output)
- Failure modes (invalid API key, quota exceeded, bad topic keyword)
- Kill switch test

---

## Handover (for client delivery)

See [HANDOVER.md](./HANDOVER.md) for client delivery checklist and support terms.

---

## Refactor spec

See [REFACTOR.md](./REFACTOR.md) for the complete list of code changes needed to bring the current workflow to production grade (this is what gets applied to the n8n workflow JSON when Leo says "refactor it").

---

## Change log

| Version | Date | Changes |
|---|---|---|
| 1.0 | 2026-02-16 | Initial workflow (internal L7AI use only) |
| 2.0 | 2026-04-11 | Productized — added env vars, kill switch, rate limiter, structured logs, full documentation, refactor spec |
