// Shared helpers: start a page with a debug config injected via request routing.
const path = require('path');
const { start } = require('./serve');
const SHOTS = process.env.SHOTS || path.resolve(__dirname, '..', '.shots');
function build() { if (process.env.NOBUILD) return; require('../scripts/build.js').build(); } // (round 22) NOBUILD=1: every suite uses game.js as it stands (two suites building at once collide on public/)
// (round 25) GPUPATH=1: every suite runs the game's GPU drawing path (cached tiles and sprites) in the software browser:
// not for timing, but the same checks then exercise that code
async function openGame(browser, port, { debug = {}, viewport = { width: 1280, height: 720 }, init, nullClaude = true, touch = false, configPatch = '', dsf = 1, routes = [] } = {}) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: dsf, hasTouch: touch });
  if (nullClaude) await ctx.addInitScript(() => { window.claude = { use: async () => null }; });
  await ctx.addInitScript(() => { window.__mmgToasts = []; });
  if (init) await ctx.addInitScript(init);
  await ctx.route('**/config.js', async (route) => {
    const res = await route.fetch(); const body = await res.text();
    await route.fulfill({ response: res, body: body + `\nwindow.GAME_CONFIG.debug = ${JSON.stringify(Object.assign({ adapt: false }, process.env.GPUPATH ? { gpuPath: true } : {}, debug))};\n${configPatch}\n` });
  });
  for (const [pat, fn] of routes) await ctx.route(pat, fn); // (round 21) tests can serve generated files (a placeholder artwork)
  const page = await ctx.newPage(); const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(`http://localhost:${port}/`); await page.waitForTimeout(300);
  return { ctx, page, errors };
}
async function startRide(page, nick = 'Tester', tile = 0) {
  await page.click('#btnPlay'); await page.click(`.tile >> nth=${tile}`); await page.click('#btnRider');
  await page.click('.charity >> nth=0'); await page.fill('#nick', nick); await page.click('#btnStart');
}
const st = (page) => page.evaluate(() => window.__mmgDebug.state());
async function until(page, pred, { ms = 60000, allowCrash = false, label = '' } = {}) {
  const t0 = Date.now(); let s;
  while (Date.now() - t0 < ms) {
    s = await st(page); if (pred(s)) return s;
    if (s.crashed && !allowCrash) throw new Error(`${label}: crashed (${s.kind}) at t=${s.t.toFixed(1)} in ${s.biome} pats=${JSON.stringify(s.pats.slice(-3))}`);
    if (s.screen === 'over' && !allowCrash) throw new Error(label + ': run ended');
    await page.waitForTimeout(120);
  }
  throw new Error(`${label}: timeout, last state ${JSON.stringify(s && { t: s.t, biome: s.biome, stats: s.stats })}`);
}
module.exports = { start, openGame, startRide, st, until, build, SHOTS };
