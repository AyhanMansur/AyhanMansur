'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { parseGithubEvents } = require('../src/platforms/github');
const { parseXResponse } = require('../src/platforms/x');
const { parseInstagramMedia, createInstagram } = require('../src/platforms/instagram');
const { createTelegram, toRecord } = require('../src/platforms/telegram');
const { createPlatformCache, PlatformError } = require('../src/cache');
const { buildTimeline } = require('../src/timeline');
const { createApp } = require('../src/server');
const { createConfig } = require('../src/config');

const NOW = Date.parse('2026-03-10T12:00:00Z');

test('github: parses pushes, branch, sha, activity window', () => {
  const events = [
    { id: '1', type: 'PushEvent', created_at: '2026-03-10T09:00:00Z', actor: { avatar_url: 'https://avatars.githubusercontent.com/u/1?v=4' }, repo: { name: 'AyhanMansur/AyhanX-Agent' },
      payload: { ref: 'refs/heads/main', size: 2, head: 'abcdef1234567', commits: [{ sha: '1111111aaaa', message: 'first' }, { sha: 'abcdef1234567', message: 'Add streaming\n\nbody' }] } },
    { id: '2', type: 'WatchEvent', created_at: '2026-03-10T08:00:00Z', repo: { name: 'x/y' }, payload: {} },
    { id: '3', type: 'CreateEvent', created_at: '2026-03-08T08:00:00Z', repo: { name: 'AyhanMansur/new' }, payload: { ref_type: 'repository' } },
    { id: '4', type: 'PushEvent', created_at: '2025-01-01T08:00:00Z', repo: { name: 'a/b' }, payload: { ref: 'refs/heads/dev', head: 'ffff0000aaaa' } },
  ];
  const r = parseGithubEvents(events, NOW);
  assert.equal(r.items.length, 3);
  assert.equal(r.items[0].text, 'Add streaming');
  assert.equal(r.items[0].meta.sha, 'abcdef1');
  assert.equal(r.items[0].meta.branch, 'main');
  assert.equal(r.items[0].url, 'https://github.com/AyhanMansur/AyhanX-Agent/commit/abcdef1234567');
  assert.equal(r.days.length, 14);
  assert.equal(r.days[13], 2); // today: 2 commits
  assert.equal(r.days[11], 1); // 2 days ago: repo created
  assert.equal(r.total, 3);    // the 2025 push is outside the window
  assert.ok(r.avatar);
  assert.equal(r.items[2].text, ''); // payload without commit list: server looks it up later
});

test('x: normalises tweets, media and strips trailing t.co link', () => {
  const items = parseXResponse({
    data: [{ id: '10', text: 'Shipped it https://t.co/abc', created_at: '2026-03-01T10:00:00.000Z', attachments: { media_keys: ['m1'] } }],
    includes: { media: [{ media_key: 'm1', type: 'photo', url: 'https://pbs.twimg.com/media/a.jpg' }] },
  }, 'ayhan');
  assert.equal(items[0].text, 'Shipped it');
  assert.equal(items[0].url, 'https://x.com/ayhan/status/10');
  assert.equal(items[0].thumb, 'https://pbs.twimg.com/media/a.jpg');
});

test('x: reports not_configured without credentials and never calls the network', async () => {
  const { createX } = require('../src/platforms/x');
  const x = createX({ bearer: '', username: '', maxCallsPerDay: 5 }, () => { throw new Error('network!'); });
  assert.equal((await x.load()).status, 'not_configured');
});

test('x: daily call budget is enforced', async () => {
  const { createX } = require('../src/platforms/x');
  const f = async () => ({ ok: true, status: 200, json: async () => ({ data: [] }) });
  const x = createX({ bearer: 't', username: 'u', userId: '1', maxCallsPerDay: 1 }, f);
  assert.equal((await x.load()).status, 'empty');
  await assert.rejects(x.load(), (e) => e.reason === 'budget');
});

