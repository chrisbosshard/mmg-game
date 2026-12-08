// Runs api/scores.js (the Vercel function) against the Upstash mock through a Vercel-like (req, res) adapter.
const http = require('http'); const assert = require('assert'); const { createMock } = require('./mock-upstash');
const GAME = require('path').resolve(__dirname, '..');
function vercelAdapter(handler) {
  // Vercel's Node runtime pre-parses JSON bodies into req.body; mimic that.
  return http.createServer((req, res) => {
    let raw = ''; req.on('data', (d) => (raw += d)); req.on('end', () => {
      if (raw && /json/.test(req.headers['content-type'] || '')) { try { req.body = JSON.parse(raw); } catch (e) { req.body = raw; } }
      else if (raw) req.body = raw;
      req.headers['x-forwarded-for'] = req.headers['x-test-ip'] || '203.0.113.7, 10.0.0.1';
      handler(req, res);
    });
  });
}
const listen = (s) => new Promise((r) => s.listen(0, () => r(s.address().port)));
async function call(port, method, path, body, ip) {
  const res = await fetch(`http://127.0.0.1:${port}${path}`, { method, headers: { 'content-type': 'application/json', 'x-test-ip': ip || '198.51.100.1' }, body: body === undefined ? undefined : (typeof body === 'string' ? body : JSON.stringify(body)) });
  return { status: res.status, json: await res.json().catch(() => null) };
}
(async () => {
  // 1. missing env -> 503
  delete process.env.UPSTASH_REDIS_REST_URL; delete process.env.KV_REST_API_URL;
  let handler = require(GAME + '/api/scores.js');
  let ad = vercelAdapter(handler); let port = await listen(ad);
  let r = await call(port, 'GET', '/api/scores?limit=100');
  assert.strictEqual(r.status, 503); assert.match(r.json.error, /not configured/); console.log('ok 503 without env');
  ad.close();
  // 2. with KV_* fallback env vars pointing at the mock
  const mock = createMock('tok123'); const mport = await listen(mock.srv);
  process.env.KV_REST_API_URL = `http://127.0.0.1:${mport}`; process.env.KV_REST_API_TOKEN = 'tok123';
  delete require.cache[require.resolve(GAME + '/api/scores.js')];
  handler = require(GAME + '/api/scores.js'); ad = vercelAdapter(handler); port = await listen(ad);
  const A = '11111111-1111-4111-8111-111111111111', B = '22222222-2222-4222-8222-222222222222';
  r = await call(port, 'POST', '/api/scores', { playerId: A, nick: 'Alice\u0007  the\nGreat skier with a long name', rider: 'rachel-lim', charity: 'charity-a', score: 1200, hearts: 10, dist: 640 });
  assert.strictEqual(r.status, 200); assert.strictEqual(r.json.ok, true); assert.strictEqual(r.json.best, 1200); assert.strictEqual(r.json.rank, 1); const idA = r.json.id;
  r = await call(port, 'POST', '/api/scores', { playerId: B, nick: 'Bob', rider: 'markus-maag', charity: 'charity-b', score: 1500, hearts: 3, dist: 900 }, '198.51.100.2');
  assert.strictEqual(r.json.rank, 1);
  r = await call(port, 'POST', '/api/scores', { playerId: A, nick: 'Alice', rider: 'rachel-lim', charity: 'charity-c', score: 900, hearts: 1, dist: 5000 });
  assert.strictEqual(r.json.best, 1200); assert.strictEqual(r.json.improved, false); assert.strictEqual(r.json.rank, 2); console.log('ok lower run does not replace best');
  r = await call(port, 'POST', '/api/scores', { playerId: A, nick: 'Alice', rider: 'rachel-lim', charity: 'charity-a', score: 2000, hearts: 12, heartPts: 300, dist: 1111 }); // [M3-N] 12 hearts at x5: 300 points
  assert.strictEqual(r.json.best, 2000); assert.strictEqual(r.json.rank, 1);
  r = await call(port, 'GET', '/api/scores?limit=100');
  assert.strictEqual(r.status, 200); assert.strictEqual(r.json.scores.length, 2);
  assert.deepStrictEqual(r.json.scores.map((s) => s.best), [2000, 1500]);
  assert.strictEqual(r.json.scores[0].id, idA); assert.strictEqual(r.json.scores[0].nick, 'Alice'); assert.strictEqual(r.json.scores[0].charity, 'charity-a');
  assert.ok(!JSON.stringify(r.json).includes(A), 'private playerId must not leak');
  assert.deepStrictEqual(r.json.scores.map((s) => s.dist), [1111, 900], 'dist stored with the best run only');
  assert.deepStrictEqual(r.json.scores.map((s) => s.heartPts), [300, null], '[M3-N] heartPts kept; an entry without it (before Version 33) reads null'); console.log('ok heartPts optional and stored');
  console.log('ok dist kept with best run (worse run with longer dist ignored)');
  console.log('ok ranking + best per player + no playerId leak');
  // nick sanitising (first post stored before improvement replaced it: check via a fresh player)
  const C = '33333333-3333-4333-8333-333333333333';
  await call(port, 'POST', '/api/scores', { playerId: C, nick: '‮Evil\u0000 <b>x</b> name that is far too long to keep', rider: 'rima-aduse', charity: 'charity-c', score: 10 }, '198.51.100.3');
  r = await call(port, 'GET', '/api/scores'); const c = r.json.scores.find((s) => s.best === 10);
  assert.ok(c.nick.length <= 24 && !/[\u0000-\u001f‮]/.test(c.nick)); console.log('ok nick sanitised ->', JSON.stringify(c.nick));
  // validation
  const bad = [
    [{ playerId: 'nope', rider: 'rachel-lim', charity: 'charity-a', score: 5 }, 400],
    [{ playerId: A, rider: 'julia-kugler', charity: 'charity-a', score: 5 }, 400],
    [{ playerId: A, rider: 'rachel-lim', charity: 'charity-z', score: 5 }, 400],
    [{ playerId: A, rider: 'rachel-lim', charity: 'charity-a', score: 5.5 }, 400],
    [{ playerId: A, rider: 'rachel-lim', charity: 'charity-a', score: 99999999 }, 400],
    [{ playerId: A, rider: 'rachel-lim', charity: 'charity-a', score: 5, nick: 'x'.repeat(3000) }, 413],
    [{ playerId: A, rider: 'rachel-lim', charity: 'charity-a', score: 5, dist: -3 }, 400],
    [{ playerId: A, rider: 'rachel-lim', charity: 'charity-a', score: 5, dist: 12.5 }, 400],
    [{ playerId: A, rider: 'rachel-lim', charity: 'charity-a', score: 5, dist: 2000000 }, 400],
    [{ playerId: A, rider: 'rachel-lim', charity: 'charity-a', score: 900, hearts: 10, heartPts: 260 }, 400], // [M3-N] more than 25 per heart
    [{ playerId: A, rider: 'rachel-lim', charity: 'charity-a', score: 900, hearts: 10, heartPts: 40 }, 400], // less than 5 per heart
    [{ playerId: A, rider: 'rachel-lim', charity: 'charity-a', score: 100, hearts: 10, heartPts: 150 }, 400], // more than the score
    [{ playerId: A, rider: 'rachel-lim', charity: 'charity-a', score: 900, hearts: 10, heartPts: 12.5 }, 400],
    ['{not json', 400]
  ];
  for (const [i, [b, st]] of bad.entries()) { const rr = await call(port, 'POST', '/api/scores', b, '198.51.100.' + (9 + Math.floor(i / 10))); /* ([M3-N] more cases than one address may post in a minute: ten per address) */ assert.strictEqual(rr.status, st, JSON.stringify(b).slice(0, 80) + ' -> ' + rr.status); }
  console.log('ok validation (bad id, removed rider, unknown charity, non-integer, ceiling, bad dist x3, heartPts x4, 2KB cap, bad JSON)');
  // rate limit: 12 POST/min per IP
  let last; for (let i = 0; i < 14; i++) last = await call(port, 'POST', '/api/scores', { playerId: B, rider: 'markus-maag', charity: 'charity-b', score: 1 }, '192.0.2.50');
  assert.strictEqual(last.status, 429); console.log('ok rate limit 429');
  // upstash failure -> 503
  process.env.KV_REST_API_TOKEN = 'wrong'; delete require.cache[require.resolve(GAME + '/api/scores.js')];
  const h2 = require(GAME + '/api/scores.js'); const ad2 = vercelAdapter(h2); const p2 = await listen(ad2);
  r = await call(p2, 'GET', '/api/scores'); assert.strictEqual(r.status, 503); console.log('ok upstash auth failure -> 503');
  console.log('commands used:', [...new Set(mock.log)].join(' '));
  ad.close(); ad2.close(); mock.srv.close(); console.log('API TESTS PASSED');
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
