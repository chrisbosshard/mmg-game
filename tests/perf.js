// Frame times (median, p95, p99, worst, frames over 50 ms: (round 25) a periodic stall hides behind a median and a p95).
// Finds the heaviest biome at 390x844 with 4x CPU throttling, then measures it at 1280x720 and at 390x844 @4x.
// Usage: node tests/perf.js [biome...]      HEAVY=<biome> fixes the biome of the three long measurements (comparisons)
const { chromium } = require('playwright'); const { start, openGame, startRide, st, build } = require('./lib');
async function measure(b, port, biome, vp, throttle, secs, variant) {
  const { page, ctx } = await openGame(b, port, { debug: { startBiome: biome, autopilot: 'safe', }, viewport: vp, touch: vp.width < 500, configPatch: variant ? `window.GAME_CONFIG.biomes.zurich.art.variant = '${variant}';` : '' });
  const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  await startRide(page); await page.waitForTimeout(2500);
  const frames = await page.evaluate((ms) => new Promise((res) => { const out = []; let last = performance.now(); const t0 = last; function f(now) { out.push(now - last); last = now; if (now - t0 < ms) requestAnimationFrame(f); else res(out); } requestAnimationFrame(f); }), secs * 1000);
  const s = await st(page); frames.sort((x, y) => x - y); const q = (p) => frames[Math.min(frames.length - 1, Math.floor(frames.length * p))];
  await ctx.close(); return { biome, n: frames.length, med: q(0.5), p95: q(0.95), p99: q(0.99), over50: frames.filter((v) => v > 50).length, worst: frames[frames.length - 1], crashed: s.crashed, at: s.biome };
}
(async () => {
  build(); const srv = await start(8700); const b = await chromium.launch(); const fmt = (r) => `median ${r.med.toFixed(1)} ms, p95 ${r.p95.toFixed(1)} ms, p99 ${r.p99.toFixed(1)} ms, worst ${r.worst.toFixed(1)} ms, ${r.over50} over 50 ms (${r.n} frames, in ${r.at})`;
  if (process.argv[2] === 'variants') { for (const v of ['flat', 'painted']) for (const [n, vp, th] of [['1280x720 @4x', { width: 1280, height: 720 }, 4], ['390x844 @4x', { width: 390, height: 844 }, 4]]) console.log(`zurich ${v} ${n}: ${fmt(await measure(b, 8700, 'zurich', vp, th, 8, v))}`); await b.close(); srv.close(); return; }
  const list = process.argv.slice(2).length ? process.argv.slice(2) : ['zurich', 'alps', 'caverns', 'oslo', 'tundra', 'birch', 'vienna', 'gorge', 'barcelona', 'volcanic'];
  const phone = { width: 390, height: 844 }; const desk = { width: 1280, height: 720 }; const scan = [];
  for (const bio of list) { const r = await measure(b, 8700, bio, phone, 4, 6); scan.push(r); console.log(`scan 390x844 @4x ${bio.padEnd(10)} ${fmt(r)}`); }
  scan.sort((x, y) => (y.p95 + y.med) - (x.p95 + x.med)); const heavy = process.env.HEAVY || scan[0].biome; console.log('heaviest biome: ' + scan[0].biome + (process.env.HEAVY ? ' (measuring ' + heavy + ')' : ''));
  console.log(`1280x720            ${fmt(await measure(b, 8700, heavy, desk, 1, 12))}`);
  console.log(`390x844 @4x CPU     ${fmt(await measure(b, 8700, heavy, phone, 4, 12))}`);
  console.log(`1280x720 @4x CPU    ${fmt(await measure(b, 8700, heavy, desk, 4, 12))}`);
  await b.close(); srv.close();
})();
