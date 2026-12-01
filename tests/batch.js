// Batch statistics at 4x simulated speed: survival time, biomes reached, score mix and the fairness log
// (hazards met too late to react). Usage: node tests/batch.js <random|safe|auto|newcomer|skilled> <runs> [parallel]
// newcomer / skilled are human-like bots: perception delay, limited look-ahead, timing jitter, occasional misjudgment
const { chromium } = require('playwright'); const { start, openGame, startRide, st, build } = require('./lib');
const mode = process.argv[2] || 'safe'; const N = Number(process.argv[3] || 6); const PAR = Number(process.argv[4] || 3); const TS = 4; const CAP = Number(process.env.CAP || 300);
(async () => {
  if (!process.env.NOBUILD) build();
  const port = 8300 + Math.floor(Math.random() * 500); const srv = await start(port); const b = await chromium.launch(); const results = []; const errs = [];
  const debug = { noHz2: !!process.env.NOHZ2, timeScale: TS, autopilot: mode === 'auto' ? true : mode === 'safe' ? 'safe' : mode === 'tapper' ? 'tapper' : mode === 'braker' ? 'braker' : mode === 'crawler' ? 'crawler' : (mode === 'newcomer' || mode === 'skilled') ? mode : false };
  let next = 0;
  async function worker() {
    const { page, ctx, errors } = await openGame(b, port, { debug });
    await startRide(page, 'Batch'); let first = true;
    while (next < N) {
      next++;
      if (!first) await page.click('#btnAgain'); first = false;
      // random player: taps (sometimes holds) at random intervals
      if (mode === 'random') await page.evaluate((ts) => { const ev = (t) => window.dispatchEvent(new KeyboardEvent(t, { code: 'Space', key: ' ' })); const tap = () => { if (window.__mmgDebug.state().screen !== 'ride') return; ev('keydown'); const hold = Math.random() < 0.4 ? 80 + Math.random() * 450 : 50; setTimeout(() => ev('keyup'), hold / ts); window.__tapT = setTimeout(tap, (hold + 300 + Math.random() * 1500) / ts); }; clearTimeout(window.__tapT); window.__tapT = setTimeout(tap, 400 / ts); }, TS);
      let s; while (true) { await page.waitForTimeout(500); s = await st(page); if (s.crashed || s.screen !== 'ride' || s.t > CAP) break; }
      results.push({ metBy: (s.stats && s.stats.metBy) || {}, t: s.t, score: s.score, dist: s.distPts, tricks: s.tricks, hearts: s.heartPts, biomes: s.biomesDone + 1, kind: s.crashed ? s.kind : 'cap', last: s.pats.slice(-2).join(','), unfair: s.stats.unfair, met: s.stats.hazardsMet, ups: s.stats.upgrades, misses: s.stats.humanMisses || 0, info: s.crashed ? s.stats.crashInfo : null });
      if (s.screen === 'ride' && !s.crashed) { await page.keyboard.press('Escape'); await page.click('#btnQuit'); await page.click('#btnPlay'); await page.click('#btnRider'); await page.click('#btnStart'); first = true; }
      else await page.waitForFunction(() => window.__mmgDebug.state().screen === 'over', null, { timeout: 15000 });
    }
    errs.push(...errors); await ctx.close();
  }
  await Promise.all(Array.from({ length: PAR }, worker));
  const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : 0; }; const med = (a) => pct(a, 0.5);
  console.log(`== ${mode}: ${results.length} runs (cap ${CAP} s game time)`);
  for (const r of results) console.log(`t=${r.t.toFixed(1).padStart(6)}s score=${String(r.score).padStart(6)} dist=${r.dist} tricks=${r.tricks} hearts=${r.hearts} biomes=${r.biomes} end=${r.kind} [${r.last}] hazards=${r.met} unfair=${r.unfair.length}` + (r.info ? ' crash ' + JSON.stringify(r.info) : ''));
  const tot = results.reduce((a, r) => ({ m: a.m + r.dist, t: a.t + r.tricks, h: a.h + r.hearts }), { m: 0, t: 0, h: 0 }); const all = tot.m + tot.t + tot.h || 1;
  const ts = results.map((r) => r.t); console.log(`survival p10 ${pct(ts, 0.1).toFixed(1)} s, median ${med(ts).toFixed(1)} s, p90 ${pct(ts, 0.9).toFixed(1)} s, best ${Math.max(...ts).toFixed(1)} s; biomes p10/median/p90 ${pct(results.map((r) => r.biomes), 0.1)}/${med(results.map((r) => r.biomes))}/${pct(results.map((r) => r.biomes), 0.9)}`);
  console.log(`median survival ${med(results.map((r) => r.t)).toFixed(1)} s, median biomes ${med(results.map((r) => r.biomes))}, median score ${med(results.map((r) => r.score))}; score mix distance ${(100 * tot.m / all).toFixed(0)}% tricks ${(100 * tot.t / all).toFixed(0)}% hearts ${(100 * tot.h / all).toFixed(0)}%`);
  const unfair = results.flatMap((r) => r.unfair); const met = results.reduce((a, r) => a + r.met, 0);
  console.log(`fairness: ${unfair.length} unreactable hazards out of ${met} met` + (unfair.length ? '\n' + unfair.map((u) => JSON.stringify(u)).join('\n') : ''));
  const ends = {}; results.forEach((r) => { ends[r.kind] = (ends[r.kind] || 0) + 1; }); console.log('runs ended by: ' + JSON.stringify(ends));
  { const met = {}; const runsWith = {}; results.forEach((r) => { const mb = r.metBy || {}; for (const [k, n] of Object.entries(mb)) { met[k] = (met[k] || 0) + n; runsWith[k] = (runsWith[k] || 0) + 1; } }); // (round 23) what the runs met, by kind (giants and big jumps included)
    const keys = Object.keys(met).sort((a, b) => met[b] - met[a]); console.log('met (total / runs that met it): ' + keys.map((k) => `${k} ${met[k]}/${runsWith[k]}`).join(', ')); }
  if (errs.length) console.log('console errors: ' + errs.slice(0, 5).join(' | '));
  await b.close(); srv.close();
})();
