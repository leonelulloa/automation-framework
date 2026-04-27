# WF-ShortVideo — ROI Analysis

## What this workflow replaces

A short-form video (30-60 seconds, vertical 9:16) for Instagram Reels / TikTok / YouTube Shorts requires:

| Manual step | Realistic time | What the workflow does |
|---|---|---|
| Find matching B-roll clips | 5-8 min | Searches Pexels + Pixabay automatically, picks best match per scene |
| Download and resize clips to 1080x1920 | 2-3 min | Transcodes via ffmpeg on server |
| Generate AI voice narration | 3-5 min | ElevenLabs TTS with word-level timestamps |
| Sync subtitles to voice | 5-8 min | Automatic — uses exact word timing from ElevenLabs |
| Add branding (watermark, handle, progress bar) | 2-3 min | Built into the render pipeline |
| Export and upload final video | 2-3 min | Renders + uploads to cloud storage + saves to database |
| **Total per video** | **20-30 min** | **~90 seconds** |

*Times based on someone experienced with video editing tools doing this regularly — not a beginner.*

---

## Time savings

### Per video
- **Manual:** 20-30 minutes (average 25 min)
- **Automated:** ~90 seconds
- **Saved per video:** ~23 minutes

### Weekly (example: content creator posting 5 short videos/week)

| Scenario | Videos/week | Manual time | Automated time | Time saved/week |
|---|---|---|---|---|
| English only | 5 | 2h 5min | 8 min | **~2 hours** |
| Bilingual (EN + ES) | 10 | 4h 10min | 15 min | **~4 hours** |
| Agency (3 clients, bilingual) | 30 | 12h 30min | 45 min | **~12 hours** |

### Monthly

| Scenario | Time saved/month | Value at $30/hr | Value at $50/hr |
|---|---|---|---|
| Solo creator (5 videos/week) | ~8 hours | $240 | $400 |
| Bilingual creator (10/week) | ~16 hours | $480 | $800 |
| Agency (30/week) | ~48 hours | $1,440 | $2,400 |

---

## Running costs (what the client pays per video)

| Service | Cost per video | Notes |
|---|---|---|
| **ElevenLabs** (voice) | ~$0.05-0.15 | Depends on script length. 5 scenes × ~10 sec = ~$0.10 |
| **Pexels** (B-roll search) | Free | Free API, no cost |
| **Pixabay** (fallback search) | Free | Free API, no cost |
| **Cloudflare R2** (storage) | ~$0.01 | 2-5 MB per video, pennies |
| **Server** (n8n + Remotion) | ~$0.02 | ~90 sec of CPU time on a $30/mo server |
| **Total per video** | **~$0.10-0.20** | |

### Monthly cost (10 videos/week)

| Item | Monthly cost |
|---|---|
| ElevenLabs | ~$5-8 (Starter plan covers this) |
| Server (Hetzner CPX32) | $15-30 (shared with other workflows) |
| Cloudflare R2 | ~$1-2 |
| Pexels + Pixabay | Free |
| **Total** | **~$20-40/month** |

---

## ROI summary

| Metric | Solo creator | Bilingual | Agency |
|---|---|---|---|
| Time saved/month | 8 hours | 16 hours | 48 hours |
| Value of time saved | $240-400 | $480-800 | $1,440-2,400 |
| Running cost/month | ~$25 | ~$35 | ~$60 |
| **Net ROI/month** | **$215-375** | **$445-765** | **$1,380-2,340** |
| **Payback period** | First week | First week | First day |

---

## What this does NOT replace

- **Script writing** — someone (you or AI) still writes the video script
- **Creative direction** — choosing the mood, accent words, and scene structure
- **Review and approval** — you should watch the video before posting
- **Platform-specific optimization** — posting times, hashtags, captions

This workflow replaces the **production labor** — the repetitive finding, editing, syncing, and exporting that takes the same 25 minutes every single time regardless of the content.
