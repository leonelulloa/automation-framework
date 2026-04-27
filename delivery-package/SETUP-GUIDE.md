# WF-ShortVideo — Setup Guide

## Prerequisites

Before starting, you need accounts on these services:

| Service | What it's for | Free/Paid | Link |
|---|---|---|---|
| **n8n** (self-hosted) | Workflow engine | Free (self-hosted) | https://n8n.io |
| **Supabase** | Database (scripts, media records, safety tables) | Free tier works | https://supabase.com |
| **ElevenLabs** | AI voice generation with word timestamps | Paid ($5+/mo) | https://elevenlabs.io |
| **Pexels** | Stock video search | Free API key | https://www.pexels.com/api |
| **Pixabay** | Stock video fallback | Free API key | https://pixabay.com/api/docs |
| **Cloudflare R2** | Media file storage | Free tier (10GB) | https://dash.cloudflare.com |
| **Hetzner / VPS** | Server for n8n + Remotion | ~$15-30/mo | https://www.hetzner.com |
| **Telegram Bot** (optional) | Error notifications | Free | https://t.me/BotFather |

---

## Step 1: Server Setup

You need a VPS with at least **4GB RAM, 2 vCPU**. Recommended: Hetzner CPX21 or higher.

```bash
# Install Docker
curl -fsSL https://get.docker.com | sh

# Install Docker Compose
apt install docker-compose-plugin
```

---

## Step 2: n8n + Task Runners

Create `docker-compose.yml`:

```yaml
version: '3.8'
services:
  n8n:
    image: n8nio/n8n:latest
    ports:
      - "5678:5678"
    environment:
      # Core
      N8N_RUNNERS_MODE: external
      N8N_BLOCK_ENV_ACCESS_IN_NODE: 'false'
      
      # Supabase
      SUPABASE_URL: "https://YOUR_PROJECT.supabase.co"
      SUPABASE_SERVICE_KEY: "your-service-key"
      
      # Voice generation
      ELEVENLABS_KEY: "your-elevenlabs-key"
      ELEVENLABS_PROXY: "https://your-proxy.workers.dev"
      ELEVENLABS_PROXY_SECRET: "your-proxy-secret"
      
      # Stock footage
      PEXELS_KEY: "your-pexels-key"
      PIXABAY_KEY: "your-pixabay-key"
      
      # Remotion renderer
      REMOTION_URL: "http://remotion-renderer:3100"
      REMOTION_API_KEY: "generate-a-random-key-here"
      REMOTION_UPLOAD_URL: "http://remotion-renderer:3100/upload"
      
      # Notifications (optional)
      TELEGRAM_BOT_TOKEN: "your-bot-token"
      TELEGRAM_CHAT_ID: "your-chat-id"
      
      # Safety defaults
      HTTP_TIMEOUT_MS: "30000"
      HTTP_MAX_RETRIES: "3"
      CIRCUIT_BREAKER_THRESHOLD: "5"
      CIRCUIT_BREAKER_COOLDOWN_MINUTES: "30"
      DRY_RUN: "false"
    volumes:
      - n8n_data:/home/node/.n8n

  task-runners:
    image: n8nio/n8n:latest
    command: task-runner
    environment:
      # Same env vars as n8n (all of them)
      # ...copy all from above...

  remotion-renderer:
    image: your-remotion-image:latest
    ports:
      - "3100:3100"
    environment:
      RENDERER_API_KEY: "same-key-as-REMOTION_API_KEY-above"
      R2_ENDPOINT: "https://YOUR_ACCOUNT_ID.r2.cloudflarestorage.com"
      R2_ACCESS_KEY: "your-r2-access-key"
      R2_SECRET_KEY: "your-r2-secret-key"
      R2_BUCKET: "your-bucket-name"

volumes:
  n8n_data:
```

```bash
docker compose up -d
```

---

## Step 3: Supabase Database

Run `migrations.sql` in your Supabase SQL Editor. This creates:

**Infrastructure tables (workflow safety):**
- `workflow_kill_switch` — enable/disable workflows
- `workflow_errors` — error log for circuit breaker
- `circuit_breakers` — active circuit breaker state
- `rate_limit_log` — API call tracking
- `workflow_dead_letter_queue` — failed items for retry

