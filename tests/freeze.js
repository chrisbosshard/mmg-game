const { chromium } = require('playwright'); const { start, openGame, startRide, st } = require('./lib'); const assert = require('assert');
(async () => {
  const srv = await start(8702); const b = await chromium.launch();
  const { page, errors } = await openGame(b, 8702, { debug: { autopilot: 'safe' } });
  await startRide(page, 'Freezer', 3); await page.waitForTimeout(2500);
  await page.keyboard.press('Tab'); await page.waitForTimeout(200); const a = await st(page); const shotA = await page.screenshot();
  await page.waitForTimeout(1500); const b2 = await st(page); const shotB = await page.screenshot();
  assert.strictEqual(a.t, b2.t, 'time must stand still'); assert.strictEqual(a.screen, 'ride'); assert.ok(shotA.equals(shotB), 'picture must be identical while frozen');
  assert.ok(await page.isHidden('#scr-pause'), 'no pause menu');
  
  await page.mouse.click(600, 400); await page.waitForTimeout(300); assert.strictEqual((await st(page)).t, a.t, 'click while frozen does nothing');
  await page.keyboard.press('Tab'); await page.waitForTimeout(800); const c = await st(page); assert.ok(c.t > a.t + 0.5, 'resumes'); 
  const g0 = c.stats ? JSON.stringify(c.stats) : ''; console.log('frozen at', a.t.toFixed(2), 'resumed to', c.t.toFixed(2), 'errors', errors.length, g0.slice(0, 80));
  await b.close(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
