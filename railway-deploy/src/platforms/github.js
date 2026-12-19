'use strict';
const { PlatformError } = require('../cache');

const API = 'https://api.github.com';
const DAY = 864e5, WEEK = 7 * DAY, WEEKS = 53;

/** Pure normaliser for events → compact items + 53-week grid. Unit-tested. */
function parseEvents(events, username) {
  const DAY_MS = DAY, NOW = Date.now(), WEEK_MS = WEEK;
  const weeks = Array.from({ length: WEEKS }, () => new Array(7).fill(0));
  const items = [];
  let avatar = null;

  for (const ev of events) {
    const ts = Date.parse(ev.created_at);
    if (!ts || !ev.repo) continue;
    avatar = avatar || (ev.actor && ev.actor.avatar_url);

    if (ev.type === 'PushEvent') {
      const p = ev.payload || {};
      const cs = p.commits || [];
      const last = cs[cs.length - 1];
      const sha = (last && last.sha) || p.head;
      if (!sha) continue;
      const n = Number(p.size) || cs.length || 1;

      const wi = Math.floor((NOW - ts) / WEEK_MS);
      if (wi >= 0 && wi < WEEKS) {
        const di = 6 - ((Math.floor((NOW - ts) / DAY_MS) - wi * 7) % 7);
        weeks[WEEKS - 1 - Math.min(wi, WEEKS - 1)][Math.max(0, Math.min(6, di))] += n;
      }
      if (items.length < 8) {
        items.push({
          id: 'gh-' + ev.id, platform: 'github', kind: 'commit',
          text: last ? String(last.message).split('\n')[0].slice(0, 200) : '',
          url: `https://github.com/${ev.repo.name}/commit/${sha}`,
          date: new Date(ts).toISOString(),
          meta: {
            repo: ev.repo.name,
            repoUrl: 'https://github.com/' + ev.repo.name,
            branch: String(p.ref || '').replace(/^refs\/heads\//, '') || null,
            sha: sha.slice(0, 7),
            fullSha: sha,
            commitCount: n,
          },
        });
      }
    }

    if (ev.type === 'CreateEvent' && ev.payload.ref_type === 'repository') {
      if (items.length < 8) {
        items.push({
          id: 'gh-create-' + ev.id, platform: 'github', kind: 'repo',
          text: ev.payload.ref, date: new Date(ts).toISOString(),
          url: `https://github.com/${ev.repo.name}`,
          meta: { repo: ev.repo.name },
        });
      }
    }

    if (ev.type === 'ReleaseEvent') {
      const r = ev.payload.release;
      if (r && items.length < 8) {
        items.push({
          id: 'gh-rel-' + ev.id, platform: 'github', kind: 'release',
          text: r.name || r.tag_name, date: new Date(ts).toISOString(),
          url: r.html_url || `https://github.com/${ev.repo.name}/releases`,
          meta: { repo: ev.repo.name, tag: r.tag_name },
        });
      }
    }

    if (ev.type === 'PullRequestEvent') {
      const pr = ev.payload.pull_request;
      if (pr && items.length < 8) {
        items.push({
          id: 'gh-pr-' + ev.id, platform: 'github', kind: 'pr',
          text: pr.title, date: new Date(ts).toISOString(),
          url: pr.html_url,
          meta: { repo: ev.repo.name, number: pr.number },
        });
      }
    }
  }

  const total = weeks.flat().reduce((a, b) => a + b, 0);
  return {
    items: items.sort((a, b) => new Date(b.date) - new Date(a.date)),
    avatar: avatar ? avatar + (avatar.includes('?') ? '&' : '?') + 's=96' : null,
    activity: { weeks, total },
  };
}

function createGithub(cfg, fetchImpl = fetch) {
  let etag = null;

  async function load() {
    const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'ayhanx-live-activity' };
    if (cfg.token) headers.Authorization = `Bearer ${cfg.token}`;
    if (etag) headers['If-None-Match'] = etag;

    const res = await fetchImpl(
      `${API}/users/${encodeURIComponent(cfg.username)}/events/public?per_page=100`,
      { headers, signal: AbortSignal.timeout(8000) },
    );
    if (res.status === 304) {
      etag = res.headers.get('etag');
      return { status: 'ok', profileUrl: `https://github.com/${cfg.username}`, items: [], fetchedAt: new Date().toISOString(), meta: { note: 'unchanged' } };
    }
    if (res.status === 403 || res.status === 429) throw new PlatformError('rate_limited', 'GitHub rate limit reached.');
    if (!res.ok) throw new PlatformError(`upstream_${res.status}`, 'GitHub request failed.');

    etag = res.headers.get('etag');
    const events = await res.json();
    const p = parseEvents(events, cfg.username);
    return {
      status: p.items.length ? 'ok' : 'empty',
      profileUrl: `https://github.com/${cfg.username}`,
      items: p.items,
      fetchedAt: new Date().toISOString(),
      meta: { avatar: p.avatar, activity: p.activity, username: cfg.username },
    };
  }

  return { load };
}

module.exports = { createGithub, parseEvents };
