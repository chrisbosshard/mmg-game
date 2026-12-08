'use strict';
/*
 * Leaderboard core: validation, best-run-per-player and ranking, written against a small
 * async store interface so the same logic runs on Vercel (Upstash) and locally (JSON file).
 *
 * Store interface (all async):
 *   submitBest(playerId, score, meta) -> { best, improved }  keep the higher score; meta only replaced when improved
 *   top(n)                            -> [{ playerId, score, meta }]  best first
 *   rank(playerId)                    -> 0-based position or null
 *   count()                           -> number of players
 *   hit(key, windowSec)               -> request count for key in the current window
 */
const crypto = require('crypto');
const IDS = require('./ids.json');

const MAX_SCORE = 5000000;
const MAX_HEARTS = 100000;
const MAX_DIST = 1000000; // metres
// [M3-N] (Version 33) a heart is worth 5 x the hearts multiplier (x1..x5) when it is taken: 5 to 25 points. heartPts (the run's
// heart points) is optional, so stored entries and older clients stay valid; when sent it must fit the hearts and the score
const HEART_MIN_PTS = 5; const HEART_MAX_PTS = 25;
const MAX_BODY = 2048;
const RATE = { post: { limit: 12, window: 60 }, get: { limit: 120, window: 60 } };
const RIDERS = new Set(IDS.riders);
const CHARITIES = new Set(IDS.charities);
const PLAYER_RE = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
const CTRL_RE = new RegExp('[\\u0000-\\u001f\\u007f-\\u009f\\u200b-\\u200f\\u2028-\\u202e\\u2066-\\u2069\\ufeff]', 'g');

function cleanNick(s) {
  if (typeof s !== 'string') return '';
  return s.replace(CTRL_RE, '').replace(/\s+/g, ' ').trim().slice(0, 24);
}
// Public id shown to everyone; the private playerId (the client's "password") never leaves the server.
function publicId(playerId) { return crypto.createHash('sha256').update('mmgride:' + playerId.toLowerCase()).digest('hex').slice(0, 20); }
function intIn(v, lo, hi) { return Number.isInteger(v) && v >= lo && v <= hi; }

function validate(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return 'Body must be a JSON object.';
  if (typeof body.playerId !== 'string' || !PLAYER_RE.test(body.playerId)) return 'playerId must be a UUID.';
  if (typeof body.rider !== 'string' || !RIDERS.has(body.rider)) return 'Unknown rider.';
  if (typeof body.charity !== 'string' || !CHARITIES.has(body.charity)) return 'Unknown charity.';
  if (!intIn(body.score, 1, MAX_SCORE)) return 'score must be an integer between 1 and ' + MAX_SCORE + '.';
  if (body.hearts != null && !intIn(body.hearts, 0, MAX_HEARTS)) return 'hearts must be a non-negative integer.';
  if (body.dist != null && !intIn(body.dist, 0, MAX_DIST)) return 'dist must be an integer between 0 and ' + MAX_DIST + ' (metres).';
  if (body.heartPts != null) {
    const h = body.hearts || 0;
    if (!intIn(body.heartPts, 0, MAX_HEARTS * HEART_MAX_PTS)) return 'heartPts must be a non-negative integer.';
    if (body.heartPts > h * HEART_MAX_PTS || body.heartPts < h * HEART_MIN_PTS) return 'heartPts must be between ' + HEART_MIN_PTS + ' and ' + HEART_MAX_PTS + ' points per heart.';
    if (body.heartPts > body.score) return 'heartPts cannot be more than the score.';
  }
  if (body.nick != null && typeof body.nick !== 'string') return 'nick must be a string.';
  return null;
}
function safeMeta(m) {
  const o = (m && typeof m === 'object') ? m : {};
  return {
    nick: cleanNick(o.nick) || 'Someone',
    rider: RIDERS.has(o.rider) ? o.rider : null,
    charity: CHARITIES.has(o.charity) ? o.charity : null,
    hearts: intIn(o.hearts, 0, MAX_HEARTS) ? o.hearts : 0,
    dist: intIn(o.dist, 0, MAX_DIST) ? o.dist : 0,
    heartPts: intIn(o.heartPts, 0, MAX_HEARTS * HEART_MAX_PTS) ? o.heartPts : null, // [M3-N] null: an entry from before Version 33
    at: Number.isFinite(o.at) ? Math.floor(o.at) : 0
  };
}

