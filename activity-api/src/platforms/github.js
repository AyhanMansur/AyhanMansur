'use strict';
const { PlatformError } = require('../cache');

const DAY = 864e5;
const WINDOW_DAYS = 14;
const firstLine = (s) => String(s || '').split('\n')[0].trim().slice(0, 200);

/**
 * Turns the public events feed into timeline items + a 14-day activity series.
 * Pure function (no network) so it can be unit-tested.
 */
function parseGithubEvents(events, now = Date.now()) {
  const today = Math.floor(now / DAY);
  const days = new Array(WINDOW_DAYS).fill(0);
  const items = [];
  let avatar = null;

  for (const ev of Array.isArray(events) ? events : []) {
    const ts = Date.parse(ev && ev.created_at);
    if (!ts) continue;
    if (!avatar && ev.actor && ev.actor.avatar_url) avatar = ev.actor.avatar_url;
    const repo = ev.repo && ev.repo.name;
    if (!repo) continue;
    const p = ev.payload || {};
    const date = new Date(ts).toISOString();
    const repoUrl = `https://github.com/${repo}`;
    let weight = 0;
    let item = null;

    switch (ev.type) {
      case 'PushEvent': {
        const commits = Array.isArray(p.commits) ? p.commits : [];
        const count = Number(p.size) || commits.length || 1;
        weight = count;
        const last = commits[commits.length - 1];
        const sha = (last && last.sha) || p.head;
        if (!sha) break;
        item = {
          id: `gh-${ev.id}`, platform: 'github', kind: 'commit',
          text: last ? firstLine(last.message) : '',
          url: `${repoUrl}/commit/${sha}`, date,
          meta: {
            repo, repoUrl, sha: String(sha).slice(0, 7), fullSha: sha,
            branch: String(p.ref || '').replace(/^refs\/heads\//, '') || null,
            commitCount: count,
          },
        };
        break;
      }
      case 'CreateEvent':
        if (p.ref_type === 'repository') {
          weight = 1;
          item = { id: `gh-${ev.id}`, platform: 'github', kind: 'repo', text: `Created repository ${repo}`, url: repoUrl, date, meta: { repo, repoUrl } };
        }
        break;
      case 'ReleaseEvent':
        if (p.action === 'published' && p.release) {
          weight = 1;
          item = { id: `gh-${ev.id}`, platform: 'github', kind: 'release', text: `Released ${p.release.tag_name} of ${repo}`, url: p.release.html_url || repoUrl, date, meta: { repo, repoUrl, tag: p.release.tag_name } };
        }
        break;
      case 'PullRequestEvent':
        if (p.pull_request && (p.action === 'opened' || (p.action === 'closed' && p.pull_request.merged))) {
          weight = 1;
          item = { id: `gh-${ev.id}`, platform: 'github', kind: 'pr', text: firstLine(p.pull_request.title), url: p.pull_request.html_url || repoUrl, date, meta: { repo, repoUrl, number: p.number, merged: !!p.pull_request.merged } };
        }
        break;
      default:
        break;
    }

    const idx = today - Math.floor(ts / DAY);
    if (weight && idx >= 0 && idx < WINDOW_DAYS) days[WINDOW_DAYS - 1 - idx] += weight;
    if (item && items.length < 10) items.push(item);
  }

  return { items, avatar, days, total: days.reduce((a, b) => a + b, 0) };
}

function createGithub(cfg, fetchImpl = fetch) {
  let cached = null; // { etag, events } - conditional requests (304) do not count against the rate limit
  const profileUrl = `https://github.com/${cfg.username}`;

  const call = (pathname, extra = {}) =>
    fetchImpl(`https://api.github.com${pathname}`, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'ayhanx-live-activity',
        'X-GitHub-Api-Version': '2022-11-28',
        ...(cfg.token ? { Authorization: `Bearer ${cfg.token}` } : {}),
        ...extra,
      },
      signal: AbortSignal.timeout(8000),
    });

  async function load() {
    const res = await call(`/users/${encodeURIComponent(cfg.username)}/events/public?per_page=100`,
      cached ? { 'If-None-Match': cached.etag } : {});
    let events;
    if (res.status === 304 && cached) events = cached.events;
    else if (res.ok) {
      events = await res.json();
      const etag = res.headers.get('etag');
      if (etag) cached = { etag, events };
    } else if (res.status === 403 || res.status === 429) throw new PlatformError('rate_limited', 'GitHub rate limit reached.');
    else if (res.status === 404) throw new PlatformError('not_found', 'GitHub user not found.');
    else throw new PlatformError(`upstream_${res.status}`, 'GitHub request failed.');

    const parsed = parseGithubEvents(events);

    // A push whose payload carries no commit list: look the commit up (max 3 calls per refresh).
    let lookups = 0;
    for (const it of parsed.items) {
      if (it.kind !== 'commit' || it.text || lookups >= 3) continue;
      lookups += 1;
      try {
        const r = await call(`/repos/${it.meta.repo}/commits/${it.meta.fullSha}`);
        if (r.ok) it.text = firstLine((await r.json()).commit?.message);
      } catch { /* keep going: the item still has a link */ }
    }

    return {
      status: parsed.items.length ? 'ok' : 'empty',
      profileUrl,
      fetchedAt: new Date().toISOString(),
      items: parsed.items,
      meta: {
        username: cfg.username,
        avatar: parsed.avatar ? `${parsed.avatar}${parsed.avatar.includes('?') ? '&' : '?'}s=96` : `https://github.com/${cfg.username}.png?size=96`,
        activity: { days: parsed.days, total: parsed.total, windowDays: WINDOW_DAYS },
      },
    };
  }

  return { load };
}

module.exports = { createGithub, parseGithubEvents };
