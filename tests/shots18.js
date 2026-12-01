// Round-18 screenshots of the ten structures that leave the slope (one per scene, the rebuilt Alps chairlift among them): each in its easy and Pro
// form at the entry, mid-way and at the exit, plus the clear slope under it for a rider who missed the entry, at 1280x720
// and 390x844. Next to each shot a .json lists where the structure's attachment points are on screen (line ends,
// support tops and feet, Pro breaks, bullwheels) for 3x crops. Same in-page freeze harness as shots17.js.
// Usage: SHOTS=dir node tests/shots18.js [WxH]   (ONLY=name-part to take a subset)
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const { start, openGame, startRide, build, SHOTS } = require('./lib');
const SIZES = ['1280x720', '390x844'];
const STRUCTS = [['alps', 'chairlift'], ['zurich', 'rooftops'], ['caverns', 'iceArch'], ['oslo', 'skiJump'], ['tundra', 'icebound'], ['birch', 'walkway'], ['vienna', 'glasshouse'], ['barcelona', 'aqueduct'], ['gorge', 'trestle'], ['volcanic', 'pipeline']];
const AT = { entry: 's.stOn && s.stF > 0.03 && s.stF < 0.12', mid: '(s.stOn || !s.grounded) && s.stF > 0.45 && s.stF < 0.6', exit: 's.stF > 0.985 && s.stF < 1.15 && !s.crashed' };
const PLAN = [];
for (const [b, id] of STRUCTS) {
  for (const hard of [false, true]) for (const [at, when] of Object.entries(AT)) PLAN.push({ name: `${b}-${id}-${hard ? 'pro' : 'easy'}-${at}`, debug: { startBiome: b, patterns: { S: id, H: 'skip', B: 'cruise' }, hard }, when });
  if (id === 'skiJump') for (const hard of [false, true]) PLAN.push({ name: `${b}-${id}-${hard ? 'pro' : 'easy'}-landing`, debug: { startBiome: b, patterns: { S: id, H: 'skip', B: 'cruise' }, hard }, when: '!s.grounded && !s.stOn && s.airT > 0.7 && s.stF > 1.05' }); // the flight over the landing hill and its K-line
  PLAN.push({ name: `${b}-${id}-under`, debug: { startBiome: b, patterns: { S: id, H: 'skip', B: 'cruise' }, hard: false, noStruct: true }, when: 's.grounded && s.stF > 0.4 && s.stF < 0.6' });
}
(async () => {
  if (!process.env.NOBUILD) build(); fs.mkdirSync(SHOTS, { recursive: true });
  const port = 8797 + (process.argv[2] === '390x844' ? 1 : 0); const srv = await start(port); const b = await chromium.launch(); const missed = []; const errs = [];
  for (const size of SIZES) {
    if (process.argv[2] && process.argv[2] !== size) continue; const [w, h] = size.split('x').map(Number);
    for (const plan of PLAN) {
      if (process.env.ONLY && !plan.name.includes(process.env.ONLY)) continue;
      const out = path.join(SHOTS, `${size}-${plan.name}.png`); if (process.env.SKIPDONE && fs.existsSync(out)) continue;
      const dbg = Object.assign({ autopilot: 'safe', timeScale: 1.5 }, plan.debug || {});
      const { page, ctx, errors } = await openGame(b, port, { debug: dbg, viewport: { width: w, height: h }, touch: w < h });
      await startRide(page, 'Shooter', 10);
      const ok = await page.evaluate(({ src }) => new Promise((res) => {
        const f = new Function('s', 'W', 'return (' + src + ');'); const D = window.__mmgDebug; const t0 = performance.now();
        const tick = () => {
          const s = D.state();
          if (s.screen === 'over') document.getElementById('btnAgain').click();
          if (s.screen === 'ride' && !s.crashed && f(s, innerWidth)) { window.GAME_CONFIG.debug.freezeAt = s.t; return setTimeout(() => res(true), 250); }
          if (performance.now() - t0 > 120000) return res(false);
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }), { src: plan.when });
      if (ok) { await page.screenshot({ path: out }); fs.writeFileSync(out.replace(/\.png$/, '.json'), JSON.stringify(await page.evaluate(() => window.__mmgDebug.structScreen()))); } else missed.push(size + ' ' + plan.name);
      errs.push(...errors); await ctx.close();
    }
  }
  console.log(`${PLAN.length} plans per size; ` + (missed.length ? 'missed: ' + missed.join(', ') : 'all shots taken')); console.log(errs.length ? 'ERRORS ' + errs.slice(0, 5).join('\n') : 'no console errors');
  await b.close(); srv.close();
})();
