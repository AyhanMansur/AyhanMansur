'use strict';
const http = require('node:http');
const crypto = require('node:crypto');
const { createConfig, loadDotEnv } = require('./config');
const { createPlatformCache } = require('./cache');
const { createGithub } = require('./platforms/github');
const { createTelegram } = require('./platforms/telegram');
const { createInstagram } = require('./platforms/instagram');
const { createX } = require('./platforms/x');
const { buildTimeline } = require('./timeline');

const PLATFORM_ORDER = ['github', 'telegram', 'x', 'instagram'];

function createApp(config, deps = {}) {
  const fetchImpl = deps.fetch || fetch;
  const run = createPlatformCache();
  const github = createGithub(config.github, fetchImpl);
  const telegram = createTelegram(config.telegram, config.dataDir, fetchImpl);
  const instagram = createInstagram(config.instagram, config.dataDir, fetchImpl);
  const x = createX(config.x, fetchImpl);

  // ── tiny per-IP rate limiter ──────────────────────────────────────────────
  const hits = new Map();
  const limiter = setInterval(() => {
    const now = Date.now();
    for (const [ip, h] of hits) if (h.reset < now) hits.delete(ip);
  }, 60_000);
  limiter.unref();
  function limited(ip) {
    const now = Date.now();
    let h = hits.get(ip);
    if (!h || h.reset < now) { h = { n: 0, reset: now + 60_000 }; hits.set(ip, h); }
    h.n += 1;
    return h.n > config.rateLimitPerMinute;
  }
  const clientIp = (req) => (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || 'unknown';

  // ── helpers ───────────────────────────────────────────────────────────────
  function applyCors(req, res) {
    const origin = req.headers.origin;
    res.setHeader('Vary', 'Origin');
    if (origin && (config.allowedOrigins.includes('*') || config.allowedOrigins.includes(origin))) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, If-None-Match');
      res.setHeader('Access-Control-Max-Age', '86400');
    }
  }
  function send(res, status, body, headers = {}) {
    const json = JSON.stringify(body);
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      ...headers,
    });
    res.end(json);
  }
  function readBody(req, limit = 1_000_000) {
    return new Promise((resolve, reject) => {
      const chunks = []; let n = 0;
      req.on('data', (c) => { n += c.length; if (n > limit) { reject(new Error('too_large')); req.destroy(); } else chunks.push(c); });
      req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
      req.on('error', reject);
    });
  }
  const safeEqual = (a, b) => {
    const x1 = Buffer.from(String(a)); const y1 = Buffer.from(String(b));
    return x1.length === y1.length && crypto.timingSafeEqual(x1, y1);
  };

  // ── data ──────────────────────────────────────────────────────────────────
  async function collect() {
    const [g, t, xx, ig] = await Promise.all([
      run('github', config.github.ttl * 1000, github.load),
      run('telegram', config.telegram.ttl * 1000, telegram.load, 10_000),
      run('x', config.x.ttl * 1000, x.load, 5 * 60_000),
      run('instagram', config.instagram.ttl * 1000, instagram.load),
    ]);
    const platforms = { github: g, telegram: t, x: xx, instagram: ig };
    return { platforms, timeline: buildTimeline(platforms, config.timelineLimit) };
  }

  async function handle(req, res) {
    const url = new URL(req.url, 'http://localhost');
    applyCors(req, res);
    if (req.method === 'OPTIONS') { res.writeHead(204).end(); return; }

    if (url.pathname === '/api/telegram/webhook' && req.method === 'POST') {
      if (!config.telegram.webhookSecret || !safeEqual(req.headers['x-telegram-bot-api-secret-token'] || '', config.telegram.webhookSecret)) {
        send(res, 401, { error: 'unauthorized' }); return;
      }
      try { await telegram.handleUpdate(JSON.parse(await readBody(req))); } catch { /* always ack so Telegram does not retry forever */ }
      send(res, 200, { ok: true }); return;
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') { send(res, 405, { error: 'method_not_allowed' }); return; }
    if (url.pathname.startsWith('/api/') && limited(clientIp(req))) {
      send(res, 429, { error: 'too_many_requests' }, { 'Retry-After': '60' }); return;
    }

    if (url.pathname === '/api/health') {
      send(res, 200, {
        ok: true, uptime: Math.round(process.uptime()),
        configured: {
          github: true,
          telegram: telegram.configured(),
          instagram: !!config.instagram.token,
          x: !!(config.x.bearer && config.x.username),
        },
      }, { 'Cache-Control': 'no-store' });
      return;
    }

    const media = url.pathname.match(/^\/api\/telegram\/media\/(\d{1,12})$/);
    if (media) { await telegram.streamMedia(media[1], res); return; }

    if (url.pathname === '/api/activity') {
      const { platforms, timeline } = await collect();
      const payload = { platforms, timeline };
      const etag = `W/"${crypto.createHash('sha1').update(JSON.stringify(payload)).digest('base64url').slice(0, 20)}"`;
      const headers = { ETag: etag, 'Cache-Control': 'public, max-age=60, stale-while-revalidate=120' };
      if (req.headers['if-none-match'] === etag) { res.writeHead(304, headers).end(); return; }
      send(res, 200, { generatedAt: new Date().toISOString(), order: PLATFORM_ORDER, ...payload }, headers);
      return;
    }

    send(res, 404, { error: 'not_found' });
  }

  const server = http.createServer(async (req, res) => {
    try { await handle(req, res); } catch (e) {
      console.error('[server] unhandled:', e.name);
      if (!res.headersSent) send(res, 500, { error: 'internal_error' }); else res.end();
    }
  });
  server.on('close', () => clearInterval(limiter));

  return { server, collect, instagram };
}

if (require.main === module) {
  loadDotEnv(require('node:path').join(__dirname, '..', '.env'));
  const config = createConfig();
  const app = createApp(config);
  app.server.listen(config.port, () => console.log(`[activity-api] listening on :${config.port}`));
  if (config.instagram.token && config.instagram.autoRefresh) {
    setTimeout(() => app.instagram.refreshToken(), 15_000).unref();
    setInterval(() => app.instagram.refreshToken(), 24 * 3600 * 1000).unref();
  }
  const stop = () => app.server.close(() => process.exit(0));
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}

module.exports = { createApp };
