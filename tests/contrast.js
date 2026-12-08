// Round-21 hazard contrast check (part of tests/audit.js, also runnable alone): every run-ending hazard kind in its own
// scene, in play, at 1280x720 and 390x844, frozen at three distances ahead of the rider (so against three parts of the
// backdrop). The frame is rendered with and without the kind's core (__mmgDebug.contrast): the pixels that change clearly are
// its solid silhouette, and along its edge the colour difference (CIE76 delta E) between the hazard and what is behind it
// at the same pixel is measured. A kind passes when its median edge delta E is at least MIN_MED everywhere it was measured.
// (round 22) For the old ground hazards the bottom edge (their foot in the snow) is left out. Only the outer silhouette counts (holes inside it, where the hazard's colour happens to match what is behind,
// are not edges); the hazard's colour is taken one pixel in from the edge, past the anti-aliased fringe; the contact shadow
// belongs to the snow and the pulsing warning glow is left out of both renders. Kinds drawn from a delivered sheet
// (art/<scene>/obstacles.svg present in the tree) must reach MIN_ART.
// Usage: node tests/contrast.js [kind-filter]   (NOASSERT=1 only reports)
const { chromium } = require('playwright'); const assert = require('assert'); const { start, openGame, startRide, build } = require('./lib');
const MIN_MED = Number(process.env.MIN_MED || 20); const MIN_ART = Number(process.env.MIN_ART || 25); const fs = require('fs'); const path = require('path');
const hasArt = (scene) => fs.existsSync(path.join(__dirname, '..', 'art', scene, 'obstacles.svg'));
const need = (r) => (r.isNew && hasArt(r.scene) ? MIN_ART : MIN_MED); // delta E 20: a large, at-a-glance difference (2.3 is just noticeable)
const NEW = { zurich: ['girder', 'snowball'], alps: ['liftrope', 'snowball'], caverns: ['stalactite', 'iceball'], oslo: ['mooringline', 'barrel'], tundra: ['icelintel', 'snowball'], birch: ['lowbranch', 'rollinglog'], vienna: ['pergola', 'jet'], gorge: ['overhang', 'boulderRoll'], barcelona: ['balcony'], volcanic: ['lavaspurt', 'lavabomb'] };
// [M3b] the rides run in lockstep (3 fixed steps a frame: the old 1.5x speed at 60 fps), so the frozen frames are the same in
// every run whatever the machine's load (with timeScale the frame a band was reached in depended on the frame times: audit
// rows moved by several delta E between runs); the backdrop's layer offsets come from the world seed since M3b as well
const SIZES = [[1280, 720], [390, 844]]; const BANDS = [[520, 760], [300, 460], [140, 260]]; // px ahead of the rider
async function measure(b, port, size, scene, kind, isNew) {
  const [w, h] = size; const dbg = { autopilot: 'safe', startBiome: scene, lockstep: 3, seed: 5, hz2On: true, patterns: isNew ? { H: kind, S: 'skip', B: 'cruise' } : { S: 'skip', B: 'cruise' } };
  const { page, ctx, errors } = await openGame(b, port, { debug: dbg, viewport: { width: w, height: h }, touch: w < h }); await startRide(page);
  const out = [];
  for (const [lo, hi] of BANDS) {
    const r = await page.evaluate(({ kind, lo, hi, isNew }) => new Promise((res) => { const D = window.__mmgDebug; const t0 = performance.now();
      const tick = () => { const s = D.state(); if (s.screen === 'over') { document.getElementById('btnAgain').click(); }
        let d = null; if (s.screen === 'ride' && !s.crashed && s.t > 1.5) { if (isNew) { if (s.hz2 && s.hz2.k === kind) d = s.hz2.d; } else { const a = D.ahead(); const q = a && a.obs.find((o) => o[0] === kind); if (q) d = q[1]; } }
        if (d != null && d >= lo && d <= hi) { window.GAME_CONFIG.debug.freezeAt = s.t; return setTimeout(() => { const c = D.contrast(kind); window.GAME_CONFIG.debug.freezeAt = 0; res(c); }, 120); }
        if (performance.now() - t0 > 45000) return res(null); requestAnimationFrame(tick); };
      tick(); }), { kind, lo, hi, isNew });
    if (r && r.edge > 20) { if (!isNew) r.med = r.medLRT; out.push(r); } // (round 22) a ground hazard: its outline against the backdrop (left, right, top); its foot in the snow is reported apart
  }
  await ctx.close(); return { out, errors };
}
async function run(filter) {
  const port = 8700 + Math.floor(Math.random() * 80); const srv = await start(port); const b = await chromium.launch(); const rows = []; const errs = [];
  const jobs = []; for (const [scene, kinds] of Object.entries(NEW)) for (const k of kinds) jobs.push([scene, k, true]);
  for (const [scene, kinds] of Object.entries(process.env.OLD === '0' ? {} : { zurich: ['bollard', 'rock'], alps: ['rock'], caverns: ['crystal'], oslo: ['mooring'], tundra: ['iceblock'], birch: ['stump'], vienna: ['statue', 'topiary', 'fountain'], gorge: ['boulder'], barcelona: ['planter'], volcanic: ['lavarock'] })) for (const k of kinds) jobs.push([scene, k, false]);
  let next = 0; const todo = []; for (const sz of SIZES) for (const j of jobs) if (!filter || j[1].includes(filter)) todo.push([sz, j]);
  async function worker() { while (next < todo.length) { const [sz, [scene, kind, isNew]] = todo[next++]; const { out, errors } = await measure(b, port, sz, scene, kind, isNew); errs.push(...errors); rows.push({ size: sz.join('x'), scene, kind, isNew, n: out.length, med: out.length ? Math.min(...out.map((q) => q.med)) : null, p20: out.length ? Math.min(...out.map((q) => q.p20)) : null, px: out.length ? Math.round(out.reduce((a, q) => a + q.px, 0) / out.length) : 0 }); } }
  await Promise.all([worker(), worker(), worker()]); await b.close(); srv.close();
  rows.sort((p, q) => (p.scene + p.kind + p.size).localeCompare(q.scene + q.kind + q.size));
  for (const r of rows) console.log(`contrast ${r.size.padEnd(8)} ${r.scene.padEnd(10)} ${(r.kind + (r.isNew ? (hasArt(r.scene) ? ' (art)' : '') : ' (old)')).padEnd(18)} edge delta E: worst median ${r.med == null ? '-' : r.med} (20th pct ${r.p20 == null ? '-' : r.p20}) over ${r.n} positions, ~${r.px} px ${r.med != null && r.med < need(r) ? 'BELOW ' + need(r) : ''}`);
  const bad = rows.filter((r) => r.med != null && r.med < need(r)); const missing = rows.filter((r) => r.isNew && r.n === 0);
  console.log(`contrast: ${rows.length} kind x size rows, ${bad.length} below delta E ${MIN_MED} (${MIN_ART} with delivered art), ${missing.length} new kinds not measured`);
  return { rows, bad, missing, errs };
}
// [round 26, M2 part O] the warning sign: in every scene, at both sizes, three frames with at least one sign in view (frozen):
// the sign's red body against what is behind it at the same pixels (median delta E >= MIN_WARN), and the sign's red against
// the scene's two snow colours. (__mmgDebug.warnContrast.) Measured in round 26: 49.5 at the least (Gorge and Volcanic at 1280x720), the snow 71.9 at the least
const MIN_WARN = Number(process.env.MIN_WARN || 40);
async function runWarn(filter) {
  const port = 8700 + Math.floor(Math.random() * 80); const srv = await start(port); const b = await chromium.launch(); const rows = []; const errs = [];
  const todo = []; for (const sz of SIZES) for (const scene of Object.keys(NEW)) if (!filter || scene.includes(filter)) todo.push([sz, scene]); let next = 0;
  async function worker() { while (next < todo.length) { const [[w, h], scene] = todo[next++];
    const { page, ctx, errors } = await openGame(b, port, { debug: { autopilot: 'safe', startBiome: scene, lockstep: 3, seed: 5, hz2All: true }, viewport: { width: w, height: h }, touch: w < h }); await startRide(page); const out = [];
    // [M2-O] (verification) the frame is taken 0.25 s of game time after a pulsing sign first shows, not in its first frame: then it
    // had only just come in at the view's edge and was often cut off (0-11 sign pixels in view; a frame needs over 12), and the phone
    // row "390x844 barcelona" came out "not measured" by chance (same on build cf7fefe7: tools/warnbcn.js). No threshold changed.
    for (let n = 0; n < 3; n++) { const r = await page.evaluate(() => new Promise((res) => { const D = window.__mmgDebug; const t0 = performance.now(); const tStart = D.state().t; let tSeen = -1;
      const tick = () => { const s = D.state(); if (s.screen === 'over') document.getElementById('btnAgain').click();
        const live = s.screen === 'ride' && !s.crashed && s.t > tStart + 1.2 && D.warns().some((g) => !g.rest); if (!live) tSeen = -1; else if (tSeen < 0) tSeen = s.t;
        if (live && s.t >= tSeen + 0.25) { window.GAME_CONFIG.debug.freezeAt = s.t; return setTimeout(() => { const c = D.warnContrast(); window.GAME_CONFIG.debug.freezeAt = 0; res(c); }, 120); }
        if (performance.now() - t0 > 30000) return res(null); requestAnimationFrame(tick); }; tick(); })); if (r && r.red > 12) out.push(r); await page.waitForTimeout(900); }
    errs.push(...errors); await ctx.close(); rows.push({ size: w + 'x' + h, scene, n: out.length, med: out.length ? Math.min(...out.map((q) => q.med)) : null, p20: out.length ? Math.min(...out.map((q) => q.p20)) : null, snow: out.length ? Math.min(out[0].snowTop, out[0].snowHi) : null, white: out.length ? Math.min(...out.map((q) => q.white)) : 0 }); } }
  await Promise.all([worker(), worker(), worker()]); await b.close(); srv.close(); rows.sort((p, q) => (p.scene + p.size).localeCompare(q.scene + q.size));
  for (const r of rows) console.log(`warning sign ${r.size.padEnd(8)} ${r.scene.padEnd(10)} red against what is behind: worst median delta E ${r.med == null ? '-' : r.med} (20th pct ${r.p20 == null ? '-' : r.p20}) over ${r.n} frames; against the snow ${r.snow == null ? '-' : r.snow}; white "!" pixels at least ${r.white} ${r.med != null && (r.med < MIN_WARN || r.snow < MIN_WARN) ? 'BELOW ' + MIN_WARN : ''}`);
  const bad = rows.filter((r) => r.med != null && (r.med < MIN_WARN || r.snow < MIN_WARN)); const missing = rows.filter((r) => r.n === 0);
  console.log(`warning sign: ${rows.length} scene x size rows, ${bad.length} below delta E ${MIN_WARN}, ${missing.length} not measured`);
  return { rows, bad, missing, errs };
}
module.exports = { run, runWarn, MIN_MED };
if (require.main === module) (async () => { if (!process.env.NOBUILD) build(); const r = await run(process.argv[2] || ''); if (!process.env.NOASSERT) { assert.deepStrictEqual(r.bad.map((q) => q.size + ' ' + q.kind), [], 'hazards below the contrast threshold'); assert.deepStrictEqual(r.missing.map((q) => q.size + ' ' + q.kind), [], 'new kinds not measured'); console.log('contrast OK'); }
  if (!process.env.NOWARN) { const q = await runWarn(process.argv[3] || ''); if (!process.env.NOASSERT) { assert.deepStrictEqual(q.bad.map((x) => x.size + ' ' + x.scene), [], 'warning sign below the contrast threshold'); assert.deepStrictEqual(q.missing.map((x) => x.size + ' ' + x.scene), [], 'warning sign not measured'); console.log('warning sign contrast OK'); } } })().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
