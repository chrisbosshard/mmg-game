// Screenshots: every biome (with its reference image side by side), each connector type, the giant loop,
// every upgrade, a trick callout; desktop 1280x720 and phone 390x844. Usage: node tests/shots.js [desktop|phone]
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');
const { start, openGame, startRide, st, build, SHOTS } = require('./lib');
const SIZES = { desktop: { width: 1280, height: 720 }, phone: { width: 390, height: 844 } };
const REF = path.resolve(__dirname, '..', 'art', 'reference'); const refs = fs.readdirSync(REF);
const BIOMES = ['zurich', 'alps', 'caverns', 'oslo', 'tundra', 'birch', 'vienna', 'gorge', 'barcelona', 'volcanic'];
const PLAN = [];
BIOMES.forEach((b, i) => PLAN.push({ name: 'biome-' + String(i + 1).padStart(2, '0') + '-' + b, debug: { startBiome: b, autopilot: 'safe', patterns: { B: 'cruise', J: 'crest' } }, when: (s) => s.t > 5.5 && s.grounded && !s.callout, ref: refs[i] }));
PLAN.push({ name: 'signature-alps-cliff', debug: { startBiome: 'alps', autopilot: true, patterns: { S: 'cliff', H: 'crevasse' } }, when: (s) => s.stats.cliffDrops >= 1 && s.airT > 0.35 });
PLAN.push({ name: 'signature-oslo-opera', debug: { startBiome: 'oslo', autopilot: 'safe', patterns: { S: 'opera' } }, when: (s) => !s.grounded && s.airT > 0.3 && s.t > 6 });
PLAN.push({ name: 'signature-volcanic-steam', debug: { startBiome: 'volcanic', autopilot: 'safe', patterns: { S: 'geysers' } }, when: (s) => s.stats.steamLifts >= 1 && s.airT < 0.4 && !s.grounded });
PLAN.push({ name: 'signature-gorge-arch', debug: { startBiome: 'gorge', autopilot: 'safe', patterns: { S: 'arch' } }, when: (s) => s.att === 'arch' });
PLAN.push({ name: 'loop-giant-ice-loop', debug: { startBiome: 'caverns', autopilot: true }, when: (s) => s.att === 'loop' && s.attTop });
PLAN.push({ name: 'trick-callout', debug: { startBiome: 'alps', autopilot: true, patterns: { S: 'bigKicker', J: 'kicker' } }, when: (s) => s.callout && /Backflip|Grab/.test(s.callout) });
for (const t of ['ridge', 'cave', 'trees', 'shore']) PLAN.push({ name: 'connector-' + t, debug: { autopilot: 'safe', timeScale: 3, startBiome: { ridge: 'vienna', cave: 'caverns', trees: 'birch', shore: 'alps' }[t] }, con: t, when: (s) => s.blend && s.blend.con === t && Math.abs(s.blend.f - 0.5) < 0.12 });
for (const k of ['magnet', 'plough', 'turbo', 'match', 'feather', 'golden']) PLAN.push({ name: 'upgrade-' + k, debug: { startBiome: 'alps', autopilot: true, upgradeKind: k, upgradeRate: 10, patterns: { H: k === 'plough' ? 'rocks' : 'crevasse', S: 'cliff' } }, when: (s) => s.up && s.up.kind === k && s.up.t < (k === 'feather' ? 11 : 99) && (k !== 'plough' || s.stats.smashes > 0) && (k !== 'feather' || s.stats.airJumps > 0) });
(async () => {
  build(); fs.mkdirSync(SHOTS, { recursive: true });
  const srv = await start(8600); const b = await chromium.launch(); const errs = []; const missed = [];
  for (const [vp, size] of Object.entries(SIZES)) {
    if (process.argv[2] && process.argv[2] !== vp) continue;
    for (const plan of PLAN.filter((p) => !process.env.ONLY || p.name.includes(process.env.ONLY))) {
      const { page, ctx, errors } = await openGame(b, 8600, { debug: Object.assign({ }, plan.debug), viewport: size, touch: vp === 'phone' });
      await startRide(page, 'Shooter', 10); let done = false; const t0 = Date.now();
      while (!done && Date.now() - t0 < 120000) {
        const s = await st(page);
        if (plan.when(s)) {
          if (plan.name.startsWith('biome')) await page.evaluate(() => { document.getElementById('hud').style.visibility = 'hidden'; });
          const out = path.join(SHOTS, `${vp}-${plan.name}.png`); await page.screenshot({ path: out }); done = true;
          if (plan.name.startsWith('biome')) await page.evaluate(() => { document.getElementById('hud').style.visibility = ''; });
          if (plan.ref) { try { execFileSync('python3', ['-I', path.join(__dirname, 'sidebyside.py'), path.join(SHOTS, `${vp}-${plan.name}-vs-reference.png`), path.join(REF, plan.ref), out]); } catch (e) { /* PIL missing: skip */ } }
          break;
        }
        if (s.screen === 'over') await page.click('#btnAgain');
        await page.waitForTimeout(25);
      }
      if (!done) missed.push(vp + ' ' + plan.name);
      errs.push(...errors); await ctx.close();
    }
  }
  // matched pair for the client: Zurich 'flat' (SVG lit in code) vs 'painted' (WebP), same seed and simulation time
  for (const [vp, size] of Object.entries(SIZES)) {
    if (process.argv[2] && process.argv[2] !== vp) continue;
    for (const v of ['flat', 'painted']) {
      const { page, ctx } = await openGame(b, 8600, { debug: { autopilot: 'safe', seed: 4242, freezeAt: 3, startBiome: 'zurich' }, viewport: size, touch: vp === 'phone', configPatch: `window.GAME_CONFIG.biomes.zurich.art.variant = '${v}';` });
      await startRide(page); await page.waitForFunction(() => window.__mmgDebug.state().t >= 3, null, { timeout: 60000 }); await page.waitForTimeout(1500);
      await page.evaluate(() => { document.getElementById('hud').style.visibility = 'hidden'; document.getElementById('toastHost').style.visibility = 'hidden'; });
      const out = path.join(SHOTS, `zurich-${v}-${vp}.png`); await page.screenshot({ path: out }); await ctx.close();
      try { execFileSync('python3', ['-I', path.join(__dirname, 'sidebyside.py'), path.join(SHOTS, `zurich-${v}-${vp}-vs-reference.png`), path.join(REF, refs[0]), out]); } catch (e) { /* PIL missing */ }
    }
  }
  console.log(missed.length ? 'missed: ' + missed.join(', ') : 'all shots taken');
  console.log(errs.length ? 'ERRORS ' + errs.slice(0, 5).join('\n') : 'no console errors'); await b.close(); srv.close();
})();
