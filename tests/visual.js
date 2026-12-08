// Layout and readability rules (round 6) over autopilot runs in every biome:
//  - the foreground layer is present in every biome; standing decor never on the riding line (lamps just behind the snow edge)
//  - no hazard without ground (or ceiling) contact: nothing hangs in the air, every hazard stands on solid ground
//  - hazard size: visible part 0.85-1.32x rider height (~0.9-1.0x early; they grow a little in the overdrive, Classic a little more)
//  - furniture-type rideables and man-made hazards on level ground (slope rails may follow the gradient)
//  - natural hazards seated in the slope (aligned to it, base under the snow lip); every hazard is a recognisable object
//  - hazards at least ~0.7x rider height; the rider is ~7 % of the view height in landscape, ~4.5-5 % on a phone
//  - a real hazard within 5 s, first-meeting hints
const sizes = {};
const { chromium } = require('playwright'); const assert = require('assert'); const { start, openGame, startRide, st, until, build } = require('./lib');
const DRAWN = ['bollard', 'mooring', 'rock', 'boulder', 'lavarock', 'stump', 'iceblock', 'crystal', 'planter', 'statue', 'fountain', 'topiary']; // each has its own silhouette in drawObstacleShape
const RIDER_PX = 70;
(async () => {
  const riderH = []; let lastH = 0; const bad2 = [];
  build(); const srv = await start(8530); const b = await chromium.launch(); const bad = []; const n = { decor: 0, rails: 0, man: 0, haz: 0, nat: 0 }; const kinds = new Set();
  // [M3b] these rides take a random world each time; its seed is logged with every failure (VSEED=<n> rides that world again,
  // VONLY=gorge,alps limits the scenes, VLAYOUT=1 stops after this part)
  const VSEED = Number(process.env.VSEED) > 0 ? Number(process.env.VSEED) : 0; const VONLY = process.env.VONLY ? process.env.VONLY.split(',') : null;
  for (const biome of ['zurich', 'alps', 'caverns', 'oslo', 'tundra', 'birch', 'vienna', 'gorge', 'barcelona', 'volcanic']) {
    if (VONLY && !VONLY.includes(biome)) continue;
    const { page, ctx, errors } = await openGame(b, 8530, { debug: Object.assign({ autopilot: 'safe', startBiome: biome, timeScale: 4 }, VSEED ? { seed: VSEED } : {}) });
    await startRide(page); const seed = (await st(page)).seed; const nb = bad.length;
    for (let i = 0; i < 6; i++) {
      await page.waitForTimeout(1500);
      const a = await page.evaluate(() => window.__mmgDebug.audit());
      if (!a.fgLayers) bad.push(biome + ': no foreground layer');
      if (a.overheads) bad.push(biome + ': hazards hanging in the air: ' + a.overheads);
      if (/\.svg$/.test(a.props.bollard || '')) bad.push('the slab-like bollard SVG is in use');
      for (const d of a.decor) { n.decor++; const ok = d.sink > 0 && d.sink <= 12 && d.scale < 1 && d.haze >= 0.3; /* round 13, the user: trees and props stood too low; only the foot is in the snow. Round 26: every harmless standing piece (lamps too) is on the back plane: before the terrain, smaller, hazed */ if (!ok || d.inGap) bad.push(biome + ' decor ' + JSON.stringify(d)); }
      for (const r of a.rails) { n.rails++; if (r.maxSlope > 0.03) bad.push(biome + ' furniture on a slope ' + JSON.stringify(r)); }
      for (const o of a.manmade) { n.man++; if (o.maxSlope > 0.03) bad.push(biome + ' man-made hazard on a slope ' + JSON.stringify(o)); }
      for (const o of a.natural) { n.nat++; if (!(o.sink > 0 && o.drawnBeforeTerrain)) bad.push(biome + ' natural hazard not seated ' + JSON.stringify(o)); }
      lastH = a.riderH; for (const h of a.hazards) { n.haz++; kinds.add(h.kind); const share = h.visible / (a.riderH || RIDER_PX); /* against the rider as drawn (sprite or code-drawn body) */ (sizes[h.kind] = sizes[h.kind] || []).push(share); if (share < 0.84 || share > 1.32) bad.push(biome + ' hazard size ' + JSON.stringify(h)); if (!h.onGround) bad.push(biome + ' hazard without ground contact ' + JSON.stringify(h)); if (!DRAWN.includes(h.kind)) bad.push(biome + ' hazard without its own silhouette ' + h.kind); }
    }
    if (errors.length) bad.push(biome + ' console: ' + errors[0]);
    for (let i = nb; i < bad.length; i++) bad[i] += ' (seed ' + seed + ')'; if (bad.length > nb) console.log(biome + ': ' + (bad.length - nb) + ' failure(s) in the world of seed ' + seed + ' (VSEED=' + seed + ' VONLY=' + biome + ' rides it again)');
    if (lastH && !riderH.includes(lastH)) riderH.push(lastH);
    await ctx.close();
  }
  console.log(`rider drawn ${riderH.join('/')} world px; visible hazard height / rider height: ` + Object.entries(sizes).map(([k, v]) => `${k} ${Math.min(...v).toFixed(2)}-${Math.max(...v).toFixed(2)}`).join(', '));
  console.log(`checked ${n.decor} decor, ${n.rails} furniture rideables, ${n.man} man-made and ${n.nat} natural hazards, ${n.haz} hazards; kinds ${[...kinds].join(', ')}`);
  assert.deepStrictEqual([...new Set(bad)].slice(0, 20), []);
  console.log('ok foreground in every biome, nothing hanging in the air, decor off the riding line, furniture level, rocks seated, hazards 0.85-1.32x rider');
  if (process.env.VLAYOUT) { await b.close(); srv.close(); return; }
  // rider share of the view height at rest
  for (const [w, h, lo, hi] of [[1280, 720, 0.06, 0.08], [1612, 822, 0.06, 0.08], [390, 844, 0.045, 0.055]]) {
    const { page, ctx } = await openGame(b, 8530, { debug: { autopilot: 'safe' }, viewport: { width: w, height: h }, touch: w < h });
    await startRide(page); await page.waitForTimeout(700); const s = await st(page); const rh = (await page.evaluate(() => window.__mmgDebug.audit().riderH)) || RIDER_PX; const share = s.camS * rh / h;
    console.log(`rider ${(share * 100).toFixed(1)} % of the view height at ${w}x${h}`); assert.ok(share >= lo && share <= hi, `${w}x${h}: ${share}`); await ctx.close();
  }
  const { page, errors } = await openGame(b, 8530, { debug: { autopilot: 'safe', } });
  await startRide(page);
  const s = await until(page, (q) => q.stats.hazardsMet >= 1, { ms: 20000, label: 'first hazard' });
  console.log(`first hazard in view at t=${s.t.toFixed(1)} s`); assert.ok(s.t <= 5.5, 'a real hazard within the first ~5 s');
  await page.waitForTimeout(300);
  const hints = (await page.evaluate(() => window.__mmgToasts)).filter((m) => m.startsWith('hint:')); console.log('hints: ' + JSON.stringify(hints)); assert.ok(hints.length >= 1);
  assert.deepStrictEqual(errors, []);
  console.log('ok opening hazard within 5 s and first-meeting hint');
  // drops: below the face the hillside is one unbroken fill (no ghost column from the lip or the foot of the face)
  for (const biome of ['alps', 'zurich', 'gorge', 'ghost']) { // 'ghost': a faint 2 px line drawn on purpose under an Alps drop must be found (sensitivity)
    const { page: pg, ctx: cx } = await openGame(b, 8530, { debug: { autopilot: 'safe', skip: 'fg', /* the foreground rocks are drawn over the hillside and are not what this checks */ ghostLine: biome === 'ghost', startBiome: biome === 'ghost' ? 'alps' : biome, patterns: { J: 'step', S: 'terrace', H: 'skip', B: 'cruise' } }, viewport: { width: 1280, height: 720 } });
    await startRide(pg);
    const r = await pg.evaluate(() => new Promise((res) => { const D = window.__mmgDebug; const t0 = performance.now();
      const tick = () => { const k = D.kickScreen(); const s = D.state();
        if (k && k.x > 300 && k.x < 1000 && k.y + k.drop + 80 < innerHeight && s.grounded && !s.crashed) { window.GAME_CONFIG.debug.freezeAt = s.t; return setTimeout(() => {
          const cv = document.querySelector('canvas'); const g = cv.getContext('2d'); const sc = cv.width / innerWidth;
          const xa = Math.round((k.x - 50) * sc); const wd = Math.round(110 * sc); const xs = []; for (let x = 0; x < wd; x++) xs.push((xa + x) / sc);
          const gy = D.groundScreen(xs); const top = Math.max(...gy) + 25; const y0 = Math.round(top * sc); const y1 = Math.min(cv.height - 2, Math.round((top + 110) * sc)); // only below the ride line everywhere in the window
          const rows = Math.max(1, y1 - y0); const d = g.getImageData(xa, y0, wd, rows).data; const col = [];
          // a vertical line: the same column stands out from its neighbours in (nearly) every row; a diagonal boundary only
          // crosses each column in a few rows. Per column: the 20th-percentile contrast over the rows
          const lum = (x, y) => { const o = (y * wd + x) * 4; return (d[o] + d[o + 1] + d[o + 2]) / 3; };
          for (let x = 0; x < wd; x++) { const e = []; for (let y = 0; y < rows; y += 2) { if (x < 3 || x >= wd - 3) { e.push(0); continue; } e.push(Math.abs(lum(x, y) - (lum(x - 3, y) + lum(x + 3, y)) / 2)); } e.sort((p, q) => p - q); col.push(e[Math.floor(e.length * 0.2)]); }
          let worst = 0; let at = -1; for (let x = 3; x < wd - 3; x++) { if (col[x] > worst) { worst = col[x]; at = x; } }
          res({ worst: +worst.toFixed(1), at: Math.round(at / sc + k.x - 50), rows, top: Math.round(top), mean: 0 }); }, 300); }
        if (performance.now() - t0 > 40000) return res(null); requestAnimationFrame(tick); }; tick(); }));
    console.log(`${biome} drop: ${r ? `largest vertical edge below the face ${r.worst} levels (x ${r.at}; ${r.rows} rows from y ${r.top}, mean ${r.mean})` : 'no drop came up'}`);
    if (biome === 'ghost') { if (!r || r.worst <= 3) bad2.push('the ghost-column check missed a drawn line: ' + JSON.stringify(r)); await cx.close(); continue; }
    if (!r) bad2.push(biome + ': no drop to check'); else if (r.worst > 3) bad2.push(`${biome}: vertical edge of ${r.worst} levels below a drop at x ${r.at}`);
    await cx.close();
  }
  // landmarks of one biome never overlap each other on screen, and each is fully in view at some point of a visit
  for (const [w, h] of [[1280, 720], [1612, 822], [390, 844]]) {
    const { page: pg, ctx: cx } = await openGame(b, 8530, { debug: {}, viewport: { width: w, height: h } }); await pg.waitForTimeout(2500);
    for (const biome of ['vienna', 'zurich', 'oslo', 'gorge', 'barcelona']) { const r = await pg.evaluate((bb) => window.__mmgDebug.landmarkCheck(bb), biome); if (r.worst > 0 || r.seen.some((v) => !v)) bad2.push(`${w}x${h} ${biome} landmarks: overlap ${r.worst} px, seen ${JSON.stringify(r.seen)}`); }
    await cx.close();
  }
  assert.deepStrictEqual(bad2, []);
  console.log('ok below every drop the hillside is one unbroken fill');
  // (round 26, part F) the posts of the big jumps' banner gates, flags, masts and distance boards, and the gate markers of
  // the slalom / aurora gates: every foot is at or under the snow line at its own x (they are drawn before the terrain, so
  // the snow edge covers the foot; no post stands in the air beside the lip or hangs over a drop). Read while they are in view
  { const seen = {}; const badPost = [];
    for (const [biome, pat, sd] of [['alps', 'megaRamp', 3000], ['oslo', 'skiHill', 3000], ['alps', 'slalomGates', 0], ['tundra', 'auroraGates', 0]]) {
      const { page: pg, ctx: cx, errors: er } = await openGame(b, 8530, { debug: { autopilot: 'safe', startBiome: biome, seed: 2, startDist: sd, timeScale: 2, patterns: { S: pat, H: 'skip', B: 'cruise', J: 'skip' } } });
      await startRide(pg); const got = new Map();
      for (let i = 0; i < 60 && got.size < 40; i++) { await pg.waitForTimeout(250); const ps = await pg.evaluate(() => { const D = window.__mmgDebug; return { W: innerWidth, H: innerHeight, posts: D.posts() }; });
        for (const q of ps.posts) { if (q.sx < 0 || q.sx > ps.W || q.sGy < 0 || q.sGy > ps.H) continue; /* in view */ got.set(q.kind + '@' + q.x, q); if (!(q.foot >= q.gy - 0.5) || !(q.sFoot >= q.sGy - 0.5) || !(q.top < q.gy - 20)) badPost.push(`${biome} ${pat}: ${JSON.stringify(q)}`); } }
      for (const q of got.values()) { const k = q.kind.replace(/^.*:/, ''); seen[biome + ' ' + k] = (seen[biome + ' ' + k] || 0) + 1; }
      if (!got.size) badPost.push(`${biome} ${pat}: no post came into view`); if (er.length) badPost.push(`${biome} ${pat} console: ${er[0]}`);
      await cx.close(); }
    console.log('posts seen in view: ' + Object.entries(seen).map(([k, v]) => `${k} ${v}`).join(', '));
    assert.deepStrictEqual([...new Set(badPost)].slice(0, 10), []);
    console.log('ok every banner-gate post, flag, mast, board and gate marker has its foot at or under the snow line at its own x'); }
  await b.close(); srv.close();
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