test('instagram: uses thumbnail for videos, drops non-https permalinks', () => {
  const items = parseInstagramMedia({ data: [
    { id: '1', media_type: 'VIDEO', media_url: 'https://v', thumbnail_url: 'https://cdn/t.jpg', permalink: 'https://www.instagram.com/reel/1/', timestamp: '2026-03-01T10:00:00+0000', caption: 'a'.repeat(300) },
    { id: '2', media_type: 'IMAGE', media_url: 'https://cdn/i.jpg', permalink: 'javascript:alert(1)', timestamp: '2026-03-01T10:00:00+0000' },
  ] });
  assert.equal(items.length, 1);
  assert.equal(items[0].thumb, 'https://cdn/t.jpg');
  assert.ok(items[0].text.length <= 160);
});

test('instagram: expired token maps to token_expired; manual fallback works', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ig-'));
  const cfg = { username: 'u', token: 'tok', autoRefresh: false, manualFile: path.join(dir, 'm.json') };
  const bad = async () => ({ ok: false, status: 400, json: async () => ({ error: { code: 190 } }) });
  await assert.rejects(createInstagram(cfg, dir, bad).load(), (e) => e.reason === 'token_expired');

  await fs.writeFile(cfg.manualFile, JSON.stringify([{ url: 'https://www.instagram.com/p/abc/', caption: 'hi', date: '2026-02-01T00:00:00Z' }]));
  const r = await createInstagram({ ...cfg, token: '' }, dir, bad).load();
  assert.equal(r.status, 'ok');
  assert.equal(r.meta.curated, true);
});

test('telegram: stores only posts from the configured channel, builds links, edits replace', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'tg-'));
  const cfg = { botToken: 'b', webhookSecret: 'x'.repeat(20), channelUsername: 'ayhanchan', channelId: '', channelUrl: '' };
  const tg = createTelegram(cfg, dir, async () => { throw new Error('no network'); });
  const post = (id, extra = {}) => ({ channel_post: { message_id: id, date: 1_770_000_000 + id, chat: { id: -1001, type: 'channel', username: 'ayhanchan' }, ...extra } });

  assert.equal(await tg.handleUpdate(post(1, { text: 'hello' })), true);
  assert.equal(await tg.handleUpdate(post(2, { photo: [{ file_id: 's' }, { file_id: 'big' }], caption: 'pic' })), true);
  assert.equal(await tg.handleUpdate({ channel_post: { message_id: 3, date: 1, text: 'x', chat: { id: -5, type: 'channel', username: 'other' } } }), false);
  assert.equal(await tg.handleUpdate(post(4, { pinned_message: {} })), false); // service message
  assert.equal(await tg.handleUpdate({ edited_channel_post: { ...post(1, { text: 'hello (edited)' }).channel_post } }), true);

  const r = await tg.load();
  assert.equal(r.status, 'ok');
  assert.equal(r.items.length, 2);
  assert.equal(r.items[0].url, 'https://t.me/ayhanchan/2');
  assert.equal(r.items[0].thumb, '/api/telegram/media/2');
  assert.equal(r.items.find((i) => i.id === 'tg-1').text, 'hello (edited)');
  assert.equal(toRecord({ message_id: 9, date: 1, photo: [{ file_id: 'a' }, { file_id: 'b' }] }).media.fileId, 'b');
});

test('telegram: private channel link and not_configured', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'tg-'));
  const off = createTelegram({ botToken: '', webhookSecret: '', channelUsername: '', channelId: '' }, dir);
  assert.equal((await off.load()).status, 'not_configured');
  const cfg = { botToken: 'b', webhookSecret: 'x'.repeat(20), channelUsername: '', channelId: '-100123456', channelUrl: 'https://t.me/+invite' };
  const tg = createTelegram(cfg, dir);
  await tg.handleUpdate({ channel_post: { message_id: 7, date: 1_770_000_000, text: 'hi', chat: { id: -100123456, type: 'channel' } } });
  assert.equal((await tg.load()).items[0].url, 'https://t.me/c/123456/7');
});

