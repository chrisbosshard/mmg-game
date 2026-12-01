// Round-19 camera test. Records the camera scale and the rider's screen position every frame over bot runs in every scene
// and on every structure and set piece (forced), at 1280x720 and 390x844, and checks the camera rules:
//   zoom-out at most ~10 % of scale per second, zoom-in at most ~6 % per second (measured over 0.2 s of game time);
//   no zoom reversal twice within 2.5 s; an ordinary jump (air under 0.95 s, not a launch, structure or loop) changes the
//   scale by under 2 %; the rider's middle stays between 15 % and 80 % of the screen height; the landing spot is on screen
//   0.5 s before touchdown; (round 22) across the width the rider sits at 22-38 % while riding (20-42 % anywhere outside
//   the loop). Usage: node tests/camera.js [WxH] [filter]   (NOASSERT=1 only reports)
const { chromium } = require('playwright'); const assert = require('assert'); const { start, openGame, startRide, build } = require('./lib');
const SIZES = process.argv[2] && /x/.test(process.argv[2]) ? [process.argv[2]] : ['1280x720', '1612x822', '390x844']; const only = process.argv.find((a, i) => i >= 2 && !/^\d+x\d+$/.test(a)) || '';
const SCENES = ['zurich', 'alps', 'caverns', 'oslo', 'tundra', 'birch', 'vienna', 'gorge', 'barcelona', 'volcanic'];
const PIECES = [['alps', 'chairlift'], ['zurich', 'rooftops'], ['caverns', 'iceArch'], ['oslo', 'skiHill'], ['tundra', 'icebound'], ['birch', 'walkway'], ['vienna', 'glasshouse'], ['gorge', 'trestle'], ['barcelona', 'aqueduct'], ['volcanic', 'pipeline'], ['alps', 'megaRamp'], ['barcelona', 'awnings'], ['birch', 'firTops'], ['gorge', 'wallRide'], ['tundra', 'iceBridge'], ['caverns', 'iceTube']].concat(JSON.parse(process.env.PIECES || '[]'));
const RUNS = SCENES.map((b) => ({ name: b, debug: { startBiome: b } })).concat(PIECES.map(([b, id]) => ({ name: b + ' ' + id, debug: { startBiome: b, patterns: { S: id } } })))
  .concat(['giantX', 'giantC'].map((k) => ({ name: 'alps ' + k, debug: { startBiome: 'alps', startDist: 6000, calm: 8, hz2Hard: true, patterns: { H: k, S: 'skip', B: 'cruise' } } }))); // (round 23) the giant rollers: a crossing, a chase