function createCore(store) {
  return {
    async list(limit) {
      const n = Math.max(1, Math.min(100, Number.parseInt(limit, 10) || 100));
      const rows = await store.top(n);
      return rows.map((r) => Object.assign({ id: publicId(r.playerId), best: Math.floor(r.score) }, safeMeta(r.meta)));
    },
    async submit(body) {
      const err = validate(body);
      if (err) return { status: 400, body: { ok: false, error: err } };
      const playerId = body.playerId.toLowerCase();
      const meta = { nick: cleanNick(body.nick) || 'Someone', rider: body.rider, charity: body.charity, hearts: body.hearts || 0, dist: body.dist || 0, heartPts: body.heartPts != null ? body.heartPts : null, at: Date.now() };
      const res = await store.submitBest(playerId, body.score, meta);
      const r = await store.rank(playerId);
      return { status: 200, body: { ok: true, id: publicId(playerId), best: Math.floor(res.best), improved: !!res.improved, rank: r == null ? null : r + 1 } };
    }
  };
}

function clientIp(req) {
  const xf = req.headers && req.headers['x-forwarded-for'];
  const first = (Array.isArray(xf) ? xf[0] : xf || '').split(',')[0].trim();
  const ip = first || (req.socket && req.socket.remoteAddress) || 'unknown';
  return ip.replace(/[^0-9a-fA-F:.]/g, '').slice(0, 64) || 'unknown';
}
function send(res, status, obj) {
  const txt = JSON.stringify(obj);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(txt);
}
// Reads the JSON body with a hard size cap. Works for raw Node requests and for Vercel's pre-parsed req.body.
function readBody(req) {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string' || Buffer.isBuffer(req.body)) {
      const s = String(req.body); if (Buffer.byteLength(s) > MAX_BODY) return Promise.resolve({ tooLarge: true });
      try { return Promise.resolve({ value: JSON.parse(s) }); } catch (e) { return Promise.resolve({ bad: true }); }
    }
    if (Buffer.byteLength(JSON.stringify(req.body)) > MAX_BODY) return Promise.resolve({ tooLarge: true });
    return Promise.resolve({ value: req.body });
  }
  return new Promise((resolve) => {
    let size = 0; const chunks = []; let done = false;
    const finish = (v) => { if (!done) { done = true; resolve(v); } };
    req.on('data', (c) => { size += c.length; if (size > MAX_BODY) { finish({ tooLarge: true }); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { if (done) return; try { finish({ value: JSON.parse(Buffer.concat(chunks).toString('utf8') || 'null') }); } catch (e) { finish({ bad: true }); } });
    req.on('error', () => finish({ bad: true }));
  });
}

// One HTTP handler for GET/POST /scores, shared by api/scores.js and server/server.js.
// getStore() returns a store or null (null -> 503 "not configured").
function createHandler(getStore) {
  return async function handler(req, res) {
    try {
      if (req.method === 'OPTIONS') return send(res, 204, {});
      if (req.method !== 'GET' && req.method !== 'POST') return send(res, 405, { ok: false, error: 'Method not allowed.' });
      const store = getStore();
      if (!store) return send(res, 503, { ok: false, error: 'Leaderboard storage is not configured (set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN).' });
      const ip = clientIp(req); const rule = req.method === 'POST' ? RATE.post : RATE.get;
      const hits = await store.hit('rl:' + req.method + ':' + ip, rule.window);
      if (hits > rule.limit) { res.setHeader('Retry-After', String(rule.window)); return send(res, 429, { ok: false, error: 'Too many requests, slow down.' }); }
      const core = createCore(store);
      if (req.method === 'GET') {
        const url = new URL(req.url || '/', 'http://local');
        return send(res, 200, { scores: await core.list(url.searchParams.get('limit')) });
      }
      const ct = String(req.headers['content-type'] || '');
      if (!/application\/json/i.test(ct)) return send(res, 415, { ok: false, error: 'Send application/json.' });
      const b = await readBody(req);
      if (b.tooLarge) return send(res, 413, { ok: false, error: 'Body too large.' });
      if (b.bad) return send(res, 400, { ok: false, error: 'Invalid JSON.' });
      const out = await core.submit(b.value);
      return send(res, out.status, out.body);
    } catch (e) {
      console.error('[scores]', e && e.message ? e.message : e);
      return send(res, 503, { ok: false, error: 'Leaderboard temporarily unavailable.' });
    }
  };
}

module.exports = { createCore, createHandler, validate, cleanNick, publicId, MAX_SCORE, MAX_DIST, MAX_BODY, RATE, HEART_MAX_PTS };