**Content tables (your data):**
- `content_briefs` — scripts with `video_script` JSONB column
- `content_media` — rendered media URLs and metadata

After running migrations, register the workflow:
```sql
INSERT INTO workflow_kill_switch (workflow_id, enabled)
VALUES ('wf-shortvideo', true);
```

---

## Step 4: Cloudflare R2 Bucket

1. Go to Cloudflare Dashboard → R2 → Create Bucket
2. Name it (e.g., `content-media`)
3. Enable public access → note the public URL: `https://pub-XXXXX.r2.dev`
4. Create API Token → R2 read/write → save Access Key ID + Secret

---

## Step 5: ElevenLabs Proxy (Cloudflare Worker)

Some server IPs are blocked by ElevenLabs directly. The proxy routes requests through Cloudflare's network.

1. Go to Cloudflare Dashboard → Workers → Create Worker
2. Paste the proxy code (provided separately)
3. Add secret: `PROXY_SECRET` = your chosen secret
4. Deploy → note the URL: `https://your-worker.workers.dev`

If your server can reach ElevenLabs directly, you can skip this and set `ELEVENLABS_PROXY` to `https://api.elevenlabs.io`.

---

## Step 6: Remotion Renderer

The Remotion renderer is a Node.js server with ffmpeg that:
- Renders videos from scenes + audio + subtitles
- Transcodes B-roll to 1080x1920
- Uploads results to R2

**Minimum requirements:**
- Node.js 18+
- ffmpeg 5+ with libx264, libass
- The server files: `index.ts`, `ffmpeg-video.ts`, `r2.ts`, `prebundle.ts`

```bash
# Inside the container
npm install
npx tsx server/prebundle.ts
node server/index.js
```

Key endpoints the workflow calls:
- `POST /render/ffmpeg-video` — renders the video
- `POST /transcode` — resizes B-roll clips
- `POST /upload` — uploads files to R2

---

## Step 7: Import the Workflow

```bash
# Using n8n REST API (recommended)
curl -X POST https://your-n8n-url/api/v1/workflows \
  -H "X-N8N-API-KEY: your-api-key" \
  -H "Content-Type: application/json" \
  -d @workflow.json

# Then activate
curl -X POST https://your-n8n-url/api/v1/workflows/{id}/activate \
  -H "X-N8N-API-KEY: your-api-key"
```

**DO NOT** import via n8n CLI (`n8n import:workflow`) — it has a known bug where the workflow history doesn't sync and the workflow runs old code.

---

## Step 8: Test It

1. Insert a test video script into `content_briefs`:

```sql
INSERT INTO content_briefs (id, title, video_script) VALUES (
  999,
  'Test Video',
  '{"title": "Test", "scenes": [{"scene": 1, "en": "This is a test of the video pipeline.", "visual_type": "broll", "broll_query": "technology office workspace", "mood": "tech"}]}'::jsonb
);
```

2. Trigger the workflow:

```bash
curl -X POST https://your-n8n-url/webhook/wf-short-video \
  -H "Content-Type: application/json" \
  -d '{"brief_id": 999, "language": "en"}'
```

3. Check the result:

```sql
SELECT public_url, duration_seconds, status
FROM content_media
WHERE brief_id = 999 AND asset_type = 'video';
```

If you see a `public_url` with status `ready` — it works.

---

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| "KILL SWITCH NOT CONFIGURED" | Missing row in `workflow_kill_switch` | Run the INSERT from Step 3 |
| 401 from Remotion | Missing `X-API-Key` or wrong key | Check `REMOTION_API_KEY` matches `RENDERER_API_KEY` |
| 404 from `/render/ffmpeg-video` | Endpoint not registered | Rebuild Remotion: `npx tsx server/prebundle.ts` + restart |
| No B-roll found | Search query too specific | Simplify `broll_query` in your video_script |
| Subtitles out of sync | Old ElevenLabs endpoint | Verify workflow uses `/with-timestamps` endpoint |
| "CIRCUIT BREAKER OPEN" | Too many recent errors | Clear: `DELETE FROM circuit_breakers WHERE workflow_id = 'wf-shortvideo'` |
| Video won't play | Wrong encoding | Check ffmpeg uses `-pix_fmt yuv420p` |
| Empty `content_media` | Missing required fields | Must include `platform`, `file_format`, `scan_week`, `scan_year` |
