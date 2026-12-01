// Round-16 screenshots: the Barcelona art (three offsets, the basilica, the pavilion, a planter, the mosaic wall grind,
// reference 09 side by side), the reworked Red Rock Gorge (three offsets, the arch, reference 08 side by side) and each
// scene's new challenge at the moment it is used, with a 3x crop around the rider. Same harness as shots15.js.
// Usage: SHOTS=dir node tests/shots16.js [WxH]   (ONLY=name-part to take a subset)
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');
const { start, openGame, startRide, build, SHOTS } = require('./lib');
const SIZES = ['1280x720', '390x844'];
const REFS = { gorge: '08-red-rock-gorge.jpg', barcelona: '09-barcelona-mediterranean-snowfall.jpg' };
const FLAT = { H: 'skip', S: 'skip', B: 'cruise' };
const CH = (biome, id) => ({ startBiome: biome, patterns: { S: id, H: 'skip', B: 'cruise' } });
const PLAN = [
  { name: 'barcelona-offset-1', debug: { startBiome: 'barcelona', patterns: FLAT }, when: 's.t > 2.5' },
  { name: 'barcelona-offset-2', debug: { startBiome: 'barcelona', patterns: FLAT }, when: 's.t > 8' },
  { name: 'barcelona-offset-3', debug: { startBiome: 'barcelona', patterns: FLAT }, when: 's.t > 14' },
  { name: 'barcelona-basilica', debug: { startBiome: 'barcelona', patterns: FLAT }, when: 's.lmk(0.068) != null && s.lmk(0.068) > W * 0.4 && s.lmk(0.068) < W * 0.6 && s.grounded' },
  { name: 'barcelona-pavilion', debug: { startBiome: 'barcelona', patterns: FLAT }, when: 's.lmk(0.2) != null && s.lmk(0.2) > W * 0.45 && s.lmk(0.2) < W * 0.65 && s.grounded' },
  { name: 'barcelona-planter-next-to-rider', debug: { startBiome: 'barcelona', patterns: { H: 'planter', S: 'skip', B: 'cruise' } }, when: 'a.obs[0] && a.obs[0][0] === "planter" && a.obs[0][1] > 150 && a.obs[0][1] < 420 && s.grounded && s.t > 1', crop: 'obs' },
  { name: 'barcelona-mosaic-wall-grind', debug: { startBiome: 'barcelona', patterns: { S: 'mosaicBench', H: 'skip', B: 'cruise' } }, when: 's.att === "mosaic" && s.attFor > 0.15', crop: true },
  { name: 'barcelona-reference-match', debug: { startBiome: 'barcelona', calm: 12, patterns: FLAT }, when: 's.t > 9 && s.grounded && !s.blend.con', ref: 'barcelona' },
  { name: 'gorge-offset-1', debug: { startBiome: 'gorge', patterns: FLAT }, when: 's.t > 2.5' },
  { name: 'gorge-offset-2', debug: { startBiome: 'gorge', patterns: FLAT }, when: 's.t > 7.7' },
  { name: 'gorge-offset-3', debug: { startBiome: 'gorge', patterns: FLAT }, when: 's.t > 13.1' },
  { name: 'gorge-arch', debug: { startBiome: 'gorge', patterns: FLAT }, when: 's.lmk(0.13) != null && s.lmk(0.13) > W * 0.45 && s.lmk(0.13) < W * 0.6 && s.grounded' },
  { name: 'gorge-reference-match', debug: { startBiome: 'gorge', calm: 12, patterns: FLAT }, when: 's.lmk(0.13) != null && s.lmk(0.13) > W * 0.55 && s.lmk(0.13) < W * 0.75 && s.grounded && !s.blend.con', ref: 'gorge' },
  // the new challenges, each at the moment it is used
  { name: 'challenge-volcanic-geyser-tell', debug: CH('volcanic', 'geysers'), when: 's.ventPre', crop: 'vent' },
  { name: 'challenge-volcanic-geyser-launch', debug: CH('volcanic', 'geysers'), when: 's.stats.geysers >= 1 && !s.grounded && s.airT > 0.12 && s.airT < 0.3', crop: true },
  { name: 'challenge-zurich-bench-hop', debug: CH('zurich', 'benchHop'), when: '!s.grounded && !s.att && s.lastAtt === "bench" && s.airT > 0.3 && s.airT < 0.45 && s.ahead.terrace', crop: true },
  { name: 'challenge-zurich-bench-hop-caught', debug: CH('zurich', 'benchHop'), when: 's.att === "bench" && (s.stats.hops.benchHop || 0) >= 1 && s.attFor > 0.08', crop: true },
  { name: 'challenge-alps-cable', debug: CH('alps', 'cable'), when: 's.att === "cable" && s.attFor > 0.6', crop: true },
  { name: 'challenge-vienna-double-flight', debug: CH('vienna', 'doubleFlight'), when: 's.att === "slopeRail" && (s.stats.hops.doubleFlight || 0) >= 1 && s.attFor > 0.1', crop: true },
  { name: 'challenge-vienna-double-flight-hop', debug: CH('vienna', 'doubleFlight'), when: '!s.grounded && !s.att && s.lastAtt === "slopeRail" && s.airT > 0.3 && s.airT < 0.42 && s.jumped', crop: true },
  { name: 'challenge-gorge-rope-bridge', debug: CH('gorge', 'ropeBridge'), when: 's.att === "rope" && s.attFor > 0.3', crop: true },
  { name: 'challenge-gorge-rope-spring', debug: CH('gorge', 'ropeBridge'), when: 's.stats.ropeSprings >= 1 && !s.grounded && s.airT > 0.3 && s.airT < 0.45', crop: true },
  { name: 'challenge-oslo-boat-hop', debug: CH('oslo', 'boatHop'), when: 's.att === "deck" && (s.stats.hops.boatHop || 0) >= 1 && s.attFor > 0.05', crop: true }
];
(async () => {
  if (!process.env.NOBUILD) build(); fs.mkdirSync(SHOTS, { recursive: true });
  const srv = await start(8696); const b = await chromium.launch(); const missed = []; const errs = [];
  for (const size of SIZES) {
    if (process.argv[2] && process.argv[2] !== size) continue; const [w, h] = size.split('x').map(Number);
    for (const plan of PLAN) {
      if (process.env.ONLY && !plan.name.includes(process.env.ONLY)) continue;
      const dbg = Object.assign({ autopilot: 'safe', timeScale: 1 }, plan.debug || {});
      const { page, ctx, errors } = await openGame(b, 8696, { debug: dbg, viewport: { width: w, height: h }, touch: w < h });
      const out = path.join(SHOTS, `${size}-${plan.name}.png`);
      await startRide(page, 'Shooter', 10);
      const ok = await page.evaluate(({ src }) => new Promise((res) => {
        const f = new Function('s', 'a', 'W', 'return (' + src + ');'); const D = window.__mmgDebug; const t0 = performance.now(); let lastAtt = null; let attAt = null; let att = null;
        const tick = () => {
          const s = D.state(); const a = D.ahead() || { obs: [], gaps: [], kicks: [] }; s.ahead = a; s.lmk = (d) => D.landmarkX(d); s.ventPre = D.ventPre ? D.ventPre() : false; if (!s.blend) s.blend = {};
          if (s.att !== att) { att = s.att; attAt = s.t; } s.attFor = s.att ? s.t - attAt : 0; if (s.att) lastAtt = s.att; else if (s.grounded) lastAtt = null; s.lastAtt = lastAtt;
          if (s.screen === 'over') document.getElementById('btnAgain').click();
          if (s.screen === 'ride' && !s.crashed && f(s, a, innerWidth)) { window.GAME_CONFIG.debug.freezeAt = s.t; return setTimeout(() => res(true), 250); }
          if (performance.now() - t0 > 150000) return res(false);
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }), { src: plan.when });
      if (ok) {
        await page.screenshot({ path: out });
        if (plan.crop) { try { execFileSync('python3', ['-I', path.join(__dirname, 'crop3.py'), path.join(SHOTS, `${size}-${plan.name}-crop3x.png`), out, JSON.stringify(await page.evaluate((k) => (k === 'vent' ? window.__mmgDebug.ventScreen() : k === 'obs' ? window.__mmgDebug.obsScreen() : window.__mmgDebug.riderScreen()), plan.crop))]); } catch (e) { console.log('crop3: ' + e.message.slice(0, 200)); } }
        if (plan.ref) { try { execFileSync('python3', ['-I', path.join(__dirname, 'sidebyside.py'), path.join(SHOTS, `${size}-${plan.ref}-reference-side-by-side.png`), path.resolve(__dirname, '..', 'art', 'reference', REFS[plan.ref]), out]); } catch (e) { /* PIL missing */ } }
      } else missed.push(size + ' ' + plan.name);
      errs.push(...errors); await ctx.close();
    }
  }
  console.log(missed.length ? 'missed: ' + missed.join(', ') : 'all shots taken'); console.log(errs.length ? 'ERRORS ' + errs.slice(0, 5).join('\n') : 'no console errors');
  await b.close(); srv.close();
})();
