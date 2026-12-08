// [M3b-K] The admin inspect mode (src/85-inspect.js), a flow test. Usage: node tests/inspect.js   (NOBUILD=1 as everywhere; port 8790)
//  - the three ways in: the address #inspect, Shift+I on the title, the title's name held for 2 s; config inspectMode false: none of them
//  - nothing of it in the normal menus; it never starts or ends a run, never asks the leaderboard (no /api request, nothing stored)
//  - scrolls 5 km forward (keyboard) and back (wheel), the level is generated ahead and kept (the same pieces on the way back),
//    zoom (+ / - / fit / play size), switches the scene and the seed, toggles each overlay, time, rider, next / previous with a filter
//  - no console errors; and a normal ride afterwards is the same as in a fresh page (same seed, same frozen moment: same state)
const { chromium } = require('playwright'); const assert = require('assert'); const { start, openGame, startRide, st, build } = require('./lib');
const PORT = 8790;
const I = (p) => p.evaluate(() => window.__mmgDebug.inspect());
const screenNow = (p) => p.evaluate(() => [...document.querySelectorAll('.screen')].filter((s) => !s.hidden).map((s) => s.dataset.screen).join(','));
const frames = (p, n) => p.evaluate((n) => new Promise((res) => { let k = 0; const f = () => (++k >= n ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n || 3);
// a ride's state at a fixed game time (debug.freezeAt, lockstep: the same frames whatever the machine)
async function rideAt(p) { await startRide(p, 'Tester', 3); await p.waitForFunction(() => { const s = window.__mmgDebug.state(); return s.screen === 'ride' && s.t >= 6 - 1e-6; }, null, { timeout: 60000 }); await p.waitForTimeout(300);
  const s = await st(p); return { t: +s.t.toFixed(3), x: Math.round(s.x), y: Math.round(s.y), score: s.score, hearts: s.hearts, biome: s.biome, seed: s.seed, crashed: !!s.crashed }; }
(async () => {
  build(); const srv = await start(PORT); const b = await chromium.launch(); const bad = [];
  const RIDE = { autopilot: 'safe', seed: 7, startBiome: 'zurich', freezeAt: 6, lockstep: 4 };
  // reference: a ride in a fresh page
  let g = await openGame(b, PORT, { debug: RIDE }); const ref = await rideAt(g.page); await g.ctx.close();
  console.log('reference ride at t 6:', JSON.stringify(ref));

  // ---- in by Shift+I, around, out, then a ride ----
  g = await openGame(b, PORT, { debug: RIDE }); const p = g.page; const api = [];
  p.on('request', (r) => { if (/\/api\//.test(r.url())) api.push(r.url()); });
  assert.strictEqual(await screenNow(p), 'title'); assert.ok(!(await p.locator('text=Inspect').isVisible()), 'nothing of it on the title');
  const ls0 = await p.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)])));
  await p.keyboard.press('Shift+I'); await frames(p, 4);
  let s = await I(p); assert.ok(s.on, 'Shift+I opens it'); assert.strictEqual(await screenNow(p), 'inspect'); assert.ok(s.hz2All === false && s.bdAbs === true);
  assert.ok(await p.isVisible('#inspPanel'), 'the panel'); const api0 = api.length;
  console.log(`ok in by Shift+I: seed ${s.seed}, ${s.scene}, zoom ${s.s}x (play size), ${s.pieces} pieces generated`);
  // zoom
  await p.keyboard.press('+'); await frames(p); let z = (await I(p)).s; assert.ok(z > 1.2, 'zoom in: ' + z);
  await p.keyboard.press('-'); await p.keyboard.press('-'); await frames(p); z = (await I(p)).s; assert.ok(z < 0.9, 'zoom out: ' + z);
  await p.click('#inspFit'); await p.waitForTimeout(700); const zf = (await I(p)).s; assert.ok(zf < 0.4, 'fit: ' + zf);
  await p.click('#inspPlaySize'); await p.waitForTimeout(700); z = (await I(p)).s; assert.ok(Math.abs(z - 1) < 0.01, 'play size: ' + z);
  await p.mouse.move(640, 360); await p.keyboard.down('Control'); await p.mouse.wheel(0, -200); await p.keyboard.up('Control'); await frames(p); z = (await I(p)).s; assert.ok(z > 1.2, 'Ctrl+wheel zooms in: ' + z);
  await p.click('#inspPlaySize'); await p.waitForTimeout(700);
  console.log(`ok zoom: +, -, Ctrl+wheel, fit ${zf}x, play size`);
  // 5 km forward with the keyboard (Shift+arrow: three views), noting the pieces on the way
  const seen = async () => p.evaluate(() => { const s2 = window.__mmgDebug.inspect(); return s2; });
  let k = 0; while ((await I(p)).m < 5000 && k++ < 200) { await p.keyboard.press('Shift+ArrowRight'); await frames(p, 2); }
  s = await seen(); assert.ok(s.m >= 5000 && s.genTo > s.x, `5 km forward: at ${s.m} m, generated to ${Math.round(s.genTo / 20)} m`);
  const piecesFwd = s.pieces; console.log(`ok 5 km forward in ${k} key presses: at ${s.m} m (${s.sceneHere}), ${s.pieces} pieces generated`);
  // and back with the wheel; the pieces are kept (none regenerated, none lost)
  await p.mouse.move(400, 400); // (over the scene, not the panel)
  k = 0; while ((await I(p)).m > 50 && k++ < 400) { await p.mouse.wheel(0, -6000); await frames(p, 1); }
  s = await I(p); assert.ok(s.m <= 50, 'back to the start: ' + s.m); assert.ok(s.pieces >= piecesFwd, `the level is kept: ${s.pieces} >= ${piecesFwd} pieces`);
  await p.keyboard.press('ArrowRight'); await frames(p, 10); await p.keyboard.press('Home'); await frames(p, 3); assert.ok((await I(p)).x <= 0, 'Home');
  console.log(`ok back with the wheel to ${s.m} m: ${s.pieces} pieces kept`);
  // drag
  const x0 = (await I(p)).x; await p.mouse.move(800, 400); await p.mouse.down(); await p.mouse.move(400, 400, { steps: 5 }); await p.mouse.up(); await frames(p); const x1 = (await I(p)).x; assert.ok(x1 - x0 > 300, `a drag to the left moves on: ${x0} -> ${x1}`);
  // go to a distance
  await p.fill('#inspGo', '2500'); await p.click('#inspGoBtn'); await p.waitForTimeout(800); s = await I(p); assert.ok(Math.abs(s.m - 2500) < 40, 'go to 2500 m: ' + s.m);
  // overlays, one by one and all together; time; rider; everything unlocked
  for (const ov of ['names', 'danger', 'line', 'ruler']) { await p.check(`[data-ov="${ov}"]`); await frames(p, 6); s = await I(p); assert.ok(s.ov[ov], ov + ' on'); await p.uncheck(`[data-ov="${ov}"]`); await frames(p, 2); }
  for (const ov of ['names', 'danger', 'line', 'ruler']) await p.check(`[data-ov="${ov}"]`); await frames(p, 6);
  await p.click('#inspPlay'); await p.waitForTimeout(600); s = await I(p); assert.ok(s.play && s.t > 0.3, 'time runs: ' + s.t); await p.click('#inspPlay'); const t1 = (await I(p)).t; await p.waitForTimeout(400); assert.strictEqual((await I(p)).t, t1, 'paused');
  await p.click('#inspStep'); assert.ok(Math.abs((await I(p)).t - t1 - 0.1) < 1e-6, 'step 0.1 s');
  await p.check('#inspRider'); await frames(p, 4); assert.ok((await I(p)).rider, 'rider');
  await p.check('#inspAll'); await frames(p, 4); s = await I(p); assert.ok(s.all && s.hz2All, 'everything unlocked (hz2All while on)'); assert.ok(Math.abs(s.m - 2500) < 60, 'the view stays where it was: ' + s.m);
  console.log('ok overlays (names, danger zones, intended line, ruler), time play / pause / step, rider, everything unlocked');
  // next / previous with a filter (every grind piece)
  await p.selectOption('#inspFilter', 'fam:grind'); await p.keyboard.press('Home'); await frames(p, 2);
  await p.click('#inspNext'); await p.waitForTimeout(900); s = await I(p); assert.match(s.found, /grind\) at/, 'next grind piece: ' + s.found); const xg = s.x;
  await p.click('#inspNext'); await p.waitForTimeout(900); s = await I(p); assert.ok(s.x > xg, 'and the one after'); await p.click('#inspPrev'); await p.waitForTimeout(900); assert.ok(Math.abs((await I(p)).x - xg) < 30, 'previous goes back to it');
  console.log('ok next / previous over the grind pieces: ' + s.found);
  // scene, seed, new level
  await p.selectOption('#inspScene', 'gorge'); await frames(p, 4); s = await I(p); assert.strictEqual(s.scene, 'gorge'); assert.strictEqual(s.sceneHere, 'gorge', 'the level starts in the chosen scene');
  await p.fill('#inspSeed', '4242'); await p.press('#inspSeed', 'Enter'); await frames(p, 4); s = await I(p); assert.strictEqual(s.seed, 4242, 'seed');
  const pz = s.pieces; await p.click('#inspNew'); await frames(p, 4); s = await I(p); assert.ok(s.seed !== 4242, 'new level');
  console.log(`ok scene gorge, seed 4242 (${pz} pieces), new level seed ${s.seed}`);
  // the panel folds
  await p.click('#inspFold'); assert.ok(!(await p.isVisible('#inspBody')), 'collapsed'); await p.click('#inspFold'); assert.ok(await p.isVisible('#inspBody'), 'open again');
  // out (Escape), nothing left behind, never the leaderboard
  await p.keyboard.press('Escape'); await frames(p, 3); s = await I(p); assert.ok(!s.on && s.hz2All === false && !s.allPat && s.bdAbs === false, 'left cleanly: ' + JSON.stringify(s)); assert.strictEqual(await screenNow(p), 'title');
  const ls1 = await p.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)])));
  assert.strictEqual(api.length - api0, 0, 'no leaderboard request while in the mode: ' + api.slice(api0).join(' ')); assert.strictEqual(ls1, ls0, 'nothing stored');
  console.log('ok out by Escape: title, no leaderboard request, nothing stored, debug flags and backdrop back');
  // a normal ride afterwards: the same as in a fresh page
  const after = await rideAt(p); console.log('ride after the mode at t 6:', JSON.stringify(after)); assert.deepStrictEqual(after, ref, 'a ride after the mode is the same ride');
  if (g.errors.length) bad.push('console: ' + g.errors.slice(0, 3).join(' | '));
  await g.ctx.close();
  console.log('ok a normal ride afterwards is unaffected (same seed, same frozen moment: same place, score and hearts)');

  // ---- in by the address, and by holding the title's name; at phone size ----
  g = await openGame(b, PORT, { debug: {}, viewport: { width: 390, height: 844 }, touch: true });
  await g.page.goto(`http://localhost:${PORT}/#inspect`); await g.page.waitForTimeout(600); assert.ok((await I(g.page)).on, '#inspect opens it (the address changed)');
  await g.page.reload(); await g.page.waitForTimeout(800); assert.ok((await I(g.page)).on, '#inspect opens it (a page loaded with it)'); await frames(g.page, 4);
  const box = await g.page.locator('#inspPanel').boundingBox(); assert.ok(box && box.x >= 15 && box.x + box.width <= 375 && box.y + box.height <= 844 - 15, 'the panel fits the phone: ' + JSON.stringify(box));
  await g.page.click('#inspClose'); assert.strictEqual(await screenNow(g.page), 'title'); assert.ok(!(await g.page.evaluate(() => location.hash)), 'the hash is gone');
  const t = await g.page.locator('#ttl').boundingBox(); await g.page.mouse.move(t.x + t.width / 2, t.y + t.height / 2); await g.page.mouse.down(); await g.page.waitForTimeout(2300); await g.page.mouse.up(); await frames(g.page, 3);
  assert.ok((await I(g.page)).on, 'holding the name 2 s opens it'); await g.page.keyboard.press('Escape');
  await g.page.mouse.move(t.x + t.width / 2, t.y + t.height / 2); await g.page.mouse.down(); await g.page.waitForTimeout(800); await g.page.mouse.up(); await g.page.waitForTimeout(1600); assert.ok(!(await I(g.page)).on, 'a short press does not');
  if (g.errors.length) bad.push('phone console: ' + g.errors.slice(0, 3).join(' | ')); await g.ctx.close();
  console.log('ok in by #inspect and by holding the name (390x844, touch); the panel fits; out by its close button');
  // ---- switched off ----
  g = await openGame(b, PORT, { debug: {}, configPatch: 'window.GAME_CONFIG.inspectMode = false;' });
  await g.page.goto(`http://localhost:${PORT}/#inspect`); await g.page.waitForTimeout(500); await g.page.keyboard.press('Shift+I'); await frames(g.page, 3);
  assert.ok(!(await I(g.page)).on, 'inspectMode false: closed'); assert.strictEqual(await screenNow(g.page), 'title'); await g.ctx.close();
  console.log('ok config inspectMode false: neither the address nor Shift+I opens it');
  await b.close(); srv.close();
  assert.deepStrictEqual(bad, []);
  console.log('INSPECT OK');
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
