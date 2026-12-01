// Backdrop stability (round 10): rides Zurich -> Alps and Oslo -> the next biome with the safe bot at 1612x822 (device
// pixel ratio 2) and 390x844, with debug.stability on, and asserts from the Backdrop counters (src/70-backdrop.js, Stab):
//  1. no strip or object of a sliding image layer (tiles, landmarks, foreground pieces) vanishes while part of it is
//     still inside the view, except by the whole-strip rule at a true biome boundary;
//  2. while a layer has a quay wall, the wall covers the whole band in every render, ending only with the last whole
//     strip at a biome boundary;
//  3. lit-band re-renders stay under 3 per (game) second per layer outside the cross-fade itself.
// Also reports the frame-to-frame brightness of the quay wall's snow line during a zoom change (shimmer check).
// Usage: node tests/stability.js
const { chromium } = require('playwright'); const assert = require('assert'); const { start, openGame, startRide, st, build } = require('./lib');
const PORT = 8740;
const CASES = [
  { name: 'Zurich -> Alps', debug: {}, patch: "window.GAME_CONFIG.biomeOrder = ['zurich', 'alps'];", done: (s) => s.biome === 'alps' && !(s.blend && s.blend.con) && s.t > 4 },
  { name: 'Oslo -> next', debug: { startBiome: 'oslo' }, done: (s, s0) => s.biome !== 'oslo' && !(s.blend && s.blend.con) },
  { name: 'Birch -> next', debug: { startBiome: 'birch' }, done: (s) => s.biome !== 'birch' && !(s.blend && s.blend.con) }
];
const VIEWS = [{ viewport: { width: 1612, height: 822 }, dsf: 2 }, { viewport: { width: 390, height: 844 }, dsf: 1, touch: true }];
(async () => {
  if (!process.env.NOBUILD) build(); const srv = await start(PORT); const b = await chromium.launch(); const bad = [];
  for (const v of VIEWS) {
    for (const cs of CASES) {
      const tag = `${v.viewport.width}x${v.viewport.height}@${v.dsf} ${cs.name}`;
      const { page, ctx, errors } = await openGame(b, PORT, { debug: Object.assign({ autopilot: 'safe', timeScale: 2, stability: true }, cs.debug), viewport: v.viewport, dsf: v.dsf, touch: !!v.touch, configPatch: cs.patch || '' });
      await startRide(page); await page.evaluate(() => window.__mmgDebug.stab(true)); const t0 = Date.now(); let s; // the title-screen demo world does not count
      while (Date.now() - t0 < 90000) { s = await st(page); if (s.crashed || s.screen !== 'ride' || cs.done(s)) break; await page.waitForTimeout(250); }
      const d = await page.evaluate(() => window.__mmgDebug.stab(false));
      // renders per layer per game second, outside the cross-fade
      const by = {}; for (const [k, t, fade] of d.renders) if (!fade) (by[k] = by[k] || []).push(t);
      let worst = 0; let worstK = '';
      for (const k in by) { const ts = by[k].sort((x, y) => x - y); let j = 0; for (let i = 0; i < ts.length; i++) { while (ts[i] - ts[j] > 1) j++; if (i - j + 1 > worst) { worst = i - j + 1; worstK = k; } } }
      console.log(`${tag}: ${s.t.toFixed(1)} s ridden (${s.biome}), ${d.drawn} items drawn, vanished ${d.vanished.length}, quay renders ${d.quayChecks} short ${d.quayShort.length}, lit renders ${d.renders.length}, most in 1 s outside a fade ${worst} (${worstK})`);
      if (d.vanished.length) bad.push(tag + ' vanished in view: ' + JSON.stringify(d.vanished.slice(0, 3)));
      if (d.quayShort.length) bad.push(tag + ' quay short: ' + JSON.stringify(d.quayShort.slice(0, 3)));
      if (worst >= 3) bad.push(`${tag}: ${worst} lit renders in 1 s (${worstK}) at ${JSON.stringify(by[worstK].map((t) => +t.toFixed(2)).slice(0, 40))}`);
      if (!cs.done(s)) bad.push(tag + ': did not reach the next biome (' + s.biome + ', crashed ' + s.crashed + ')');
      bad.push(...errors.map((e) => tag + ' console: ' + e));
      await ctx.close();
    }
  }
  // shimmer: brightness of the quay's snow line over 60 consecutive frames while the camera zooms (Zurich opening)
  {
    const { page, ctx } = await openGame(b, PORT, { debug: { autopilot: 'safe', timeScale: 1, stability: true, skip: 'world,fg,weather' }, viewport: { width: 1612, height: 822 }, dsf: 2 }); // (round 19) the backdrop alone: the slope, hearts and benches no longer cross the measured strip
    await startRide(page);
    const r = await page.evaluate(() => new Promise((res) => {
      const D = window.__mmgDebug; const cv = document.querySelector('canvas'); const g = cv.getContext('2d'); const out = []; let last = null; const t0 = performance.now();
      const tick = () => {
        const s = D.state(); const q = D.stab(false).quayY; const zooming = last != null && Math.abs(s.camS - last) > 0.0005; last = s.camS;
        if (q != null && (zooming || out.length)) {
          const k = cv.width / innerWidth; const y = Math.round(q * k); const x0 = Math.round(cv.width * 0.55); const w = Math.round(cv.width * 0.3);
          const px = g.getImageData(x0, y - 3, w, 6).data; const cols = []; for (let i = 0; i < w; i++) { let m = 0; for (let row = 0; row < 6; row++) { const o = (row * w + i) * 4; m = Math.max(m, (px[o] + px[o + 1] + px[o + 2]) / 3); } cols.push(m); } cols.sort((p2, q2) => q2 - p2); const top = cols.slice(0, Math.max(1, Math.floor(w / 4))); const best = top.reduce((a2, b2) => a2 + b2, 0) / top.length; // (round 19) the line's own brightness: the brightest quarter of the columns, so the slope's edge passing over part of the strip (the gentler camera frames lower) is not counted as shimmer
          out.push([+s.camS.toFixed(4), +best.toFixed(1)]);
        }
        if (out.length >= 60 || performance.now() - t0 > 30000) return res(out); requestAnimationFrame(tick); };
      requestAnimationFrame(tick); }));
    let maxJump = 0; for (let i = 1; i < r.length; i++) maxJump = Math.max(maxJump, Math.abs(r[i][1] - r[i - 1][1]) / Math.max(1, r[i - 1][1]));
    console.log(`quay snow line over ${r.length} frames during zoom: brightness ${Math.min(...r.map((q) => q[1])).toFixed(0)}-${Math.max(...r.map((q) => q[1])).toFixed(0)}, largest frame-to-frame change ${(maxJump * 100).toFixed(1)} %`);
    if (r.length < 30) bad.push('shimmer: too few zoom frames captured (' + r.length + ')'); else if (maxJump > 0.15) bad.push('quay snow line shimmers: ' + (maxJump * 100).toFixed(1) + ' % frame to frame');
    await ctx.close();
  }
  await b.close(); srv.close();
  if (bad.length) { console.log('FAIL\n' + bad.join('\n')); process.exit(1); }
  console.log('stability OK');
})().catch((e) => { console.error(e); process.exit(1); });