test('cache: dedupes concurrent calls, serves stale on error, backs off', async () => {
  const run = createPlatformCache();
  let calls = 0; let fail = false;
  const loader = async () => { calls += 1; await new Promise((r) => setTimeout(r, 10)); if (fail) throw new PlatformError('boom', 'x'); return { status: 'ok', items: [1] }; };
  await Promise.all([run('p', 5, loader), run('p', 5, loader), run('p', 5, loader)]);
  assert.equal(calls, 1);
  await new Promise((r) => setTimeout(r, 20));
  fail = true;
  const stale = await run('p', 5, loader, 1000);
  assert.equal(stale.status, 'ok'); assert.equal(stale.stale, true);
  await run('p', 5, loader, 1000);
  assert.equal(calls, 2); // second failure suppressed by back-off
  const lone = await createPlatformCache()('q', 5, loader);
  assert.equal(lone.status, 'error'); assert.equal(lone.reason, 'boom');
});

test('timeline: merges only healthy platforms, newest first', () => {
  const t = buildTimeline({
    a: { status: 'ok', items: [{ id: '1', date: '2026-01-02T00:00:00Z' }, { id: '2', date: '2026-01-01T00:00:00Z' }] },
    b: { status: 'error', items: [{ id: 'x', date: '2027-01-01T00:00:00Z' }] },
    c: { status: 'ok', items: [{ id: '3', date: '2026-01-03T00:00:00Z' }] },
  });
  assert.deepEqual(t.map((i) => i.id), ['3', '1', '2']);
});

test('http: one failing platform does not break /api/activity; webhook needs the secret; CORS allow-list', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'app-'));
  const config = createConfig({ DATA_DIR: dir, TELEGRAM_BOT_TOKEN: 'b', TELEGRAM_CHANNEL_USERNAME: 'ch', TELEGRAM_WEBHOOK_SECRET: 's'.repeat(20), ALLOWED_ORIGINS: 'https://site.test', RATE_LIMIT_PER_MINUTE: '1000' });
  const fakeFetch = async (url) => { throw Object.assign(new Error('offline'), { name: 'TypeError' }); };
  const app = createApp(config, { fetch: fakeFetch });
  await new Promise((r) => app.server.listen(0, r));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  try {
    const r = await fetch(`${base}/api/activity`, { headers: { Origin: 'https://site.test' } });
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('access-control-allow-origin'), 'https://site.test');
    const body = await r.json();
    assert.equal(body.platforms.github.status, 'error');
    assert.equal(body.platforms.telegram.status, 'empty');
    assert.equal(body.platforms.x.status, 'not_configured');
    assert.ok(!JSON.stringify(body).includes('bbbb'));

    const evil = await fetch(`${base}/api/activity`, { headers: { Origin: 'https://evil.test' } });
    assert.equal(evil.headers.get('access-control-allow-origin'), null);

    const noSecret = await fetch(`${base}/api/telegram/webhook`, { method: 'POST', body: '{}' });
    assert.equal(noSecret.status, 401);
    const ok = await fetch(`${base}/api/telegram/webhook`, { method: 'POST', headers: { 'x-telegram-bot-api-secret-token': 's'.repeat(20) }, body: JSON.stringify({ channel_post: { message_id: 5, date: 1_770_000_000, text: 'live!', chat: { id: -1, type: 'channel', username: 'ch' } } }) });
    assert.equal(ok.status, 200);
    const again = await (await fetch(`${base}/api/activity`)).json();
    assert.ok(['ok', 'empty'].includes(again.platforms.telegram.status));
    assert.equal((await fetch(`${base}/api/health`)).status, 200);
    assert.equal((await fetch(`${base}/nope`)).status, 404);
  } finally {
    app.server.closeAllConnections?.();
    await new Promise((r) => app.server.close(r));
  }
});
