// Round-10 screenshots: the Vienna art (offsets, palace, cathedral, the three hazards, a balustrade grind, reference
// side by side), drops in Zurich, Alps, birch and gorge with 3x crops, gaps in Zurich and Alps.
// Round-9 screenshots (gap and cliff edges with depth): one fall-in gap and one drop in Zurich, the Alps, the caverns
// and Oslo, a gorge in the gorge biome, a volcanic gap, a snow bridge, and a crop pair of a Zurich drop next to the
// two reference images (before / wanted). Same harness as shots10.js.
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
const REFS = { vienna: '07-vienna-imperial-winter-morning.jpg', birch: '06-silver-birch-forest.jpg', tundra: '05-aurora-tundra.jpg', caverns: '03-crystal-caverns.jpg', oslo: '04-oslo-frozen-harbour.jpg', zurich: '01-zurich-lakeside-blue-hour.jpg' };
const FLAT = { H: 'skip', S: 'skip', B: 'cruise' };
const GAP = (k) => `s.grounded && a.gaps[0] && a.gaps[0][0] === "${k}" && a.gaps[0][1] > 140 && a.gaps[0][1] < 420`;
const DROP = 's.grounded && a.kicks.some((k) => k > 120 && k < 380)';
const PLAN = [
  { name: 'sprite-riding', debug: { startBiome: 'alps', patterns: FLAT }, when: 's.grounded && !s.tuck && s.t > 2' },
  { name: 'sprite-tuck', debug: { startBiome: 'alps', patterns: { H: 'rocks', B: 'cruise' } }, when: 's.tuck && s.grounded && s.t > 2' },
  { name: 'sprite-mid-jump', debug: { startBiome: 'alps', patterns: { J: 'kicker', B: 'cruise', H: 'skip', S: 'skip' } }, when: 's.jumped && !s.grounded && s.airT > 0.2 && s.airT < 0.35' },
  { name: 'sprite-backflip', debug: { autopilot: true, startBiome: 'alps', patterns: { S: 'bigKicker', J: 'kicker' } }, when: '!s.grounded && s.rot > 2.4 && s.rot < 4' },
  { name: 'sprite-grind', debug: { startBiome: 'gorge', patterns: { L: 'kinkRail' } }, when: 's.att === "slopeRail" && s.t > 2' },
  { name: 'sprite-crash', debug: { autopilot: false, startBiome: 'alps', calm: 3, patterns: { H: 'rocks' } }, when: 's.crashed', allowCrash: true },
  { name: 'sprite-takeoff', debug: { startBiome: 'alps', patterns: { J: 'kicker', B: 'cruise', H: 'skip', S: 'skip' } }, when: 's.jumped && !s.grounded && s.airT > 0.005 && s.airT < 0.03' },
  { name: 'sprite-landing', debug: { startBiome: 'alps', patterns: { J: 'kicker', B: 'cruise', H: 'skip', S: 'skip' } }, when: 's.grounded && s.lastAirT > 0.4 && s.sinceLand < 0.04' },
  { name: 'riders-compare-a', tile: 0, debug: { startBiome: 'alps', calm: 12, patterns: FLAT }, when: 's.t > 3 && s.grounded && !s.tuck' },
  { name: 'riders-compare-b', tile: 10, debug: { startBiome: 'alps', calm: 12, patterns: FLAT }, when: 's.t > 3 && s.grounded && !s.tuck' },
  { name: 'riders-compare-c-fallback', tile: 8, debug: { startBiome: 'alps', calm: 12, patterns: FLAT }, when: 's.t > 3 && s.grounded && !s.tuck' },
  { name: 'menu-rider-confirm', menu: 'confirm' },
  { name: 'menu-game-over', menu: 'over' },
  { name: 'vienna-offset-1', debug: { startBiome: 'vienna', patterns: FLAT }, when: 's.t > 2.5' },
  { name: 'vienna-offset-2', debug: { startBiome: 'vienna', patterns: FLAT }, when: 's.t > 7.7' },
  { name: 'vienna-offset-3', debug: { startBiome: 'vienna', patterns: FLAT }, when: 's.t > 13.1' },
  { name: 'vienna-palace', debug: { startBiome: 'vienna', patterns: FLAT }, when: 's.landmarkX != null && s.landmarkX > W * 0.35 && s.landmarkX < W * 0.65 && s.landmarkDepth > 0.1' },
  { name: 'vienna-cathedral', debug: { startBiome: 'vienna', patterns: FLAT }, when: 's.cathedralX != null && s.cathedralX > W * 0.3 && s.cathedralX < W * 0.7' },
  { name: 'vienna-topiary-next-to-rider', debug: { startBiome: 'vienna', patterns: { H: 'topiary' } }, when: 'a.obs[0] && a.obs[0][0] === "topiary" && a.obs[0][1] > 150 && a.obs[0][1] < 420 && s.grounded && s.t > 1' },
  { name: 'vienna-fountain-next-to-rider', debug: { startBiome: 'vienna', patterns: { H: 'fountain' } }, when: 'a.obs[0] && a.obs[0][0] === "fountain" && a.obs[0][1] > 150 && a.obs[0][1] < 420 && s.grounded && s.t > 1' },
  { name: 'vienna-statue-next-to-rider', debug: { startBiome: 'vienna', patterns: { H: 'statue' } }, when: 'a.obs[0] && a.obs[0][0] === "statue" && a.obs[0][1] > 150 && a.obs[0][1] < 420 && s.grounded && s.t > 1' },
  { name: 'vienna-balustrade-grind', debug: { startBiome: 'vienna', patterns: { S: 'balustrade' } }, when: 's.att === "balustrade" && s.t > 1' },
  { name: 'vienna-reference-match', debug: { startBiome: 'vienna', calm: 12, patterns: FLAT }, when: 's.t > 3.5 && s.grounded && !s.blend.con', ref: 'vienna' },
  { name: 'zurich-drop', debug: { patterns: { S: 'terrace', H: 'skip', B: 'cruise' } }, when: DROP + ' && s.t > 1', crop3: true },
  { name: 'alps-drop', debug: { startBiome: 'alps', patterns: { J: 'step', H: 'skip', S: 'skip', B: 'cruise' } }, when: DROP, crop3: true },
  { name: 'birch-drop', debug: { startBiome: 'birch', patterns: { J: 'step', H: 'skip', S: 'skip', B: 'cruise' } }, when: DROP, crop3: true },
  { name: 'gorge-drop', debug: { startBiome: 'gorge', patterns: { J: 'step', H: 'skip', S: 'skip', B: 'cruise' } }, when: DROP, crop3: true },
  { name: 'zurich-gap', debug: { patterns: { H: 'quay', S: 'skip', B: 'cruise' } }, when: GAP('quay') + ' && s.t > 1' },
  { name: 'alps-gap', debug: { startBiome: 'alps', patterns: { H: 'crevasse', S: 'skip', B: 'cruise' } }, when: GAP('crevasse') }
];
(async () => {
  if (!process.env.NOBUILD) build(); fs.mkdirSync(SHOTS, { recursive: true });
  const srv = await start(8693); const b = await chromium.launch(); const missed = []; const errs = [];
  for (const size of SIZES) {
    if (process.argv[2] && process.argv[2] !== size) continue; const [w, h] = size.split('x').map(Number);
    for (const plan of PLAN) {
      if (process.env.ONLY && !plan.name.includes(process.env.ONLY)) continue;
      const dbg = Object.assign({ autopilot: 'safe', timeScale: 1 }, plan.debug || {}); const order = dbg.biomeOrder; delete dbg.biomeOrder; delete dbg.script;
      const { page, ctx, errors } = await openGame(b, 8693, { debug: dbg, viewport: { width: w, height: h }, touch: w < h, configPatch: plan.cfg || (order ? 'window.GAME_CONFIG.biomeOrder = ' + JSON.stringify(order) + ';' : '') });
      const out = path.join(SHOTS, `${size}-${plan.name}.png`);
      if (plan.title) { await page.waitForTimeout(1500); await page.screenshot({ path: out }); errs.push(...errors); await ctx.close(); continue; }
      if (plan.menu === 'confirm') { await page.click('#btnPlay'); await page.click('.tile >> nth=0'); await page.waitForTimeout(1200); await page.screenshot({ path: out }); errs.push(...errors); await ctx.close(); continue; }
      if (plan.menu === 'over') { await page.evaluate(() => { window.GAME_CONFIG.debug.autopilot = false; }); await startRide(page, 'Shooter', 0); await page.waitForFunction(() => window.__mmgDebug.state().screen === 'over', null, { timeout: 60000 }); await page.waitForTimeout(1500); await page.screenshot({ path: out }); errs.push(...errors); await ctx.close(); continue; }
      await startRide(page, 'Shooter', plan.tile != null ? plan.tile : 10);
      const ok = await page.evaluate(({ src, jumpAt }) => new Promise((res) => {
        const f = new Function('s', 'a', 'W', 'return (' + src + ');'); const D = window.__mmgDebug; const t0 = performance.now(); let lastAtt = null; let jumped = false;
        const key = (type) => window.dispatchEvent(new KeyboardEvent(type, { code: 'Space', key: ' ' }));
        const tick = () => {
          const s = D.state(); const a = D.ahead() || { obs: [], gaps: [], kicks: [] }; s.base = D.baseScale(); s.landmarkX = D.landmarkX ? D.landmarkX() : null; s.landmarkDepth = D.landmarkDepth ? D.landmarkDepth() : 0; s.cathedralX = D.landmarkX ? D.landmarkX(0.05) : null; if (s.att) lastAtt = s.att; s.lastAtt = lastAtt; if (!s.blend) s.blend = {};
          if (jumpAt && !jumped && s.t > jumpAt && s.grounded) { jumped = true; key('keydown'); setTimeout(() => key('keyup'), 60); }
          if (s.screen === 'over' && !/s.crashed/.test(src)) { document.getElementById('btnAgain').click(); }
          if (!s.grounded) { window.__air = s.airT; window.__landT = null; } else if (window.__landT == null) window.__landT = s.t; s.lastAirT = window.__air || 0; s.sinceLand = window.__landT == null ? 9 : s.t - window.__landT;
          if (s.screen === 'ride' && (!s.crashed || /s.crashed/.test(src)) && f(s, a, innerWidth)) { window.GAME_CONFIG.debug.freezeAt = s.t; return setTimeout(() => res(true), 250); }
          if (performance.now() - t0 > 120000) return res(false);
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }), { src: plan.when, jumpAt: plan.jumpAt || 0 });
      if (ok) {
        await page.screenshot({ path: out });
        if (plan.crop3) { try { execFileSync('python3', ['-I', path.join(__dirname, 'crop3.py'), path.join(SHOTS, `${size}-${plan.name}-crop3x.png`), out, JSON.stringify(await page.evaluate(() => window.__mmgDebug.kickScreen()))]); } catch (e) { console.log('crop3: ' + e.message.slice(0, 200)); } }
        if (plan.crop) { try { execFileSync('python3', ['-I', path.join(__dirname, 'edgecrop.py'), path.join(SHOTS, `${size}-edge-before-after.png`), out]); } catch (e) { console.log('crop: ' + e.message.slice(0, 200)); } }
        else if (plan.ref) { try { execFileSync('python3', ['-I', path.join(__dirname, 'sidebyside.py'), path.join(SHOTS, `${size}-${plan.ref}-reference-side-by-side.png`), path.resolve(__dirname, '..', 'art', 'reference', REFS[plan.ref]), out]); } catch (e) { /* PIL missing */ } }
      } else missed.push(size + ' ' + plan.name);
      errs.push(...errors); await ctx.close();
    }
  }
  console.log(missed.length ? 'missed: ' + missed.join(', ') : 'all shots taken'); console.log(errs.length ? 'ERRORS ' + errs.slice(0, 5).join('\n') : 'no console errors');
  await b.close(); srv.close();
})();
