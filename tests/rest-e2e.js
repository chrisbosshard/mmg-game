// End-to-end REST leaderboard test against server/server.js (file store), driven through the built public/ page.
const { chromium } = require('playwright'); const assert = require('assert'); const { spawn } = require('child_process'); const fs = require('fs'); const { start } = require('./serve');
const GAME = require('path').resolve(__dirname, '..'); const PORT = 8150; const os = require('os'); const DATA = require('path').join(os.tmpdir(), 'mmg-rest-e2e'); const FILE = DATA + '/scores.json'; const { build, SHOTS } = require('./lib'); fs.mkdirSync(SHOTS, { recursive: true });
fs.rmSync(DATA, { recursive: true, force: true });
let proc;
function startServer() { return new Promise((res, rej) => { proc = spawn('node', [GAME + '/server/server.js'], { env: { ...process.env, PORT: String(PORT), SCORES_FILE: FILE } }); proc.stdout.on('data', (d) => { if (/localhost/.test(String(d))) res(); }); proc.stderr.on('data', (d) => process.stderr.write(d)); setTimeout(() => rej(new Error('server start timeout')), 5000); }); }
function stopServer() { return new Promise((r) => { proc.on('exit', r); proc.kill('SIGTERM'); }); }
const waitOver = (p) => p.waitForFunction(() => window.__mmgDebug.state().screen === 'over', null, { timeout: 60000 });
async function playRun(p, opts) {
  if (opts.first) { await p.click('#btnPlay'); await p.click(`.tile >> nth=${opts.tile}`); await p.click('#btnRider'); await p.click(`.charity >> nth=${opts.charity}`); await p.fill('#nick', opts.nick); await p.click('#btnStart'); }
  else await p.click('#btnAgain');
  if (opts.taps) for (let i = 0; i < opts.taps; i++) { await p.keyboard.down('Space'); await p.waitForTimeout(50); await p.keyboard.up('Space'); await p.waitForTimeout(550); if ((await p.evaluate(() => window.__mmgDebug.state().crashed))) break; }
  else await p.waitForTimeout(opts.wait || 0);
  for (let i = 0; i < 12; i++) { // end the run: a jump, then an over-rotated backflip
    if ((await p.evaluate(() => window.__mmgDebug.state().crashed))) break;
    await p.keyboard.down('Space'); await p.waitForTimeout(60); await p.keyboard.up('Space'); await p.waitForTimeout(90); await p.keyboard.down('ArrowLeft'); await p.waitForTimeout(1400); await p.keyboard.up('ArrowLeft'); await p.waitForTimeout(300);
  }
  await waitOver(p); await p.waitForFunction(() => !/Saving/.test(document.getElementById('overNote').textContent), null, { timeout: 10000 });
  return Number((await p.textContent('#overScore')).replace(/\D/g, ''));
}
async function boardRows(p) { return p.$$eval('#boardList .lrow', (ls) => ls.map((l) => [l.querySelector('.pn').textContent, Number(l.querySelector('.sc').textContent.replace(/\D/g, ''))])); }
(async () => {
  build(); await startServer(); const b = await chromium.launch(); const errors = [];
  const mk = async (tag) => {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } }); const p = await ctx.newPage(); const posts = [];
    p.on('request', (r) => { if (r.method() === 'POST' && r.url().includes('/api/scores')) posts.push(r.postDataJSON()); });
    p.on('console', (m) => { if (m.type() === 'error') errors.push(tag + ': ' + m.text()); }); p.on('pageerror', (e) => errors.push(tag + ' pageerror ' + e.message));
    await p.goto(`http://localhost:${PORT}/`); await p.waitForTimeout(600); return { ctx, p, posts };
  };
  const A = await mk('A'); const B = await mk('B');
  assert.strictEqual(await A.p.evaluate(() => window.__mmgDebug.state().mode), 'rest');
  const a1 = await playRun(A.p, { first: true, tile: 0, charity: 0, nick: 'Alice Online', wait: 1500 });
  assert.strictEqual(A.posts.length, 1); assert.strictEqual(A.posts[0].score, a1); assert.match(A.posts[0].playerId, /^[0-9a-f-]{36}$/);
  assert.ok(Number.isInteger(A.posts[0].dist) && A.posts[0].dist > 0, 'dist posted: ' + A.posts[0].dist);
  const b1 = await playRun(B.p, { first: true, tile: 5, charity: 1, nick: 'Bob Online', taps: 40 });
  const b2 = await playRun(B.p, { taps: 40 });
  const bBest = Math.max(b1, b2);
  assert.strictEqual(B.posts.length, b2 > b1 ? 2 : 1, 'B posts only when beating own best');
  assert.strictEqual(new Set(B.posts.map((x) => x.playerId)).size, 1, 'stable player id');
  assert.notStrictEqual(A.posts[0].playerId, B.posts[0].playerId);
  const a2 = await playRun(A.p, { wait: 0 });
  assert.strictEqual(A.posts.length, a2 > a1 ? 2 : 1); const aBest = Math.max(a1, a2);
  await A.p.click('#btnOverBoard'); await A.p.waitForTimeout(400);
  const rows = await boardRows(A.p); console.log('board', JSON.stringify(rows), { a1, a2, b1, b2 });
  assert.deepStrictEqual(rows.map((r) => r[0]).sort(), ['Alice Online', 'Bob Online']);
  assert.ok(rows[0][1] >= rows[1][1]);
  assert.strictEqual(rows.find((r) => r[0] === 'Alice Online')[1], aBest); assert.strictEqual(rows.find((r) => r[0] === 'Bob Online')[1], bBest);
  assert.match(await A.p.textContent('#boardMode'), /Shared board · live/);
  assert.strictEqual(await A.p.locator('#boardList .lrow.me').count(), 1, 'own row highlighted');
  await A.p.screenshot({ path: SHOTS + '/desktop-board-rest.png' });
  console.log('ok two players, best-per-player, ranking');
  await stopServer(); assert.ok(fs.existsSync(FILE)); await startServer();
  const g = await (await fetch(`http://localhost:${PORT}/api/scores?limit=100`)).json();
  assert.strictEqual(g.scores.length, 2); assert.deepStrictEqual(g.scores.map((s) => s.best), [Math.max(aBest, bBest), Math.min(aBest, bBest)]);
  assert.ok(g.scores.every((s) => Number.isInteger(s.dist) && s.dist > 0), 'dist returned: ' + JSON.stringify(g.scores.map((s) => s.dist)));
  const aRow = g.scores.find((x) => x.nick === 'Alice Online'); const aPost = A.posts.reduce((m, x) => (x.score > m.score ? x : m)); assert.strictEqual(aRow.dist, aPost.dist, 'dist belongs to the best run');
  console.log('ok dist through REST: ' + JSON.stringify(g.scores.map((s) => [s.nick, s.best, s.dist])));
  console.log('ok server restart keeps scores');
  await stopServer();
  await A.p.click('#boardBack'); await A.p.click('#btnOverBoard');
  await A.p.waitForFunction(() => /offline/i.test(document.getElementById('boardNote').textContent), null, { timeout: 12000 });
  assert.match(await A.p.textContent('#boardNote'), /Leaderboard offline/); assert.match(await A.p.textContent('#boardMode'), /This device only/);
  await A.p.screenshot({ path: SHOTS + '/desktop-board-offline.png' });
  console.log('ok offline note');
  await startServer(); await A.p.waitForFunction(() => /live/.test(document.getElementById('boardMode').textContent), null, { timeout: 25000 });
  console.log('ok recovers when server returns (20 s polling)');
  await stopServer();
  const srv = await start(8151); const ctx = await b.newContext(); const p = await ctx.newPage(); await p.goto('http://localhost:8151/'); await p.waitForTimeout(1000);
  assert.strictEqual(await p.evaluate(() => window.__mmgDebug.state().mode), 'local'); await p.click('#btnBoard'); assert.strictEqual(await p.textContent('#boardNote'), ''); srv.close();
  console.log('ok 404 -> quiet local fallback');
  const real = errors.filter((e) => !/Failed to load resource/.test(e));
  console.log('browser resource errors while server was deliberately down:', errors.length - real.length);
  console.log(real.length ? 'console errors:\n' + real.join('\n') : 'no other console errors');
  await b.close();
})().catch(async (e) => { console.error('FAIL', e); try { proc.kill(); } catch (er) { /* */ } process.exit(1); });
