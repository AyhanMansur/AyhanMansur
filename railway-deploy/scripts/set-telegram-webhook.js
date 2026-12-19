'use strict';
// Usage:  npm run telegram:webhook          → registers PUBLIC_URL/api/telegram/webhook
//         npm run telegram:webhook:info     → shows webhook status (no secrets printed)
//         node scripts/set-telegram-webhook.js --delete
const path = require('node:path');
const { loadDotEnv, createConfig } = require('../src/config');
loadDotEnv(path.join(__dirname, '..', '.env'));
const cfg = createConfig();
const { botToken, webhookSecret } = cfg.telegram;

async function tg(method, body) {
  const res = await fetch(`https://api.telegram.org/bot${botToken}/${method}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}),
  });
  return res.json();
}

(async () => {
  if (!botToken) { console.error('TELEGRAM_BOT_TOKEN is not set.'); process.exit(1); }
  if (process.argv.includes('--info')) {
    const r = await tg('getWebhookInfo');
    const i = r.result || {};
    console.log({ ok: r.ok, url: i.url, pending: i.pending_update_count, lastError: i.last_error_message || null, allowed: i.allowed_updates });
    return;
  }
  if (process.argv.includes('--delete')) { console.log(await tg('deleteWebhook')); return; }
  if (!cfg.publicUrl) { console.error('PUBLIC_URL is not set (the public https URL of this API).'); process.exit(1); }
  if (!/^[A-Za-z0-9_-]{16,256}$/.test(webhookSecret)) {
    console.error('TELEGRAM_WEBHOOK_SECRET must be 16-256 chars: letters, digits, _ and - only.'); process.exit(1);
  }
  const r = await tg('setWebhook', {
    url: `${cfg.publicUrl}/api/telegram/webhook`,
    secret_token: webhookSecret,
    allowed_updates: ['channel_post', 'edited_channel_post'],
    drop_pending_updates: false,
  });
  console.log(r.ok ? 'Webhook registered.' : `Telegram refused: ${r.description}`);
})().catch((e) => { console.error('Request failed:', e.message); process.exit(1); });
