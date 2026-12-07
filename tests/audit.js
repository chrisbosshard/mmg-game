// Round-17 layout audit: generates 40 worlds per scene (each run starts in that scene and carries on through ~4-5 scene
// changes) and checks what they would draw against the readability rules (src/80-ui.js layoutAudit): nothing in or over a
// hole but the hole itself; no decoration, hazard, rideable, challenge structure, heart or item overlapping another, on a
// lip, below the snow or inside a hazard or a piece of furniture; rideables never through the terrain, each other or over
// a hole unless they are the bridge. Round 18, the structures that leave the slope: every rideable piece starts and ends on
// a support, a station, the ground or the marked take-off; every support stands on the terrain (not in a hole); every part
// of the body that carries the line is held up; the line never runs inside the terrain; the lift cable passes over every
// tower head; nothing else (hazard, hole, decoration, challenge piece, other rideable, item) stands inside a structure, and
// the slope under it is free of hazards up to where a rider who missed the entry has landed again. A landing scan: a roll-off
// and a full jump from every launch lip, rail end and structure end leave >= 0.30 s before the next hazard. Then, at runtime in every scene, tall foreground silhouettes never cover the rider or
// the next hazard (they fade out of the way) and the landmarks of each scene never overlap. Usage: node tests/audit.js [seeds]
const { chromium } = require('playwright'); const assert = require('assert'); const { start, openGame, startRide, build } = require('./lib');
const SEEDS = Number(process.argv[2] || 40); const B = ['zurich', 'alps', 'caverns', 'oslo', 'tundra', 'birch', 'vienna', 'gorge', 'barcelona', 'volcanic'];
(async () => {
  build(); const srv = await start(8540); const b = await chromium.launch(); const bad = []; const tally = {};
  const { page, errors } = await openGame(b, 8540, {}); await page.waitForTimeout(2500);
  for (const biome of B) {
    const r = await page.evaluate(([bm, n]) => { const out = { n: {}, bad: [] }; for (let s = 1; s <= n; s++) { const a = window.__mmgDebug.layoutAudit(s * 7919, 120000, bm); for (const k in a.n) out.n[k] = (out.n[k] || 0) + a.n[k]; out.bad.push(...a.bad.map((q) => Object.assign(q, { seed: s * 7919 }))); } return out; }, [biome, SEEDS]);
    for (const q of r.bad) { tally[q.rule] = (tally[q.rule] || 0) + 1; if (bad.length < 40) bad.push(q); }
    console.log(`${biome.padEnd(10)} ${SEEDS} worlds: ${r.n.decor} decor, ${r.n.obs} hazards, ${r.n.paths} rideables, ${r.n.hearts} hearts, ${r.n.items} items, ${r.n.structs} structures, ${r.n.cons} scene changes; violations ${r.bad.length}`);
  }
  console.log('violations by rule: ' + JSON.stringify(tally)); if (bad.length) console.log(bad.slice(0, 25).map((q) => JSON.stringify(q)).join('\n'));
  // (round 18) landings: a roll-off and a full jump from every launch lip, rail end and structure end, at the typical and the
  // fast design speed, leave at least 0.30 s (the fairness monitor's 'landing too close') before the next hazard's input point
  const ls = await page.evaluate(([n]) => { let cnt = 0; const worst = []; for (const bm of ['zurich', 'alps', 'caverns', 'oslo', 'tundra', 'birch', 'vienna', 'gorge', 'barcelona', 'volcanic']) for (let s = 1; s <= n; s++) { const a = window.__mmgDebug.landingScan(s * 7919, 160000, bm); cnt += a.n; worst.push(...a.worst.slice(0, 2).map((q) => Object.assign(q, { seed: s * 7919, bm }))); } worst.sort((a, b) => a.lead - b.lead); return { cnt, worst: worst.slice(0, 5), short: worst.filter((q) => q.lead < 0.3) }; }, [Math.ceil(SEEDS / 2)]);
  console.log(`landings: ${ls.cnt} roll-offs and jumps from lips, rail ends and structure ends; shortest lead to the next hazard ${ls.worst[0] ? ls.worst[0].lead : '-'} s (${ls.worst[0] ? ls.worst[0].kind + ' in ' + ls.worst[0].pat : ''}); under 0.30 s: ${ls.short.length}`);
  // landmarks: never overlapping each other, each in full view at some point of a visit, at three viewports
  const lm = [];
  for (const [w, h] of [[1280, 720], [1612, 822], [390, 844]]) { const g = await openGame(b, 8540, { viewport: { width: w, height: h } }); await g.page.waitForTimeout(2500); for (const bm of B) { const r = await g.page.evaluate((x) => window.__mmgDebug.landmarkCheck(x), bm); if (r.layers.length > 1 && (r.worst > 0 || r.seen.some((v) => !v))) lm.push(`${w}x${h} ${bm}: overlap ${r.worst} px, seen ${JSON.stringify(r.seen)}`); } await g.ctx.close(); }
  console.log(lm.length ? 'landmarks: ' + lm.join('; ') : 'landmarks: no overlap, each fully in view once per visit, at 1280x720, 1612x822, 390x844');
  // foreground silhouettes at runtime: a tall piece drawn at more than half opacity over the rider or the next hazard
  const fg = [];
  for (const [w, h] of [[1280, 720], [390, 844]]) for (const bm of B) {
    const g = await openGame(b, 8540, { debug: { autopilot: 'safe', startBiome: bm, timeScale: 2 }, viewport: { width: w, height: h }, touch: w < h }); await startRide(g.page);
    const r = await g.page.evaluate(() => new Promise((res) => { const D = window.__mmgDebug; const t0 = performance.now(); let frames = 0; let cover = 0; let faded = 0; const tick = () => { const f = D.fgCover(); frames++; cover += f.cover; faded += f.faded; if (performance.now() - t0 > 9000) return res({ frames, cover, faded }); requestAnimationFrame(tick); }; tick(); }));
    if (r.cover) fg.push(`${w}x${h} ${bm}: ${r.cover} frames of ${r.frames}`); tally.fgFaded = (tally.fgFaded || 0) + r.faded; await g.ctx.close();
  }
  console.log(fg.length ? 'foreground covering the action: ' + fg.join('; ') : `foreground: never over the rider or the next hazard (${tally.fgFaded} frames where a tall piece faded out of the way)`);
  assert.deepStrictEqual(errors, []); assert.strictEqual(bad.length, 0, 'layout violations'); assert.strictEqual(ls.short.length, 0, 'landings too close to the next hazard: ' + JSON.stringify(ls.short.slice(0, 5))); assert.deepStrictEqual(lm, []); assert.deepStrictEqual(fg, []);
  await b.close(); srv.close();
  // (round 21) every hazard kind stands out from what is behind it in its own scene (tests/contrast.js)
  const C = await require('./contrast').run(''); assert.deepStrictEqual(C.bad.map((q) => q.size + ' ' + q.kind), [], 'hazards below the contrast threshold'); assert.deepStrictEqual(C.missing.map((q) => q.size + ' ' + q.kind), [], 'new kinds not measured'); assert.deepStrictEqual(C.errs, []);
  // (round 26, M2 part O) and the warning sign stands out from what is behind it and from the snow, in every scene
  const Wn = await require('./contrast').runWarn(''); assert.deepStrictEqual(Wn.bad.map((q) => q.size + ' ' + q.scene), [], 'warning sign below the contrast threshold'); assert.deepStrictEqual(Wn.missing.map((q) => q.size + ' ' + q.scene), [], 'warning sign not measured'); assert.deepStrictEqual(Wn.errs, []);
  console.log('audit OK');
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
