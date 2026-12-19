'use strict';

/**
 * Merge per-platform items into a single timeline, newest first.
 * Pure function — unit-testable.
 */
function buildTimeline(platforms, limit = 30) {
  const items = [];
  for (const key of Object.keys(platforms)) {
    const p = platforms[key];
    if (!p || p.status === 'error' || !p.items) continue;
    items.push(...p.items.map((it) => ({ ...it, platform: key })));
  }
  items.sort((a, b) => new Date(b.date) - new Date(a.date));
  return items.slice(0, limit);
}

module.exports = { buildTimeline };
