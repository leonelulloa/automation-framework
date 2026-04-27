# ElevenLabs Proxy — Cloudflare Worker

## Why this exists

Some server IPs (Hetzner, OVH, etc.) are blocked by ElevenLabs. This Cloudflare Worker proxies TTS requests through Cloudflare's network, bypassing the block.

**If your server can reach `api.elevenlabs.io` directly, you don't need this.** Set `ELEVENLABS_PROXY=https://api.elevenlabs.io` in your env and skip this setup.

## Deploy

1. Install Wrangler: `npm install -g wrangler`
2. Login: `wrangler login`
3. Create the worker:
   ```bash
   wrangler init elevenlabs-proxy
   ```
4. Replace `src/index.ts` with `worker.ts` from this folder
5. Add the secret:
   ```bash
   wrangler secret put PROXY_SECRET
   # Enter your chosen secret when prompted
   ```
6. Deploy:
   ```bash
   wrangler deploy
   ```
7. Note the URL (e.g., `https://elevenlabs-proxy.YOUR-SUBDOMAIN.workers.dev`)
8. Set `ELEVENLABS_PROXY` to this URL in your n8n environment

## How it works

- Receives requests at `https://your-worker.workers.dev/v1/text-to-speech/{voice_id}/with-timestamps`
- Checks `X-Proxy-Key` header matches the secret
- Forwards to `https://api.elevenlabs.io/v1/text-to-speech/{voice_id}/with-timestamps`
- Returns the response

The workflow sends both `xi-api-key` (ElevenLabs auth) and `X-Proxy-Key` (proxy auth). The proxy strips `X-Proxy-Key` before forwarding.
