'use strict';
/*
 * Leaderboard store on the Upstash Redis REST API (plain fetch, no SDK).
 *   mmgride:scores   sorted set   playerId -> best score (ZADD GT keeps only improvements)
 *   mmgride:players  hash         playerId -> JSON meta (nick, rider, charity, hearts, dist, at)
 *   mmgride:rl:<k>   counters     per-IP rate limit (INCR + EXPIRE)
 */
const KEY_SCORES = 'mmgride:scores';
const KEY_PLAYERS = 'mmgride:players';

function credentials(env) {
  env = env || process.env;
  const url = env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL || '';
  const token = env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN || '';
  return url && token ? { url: url.replace(/\/+$/, ''), token } : null;
}

function createUpstashStore(creds, opts) {
  const fetchFn = (opts && opts.fetch) || globalThis.fetch;
  const timeoutMs = (opts && opts.timeoutMs) || 5000;
  async function post(path, payload) {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), timeoutMs);
    try {
      const res = await fetchFn(creds.url + path, { method: 'POST', headers: { Authorization: 'Bearer ' + creds.token, 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: ctl.signal });
      const json = await res.json().catch(() => null);
      if (!res.ok || json == null) throw new Error('Upstash HTTP ' + res.status + (json && json.error ? ': ' + json.error : ''));
      return json;
    } finally { clearTimeout(t); }
  }
  async function cmd(...args) { const j = await post('', args); if (j.error) throw new Error('Upstash: ' + j.error); return j.result; }
  async function pipeline(cmds) {
    const arr = await post('/pipeline', cmds);
    if (!Array.isArray(arr)) throw new Error('Upstash: bad pipeline reply');
    return arr.map((x) => { if (x && x.error) throw new Error('Upstash: ' + x.error); return x ? x.result : null; });
  }
  return {
    async submitBest(playerId, score, meta) {
      const [changed] = await pipeline([['ZADD', KEY_SCORES, 'GT', 'CH', String(score), playerId]]);
      const improved = Number(changed) > 0;
      const cmds = [];
      if (improved) cmds.push(['HSET', KEY_PLAYERS, playerId, JSON.stringify(meta)]);
      cmds.push(['ZSCORE', KEY_SCORES, playerId]);
      const out = await pipeline(cmds);
      return { best: Number(out[out.length - 1]) || score, improved };
    },
    async top(n) {
      const flat = await cmd('ZRANGE', KEY_SCORES, '0', String(n - 1), 'REV', 'WITHSCORES');
      const rows = [];
      for (let i = 0; i + 1 < (flat || []).length; i += 2) rows.push({ playerId: String(flat[i]), score: Number(flat[i + 1]) });
      if (!rows.length) return [];
      const metas = await cmd('HMGET', KEY_PLAYERS, ...rows.map((r) => r.playerId));
      rows.forEach((r, i) => { try { r.meta = JSON.parse(metas[i] || 'null'); } catch (e) { r.meta = null; } });
      return rows.filter((r) => Number.isFinite(r.score));
    },
    async rank(playerId) { const r = await cmd('ZREVRANK', KEY_SCORES, playerId); return r == null ? null : Number(r); },
    async count() { return Number(await cmd('ZCARD', KEY_SCORES)) || 0; },
    async hit(key, windowSec) {
      const k = 'mmgride:' + key;
      const [n] = await pipeline([['INCR', k]]);
      if (Number(n) === 1) await cmd('EXPIRE', k, String(windowSec));
      return Number(n) || 0;
    }
  };
}

module.exports = { createUpstashStore, credentials, KEY_SCORES, KEY_PLAYERS };
