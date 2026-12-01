// Adaptive resolution: on a slow machine (CPU throttled, 2x display) a ride lowers the canvas resolution step by step;
// with debug.adapt false (every other test) the resolution never changes.
// usage: node tests/adapt.js [outdir for screenshots]
const assert = require('assert'); const { chromium } = require('playwright'); const { start, openGame } = require('./lib');
(async () => {
  const out = process.argv[2]; const port = 8760; const srv = await start(port); const b = await chromium.launch(); let failed = 0;
  const ride = async (adapt, rate, secs) => {
    const { page, ctx, errors } = await openGame(b, port, { debug: { adapt, autopilot: 'safe', seed: 7 }, viewport: { width: 1280, height: 720 }, dsf: 2 });
    const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate });
    await page.click('#btnPlay'); await page.click('.tile >> nth=3'); await page.click('#btnRider'); await page.click('.charity >> nth=1'); await page.fill('#nick', 'Tester'); await page.click('#btnStart');
    const seen = []; for (let i = 0; i < secs; i++) { await page.waitForTimeout(1000); const a = await page.evaluate(() => window.__mmgDebug.adapt()); if (!seen.length || seen[seen.length - 1].k !== a.k) seen.push(a); if (a.done) break; }
    const a = await page.evaluate(() => window.__mmgDebug.adapt()); const box = await page.evaluate(() => { const c = document.getElementById('stage'); const r = c.getBoundingClientRect(); return { cw: r.width, ch: r.height, w: c.width, h: c.height, screen: window.__mmgDebug.state().screen }; });
    if (out) await page.screenshot({ path: `${out}/adapt-${adapt ? 'on' : 'off'}.png` });
    await ctx.close(); return { a, box, seen, errors };
  };
  const check = (name, fn) => { try { fn(); console.log('ok   ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ': ' + e.message); } };
  const off = await ride(false, 4, 14); console.log('  off:', JSON.stringify(off.a), JSON.stringify(off.box));
  check('debug.adapt false: the resolution stays at the display\'s', () => { assert.strictEqual(off.a.on, false); assert.strictEqual(off.a.k, 1); assert.strictEqual(off.box.w, 2560); assert.strictEqual(off.box.h, 1440); assert.deepStrictEqual(off.errors, []); });
  const on = await ride(true, 4, 45); console.log('  on:', JSON.stringify(on.a), JSON.stringify(on.box), 'steps seen', on.seen.map((q) => q.k).join(' > '));
  check('slow ride: the resolution went down step by step and never back up', () => { assert.ok(on.a.log.length >= 1, 'no step taken'); for (const [k, before] of on.a.log) console.log(`  step to ${k} after ${before} ms a frame`); assert.ok(on.a.k < 1, 'k ' + on.a.k); for (let i = 1; i < on.seen.length; i++) assert.ok(on.seen[i].k < on.seen[i - 1].k, 'went up'); });
  check('never under one canvas pixel per CSS pixel; the canvas still fills the stage', () => { assert.ok(on.a.dpr >= 1 - 1e-9, 'dpr ' + on.a.dpr); assert.strictEqual(on.box.cw, 1280); assert.strictEqual(on.box.ch, 720); assert.strictEqual(on.box.w, Math.round(1280 * on.a.dpr)); assert.strictEqual(on.box.h, Math.round(720 * on.a.dpr)); });
  check('no console errors', () => assert.deepStrictEqual(on.errors, []));
  await b.close(); srv.close(); console.log(failed ? `adapt FAILED (${failed})` : 'adapt OK'); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
