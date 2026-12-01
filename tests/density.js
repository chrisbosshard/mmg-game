// Feature density and speed: perfect-bot (safe autopilot) runs sampled ~12x per game second.
// Moments: every air > 0.3 s (big air >= 1.2 s since round 10, was 1.5 s: big airs are kept <= 1.9 s; counted at take-off), catching a rail / ribbon / loop, entering a speed
// strip, a steam lift, a hazard passed; moments < 0.4 s apart count once. Quiet = not in the air, not on a rail, and no
// moment starting. Reports per biome: seconds per moment (biome time / moments), the longest quiet stretch; the big-air
// interval (mean and max); speeds (world px/s and on-screen px/s at 1280x720) at the start, mid-game and late.
// Usage: node tests/density.js [seconds] [runs]. Asserts the round-7 targets (round 8: the first 30 s of a run are
// reported as their own bucket and may be calmer, <= 2.0 s per moment; quiet stretches stay <= 3 s there too): <= 1.5 s per moment and no quiet stretch
// over 3 s in every biome visited for >= 12 s, big air every <= 10 s on average and never more than 15 s apart, and no
// unreactable hazard. GAME_ROOT=<dir> measures another build (NOASSERT=1 skips the assertions), VERBOSE=1 names the
// patterns around long quiet stretches.
const EARLY_T = 30; const EARLY = 'first 30 s'; const BIG_AIR = 1.2;
const { chromium } = require('playwright'); const assert = require('assert'); const { start, openGame, startRide, st, build } = require('./lib');
const SECS = Number(process.argv[2] || 240); const RUNS = Number(process.argv[3] || 2); const TS = 2;
(async () => {
  if (!process.env.NOBUILD && !process.env.GAME_ROOT) build();
  const port = 8800 + Math.floor(Math.random() * 100); const srv = await start(port); const b = await chromium.launch();
  const all = []; let unfair = 0; let met = 0; const ufl = []; const speeds = { start: [], mid: [], late: [] }; const screen = { start: [], mid: [], late: [] };
  async function one(seed) {
    const { page, ctx, errors } = await openGame(b, port, { debug: { autopilot: 'safe', timeScale: TS, seed } });
    await startRide(page, 'Density');
    await page.evaluate(() => {
      window.__smp = []; const D = window.__mmgDebug;
      window.__smpT = setInterval(() => { const s = D.state(); if (s.screen !== 'ride') return; window.__smp.push({ t: s.t, b: s.biome, g: s.grounded, a: s.att, air: s.airT, hp: s.stats.hazardsPassed || 0, bo: s.stats.boosts || 0, st: s.stats.steamLifts, v: s.speed, cs: s.camS, cr: s.crashed, x: s.x, uf: s.stats.unfair, hz: s.stats.hazardsMet }); }, 40);
    });
    let s; const t0 = Date.now();
    while (Date.now() - t0 < SECS * 1000 / TS + 60000) { await page.waitForTimeout(1000); s = await st(page); if (s.crashed || s.screen !== 'ride' || s.t > SECS) break; }
    const smp = await page.evaluate(() => { clearInterval(window.__smpT); return window.__smp; }); const patX = await page.evaluate(() => (window.__mmgDebug.patX ? window.__mmgDebug.patX() : []));
    await ctx.close();
    if (errors.length) console.log('console errors: ' + errors.slice(0, 3).join(' | '));
    const ev = []; const busy = []; let prev = null; let airMax = 0; let airStart = 0; let airX = 0; let rideE = null;
    for (const q of smp) {
      if (q.cr) break;
      if (prev) {
        const e = (k, t, x, t1) => ev.push({ t, t1: t1 == null ? t : t1, b: q.b, k, x });
        if (q.hp > prev.hp) e('hazard', q.t, q.x);
        if (q.bo > prev.bo) e('boost', q.t, q.x);
        if (q.st > prev.st) e('steam', q.t, q.x);
        if (q.a && !prev.a) { e('ride', q.t, q.x); rideE = ev[ev.length - 1]; }
        if (q.a && rideE) rideE.t1 = q.t;
        const inAir = !q.g && !q.a; const wasAir = !prev.g && !prev.a;
        if (inAir) { if (!wasAir) { airStart = q.t - (q.air || 0); airMax = 0; airX = prev.x; } airMax = Math.max(airMax, q.air || 0); }
        else if (wasAir && airMax >= 0.3) { ev.push({ t: airStart, t1: q.t, b: q.b, k: airMax >= BIG_AIR ? 'big' : 'air', air: airMax, x: airX }); }
      }
      const ph = q.t < 12 ? 'start' : q.t > 60 && q.t < 120 ? 'mid' : q.t > 180 ? 'late' : null;
      if (ph) { speeds[ph].push(q.v); screen[ph].push(q.v * q.cs); }
      prev = q;
    }
    const valid = smp.filter((q) => !q.cr); const last = valid[valid.length - 1];
    if (last) { unfair += last.uf.length; met += last.hz; ufl.push(...last.uf); }
    ev.sort((x, y) => x.t - y.t);
    // time spent per biome
    const bt = {}; for (let i = 1; i < valid.length; i++) { const k = valid[i].t < EARLY_T ? EARLY : valid[i].b; bt[k] = (bt[k] || 0) + valid[i].t - valid[i - 1].t; }
    return { ev, patX, bt, T: last ? last.t : 0, crashed: s && s.crashed, kind: s && s.kind };
  }
  for (let i = 0; i < RUNS; i++) { const r = await one(1000 + i * 77); all.push(r); console.log(`run ${i + 1}: ${r.T.toFixed(0)} s, ${r.ev.length} moments${r.crashed ? ', crashed (' + r.kind + ')' : ''}`); }
  const per = {}; const quiet = {}; const big = []; const bt = {}; const bigAt = [];
  for (const r of all) {
    r.ev.forEach((e) => { if (e.t < EARLY_T) e.b = EARLY; }); // the opening 30 s is judged on its own (round 8: may be calmer)
    for (const k in r.bt) bt[k] = (bt[k] || 0) + r.bt[k];
    let lastT = null; let lastEnd = null; let lastB = null; let lastBig = null; let lastX = 0; let lastX0 = 0;
    for (const e of r.ev) {
      if (e.k === 'big') { if (lastBig != null) { big.push(e.t - lastBig); bigAt.push({ gap: e.t - lastBig, x0: lastX0, x1: e.x, pats: r.patX.filter((p) => p[0] >= lastX0 - 1500 && p[0] <= e.x).map((p) => p[1]) }); } lastBig = e.t; lastX0 = e.x; }
      if (lastEnd != null && e.b === lastB && e.t > lastEnd) {
        (quiet[e.b] = quiet[e.b] || []).push(e.t - lastEnd);
        if (process.env.VERBOSE && e.t - lastEnd > 2.5) console.log(`quiet ${(e.t - lastEnd).toFixed(1)} s before t=${e.t.toFixed(1)} (${e.b}, ${e.k}) pats: ${r.patX.filter((q, i, A) => (A[i + 1] ? A[i + 1][0] : 1e9) > lastX && q[0] < e.x).map((q) => q[1]).join(' ')}`);
      }
      lastEnd = Math.max(lastEnd || 0, e.t1); lastB = e.b; lastX = e.x;
      if (lastT != null && e.t - lastT < 0.4) continue;
      per[e.b] = (per[e.b] || 0) + 1; lastT = e.t;
    }
  }
  const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1); const pct = (a, p) => { const q = [...a].sort((x, y) => x - y); return q.length ? q[Math.min(q.length - 1, Math.floor(q.length * p))] : 0; };
  console.log('== density (perfect bot)');
  const bad = [];
  for (const b0 of Object.keys(bt)) {
    const n = per[b0] || 0; const spm = bt[b0] / Math.max(1, n); const qq = quiet[b0] || [0]; const qm = Math.max(...qq);
    console.log(`${b0.padEnd(10)} ${bt[b0].toFixed(0).padStart(4)} s ridden, ${String(n).padStart(3)} moments: one every ${spm.toFixed(2)} s | quiet mean ${mean(qq).toFixed(2)} s, longest ${qm.toFixed(2)} s`);
    if (bt[b0] >= 12) { if (spm > (b0 === EARLY ? 2.0 : 1.5)) bad.push(`${b0}: a moment every ${spm.toFixed(2)} s`); if (qm > 3) bad.push(`${b0}: quiet ${qm.toFixed(2)} s`); }
  }
  const kinds = {}; all.forEach((r) => r.ev.forEach((e) => { kinds[e.k] = (kinds[e.k] || 0) + 1; })); console.log('moments: ' + JSON.stringify(kinds));
  const airs = all.flatMap((r) => r.ev.filter((e) => e.k === 'big').map((e) => e.air)); const bigMax = big.length ? Math.max(...big) : Infinity;
  console.log(`big air: ${airs.length}, interval mean ${mean(big).toFixed(1)} s, max ${bigMax.toFixed(1)} s, air time median ${pct(airs, 0.5).toFixed(2)} s, max ${airs.length ? Math.max(...airs).toFixed(2) : '-'} s`);
  for (const w of bigAt.sort((a, b2) => b2.gap - a.gap).slice(0, 3)) console.log(`long big-air gap ${w.gap.toFixed(1)} s between x ${Math.round(w.x0)} and ${Math.round(w.x1)}: ${w.pats.join(' > ')}`);
  for (const k of ['start', 'mid', 'late']) console.log(`speed ${k.padEnd(5)}: world median ${pct(speeds[k], 0.5).toFixed(0)} px/s (p90 ${pct(speeds[k], 0.9).toFixed(0)}), on screen median ${pct(screen[k], 0.5).toFixed(0)} px/s`);
  console.log(`fairness: ${unfair} unreactable of ${met} hazards` + (ufl.length ? '\n' + ufl.map((u) => JSON.stringify(u)).join('\n') : ''));
  await b.close(); srv.close();
  if (!process.env.NOASSERT) {
    assert.ok(!bad.length, bad.join('; ')); assert.ok(big.length >= 3 && mean(big) <= 10, 'big air interval ' + mean(big).toFixed(1)); assert.ok(bigMax <= 15, 'big air gap ' + bigMax.toFixed(1));
    assert.strictEqual(unfair, 0, 'unreactable hazards');
    console.log('density OK');
  }
})().catch((e) => { console.error(e); process.exit(1); });
