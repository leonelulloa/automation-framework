# WF-ShortVideo — Client Delivery Package

## What's in the box

```
delivery-package/
│
├── SETUP-GUIDE.md                ← Step-by-step: zero to first video
├── ROI-ANALYSIS.md               ← Time + cost savings (realistic numbers)
├── SUPPORT.md                    ← What's included, add-ons, contact
├── env-template.env              ← Every environment variable explained
├── migrations.sql                ← All Supabase tables (copy-paste into SQL editor)
├── sample-video-script.json      ← 5-scene test script (EN + ES) — test immediately
├── workflow.json                 ← The n8n workflow (import via REST API)
│
├── remotion-server/              ← Video renderer (Docker-ready)
│   ├── Dockerfile                ← Build: docker build -t renderer .
│   ├── package.json              ← Dependencies
│   ├── tsconfig.json             ← TypeScript config
│   ├── index.ts                  ← Express server (3 endpoints)
│   ├── ffmpeg-video.ts           ← Video assembler (B-roll + audio + subtitles)
│   ├── r2.ts                     ← Cloudflare R2 upload
│   └── prebundle.ts              ← (not needed for standalone — included for reference)
│
└── elevenlabs-proxy/             ← Cloudflare Worker (optional)
    ├── README.md                 ← When you need this + how to deploy
    └── worker.ts                 ← The proxy source code
```

## Quick start

1. Read `SETUP-GUIDE.md`
2. Fill in `env-template.env`
3. Run `migrations.sql` in Supabase
4. Build renderer: `cd remotion-server && docker build -t renderer . && docker run -d -p 3100:3100 --env-file .env renderer`
5. Import `workflow.json` into n8n via REST API
6. Test with `sample-video-script.json`

## What you'll customize

| Item | Where | What to change |
|---|---|---|
| Voice IDs | `workflow.json` → Prepare Media node | Replace ElevenLabs voice IDs with your cloned voices |
| Handle | `workflow.json` → Prepare Media node | Replace `@handle` with your social handle |
| Brand name | `remotion-server/.env` → `BRAND_NAME` | Your watermark text |
| Voice models | `workflow.json` → Prepare Media node | Change `eleven_flash_v2_5` if using different model |
