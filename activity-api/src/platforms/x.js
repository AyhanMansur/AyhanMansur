'use strict';
const { PlatformError } = require('../cache');

const API = 'https://api.x.com/2';

/** Pure normaliser (unit-tested). */
function parseXResponse(body, username) {
  const media = new Map(((body.includes && body.includes.media) || []).map((m) => [m.media_key, m]));
  return (body.data || []).slice(0, 5).map((t) => {
    const keys = (t.attachments && t.attachments.media_keys) || [];
    const m = keys.map((k) => media.get(k)).find(Boolean);
    return {
      id: `x-${t.id}`, platform: 'x', kind: 'post',
      text: String(t.text || '').replace(/\s*https:\/\/t\.co\/\S+$/g, '').trim().slice(0, 400),
      url: `https://x.com/${username}/status/${t.id}`,
      date: new Date(t.created_at).toISOString(),
      thumb: m ? (m.type === 'photo' ? m.url : m.preview_image_url) || null : null,
      meta: { mediaType: m ? m.type : null, alt: (m && m.alt_text) || null },
    };
  });
}

function createX(cfg, fetchImpl = fetch) {
  let userId = cfg.userId || null;
  let day = '';
  let calls = 0;
  const profileUrl = cfg.username ? `https://x.com/${cfg.username}` : null;

  async function api(path) {
    const today = new Date().toISOString().slice(0, 10);
    if (today !== day) { day = today; calls = 0; }
    if (calls >= cfg.maxCallsPerDay) throw new PlatformError('budget', 'Daily limit for the X API reached.');
    calls += 1;
    const res = await fetchImpl(`${API}${path}`, {
      headers: { Authorization: `Bearer ${cfg.bearer}`, 'User-Agent': 'ayhanx-live-activity' },
      signal: AbortSignal.timeout(8000),
    });
    if (res.status === 429) throw new PlatformError('rate_limited', 'X API rate limit reached.');
    if (res.status === 401) throw new PlatformError('auth', 'X API credentials were rejected.');
    if (res.status === 402 || res.status === 403) throw new PlatformError('access_denied', 'The X API plan or credits do not allow this request.');
    if (!res.ok) throw new PlatformError(`upstream_${res.status}`, 'X request failed.');
    return res.json();
  }

  async function load() {
    if (!cfg.bearer || !cfg.username) {
      return { status: 'not_configured', profileUrl, items: [], fetchedAt: new Date().toISOString() };
    }
    if (!userId) {
      const u = await api(`/users/by/username/${encodeURIComponent(cfg.username)}`);
      if (!u.data || !u.data.id) throw new PlatformError('not_found', 'X account not found.');
      userId = u.data.id;
    }
    const q = new URLSearchParams({
      max_results: '5',
      exclude: 'replies,retweets',
      'tweet.fields': 'created_at,attachments',
      expansions: 'attachments.media_keys',
      'media.fields': 'url,preview_image_url,type,alt_text',
    });
    const body = await api(`/users/${userId}/tweets?${q}`);
    const items = parseXResponse(body, cfg.username);
    return { status: items.length ? 'ok' : 'empty', profileUrl, items, fetchedAt: new Date().toISOString(), meta: { username: cfg.username } };
  }

  return { load };
}

module.exports = { createX, parseXResponse };
