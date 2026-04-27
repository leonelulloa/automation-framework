// ElevenLabs API Proxy — Cloudflare Worker
// Proxies TTS requests to ElevenLabs to bypass Hetzner IP blocks
// Auth: requires X-Proxy-Key header matching PROXY_SECRET env var

interface Env {
  PROXY_SECRET: string;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, xi-api-key, X-Proxy-Key',
        },
      });
    }

    const proxyKey = request.headers.get('X-Proxy-Key');
    if (!env.PROXY_SECRET || proxyKey !== env.PROXY_SECRET) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const url = new URL(request.url);
    const targetPath = url.pathname;

    if (!targetPath || targetPath === '/') {
      return new Response(JSON.stringify({
        service: 'elevenlabs-proxy',
        status: 'ok',
      }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const targetUrl = `https://api.elevenlabs.io${targetPath}${url.search}`;

    const headers = new Headers();
    for (const [key, value] of request.headers) {
      if (key.toLowerCase() === 'x-proxy-key') continue;
      if (key.toLowerCase() === 'host') continue;
      headers.set(key, value);
    }

    const response = await fetch(targetUrl, {
      method: request.method,
      headers,
      body: request.method !== 'GET' && request.method !== 'HEAD' ? request.body : undefined,
    });

    const responseHeaders = new Headers(response.headers);
    responseHeaders.set('Access-Control-Allow-Origin', '*');

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: responseHeaders,
    });
  },
};
