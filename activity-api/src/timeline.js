'use strict';

/** Merge items from every platform that returned data, newest first. */
function buildTimeline(platforms, limit = 30) {
  const all = [];
  for (const p of Object.values(platforms)) {
    if (p && p.status === 'ok') all.push(...p.items);
  }
  return all
    .filter((i) => i && i.date && Number.isFinite(Date.parse(i.date)))
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    .slice(0, limit);
}

module.exports = { buildTimeline };
