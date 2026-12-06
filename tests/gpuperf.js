// (round 25) The GPU drawing path. A real browser draws the canvas on the graphics card, where an image blit, a plain
// rectangle, a circle or a butt-capped line is nearly free and every other path is rasterised to a coverage mask on
// the CPU and uploaded, each frame, at a cost that follows the path's bounding box. The headless shell the other
// suites use draws in software, where it is the other way round. This suite runs headed Chromium with SwiftShader (a
// CPU-emulated graphics card: think "very weak GPU", so absolute times mean little) under xvfb, with the game's GPU
// path forced on (debug.gpuPath), and checks per scene, on a frozen frame (debug.freezeAt, every frame the same picture):
//   1. what the stage is asked to draw per frame: path draws, path commands, and the paths that need a mask (anything
//      but a single circle, a rectangle or a butt-capped two-point line): how many are large and their total bounding
//      box area as a share of the stage. Budgets: MASK_BIG and MASK_AREA below (round 25: 0 large and 0 % after, 10-15
//      large and over 300 % before). These do not depend on the machine.
//   2. the frame time with and without the stage's path draws (the same cut the round's tools use): the paths' share
//      of the frame must stay under PATH_SHARE (round 25: 11-21 % after, about 70 % before). A ratio of two times
//      measured back to back on the same machine.
//   3. the caches hold: tile renders per second of riding up to the frozen frame under RENDERS_PER_S, and their canvas
//      memory (debug hook gpu().mem) stays under its cap.
//   4. the ways back draw the same picture (first scene only): with the memory cap forced tiny (debug.gpuMemCap: the
//      terrain and the cached drawings fall back to direct drawing) and with the tiles' edges set on whole pixels
//      (debug.snapTiles, what browsers other than Chromium get), the frozen frame differs from the normal one in under
//      FALLBACK_DIFF of its pixels (falling snow is not the same twice; a missing hillside or wall is 20 % and more).
// usage: node tests/gpuperf.js [scenes, comma separated]      NOBUILD=1 as everywhere; fixed port 8770
// Skips (exit 0, with a message) when there is no display and no xvfb-run, or when Chromium does not accelerate the canvas.
const { spawnSync } = require('child_process');
if (!process.env.DISPLAY && !process.env.GPUPERF_CHILD) {
  const has = spawnSync('sh', ['-c', 'command -v xvfb-run']).status === 0;
  if (!has) { console.log('gpuperf SKIPPED: no display and xvfb-run is not installed (the GPU canvas path needs a headed browser)'); process.exit(0); }
  const r = spawnSync('xvfb-run', ['-a', '-s', '-screen 0 1600x1000x24', process.execPath, __filename].concat(process.argv.slice(2)), { stdio: 'inherit', env: Object.assign({}, process.env, { GPUPERF_CHILD: '1' }) });
  process.exit(r.status == null ? 1 : r.status);
}
const { chromium } = require('playwright'); const assert = require('assert'); const { start, openGame, build } = require('./lib');
const FREEZE = { zurich: 6.2, alps: 9, caverns: 7, oslo: 7, tundra: 7, birch: 7, vienna: 7, gorge: 7, barcelona: 7, volcanic: 7 }; // a set piece, hazards, hearts, popups on screen
const MASK_BIG = 2; const MASK_AREA = 0.10; const PATH_SHARE = 0.40; const RENDERS_PER_S = 30; const FALLBACK_DIFF = 0.05; // budgets (set from the round-25 numbers with headroom, see README)
// (the headed browser makes background calls of its own to its maker's servers: no proxy and no name resolution but localhost, so nothing leaves the machine)
const ARGS = ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost', '--disable-component-update', '--disable-domain-reliability', '--no-pings', '--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--enable-accelerated-2d-canvas', '--no-sandbox'];
// what the stage draws: per frame path draws and commands; mask paths with their device bounding boxes
const STATS = () => {
  const P = CanvasRenderingContext2D.prototype; const S = window.__gp = { on: false, frames: 0, draws: 0, cmds: 0, masks: 0, big: 0, area: 0, who: {} }; const st = (c) => c.canvas && c.canvas.id === 'stage';
  let n = 0; let arcs = 0; let rects = 0; let lines = 0; let moves = 0; let x0 = 1e9; let y0 = 1e9; let x1 = -1e9; let y1 = -1e9;
  const pt = (c, x, y) => { const t = c.getTransform(); const X = t.a * x + t.c * y + t.e; const Y = t.b * x + t.d * y + t.f; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; };
  const wrap = (m, f) => { const o = P[m]; P[m] = function (...a) { if (st(this) && S.on) f(this, a); return o.apply(this, a); }; };
  wrap('beginPath', () => { n = 0; arcs = 0; rects = 0; lines = 0; moves = 0; x0 = 1e9; y0 = 1e9; x1 = -1e9; y1 = -1e9; });
  wrap('moveTo', (c, a) => { n++; moves++; pt(c, a[0], a[1]); }); wrap('lineTo', (c, a) => { n++; lines++; pt(c, a[0], a[1]); });
  wrap('quadraticCurveTo', (c, a) => { n++; pt(c, a[0], a[1]); pt(c, a[2], a[3]); }); wrap('bezierCurveTo', (c, a) => { n++; pt(c, a[0], a[1]); pt(c, a[2], a[3]); pt(c, a[4], a[5]); });
  wrap('arc', (c, a) => { n++; if (Math.abs(a[4] - a[3]) >= 6.28) arcs++; pt(c, a[0] - a[2], a[1] - a[2]); pt(c, a[0] + a[2], a[1] + a[2]); });
  wrap('ellipse', (c, a) => { n++; if (Math.abs(a[6] - a[5]) >= 6.28 && Math.max(a[2], a[3]) <= 4 * Math.min(a[2], a[3])) arcs++; /* a full, not too flat ellipse is a ready-made shape; a very flat one measured as a mask path */ const r = Math.max(a[2], a[3]); pt(c, a[0] - r, a[1] - r); pt(c, a[0] + r, a[1] + r); });
  wrap('rect', (c, a) => { n++; rects++; pt(c, a[0], a[1]); pt(c, a[0] + a[2], a[1] + a[3]); }); wrap('roundRect', (c, a) => { n++; pt(c, a[0], a[1]); pt(c, a[0] + a[2], a[1] + a[3]); }); wrap('closePath', () => { n++; });
  for (const m of ['fill', 'stroke']) wrap(m, (c) => {
    S.draws++; S.cmds += n;
    const simple = (n === 1 && (arcs === 1 || rects === 1)) || (m === 'stroke' && n === 2 && moves === 1 && lines === 1 && c.lineCap !== 'round' && !c.getLineDash().length) || (m === 'fill' && rects === n);
    if (simple || x1 < x0) return;
    const lw = m === 'stroke' ? c.lineWidth * Math.sqrt(Math.abs(c.getTransform().a * c.getTransform().d)) : 0; const W = c.canvas.width; const H = c.canvas.height;
    const bx0 = Math.max(0, x0 - lw); const by0 = Math.max(0, y0 - lw); const bx1 = Math.min(W, x1 + lw); const by1 = Math.min(H, y1 + lw); const ar = Math.max(0, bx1 - bx0) * Math.max(0, by1 - by0) / (W * H);
    S.masks++; S.area += ar; if (ar > 0.015) { S.big++; const who = (new Error().stack.split('\n').slice(3, 6).map((l) => (l.match(/at ([^ ]+) /) || [0, '?'])[1]).filter((q) => !/^(Array|Object|Set|Map)\./.test(q))[0] || '?') + '.' + m; S.who[who] = (S.who[who] || 0) + 1; }
  });
  const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (cb) => raf((t) => { if (S.on) S.frames++; cb(t); });
};
const CUT = () => { const P = CanvasRenderingContext2D.prototype; for (const m of ['fill', 'stroke']) { const o = P[m]; P[m] = function (...a) { if (this.canvas && this.canvas.id === 'stage') return; return o.apply(this, a); }; } };
(async () => {
  build(); const scenes = (process.argv[2] || Object.keys(FREEZE).join(',')).split(','); const srv = await start(8770);
  const b = await chromium.launch({ headless: false, args: ARGS });
  { const p = await b.newPage(); await p.goto('chrome://gpu'); await p.waitForTimeout(2500); // the feature table lives in shadow DOM: label and value are separate nodes
    const txt = await p.evaluate(() => { const walk = (n) => (n.shadowRoot ? walk(n.shadowRoot) : '') + Array.from(n.childNodes).map((c) => (c.nodeType === 3 ? c.textContent : c.nodeType === 1 ? walk(c) + '\n' : '')).join(''); return walk(document.body); }); await p.close();
    const lines = txt.split('\n').map((l) => l.trim()).filter(Boolean); const val = (k) => { const i = lines.indexOf(k); return i >= 0 ? (lines[i + 1] === ':' ? lines[i + 2] : lines[i + 1]) || '' : ''; };
    console.log(`chrome://gpu  Canvas: ${val('Canvas:') || '?'}; Skia backend: ${val('Skia Backend') || '?'}`);
    if (!/Hardware accelerated/i.test(val('Canvas:'))) { console.log('gpuperf SKIPPED: this Chromium does not accelerate the 2D canvas here'); await b.close(); srv.close(); return; } }
  const fails = []; const ride = async (scene, init, dbg) => {
    const fz = FREEZE[scene] || 7; const { page, ctx, errors } = await openGame(b, 8770, { debug: Object.assign({ autopilot: 'safe', seed: 7, startBiome: scene, freezeAt: fz, gpuPath: true }, dbg || {}), viewport: { width: 1280, height: 720 }, dsf: 1, init });
    await page.click('#btnPlay'); await page.click('.tile >> nth=3'); await page.click('#btnRider'); await page.click('.charity >> nth=1'); await page.fill('#nick', 'T'); await page.click('#btnStart');
    const t0 = Date.now(); let s = null; while (Date.now() - t0 < 120000) { s = await page.evaluate(() => window.__mmgDebug.state()); if (s.t >= fz - 1e-6 || s.screen === 'over') break; await page.waitForTimeout(200); }
    assert.ok(s && s.screen !== 'over' && s.t >= fz - 1e-6, scene + ': the ride did not reach its frozen frame');
    const rideS = (Date.now() - t0) / 1000; await page.waitForTimeout(2500); return { page, ctx, errors, rideS };
  };
  const frameMs = async (page, secs) => { await page.evaluate(() => { window.__ft = []; let l = performance.now(); const f = () => { const n = performance.now(); window.__ft.push(n - l); l = n; requestAnimationFrame(f); }; requestAnimationFrame(f); }); await page.waitForTimeout(secs * 1000); const ft = await page.evaluate(() => window.__ft.slice(2)); ft.sort((x, y) => x - y); return ft[ft.length >> 1]; };
  const mem = []; let cap = 0;
  console.log('scene        full ms  no-paths ms  path share | path draws/f  cmds/f  mask draws/f  large  mask area | tile renders/s');
  for (const scene of scenes) {
    // 1 + 3: what is drawn, and how often the caches were filled on the way to the frozen frame
    let r = await ride(scene, STATS); const g = await r.page.evaluate(() => window.__mmgDebug.gpu()); assert.ok(g.on, 'the GPU path is on (debug.gpuPath)'); cap = g.mem.cap;
    await r.page.evaluate(() => { window.__gp.on = true; }); await r.page.waitForTimeout(1500); const S = await r.page.evaluate(() => window.__gp); const errs = r.errors.filter((e) => !/ERR_NAME_NOT_RESOLVED/.test(e)); await r.ctx.close(); // (the web fonts cannot be fetched here: see ARGS)
    const rate = (g.tileRenders + g.layerRenders) / Math.max(1, r.rideS); const f = Math.max(1, S.frames);
    // 2: the frame with and without the stage's paths
    r = await ride(scene); const full = await frameMs(r.page, 4); await r.ctx.close();
    r = await ride(scene, CUT); const cut = await frameMs(r.page, 4); await r.ctx.close();
    const share = Math.max(0, (full - cut) / full);
    console.log(`${scene.padEnd(10)} ${full.toFixed(1).padStart(9)} ${cut.toFixed(1).padStart(12)} ${(share * 100).toFixed(0).padStart(10)} % | ${(S.draws / f).toFixed(1).padStart(12)} ${(S.cmds / f).toFixed(0).padStart(7)} ${(S.masks / f).toFixed(1).padStart(13)} ${(S.big / f).toFixed(1).padStart(6)} ${(S.area / f * 100).toFixed(1).padStart(8)} % | ${rate.toFixed(1).padStart(8)}` + (S.big ? '   large: ' + Object.entries(S.who).map(([k, v]) => k + ' ' + (v / f).toFixed(1)).join(', ') : ''));
    if (S.big / f > MASK_BIG) fails.push(`${scene}: ${(S.big / f).toFixed(1)} large mask paths a frame (budget ${MASK_BIG})`);
    if (S.area / f > MASK_AREA) fails.push(`${scene}: mask paths cover ${(S.area / f * 100).toFixed(0)} % of the stage a frame (budget ${MASK_AREA * 100} %)`);
    if (share > PATH_SHARE) fails.push(`${scene}: paths are ${(share * 100).toFixed(0)} % of the frame (budget ${PATH_SHARE * 100} %)`);
    if (rate > RENDERS_PER_S) fails.push(`${scene}: ${rate.toFixed(1)} tile renders a second (budget ${RENDERS_PER_S})`);
    if (errs.length) fails.push(`${scene}: console errors ${errs.slice(0, 2).join(' | ')}`);
    if (g.mem.total > g.mem.cap || g.mem.capped) fails.push(`${scene}: the caches hold ${(g.mem.total / 1e6).toFixed(0)} MB, cap ${(g.mem.cap / 1e6).toFixed(0)} MB, capped ${g.mem.capped} times`);
    mem.push(`${scene} ${(g.mem.total / 1e6).toFixed(1)}`);
  }
  console.log('cache memory at the frozen frame, MB (cap ' + (cap / 1e6).toFixed(0) + '): ' + mem.join(', '));
  { // 4: the ways back
    const scene = scenes[0]; const shot = async (dbg) => { const r = await ride(scene, undefined, dbg); const png = await r.page.screenshot(); const g = await r.page.evaluate(() => window.__mmgDebug.gpu()); const errs = r.errors.filter((e) => !/ERR_NAME_NOT_RESOLVED/.test(e));
      const px = await r.page.evaluate(async (b64) => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); return Array.from(x.getImageData(0, 0, c.width, c.height).data.filter((v, i) => i % 4 === 1)); }, png.toString('base64')); await r.ctx.close(); return { px, g, errs }; };
    const diff = (p, q) => { let n = 0; for (let i = 0; i < p.length; i++) if (Math.abs(p[i] - q[i]) > 32) n++; return n / p.length; };
    const base = await shot(); const capd = await shot({ gpuMemCap: 2e6 }); const snap = await shot({ snapTiles: true }); const d1 = diff(base.px, capd.px); const d2 = diff(base.px, snap.px);
    console.log(`${scene}: memory cap forced to 2 MB: capped ${capd.g.mem.capped} times, tiles ${((capd.g.mem.terrain + capd.g.mem.layers) / 1e6).toFixed(1)} MB, picture differs in ${(d1 * 100).toFixed(2)} % of pixels; tile edges on whole pixels: differs in ${(d2 * 100).toFixed(2)} %`);
    if (!(capd.g.mem.capped > 0)) fails.push('the forced memory cap did not bite'); if (capd.g.mem.terrain + capd.g.mem.layers > 2e6) fails.push(`under a forced cap of 2 MB the tiles hold ${((capd.g.mem.terrain + capd.g.mem.layers) / 1e6).toFixed(1)} MB`);
    if (d1 > FALLBACK_DIFF) fails.push(`with the memory cap forced the picture differs in ${(d1 * 100).toFixed(1)} % of pixels`); if (d2 > FALLBACK_DIFF) fails.push(`with tile edges on whole pixels the picture differs in ${(d2 * 100).toFixed(1)} % of pixels`);
    if (capd.errs.length || snap.errs.length) fails.push('console errors in the fallbacks: ' + capd.errs.concat(snap.errs).slice(0, 2).join(' | '));
  }
  await b.close(); srv.close();
  if (fails.length) { console.log('FAIL\n  ' + fails.join('\n  ')); process.exit(1); }
  console.log('gpuperf OK');
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
