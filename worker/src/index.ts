/**
 * Cloudflare Worker CORS proxy for JR Terminal.
 *
 * Routes:
 *   /sec/*   -> https://data.sec.gov/*   (injects SEC-required User-Agent)
 *   /yahoo/* -> https://query1.finance.yahoo.com/*
 */

const ALLOWED_ORIGINS = new Set([
  'https://jr-terminal-jpm.surge.sh',
  'http://localhost:5173',
  'http://localhost:4173',
]);

function corsHeaders(origin: string | null): Record<string, string> {
  const allowOrigin = origin && ALLOWED_ORIGINS.has(origin) ? origin : '*';
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Accept, Content-Type',
    'Access-Control-Max-Age': '86400',
  };
}

export default {
  async fetch(request: Request): Promise<Response> {
    const origin = request.headers.get('Origin');
    const headers = corsHeaders(origin);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }
    if (request.method !== 'GET') {
      return Response.json({ error: 'Method not allowed' }, { status: 405, headers });
    }

    const url = new URL(request.url);
    let target: string | null = null;
    const upstreamHeaders: Record<string, string> = { Accept: 'application/json' };

    if (url.pathname.startsWith('/sec/')) {
      target = `https://data.sec.gov${url.pathname.slice(4)}${url.search}`;
      upstreamHeaders['User-Agent'] = 'JRTerminalResearch/1.0 (admin@jrterminal.example)';
    } else if (url.pathname.startsWith('/yahoo/')) {
      target = `https://query1.finance.yahoo.com${url.pathname.slice(6)}${url.search}`;
      upstreamHeaders['User-Agent'] = 'Mozilla/5.0';
    }

    if (!target) {
      return Response.json(
        { error: 'Unknown route. Use /sec/* or /yahoo/*.' },
        { status: 404, headers },
      );
    }

    const upstream = await fetch(target, { headers: upstreamHeaders });
    const outHeaders = new Headers(headers);
    outHeaders.set('Content-Type', upstream.headers.get('Content-Type') ?? 'application/json');
    outHeaders.set('Cache-Control', 'public, max-age=300');

    return new Response(upstream.body, {
      status: upstream.status,
      headers: outHeaders,
    });
  },
};
