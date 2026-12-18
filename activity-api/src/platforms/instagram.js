'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const { PlatformError } = require('../cache');

const FIELDS = 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp';
const short = (s, n) => {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
};
const isHttps = (u) => { try { return new URL(u).protocol === 'https:'; } catch { return false; } };

/** Pure normaliser for the official Graph response (unit-tested). */
function parseInstagramMedia(body) {
  return ((body && body.data) || []).slice(0, 6).map((m) => ({
    id: `ig-${m.id}`, platform: 'instagram', kind: String(m.media_type || 'IMAGE').toLowerCase(),
    text: short(m.caption, 160) || '',
    url: m.permalink,
    date: new Date(m.timestamp).toISOString(),
    thumb: m.media_type === 'VIDEO' ? (m.thumbnail_url || null) : (m.media_url || m.thumbnail_url || null),
    meta: { mediaType: m.media_type },
  })).filter((i) => isHttps(i.url));
}

function createInstagram(cfg, dataDir, fetchImpl = fetch) {
  const tokenFile = path.join(dataDir, 'instagram-token.json');
  const profileUrl = `https://www.instagram.com/${cfg.username}/`;
  let token = null;
  let refreshing = null;

  async function currentToken() {
    if (token) return token;
    try { token = JSON.parse(await fs.readFile(tokenFile, 'utf8')).token; } catch { /* use env */ }
    token = token || cfg.token;
    return token;
  }

  /** Long-lived tokens last 60 days; refreshing once a day keeps them alive for good. */
  async function refreshToken() {
    if (!cfg.token || !cfg.autoRefresh || refreshing) return refreshing;
    refreshing = (async () => {
      try {
        const t = await currentToken();
        const url = `https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(t)}`;
        const res = await fetchImpl(url, { signal: AbortSignal.timeout(8000) });
        const body = await res.json().catch(() => ({}));
        if (res.ok && body.access_token) {
          token = body.access_token;
          await fs.mkdir(dataDir, { recursive: true });
          await fs.writeFile(tokenFile, JSON.stringify({ token, refreshedAt: new Date().toISOString() }), { mode: 0o600 });
          console.log('[instagram] token refreshed');
        } else {
          console.error('[instagram] token refresh failed (status', res.status, ')');
        }
      } catch (e) {
        console.error('[instagram] token refresh error:', e.name);
      } finally {
        refreshing = null;
      }
    })();
    return refreshing;
  }

  async function loadManual() {
    let raw;
    try { raw = JSON.parse(await fs.readFile(cfg.manualFile, 'utf8')); } catch { return null; }
    if (!Array.isArray(raw)) return null;
    const items = raw.filter((p) => p && isHttps(p.url) && Date.parse(p.date))
      .sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).slice(0, 6)
      .map((p, i) => ({
        id: `ig-manual-${i}`, platform: 'instagram', kind: 'image',
        text: short(p.caption, 160), url: p.url, date: new Date(p.date).toISOString(),
        thumb: isHttps(p.thumbnail) ? p.thumbnail : null, meta: { curated: true },
      }));
    return items;
  }

  async function load() {
    const base = { profileUrl, fetchedAt: new Date().toISOString() };
    if (!cfg.token) {
      const items = await loadManual();
      if (!items) return { ...base, status: 'not_configured', items: [] };
      return { ...base, status: items.length ? 'ok' : 'empty', items, meta: { curated: true } };
    }
    const t = await currentToken();
    const res = await fetchImpl(`https://graph.instagram.com/me/media?fields=${FIELDS}&limit=6&access_token=${encodeURIComponent(t)}`, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      const code = err.error && err.error.code;
      if (code === 190 || res.status === 401) throw new PlatformError('token_expired', 'The Instagram access token has expired.');
      if (res.status === 429 || code === 4 || code === 17) throw new PlatformError('rate_limited', 'Instagram rate limit reached.');
      throw new PlatformError(`upstream_${res.status}`, 'Instagram request failed.');
    }
    const items = parseInstagramMedia(await res.json());
    return { ...base, status: items.length ? 'ok' : 'empty', items, meta: { curated: false } };
  }

  return { load, refreshToken };
}

module.exports = { createInstagram, parseInstagramMedia };
