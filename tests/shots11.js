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
const REFS = { birch: '06-silver-birch-forest.jpg', tundra: '05-aurora-tundra.jpg', caverns: '03-crystal-caverns.jpg', oslo: '04-oslo-frozen-harbour.jpg', zurich: '01-zurich-lakeside-blue-hour.jpg' };
const FLAT = { H: 'skip', S: 'skip', B: 'cruise' };
const GAP = (k) => `s.grounded && a.gaps[0] && a.gaps[0][0] === "${k}" && a.gaps[0][1] > 140 && a.gaps[0][1] < 420`;
const DROP = 's.grounded && a.kicks.some((k) => k > 120 && k < 380)';
const PLAN = [
  { name: 'zurich-gap', debug: { patterns: { H: 'quay', S: 'skip', B: 'cruise' } }, when: GAP('quay') + ' && s.t > 1' },
  { name: 'zurich-drop', debug: { patterns: { S: 'terrace', H: 'skip', B: 'cruise' } }, when: DROP + ' && s.t > 1', crop: 'edge' },
  { name: 'alps-gap', debug: { startBiome: 'alps', patterns: { H: 'crevasse', S: 'skip', B: 'cruise' } }, when: GAP('crevasse') },
  { name: 'alps-drop', debug: { startBiome: 'alps', patterns: { J: 'step', H: 'skip', S: 'skip', B: 'cruise' } }, when: DROP },
  { name: 'caverns-gap', debug: { startBiome: 'caverns', patterns: { H: 'crevasse', S: 'skip', B: 'cruise' } }, when: GAP('crevasse') + ' && s.t > 1' },
  { name: 'caverns-drop', debug: { startBiome: 'caverns', patterns: { J: 'step', H: 'skip', S: 'skip', B: 'cruise' } }, when: DROP },
  { name: 'oslo-gap', debug: { startBiome: 'oslo', patterns: { H: 'jetty', S: 'skip', B: 'cruise' } }, when: GAP('jetty') },
  { name: 'oslo-drop', debug: { startBiome: 'oslo', patterns: { L: 'quayLine' } }, when: DROP },
  { name: 'gorge-canyon', debug: { startBiome: 'gorge', patterns: { H: 'canyon', S: 'skip', B: 'cruise' } }, when: GAP('canyon') },
  { name: 'volcanic-gap', debug: { startBiome: 'volcanic', patterns: { H: 'lavaCrack', S: 'skip', B: 'cruise' } }, when: GAP('lava') },
  { name: 'tundra-offset-1', debug: { startBiome: 'tundra', patterns: { H: 'skip', S: 'skip', B: 'cruise' } }, when: 's.t > 2.5' },
  { name: 'tundra-offset-2', debug: { startBiome: 'tundra', patterns: { H: 'skip', S: 'skip', B: 'cruise' } }, when: 's.t > 7.7' },
  { name: 'tundra-offset-3', debug: { startBiome: 'tundra', patterns: { H: 'skip', S: 'skip', B: 'cruise' } }, when: 's.t > 13.1' },
  { name: 'tundra-ice-block-next-to-rider', debug: { startBiome: 'tundra', patterns: { H: 'iceBlock' } }, when: 'a.obs[0] && a.obs[0][0] === "iceblock" && a.obs[0][1] > 150 && a.obs[0][1] < 420 && s.grounded && s.t > 1' },
  { name: 'tundra-transition-out', debug: { startBiome: 'tundra', timeScale: 2 }, when: 's.blend && s.blend.A === "tundra" && s.blend.B !== "tundra" && Math.abs(s.blend.f - 0.5) < 0.1' },
  { name: 'tundra-reference-match', debug: { startBiome: 'tundra', calm: 12, patterns: { H: 'skip', S: 'skip', B: 'cruise' } }, when: 's.t > 3.5 && s.grounded && !s.blend.con', ref: 'tundra' },
  { name: 'birch-offset-1', debug: { startBiome: 'birch', patterns: { H: 'skip', S: 'skip', B: 'cruise' } }, when: 's.t > 2.5' },
  { name: 'birch-offset-2', debug: { startBiome: 'birch', patterns: { H: 'skip', S: 'skip', B: 'cruise' } }, when: 's.t > 7.7' },
  { name: 'birch-offset-3', debug: { startBiome: 'birch', patterns: { H: 'skip', S: 'skip', B: 'cruise' } }, when: 's.t > 13.1' },
  { name: 'birch-stump-next-to-rider', debug: { startBiome: 'birch', patterns: { H: 'stump' } }, when: 'a.obs[0] && a.obs[0][0] === "stump" && a.obs[0][1] > 150 && a.obs[0][1] < 420 && s.grounded && s.t > 1' },
  { name: 'birch-stream-gap', debug: { startBiome: 'birch', patterns: { H: 'stream', S: 'skip', B: 'cruise' } }, when: GAP('stream') },
  { name: 'birch-transition-in', debug: { timeScale: 2 }, cfg: "window.GAME_CONFIG.biomeOrder = ['alps', 'birch'];", when: 's.blend && s.blend.B === "birch" && s.blend.A !== "birch" && Math.abs(s.blend.f - 0.5) < 0.1' },
  { name: 'birch-reference-match', debug: { startBiome: 'birch', calm: 12, patterns: { H: 'skip', S: 'skip', B: 'cruise' } }, when: 's.t > 3.5 && s.grounded && !s.blend.con', ref: 'birch' },
  { name: 'caverns-mouth-in', debug: { timeScale: 2 }, cfg: "window.GAME_CONFIG.biomeOrder = ['alps', 'caverns'];", when: 's.blend && s.blend.B === "caverns" && s.blend.A !== "caverns" && s.blend.f > 0.3 && s.blend.f < 0.42' },
  { name: 'caverns-mouth-out', debug: { startBiome: 'caverns', timeScale: 2 }, when: 's.blend && s.blend.A === "caverns" && s.blend.B !== "caverns" && s.blend.f > 0.1 && s.blend.f < 0.2' },
  { name: 'tundra-snow-bridge', debug: { startBiome: 'tundra', patterns: { H: 'thinIce', S: 'skip', B: 'cruise' } }, when: GAP('thinice') }
];
(async () => {
  if (!process.env.NOBUILD) build(); fs.mkdirSync(SHOTS, { recursive: true });
  const srv = await start(8692); const b = await chromium.launch(); const missed = []; const errs = [];
  for (const size of SIZES) {
    if (process.argv[2] && process.argv[2] !== size) continue; const [w, h] = size.split('x').map(Number);
    for (const plan of PLAN) {
      if (process.env.ONLY && !plan.name.includes(process.env.ONLY)) continue;
      const dbg = Object.assign({ autopilot: 'safe', timeScale: 1 }, plan.debug || {}); const order = dbg.biomeOrder; delete dbg.biomeOrder; delete dbg.script;
      const { page, ctx, errors } = await openGame(b, 8692, { debug: dbg, viewport: { width: w, height: h }, touch: w < h, configPatch: plan.cfg || (order ? 'window.GAME_CONFIG.biomeOrder = ' + JSON.stringify(order) + ';' : '') });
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
        if (plan.crop) { try { execFileSync('python3', ['-I', path.join(__dirname, 'edgecrop.py'), path.join(SHOTS, `${size}-edge-before-after.png`), out]); } catch (e) { console.log('crop: ' + e.message.slice(0, 200)); } }
        else if (plan.ref) { try { execFileSync('python3', ['-I', path.join(__dirname, 'sidebyside.py'), path.join(SHOTS, `${size}-${plan.ref}-reference-side-by-side.png`), path.resolve(__dirname, '..', 'art', 'reference', REFS[plan.ref]), out]); } catch (e) { /* PIL missing */ } }
      } else missed.push(size + ' ' + plan.name);
      errs.push(...errors); await ctx.close();
    }
  }
  console.log(missed.length ? 'missed: ' + missed.join(', ') : 'all shots taken'); console.log(errs.length ? 'ERRORS ' + errs.slice(0, 5).join('\n') : 'no console errors');
  await b.close(); srv.close();
})();
