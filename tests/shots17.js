// Round-17 screenshots for the graphics audit: for each of the ten scenes, three ordinary moments, every challenge in its
// easy and hard form at the moment it is used, every gap kind and every hazard kind next to the rider, and the transitions
// into and out of the scene, at 1280x720 and 390x844. Same in-page freeze harness as shots16.js.
// Usage: SHOTS=dir node tests/shots17.js [WxH]   (ONLY=name-part to take a subset)
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const { start, openGame, startRide, build, SHOTS } = require('./lib');
const SIZES = ['1280x720', '390x844'];
const FLAT = { H: 'skip', S: 'skip', B: 'cruise' };
const SCENES = {
  zurich: { ch: ['benchHop'], gaps: [['quay', 'quay']], haz: [['bollard', 'bollard'], ['rock', 'rock']] },
  alps: { ch: ['cable', 'slalomGates'], gaps: [['crevasse', 'crevasse']], haz: [['rocks', 'rock']] },
  caverns: { ch: ['crystalSpring'], gaps: [['crevasse', 'crevasse']], haz: [['crystal', 'crystal']] },
  oslo: { ch: ['boatHop'], gaps: [['floes', 'floe'], ['jetty', 'jetty'], ['opera', 'harbour', 'S']], haz: [['mooring', 'mooring']] },
  tundra: { ch: ['auroraGates'], gaps: [['thinIce', 'thinice']], haz: [['iceBlock', 'iceblock']] },
  birch: { ch: ['logRamps'], gaps: [['stream', 'stream']], haz: [['stump', 'stump']] },
  vienna: { ch: ['doubleFlight', 'gardenGates'], gaps: [], haz: [['topiary', 'topiary'], ['fountain', 'fountain'], ['statue', 'statue']] },
  gorge: { ch: ['ropeBridge', 'sandstoneSpring'], gaps: [['canyon', 'canyon']], haz: [['boulder', 'boulder']] },
  barcelona: { ch: ['mosaicSnake'], gaps: [['steps', 'steps']], haz: [['planter', 'planter']] },
  volcanic: { ch: ['geysers', 'basaltHop'], gaps: [['lavaCrack', 'lava'], ['rockBridge', 'inlet', 'S']], haz: [['lavaRock', 'lavarock']] }
};
// the moment a challenge is in use
const USE = {
  benchHop: 's.att === "bench" && (s.stats.hops.benchHop || 0) >= 1', boatHop: 's.att === "deck" && (s.stats.hops.boatHop || 0) >= 1',
  doubleFlight: 's.att === "slopeRail" && (s.stats.hops.doubleFlight || 0) >= 1', cable: 's.att === "cable" && s.attFor > 0.5',
  ropeBridge: 's.att === "rope" && s.attFor > 0.3', geysers: 's.stats.geysers >= 1 && !s.grounded && s.airT > 0.12 && s.airT < 0.3',
  crystalSpring: 's.att === "ledge" && s.attFor > 0.2', sandstoneSpring: 's.att === "ledge" && s.attFor > 0.2',
  auroraGates: '(s.stats.gates || 0) >= 2 && s.grounded', slalomGates: '(s.stats.gates || 0) >= 2 && s.grounded', gardenGates: '(s.stats.gates || 0) >= 2 && s.grounded',
  logRamps: 's.att === "log" && (s.stats.hops.logRamps || 0) >= 1', mosaicSnake: 's.att === "mosaic" && (s.stats.hops.mosaicSnake || 0) >= 1', basaltHop: 's.att === "column" && (s.stats.hops.basaltHop || 0) >= 1'
};
const PLAN = [];
for (const [b, S] of Object.entries(SCENES)) {
  for (const t of [3, 9, 15]) PLAN.push({ name: `${b}-moment-${t}s`, debug: { startBiome: b, patterns: FLAT }, when: `s.t > ${t}` });
  for (const id of S.ch) for (const hard of [false, true]) PLAN.push({ name: `${b}-challenge-${id}-${hard ? 'hard' : 'easy'}`, debug: { startBiome: b, patterns: { S: id, H: 'skip', B: 'cruise' }, hard }, when: USE[id] });
  for (const [pid, kind, slot] of S.gaps) PLAN.push({ name: `${b}-gap-${kind}`, debug: { startBiome: b, patterns: slot === 'S' ? { S: pid, H: 'skip', B: 'cruise' } : { H: pid, S: 'skip', B: 'cruise' } }, when: `s.grounded && a.gaps[0] && a.gaps[0][0] === "${kind}" && a.gaps[0][1] > 120 && a.gaps[0][1] < 420` });
  for (const [pid, kind] of S.haz) PLAN.push({ name: `${b}-hazard-${kind}`, debug: { startBiome: b, patterns: { H: pid, S: 'skip', B: 'cruise' } }, when: `s.grounded && a.obs[0] && a.obs[0][0] === "${kind}" && a.obs[0][1] > 150 && a.obs[0][1] < 420` });
  PLAN.push({ name: `${b}-transition-out`, debug: { startBiome: b, patterns: FLAT }, when: `s.blend.con && s.blend.A === "${b}" && s.blend.f > 0.4 && s.blend.f < 0.6` });
  PLAN.push({ name: `${b}-transition-in`, debug: { patterns: FLAT }, order: [b === 'zurich' ? 'alps' : 'zurich', b], when: `s.blend.con && s.blend.B === "${b}" && s.blend.f > 0.4 && s.blend.f < 0.6` });
}
(async () => {
  if (!process.env.NOBUILD) build(); fs.mkdirSync(SHOTS, { recursive: true });
  const port = 8697 + (process.argv[2] === '390x844' ? 1 : 0); const srv = await start(port); const b = await chromium.launch(); const missed = []; const errs = [];
  for (const size of SIZES) {
    if (process.argv[2] && process.argv[2] !== size) continue; const [w, h] = size.split('x').map(Number);
    for (const plan of PLAN) {
      if (process.env.ONLY && !plan.name.includes(process.env.ONLY)) continue;
      const out = path.join(SHOTS, `${size}-${plan.name}.png`); if (process.env.SKIPDONE && fs.existsSync(out)) continue;
      const dbg = Object.assign({ autopilot: 'safe', timeScale: 1.5 }, plan.debug || {});
      const { page, ctx, errors } = await openGame(b, port, { debug: dbg, viewport: { width: w, height: h }, touch: w < h, configPatch: plan.order ? 'window.GAME_CONFIG.biomeOrder = ' + JSON.stringify(plan.order) + '; window.GAME_CONFIG.chooseStartBiome = false;' : '' });
      await startRide(page, 'Shooter', 10);
      const ok = await page.evaluate(({ src }) => new Promise((res) => {
        const f = new Function('s', 'a', 'W', 'return (' + src + ');'); const D = window.__mmgDebug; const t0 = performance.now();
        const tick = () => {
          const s = D.state(); const a = D.ahead() || { obs: [], gaps: [], kicks: [] }; if (!s.blend) s.blend = {};
          if (s.screen === 'over') document.getElementById('btnAgain').click();
          if (s.screen === 'ride' && !s.crashed && f(s, a, innerWidth)) { window.GAME_CONFIG.debug.freezeAt = s.t; return setTimeout(() => res(true), 250); }
          if (performance.now() - t0 > 120000) return res(false);
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }), { src: plan.when });
      if (ok) await page.screenshot({ path: out }); else missed.push(size + ' ' + plan.name);
      errs.push(...errors); await ctx.close();
    }
  }
  console.log(`${PLAN.length} plans per size; ` + (missed.length ? 'missed: ' + missed.join(', ') : 'all shots taken')); console.log(errs.length ? 'ERRORS ' + errs.slice(0, 5).join('\n') : 'no console errors');
  await b.close(); srv.close();
})();
