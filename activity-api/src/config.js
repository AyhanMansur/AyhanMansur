'use strict';
const fs = require('node:fs');
const path = require('node:path');

/** Tiny .env loader so the API needs no dependency. Real env vars always win. */
function loadDotEnv(file) {
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch { return; }
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!m) continue;
    let v = m[2];
    if (/^(['"]).*\1$/.test(v)) v = v.slice(1, -1);
    if (!(m[1] in process.env)) process.env[m[1]] = v;
  }
}

const int = (v, d) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) && n > 0 ? n : d;
};

function createConfig(env = process.env) {
  const s = (k) => (env[k] || '').trim();
  const root = path.join(__dirname, '..');
  const dataDir = path.resolve(root, s('DATA_DIR') || 'data');
  return {
    port: int(env.PORT, 8787),
    publicUrl: s('PUBLIC_URL').replace(/\/+$/, ''),
    allowedOrigins: (s('ALLOWED_ORIGINS') ||
      'https://digital.ayhandevlopper.kdns.fr,https://ayhanmansur.github.io')
      .split(',').map((x) => x.trim().replace(/\/+$/, '')).filter(Boolean),
    dataDir,
    timelineLimit: int(env.TIMELINE_LIMIT, 30),
    rateLimitPerMinute: int(env.RATE_LIMIT_PER_MINUTE, 60),
    github: {
      username: s('GITHUB_USERNAME') || 'AyhanMansur',
      token: s('GITHUB_TOKEN'),
      ttl: int(env.GITHUB_CACHE_SECONDS, 300),
    },
    telegram: {
      botToken: s('TELEGRAM_BOT_TOKEN'),
      channelUsername: s('TELEGRAM_CHANNEL_USERNAME').replace(/^@/, ''),
      channelId: s('TELEGRAM_CHANNEL_ID'),
      channelUrl: s('TELEGRAM_CHANNEL_URL'),
      webhookSecret: s('TELEGRAM_WEBHOOK_SECRET'),
      ttl: 15,
    },
    instagram: {
      username: s('INSTAGRAM_USERNAME') || 'ayhan_dev.py',
      token: s('INSTAGRAM_ACCESS_TOKEN'),
      autoRefresh: s('INSTAGRAM_AUTO_REFRESH').toLowerCase() !== 'false',
      ttl: int(env.INSTAGRAM_CACHE_SECONDS, 900),
      manualFile: path.resolve(root, s('INSTAGRAM_MANUAL_FILE') || path.join('data', 'instagram-manual.json')),
    },
    x: {
      username: s('X_USERNAME').replace(/^@/, ''),
      userId: s('X_USER_ID'),
      bearer: s('X_BEARER_TOKEN'),
      ttl: int(env.X_CACHE_SECONDS, 10800),
      maxCallsPerDay: int(env.X_MAX_CALLS_PER_DAY, 12),
    },
  };
}

module.exports = { createConfig, loadDotEnv };
