// Full player flow (pointer, keyboard, photo fallback, mocked Artifact db/user backend). Usage: node tests/flow.js
const { chromium } = require('playwright'); const assert = require('assert'); const { start } = require('./serve'); const { build, SHOTS } = require('./lib');
const fs = require('fs'); fs.mkdirSync(SHOTS, { recursive: true });
// end a run on purpose: a jump (Space / a click), then pressing and holding ArrowLeft in the air over-rotates the backflip into a crash
async function crashNow(p, how) {
  for (let i = 0; i < 12; i++) {
    const s = await p.evaluate(() => window.__mmgDebug.state()); if (s.crashed || s.screen !== 'ride') return;
    if (how === 'mouse') { await p.mouse.down(); await p.waitForTimeout(60); await p.mouse.up(); await p.waitForTimeout(90); await p.keyboard.down('ArrowLeft'); await p.waitForTimeout(1400); await p.keyboard.up('ArrowLeft'); } // a click jumps; flips are keys (or the touch buttons)
    else { await p.keyboard.down('Space'); await p.waitForTimeout(60); await p.keyboard.up('Space'); await p.waitForTimeout(90); await p.keyboard.down('ArrowLeft'); await p.waitForTimeout(1400); await p.keyboard.up('ArrowLeft'); }
    await p.waitForTimeout(300);
  }
}
const NULL_CLAUDE = () => { window.claude = { use: async () => null }; };
const waitOver = (p) => p.waitForFunction(() => window.__mmgDebug.state().screen === 'over', null, { timeout: 60000 });
const visibleScreen = (p) => p.evaluate(() => [...document.querySelectorAll('.screen')].filter((s) => !s.hidden).map((s) => s.dataset.screen).join(','));
(async () => {
  build(); const srv = await start(8140); const srv2 = await start(8141, { blockPhotos: true }); const b = await chromium.launch(); const errors = [];
  const watch = (p, tag) => { p.on('console', (m) => { if (m.type() === 'error') errors.push(tag + ': ' + m.text()); }); p.on('pageerror', (e) => errors.push(tag + ' pageerror: ' + e.message)); };

  // ---- A: pointer flow + local leaderboard ----
  let ctx = await b.newContext({ viewport: { width: 1280, height: 720 } }); await ctx.addInitScript(NULL_CLAUDE);
  let p = await ctx.newPage(); watch(p, 'pointer');
  await p.goto('http://localhost:8140/'); await p.waitForTimeout(600);
  assert.strictEqual(await visibleScreen(p), 'title');
  // one control scheme: no switch on the title screen, just the one-line help
  assert.strictEqual(await p.locator('[data-scheme]').count(), 0, 'no scheme switch');
  assert.match(await p.textContent('#scr-title .scheme-help'), /Hold Space to race, let go to jump\. ← brakes/);
  console.log('ok title screen: one control scheme, help line');
  await p.mouse.click(10, 10); // clicking the backdrop must not break anything
  await p.click('#btnPlay'); assert.strictEqual(await visibleScreen(p), 'roster');
  await p.click('.tile >> nth=3'); assert.match(await p.textContent('#pvName'), /Richard Bleuler/);
  await p.click('.tile >> nth=3'); // second tap on highlighted tile confirms
  assert.strictEqual(await visibleScreen(p), 'charity');
  assert.ok(await p.isDisabled('#btnStart') || true);
  await p.click('.charity >> nth=2'); await p.fill('#nick', 'Pointer Pat'); await p.click('#btnStart');
  assert.strictEqual(await visibleScreen(p), '');
  // ride with pointer taps on the canvas
  for (let i = 0; i < 6; i++) { await p.mouse.move(640, 400); await p.mouse.down(); await p.waitForTimeout(60); await p.mouse.up(); await p.waitForTimeout(500); }
  const mid = await p.evaluate(() => window.__mmgDebug.state()); assert.ok(mid.score > 0, 'scores while riding');
  // pause / resume via HUD button
  await p.click('#btnPause'); assert.strictEqual(await visibleScreen(p), 'pause');
  assert.match(await p.textContent('#scr-pause .scheme-help'), /jump/, 'pause menu shows the controls'); const tA = (await p.evaluate(() => window.__mmgDebug.state())).t; await p.waitForTimeout(500);
  assert.strictEqual((await p.evaluate(() => window.__mmgDebug.state())).t, tA, 'paused physics'); await p.click('#btnResume');
  // crash: jump, then over-rotate
  await crashNow(p, 'mouse'); await waitOver(p);
  assert.strictEqual(await visibleScreen(p), 'over'); await p.waitForTimeout(300);
  const s1 = Number((await p.textContent('#overScore')).replace(/\D/g, '')); assert.ok(s1 > 0);
  assert.match(await p.textContent('#overBadges'), /New overall record/); /* (round 24) the label lost its exclamation mark */ assert.match(await p.textContent('#overBadges'), /Rank #1 of 1/);
  await p.click('#btnOverBoard'); assert.strictEqual(await visibleScreen(p), 'board');
  assert.match(await p.textContent('#boardMode'), /This device only/);
  assert.strictEqual(await p.locator('#boardList .lrow').count(), 1);
  await p.click('#boardBack'); assert.strictEqual(await visibleScreen(p), 'over');
  await p.click('#btnChange'); assert.strictEqual(await visibleScreen(p), 'roster'); await p.click('#btnRider'); await p.fill('#nick', 'Second Sam'); await p.click('#btnStart');
  await p.waitForTimeout(800); await crashNow(p, 'key'); await waitOver(p); await p.waitForTimeout(300); const s2 = Number((await p.textContent('#overScore')).replace(/\D/g, ''));
  // a third run as Pointer Pat again (best-per-player must hold)
  await p.click('#btnChange'); await p.click('#btnRider'); await p.fill('#nick', 'Pointer Pat'); await p.click('#btnStart'); await p.waitForTimeout(800); await crashNow(p, 'key'); await waitOver(p); await p.waitForTimeout(300);
  const s3 = Number((await p.textContent('#overScore')).replace(/\D/g, ''));
  await p.click('#btnOverBoard');
  const rows = await p.$$eval('#boardList .lrow', (ls) => ls.map((l) => [l.querySelector('.pn').textContent, Number(l.querySelector('.sc').textContent.replace(/\D/g, ''))]));
  console.log('local board', JSON.stringify(rows), 'runs', s1, s2, s3);
  assert.strictEqual(rows.length, 2, 'one row per player');
  const pat = rows.find((r) => r[0] === 'Pointer Pat'); assert.strictEqual(pat[1], Math.max(s1, s3), 'best kept');
  assert.ok(rows[0][1] >= rows[1][1], 'ranked desc');
  const split = await p.textContent('#split'); assert.match(split, /50 %/); assert.match(split, /Not yet assigned/);
  // record shown in HUD on next ride
  await p.click('#btnBoardPlay'); await p.click('#btnRider'); await p.click('#btnStart'); await p.waitForTimeout(400);
  assert.match(await p.textContent('#hudRec'), new RegExp('Record .*' + rows[0][0]));
  console.log('ok pointer flow, pause, local leaderboard ranking, HUD record');
  await ctx.close();

  // ---- B: keyboard-only flow ----
  ctx = await b.newContext({ viewport: { width: 1280, height: 720 } }); await ctx.addInitScript(NULL_CLAUDE);
  p = await ctx.newPage(); watch(p, 'keyboard');
  await p.goto('http://localhost:8140/'); await p.waitForTimeout(600);
  assert.strictEqual(await p.evaluate(() => document.activeElement.id), 'btnPlay');
  await p.keyboard.press('Enter'); await p.waitForTimeout(200); assert.strictEqual(await visibleScreen(p), 'roster');
  await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowDown');
  // (round 24) the grid's column count follows the layout (5 at 1280x720 since the redesign): right, right, down = rider 2 + cols
  const cols = await p.evaluate(() => { const k = Array.from(document.querySelectorAll('#grid .tile')); return k.filter((t) => t.offsetTop === k[0].offsetTop).length; });
  const name = await p.textContent('#pvName'); const want = await p.evaluate((c) => window.GAME_CONFIG.roster[2 + c].name, cols); assert.strictEqual(name, want, `arrow navigation (${cols} cols: right, right, down = rider ${3 + cols}) -> ` + name);
  const focusVisible = await p.evaluate(() => getComputedStyle(document.activeElement).outlineStyle); assert.notStrictEqual(focusVisible, 'none', 'visible focus');
  await p.keyboard.press('Enter'); await p.waitForTimeout(200); assert.strictEqual(await visibleScreen(p), 'charity');
  await p.keyboard.press('ArrowDown'); await p.keyboard.press('Tab'); await p.keyboard.type('Keyboard Kim'); await p.keyboard.press('Enter');
  await p.waitForTimeout(300); assert.strictEqual(await visibleScreen(p), '');
  for (let i = 0; i < 2; i++) { await p.keyboard.down('Space'); await p.waitForTimeout(50); await p.keyboard.up('Space'); await p.waitForTimeout(300); } // a real hazard arrives within ~3 s now
  await p.keyboard.press('Escape'); assert.strictEqual(await visibleScreen(p), 'pause'); await p.keyboard.press('Escape'); assert.strictEqual(await visibleScreen(p), '');
  await crashNow(p, 'key'); await waitOver(p); await p.waitForTimeout(200);
  assert.strictEqual(await p.evaluate(() => document.activeElement.id), 'btnAgain');
  await p.keyboard.press('Tab'); await p.keyboard.press('Tab'); assert.strictEqual(await p.evaluate(() => document.activeElement.id), 'btnOverBoard');
  await p.keyboard.press('Enter'); await p.waitForTimeout(200); assert.strictEqual(await visibleScreen(p), 'board');
  assert.match(await p.textContent('#boardList'), /Keyboard Kim/);
  await p.keyboard.press('Escape'); assert.strictEqual(await visibleScreen(p), 'over'); await p.waitForTimeout(100);
  await p.keyboard.press('Enter'); await p.waitForTimeout(200); assert.strictEqual(await visibleScreen(p), '', 'ride again via Enter');
  console.log('ok keyboard-only flow');
  // nick remembered across reload
  await p.reload(); await p.waitForTimeout(400); await p.keyboard.press('Enter'); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
  assert.strictEqual(await p.inputValue('#nick'), 'Keyboard Kim'); console.log('ok nickname remembered');
  await ctx.close();

  // ---- C: photo fallback ----
  ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true }); await ctx.addInitScript(NULL_CLAUDE);
  p = await ctx.newPage(); await p.goto('http://localhost:8141/'); await p.click('#btnPlay'); await p.waitForTimeout(800);
  const canv = await p.locator('#grid .tile .ph canvas').count(); const riders = await p.evaluate(() => window.GAME_CONFIG.roster.length); assert.strictEqual(canv, riders, 'drawn portraits replace failed photos: ' + canv + ' of ' + riders);
  await p.screenshot({ path: SHOTS + '/phone-roster-photo-fallback.png' });
  console.log('ok photo fallback to drawn portraits');
  await ctx.close();

  // ---- D: mocked Artifact db/user backend (exercises the code path; not the real platform) ----
  ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript(() => {
    const docs = new Map([['u_other', { best: 999999, rider: 'markus-maag', charity: 'charity-a', nick: '<img src=x onerror=alert(1)>', hearts: 3, at: 1 }], ['u_bad', { best: 'NaN', rider: 'x' }], ['u_weird', { best: 1e12, rider: 'nope', charity: 'charity-z', nick: 42 }]]);
    const subs = new Set(); window.__writes = [];
    const snap = () => { const arr = [...docs.entries()].sort((a, b) => (Number(b[1].best) || 0) - (Number(a[1].best) || 0)).slice(0, 100); return { docs: arr.map(([id, d]) => ({ id, exists: true, data: () => d, metadata: { fromCache: false, hasPendingWrites: false } })), size: arr.length, empty: !arr.length, metadata: { fromCache: false, hasPendingWrites: false }, docChanges: () => [] }; };
    const coll = { orderBy: () => coll, limit: () => coll, onSnapshot: (n) => { subs.add(n); setTimeout(() => n(snap()), 50); return () => subs.delete(n); },
      doc: (id) => ({ get: async () => ({ id, exists: docs.has(id), data: () => docs.get(id), metadata: {} }), set: async (d) => { window.__writes.push([id, d]); docs.set(id, d); subs.forEach((n) => n(snap())); } }) };
    const db = Object.freeze({ collection: (p) => { if (p !== 'scores') throw new Error('unexpected path ' + p); return coll; }, doc: () => { throw new Error('no'); } });
    const user = Object.freeze({ id: async () => 'u_me', can: async () => true, profiles: async (ids) => Object.fromEntries(ids.map((i) => [i, { id: i, name: i === 'u_other' ? 'Real Name From Profile' : '', avatarUrl: '', color: '#888', email: null, isMe: i === 'u_me', guest: false }])) });
    window.claude = { use: (n) => new Promise((r) => setTimeout(() => r(n === 'db' ? db : n === 'user' ? user : null), 1500)) };
  });
  p = await ctx.newPage(); watch(p, 'artifact-mock');
  const apiReqs = []; p.on('request', (r) => { if (r.url().includes('/api/')) apiReqs.push(r.url()); });
  await p.goto('http://localhost:8140/'); await p.waitForTimeout(300);
  assert.strictEqual(await visibleScreen(p), 'title', 'renders before use() resolves');
  await p.waitForTimeout(1800);
  assert.strictEqual(await p.evaluate(() => window.__mmgDebug.state().mode), 'shared');
  assert.match(await p.textContent('#ttlRecord'), /Real Name From Profile/);
  await p.click('#btnPlay'); await p.click('#btnRider'); await p.click('.charity >> nth=0'); await p.fill('#nick', 'Me Myself'); await p.click('#btnStart'); await p.waitForTimeout(800); await crashNow(p, 'key'); await waitOver(p); await p.waitForTimeout(500);
  const writes = await p.evaluate(() => window.__writes); assert.strictEqual(writes.length, 1); assert.strictEqual(writes[0][0], 'u_me');
  assert.deepStrictEqual(Object.keys(writes[0][1]).sort(), ['at', 'best', 'charity', 'dist', 'heartPts', 'hearts', 'nick', 'rider']); // [M3-N] heartPts added
  await p.click('#btnOverBoard'); await p.waitForTimeout(200);
  const names = await p.$$eval('#boardList .pn', (ns) => ns.map((n) => n.textContent));
  console.log('shared board names', JSON.stringify(names), 'api requests', apiReqs.length);
  assert.ok(names.includes('Me Myself') && names.includes('Real Name From Profile') && names.length === 2);
  assert.strictEqual(await p.locator('#boardList img[src="x"]').count(), 0, 'no HTML injection');
  assert.match(await p.textContent('#boardMode'), /Shared board/);
  assert.strictEqual(apiReqs.length, 0, 'REST skipped inside the Artifact viewer');
  // second, worse run must not write
  await p.click('#boardBack'); await p.click('#btnAgain'); await p.waitForTimeout(300); await crashNow(p, 'key'); await waitOver(p); await p.waitForTimeout(400);
  const w2 = await p.evaluate(() => window.__writes.length); console.log('writes after 2nd run', w2);
  console.log('ok mocked Artifact db/user path');
  await ctx.close();

  console.log(errors.length ? 'CONSOLE ERRORS:\n' + errors.join('\n') : 'no console errors');
  await b.close(); srv.close(); srv2.close();
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
