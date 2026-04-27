# automation-framework

> A production-grade content automation platform — **27 n8n workflows**, a custom Remotion + ffmpeg video renderer, and a self-hosted infrastructure stack producing bilingual short-form video, slideshow, and carousel content end-to-end.

Built solo by [Leonel Ulloa](https://leonelulloa.com) on 2 self-hosted servers (Hetzner) for ~$45/mo total. Powers the L7AI content brand from data ingestion through automated multi-platform publishing.

---

## What this repository contains

This is the **public documentation + code** for a private production system. The actual n8n workflow JSONs and `docker-compose.yml` are intentionally not published (they contain credential references and live infrastructure detail), but every workflow ships with a complete documentation suite:

```
automation-framework/
├── workflows/              # 27 production workflows, each with:
│   ├── README.md           # what the workflow does + architecture
│   ├── SETUP.md            # environment, dependencies, deployment
│   ├── SECURITY.md         # threat model + mitigations
│   ├── TEST.md             # test plan + coverage
│   ├── AUDIT.md            # P0/P1/P2 findings against PRODUCTION.md
│   ├── REFACTOR.md         # before/after refactor plan
│   ├── HANDOVER.md         # operator runbook
│   └── SLA.md              # uptime + recovery objectives
├── shared/                 # production utilities + universal error handler
├── templates/              # canonical workflow template (8-doc suite)
├── delivery-package/       # client/operator handoff bundle
│   ├── elevenlabs-proxy/   # Cloudflare Worker — solves Hetzner IPv4 CDN block
│   └── remotion-server/    # custom video renderer (Remotion + ffmpeg)
├── BUILD-SPEC.md           # build verification standards
├── PRODUCTION.md           # production-grade definition (10-point bar)
├── HOW-TO-USE.md           # operator workflow
├── WORKFLOW-PACKAGING-GUIDE.md  # how each workflow is structured
├── ffmpeg-video.ts         # 12× faster video renderer (replaces Remotion)
└── remotion-index.ts       # Express server + Remotion + Puppeteer routes
```

---

## Highlights

| Achievement | Detail |
|---|---|
| **27 production workflows** | All refactored to a 10-point production bar — kill switches, circuit breakers, dead-letter queues, rate limits, idempotency, structured logging, secret hygiene |
| **12× faster video rendering** | Replaced Remotion-based short-form pipeline with pure ffmpeg (`xfade` + ASS subtitles + `drawtext` watermark + progress bar). 7-scene 1080×1920 video: ~60s vs. ~10.5 min |
| **Hetzner IPv4 CDN bypass** | Built and deployed a Cloudflare Worker proxy to route blocked ElevenLabs traffic; configured Docker IPv6 bridge for Replicate. See `delivery-package/elevenlabs-proxy/` |
| **Bilingual end-to-end (EN/ES)** | Same brief produces both languages: voice clone (ElevenLabs), subtitles, captions, hashtags |
| **Custom Remotion renderer** | 6 compositions: `CarouselSlide`, `TemplateSlide`, `TutorialSlide`, `SlideShowVideo`, `ShortFormVideoV2`, GSAP demos. Field-presence rendering, Supabase-driven icon registry, 31 element types |
| **Browserless integration** | `screen_record` route captures Puppeteer frames → ffmpeg stitch → R2 upload — for tutorials needing real browser interactions |
| **8+ AI providers** behind one API | Anthropic Claude, OpenAI Whisper/TTS, ElevenLabs, Replicate (FLUX, Stable Audio 2.5), Pexels, Pixabay, Ideogram |

## Architecture (5 layers)

```
LAYER 1 — DATA COLLECTION (weekly cron)
  WF02..WF07 scan YouTube, blogs, AI news, forums, communities, comments
  → Supabase tables (topics, youtube_videos, blog_articles, ...)

LAYER 2 — STRATEGY (weekly cron)
  WF08a Topic Scorer → topic_opportunities
  WF08b Strategists (Videos/Posts/Text) → content_calendar

LAYER 3 — SCRIPT GENERATION (interactive, via Claude)
  Approved scripts → content_briefs

LAYER 4 — PRODUCTION (event-driven, webhook)
  WF10 Production Pipeline → Creative Director (Claude) → Spec Validator
        → Platform Router → Carousel/Tutorial/Video Production → Finalize
  WF-ShortVideo → ffmpeg pipeline → 60s render
  WF-Video → SlideShowVideo composition

LAYER 4b — CONTENT LIBRARY
  WF11 Drive Sync → organized hierarchy + caption.txt + Telegram notify

LAYER 4c — VIDEO ASSETS (event-driven)
  WF-MEDIA-INGEST, WF-BROLL-MATCH, WF-VOICE-GEN, WF-MUSIC-GEN, WF-THUMBNAIL,
  WF-VIDEO-COMPOSE — full faceless short-form video pipeline

LAYER 5 — PUBLISHING
  Postiz API → 10 channels (Instagram/Facebook/LinkedIn/Threads/YouTube × EN/ES)

WF27 — HEALTH MONITOR (every 5 min)
  Pings every endpoint → Telegram alert on degradation
```

## Production bar (every workflow meets this)

Each of the 27 workflows passes a 10-point production checklist defined in [`PRODUCTION.md`](PRODUCTION.md):

1. **Secrets in env vars** — never in workflow JSON or Code nodes
2. **Kill switch** — single env var disables the workflow without redeploy
3. **Circuit breaker** — failing dependency stops cascading failures
4. **Rate limit** — bounded outbound traffic per minute
5. **Dead-letter queue** — failed items captured, not lost
6. **Idempotency** — safe to re-run on the same input
7. **Structured logging** — JSON logs with correlation IDs
8. **Health endpoint** — `/healthz` returning JSON status
9. **Documented SLA** — uptime + recovery objectives in `SLA.md`
10. **Test plan** — `TEST.md` with coverage strategy

Each workflow folder contains an `AUDIT.md` showing exactly which of these were missing in v1 and how they were fixed in v2.

## Stack

| Layer | Tech |
|---|---|
| Orchestration | n8n (self-hosted, MCP-enabled), 27 workflows, webhooks + cron |
| Rendering | Remotion (custom compositions) · ffmpeg (xfade, ASS subs, drawtext) · Puppeteer + Browserless |
| Backend | Node.js · TypeScript · Express · Python |
| Storage | Supabase Postgres · Cloudflare R2 · Google Drive API |
| AI | Anthropic Claude · OpenAI Whisper/TTS · ElevenLabs · Replicate (FLUX, Stable Audio 2.5) · Pexels · Pixabay |
| Edge | Cloudflare Workers (auth proxy) · Cloudflare DNS |
| Infra | Hetzner Cloud · Docker · Docker Compose · Coolify · Traefik · systemd |
| Publishing | Postiz (10 social channels) |
| Observability | Telegram bot (alerts) · Health monitor workflow |

## Selected workflow READMEs

Browse each workflow's documentation:

- [`wf02-youtube-topic-scanner`](workflows/wf02-youtube-topic-scanner/) — competitive supply analysis, weekly
- [`wf08b-videos-strategist`](workflows/wf08b-videos-strategist/) — Claude-powered content calendar generation
- [`wf10-production-pipeline`](workflows/wf10-production-pipeline/) — main rendering orchestrator (12 nodes, v1 + v2 routing)
- [`wf-shortvideo`](workflows/wf-shortvideo/) — pure ffmpeg short-form video producer
- [`wf-voice-gen`](workflows/wf-voice-gen/) — ElevenLabs/OpenAI TTS with word-level Whisper timestamps
- [`wf-broll-match`](workflows/wf-broll-match/) — semantic Pexels matching
- [`wf-browser`](workflows/wf-browser/) — Browserless task processor (screenshot/PDF/screen-record)
- [`wf11-drive-sync`](workflows/wf11-drive-sync/) — bilingual Google Drive content library
- [`wf27-health-monitor`](workflows/wf27-health-monitor/) — 5-minute infrastructure pulse

## Why this is documented but not fully open-source

The actual n8n workflow JSON exports embed credential references, internal hostnames, and database UUIDs that don't generalize. Publishing the JSONs would either:

1. Leak operational detail (bad), or
2. Require sanitization that strips them of context to the point of being useless (worse).

So instead, every workflow documents:
- **What it does** (architecture, inputs, outputs)
- **Why it's built that way** (REFACTOR.md, AUDIT.md)
- **How to operate it** (SETUP.md, HANDOVER.md, SLA.md)
- **How it's secured** (SECURITY.md)
- **How to verify it** (TEST.md)

That's the recruiter-readable form of the work. Code samples for shared utilities, the full Remotion renderer, and the ffmpeg video pipeline are included in this repo.

## Author

**Leonel Ulloa** — full-stack engineer, automation architect.
🌐 [leonelulloa.com](https://leonelulloa.com) · 💼 Open to senior full-stack / platform / AI engineer roles (remote / Europe).

---

## License

MIT — see [LICENSE](LICENSE).
