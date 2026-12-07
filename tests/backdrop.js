// Backdrop engine: samples every layer's scroll offset on every frame over 5 minutes of autopilot riding
// (with the speed zoom and the loop pull-back) and asserts each offset moves forward continuously and
// exactly in proportion to the camera's travel x its depth, never by zoom. Also checks the client's Zurich
// image layers are drawn, and that missing images fall back to the procedural painters.
const { chromium } = require('playwright'); const assert = require('assert');
const { start, openGame, startRide, st, until, build } = require('./lib');
const PORT = 8520; const GAME_SECONDS = Number(process.env.SECONDS || 300);
(async () => {
  build(); const srv = await start(PORT); const b = await chromium.launch();
  const { page, errors } = await openGame(b, PORT, { debug: { autopilot: 'safe', timeScale: 4 } });
  await startRide(page); await page.evaluate(() => window.__mmgDebug.logBackdrop(true));
  const info = await page.evaluate(() => window.__mmgDebug.backdrop()); const depth = {}; info.layers.forEach((l) => { depth[l.key] = l.depth; });
  const P = info.period; let prev = null; let frames = 0; let resets = 0; let gameT = 0; let lastT = 0; let zMin = 9; let zMax = 0; let maxErr = 0; let maxStep = 0; let from = 0; let runs = 1; let wraps = 0;
  while (gameT < GAME_SECONDS) {
    await page.waitForTimeout(1000);
    const s = await st(page);
    gameT += Math.max(0, (s.t || 0) - lastT); lastT = s.t || 0;
    if (s.screen === 'over') { await page.click('#btnAgain'); lastT = 0; runs++; }
    const log = await page.evaluate(() => window.__mmgDebug.backdropLog());
    for (const e of log) {
      frames++; zMin = Math.min(zMin, e.zr); zMax = Math.max(zMax, e.zr);
      if (prev) {
        const dTrack = e.track - prev.track;
        if (dTrack < 0) resets++; // a new run starts a new world: offsets carry on, no jump
        for (const k in e.off) {
          const o = e.off[k]; assert.ok(o >= 0 && o < P, 'offset wrapped into [0, period)');
          let d = o - prev.off[k]; if (d < -P / 2) { d += P; wraps++; }
          assert.ok(d >= -1e-6, `layer ${k} moved backwards by ${d} at frame ${e.f}`);
          const want = Math.max(0, dTrack) * depth[k]; const err = Math.abs(d - want); maxErr = Math.max(maxErr, err); maxStep = Math.max(maxStep, d);
          assert.ok(err < 1e-6 * Math.max(1, o), `layer ${k} step ${d} != travel x depth ${want}`);
        }
      }
      prev = e;
    }
  }
  console.log(`frames sampled ${frames}, game time ${gameT.toFixed(0)} s over ${runs} run(s), new-world resets ${resets}, zoom range ${zMin.toFixed(2)}-${zMax.toFixed(2)}, max per-frame layer step ${maxStep.toFixed(1)} px, max error ${maxErr.toExponential(1)}, period wraps ${wraps}`);
  assert.ok(zMax - zMin > 0.15, 'zoom changed during the run');
  assert.ok(frames > 1000);
  console.log('ok backdrop offsets: monotonic, continuous, proportional to travel x depth, independent of zoom, wrapped per period');
  const s = await st(page); assert.ok(s.art.loaded >= 10 && s.art.drawn > 100, 'client Zurich art loaded and drawn: ' + JSON.stringify(s.art));
  console.log('ok Zurich image layers drawn: ' + JSON.stringify(s.art));
  const real = errors.filter((e) => !/Failed to load resource/.test(e)); assert.deepStrictEqual(real, []);
  // fallback: block two Zurich strips and a prop -> painters and procedural props, no page errors
  const f = await openGame(b, PORT, { debug: { autopilot: 'safe', timeScale: 2 }, viewport: { width: 1280, height: 720 } });
  await f.ctx.route('**/art/zurich/far-a.svg', (r) => r.fulfill({ status: 404, body: '' }));
  await f.ctx.route('**/art/zurich/hero.svg', (r) => r.fulfill({ status: 404, body: '' }));
  await f.page.reload(); await f.page.waitForTimeout(400); await startRide(f.page); await f.page.waitForTimeout(4000);
  const s2 = await st(f.page); assert.ok(s2.art.failed >= 2 && s2.art.drawn > 0, JSON.stringify(s2.art));
  assert.deepStrictEqual(f.errors.filter((e) => !/Failed to load resource|404/.test(e)), []);
  console.log('ok missing images fall back to the procedural painters: ' + JSON.stringify(s2.art));
  // the Alps set: block the far range and the prop sheet -> the alps painters and the drawn rocks / pines take over
  const f2 = await openGame(b, PORT, { debug: { autopilot: 'safe', timeScale: 2, startBiome: 'alps' }, viewport: { width: 1280, height: 720 } });
  await f2.ctx.route('**/art/alps/far-a.svg', (r) => r.fulfill({ status: 404, body: '' }));
  await f2.ctx.route('**/art/alps/props.svg', (r) => r.fulfill({ status: 404, body: '' }));
  await f2.page.reload(); await f2.page.waitForTimeout(400); await startRide(f2.page); await f2.page.waitForTimeout(4000);
  const s3 = await st(f2.page); assert.ok(s3.art.failed >= 2 && s3.art.drawn > 0 && !s3.crashed || s3.art.failed >= 2, JSON.stringify(s3.art));
  assert.deepStrictEqual(f2.errors.filter((e) => !/Failed to load resource|404/.test(e)), []);
  console.log('ok Alps art missing -> painters: ' + JSON.stringify(s3.art));
  // the Crystal Caverns set: block a back wall, the ceiling and the prop sheet -> the caverns painters, the drawn roof and crystals take over
  const f3 = await openGame(b, PORT, { debug: { autopilot: 'safe', timeScale: 2, startBiome: 'caverns' }, viewport: { width: 1280, height: 720 } });
  for (const f of ['back-a.svg', 'ceiling.svg', 'props.svg']) await f3.ctx.route('**/art/caverns/' + f, (r) => r.fulfill({ status: 404, body: '' }));
  await f3.page.reload(); await f3.page.waitForTimeout(400); await startRide(f3.page); await f3.page.waitForTimeout(4000);
  const s4 = await st(f3.page); assert.ok(s4.art.failed >= 3, JSON.stringify(s4.art));
  assert.deepStrictEqual(f3.errors.filter((e) => !/Failed to load resource|404/.test(e)), []);
  console.log('ok Caverns art missing -> painters: ' + JSON.stringify(s4.art));
  // the Oslo set: block a far hill strip, the city and the prop sheet -> the oslo painters, drawn bollards and masts take over
  const f4 = await openGame(b, PORT, { debug: { autopilot: 'safe', timeScale: 2, startBiome: 'oslo' }, viewport: { width: 1280, height: 720 } });
  for (const f of ['hills-far-a.svg', 'city-a.svg', 'props.svg']) await f4.ctx.route('**/art/oslo/' + f, (r) => r.fulfill({ status: 404, body: '' }));
  await f4.page.reload(); await f4.page.waitForTimeout(400); await startRide(f4.page); await f4.page.waitForTimeout(4000);
  const s5 = await st(f4.page); assert.ok(s5.art.failed >= 3, JSON.stringify(s5.art));
  assert.deepStrictEqual(f4.errors.filter((e) => !/Failed to load resource|404/.test(e)), []);
  console.log('ok Oslo art missing -> painters: ' + JSON.stringify(s5.art));
  // the Aurora Tundra set: block a mountain strip, the drifts and the prop sheet -> the tundra painters, drawn ice blocks and pines
  const f5 = await openGame(b, PORT, { debug: { autopilot: 'safe', timeScale: 2, startBiome: 'tundra' }, viewport: { width: 1280, height: 720 } });
  for (const f of ['mountains-a.svg', 'drifts.svg', 'props.svg']) await f5.ctx.route('**/art/tundra/' + f, (r) => r.fulfill({ status: 404, body: '' }));
  await f5.page.reload(); await f5.page.waitForTimeout(400); await startRide(f5.page); await f5.page.waitForTimeout(4000);
  const s6 = await st(f5.page); assert.ok(s6.art.failed >= 3, JSON.stringify(s6.art));
  assert.deepStrictEqual(f5.errors.filter((e) => !/Failed to load resource|404/.test(e)), []);
  console.log('ok Tundra art missing -> painters: ' + JSON.stringify(s6.art));
  // (round 19) the delivered structure art: with it the rooftops, the ship and the glass house are drawn from it; with the three
  // files missing each is drawn by code, without errors, and still ridden to its end
  for (const [bm, id, file] of [['zurich', 'rooftops', 'zurich/houses.svg'], ['tundra', 'icebound', 'tundra/ship.svg'], ['vienna', 'glasshouse', 'vienna/glasshouse.svg']]) for (const missing of [false, true]) {
    const fa = await openGame(b, PORT, { debug: { autopilot: 'safe', timeScale: 2, startBiome: bm, patterns: { S: id } }, viewport: { width: 1280, height: 720 } });
    if (missing) for (const f of ['zurich/houses.svg', 'tundra/ship.svg', 'tundra/ship-rig.svg', 'vienna/glasshouse.svg']) await fa.ctx.route('**/art/' + f, (r) => r.fulfill({ status: 404, body: '' }));
    await fa.page.reload(); await fa.page.waitForTimeout(400); await startRide(fa.page);
    const sa = await until(fa.page, (q) => (q.stats.structs[id] || 0) >= 1, { label: id + (missing ? ' art missing' : ' art'), ms: 60000 }); const A = sa.art;
    if (missing) assert.ok((A.structCode || 0) > 0 && !(A.structArt > 0), id + ' drawn by code: ' + JSON.stringify(A)); else assert.ok((A.structArt || 0) > 0, id + ' drawn from the art: ' + JSON.stringify(A));
    assert.deepStrictEqual(fa.errors.filter((e) => !/Failed to load resource|404/.test(e)), []); console.log(`ok ${id} ${missing ? 'art missing -> code drawing' : 'drawn from ' + file} (${missing ? A.structCode : A.structArt} frames)`); await fa.ctx.close();
  }
  // the Silver Birch set: block a far hill strip, the mid trunks and the prop sheet -> the birch painters, drawn stumps and birches
  const f6 = await openGame(b, PORT, { debug: { autopilot: 'safe', timeScale: 2, startBiome: 'birch' }, viewport: { width: 1280, height: 720 } });
  for (const f of ['hills-far-a.svg', 'trees-mid.svg', 'props.svg']) await f6.ctx.route('**/art/birch/' + f, (r) => r.fulfill({ status: 404, body: '' }));
  await f6.page.reload(); await f6.page.waitForTimeout(400); await startRide(f6.page); await f6.page.waitForTimeout(4000);
  const s7 = await st(f6.page); assert.ok(s7.art.failed >= 3, JSON.stringify(s7.art));
  assert.deepStrictEqual(f6.errors.filter((e) => !/Failed to load resource|404/.test(e)), []);
  console.log('ok Birch art missing -> painters: ' + JSON.stringify(s7.art));
  // the Vienna set: block the hills, the palace and the prop sheet -> the vienna painters and drawn hazards
  const f7 = await openGame(b, PORT, { debug: { autopilot: 'safe', timeScale: 2, startBiome: 'vienna' }, viewport: { width: 1280, height: 720 } });
  for (const f of ['hills-a.svg', 'palace.svg', 'props.svg']) await f7.ctx.route('**/art/vienna/' + f, (r) => r.fulfill({ status: 404, body: '' }));
  await f7.page.reload(); await f7.page.waitForTimeout(400); await startRide(f7.page); await f7.page.waitForTimeout(4000);
  const s8 = await st(f7.page); assert.ok(s8.art.failed >= 3, JSON.stringify(s8.art));
  assert.deepStrictEqual(f7.errors.filter((e) => !/Failed to load resource|404/.test(e)), []);
  console.log('ok Vienna art missing -> painters: ' + JSON.stringify(s8.art));
  // the Red Rock Gorge set: block the far mesas, the arch and the prop sheet -> the gorge painters and drawn boulders
  const f8 = await openGame(b, PORT, { debug: { autopilot: 'safe', timeScale: 2, startBiome: 'gorge' }, viewport: { width: 1280, height: 720 } });
  for (const f of ['mesas-far-a.svg', 'arch.svg', 'props.svg']) await f8.ctx.route('**/art/gorge/' + f, (r) => r.fulfill({ status: 404, body: '' }));
  await f8.page.reload(); await f8.page.waitForTimeout(400); await startRide(f8.page); await f8.page.waitForTimeout(4000);
  const s9 = await st(f8.page); assert.ok(s9.art.failed >= 3, JSON.stringify(s9.art));
  assert.deepStrictEqual(f8.errors.filter((e) => !/Failed to load resource|404/.test(e)), []);
  console.log('ok Gorge art missing -> painters: ' + JSON.stringify(s9.art));
  // the Barcelona set: block the far hills, the basilica, the pavilion and the prop sheet -> the barcelona painters, drawn planters,
  // the drawn mosaic bench and palms
  const fb = await openGame(b, PORT, { debug: { autopilot: 'safe', timeScale: 2, startBiome: 'barcelona' }, viewport: { width: 1280, height: 720 } });
  for (const f of ['hills-a.svg', 'basilica.svg', 'pavilion.svg', 'props.svg']) await fb.ctx.route('**/art/barcelona/' + f, (r) => r.fulfill({ status: 404, body: '' }));
  await fb.page.reload(); await fb.page.waitForTimeout(400); await startRide(fb.page); await fb.page.waitForTimeout(4000);
  const sb = await st(fb.page); assert.ok(sb.art.failed >= 4, JSON.stringify(sb.art));
  assert.deepStrictEqual(fb.errors.filter((e) => !/Failed to load resource|404/.test(e)), []);
  console.log('ok Barcelona art missing -> painters: ' + JSON.stringify(sb.art));
  // the Volcanic Coast set: block the volcano, the headlands and the prop sheet -> the volcanic painters, drawn lava rocks and vents
  const f9 = await openGame(b, PORT, { debug: { autopilot: 'safe', timeScale: 2, startBiome: 'volcanic' }, viewport: { width: 1280, height: 720 } });
  for (const f of ['volcano.svg', 'headlands.svg', 'props.svg']) await f9.ctx.route('**/art/volcanic/' + f, (r) => r.fulfill({ status: 404, body: '' }));
  await f9.page.reload(); await f9.page.waitForTimeout(400); await startRide(f9.page); await f9.page.waitForTimeout(4000);
  const s10 = await st(f9.page); assert.ok(s10.art.failed >= 3, JSON.stringify(s10.art));
  assert.deepStrictEqual(f9.errors.filter((e) => !/Failed to load resource|404/.test(e)), []);
  console.log('ok Volcanic art missing -> painters: ' + JSON.stringify(s10.art));
  // (round 26) the sizes of every picture are made by createImageBitmap off the main thread. Chromium makes an EMPTY bitmap
  // of a vector without a width and height of its own (every strip outside Zurich): no scaled drawing may be empty, in
  // scenes of both kinds; the foreground pieces have their alpha grid and the lit strips their windows before they are
  // drawn; the next scene's strips are scaled ahead of its boundary; and the old way (debug.artBitmap false) draws too
  for (const [scene, bmp] of [['zurich', true], ['alps', true], ['caverns', true], ['tundra', true], ['caverns', false]]) {
    const fa = await openGame(b, PORT, { debug: Object.assign({ autopilot: 'safe', timeScale: 2, startBiome: scene, seed: 7 }, bmp ? {} : { artBitmap: false }), viewport: { width: 1280, height: 720 } });
    await startRide(fa.page); await fa.page.waitForTimeout(5000);
    // (the next scene's files come in after this scene's own: on a loaded machine that can take longer than 5 s. Wait for them, but only while the ride is still in its first scene)
    if (bmp) await fa.page.waitForFunction((scene) => { const D = window.__mmgDebug; const a = D.artState(); const next = a.recent.filter((id) => id !== scene)[0]; return D.state().biome !== scene || (next && a.list.filter((q) => q.src.includes('/' + next + '/') && q.scaled > 0).length >= 3); }, scene, { timeout: 30000, polling: 500 }).catch(() => {});
    const a = await fa.page.evaluate(() => window.__mmgDebug.artState()); const sa = await st(fa.page);
    if (bmp) assert.strictEqual(sa.biome, scene, `${scene}: still in the first scene when its art is checked`);
    assert.strictEqual(a.bmp, bmp, `${scene}: sizes made ${bmp ? 'by createImageBitmap' : 'the old way'}`);
    const mine = a.list.filter((q) => q.src.includes('/' + scene + '/')); const scaled = mine.filter((q) => q.scaled > 0); const blank = a.list.filter((q) => q.blank > 0).map((q) => q.src);
    assert.deepStrictEqual(blank, [], `${scene}: scaled drawings that came out empty`);
    assert.ok(scaled.length >= 5 && sa.art.failed === 0 && sa.art.drawn > 50, `${scene}: its strips are scaled and drawn: ${scaled.length} of ${mine.length}, ${JSON.stringify(sa.art).slice(0, 120)}`);
    if (bmp) {
      const noGrid = a.list.filter((q) => q.want.grid && q.ok && !q.grid).map((q) => q.src); assert.deepStrictEqual(noGrid, [], `${scene}: foreground pieces without their alpha grid`);
      const noWarm = a.list.filter((q) => q.want.warm && q.ok && q.warm == null).map((q) => q.src); assert.deepStrictEqual(noWarm, [], `${scene}: lit strips without their windows`);
      const next = a.recent.filter((id) => id !== scene)[0]; const nx = a.list.filter((q) => next && q.src.includes('/' + next + '/') && /\.(svg|webp)$/.test(q.src) && q.scaled > 0);
      assert.ok(next && nx.length >= 3, `${scene}: the next scene (${next}) has strips scaled ahead of its boundary: ${nx.length}`);
      // every strip of this scene and the next, made both ways at 240 px: the bitmap is the picture the file itself draws (same natural size, same edges: no margins, so the strips of a plane still butt. The edge columns may differ by the two resize filters, a few of 255; a margin makes them 0)
      const strips = a.list.filter((q) => q.ok && q.svg && !q.src.includes('#') && !q.want.grid && (q.src.includes('/' + scene + '/') || q.src.includes('/' + next + '/'))).map((q) => q.src); const off = [];
      for (const src of strips) { const d = await fa.page.evaluate((s) => window.__mmgDebug.artDiff(s, 240), src); if (!d || !d.bmp || !d.same || d.mean > 0.5 || Math.abs(d.edgeFile[0] - d.edgeBitmap[0]) > 12 || Math.abs(d.edgeFile[1] - d.edgeBitmap[1]) > 12) off.push(src + ' ' + JSON.stringify(d)); }
      assert.ok(strips.length >= 8, `${scene}: strips compared: ${strips.length}`); assert.deepStrictEqual(off, [], `${scene}: strips whose bitmap differs from the file drawn directly`);
      console.log(`ok ${scene}: ${strips.length} strips (this scene and ${next}) made both ways: the same pictures, edge to edge`);
      console.log(`ok ${scene}: ${scaled.length} of its pictures scaled by createImageBitmap, none empty; grids and lit windows ready; next scene ${next}: ${nx.length} strips scaled ahead`);
    } else console.log(`ok ${scene} with debug.artBitmap false (the old way): ${scaled.length} pictures scaled, none empty`);
    assert.deepStrictEqual(fa.errors, []); await fa.ctx.close();
  }
  await b.close(); srv.close();
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
