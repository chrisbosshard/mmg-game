// Round-19 screenshots at 1280x720 and 390x844: the three structures drawn from the delivered art (rooftops, icebound ship,
// glass house) easy and Pro at the entry, mid-way and the exit; the six set pieces (mega ramp: in-run, lip, apex, landing;
// the others: entry, mid, exit) easy and Pro; every new hazard kind next to the rider (rolling ones after release).
// Next to each structure shot a .json lists the attachment points and (art) the section joins on screen, for 3x crops.
// Same in-page freeze harness as shots18.js. Usage: SHOTS=dir node tests/shots19.js [WxH]   (ONLY=name-part)
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const { start, openGame, startRide, build, SHOTS } = require('./lib');
const SIZES = ['1280x720', '390x844'];
const ART = [['zurich', 'rooftops'], ['tundra', 'icebound'], ['vienna', 'glasshouse']];
const PIECES = [['barcelona', 'awnings'], ['birch', 'firTops'], ['gorge', 'wallRide'], ['tundra', 'iceBridge'], ['caverns', 'iceTube']];
const AT = { entry: 's.stF > 0.03 && s.stF < 0.12', mid: 's.stF > 0.45 && s.stF < 0.6', exit: 's.stF > 0.985 && s.stF < 1.15' };
const RAMP = { inrun: 's.ramp != null && s.ramp > -900 && s.ramp < -500 && s.grounded', lip: '!s.grounded && s.airT > 0.05 && s.airT < 0.15 && s.ramp != null', apex: '!s.grounded && s.airT > 0.9 && s.airT < 1.0', landing: '!s.grounded && s.airT > 1.7' };
const HZ = { girder: 'zurich', snowball: 'alps', liftrope: 'alps', stalactite: 'caverns', iceball: 'caverns', mooringline: 'oslo', barrel: 'oslo', icelintel: 'tundra', lowbranch: 'birch', rollinglog: 'birch', pergola: 'vienna', jet: 'vienna', overhang: 'gorge', boulderRoll: 'gorge', balcony: 'barcelona', irongate: 'barcelona', lavaspurt: 'volcanic', lavabomb: 'volcanic' };
const ROLL = ['snowball', 'iceball', 'barrel', 'rollinglog', 'boulderRoll', 'lavabomb'];
const PLAN = [];
for (const [b, id] of ART.concat(PIECES)) for (const hard of [false, true]) for (const [at, when] of Object.entries(AT)) PLAN.push({ name: `${b}-${id}-${hard ? 'pro' : 'easy'}-${at}`, debug: { startBiome: b, patterns: { S: id, H: 'skip', B: 'cruise' }, hard }, when, meta: true });
for (const hard of [false, true]) for (const [at, when] of Object.entries(RAMP)) PLAN.push({ name: `alps-megaRamp-${hard ? 'pro' : 'easy'}-${at}`, debug: { startBiome: 'alps', patterns: { S: 'megaRamp', H: 'skip', B: 'cruise' }, hard }, when });
for (const [k, b] of Object.entries(HZ)) PLAN.push({ name: `${b}-haz-${k}`, debug: { startBiome: b, patterns: { H: k, S: 'skip', B: 'cruise' } }, when: `s.hz2 && s.hz2.k === '${k}' && s.hz2.d > 120 && s.hz2.d < ${ROLL.includes(k) ? 420 : 330}` + (ROLL.includes(k) ? ' && s.hz2.rel' : '') });
(async () => {
  if (!process.env.NOBUILD) build(); fs.mkdirSync(SHOTS, { recursive: true });
  const port = 8807 + (process.argv[2] === '390x844' ? 1 : 0); const srv = await start(port); const b = await chromium.launch(); const missed = []; const errs = [];
  for (const size of SIZES) {
    if (process.argv[2] && process.argv[2] !== size) continue; const [w, h] = size.split('x').map(Number);
    for (const plan of PLAN) {
      if (process.env.ONLY && !plan.name.includes(process.env.ONLY)) continue;
      const out = path.join(SHOTS, `${size}-${plan.name}.png`); if (process.env.SKIPDONE && fs.existsSync(out)) continue;
      const { page, ctx, errors } = await openGame(b, port, { debug: Object.assign({ autopilot: 'safe', timeScale: 1.5 }, plan.debug), viewport: { width: w, height: h }, touch: w < h });
      await startRide(page, 'Shooter', 10);
      const ok = await page.evaluate(({ src }) => new Promise((res) => {
        const f = new Function('s', 'return (' + src + ');'); const D = window.__mmgDebug; const t0 = performance.now();
        const tick = () => { const s = D.state(); if (s.screen === 'over') document.getElementById('btnAgain').click();
          if (s.screen === 'ride' && !s.crashed && f(s)) { window.GAME_CONFIG.debug.freezeAt = s.t; return setTimeout(() => res(true), 250); }
          if (performance.now() - t0 > 120000) return res(false); requestAnimationFrame(tick); };
        requestAnimationFrame(tick);
      }), { src: plan.when });
      if (ok) { await page.screenshot({ path: out }); if (plan.meta) fs.writeFileSync(out.replace(/\.png$/, '.json'), JSON.stringify(await page.evaluate(() => window.__mmgDebug.structScreen()))); } else missed.push(size + ' ' + plan.name);
      errs.push(...errors); await ctx.close();
    }
  }
  console.log(`${PLAN.length} plans per size; ` + (missed.length ? 'missed: ' + missed.join(', ') : 'all shots taken')); console.log(errs.length ? 'ERRORS ' + errs.slice(0, 5).join('\n') : 'no console errors');
  await b.close(); srv.close();
})();
