'use strict';
/*
 * Leaderboard store in a JSON file, for local development and simple self-hosting.
 * Writes are serialised and atomic (temp file + rename). Rate-limit counters live in memory.
 */
const fs = require('fs');
const path = require('path');

function createFileStore(file) {
  let data = { v: 1, players: {} };
  try {
    const o = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (o && typeof o.players === 'object' && o.players) data = { v: 1, players: o.players };
  } catch (e) { /* new or unreadable file: start empty */ }
  let chain = Promise.resolve();
  const hits = new Map();

  function persist() {
    chain = chain.then(async () => {
      await fs.promises.mkdir(path.dirname(file), { recursive: true });
      const tmp = file + '.' + process.pid + '.' + Date.now() + '.tmp';
      await fs.promises.writeFile(tmp, JSON.stringify(data));
      await fs.promises.rename(tmp, file);
    }).catch((e) => console.error('[file-store] write failed:', e.message));
    return chain;
  }
  const sorted = () => Object.entries(data.players)
    .filter(([, p]) => p && Number.isFinite(p.score))
    .sort((a, b) => (b[1].score - a[1].score) || ((a[1].meta && a[1].meta.at) || 0) - ((b[1].meta && b[1].meta.at) || 0));

  return {
    async submitBest(playerId, score, meta) {
      const cur = data.players[playerId];
      if (cur && cur.score >= score) return { best: cur.score, improved: false };
      data.players[playerId] = { score, meta };
      await persist();
      return { best: score, improved: true };
    },
    async top(n) { return sorted().slice(0, n).map(([playerId, p]) => ({ playerId, score: p.score, meta: p.meta })); },
    async rank(playerId) { const i = sorted().findIndex(([id]) => id === playerId); return i < 0 ? null : i; },
    async count() { return Object.keys(data.players).length; },
    async hit(key, windowSec) {
      const t = Date.now(); const h = hits.get(key);
      if (!h || h.until < t) { hits.set(key, { n: 1, until: t + windowSec * 1000 }); if (hits.size > 5000) { for (const [k, v] of hits) if (v.until < t) hits.delete(k); } return 1; }
      h.n++; return h.n;
    },
    flush() { return chain; }
  };
}

module.exports = { createFileStore };
