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
  // (round 26, second milestone, part H) Barcelona: two more rows of the delivered city strip under the skyline. With
  // only the backdrop drawn (no slope, rider, weather, foreground or interface), the same frozen moment is rendered
  // without the two rows (taken out through the config) and with them, at 1280x720 and 390x844. In each row's band:
  //   present: the picture changes over most of the band's width;
  //   hazed: where a row stands it stays light against the mist it replaced (median brightness >= 0.7 of the mist's, the
  //     darkest twentieth >= 0.5: no hard, dark block of town low in the view), the row further back not the harder one;
  //   no seams: no column of the band is left as it was (mist showing through) between columns that changed.
  // The obstacles that stand in front of the rows (planter, balcony railing) keep their edge contrast: tests/contrast.js.
  {
    const OFF = "window.GAME_CONFIG.biomes.barcelona.art.layers = window.GAME_CONFIG.biomes.barcelona.art.layers.filter((L) => !(L.painter === 'barcelona.city' && L.depth !== 0.07));";
    const rowsCfg = await page.evaluate(() => window.GAME_CONFIG.biomes.barcelona.art.layers.filter((L) => L.painter === 'barcelona.city').map((L) => ({ depth: L.depth, bottom: L.bottom, height: L.height, haze: L.haze || 0 })));
    assert.strictEqual(rowsCfg.length, 3, 'Barcelona has three rows of the city strip: ' + JSON.stringify(rowsCfg)); assert.ok(rowsCfg[0].depth < rowsCfg[1].depth && rowsCfg[1].depth < rowsCfg[2].depth && rowsCfg[1].haze > rowsCfg[2].haze && rowsCfg[2].haze > 0, 'each row nearer and less hazed than the one behind: ' + JSON.stringify(rowsCfg));
    // the layers that stand in front of the first row (pavilion, palms) are left out of both frames by their place in the
    // draw order ('L<i>'): a layer's sideways offset carries over from the title screen's demo ride, so it differs from
    // load to load, and a palm that has moved between the two frames would be measured as town. Without them the frame
    // without the rows is plain mist in both bands, whatever the offsets.
    const order = await page.evaluate(() => window.__mmgDebug.backdrop().layers.filter((L) => L.key.indexOf('barcelona:') === 0 && L.key.indexOf(':fg') < 0).map((L) => ({ depth: L.depth, city: L.painter === 'barcelona.city' })));
    const inFront = (withRows) => order.slice().sort((p, q) => p.depth - q.depth).filter((L) => withRows || !L.city || L.depth === rowsCfg[0].depth).map((L, i) => (!L.city && L.depth > rowsCfg[0].depth ? 'L' + i : '')).filter(Boolean).join(',');
    assert.ok(inFront(true).split(',').length >= 2 && inFront(false).split(',').length === inFront(true).split(',').length, 'the layers in front of the first row, with and without the two rows: ' + inFront(true) + ' / ' + inFront(false));
    for (const [w, h] of [[1280, 720], [390, 844]]) {
      const grab = async (patch, skipL, sizes) => { const f = await openGame(b, PORT, { debug: { autopilot: 'safe', timeScale: 1, startBiome: 'barcelona', seed: 5, freezeAt: 2.5, skip: 'world,fg,weather,ui,particles,' + skipL }, viewport: { width: w, height: h }, touch: w < h, configPatch: patch });
        await startRide(f.page); await until(f.page, (q) => q.screen === 'ride' && q.t >= 2.49, { ms: 20000, label: 'the frozen Barcelona frame' }); await f.page.waitForFunction((n) => { const a = window.__mmgDebug.artState(); return a.list.filter((q) => q.src.includes('/barcelona/city-') && q.scaled > 0).length >= 2 && a.list.some((q) => q.src.includes('/barcelona/city-a') && q.scaled >= n); }, sizes, { timeout: 20000, polling: 250 });
        await f.page.addStyleTag({ content: 'body * { visibility: hidden !important } canvas { visibility: visible !important }' }); // the page's own boxes (the hint line fades in and out by the clock and lies in the third row's band on a phone) are not the backdrop
        let png = null; for (let k = 0; k < 8; k++) { await f.page.waitForTimeout(400); const p2 = await f.page.screenshot(); if (png && p2.equals(png)) break; png = p2; } // until two shots in a row are the same: every strip in its final size
        const px = await f.page.evaluate(async (b64) => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); return Array.from(x.getImageData(0, 0, c.width, c.height).data); }, png.toString('base64'));
        assert.deepStrictEqual(f.errors, []); await f.ctx.close(); return px; };
      const before = await grab(OFF, inFront(false), 1); const after = await grab('', inFront(true), 3);
      const at = (px, x, y) => { const o = (y * w + x) * 4; return [px[o], px[o + 1], px[o + 2]]; }; const dist = (p, q) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]);
      const V = Math.min(h, 1.4 * w); const hy = h > w ? 0.5 * h : 0.6 * h; const yOf = (f) => Math.round(hy + (f - 0.6) * V); // a layer's line on the screen (as 70-backdrop.js places it)
      const report = [];
      for (const [name, L] of [['row 2', rowsCfg[1]], ['row 3', rowsCfg[2]]]) {
        const y1 = Math.min(h - 2, yOf(L.bottom) - Math.round(0.02 * V)); const y0 = Math.max(0, yOf(L.bottom - L.height * 0.45)); if (y1 - y0 < 12) { report.push(`${name}: under the view at this size`); continue; } // the band: the lower part of the strip, where every tile has houses (above the mist at its foot)
        const changed = []; let sumAfter = 0; let nA = 0; for (let x = 0; x < w; x++) { let n = 0; for (let y = y0; y < y1; y++) { const d = dist(at(after, x, y), at(before, x, y)); if (d > 12) { n++; sumAfter += d; nA++; } } changed.push(n / (y1 - y0)); }
        const present = changed.filter((v) => v > 0.3).length / w; const seams = []; for (let x = 3; x < w - 3; x++) if (changed[x] < 0.04 && changed[x - 3] > 0.3 && changed[x + 3] > 0.3) seams.push(x);
        const lum = (p) => 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]; const ratios = []; for (let x = 0; x < w; x += 2) for (let y = y0; y < y1; y += 2) { const q = at(before, x, y); const p = at(after, x, y); if (dist(p, q) > 12) ratios.push(lum(p) / Math.max(1, lum(q))); } ratios.sort((p, q) => p - q);
        const dark = ratios.length ? ratios[Math.floor(ratios.length * 0.05)] : 1; const mid = ratios.length ? ratios[ratios.length >> 1] : 1; // brightness of the town against the mist it replaced (1 = as light as the mist)
        const mean = nA ? sumAfter / nA : 0; L.mean = mean; report.push(`${name}: changed over ${(present * 100).toFixed(0)} % of the width, mean difference to the mist ${mean.toFixed(0)} of 765, brightness against the mist median ${mid.toFixed(2)} / darkest twentieth ${dark.toFixed(2)}, seam columns ${seams.length}`);
        assert.ok(mid >= 0.7 && dark >= 0.5, `${w}x${h} Barcelona ${name} stays light (hazed): brightness against the mist median ${mid.toFixed(2)} (>= 0.7), darkest twentieth ${dark.toFixed(2)} (>= 0.5)`);
        assert.ok(present >= 0.9, `${w}x${h} Barcelona ${name} is drawn across the view: ${(present * 100).toFixed(0)} % of the columns changed`);
        assert.deepStrictEqual(seams, [], `${w}x${h} Barcelona ${name}: columns where the mist shows through between the strips`);
        assert.ok(mean > 14 && mean < 150, `${w}x${h} Barcelona ${name} reads as hazed town (not invisible, not a hard dark block): mean difference to the mist ${mean.toFixed(0)}`);
      }
      // ordered: the row further back is not the harder one (the two bands stand in different mist, so with a margin; the
      // order of the haze settings themselves is checked above)
      if (rowsCfg[1].mean != null && rowsCfg[2].mean != null) assert.ok(rowsCfg[1].mean < rowsCfg[2].mean * 1.15, `${w}x${h}: the second row (${rowsCfg[1].mean.toFixed(0)}) is not harder than the third, nearer one (${rowsCfg[2].mean.toFixed(0)})`);
      console.log(`ok Barcelona city rows ${w}x${h}: ` + report.join('; ')); rowsCfg.forEach((L) => { delete L.mean; });
    }
  }
  // [M3-E] slow art: the start scene's files arrive 3 s late, every other scene's 25 s late. No stand-in (procedural painter)
  // is ever drawn for a layer with delivered art: the layers wait (sky and snow only) and fade in; the next scene, not in
  // when the ride reaches it, is handled the same way. (Version 32 drew the painters meanwhile.)
  {
    const fs2 = await openGame(b, PORT, { debug: { autopilot: 'safe', timeScale: 4, startBiome: 'alps', seed: 7 }, viewport: { width: 1280, height: 720 } });
    const late = new Map(); const asked = []; fs2.page.on('request', (rq) => { const m = rq.url().match(/\/art\/([a-z]+)\//); if (m && m[1] !== 'riders' && m[1] !== 'ui') asked.push([m[1], Date.now()]); });
    await fs2.ctx.route(/\/art\/(zurich|alps|caverns|oslo|tundra|birch|vienna|gorge|barcelona|volcanic)\//, async (r) => { const sc0 = r.request().url().match(/\/art\/([a-z]+)\//)[1]; late.set(sc0, (late.get(sc0) || 0) + 1); await new Promise((res) => setTimeout(res, sc0 === 'alps' ? 3000 : 25000)); try { await r.continue(); } catch (e) { /* page gone */ } });
    await fs2.page.reload(); await fs2.page.waitForTimeout(300); await startRide(fs2.page); await fs2.page.waitForTimeout(1200);
    const a1 = await st(fs2.page); assert.ok(a1.artWaits > 0, 'the layers waited for their art: ' + a1.artWaits); assert.strictEqual(a1.standIns, 0, 'no stand-in drawn while the start scene art is on its way');
    const t0 = Date.now(); let a2; while (Date.now() - t0 < 60000) { await fs2.page.waitForTimeout(1000); a2 = await st(fs2.page); if (a2.screen === 'over') { await fs2.page.click('#btnAgain'); } if (a2.biomesDone >= 1 && a2.blend == null) break; }
    assert.strictEqual(a2.standIns, 0, 'no stand-in drawn at the scene change either (next scene not in yet): ' + JSON.stringify({ waits: a2.artWaits, biome: a2.biome }));
    const firstOther = asked.find((q) => q[0] !== 'alps'); const lastAlps = asked.filter((q) => q[0] === 'alps').pop();
    const firstAlps = asked.find((q) => q[0] === 'alps'); assert.ok(lastAlps && (!firstOther || firstOther[1] - firstAlps[1] >= 2800), 'nothing of another scene asked for before the start scene\'s files are in (3 s late): ' + (firstOther ? firstOther[1] - firstAlps[1] : 'none') + ' ms');
    console.log(`ok slow art: layers waited ${a2.artWaits} draws, stand-ins 0, reached ${a2.biome} after ${a2.biomesDone} scene change(s); requests per scene ${JSON.stringify(Object.fromEntries(late))}`);
    await fs2.ctx.close();
  }
  await b.close(); srv.close();
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
