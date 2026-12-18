'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const { Readable } = require('node:stream');
const { PlatformError } = require('../cache');

const MAX_STORED = 30;
const MAX_MEDIA_BYTES = 8 * 1024 * 1024;

/** Turn a Telegram channel_post into the compact record we persist. Pure + testable. */
function toRecord(post) {
  if (!post || !post.message_id || !post.date) return null;
  const text = String(post.text || post.caption || '').trim();
  let media = null;
  if (Array.isArray(post.photo) && post.photo.length) {
    media = { type: 'photo', fileId: post.photo[post.photo.length - 1].file_id };
  } else if (post.video && post.video.thumbnail) {
    media = { type: 'video', fileId: post.video.thumbnail.file_id };
  } else if (post.animation && post.animation.thumbnail) {
    media = { type: 'animation', fileId: post.animation.thumbnail.file_id };
  } else if (post.document && post.document.thumbnail) {
    media = { type: 'document', fileId: post.document.thumbnail.file_id };
  }
  if (!text && !media) return null; // service messages (pins, joins...)
  return {
    messageId: post.message_id,
    date: post.date,
    text: text.slice(0, 600),
    media,
    chatUsername: (post.chat && post.chat.username) || null,
    chatId: post.chat ? String(post.chat.id) : null,
  };
}

function createTelegram(cfg, dataDir, fetchImpl = fetch) {
  const file = path.join(dataDir, 'telegram-posts.json');
  let posts = null;
  let writeChain = Promise.resolve();
  const filePathCache = new Map(); // fileId -> { path, at }

  const configured = () => !!(cfg.botToken && cfg.webhookSecret && (cfg.channelUsername || cfg.channelId));

  async function readPosts() {
    if (posts) return posts;
    try { posts = JSON.parse(await fs.readFile(file, 'utf8')); } catch { posts = []; }
    return posts;
  }

  function persist() {
    writeChain = writeChain.then(async () => {
      await fs.mkdir(dataDir, { recursive: true });
      const tmp = `${file}.tmp`;
      await fs.writeFile(tmp, JSON.stringify(posts));
      await fs.rename(tmp, file);
    }).catch((e) => console.error('[telegram] could not save posts:', e.code || e.message));
    return writeChain;
  }

  function matchesChannel(chat) {
    if (!chat || chat.type !== 'channel') return false;
    if (cfg.channelId && String(chat.id) === cfg.channelId) return true;
    return !!(cfg.channelUsername && chat.username && chat.username.toLowerCase() === cfg.channelUsername.toLowerCase());
  }

  /** Called by the webhook route for every update Telegram sends. */
  async function handleUpdate(update) {
    const post = update && (update.channel_post || update.edited_channel_post);
    if (!post || !matchesChannel(post.chat)) return false;
    const rec = toRecord(post);
    if (!rec) return false;
    const list = await readPosts();
    const i = list.findIndex((p) => p.messageId === rec.messageId);
    if (i >= 0) list[i] = rec; else list.push(rec);
    list.sort((a, b) => b.date - a.date);
    list.length = Math.min(list.length, MAX_STORED);
    await persist();
    return true;
  }

  function linkFor(rec) {
    const user = cfg.channelUsername || rec.chatUsername;
    if (user) return `https://t.me/${user}/${rec.messageId}`;
    const id = rec.chatId || cfg.channelId;
    if (id && id.startsWith('-100')) return `https://t.me/c/${id.slice(4)}/${rec.messageId}`; // opens for channel members only
    return cfg.channelUrl || null;
  }

  async function load() {
    const profileUrl = cfg.channelUrl || (cfg.channelUsername ? `https://t.me/${cfg.channelUsername}` : null);
    if (!configured()) return { status: 'not_configured', profileUrl, items: [], fetchedAt: new Date().toISOString() };
    const list = (await readPosts()).slice(0, 5);
    const items = list.map((r) => ({
      id: `tg-${r.messageId}`, platform: 'telegram', kind: 'post',
      text: r.text, url: linkFor(r), date: new Date(r.date * 1000).toISOString(),
      thumb: r.media ? `/api/telegram/media/${r.messageId}` : null,
      meta: { mediaType: r.media ? r.media.type : null },
    }));
    return { status: items.length ? 'ok' : 'empty', profileUrl, items, fetchedAt: new Date().toISOString(), meta: {} };
  }

  async function resolveFilePath(fileId) {
    const hit = filePathCache.get(fileId);
    if (hit && Date.now() - hit.at < 50 * 60_000) return hit.path;
    const res = await fetchImpl(`https://api.telegram.org/bot${cfg.botToken}/getFile?file_id=${encodeURIComponent(fileId)}`, { signal: AbortSignal.timeout(8000) });
    const body = await res.json().catch(() => null);
    if (!res.ok || !body || !body.ok || !body.result.file_path) throw new PlatformError('media_unavailable', 'Media not available.');
    filePathCache.set(fileId, { path: body.result.file_path, at: Date.now() });
    return body.result.file_path;
  }

  /**
   * Streams a stored preview image to the visitor. The bot token never leaves the server,
   * and only media belonging to stored channel posts can be requested.
   */
  async function streamMedia(messageId, res) {
    const rec = (await readPosts()).find((p) => String(p.messageId) === String(messageId));
    if (!configured() || !rec || !rec.media) { res.writeHead(404).end(); return; }
    try {
      const filePath = await resolveFilePath(rec.media.fileId);
      const up = await fetchImpl(`https://api.telegram.org/file/bot${cfg.botToken}/${filePath}`, { signal: AbortSignal.timeout(10000) });
      const len = Number(up.headers.get('content-length') || 0);
      if (!up.ok || !up.body || len > MAX_MEDIA_BYTES) { res.writeHead(404).end(); return; }
      res.writeHead(200, {
        'Content-Type': up.headers.get('content-type') || 'image/jpeg',
        'Cache-Control': 'public, max-age=86400',
        'X-Content-Type-Options': 'nosniff',
        'Cross-Origin-Resource-Policy': 'cross-origin',
      });
      Readable.fromWeb(up.body).pipe(res);
    } catch {
      if (!res.headersSent) res.writeHead(502).end(); else res.end();
    }
  }

  return { load, handleUpdate, streamMedia, configured };
}

module.exports = { createTelegram, toRecord };
