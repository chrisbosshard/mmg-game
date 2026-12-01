// Round-8 screenshots at 1612x822, 1280x720 and 390x844: the title-screen help line, the racing tuck, a plain jump at
// its apex at start and at late speed, a big air apex, a frontflip and a backflip mid-air, a kicker ridden with no input,
// a rail end dropped off with no input, the Alps -> next-biome transition mid-fade, a heart arc over a kicker before the
// take-off and mid-arc; the Crystal Caverns art (three scroll offsets, a crystal next to the rider, the cave mouth in
// and out, reference 03 side by side); the Zurich quay wall (two offsets, one with the bridge, a crop next to reference
// 01); the Oslo art (three offsets, the landmark, a bollard and an ice floe next to the rider, the bench grind,
// reference 04 side by side). Each scene is frozen in-page the moment its condition holds.
// Usage: SHOTS=dir node tests/shots10.js [WxH]   (ONLY=name-part to take a subset)
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');
const { start, openGame, startRide, build, SHOTS } = require('./lib');
const SIZES = ['1612x822', '1280x720', '390x844'];
const REFS = { caverns: '03-crystal-caverns.jpg', oslo: '04-oslo-frozen-harbour.jpg', zurich: '01-zurich-lakeside-blue-hour.jpg' };
const FLAT = { H: 'skip', S: 'skip', B: 'cruise' };
const PLAN = [
  { name: 'title-screen-help', title: true },
  { name: 'tuck-pose', debug: { startBiome: 'alps', patterns: { H: 'rocks', B: 'cruise' } }, when: 's.tuck && s.grounded && s.t > 2' },
  { name: 'jump-apex-start-speed', debug: { startBiome: 'alps', calm: 8, autopilot: false, script: 'jump' }, when: 's.jumped && !s.grounded && s.airT > 0.12 && Math.abs(s.vy) < 40', jumpAt: 2.5 },
  { name: 'jump-apex-late-speed', debug: { startBiome: 'alps', calm: 8, autopilot: false, startDist: 14000 }, when: 's.jumped && !s.grounded && s.airT > 0.12 && Math.abs(s.vy) < 40', jumpAt: 2.5 },
  { name: 'big-air-apex', debug: { startBiome: 'alps', patterns: { A: 'bigKicker', H: 'rocks' }, timeScale: 0.5 }, when: 's.jumped && !s.grounded && !s.att && s.airT > 0.35 && Math.abs(s.vy) < 60 && s.y0 - s.yTop > 120' },
  { name: 'frontflip-mid-air', debug: { autopilot: true, startBiome: 'alps', patterns: { S: 'bigKicker', J: 'kicker' } }, when: '!s.grounded && s.rotF > 2.4 && s.rotF < 4' },
  { name: 'backflip-mid-air', debug: { autopilot: true, startBiome: 'alps', patterns: { S: 'bigKicker', J: 'kicker' } }, when: '!s.grounded && s.rot > 2.4 && s.rot < 4' },
  { name: 'kicker-no-input', debug: { autopilot: false, startBiome: 'alps', calm: 6, patterns: { J: 'kicker', H: 'skip', S: 'skip', B: 'cruise' } }, when: '!s.grounded && !s.jumped && !s.att && s.airT > 0.12 && a.kicks.some((k) => k < -20 && k > -500)' },
  { name: 'rail-end-drop-no-input', debug: { autopilot: 'rails', startBiome: 'gorge', calm: 20, patterns: { L: 'kinkRail' } }, when: '!s.grounded && !s.att && s.lastAtt === "slopeRail" && s.airT > 0.1 && s.airT < 0.3' },
  { name: 'transition-alps-next', debug: { startBiome: 'alps', timeScale: 2 }, when: 's.blend && s.blend.A === "alps" && s.blend.B !== "alps" && Math.abs(s.blend.f - 0.5) < 0.1' },
  { name: 'heart-arc-before-takeoff', debug: { startBiome: 'alps', calm: 8, patterns: { J: 'kicker', B: 'cruise', H: 'skip', S: 'skip' } }, when: 's.grounded && a.kicks.some((k) => k > 120 && k < 420)' },
  { name: 'heart-arc-mid-arc', debug: { startBiome: 'alps', calm: 8, patterns: { J: 'kicker', B: 'cruise', H: 'skip', S: 'skip' } }, when: 's.jumped && !s.grounded && s.airT > 0.22 && s.airT < 0.34 && (s.stats.arcHearts || 0) >= 2' },
  // Crystal Caverns art
  { name: 'caverns-offset-1', debug: { startBiome: 'caverns', patterns: FLAT }, when: 's.t > 2.5' },
  { name: 'caverns-offset-2', debug: { startBiome: 'caverns', patterns: FLAT }, when: 's.t > 7.7' },
  { name: 'caverns-offset-3', debug: { startBiome: 'caverns', patterns: FLAT }, when: 's.t > 13.1' },
  { name: 'caverns-crystal-next-to-rider', debug: { startBiome: 'caverns', patterns: { H: 'crystal' } }, when: 'a.obs[0] && a.obs[0][0] === "crystal" && a.obs[0][1] > 150 && a.obs[0][1] < 420 && s.grounded && s.t > 1' },
  { name: 'caverns-mouth-in', debug: { biomeOrder: ['alps', 'caverns'], timeScale: 2 }, when: 's.blend && s.blend.B === "caverns" && s.blend.A !== "caverns" && s.blend.f > 0.3 && s.blend.f < 0.42' },
  { name: 'caverns-mouth-out', debug: { startBiome: 'caverns', timeScale: 2 }, when: 's.blend && s.blend.A === "caverns" && s.blend.B !== "caverns" && s.blend.f > 0.1 && s.blend.f < 0.2' },
  // Zurich quay wall
  { name: 'zurich-quay-bridge', debug: { patterns: FLAT }, when: 's.t > 0.6' },
  { name: 'zurich-quay-offset-1', debug: { patterns: FLAT }, when: 's.t > 4.5' },
  { name: 'zurich-quay-offset-2', debug: { patterns: FLAT }, when: 's.t > 9.5', ref: 'zurich', crop: true },
  // Oslo frozen harbour art
  { name: 'oslo-offset-1', debug: { startBiome: 'oslo', patterns: FLAT }, when: 's.t > 2.5' },
  { name: 'oslo-offset-2', debug: { startBiome: 'oslo', patterns: FLAT }, when: 's.t > 5.2' },
  { name: 'oslo-offset-3', debug: { startBiome: 'oslo', patterns: FLAT }, when: 's.t > 11.3' },
  { name: 'oslo-landmark', debug: { startBiome: 'oslo', patterns: FLAT }, when: 's.landmarkX != null && s.landmarkX > W * 0.3 && s.landmarkX < W * 0.7' },
  { name: 'oslo-bollard-next-to-rider', debug: { startBiome: 'oslo', patterns: { H: 'mooring' } }, when: 'a.obs[0] && a.obs[0][0] === "mooring" && a.obs[0][1] > 150 && a.obs[0][1] < 420 && s.grounded && s.t > 1' },
  { name: 'oslo-ice-floe-next-to-rider', debug: { startBiome: 'oslo', patterns: { H: 'floes' } }, when: 'a.gaps[0] && a.gaps[0][0] === "floe" && a.gaps[0][1] > 120 && a.gaps[0][1] < 420 && s.grounded && s.t > 1' },
  { name: 'oslo-bench-grind', debug: { startBiome: 'oslo', patterns: { L: 'quayLine' } }, when: 's.att === "bench" && s.t > 1' },
  { name: 'oslo-reference-match', debug: { startBiome: 'oslo', calm: 12, patterns: FLAT }, when: 's.t > 3.5 && s.grounded && !s.blend.con', ref: 'oslo' },
  { name: 'caverns-reference-match', debug: { startBiome: 'caverns', calm: 12, patterns: FLAT }, when: 's.t > 3.5 && s.grounded && !s.blend.con', ref: 'caverns' }
];
(async () => {
  if (!process.env.NOBUILD) build(); fs.mkdirSync(SHOTS, { recursive: true });
  const srv = await start(8691); const b = await chromium.launch(); const missed = []; const errs = [];
  for (const size of SIZES) {
    if (process.argv[2] && process.argv[2] !== size) continue; const [w, h] = size.split('x').map(Number);
    for (const plan of PLAN) {
      if (process.env.ONLY && !plan.name.includes(process.env.ONLY)) continue;
      const dbg = Object.assign({ autopilot: 'safe', timeScale: 1 }, plan.debug || {}); const order = dbg.biomeOrder; delete dbg.biomeOrder; delete dbg.script;
      const { page, ctx, errors } = await openGame(b, 8691, { debug: dbg, viewport: { width: w, height: h }, touch: w < h, configPatch: order ? 'window.GAME_CONFIG.biomeOrder = ' + JSON.stringify(order) + ';' : '' });
      const out = path.join(SHOTS, `${size}-${plan.name}.png`);
      if (plan.title) { await page.waitForTimeout(1500); await page.screenshot({ path: out }); errs.push(...errors); await ctx.close(); continue; }
      await startRide(page, 'Shooter', 10);
      const ok = await page.evaluate(({ src, jumpAt }) => new Promise((res) => {
        const f = new Function('s', 'a', 'W', 'return (' + src + ');'); const D = window.__mmgDebug; const t0 = performance.now(); let lastAtt = null; let jumped = false;
        const key = (type) => window.dispatchEvent(new KeyboardEvent(type, { code: 'Space', key: ' ' }));
        const tick = () => {
          const s = D.state(); const a = D.ahead() || { obs: [], gaps: [], kicks: [] }; s.base = D.baseScale(); s.landmarkX = D.landmarkX ? D.landmarkX() : null; if (s.att) lastAtt = s.att; s.lastAtt = lastAtt; if (!s.blend) s.blend = {};
          if (jumpAt && !jumped && s.t > jumpAt && s.grounded) { jumped = true; key('keydown'); setTimeout(() => key('keyup'), 60); }
          if (s.screen === 'over') { document.getElementById('btnAgain').click(); }
          if (s.screen === 'ride' && !s.crashed && f(s, a, innerWidth)) { window.GAME_CONFIG.debug.freezeAt = s.t; return setTimeout(() => res(true), 250); }
          if (performance.now() - t0 > 120000) return res(false);
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }), { src: plan.when, jumpAt: plan.jumpAt || 0 });
      if (ok) {
        await page.screenshot({ path: out });
        if (plan.crop) { try { execFileSync('python3', ['-I', path.join(__dirname, 'cropsbs.py'), path.join(SHOTS, `${size}-${plan.ref}-quay-crop-vs-reference.png`), path.resolve(__dirname, '..', 'art', 'reference', REFS[plan.ref]), out]); } catch (e) { /* PIL missing */ } }
        else if (plan.ref) { try { execFileSync('python3', ['-I', path.join(__dirname, 'sidebyside.py'), path.join(SHOTS, `${size}-${plan.ref}-reference-side-by-side.png`), path.resolve(__dirname, '..', 'art', 'reference', REFS[plan.ref]), out]); } catch (e) { /* PIL missing */ } }
      } else missed.push(size + ' ' + plan.name);
      errs.push(...errors); await ctx.close();
    }
  }
  console.log(missed.length ? 'missed: ' + missed.join(', ') : 'all shots taken'); console.log(errs.length ? 'ERRORS ' + errs.slice(0, 5).join('\n') : 'no console errors');
  await b.close(); srv.close();
})();