const SECS = Number(process.env.SECS || 34);
function analyse(fr) {
  const out = { outMax: 0, inMax: 0, flips: 0, flipViol: 0, ordMax: 0, ordN: 0, yLo: 1, yHi: 0, landMiss: 0, lands: 0, worst: {},
    fLo: 1, fHi: 0, head: 9, gsMax: 0, rideV: 0, relV: 0, relA: 0, absA: 0, vRev: 0, vRevViol: 0, ordTravel: 0, leadMin: 9 };
  let i0 = 0; let dir = 0; let lastFlip = -99;
  for (let i = 1; i < fr.length; i++) {
    while (fr[i].t - fr[i0].t > 0.2) i0++;
    const a = fr[i0]; const b = fr[i]; const dt = b.t - a.t; if (dt < 0.15 || a.cr || b.cr || a.t < 0.5) continue; // (the first 0.5 s: the camera settles on the run)
    const r = Math.log(b.s / a.s) / dt; if (-r > out.outMax) { out.outMax = -r; out.worst.out = b.t; } if (r > out.inMax) { out.inMax = r; out.worst.in = b.t; }
    const d = r > 0.012 ? 1 : r < -0.012 ? -1 : 0; if (d && d !== dir) { if (dir) { out.flips++; if (b.t - lastFlip < 2.5) { out.flipViol++; out.worst.flip = b.t; } lastFlip = b.t; } dir = d; }
  }
  const F = (q) => (q.H / 2 + (q.ry - 35 - q.y) * q.s) / q.H; // the rider's middle, share of the view height from the top
  const FX = (q) => (q.W / 2 + (q.rx - q.x) * q.s) / q.W; // (round 22) the rider across the width, share from the left
  out.xLo = 1; out.xHi = 0; out.xAllLo = 1; out.xAllHi = 0;
  const landT = []; for (let k2 = 1; k2 < fr.length; k2++) if ((fr[k2].g || fr[k2].att) && !(fr[k2 - 1].g || fr[k2 - 1].att) && !fr[k2].cr) landT.push(fr[k2].t); const settling = (q) => landT.some((t) => q.t >= t && q.t - t < 1.0); // (round 23) the second after a landing: the camera comes back from a landing pan
  out.xAirLo = 1; for (const q of fr) { if (q.cr || q.t < 1.0 || q.loop || q.loopNear || q.chase) continue; const x = FX(q); if (!(q.g || q.att) || q.lp) { if (x < out.xAirLo) { out.xAirLo = x; out.worst.xAirLo = q.t; } continue; } /* (round 23) in the air the landing comes first: the rider may pan further left */ if (settling(q)) continue; if (x < out.xAllLo) { out.xAllLo = x; out.worst.xAllLo = q.t; } if (x > out.xAllHi) out.xAllHi = x; if ((q.g || q.att) && !q.st && !q.big && !q.chase) { if (x < out.xLo) { out.xLo = x; out.worst.xLo = q.t; } if (x > out.xHi) { out.xHi = x; out.worst.xHi = q.t; } } }
  const riding = (q) => (q.g || q.att) && !q.cr;
  // take-offs into a real flight (air over 0.6 s): the second before them is the anticipation's (ground share exempt)
  const flights = []; const landsAt = []; { let k = 0; while (k < fr.length) { if (fr[k].g || fr[k].att || fr[k].cr) { k++; continue; } const s0 = k; let m = 0; while (k < fr.length && !fr[k].g && !fr[k].att && !fr[k].cr) { m = Math.max(m, fr[k].air); k++; } if (m > 0.6) { flights.push(fr[s0].t); if (k < fr.length) landsAt.push(fr[k].t); } } }
  let vDir = 0; let vFlipT = -99;
  for (let i = 0; i < fr.length; i++) {
    const q = fr[i]; if (q.cr || q.t < 0.5) continue; const f = F(q);
    if (f < out.fLo) { out.fLo = f; out.worst.fLo = q.t; } if (f > out.fHi) { out.fHi = f; out.worst.fHi = q.t; }
    const head = (q.H / 2 + (q.ry - 70 - q.y) * q.s) / (70 * q.s); if (head < out.head) { out.head = head; out.worst.head = q.t; } // free space above the head, in rider heights on screen
    if (riding(q) && !q.loop && !(q.dbgF && q.dbgF.ant > 0) && !flights.some((t) => t > q.t && t - q.t < 1.0) && !landsAt.some((t) => q.t >= t && q.t - t < 1.0)) { /* (round 23) nor while the camera anticipates a drop ahead (it shows the drop on purpose) */ /* (not in the loop: the rider rides its inside, there is no snow under him) */ /* (the second before a take-off into a real flight is the anticipation's, the second after its landing the settle's) */ const gs = 1 - (q.H / 2 + (q.ry - q.y) * q.s) / q.H; if (gs > out.gsMax) { out.gsMax = gs; out.worst.gs = q.t; } }
    if (q.vy != null && q.refV != null) { const rv = (q.vy - q.refV) * q.s / q.H; if (Math.abs(rv) > out.relV) { out.relV = Math.abs(rv); out.worst.relV = q.t; }
      const vd = rv > 0.1 ? 1 : rv < -0.1 ? -1 : 0; /* a visible pan: over 0.1 view heights per second */ if (vd && vd !== vDir) { if (vDir) { out.vRev++; if (q.t - vFlipT < 1.5) { out.vRevViol++; out.worst.vRev = q.t; } vFlipT = q.t; } vDir = vd; } }
  }
  for (let i = 1; i < fr.length; i++) { // rates over ~0.1 s
    let j = i; while (j > 0 && fr[i].t - fr[j].t < 0.1) j--; const a = fr[j]; const b = fr[i]; const dt = b.t - a.t; if (dt < 0.08 || a.cr || b.cr || a.t < 0.5) continue;
    if (riding(a) && riding(b) && !(a.loop || b.loop)) { const v2 = Math.abs(F(b) - F(a)) / dt; if (v2 > out.rideV) { out.rideV = v2; out.worst.rideV = b.t; } }
    if (a.vy != null && b.vy != null && a.refV != null && b.refV != null) { const ra = Math.abs((b.vy - b.refV) - (a.vy - a.refV)) / dt * b.s / b.H; if (ra > out.relA) { out.relA = ra; out.worst.relA = b.t; } }
    let k = j; while (k > 0 && a.t - fr[k].t < 0.1) k--; const z = fr[k]; const dt2 = a.t - z.t; if (dt2 > 0.08 && !z.cr && z.t >= 0.5) { const va = (a.y - z.y) / dt2; const vb = (b.y - a.y) / dt; const aa = Math.abs(vb - va) / ((dt + dt2) / 2) * b.s / b.H; if (aa > out.absA) { out.absA = aa; out.worst.absA = b.t; } }
  }
  // air episodes: ordinary ones keep the scale and the frame nearly still; every landing is on screen 0.5 s before touchdown
  let k = 0; while (k < fr.length) {
    if (fr[k].g || fr[k].att || fr[k].cr) { k++; continue; } const s0 = k; let maxAir = 0; let st = fr[k].st; let lp = fr[k].loop; let bg = fr[k].big;
    while (k < fr.length && !fr[k].g && !fr[k].att && !fr[k].cr) { maxAir = Math.max(maxAir, fr[k].air); st = st || fr[k].st; bg = bg || fr[k].big; k++; }
    if (k >= fr.length || fr[k].cr) break; const land = fr[k]; const prev = s0 > 0 ? fr[s0 - 1] : null; if (prev && (prev.att || prev.st)) st = true;
    if (maxAir < 0.95 && maxAir > 0.25 && !st && !lp && !bg) { /* a jump inside a big feature's approach or hold is the feature's */ let lo = Infinity; let hi = 0; for (let j = s0; j <= k; j++) { lo = Math.min(lo, fr[j].s); hi = Math.max(hi, fr[j].s); } const ch = (hi - lo) / hi; out.ordN++; if (ch > out.ordMax) { out.ordMax = ch; out.worst.ord = fr[s0].t; }
      const A = fr[Math.max(0, s0 - 1)]; let tr = 0; for (let j = s0; j <= k; j++) { const u = (fr[j].t - A.t) / Math.max(1e-6, land.t - A.t); const ly = A.y + u * (land.y - A.y); tr = Math.max(tr, Math.abs(fr[j].y - ly) * fr[j].s / fr[j].H); } if (tr > out.ordTravel) { out.ordTravel = tr; out.worst.ordTravel = fr[s0].t; } }
    if (maxAir > 0.6) { let j = k; while (j > 0 && fr[j].t > land.t - 0.5) j--; const c = fr[j]; const X = c.W / 2 + (land.rx - c.x) * c.s; const Y = c.H / 2 + (land.ry - c.y) * c.s; out.lands++; if (X < -10 || X > c.W + 10 || Y < -10 || Y > c.H + 10) { if (F(c) <= 0.38) { out.landLate = (out.landLate || 0) + 1; } else { out.landMiss++; out.worst.land = land.t; } } /* a landing seen later because the rider is already at the top of its band (round 20 rule: the rider wins) counts apart */
      let e = k; while (e > s0) { const q = fr[e - 1]; const X2 = q.W / 2 + (land.rx - q.x) * q.s; const Y2 = q.H / 2 + (land.ry - q.y) * q.s; if (X2 < -10 || X2 > q.W + 10 || Y2 < -10 || Y2 > q.H + 10) break; e--; } const lead = land.t - fr[e].t; if (lead < out.leadMin) { out.leadMin = lead; out.worst.lead = land.t; } }
  }
  if (process.env.EVENTS) { out.events = []; let cur = null; for (const q of fr) { if (q.cr || q.t < 0.5) continue; const f = F(q); const gs = 1 - (q.H / 2 + (q.ry - q.y) * q.s) / q.H; const ex = flights.some((t) => t > q.t && t - q.t < 1.0) || landsAt.some((t) => q.t >= t && q.t - t < 1.0);
    const bad = f < 0.305 ? 'top' : f > 0.675 ? 'bottom' : riding(q) && !q.loop && !ex && gs > 0.4 ? 'ground' : null; const ctx = (q.loop ? 'loop' : q.st ? 'struct' : q.big ? 'big' : '') + (q.g ? ' G' : q.att ? ' A' : ' air');
    if (bad && cur && cur.bad === bad && q.t - cur.t1 < 0.2) { cur.t1 = q.t; } else if (bad) { cur = { bad, t0: q.t, t1: q.t, ctx }; out.events.push(cur); } } }
  return out;
}
(async () => {
  if (!process.env.NOBUILD) build(); const port = 8730 + Math.floor(Math.random() * 60); const srv = await start(port); const b = await chromium.launch(); const rows = []; const errs = [];
  const jobs = []; for (const size of SIZES) for (const r of RUNS) if (!only || r.name.includes(only)) jobs.push({ size, r });
  let next = 0; async function worker() {
    while (next < jobs.length) { const { size, r } = jobs[next++]; const [w, h] = size.split('x').map(Number);
      const { page, ctx, errors } = await openGame(b, port, { debug: Object.assign({ autopilot: 'safe', timeScale: 2, seed: 1 + [...r.name].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 99991, 7) }, r.debug), viewport: { width: w, height: h }, touch: w < h }); await startRide(page);
      const fr = await page.evaluate((secs) => new Promise((res) => { const D = window.__mmgDebug; const out = []; const t0 = performance.now(); const tick = () => { const c = D.cam(); if (c && c.scr) { out.push(c); if (c.t > secs || c.cr) return res(out); } if (performance.now() - t0 > 90000) return res(out); requestAnimationFrame(tick); }; tick(); }), SECS);
      const a = analyse(fr); if (process.env.DUMP && r.name === process.env.DUMP && size === SIZES[0]) for (const k of ['flip', 'land', 'ord']) if (a.worst[k] != null) { console.log('--- ' + k + ' at ' + a.worst[k].toFixed(2)); for (const q of fr) if (Math.abs(q.t - a.worst[k]) < 1.6) console.log([q.t.toFixed(2), q.s.toFixed(4), Math.round(q.rx), Math.round(q.ry), q.g ? 'G' : q.att ? 'A' : 'air', q.air.toFixed(2), q.big ? 'big' : '', Math.round((q.ry - q.y) * q.s + q.H / 2), Math.round((q.rx - q.x) * q.s + q.W / 2)].join(' ')); }
      if (process.env.DUMPFAIL && (a.flipViol || a.landMiss)) { const fs = require('fs'); const tt = [a.worst.flip, a.worst.land].filter((q) => q != null); fs.writeFileSync(process.env.DUMPFAIL + '/' + size + '-' + r.name.replace(/ /g, '_') + '.json', JSON.stringify({ worst: a.worst, frames: fr.filter((q) => tt.some((t0) => Math.abs(q.t - t0) < 3)) })); } // (round 20) the frames around a failure, for diagnosis
      if (a.events) for (const e of a.events) console.log('EVENT', size, r.name, e.bad, e.t0.toFixed(2), (e.t1 - e.t0).toFixed(2), e.ctx);
      rows.push(Object.assign({ size, name: r.name, frames: fr.length, t: fr.length ? +fr[fr.length - 1].t.toFixed(1) : 0 }, a)); errs.push(...errors); await ctx.close(); } }
  await Promise.all([worker(), worker(), worker()]);
  rows.sort((p, q) => (p.size + p.name).localeCompare(q.size + q.name)); const fmt = (v) => (v * 100).toFixed(1) + '%';
  const p1 = (v) => (v * 100).toFixed(1) + '%'; const n2 = (v) => v.toFixed(2);
  for (const r of rows) console.log(`${r.size} ${r.name.padEnd(22)} across ${p1(r.xLo)}-${p1(r.xHi)} (${r.worst.xLo != null ? r.worst.xLo.toFixed(1) : '-'}/${r.worst.xHi != null ? r.worst.xHi.toFixed(1) : '-'} s) all ${p1(r.xAllLo)}-${p1(r.xAllHi)} | zoom out ${fmt(r.outMax)}/s in ${fmt(r.inMax)}/s rev ${r.flipViol} | rider ${p1(r.fLo)}-${p1(r.fHi)} head ${n2(r.head)} rh | ground ${p1(r.gsMax)} | rideV ${n2(r.rideV)} relV ${n2(r.relV)} relA ${n2(r.relA)} absA ${n2(r.absA)} H/s(2) | vrev ${r.vRevViol} | ord ${r.ordN} zoom ${fmt(r.ordMax)} travel ${p1(r.ordTravel)} | land ${r.lands} off ${r.landMiss} lead ${r.leadMin < 9 ? n2(r.leadMin) : '-'} s  ${JSON.stringify(r.worst)}`);
  const M = (k) => Math.max(...rows.map((r) => r[k])); const m = (k) => Math.min(...rows.map((r) => r[k])); const S = (k) => rows.reduce((s, r) => s + r[k], 0);
  console.log(`ALL: zoom-out max ${fmt(M('outMax'))}/s, zoom-in max ${fmt(M('inMax'))}/s, zoom reversal pairs within 2.5 s ${S('flipViol')}, ordinary jumps ${S('ordN')} max scale change ${fmt(M('ordMax'))}, landings off-screen 0.5 s before ${S('landMiss')} of ${S('lands')} (and ${rows.reduce((a2, r) => a2 + (r.landLate || 0), 0)} seen later with the rider at the top of its band)`);
  console.log(`ALL across: rider while riding ${p1(m('xLo'))}-${p1(M('xHi'))} of the width (band 22-38 %), anywhere on the snow outside a loop's frame ${p1(m('xAllLo'))}-${p1(M('xAllHi'))}, in the air from ${p1(m('xAirLo'))}`);
  console.log(`ALL pan: rider middle ${p1(m('fLo'))}-${p1(M('fHi'))}, space above the head min ${n2(m('head'))} rider heights, ground below the rider while riding max ${p1(M('gsMax'))}, rider on-screen speed while riding max ${n2(M('rideV'))} H/s, camera speed vs its reference max ${n2(M('relV'))} H/s, its acceleration max ${n2(M('relA'))} H/s2, camera acceleration (absolute) max ${n2(M('absA'))} H/s2, vertical pan reversal pairs within 1.5 s ${S('vRevViol')}, ordinary-jump camera travel max ${p1(M('ordTravel'))}, landing spot on screen from at least ${n2(m('leadMin'))} s before touchdown`);
  const per = {}; for (const r of rows) { const sc = r.name.split(' ')[0]; const q = per[sc] || (per[sc] = { fLo: 1, fHi: 0, gs: 0, rel: 0, tr: 0, lead: 9 }); q.fLo = Math.min(q.fLo, r.fLo); q.fHi = Math.max(q.fHi, r.fHi); q.gs = Math.max(q.gs, r.gsMax); q.rel = Math.max(q.rel, r.relV); q.tr = Math.max(q.tr, r.ordTravel); q.lead = Math.min(q.lead, r.leadMin); }
  for (const [sc, q] of Object.entries(per)) console.log(`scene ${sc.padEnd(10)} rider ${p1(q.fLo)}-${p1(q.fHi)} ground ${p1(q.gs)} relV ${n2(q.rel)} ord travel ${p1(q.tr)} landing lead ${q.lead < 9 ? n2(q.lead) : '-'} s`);
  if (errs.length) console.log('console errors: ' + errs.slice(0, 3).join(' | '));
  if (!process.env.NOASSERT) {
    assert.ok(M('outMax') <= 0.105, 'zoom-out rate'); assert.ok(M('inMax') <= 0.065, 'zoom-in rate'); assert.strictEqual(S('flipViol'), 0, 'zoom reversals'); assert.ok(M('ordMax') < 0.02, 'ordinary jump zoom'); assert.strictEqual(S('landMiss'), 0, 'landing in view');
    assert.ok(m('fLo') >= 0.3 && M('fHi') <= 0.68, 'rider band 30-68 %'); assert.ok(m('head') >= 1, 'a rider height above the head'); assert.ok(M('gsMax') <= 0.4, 'ground below the rider while riding');
    assert.ok(M('relV') <= 0.45 + 1e-3, 'camera speed vs its reference'); assert.ok(M('relA') <= 1.2 + 0.01, 'camera acceleration vs its reference'); assert.strictEqual(S('vRevViol'), 0, 'vertical pan reversals'); assert.ok(M('ordTravel') < 0.06, 'ordinary-jump camera travel');
    assert.ok(m('xLo') >= 0.22 - 1e-3 && M('xHi') <= 0.38 + 1e-3, 'rider across the width 22-38 % while riding'); assert.ok(m('xAllLo') >= 0.2 - 1e-3 && M('xAllHi') <= 0.42 + 1e-3, 'rider across the width 20-42 % on the snow outside the loop'); assert.ok(m('xAirLo') >= 0.06 - 1e-3, 'rider across the width >= 6 % in the air (a landing pan)');
    assert.deepStrictEqual(errs, []); console.log('camera OK'); }
  await b.close(); srv.close();
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
