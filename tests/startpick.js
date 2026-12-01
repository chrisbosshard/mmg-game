// "Start in" picker: the chosen scene opens the ride, the others follow shuffled, the choice is remembered and
// shown on the game-over card; chooseStartBiome: false hides it. SHOTS=<dir> also saves screenshots.
const { chromium } = require('playwright'); const path = require('path');
const { start } = require('./serve'); const { openGame, st, until, build } = require('./lib');
(async () => {
  build(); const PORT = 8731; const srv = await start(PORT); const b = await chromium.launch(); const out = process.env.SHOTS; let fail = 0;
  const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
  for (const vp of [{ width: 1280, height: 720 }, { width: 390, height: 844 }]) {
    const tag = vp.width + 'x' + vp.height; const { page, ctx, errors } = await openGame(b, PORT, { debug: { autopilot: 'safe', timeScale: 3 }, viewport: vp, touch: vp.width < 500 });
    await page.click('#btnPlay'); await page.click('.tile >> nth=0'); await page.click('#btnRider'); await page.click('.charity >> nth=0'); await page.fill('#nick', 'Tester');
    const opts = await page.$$eval('#startSel option', (o) => o.map((x) => x.value));
    ok(opts.length === 11 && opts[0] === '', tag + ': picker lists the normal start and ten scenes');
    await page.selectOption('#startSel', 'vienna'); if (out) await page.screenshot({ path: path.join(out, tag + '-charity-start-in.png') });
    await page.click('#btnStart'); let s = await until(page, (x) => x.t > 1, { label: 'start' });
    ok(s.biome === 'vienna', tag + ': the ride opens in the chosen scene (' + s.biome + ')');
    s = await until(page, (x) => x.biome !== 'vienna', { ms: 120000, label: 'second scene' });
    ok(s.biome !== 'vienna', tag + ': a different scene follows (' + s.biome + ')');
    await page.evaluate(() => { window.GAME_CONFIG.debug.autopilot = false; });
    await until(page, (x) => x.screen === 'over', { ms: 120000, allowCrash: true, label: 'over' }); await page.waitForTimeout(500);
    ok(await page.$eval('#startSelOver', (e) => e.value) === 'vienna', tag + ': the game-over card shows the same choice');
    if (out) await page.screenshot({ path: path.join(out, tag + '-over-start-in.png') });
    await page.selectOption('#startSelOver', 'oslo'); await page.click('#btnAgain'); s = await until(page, (x) => x.screen === 'ride' && x.t > 0.5 && x.t < 20, { label: 'again' });
    ok(s.biome === 'oslo', tag + ': changed on the game-over card, the next ride opens there (' + s.biome + ')');
    ok(await page.evaluate(() => localStorage.getItem('mmgride.start')) === 'oslo', tag + ': the choice is remembered');
    ok(!errors.length, tag + ': no console errors ' + errors.join(' | ')); await ctx.close();
  }
  const { page, ctx } = await openGame(b, PORT, { debug: { autopilot: 'safe' }, configPatch: 'window.GAME_CONFIG.chooseStartBiome = false;', init: () => { try { localStorage.setItem('mmgride.start', 'vienna'); } catch (e) {} } });
  await page.click('#btnPlay'); await page.click('.tile >> nth=0'); await page.click('#btnRider'); await page.click('.charity >> nth=0'); await page.fill('#nick', 'Tester');
  ok(!(await page.isVisible('#startSel')), 'chooseStartBiome false: picker hidden'); await page.click('#btnStart'); const s = await until(page, (x) => x.t > 1, { label: 'off' });
  ok(s.biome === 'zurich', 'chooseStartBiome false: the ride opens in Zurich (' + s.biome + ')'); await ctx.close();
  await b.close(); srv.close(); console.log(fail ? 'startpick FAILED' : 'startpick OK'); process.exit(fail ? 1 : 0);
})();
