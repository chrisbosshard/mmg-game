// Round-7 screenshots at 1612x822, 1280x720 and 390x844: the title screen (one control scheme), the Zurich opening
// (three frames in the first 4 s), a rail kinking up into a launch, a rail -> rail transfer in the air, a gorge run,
// big air at the apex, a speed strip, the caverns loop run-up, dense late-game lines in three biomes, the Zurich -> Alps
// transition, the Alps art at three scroll offsets, an Alps boulder next to the rider, and reference 02 side by side
// with a matching Alps frame. Each scene is frozen in-page the moment its condition holds.
// Usage: SHOTS=dir node tests/shots9.js [WxH]   (ONLY=name-part to take a subset)
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');
const { start, openGame, startRide, build, SHOTS } = require('./lib');
const SIZES = ['1612x822', '1280x720', '390x844'];
const REF = path.resolve(__dirname, '..', 'art', 'reference', '02-high-alps-above-the-clouds.jpg');
const PLAN = [
  { name: 'title-screen', title: true },
  { name: 'zurich-opening-1', debug: {}, when: 's.t > 1.0' },
  { name: 'zurich-opening-2', debug: {}, when: 's.t > 2.3' },
  { name: 'zurich-opening-3', debug: {}, when: 's.t > 3.7' },
  { name: 'rail-kink-launch', debug: { startBiome: 'gorge', patterns: { L: 'kinkRail' } }, when: 's.att === "slopeRail" && s.attKink && s.t > 2' },
  { name: 'rail-transfer-air', debug: { startBiome: 'birch', patterns: { L: 'railTransfer' } }, when: '!s.grounded && !s.att && s.stats.grinds >= 1 && s.airT > 0.08 && s.airT < 0.3 && s.lastAtt === "slopeRail"' },
  { name: 'gorge-run', debug: { startBiome: 'volcanic', patterns: { L: 'gorgeRun' }, startDist: 5000 }, when: 'a.gaps.length >= 2 && a.gaps[0][1] > 150 && a.gaps[0][1] < 900 && a.gaps[1][1] < 3200 && s.grounded' },
  { name: 'big-air-apex', debug: { startBiome: 'alps', patterns: { A: 'bigKicker', H: 'rocks' }, timeScale: 0.5 }, when: '!s.grounded && !s.att && s.airT > 0.6 && s.airT < 0.9 && s.camS < 0.8 * s.base' },
  { name: 'speed-strip', debug: { startBiome: 'tundra', patterns: { B: 'boost', H: 'iceBlock' } }, when: 's.onBoost && s.t > 2' },
  { name: 'caverns-loop-run-up', debug: { startBiome: 'caverns' }, when: 's.loopIn != null && s.loopIn > 500 && s.loopIn < 1100 && s.grounded' },
  { name: 'late-line-vienna', debug: { startBiome: 'vienna', startDist: 12000 }, when: 's.t > 7 && a.obs.length >= 2 && a.obs[0][1] > 200 && a.obs[1][1] < 2200' },
  { name: 'late-line-gorge', debug: { startBiome: 'gorge', startDist: 12000 }, when: 's.t > 7 && (a.obs.length + a.gaps.length) >= 2 && s.grounded' },
  { name: 'late-line-oslo', debug: { startBiome: 'oslo', startDist: 12000 }, when: 's.t > 7 && (a.obs.length + a.gaps.length) >= 2 && s.grounded' },
  { name: 'transition-zurich-alps', debug: { timeScale: 2 }, when: 's.blend && s.blend.con === "ridge" && s.blend.A === "zurich" && Math.abs(s.blend.f - 0.5) < 0.1' },
  { name: 'alps-offset-1', debug: { startBiome: 'alps', patterns: { H: 'rocks', B: 'cruise' } }, when: 's.t > 2.5' },
  { name: 'alps-offset-2', debug: { startBiome: 'alps', patterns: { H: 'rocks', B: 'cruise' } }, when: 's.t > 7.7' },
  { name: 'alps-offset-3', debug: { startBiome: 'alps', patterns: { H: 'rocks', B: 'cruise' } }, when: 's.t > 13.1' },
  { name: 'alps-boulder-next-to-rider', debug: { startBiome: 'alps', patterns: { H: 'rocks' } }, when: 'a.obs[0] && a.obs[0][1] > 150 && a.obs[0][1] < 420 && s.grounded && s.t > 1' },
  { name: 'alps-reference-match', debug: { startBiome: 'alps', calm: 12, patterns: { H: 'rocks', B: 'cruise', J: 'crest' } }, when: 's.t > 3.5 && s.grounded && !s.blend.con && s.camS > 0.9 * s.base', ref: true }
];
(async () => {
  if (!process.env.NOBUILD) build(); fs.mkdirSync(SHOTS, { recursive: true });
  const srv = await start(8690); const b = await chromium.launch(); const missed = []; const errs = [];
  for (const size of SIZES) {
    if (process.argv[2] && process.argv[2] !== size) continue; const [w, h] = size.split('x').map(Number);
    for (const plan of PLAN) {
      if (process.env.ONLY && !plan.name.includes(process.env.ONLY)) continue;
      const { page, ctx, errors } = await openGame(b, 8690, { debug: Object.assign({ autopilot: 'safe', timeScale: 1 }, plan.debug || {}), viewport: { width: w, height: h }, touch: w < h });
      const out = path.join(SHOTS, `${size}-${plan.name}.png`);
      if (plan.title) { await page.waitForTimeout(1500); await page.screenshot({ path: out }); errs.push(...errors); await ctx.close(); continue; }
      await startRide(page, 'Shooter', 10);
      const ok = await page.evaluate((src) => new Promise((res) => {
        const f = new Function('s', 'a', 'return (' + src + ');'); const D = window.__mmgDebug; const t0 = performance.now(); let lastAtt = null;
        const tick = () => {
          const s = D.state(); const a = D.ahead() || { obs: [], gaps: [] }; s.base = D.baseScale(); if (s.att) lastAtt = s.att; s.lastAtt = lastAtt; if (!s.blend) s.blend = {};
          if (s.screen === 'over') { document.getElementById('btnAgain').click(); }
          if (s.screen === 'ride' && !s.crashed && f(s, a)) { window.GAME_CONFIG.debug.freezeAt = s.t; return setTimeout(() => res(true), 250); }
          if (performance.now() - t0 > 120000) return res(false);
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }), plan.when);
      if (ok) {
        await page.screenshot({ path: out });
        if (plan.ref) { try { execFileSync('python3', ['-I', path.join(__dirname, 'sidebyside.py'), path.join(SHOTS, `${size}-alps-reference-side-by-side.png`), REF, out]); } catch (e) { /* PIL missing */ } }
      } else missed.push(size + ' ' + plan.name);
      errs.push(...errors); await ctx.close();
    }
  }
  console.log(missed.length ? 'missed: ' + missed.join(', ') : 'all shots taken'); console.log(errs.length ? 'ERRORS ' + errs.slice(0, 5).join('\n') : 'no console errors');
  await b.close(); srv.close();
})();
