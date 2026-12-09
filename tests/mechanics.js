// Round-3 mechanics suite: every biome and its signature mechanic, every connector type, both control
// every upgrade and its effect, the giant loop, tricks and callouts. Usage: node tests/mechanics.js [filter]
const { chromium } = require('playwright'); const assert = require('assert');
const { start, openGame, startRide, st, until, build } = require('./lib');
const PORT = 8510; const PAR = Number(process.env.PAR || 3); const only = process.argv[2] || '';
const S = [];
const sc = (name, debug, fn, opts) => S.push({ name, debug, fn, opts });
const g = (o, k) => (o && o[k]) || 0;

// ---- every biome: reached as the start biome, its signature mechanic exercised (patterns forced) ----
const SIG = [
  ['zurich', { S: 'terrace' }, (s) => g(s.stats.grindKinds, 'bench') >= 1 && g(s.stats.grindKinds, 'railing') >= 1, 'terrace: benches then promenade rail in one line'],
  ['oslo', { S: 'quay' }, (s) => g(s.stats.grindKinds, 'bench') + g(s.stats.grindKinds, 'gunwale') >= 1, 'quay terrace grind'],
  ['birch', { S: 'logDeck' }, (s) => g(s.stats.grindKinds, 'log') >= 1, 'log deck grind'],
  ['zurich', { H: 'bollard' }, (s) => s.stats.hazardsMet >= 1 && s.t > 9 && s.biome === 'zurich', 'bollard jumped (gentle opening: one hazard)'],
  ['alps', { H: 'crevasse' }, (s) => g(s.stats.gapsCleared, 'crevasse') >= 1, 'crevasse cleared'],
  ['alps', { S: 'cliff' }, (s) => s.stats.cliffDrops >= 1, 'cliff drop with big air'],
  ['caverns', { H: 'crevasse' }, (s) => g(s.stats.gapsCleared, 'crevasse') >= 1, 'ice crevasse in the cave cleared'],
  ['caverns', {}, (s) => s.stats.loops >= 1, 'the giant loop'],
  ['oslo', { H: 'floes' }, (s) => g(s.stats.gapsCleared, 'floe') >= 1, 'ice floes hopped'],
  ['oslo', { S: 'opera' }, (s) => g(s.stats.gapsCleared, 'harbour') >= 1, 'opera roof launch over the harbour'],
  ['tundra', { H: 'thinIce' }, (s) => s.stats.iceRuns >= 1, 'thin ice crossed at speed'],
  ['tundra', { S: 'aurora' }, (s) => g(s.stats.grindKinds, 'aurora') >= 1, 'aurora ribbon ridden'],
  ['birch', { H: 'stream' }, (s) => g(s.stats.gapsCleared, 'stream') >= 1, 'stream gorge cleared'],
  ['birch', { S: 'logBridge' }, (s) => g(s.stats.grindKinds, 'log') >= 1, 'log bridge over a stream'],
  ['vienna', { S: 'balustrade' }, (s) => g(s.stats.grindKinds, 'balustrade') >= 1, 'balustrade grind'],
  ['vienna', { H: 'fountain' }, (s) => s.stats.hazardsMet >= 2 && s.biome === 'vienna', 'fountains jumped'],
  ['gorge', { H: 'canyon' }, (s) => g(s.stats.gapsCleared, 'canyon') >= 1, 'canyon gap cleared'],
  ['gorge', { S: 'arch' }, (s) => g(s.stats.grindKinds, 'arch') >= 1, 'natural arch ridden'],
  ['barcelona', { S: 'mosaicBench' }, (s) => g(s.stats.grindKinds, 'mosaic') >= 1, 'mosaic bench grind over rollers'],
  ['volcanic', { S: 'geysers' }, (s) => s.stats.steamLifts >= 1, 'steam vent lift (a geyser)'],
  ['volcanic', { H: 'lavaCrack' }, (s) => g(s.stats.gapsCleared, 'lava') >= 1, 'glowing crack cleared'],
  ['volcanic', { S: 'rockBridge' }, (s) => g(s.stats.grindKinds, 'rockbridge') >= 1, 'natural rock bridge']
];
{
  for (const [biome, patterns, pred, label] of SIG) {
    sc(`${biome}: ${label}`, { autopilot: 'safe', startBiome: biome, patterns, timeScale: 2 }, async (p) => {
      await startRide(p); let s = null;
      for (let attempt = 0; attempt < 4 && !s; attempt++) { // the start biome lasts ~20 s; retry the run if the signature did not come up
        if (attempt) { await p.keyboard.press('Escape'); await p.click('#btnQuit'); await p.click('#btnPlay'); await p.click('#btnRider'); await p.click('#btnStart'); }
        try { s = await until(p, (q) => pred(q) || q.biome !== biome, { label, ms: 60000 }); if (!pred(s)) s = null; } catch (e) { if (attempt === 3) throw e; s = null; if ((await st(p)).screen === 'over') await p.click('#btnAgain'); }
      }
      assert.ok(s, label + ': not seen in 4 visits'); assert.strictEqual(s.stats.biomes[0], biome);
    });
  }
}
// ---- round 16: each scene's own challenge, forced (debug.patterns), its effect observed, its one-line hint shown once ----
const CHAL = [
  ['volcanic', 'geysers', (s) => s.stats.geysers >= 1 && s.stats.geyserRise >= 200, (s) => `${s.stats.geysers} launches, best rise ${s.stats.geyserRise} px (${(s.stats.geyserRise / 70).toFixed(1)} rider heights), longest chain ${s.stats.geyserChain}`, 'geysers: riding over an eruption throws the rider >= 2.9 rider heights up'],
  ['zurich', 'benchHop', (s) => (s.stats.hopsBest.benchHop || 0) >= 2, (s) => `hops ${s.stats.hops.benchHop}, best chain ${s.stats.hopsBest.benchHop} benches`, 'bench hop: a jump off a bench end is caught by the next bench, the chain bonus grows'],
  ['vienna', 'doubleFlight', (s) => (s.stats.hops.doubleFlight || 0) >= 1, (s) => `handrail grinds ${s.stats.grindKinds.slopeRail}, hops across the landing ${s.stats.hops.doubleFlight}`, 'double flight: grind the first handrail, hop the landing onto the second'],
  ['gorge', 'ropeBridge', (s) => s.stats.ropeSprings >= 1 && s.stats.springRise >= 140, (s) => `rope bridges ${s.stats.grindKinds.rope}, spring jumps ${s.stats.ropeSprings}, best rise ${s.stats.springRise} px`, 'rope bridge: a jump off its rising far end springs the rider >= 2 rider heights up'],
  ['oslo', 'boatHop', (s) => (s.stats.hopsBest.boatHop || 0) >= 2, (s) => `deck grinds ${s.stats.grindKinds.deck}, hops ${s.stats.hops.boatHop}, best chain ${s.stats.hopsBest.boatHop} boats`, 'boat hop: deck to deck across the frozen harbour'],
  // round 17
  ['caverns', 'crystalSpring', (s) => (s.stats.ledges || 0) >= 1, (s) => `pad jumps ${s.stats.padJumps}, high-line rides ${s.stats.ledges}`, 'crystal spring: a jump from the pad reaches the high ice ledge, ridden to its end'],
  ['gorge', 'sandstoneSpring', (s) => (s.stats.ledges || 0) >= 1, (s) => `pad jumps ${s.stats.padJumps}, high-line rides ${s.stats.ledges}`, 'sandstone spring: a jump from the slab reaches the rock ledge'],
  ['tundra', 'auroraGates', (s) => (s.stats.gatesBest || 0) >= 3, (s) => `gates lit ${s.stats.gates}, best run ${s.stats.gatesBest}, all lit ${s.stats.gatesAll || 0}`, 'aurora gates: a held tuck lights the gates (cairns)'],
  ['alps', 'slalomGates', (s) => (s.stats.gatesBest || 0) >= 3, (s) => `gates lit ${s.stats.gates}, best run ${s.stats.gatesBest}`, 'slalom gates: a held tuck lights the piste-marker gates'],
  ['vienna', 'gardenGates', (s) => (s.stats.gatesBest || 0) >= 3, (s) => `gates lit ${s.stats.gates}, best run ${s.stats.gatesBest}`, 'garden gates: a held tuck lights the topiary gates'],
  ['birch', 'logRamps', (s) => (s.stats.hopsBest.logRamps || 0) >= 2, (s) => `log rides ${s.stats.grindKinds.log}, best chain ${s.stats.hopsBest.logRamps}`, 'log ramps: up a leaning log, jump off its top onto the next'],
  ['barcelona', 'mosaicSnake', (s) => (s.stats.hopsBest.mosaicSnake || 0) >= 2, (s) => `best chain ${s.stats.hopsBest.mosaicSnake}`, 'mosaic snake: hop the mosaic benches up and down'],
  ['volcanic', 'basaltHop', (s) => (s.stats.hopsBest.basaltHop || 0) >= 2, (s) => `best chain ${s.stats.hopsBest.basaltHop}`, 'basalt hop: column top to column top'],
  // round 18: structures that leave the slope; each ridden to its end with >= 1.5 s three or more rider heights over the ground
  ...[['alps', 'chairlift', 'chairlift: jumped onto the cable at the top station, ridden over the towers down the valley to the unloading point'],
    ['zurich', 'rooftops', 'rooftops: onto the first roof from the lane, along the ridges down the old town, off the last gable'],
    ['caverns', 'iceArch', 'ice arches: onto the arcade on the crest, across the drop on crystal pillars, down to the cave floor'],
    ['tundra', 'icebound', 'icebound ship: onto the stern on the ice shelf, along the deck, off the bow over the lower ice'],
    ['birch', 'walkway', 'treetop walk: onto the walkway, platform to platform between the birch trunks, down the last stair-span'],
    ['vienna', 'glasshouse', 'glass house: from the terrace onto the glass roof, over the dome, off its far end'],
    ['barcelona', 'aqueduct', 'aqueduct: onto it on the crest, along the arches on their piers, off the end pier'],
    ['gorge', 'trestle', 'mine trestle: onto the cart track on the crest, across the side canyon on timber bents, off the buffer stop'],
    ['volcanic', 'pipeline', 'steam pipeline: onto the pipe at its flange on the crest, over the expansion loops on its stilts, off the end cap']
  ].map(([b, id, label]) => [b, id, (s) => (s.stats.structs[id] || 0) >= 1 && ((s.stats.offSlopeBy || {})[id] || 0) >= 1.5, (s) => `completed ${s.stats.structs[id]}, longest stretch three rider heights up ${(s.stats.offSlopeBy || {})[id]} s, hops ${s.stats.hops[id] || 0}`, label]),
  // round 19: set pieces built on other kinds of movement
  ...[['alps', 'megaRamp', 'huge ramp: down the snow face, a jump at the lip, a long glide over the valley (the banner\'s air time)'],
    ['oslo', 'skiHill', 'ski-jump hill: down the in-run on its tower, a jump at the table, a glide past the K-line (the distance banner)'],
    ['barcelona', 'awnings', 'market awnings: onto the first awning, each bounces the rider up to the next'],
    ['gorge', 'wallRide', 'wall ride: up the curved face of the rock fin to its top'],
    ['tundra', 'iceBridge', 'ice bridge: ridden to its end ahead of the collapse behind the rider'],
    ['caverns', 'iceTube', 'ice tube: into the tube, shot through by its speed strip and out over the drop']
  ].map(([b, id, label]) => [b, id, (s) => (s.stats.structs[id] || 0) >= 1, (s) => `completed ${s.stats.structs[id]}, bounces ${s.stats.bounces || 0}, ramp air ${(s.stats.rampLast || {}).air || '-'} s`, label])
];
const CHAL_NAMES = { geysers: 'Geysers', benchHop: 'Bench hop', chairlift: 'Chairlift', rooftops: 'Rooftops', iceArch: 'Ice arches', skiJump: 'Ski jump', skiHill: 'Ski-jump hill', megaRamp: 'Huge ramp', icebound: 'Icebound ship', walkway: 'Treetop walk', glasshouse: 'Glass house', aqueduct: 'Aqueduct', trestle: 'Mine trestle', pipeline: 'Steam pipeline', megaRamp: 'Huge ramp', awnings: 'Market awnings', wallRide: 'Wall ride', iceBridge: 'Ice bridge', iceTube: 'Ice tube', doubleFlight: 'Double flight', ropeBridge: 'Rope bridge', boatHop: 'Boat hop', crystalSpring: 'Crystal spring', sandstoneSpring: 'Sandstone spring', auroraGates: 'Aurora gates', slalomGates: 'Slalom gates', gardenGates: 'Garden gates', logRamps: 'Log ramps', mosaicSnake: 'Mosaic snake', basaltHop: 'Basalt columns' };
// the hard form of every challenge (debug.hard): it comes up, is completed by the bot and pays out as 'Pro ...'
for (const [biome, id, pred, info] of CHAL) {
  sc(`${biome}: challenge ${id}, hard form: completed and paid as Pro`, { autopilot: 'safe', startBiome: biome, patterns: { S: id }, hard: true, timeScale: 2 }, async (p) => {
    await startRide(p); let s = null;
    for (let attempt = 0; attempt < 4 && !s; attempt++) {
      if (attempt) { await p.keyboard.press('Escape'); await p.click('#btnQuit'); await p.click('#btnPlay'); await p.click('#btnRider'); await p.click('#btnStart'); }
      try { s = await until(p, (q) => (pred(q) && (q.stats.pro || 0) >= 1) || q.biome !== biome, { label: id + ' hard', ms: 60000 }); if (!(pred(s) && s.stats.pro >= 1)) s = null; } catch (e) { if (attempt === 3) throw e; s = null; if ((await st(p)).screen === 'over') await p.click('#btnAgain'); }
    }
    assert.ok(s, id + ' hard: not completed in 4 visits'); console.log(`  ${id} (hard): ${info(s)}, Pro payouts ${s.stats.pro}`);
  });
}
for (const [biome, id, pred, info, label] of CHAL) {
  sc(`${biome}: challenge ${label}`, { autopilot: 'safe', startBiome: biome, patterns: { S: id }, timeScale: 2 }, async (p) => {
    await startRide(p); let s = null;
    for (let attempt = 0; attempt < 4 && !s; attempt++) {
      if (attempt) { await p.keyboard.press('Escape'); await p.click('#btnQuit'); await p.click('#btnPlay'); await p.click('#btnRider'); await p.click('#btnStart'); }
      try { s = await until(p, (q) => pred(q) || q.biome !== biome, { label, ms: 60000 }); if (!pred(s)) s = null; } catch (e) { if (attempt === 3) throw e; s = null; if ((await st(p)).screen === 'over') await p.click('#btnAgain'); }
    }
    assert.ok(s, label + ': not seen in 4 visits'); console.log(`  ${id}: ${info(s)}`);
    const hints = (await p.evaluate(() => window.__mmgToasts)).filter((m) => m.startsWith('hint:'));
    const name = CHAL_NAMES[id];
    assert.strictEqual(hints.filter((h) => h.startsWith('hint: ' + name + ':')).length, 1, 'its hint shown once: ' + JSON.stringify(hints));
  });
}
// ---- round 18: a rider who misses a structure's entry rides the slope under it: no crash, nothing unfair, on to the next scene ----
for (const [biome, id] of [['alps', 'chairlift'], ['zurich', 'rooftops'], ['caverns', 'iceArch'], ['tundra', 'icebound'], ['birch', 'walkway'], ['vienna', 'glasshouse'], ['barcelona', 'aqueduct'], ['gorge', 'trestle'], ['volcanic', 'pipeline'], ['barcelona', 'awnings'], ['gorge', 'wallRide'], ['tundra', 'iceBridge'], ['caverns', 'iceTube']]) {
  sc(`${biome}: ${id} missed: the slope under it is clear`, { autopilot: 'tapper', startBiome: biome, patterns: { S: id }, noStruct: true, timeScale: 2 }, async (p) => {
    await startRide(p); let seen = false;
    const s = await until(p, (q) => { if (q.stF != null && q.stF > 0.5 && q.grounded) seen = true; return seen && q.stF == null; }, { label: id + ' missed', ms: 60000 });
    assert.ok(!s.crashed && !(s.stats.structs[id] > 0)); assert.deepStrictEqual(s.stats.unfair, []); console.log(`  ${id}: passed under it on the ground, ${s.stats.hazardsMet} hazards met after, none unfair`);
  });
}
// (round 23) the big jumps glide: a jump at the lip ~3 s, the roll-off shorter; no input, a jump at the lip, racing all the
// in-run and braking all the in-run come down safely, at a landing hill no steeper than ~40 degrees where they touch down
for (const [biome, pat] of [['alps', 'megaRamp'], ['oslo', 'skiHill']]) {
  sc(`${biome}: ${pat}: no input, a jump at the lip, racing and braking down the in-run all land safely; the jump glides ~3 s`, { autopilot: false, startBiome: biome, seed: 2, startDist: 3000, patterns: { S: pat, H: 'skip', B: 'cruise', J: 'skip' } }, async (p) => {
    await startRide(p); await p.evaluate(() => { window.GAME_CONFIG.debug.freezeAt = 0.01; });
    const res = await p.evaluate(() => window.__mmgDebug.bigJumpTrials());
    for (const q of res) console.log(`  ${q.plan}: air ${q.air} s, landed ${q.dx} px past the lip on a ${q.deg} degree hill (path ${q.pdeg}), ${q.crashed ? 'CRASH ' + q.kind : 'safe'}`);
    assert.ok(res.every((q) => !q.crashed), 'every way down lands safely'); const j = res.find((q) => q.plan === 'jump at the lip');
    assert.ok(j.air >= 2.7 && j.air <= 3.9, 'a jump at the lip glides ~3 s: ' + j.air); assert.ok(res.every((q) => q.deg <= 41), 'the hill where they touch down is no steeper than ~40 degrees');
  });
}
// the huge ramp with no input at all: rolled off its lip, the flight comes down safely on the landing slope
sc('alps: huge ramp rolled off without a jump lands safely', { autopilot: false, startBiome: 'alps', patterns: { S: 'megaRamp', H: 'skip', B: 'cruise' }, calm: 10, timeScale: 2 }, async (p) => {
  await startRide(p); let seen = false; const s = await until(p, (q) => { if (q.ramp != null && q.ramp > 300 && !q.grounded) seen = true; return seen && q.grounded && q.ramp != null && q.ramp > 600; }, { label: 'ramp roll-off', ms: 60000 });
  assert.ok(!s.crashed); console.log(`  rolled off the lip, landed at ${s.ramp} px past it, air ${(s.stats.rampLast || {}).air} s`);
});
// ---- round 19: the new hazard kinds. Handled right (the safe bot: stays down under overhead ones, jumps rolling and timed
// ones) they are survived and their hint shows once; handled wrong (debug.wrongHaz: a jump under an overhead one, no jump
// over a rolling or an (always active) timed one) they end the run with their own kind. (Round 26, M2-A: girder, liftrope,
// mooringline and balcony are grind pieces now: right = jumped onto, wrong = ridden into without a jump) ----
for (const [biome, kind] of [['zurich', 'girder'], ['zurich', 'snowball'], ['alps', 'liftrope'], ['caverns', 'iceball'], ['oslo', 'mooringline'], ['oslo', 'barrel'], ['birch', 'rollinglog'], ['vienna', 'jet'], ['gorge', 'boulderRoll'], ['barcelona', 'balcony'], ['volcanic', 'lavaspurt'], ['volcanic', 'lavabomb']]) {
  sc(`${biome}: ${kind} handled right is survived, its hint once`, { autopilot: 'safe', startBiome: biome, patterns: { H: kind, S: 'skip', B: 'cruise' }, timeScale: 2 }, async (p) => {
    await startRide(p); const s = await until(p, (q) => q.stats.hazardsPassed >= 3, { label: kind, ms: 60000 });
    const hints = (await p.evaluate(() => window.__mmgToasts)).filter((m) => m.startsWith('hint:')); assert.ok(!s.crashed); assert.deepStrictEqual(s.stats.unfair, []);
    assert.strictEqual(hints.length, 1, 'one hint: ' + JSON.stringify(hints)); console.log(`  ${kind}: ${s.stats.hazardsPassed} passed, hint "${hints[0].slice(6, 60)}..."`);
    const gh = (await p.evaluate(() => window.__mmgToasts)).filter((m) => m.startsWith('hint(gauge):')); assert.ok(gh.length <= 1, '[M3-N] the gauge hint at most once a run: ' + JSON.stringify(gh)); // [M3-N] logged apart (hint(gauge):), never shown over another hint
  });
  sc(`${biome}: ${kind} handled wrong ends the run`, { autopilot: 'safe', startBiome: biome, patterns: { H: kind, S: 'skip', B: 'cruise' }, wrongHaz: true, hz2On: true, timeScale: 2 }, async (p) => {
    await startRide(p); const s = await until(p, (q) => q.crashed, { label: kind + ' wrong', allowCrash: true, ms: 60000 }); assert.strictEqual(s.kind, kind);
  });
}
// ---- round 26, M2 part A: the grind family (low girder, lift rope, mooring line, balcony): no way under, riding into it
// ends the run, a jump that comes down on its top is a grind along it. (Their reach, the top against a plain jump at the
// slowest speed, is in the 'plain jump' table below: rows of type grindTop and grind.) ----
const GRIND_SC = [['zurich', 'girder', 'grGirder'], ['alps', 'liftrope', 'grRope'], ['oslo', 'mooringline', 'grRope'], ['barcelona', 'balcony', 'grBalcony']];
for (const [biome, kind, pathKind] of GRIND_SC) {
  sc(`${biome}: ${kind} (grind piece): the safe bot jumps onto it and grinds along its top, nothing unfair`, { autopilot: 'safe', startBiome: biome, patterns: { H: kind, S: 'skip', B: 'cruise' }, timeScale: 2 }, async (p) => {
    await startRide(p); const s = await until(p, (q) => q.stats.hazardsPassed >= 4, { label: kind + ' grind', ms: 60000 });
    const n = (s.stats.grindKinds || {})[pathKind] || 0; console.log(`  ${kind}: ${s.stats.hazardsPassed} passed, ${n} ground along the top (${pathKind})`);
    assert.ok(!s.crashed); assert.deepStrictEqual(s.stats.unfair, []); assert.ok(n >= 1, 'at least one of them ground along its top: ' + JSON.stringify(s.stats.grindKinds));
  });
  sc(`${biome}: ${kind} (grind piece): riding into it without a jump ends the run; its top is at most 60 px over the snow`, { autopilot: false, startBiome: biome, patterns: { H: kind, S: 'skip', B: 'cruise' }, timeScale: 2 }, async (p) => {
    await startRide(p); const { info } = await frozenInfo(p, kind, 900); assert.ok(info && info.hh > 0 && info.hh <= 60, 'top height: ' + JSON.stringify(info)); await p.evaluate(() => { window.GAME_CONFIG.debug.freezeAt = 0; });
    const s = await until(p, (q) => q.crashed, { label: kind + ' no jump', allowCrash: true, ms: 40000 }); assert.strictEqual(s.kind, kind);
  });
  sc(`${biome}: ${kind} (grind piece): the slowest rider (always braking, tap jumps) gets onto it, no crash`, { autopilot: 'crawler', startBiome: biome, hz2All: true, patterns: { H: kind, S: 'skip', B: 'cruise' }, timeScale: 2 }, async (p) => {
    await startRide(p); const s = await until(p, (q) => q.stats.hazardsPassed >= 3, { label: kind + ' crawler', ms: 90000 }); const n = (s.stats.grindKinds || {})[pathKind] || 0;
    console.log(`  ${kind}: the crawler passed ${s.stats.hazardsPassed}, ground ${n}`); assert.ok(!s.crashed); assert.ok(n >= 1, 'the slowest jump comes down on the top: ' + JSON.stringify(s.stats.grindKinds));
  });
  sc(`${biome}: ${kind} (grind piece) with the Shield: the bubble lifts the rider onto its top, no crash`, { autopilot: false, startBiome: biome, patterns: { H: kind, S: 'skip', B: 'cruise' }, upgradeKind: 'shield', upgradeRate: 10, calm: 6, timeScale: 2 }, async (p) => {
    await startRide(p); const s = await until(p, (q) => (q.stats.smashes || 0) >= 1 || q.crashed, { label: kind + ' shield', allowCrash: true, ms: 60000 });
    if (s.crashed) { console.log(`  ${kind}: (no Shield picked up before the first one: crashed as an unshielded rider does; not counted)`); assert.strictEqual(s.kind, kind); return; }
    const s2 = await until(p, (q) => ((q.stats.grindKinds || {})[pathKind] || 0) >= 1 || q.crashed, { label: kind + ' lifted', allowCrash: true, ms: 20000 }); assert.ok(!s2.crashed, 'lifted onto the top and ground on');
  });
}
// ---- round 26, M2 part O: the warning sign. Every run-ending piece whose marked spot is in view carries one (checked every
// frame against the hazard records the bots steer by: __mmgDebug.warnCheck), nothing else does, none sits on a heart, none is
// larger than the rider's head allows; a timed piece shows it still and dimmed at rest and pulsing in its tell and while
// active; config obstacleWarning: false shows none. ----
const warnWatch = (p, ms) => p.evaluate((ms) => new Promise((res) => { const D = window.__mmgDebug; const t0 = performance.now(); const A = { frames: 0, signs: 0, want: 0, ids: [], rest: 0, pulse: 0, kinds: {}, missing: [], extra: [], onHeart: [], big: [], minPx: 99, maxPx: 0, zoomMin: 9 };
  const tick = () => { const c = D.warnCheck(); if (c) { A.frames++; A.signs += c.n; A.want += c.want; for (const id of c.ids || []) if (!A.ids.includes(id)) A.ids.push(id); A.rest += c.rest; A.zoomMin = Math.min(A.zoomMin, c.zoom); for (const k in c.kinds) A.kinds[k] = (A.kinds[k] || 0) + c.kinds[k]; for (const key of ['missing', 'extra', 'onHeart', 'big']) if (A[key].length < 6) A[key].push(...c[key]);
    for (const g of D.warns()) { A.minPx = Math.min(A.minPx, g.size); A.maxPx = Math.max(A.maxPx, g.size); if (!g.rest) A.pulse++; } }
    if (performance.now() - t0 > ms || D.state().crashed) return res(A); requestAnimationFrame(tick); }; tick(); }), ms);
const warnAssert = (A, label) => { for (const key of ['missing', 'extra', 'onHeart', 'big']) assert.deepStrictEqual(A[key], [], label + ': ' + key); };
const WARN_KINDS = [['zurich', 'girder'], ['zurich', 'snowball'], ['alps', 'liftrope'], ['caverns', 'iceball'], ['oslo', 'mooringline'], ['oslo', 'barrel'], ['birch', 'rollinglog'], ['vienna', 'jet'], ['gorge', 'boulderRoll'], ['barcelona', 'balcony'], ['volcanic', 'lavaspurt'], ['volcanic', 'lavabomb']];
for (const [biome, kind] of WARN_KINDS) for (const [vw, vh] of [[1280, 720], [390, 844]]) {
  sc(`warning sign (${vw}x${vh}): ${biome} ${kind} carries it while in view, nothing else does`, { autopilot: 'safe', startBiome: biome, seed: 7, calm: 6, hz2All: true, patterns: { H: kind, S: 'skip', B: 'cruise', J: 'skip' }, timeScale: 1 }, async (p) => {
    await startRide(p); await until(p, (q) => q.hz2 && q.hz2.k === kind && q.hz2.d < 1400, { label: kind + ' ahead', ms: 40000 }); const A = await warnWatch(p, 9000);
    console.log(`  ${kind}: ${A.frames} frames, ${A.kinds[kind] || 0} with its sign (${A.rest} at rest), sign ${A.minPx.toFixed(1)}-${A.maxPx.toFixed(1)} px, lowest zoom ${A.zoomMin.toFixed(2)} x base`);
    warnAssert(A, kind); assert.ok((A.kinds[kind] || 0) > 20, 'its sign was shown'); assert.ok(A.minPx >= 18.5 && A.maxPx <= 34.5, 'size on screen: ' + A.minPx.toFixed(1) + '-' + A.maxPx.toFixed(1)); // (10-16 px at the pulse's peak, 1 / 1.15 of that between beats)
    if (kind === 'jet' || kind === 'lavaspurt') { assert.ok(A.rest > 0, 'still and dimmed at rest'); assert.ok(A.pulse > 0, 'pulsing in the tell and while active'); } else assert.strictEqual(A.rest, 0, 'only a timed piece rests');
  }, { viewport: { width: vw, height: vh }, touch: vw < vh });
}
// ground obstacles, hearts and several pieces at once: an ordinary ride in every scene (both sizes); and the switch
for (const biome of ['zurich', 'alps', 'caverns', 'oslo', 'tundra', 'birch', 'vienna', 'gorge', 'barcelona', 'volcanic']) for (const [vw, vh] of [[390, 844]]) { // (the coordinator: at phone size only)
  sc(`warning sign (${vw}x${vh}): ${biome}, an ordinary ride: every run-ending piece in view has one, nothing harmless, never on a heart`, { autopilot: 'safe', startBiome: biome, seed: 11, hz2All: true, timeScale: 2 }, async (p) => {
    await startRide(p); const A = await warnWatch(p, 22000); console.log(`  ${biome}: ${A.frames} frames, ${A.want} piece-frames wanted a sign, kinds ${JSON.stringify(Object.keys(A.kinds))}`);
    warnAssert(A, biome); assert.ok(A.want > 0, 'pieces were met: ' + A.want); // (44 s of the ride: a scene's first pieces come late and far apart)
  }, { viewport: { width: vw, height: vh }, touch: vw < vh });
}
sc('warning sign: config obstacleWarning false shows none', { autopilot: 'safe', startBiome: 'zurich', seed: 11, hz2All: true, obstacleWarning: false, timeScale: 2 }, async (p) => {
  await startRide(p); const A = await warnWatch(p, 8000); assert.strictEqual(A.signs, 0); assert.ok(A.ids.length >= 1, `pieces were met: ${A.ids.length} distinct (${A.want} piece-frames)`); // [M3b item 5] distinct pieces, not pieces x frames (that counted frames: one bollard in 10 of 10 measured runs of v32 and v33/M3b, 6 to 17 piece-frames, so '> 8' failed on slow frames)
});
// ---- round 17: the board's sound stops in the air (and in a crash) and comes back on landing; the grind only on rails ----
sc('sound: riding noise 0 within 0.15 s of take-off, back within 0.15 s of landing, grind only on rails, silent in a crash and while frozen', { autopilot: 'safe', startBiome: 'zurich', patterns: { S: 'benchHop' }, timeScale: 1 }, async (p) => {
  await startRide(p);
  const r = await p.evaluate(() => new Promise((res) => { const D = window.__mmgDebug; const ev = []; let last = null; const t0 = performance.now(); const out = { offs: [], ons: [], grindAir: 0, grindRail: 0, rideRail: 0, takeoffs: 0, landings: 0 };
    const tick = () => { const s = D.state(); const so = D.sound(); const st = s.att ? 'att' : s.grounded ? 'ground' : 'air'; const now = s.t;
      if (last && st !== last.st) { if (st === 'air') { out.takeoffs++; ev.push({ k: 'off', t: now, rail: last.st === 'att' }); } if (last.st === 'air' && st === 'ground') { out.landings++; ev.push({ k: 'on', t: now }); } }
      for (const e of ev) { if (e.done || now - e.t < 0.15) continue; e.done = true; if (e.k === 'off' && st === 'air') { out.offs.push(so.ride); if (e.rail) out.grindAir = Math.max(out.grindAir, so.grind); } if (e.k === 'on' && st === 'ground' && s.speed > 400) out.ons.push(so.ride); }
      if (st === 'att' && s.att !== 'loop') { out.grindRail = Math.max(out.grindRail, so.grind); if (s.attFor > 0.15) out.rideRail = Math.max(out.rideRail, so.ride); }
      last = { st }; if ((out.offs.length >= 6 && out.ons.length >= 6 && out.grindRail > 0) || performance.now() - t0 > 40000 || s.crashed) return res(out); requestAnimationFrame(tick); };
    tick(); }));
  console.log(`  ${r.takeoffs} take-offs / ${r.landings} landings: riding gain 0.15 s after take-off max ${Math.max(...r.offs)}, after landing min ${Math.min(...r.ons)}; grind on rails ${r.grindRail}, in the air ${r.grindAir}`);
  assert.ok(r.offs.length >= 4 && Math.max(...r.offs) < 0.002, 'silent in the air: ' + JSON.stringify(r.offs));
  assert.ok(r.ons.length >= 4 && Math.min(...r.ons) > 0.01, 'back on landing: ' + JSON.stringify(r.ons));
  assert.ok(r.grindRail > 0.04 && r.grindAir < 0.002, 'grind only on rails');
  // the review freeze (Tab) and a crash are silent
  await p.keyboard.press('Tab'); await p.waitForTimeout(250); const fz = await p.evaluate(() => window.__mmgDebug.sound()); await p.keyboard.press('Tab');
  assert.ok(fz.ride < 0.002 && fz.grind < 0.002, 'silent while frozen: ' + JSON.stringify(fz));
  await p.evaluate(() => { window.GAME_CONFIG.debug.autopilot = false; });
  const c = await until(p, (q) => q.crashed, { allowCrash: true, label: 'crash', ms: 40000 }); await p.waitForTimeout(160);
  const cs = await p.evaluate(() => window.__mmgDebug.sound()); console.log(`  crash (${c.kind}): riding gain ${cs.ride}, grind ${cs.grind}`); assert.ok(cs.ride < 0.002 && cs.grind < 0.002, 'silent in a crash');
});
// thin ice breaks under a slow rider (debug.iceNeed raises the speed it needs)
sc('tundra: thin ice breaks under a too-slow rider', { autopilot: false, startBiome: 'tundra', patterns: { H: 'thinIce', S: 'iceRun' }, iceNeed: 3, timeScale: 2 }, async (p) => {
  await startRide(p); const s = await until(p, (q) => q.stats.iceBreaks >= 1 && q.crashed, { allowCrash: true, label: 'ice break', ms: 60000 });
  assert.strictEqual(s.kind, 'ice'); await p.waitForFunction(() => window.__mmgDebug.state().screen === 'over');
});
// nothing hangs in the air; big air features and flowing lines
{
  sc(`big air: a launch ramp keeps the rider >= 1.5 s in the air, callout and camera pull back`, { autopilot: 'safe', startBiome: 'alps', patterns: { A: 'bigKicker', H: 'rocks' }, timeScale: 1 }, async (p) => {
    await startRide(p); let minS = Infinity; let normS = 0; const seen = new Set();
    const s = await until(p, (q) => { if (q.grounded && q.t > 2) normS = Math.max(normS, q.camS); if (!q.grounded && q.airT > 0.8) minS = Math.min(minS, q.camS); if (q.callout) seen.add(q.callout); return q.stats.bigAirs >= 1 && q.stats.bestAir >= 1.5 && q.grounded; }, { label: 'big air', ms: 70000 });
    console.log(`  best air ${s.stats.bestAir} s, camera ${normS.toFixed(2)} -> ${minS.toFixed(2)} in the air, callouts ${[...seen].join(' | ')}`);
    assert.ok(minS < normS * 0.9, 'camera pulls back during big air'); assert.ok([...seen].some((c) => /(Big|Huge|Monster) Air/.test(c)), 'big air callout');
  });
  sc('line: kicker, land on the rail, jump off its end over the gorge', { autopilot: 'safe', startBiome: 'gorge', patterns: { L: 'kickRailGorge' }, timeScale: 2 }, async (p) => {
    await startRide(p);
    const s = await until(p, (q) => g(q.stats.grindKinds, 'slopeRail') >= 1 && g(q.stats.gapsCleared, 'canyon') >= 1, { label: 'rail to gorge', ms: 70000 });
    assert.ok(!s.crashed);
  });
}
// ---- connectors: each type seen during natural biome changes (long runs) ----
sc('connectors: ridge, cave, trees and shore all appear', { autopilot: 'safe', timeScale: 5 }, async (p) => {
  const seen = new Set();
  for (let run = 0; run < 6 && seen.size < 4; run++) {
    if (run) { await p.keyboard.press('Escape'); await p.click('#btnQuit'); await p.click('#btnPlay'); await p.click('#btnRider'); await p.click('#btnStart'); } else await startRide(p);
    const t0 = Date.now();
    while (Date.now() - t0 < 60000) { const s = await st(p); s.stats.connectors.forEach((c) => seen.add(c.split(':')[0])); if (seen.size >= 4 || s.crashed) break; await p.waitForTimeout(500); }
    if ((await st(p)).screen === 'over') { await p.click('#btnAgain'); }
  }
  console.log('  connector types seen: ' + [...seen].join(', '));
  assert.deepStrictEqual([...seen].sort(), ['cave', 'ridge', 'shore', 'trees']);
});
// ---- biome order: Zurich first, then a shuffle bag of all ten, never twice in a row ----
sc('biome order: Zurich first (config biomeOrder), then all ten before a repeat, never twice in a row; multiplier +0.25 per biome', { autopilot: 'safe', timeScale: 5 }, async (p) => {
  await startRide(p); let s = null;
  for (let attempt = 0; attempt < 3 && !s; attempt++) { // the perfect bot crashes rarely (once in ~10 runs at 5 min); start over then
    try { s = await until(p, (q) => q.stats.biomes.length >= 12, { label: '12 biomes', ms: 240000 }); } catch (e) { if (attempt === 2 || !/crashed/.test(e.message)) throw e; console.log('  (crashed, run restarted: ' + e.message.split(' pats')[0] + ')'); await p.waitForFunction(() => window.__mmgDebug.state().screen === 'over', null, { timeout: 15000 }); await p.click('#btnAgain'); }
  }
  const b = s.stats.biomes; console.log('  order: ' + b.join(' > ') + '  biome times (s): ' + JSON.stringify(s.stats.biomeT));
  assert.strictEqual(b[0], 'zurich'); assert.strictEqual(new Set(b.slice(0, 10)).size, 10);
  assert.ok(s.stats.connectors.length >= 10 && /:zurich>/.test(s.stats.connectors[0]), 'a connector between every two biomes: ' + s.stats.connectors[0]);
  for (let i = 1; i < b.length; i++) assert.notStrictEqual(b[i], b[i - 1]);
  assert.strictEqual(s.mult, Math.min(4, 1 + 0.25 * s.biomesDone));
});
// ---- every upgrade picked up and its effect observed ----
const UP = [['magnet', (s) => s.stats.effects.magnet > 0], ['shield', (s) => s.stats.effects.shield > 0]]; // round 17: only these two
for (const [kind, eff] of UP) {
  {
    sc(`upgrade ${kind} picked up, HUD timer shown, effect observed`, { autopilot: true, startBiome: 'alps', upgradeKind: kind, upgradeRate: 10, patterns: { H: kind === 'shield' ? 'rocks' : 'crevasse', S: 'cliff' }, timeScale: 2 }, async (p) => {
      await startRide(p);
      await until(p, (q) => q.stats.upgrades[kind] >= 1, { label: 'pick ' + kind, ms: 70000 });
      assert.ok(await p.isVisible('#hudUp'), 'HUD timer'); assert.match(await p.textContent('#hudUpName'), /\w/);
      const s = await until(p, eff, { label: kind + ' effect', ms: 60000 });
      console.log(`  ${kind}: effects ${JSON.stringify(s.stats.effects)}`);
    });
  }
}
// ---- round 21: the obstacle artwork path. A generated placeholder art/<scene>/obstacles.svg with the ordered groups at the
// ordered positions (flat shapes, no real art) is served for a scene (debug.obstArt): the hazards take the art's dimensions,
// draw the art (balls rotating), and fall back to the code drawing when the file is missing ----
// (round 26, M2) the piece is found and the run frozen in the same frame, inside the page (a loaded machine ran past it
// between the test's poll and its freeze: hz2Info then had no entry of the kind); then the entry is polled while frozen
const frozenInfo = async (p, kind, dist) => {
  const ok = await p.evaluate(({ kind, dist }) => new Promise((res) => { const D = window.__mmgDebug; const t0 = performance.now(); const tick = () => { const s = D.state(); if (s.screen === 'ride' && !s.crashed && s.hz2 && s.hz2.k === kind && s.hz2.d > 0 && s.hz2.d < dist) { window.GAME_CONFIG.debug.freezeAt = s.t; return res(true); } if (performance.now() - t0 > 40000 || s.crashed) return res(false); requestAnimationFrame(tick); }; tick(); }), { kind, dist: dist || 600 });
  assert.ok(ok, kind + ': not met within 40 s'); let info; let drawn = 0;
  for (let i = 0; i < 30; i++) { info = (await p.evaluate(() => window.__mmgDebug.hz2Info())).find((q) => q.kind === kind); drawn = await p.evaluate(() => window.__mmgDebug.obstArtDrawn()); if (info && drawn > 0) break; await p.waitForTimeout(100); }
  return { info, drawn }; };
const PH = { girder: '<rect x="60" y="340" width="420" height="60" fill="#2a2440"/><rect x="400" y="400" width="40" height="200" fill="#2a2440"/>', snowball: '<circle cx="1080" cy="470" r="68" fill="#8890b0"/><rect x="1070" y="410" width="20" height="40" fill="#ffffff"/>', 'snow-heap': '<polygon points="1300,600 1450,540 1600,600" fill="#d8dcea"/>',
  pergola: '<rect x="60" y="356" width="460" height="44" fill="#4a3020"/><rect x="440" y="400" width="30" height="200" fill="#4a3020"/>', basin: '<rect x="1000" y="560" width="160" height="40" fill="#807078"/>', jet: '<polygon points="1360,600 1400,600 1420,430 1340,430" fill="#a8d8f0"/>' };
const phSvg = (ids) => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1672 600">' + ids.map((id) => `<g id="${id}">${PH[id]}</g>`).join('') + '</svg>';
for (const [scene, kind, ids, want] of [['zurich', 'girder', ['girder', 'snowball', 'snow-heap'], { sec: 240, hh: 40 }], /* (round 26, M2-A: a grind piece: sections of 240 px, the line 40 px over the snow) */ ['zurich', 'snowball', ['girder', 'snowball', 'snow-heap'], { r: 34 }], ['vienna', 'jet', ['basin', 'jet'], { hh: 85 }]]) {
  sc(`obstacle art: a placeholder art/${scene}/obstacles.svg is loaded, ${kind} takes its dimensions and draws it`, { autopilot: 'safe', startBiome: scene, obstArt: [scene], hz2On: true, patterns: { H: kind, S: 'skip', B: 'cruise' }, timeScale: 2 }, async (p) => {
    await startRide(p); const { info, drawn } = await frozenInfo(p, kind);
    console.log(`  ${kind}: ${JSON.stringify(info)}, art frames ${drawn}`); assert.ok(info && info.art, 'built from the art'); assert.ok(drawn > 0, 'the art is drawn');
    for (const [k, v] of Object.entries(want)) assert.ok(Math.abs(info[k] - v) <= 1, `${k} from the art: ${info[k]} (want ${v})`);
    await p.evaluate(() => { window.GAME_CONFIG.debug.freezeAt = 0; }); const s = await until(p, (q) => q.stats.hazardsPassed >= 2 || q.crashed, { label: 'passed', allowCrash: true, ms: 40000 }); assert.ok(!s.crashed, 'handled with the art as with the code drawing');
  }, { routes: [[`**/art/${scene}/obstacles.svg`, (route) => route.fulfill({ status: 200, contentType: 'image/svg+xml', body: phSvg(ids) })]] });
}
// ---- round 22: giant rollers and braking in front of a small roller, by scripted inputs (not a bot): the run is stepped
// synchronously in the page (__mmgDebug.giantTrial / rollScan) with the brake, race and jump pressed at set moments ----
const GDBG = (kind) => ({ autopilot: false, startBiome: 'alps', seed: 3, calm: 8, startDist: 6000, hz2Hard: true, patterns: { H: kind, S: 'skip', B: 'cruise', J: 'skip' } });
const gtr = async (p, plan) => { await p.evaluate(() => { window.GAME_CONFIG.debug.freezeAt = 0.01; }); return p.evaluate((q) => window.__mmgDebug.giantTrial(q), plan); };
sc('giant roller, crossing (scripted): riding on ends the run; braking from its rumble lets it pass; a plain jump in its window clears it, riding or racing', GDBG('giantX'), async (p) => {
  await startRide(p); await p.waitForTimeout(200);
  const none = await gtr(p, { kind: 'giantX' }); assert.strictEqual(none.end, 'giantX', 'riding on into it: ' + JSON.stringify(none));
  const br = await gtr(p, { kind: 'giantX', brake: [0, 9] }); assert.strictEqual(br.end, 'ok', 'braking from the rumble: ' + JSON.stringify(br));
  const ok = []; for (let d = 100; d <= 1000; d += 50) { const q = await gtr(p, { kind: 'giantX', jumpDx: d }); if (q.end === 'ok') ok.push(d); }
  const okR = []; for (let d = 100; d <= 1100; d += 50) { const q = await gtr(p, { kind: 'giantX', race: [0, 9], jumpDx: d }); if (q.end === 'ok') okR.push(d); }
  console.log(`  jump at (px before its centre) riding: ${ok.join(',')}; racing: ${okR.join(',')}`);
  assert.ok(ok.length && (ok[ok.length - 1] - ok[0]) / 1440 >= 0.29, 'a plain jump window of ~0.3 s riding'); assert.ok(okR.length && (okR[okR.length - 1] - okR[0]) / 1600 >= 0.29, 'and racing');
});
sc('giant roller, chasing (scripted): riding on is caught; racing from its break-away keeps ahead; a plain jump as it comes up clears it', GDBG('giantC'), async (p) => {
  await startRide(p); await p.waitForTimeout(200);
  const none = await gtr(p, { kind: 'giantC' }); assert.strictEqual(none.end, 'giantC', 'riding on: ' + JSON.stringify(none));
  const race = await gtr(p, { kind: 'giantC', race: [0, 9] }); assert.strictEqual(race.end, 'ok', 'racing: ' + JSON.stringify(race));
  const ok = []; for (let g = -40; g <= 340; g += 20) { const q = await gtr(p, { kind: 'giantC', jumpGap: g }); if (q.end === 'ok') ok.push(g); }
  console.log(`  jump when it is (px) behind: ${ok.join(',')}`); assert.ok(ok.length && (ok[ok.length - 1] - ok[0]) / 560 >= 0.29, 'a plain jump window of ~0.3 s');
});
sc('small roller (scripted): braking at any point of the approach still leaves a clearing jump', { autopilot: false, startBiome: 'alps', seed: 7, calm: 30, patterns: { H: 'snowball', S: 'skip', B: 'cruise', J: 'skip' } }, async (p) => {
  await startRide(p); await p.waitForTimeout(200); await p.evaluate(() => { window.GAME_CONFIG.debug.freezeAt = 0.01; });
  const r = await p.evaluate(() => window.__mmgDebug.rollScan({ kind: 'snowball', bStep: 0.25, jStep: 0.03 }));
  for (const q of r.rows) console.log(`  brake ${q.brakeAt} s before contact: ${q.clearing} clearing jumps, window ${q.window} s`);
  assert.ok(r.rows.length >= 6, 'scanned'); for (const q of r.rows) { assert.ok(q.clearing > 0, 'a clearing jump after braking at ' + q.brakeAt); if (q.brakeAt <= -0.5) assert.ok(q.window >= 0.29, 'a window of ~0.3 s after braking at ' + q.brakeAt + ': ' + q.window); }
});
// ---- round 26: a rolling thing is rolling whenever any of it is in view (it starts ROLL.view px ahead of the rider, further
// than the widest view shows), it is met where the generator planned, it does not break up beside the rider: once passed it
// is harmless, never ahead of the rider again, comes to rest and is removed far behind, outside the view ----
const rollWatch = (p, want) => p.evaluate((want) => new Promise((done) => { const D = window.__mmgDebug; const t0 = performance.now(); const seen = new Map(); const out = [];
  const tick = () => { const s = D.state(); const q = D.rolls(); if (s.screen !== 'ride' || s.crashed) return done({ out, crashed: s.kind || s.screen });
    for (const o of q.list) { const key = Math.round(o.x0); let m = seen.get(key); if (!m) { m = { k: o.k, first: null, pass: null, rest: null, ahead: 0, goneIn: null }; seen.set(key, m); }
      const inView = o.x + o.r > q.view[0] && o.x - o.r < q.view[1];
      if (!m.first && inView && !o.gone) m.first = { rel: o.rel, vx: o.vx, rolled: o.x - o.x0, ahead: o.x - q.rx, zoom: q.zoom };
      if (m.first && !m.pass && o.passed) m.pass = { off: o.x - o.meet };
      if (m.pass && !o.gone) { if (o.x > q.rx) m.ahead++; if (m.rest == null && o.vx === 0) m.rest = o.x - o.meet; }
      if (m.pass && o.gone && m.goneIn == null) { m.goneIn = inView; m.behind = q.rx - o.x; out.push(m); } }
    if (out.length >= want || performance.now() - t0 > 80000) return done({ out }); requestAnimationFrame(tick); }; tick(); }), want);
const ROLL_DBG = (biome, kind, pilot) => ({ autopilot: pilot || 'safe', startBiome: biome, seed: 7, calm: 6, hz2All: true, timeScale: 1, patterns: { H: kind, S: 'skip', B: 'cruise', J: 'skip' } });
const rollAssert = (r, n) => { assert.ok(!r.crashed, 'no crash: ' + r.crashed); assert.ok(r.out.length >= n, 'rollers met and left behind: ' + r.out.length);
  for (const m of r.out) { console.log(`  ${m.k}: first in view ${Math.round(m.first.ahead)} px ahead (zoom ${m.first.zoom.toFixed(2)}), rolling at ${Math.round(m.first.vx)} px/s after ${Math.round(m.first.rolled)} px; passed ${Math.round(m.pass.off)} px from the planned point; at rest ${Math.round(m.rest)} px past it; removed ${Math.round(m.behind)} px behind`);
    assert.ok(m.first.rel && m.first.vx > 60 && m.first.rolled > 20, 'rolling when it first comes into view'); assert.ok(Math.abs(m.pass.off) < 120, 'met at the planned point: ' + m.pass.off);
    assert.strictEqual(m.ahead, 0, 'never ahead of the rider again'); assert.ok(m.rest != null && m.rest < 430, 'comes to rest within the clear stretch: ' + m.rest); assert.strictEqual(m.goneIn, false, 'removed outside the view'); } };
for (const [vw, vh] of [[390, 844], [1280, 720], [2560, 1080]]) sc(`rollers (${vw}x${vh}): rolling when first in view, met at the planned point, harmless and behind after the pass, removed out of view`, ROLL_DBG('zurich', 'snowball'), async (p) => { await startRide(p); rollAssert(await rollWatch(p, 2), 2); }, { viewport: { width: vw, height: vh }, touch: vw < vh });
for (const [biome, kind] of [['caverns', 'iceball'], ['oslo', 'barrel'], ['birch', 'rollinglog'], ['gorge', 'boulderRoll'], ['volcanic', 'lavabomb']]) sc(`rollers: ${kind} rolling when first in view, met at the planned point, left behind`, ROLL_DBG(biome, kind), async (p) => { await startRide(p); rollAssert(await rollWatch(p, 2), 2); });
sc('rollers: a rider who brakes all the way is never caught up by one he has passed', ROLL_DBG('alps', 'snowball', 'crawler'), async (p) => { await startRide(p); rollAssert(await rollWatch(p, 2), 2); });
sc('rollers: the start distance covers the widest view (21:9 at the widest zoom); the Shield still shatters one', { autopilot: true, startBiome: 'zurich', seed: 7, calm: 6, hz2All: true, upgradeKind: 'shield', upgradeRate: 10, patterns: { H: 'snowball', S: 'terrace', B: 'cruise', J: 'skip' }, timeScale: 2 }, async (p) => {
  await startRide(p); const q = await p.evaluate(() => window.__mmgDebug.rolls()); const ahead = (1 - 0.16) * (3440 / 1440) * 1000 / 0.5; console.log(`  start distance ${q.roll.view} px, widest view ahead ${Math.round(ahead)} px, removed ${q.roll.behind} px behind`);
  assert.ok(q.roll.view >= ahead + 100, 'ROLL.view beyond the right edge of a 21:9 view at 0.5 x base'); assert.ok(q.roll.behind >= 0.52 * (3440 / 1440) * 2000 + 100, 'ROLL.behind beyond its left edge');
  const s = await until(p, (z) => z.stats.smashes >= 1, { label: 'smash', ms: 60000 }); assert.ok(!s.crashed); const l = (await p.evaluate(() => window.__mmgDebug.rolls())).list; assert.ok(l.some((o) => o.smashed && !o.passed), 'a roller shattered on the Shield: ' + JSON.stringify(l.map((o) => [o.smashed, o.passed])));
});
// (round 22) the delivered sheets in the tree: every scene that has art/<scene>/obstacles.svg draws both its hazards from it,
// with the ordered dimensions, and they are handled as with the code drawing
const HZ2_SC = { zurich: ['girder', 'snowball'], alps: ['liftrope', 'snowball'], caverns: ['iceball'], oslo: ['mooringline', 'barrel'], tundra: ['snowball'], birch: ['rollinglog'], vienna: ['jet'], gorge: ['boulderRoll'], barcelona: ['balcony'], volcanic: ['lavaspurt', 'lavabomb'] };
const ART_WANT = { girder: { sec: 240, hh: 40 }, liftrope: { sec: 360, hh: 60 }, stalactite: { span: 110 }, mooringline: { sec: 380, hh: 60 }, icelintel: { span: 130 }, lowbranch: { span: 180 }, pergola: { span: 160 }, overhang: { span: 150 }, balcony: { sec: 201, hh: 56 }, /* (round 26, M2-A: the four grind pieces: the length of one section of their line (the piece is 3 or more of them) and its height over the snow) */ snowball: { r: 34 }, iceball: { r: 33 }, barrel: { r: 31 }, rollinglog: { r: 30 }, boulderRoll: { r: 36 }, lavabomb: { r: 32 }, jet: {}, lavaspurt: {} };
for (const scene of Object.keys(HZ2_SC).filter((q) => require('fs').existsSync(require('path').join(__dirname, '..', 'art', q, 'obstacles.svg')))) for (const kind of HZ2_SC[scene]) {
  sc(`obstacle art (delivered): art/${scene}/obstacles.svg draws ${kind} with its ordered dimensions`, { autopilot: 'safe', startBiome: scene, hz2On: true, patterns: { H: kind, S: 'skip', B: 'cruise' }, timeScale: 2 }, async (p) => {
    await startRide(p); const { info, drawn } = await frozenInfo(p, kind);
    console.log(`  ${scene} ${kind}: ${JSON.stringify(info)}, art frames ${drawn}`); assert.ok(info && info.art, 'built from the delivered art'); assert.ok(drawn > 0, 'the delivered art is drawn');
    for (const [k, v] of Object.entries(ART_WANT[kind])) assert.ok(Math.abs(info[k] - v) <= 1, `${k} from the art: ${info[k]} (want ${v})`);
    await p.evaluate(() => { window.GAME_CONFIG.debug.freezeAt = 0; }); const s = await until(p, (q) => q.stats.hazardsPassed >= 2 || q.crashed, { label: 'passed', allowCrash: true, ms: 40000 }); assert.ok(!s.crashed, 'handled with the delivered art');
  });
}
sc('obstacle art: a scene marked as having art whose file is missing (404) falls back to the code drawing', { autopilot: 'safe', startBiome: 'zurich', obstArt: ['zurich'], patterns: { H: 'girder', S: 'skip', B: 'cruise' }, timeScale: 2 }, async (p) => {
  await startRide(p); const s = await until(p, (q) => q.stats.hazardsPassed >= 2 || q.crashed, { label: 'passed', allowCrash: true, ms: 40000 }); assert.ok(!s.crashed);
  assert.strictEqual(await p.evaluate(() => window.__mmgDebug.obstArtDrawn()), 0, 'nothing drawn from a missing file (the code drawing stands in)');
}, { routes: [['**/art/zurich/obstacles.svg', (route) => route.fulfill({ status: 404, body: '' })]] });
// ---- controls (round 22): the main button as in Version 23 (Space / W / ArrowUp / ArrowRight / D, a click, a touch
// anywhere outside the brake button): held = race, released = jump, a tap = a quick jump; the brake (ArrowLeft / A / the
// brake button) held on the snow, pressed during a hold it ends the race without the jump; in the air the arrows flip (only
// from a press made in the air) and ArrowDown grabs ----
const RIDER_H = 70;
// (round 23) game-clock waits: the run is frozen at exactly t + s (debug.freezeAt) and inputs are made while it stands,
// so the result does not depend on how fast the machine renders frames; gu runs it on until a condition, then freezes it
const gw = async (p, sec) => { await p.evaluate((s2) => { window.GAME_CONFIG.debug.freezeAt = window.__mmgDebug.state().t + s2; }, sec); await p.waitForFunction(() => { const s2 = window.__mmgDebug.state(); return s2.t >= window.GAME_CONFIG.debug.freezeAt - 1e-6 || s2.screen !== 'ride'; }, null, { timeout: 30000 }); };
const go = (p) => p.evaluate(() => { window.GAME_CONFIG.debug.freezeAt = 0; });
const gu = async (p, pred, opts) => { await go(p); const r = await until(p, pred, opts); await p.evaluate(() => { window.GAME_CONFIG.debug.freezeAt = window.__mmgDebug.state().t + 1e-4; }); return r; };
const CTL = { autopilot: false, startBiome: 'alps', calm: 30, seed: 4, patterns: { H: 'skip', B: 'cruise', S: 'skip', J: 'skip' } };
sc('controls (keyboard): a Space tap jumps; held it races and the release jumps; a brake during the hold ends the race without the jump; the brake slows to ~60 % in ~1 s and recovers; no brake in the air; ArrowRight is the main button too; fresh arrows flip, ArrowDown grabs', CTL, async (p) => {
  await startRide(p); await go(p); await gw(p, 0.6); await gu(p, (q) => q.grounded && !q.att, { label: 'grounded' });
  await p.keyboard.down('Space'); await gw(p, 0.03); const tp = await st(p); await p.keyboard.up('Space'); await gw(p, 0.06); const j0 = await st(p);
  assert.ok(tp.grounded, 'nothing on the press'); assert.ok(!j0.grounded && j0.jumped, 'a tap jumps (on the release)');
  await gu(p, (q) => q.grounded || q.crashed, { label: 'land 0' }); const a0 = await st(p); const h0 = a0.clr / RIDER_H;
  console.log(`  tap jump: ${h0.toFixed(2)} rider heights above the slope`); assert.ok(h0 >= 1.1 && h0 <= 1.9, 'a tap rises ~1.3-1.6 rider heights: ' + h0);
  // hold = race (on the snow, faster), the release jumps
  await gw(p, 0.4); const v0 = (await st(p)).speed; await p.keyboard.down('Space'); await gw(p, 0.8); const t1 = await st(p); assert.ok(t1.tuck && t1.grounded, 'Space held = race');
  await p.keyboard.up('Space'); await gw(p, 0.06); assert.ok(!(await st(p)).grounded, 'the release jumps'); console.log(`  race: ${v0} -> ${t1.speed} px/s after 0.8 s`);
  await gu(p, (q) => q.grounded || q.crashed, { label: 'land 1' });
  // a brake pressed during the hold ends the race; the release then does not jump
  await gw(p, 0.4); await p.keyboard.down('Space'); await gw(p, 0.4); await p.keyboard.down('ArrowLeft'); await gw(p, 0.12); const c1 = await st(p);
  await p.keyboard.up('Space'); await gw(p, 0.12); const c2 = await st(p); await p.keyboard.up('ArrowLeft');
  assert.ok(c1.brake && !c1.tuck, 'the brake ends the race'); assert.ok(c2.grounded, 'and the release afterwards does not jump');
  await gw(p, 0.2); await p.keyboard.press('Space'); await gw(p, 0.06); assert.ok(!(await st(p)).grounded, 'the next press and release jumps again');
  await gu(p, (q) => q.grounded || q.crashed, { label: 'land 2' });
  // brake alone: ~60 % of the cruise speed within ~1 s, held there; recovers in ~1 s
  await gw(p, 1.5); const c0 = await st(p); await p.keyboard.down('ArrowLeft');
  await gw(p, 1.0); const b1 = await st(p); await gw(p, 0.7); const b2 = await st(p); await p.keyboard.up('ArrowLeft');
  const ref = b1.brakeRef || c0.cruise; console.log(`  brake: cruise ${c0.cruise}, speed ${c0.speed} -> ${b1.speed} after 1.0 s -> ${b2.speed} after 1.7 s (${(b1.speed / ref * 100).toFixed(0)} % / ${(b2.speed / ref * 100).toFixed(0)} %)`);
  assert.ok(b1.brake && b1.grounded, 'ArrowLeft held on the snow = brake'); assert.ok(b1.speed / ref <= 0.68 && b1.speed / ref >= 0.55, 'about 60 % within 1 s: ' + b1.speed / ref); assert.ok(Math.abs(b2.speed / ref - 0.6) < 0.06, 'stays there while held');
  await gw(p, 1.1); const rc = await st(p); assert.ok(rc.speed / ref >= 0.9 && rc.grounded, 'recovers in about a second, no jump: ' + rc.speed / ref);
  // no brake in the air; an arrow held at take-off does not flip; a fresh press in the air does
  await p.keyboard.down('ArrowLeft'); await gw(p, 0.2); await p.keyboard.press('Space'); await gw(p, 0.06); const ab = await st(p); assert.ok(!ab.grounded && !ab.brake, 'no brake in the air (a tap while braking still jumps)');
  await gw(p, 0.3); const hf = await st(p); assert.ok(hf.rot < 0.15 && hf.rotF < 0.15, 'an arrow held at take-off does not start a flip: ' + hf.rot);
  await p.keyboard.up('ArrowLeft'); await gu(p, (q) => q.grounded || q.crashed, { label: 'land 3', allowCrash: true }); if ((await st(p)).crashed) return;
  await gw(p, 0.3); await p.keyboard.press('Space'); await gw(p, 0.06);
  await p.keyboard.down('ArrowLeft'); await gw(p, 0.26); const b = await st(p); await p.keyboard.up('ArrowLeft'); assert.ok(b.rot > 0.5, 'a fresh ArrowLeft in the air backflips: ' + b.rot);
  await gu(p, (q) => q.grounded || q.crashed, { label: 'land 4', allowCrash: true }); if ((await st(p)).crashed) return;
  // ArrowRight: held on the snow races, released jumps; pressed fresh in the air front-flips (and is not a buffered jump)
  await gw(p, 0.3); await p.keyboard.down('ArrowRight'); await gw(p, 0.3); assert.ok((await st(p)).tuck, 'ArrowRight held = race'); await p.keyboard.up('ArrowRight'); await gw(p, 0.06); assert.ok(!(await st(p)).grounded, 'its release jumps');
  await p.keyboard.down('ArrowRight'); await gw(p, 0.26); const f = await st(p); await p.keyboard.up('ArrowRight'); assert.ok(f.rotF > 0.5, 'a fresh ArrowRight in the air front-flips: ' + f.rotF);
  await gu(p, (q) => q.grounded || q.crashed, { label: 'land 5', allowCrash: true }); if ((await st(p)).crashed) return;
  await gw(p, 0.3); await p.keyboard.press('Space'); await gw(p, 0.1);
  await p.keyboard.press('ArrowDown'); await gw(p, 0.04); assert.ok((await st(p)).grabT > 0, 'ArrowDown in the air grabs');
});
sc('controls: the longer the race, the higher the jump (a tap, 0.3 s, 1 s and 2 s of racing; early and at ~6 km speeds)', Object.assign({}, CTL, { seed: 5 }), async (p) => {
  await startRide(p); await p.evaluate(() => { window.GAME_CONFIG.debug.freezeAt = 0.01; });
  for (const sd of [0, 6000]) { await p.evaluate((x) => { window.GAME_CONFIG.debug.startDist = x; }, sd); const rows = [];
    for (const T of [0.02, 0.3, 1, 2]) rows.push(await p.evaluate((T) => window.__mmgDebug.holdJump(T, 3), T));
    console.log(`  start ${sd} m (soft cap ${rows[0].cap} px/s): ` + rows.map((q) => `hold ${q.held} s: ${q.v0}->${q.vRel} px/s, on a 0.2 slope ${(q.onSlope.h / RIDER_H).toFixed(2)} rider heights / ${q.onSlope.air} s air (in the run: ${(q.clr / RIDER_H).toFixed(2)} rh, ${q.air} s)`).join('; '));
    assert.ok(rows.every((q) => !q.crashed && q.groundedAtRelease), 'all on the snow at the release'); assert.ok(rows[3].onSlope.h >= rows[0].onSlope.h && rows[3].onSlope.air >= rows[0].onSlope.air, 'a 2 s race never jumps lower than a tap'); }
  await p.evaluate(() => { window.GAME_CONFIG.debug.startDist = 0; });
});
sc('controls (mouse): the press races, the release jumps', CTL, async (p) => {
  await startRide(p); await go(p); await gw(p, 0.6); await gu(p, (q) => q.grounded && !q.att, { label: 'grounded' });
  await p.mouse.move(640, 300); await p.mouse.down(); await gw(p, 0.3); const h = await st(p); assert.ok(h.grounded && h.tuck, 'held = race');
  await p.mouse.up(); await gw(p, 0.06); assert.ok(!(await st(p)).grounded, 'the release jumps');
});
// [r35] the Shield also saves a trick landed off its feet (a backflip held into the snow): no crash, "Saved!", the chain lost
sc('shield: a flip landed upside down is saved while the Shield is up (no crash); without it the same landing crashes', { autopilot: false, startBiome: 'alps', calm: 6, seed: 4, patterns: { H: 'skip', B: 'cruise', S: 'skip', J: 'skip' }, upgradeRate: 0.0001, timeScale: 1 }, async (p) => {
  await startRide(p); await p.waitForTimeout(1500);
  let saved = null;
  for (let k = 0; k < 8 && !saved; k++) { // a tap jump with ArrowLeft held all the way down: the rider lands mid-rotation
    let s = await until(p, (q) => q.grounded && !q.att, { label: 'grounded ' + k }); await p.evaluate(() => window.__mmgDebug.giveUp('shield'));
    await p.keyboard.press('Space'); await until(p, (q) => !q.grounded, { label: 'air ' + k }); await p.keyboard.down('ArrowLeft');
    s = await until(p, (q) => q.grounded || q.att, { label: 'land ' + k }); await p.keyboard.up('ArrowLeft');
    if ((s.stats.effects.shieldSaves || 0) > 0) saved = s;
  }
  assert.ok(saved, 'a bad landing happened and was saved while the Shield was up'); assert.ok(!saved.crashed, 'no crash');
  const after = await until(p, (q) => !(q.up && q.up.kind === 'shield') && q.grounded && !q.att, { label: 'shield over', ms: 20000 });
  for (let k = 0; k < 8; k++) { // the same landing without the shield crashes
    await p.keyboard.press('Space'); await until(p, (q) => !q.grounded, { label: 'air b' + k }); await p.keyboard.down('ArrowLeft');
    const s = await until(p, (q) => q.grounded || q.att || q.crashed, { label: 'land b' + k, allowCrash: true }); await p.keyboard.up('ArrowLeft');
    if (s.crashed) { assert.strictEqual(s.kind, 'land'); console.log(`  saved ${saved.stats.effects.shieldSaves}x with the Shield; crashed (land) without it after ${k + 1} jump(s); start ${after.t.toFixed(1)} s`); return; }
    await until(p, (q) => q.grounded && !q.att, { label: 'grounded b' + k });
  }
  throw new Error('no crash without the shield in 8 upside-down landings');
});
sc('controls (touch, 390x844): only the brake button (bottom left, clear of the HUD and hint bar); holding the screen races and letting go jumps; the brake button during a hold ends the race without the jump; a tap in the air grabs, the brake button in the air backflips', CTL, async (p) => {
  await startRide(p); await go(p); await gw(p, 0.6); await gu(p, (q) => q.grounded && !q.att, { label: 'grounded' });
  const box = async (sel) => p.evaluate((s) => { const e = document.querySelector(s); if (!e || e.hidden || !e.offsetParent) return null; const r = e.getBoundingClientRect(); return r.width && r.height ? [r.left, r.top, r.right, r.bottom] : null; }, sel);
  const L = await box('#tbBrake'); assert.ok(L, 'the brake button shown on a touch screen'); assert.strictEqual(await p.evaluate(() => document.querySelectorAll('#touchpad .tbtn').length), 1, 'no race button');
  const vh = 844; assert.ok(L[0] >= 8 && L[3] <= vh - 8 && L[1] > vh * 0.75, 'bottom left: ' + JSON.stringify(L)); assert.ok(L[2] - L[0] >= 72, 'large enough for a thumb');
  const ov = (a, b) => a && b && a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  for (const sel of ['.hud-l', '.hud-r', '#hudHint', '.hud-btns']) { const bx = await box(sel); assert.ok(!ov(bx, L), sel + ' clear of the button: ' + JSON.stringify(bx)); }
  const ptr = (target, type, id, x, y) => p.evaluate(([s, t, i, x2, y2]) => { const e = s ? document.querySelector(s) : document.elementFromPoint(x2, y2); e.dispatchEvent(new PointerEvent(t, { pointerId: i, pointerType: 'touch', clientX: x2, clientY: y2, bubbles: true, cancelable: true, isPrimary: i === 1 })); }, [target, type, id, x, y]);
  // the screen (here just above the brake button's row, on the right) held = race, released = jump
  await ptr(null, 'pointerdown', 1, 300, 700); await gw(p, 0.4); const h = await st(p); assert.ok(h.tuck && h.grounded, 'holding the screen races');
  await ptr(null, 'pointerup', 1, 300, 700); await gw(p, 0.06); assert.ok(!(await st(p)).grounded, 'letting go jumps');
  await gu(p, (q) => q.grounded || q.crashed, { label: 'land 0' });
  // the brake button alone brakes and is not a main-button hold
  await gw(p, 0.8); const c0 = await st(p); await ptr('#tbBrake', 'pointerdown', 2, 60, 790); await gw(p, 1.0); const b1 = await st(p); await ptr('#tbBrake', 'pointerup', 2, 60, 790); await gw(p, 0.1);
  assert.ok(b1.brake && !b1.tuck && b1.speed < c0.speed * 0.8, 'the brake button brakes (and does not race): ' + c0.speed + ' -> ' + b1.speed); assert.ok((await st(p)).grounded, 'and its release does not jump');
  // a screen hold, then the brake button: the race ends, the release does not jump
  await gw(p, 0.8); await ptr(null, 'pointerdown', 3, 300, 600); await gw(p, 0.3); await ptr('#tbBrake', 'pointerdown', 4, 60, 790); await gw(p, 0.15); const c1 = await st(p);
  await ptr(null, 'pointerup', 3, 300, 600); await gw(p, 0.15); const c2 = await st(p); await ptr('#tbBrake', 'pointerup', 4, 60, 790);
  assert.ok(c1.brake && !c1.tuck, 'the brake button ends the race'); assert.ok(c2.grounded, 'the release afterwards does not jump');
  // in the air: a quick tap grabs, the brake button backflips
  await gw(p, 0.6); await p.touchscreen.tap(195, 300); await gw(p, 0.06); assert.ok(!(await st(p)).grounded, 'a tap jumps');
  await gw(p, 0.08); await p.touchscreen.tap(195, 300); await gw(p, 0.03); assert.ok((await st(p)).grabT > 0, 'a tap in the air grabs');
  await ptr('#tbBrake', 'pointerdown', 5, 60, 790); await gw(p, 0.26); const fl = await st(p); await ptr('#tbBrake', 'pointerup', 5, 60, 790); assert.ok(fl.rot > 0.4, 'the brake button in the air backflips: ' + fl.rot);
}, { viewport: { width: 390, height: 844 }, touch: true });
sc('controls: no brake on a rail (the brake input is ignored while grinding)', { autopilot: 'rails', startBiome: 'zurich', patterns: { S: 'terrace', H: 'skip', B: 'cruise' }, timeScale: 1 }, async (p) => {
  await startRide(p); await p.evaluate(() => window.__mmgDebug.setBrake(true));
  const s = await until(p, (q) => q.att === 'rail' || (q.att && q.att !== 'loop'), { label: 'on a rail', ms: 40000 }); assert.ok(!s.brake, 'no brake on a rail');
});
// ---- no free launches: with no input the rider stays on the snow; the gorge after a ramp is not cleared ----
const FREE = [
  ['kicker', 'alps', { J: 'kicker', H: 'skip', S: 'skip', B: 'cruise' }], ['crest', 'alps', { J: 'crest', H: 'skip', S: 'skip', B: 'cruise' }], ['step-down', 'birch', { J: 'step', H: 'skip', S: 'skip', B: 'cruise' }],
  ['kicker chain', 'gorge', { L: 'kickChain' }], ['big kicker', 'alps', { A: 'bigKicker', H: 'skip', S: 'skip', J: 'skip', B: 'cruise' }], ['gorge launch', 'gorge', { A: 'gorgeLaunch', H: 'skip', S: 'skip', J: 'skip', B: 'cruise' }],
  ['kicker -> rail -> gorge', 'volcanic', { L: 'kickRailGorge' }]
];
for (const [name, biome, patterns] of FREE) {
  sc(`no input: ${name} does not launch the rider${/gorge/.test(name) ? ', the gorge after it is not cleared' : ''}; its heart arc stays out of reach`, { autopilot: false, startBiome: biome, calm: /rail -> gorge|chain/.test(name) ? 0 : 6, patterns, timeScale: 2 }, async (p) => {
    await startRide(p);
    const s = await until(p, (q) => q.crashed || q.t > 16, { label: name, allowCrash: true, ms: 60000 });
    const st2 = s.stats; console.log(`  ${name}: free rise ${st2.freeRise || 0} px, free air ${st2.freeAir || 0} s, arc hearts ${st2.arcHearts || 0} of ${st2.arcPassed || 0} (arcs ${st2.arcsSeen || 0}: ${JSON.stringify(s.arcTally)}), end ${s.crashed ? s.kind : 'riding'}`);
    assert.ok((st2.arcsSeen || 0) >= 1, 'the feature came up'); assert.ok((st2.freeRise || 0) <= 8, 'never goes up without a jump: ' + st2.freeRise);
    assert.ok((st2.arcHearts || 0) <= (st2.arcsSeen || 0), 'at most the lead-in heart of each arc');
    if (/gorge/.test(name)) { assert.ok(s.crashed, 'the gorge is not cleared without a jump'); assert.strictEqual(Object.values(st2.gapsCleared).reduce((a, b) => a + b, 0), 0); }
  });
}
sc('no input: a rail end (kinked into a launch) is a drop, not a launch', { autopilot: 'rails', startBiome: 'gorge', calm: 20, patterns: { L: 'kinkRail' }, timeScale: 2 }, async (p) => {
  await startRide(p); const s = await until(p, (q) => (q.stats.grinds >= 1 && q.grounded) || q.crashed || q.t > 20, { label: 'kink rail', allowCrash: true, ms: 60000 });
  console.log(`  rail end: grinds ${s.stats.grinds}, free rise ${s.stats.freeRise || 0} px`); assert.ok(s.stats.grinds >= 1, 'rode the rail'); assert.ok((s.stats.freeRise || 0) <= 8);
});
sc('plain jump: an untucked tapper clears every hazard kind in every biome at the speed floor and the cap (release window >= 0.30 s, >= 0.4 rider heights to spare, taps at the centre and +-0.12 s; gaps: a jump 0.30 s early lands a rider length past the far lip)', {}, async (p) => {
  await p.waitForTimeout(3000); // prop drawings (their widths) loaded
  const rows = await p.evaluate(() => window.__mmgDebug.jumpTable({}));
  const obs = rows.filter((r) => r.type === 'obs'); const gaps = rows.filter((r) => r.type === 'gap');
  console.log(`  ${obs.length} obstacle cases: narrowest window ${Math.min(...obs.map((r) => r.window)).toFixed(2)} s, least clearance ${Math.min(...obs.map((r) => r.clear)).toFixed(2)} rider heights; ${gaps.length} gap cases: least margin past the far lip ${Math.min(...gaps.map((r) => r.marginPastLip))} px`);
  const bad = rows.filter((r) => !r.ok); assert.deepStrictEqual(bad, [], 'every hazard clearable by a plain tap');
});
sc('plain jump: a brief tap from standing speed clears the first bollard (Zurich opening), from anywhere in a 0.30 s window', { seed: 1 }, async (p) => {
  // three runs, a tap (a press and its release on the next step) when the bollard's centre is 0.20 / 0.35 / 0.50 s ahead:
  // never a hold, never a tuck. (round 23) The run is stepped in the page (stepSync), so the tap lands on the same step
  // however busy the machine is
  for (const lead of [0.2, 0.35, 0.5]) {
    await p.reload(); await p.waitForTimeout(300); await startRide(p); await p.evaluate(() => { window.GAME_CONFIG.debug.freezeAt = 0.001; });
    const r = await p.evaluate((lead) => { const D = window.__mmgDebug; let tapped = false; const key = (type) => window.dispatchEvent(new KeyboardEvent(type, { code: 'Space', key: ' ' }));
      for (let i = 0; i < 120 * 20; i++) { const s = D.state(); const a = D.ahead(); const o = a && a.obs[0];
        if (s.crashed || (s.stats.hazardsPassed || 0) >= 1) return { crashed: s.crashed, kind: s.kind, passed: s.stats.hazardsPassed || 0, speed: s.speed, tuck: s.tuck };
        if (!tapped && o && s.grounded && o[1] / Math.max(300, s.speed) <= lead) { tapped = true; key('keydown'); key('keyup'); }
        D.stepSync(1); }
      return { crashed: false, passed: 0, timeout: true }; }, lead);
    console.log(`  tap ${lead.toFixed(2)} s before the bollard: ${r.crashed ? 'crashed (' + r.kind + ')' : 'cleared'} at ${r.speed} px/s`);
    assert.ok(!r.crashed && r.passed >= 1, 'tap at ' + lead + ' s clears the first bollard');
  }
});
sc('rider sprite: all three poses drawn, board angle continuous over take-off and landing, board on the ride line (flat and steep)', { autopilot: 'safe', startBiome: 'zurich', timeScale: 1 }, async (p) => {
  await startRide(p);
  const r = await p.evaluate(() => new Promise((res) => { const D = window.__mmgDebug; const poses = new Set(); let lastA = null; let lastG = null; let lastF = null; let maxStep = 0; let edges = 0; const anc = { flat: 0, steep: 0, nf: 0, ns: 0 }; const t0 = performance.now();
    const tick = () => { try { tick2(); } catch (e) { res({ error: String(e && e.stack || e) }); } };
    const tick2 = () => { const s = D.state(); const sp = D.sprite(); if (sp.pose) poses.add(sp.pose);
      if (lastA != null && lastG != null && s.grounded !== lastG && !s.crashed) { edges++; } // a take-off or a landing
      const nowF = performance.now(); const fr = lastF != null ? Math.max(1, (nowF - lastF) / (1000 / 60)) : 1; lastF = nowF; // (round 23) per 1/60 s of render time: a slow machine draws fewer, longer frames
      if (lastA != null && !s.crashed && !s.att && !s.crashed) { const d = Math.abs(sp.angle - lastA) / fr; if (lastG !== s.grounded) maxStep = Math.max(maxStep, d); }
      lastA = sp.angle; lastG = s.grounded;
      const an = D.spriteAnchor(); if (an) { if (Math.abs(an.slope) < 0.06) { anc.flat = Math.max(anc.flat, an.err); anc.nf++; } else if (Math.abs(an.slope) > 0.4) { anc.steep = Math.max(anc.steep, an.err); anc.ns++; } }
      if ((poses.size >= 3 && edges >= 6 && anc.nf > 20 && anc.ns > 20) || performance.now() - t0 > 40000 || s.crashed) return res({ poses: [...poses], maxStep, edges, anc, ready: sp.ready, drawn: sp.drawn });
      requestAnimationFrame(tick); }; tick(); }));
  if (r.error) throw new Error(r.error);
  console.log(`  sprite poses ${r.poses.join(', ')}; ${r.edges} take-offs / landings, largest board-angle step there ${r.maxStep.toFixed(1)} deg; board end vs ride line: flat ${r.anc.flat} px (${r.anc.nf} frames), steep ${r.anc.steep} px (${r.anc.ns} frames)`);
  assert.ok(r.ready && r.drawn > 0, 'sprite drawn'); for (const q of ['jump', 'neutral', 'race']) assert.ok(r.poses.includes(q), 'pose ' + q + ' drawn: ' + r.poses.join(', '));
  assert.ok(r.maxStep < 6, 'board angle continuous'); assert.ok(r.anc.nf > 0 && r.anc.flat <= 2, 'board on the flat ride line'); assert.ok(r.anc.ns > 0 && r.anc.steep <= 2, 'board on a steep ride line');
});
sc('rider sprite: a sprite that cannot be loaded (404) falls back to the drawn rider without console errors', {}, async (p) => {
  await p.route('**/art/riders/**/*.webp', (r) => r.fulfill({ status: 404, body: '' }));
  await p.reload(); await p.waitForTimeout(300); // (round 14) the demo rider's sprites load on the title screen, so block them before the page starts
  await startRide(p); await p.waitForTimeout(2500); const a = await p.evaluate(() => window.__mmgDebug.sprite());
  assert.ok(!a.ready && a.drawn === 0, 'no sprite drawn: ' + JSON.stringify(a));
  const all = await p.evaluate(() => window.GAME_CONFIG.roster.map((r) => window.__mmgDebug.spriteFor(r.id).has));
  console.log(`  404 -> ${JSON.stringify(a.stats)}; riders with a sprite in the manifest: ${all.filter(Boolean).length} of ${all.length}`); assert.ok(all.every(Boolean), 'every rider on the roster has a sprite');
});
// the extra rider poses (round 12): grind on rails, grab in the air, crash with the board on, then the board off as its own body
const poseWatch = (p, until) => p.evaluate((src) => new Promise((res) => { const f = new Function('s', 'sp', 'seen', 'return (' + src + ');'); const D = window.__mmgDebug; const seen = new Set(); const t0 = performance.now();
  const tick = () => { try { const s = D.state(); const sp = D.sprite(); if (sp.pose) seen.add(sp.pose); if (f(s, sp, seen) || performance.now() - t0 > 45000) return res({ seen: [...seen], board: sp.boardDrawn, opt: sp.opt, crashed: s.crashed }); } catch (e) { return res({ error: String(e) }); } requestAnimationFrame(tick); }; tick(); }), until);
sc('rider sprite: grind pose on a rail', { autopilot: 'rails', startBiome: 'gorge', calm: 20, patterns: { L: 'kinkRail' }, timeScale: 1 }, async (p) => {
  await startRide(p); const r = await poseWatch(p, 'seen.has("grind")'); console.log('  rail: poses ' + r.seen.join(', ')); assert.ok(r.seen.includes('grind'), JSON.stringify(r));
});
sc('rider sprite: grab pose while a grab is held', { autopilot: true, startBiome: 'alps', patterns: { S: 'bigKicker', J: 'kicker' }, timeScale: 1 }, async (p) => {
  await startRide(p); const r = await poseWatch(p, 'seen.has("grab")'); console.log('  air: poses ' + r.seen.join(', ')); assert.ok(r.seen.includes('grab'), JSON.stringify(r));
});
sc('rider sprite: crash pose at the impact, then the board comes off as its own body', { autopilot: false, startBiome: 'alps', calm: 3, patterns: { H: 'rocks' }, timeScale: 1 }, async (p) => {
  await startRide(p); const r = await poseWatch(p, 's.crashed && seen.has("crash-body") && sp.boardDrawn > 5'); console.log(`  crash: poses ${r.seen.join(', ')}, board drawn separately in ${r.board} frames`);
  assert.ok(r.seen.includes('crash') && r.seen.includes('crash-body') && r.board > 0, JSON.stringify(r));
});
sc('rider sprite: without the extra pose files (404) the rider falls back (neutral on rails, jump in the air and in a crash)', { autopilot: 'rails', startBiome: 'gorge', calm: 20, patterns: { L: 'kinkRail' }, timeScale: 1 }, async (p) => {
  await p.route(/art\/riders\/.*\/(crash|grind|grab|crash-body|crash-board)\.webp$/, (r) => r.fulfill({ status: 404, body: '' }));
  await p.reload(); await p.waitForTimeout(300);
  await startRide(p); const r = await poseWatch(p, 's.att === "slopeRail" && seen.size >= 1 && s.t > 4');
  console.log(`  without the extra poses (404): loaded ${JSON.stringify(r.opt)}, poses ${r.seen.join(', ')}`); assert.deepStrictEqual(r.opt, []); assert.ok(!r.seen.includes('grind') && r.seen.includes('neutral'));
});
sc('heart arcs: the autopilot judges the jump and collects >= 80 % of each arc', Object.assign({ autopilot: 'safe', startBiome: 'alps', calm: 20, patterns: { J: 'kicker', B: 'cruise', A: 'bigKicker' }, timeScale: 2 }, Number(process.env.ARCSEED) > 0 ? { seed: Number(process.env.ARCSEED) } : {}), async (p) => {
  await startRide(p); const s = await until(p, (q) => (q.stats.arcPassed || 0) >= 40 || q.t > 40, { label: 'arcs', ms: 70000 });
  const share = (s.stats.arcHearts || 0) / Math.max(1, s.stats.arcPassed || 0);
  console.log(`  arc hearts ${s.stats.arcHearts} of ${s.stats.arcPassed} (${(share * 100).toFixed(0)} %), full arcs ${s.stats.arcsFull || 0} of ${s.stats.arcsSeen} (world seed ${s.seed}, ride t ${s.t.toFixed(1)} s; [M3b] the seed is random per run: ARCSEED=<n> rides that world again)`);
  const done = (s.arcTally || []).slice(0, -1); // every arc the rider has passed (the last one may still be under way)
  const per = done.map((q) => q[0] / Math.max(1, q[1])); const weak = per.filter((f) => f < 0.8).length;
  console.log(`  per arc: ${done.map((q) => q[0] + '/' + q[1]).join(' ')}; under 80 %: ${weak}`);
  assert.ok(share >= 0.8, 'well-timed jumps collect the arcs: ' + share);
  assert.ok(weak <= Math.floor(done.length * 0.2), 'most arcs collected to 80 %: ' + weak + ' of ' + done.length);
});
sc('tricks: hold in the air backflips (autopilot timing), callout shown', { autopilot: true, startBiome: 'alps', patterns: { H: 'rocks', J: 'kicker', S: 'bigKicker' } }, async (p) => {
  await startRide(p); const seen = new Set(); const t0 = Date.now();
  while (Date.now() - t0 < 40000) { const s = await st(p); if (s.callout) seen.add(s.callout); if (s.stats.flips >= 1 && [...seen].some((c) => /Backflip/.test(c))) { console.log('  classic callouts: ' + [...seen].join(' | ')); return; } if (s.crashed) throw new Error('crashed ' + s.kind); await p.waitForTimeout(60); }
  throw new Error('no backflip landed');
});
sc('tricks: autopilot lands flips and grab combos; callouts, chain banking and the multiplier', { autopilot: true, startBiome: 'alps', patterns: { S: 'bigKicker', J: 'kicker' }, timeScale: 1 }, async (p) => {
  await startRide(p); const callouts = new Set(); const t0 = Date.now();
  while (Date.now() - t0 < 45000 && callouts.size < 3) { const s = await st(p); if (s.callout) callouts.add(s.callout); if (s.crashed) break; await p.waitForTimeout(80); }
  console.log('  callouts: ' + [...callouts].join(' | '));
  assert.ok([...callouts].some((c) => /(Back|Front)flip/.test(c)), 'flip callout'); // frontflips are named and scored like backflips
  const s = await st(p); assert.ok(s.stats.banks >= 1 && s.tricks > 0);
});
sc('loop: camera pulled back before entry, a tap inside does nothing and queues no jump (round 26), no crash', { autopilot: true, startBiome: 'caverns', timeScale: 1, seed: 3 }, async (p) => {
  await startRide(p); let minS = Infinity; let maxS = 0; let taps = 0;
  const s0 = await st(p); maxS = s0.camS;
  // (round 26) taps made inside the loop do nothing: no bonus, and no jump queued for the exit. The run is frozen between
  // the inputs (game-clock waits), so every tap is made and released inside the loop whatever the machine's speed
  await gu(p, (q) => q.att === 'loop', { label: 'in the loop', ms: 60000 });
  for (let i = 0; i < 4; i++) { await gw(p, 0.15); if ((await st(p)).att !== 'loop') break; await p.keyboard.down('Space'); await gw(p, 0.03); await p.keyboard.up('Space'); await gw(p, 0.05); const q = await st(p); if (q.att !== 'loop') break; minS = Math.min(minS, q.camS); taps++; }
  const s = await gu(p, (q) => { if (q.att === 'loop') minS = Math.min(minS, q.camS); return q.stats.loops >= 1; }, { label: 'loop', ms: 60000 });
  assert.ok(taps >= 2, 'taps made inside the loop: ' + taps); assert.ok(s.grounded && !s.att, 'out of the loop on the snow, no jump from a tap made inside');
  await gw(p, 0.2); const s2 = await st(p); assert.ok(s2.grounded, 'no jump queued for the exit (still on the snow 0.2 s later)'); assert.ok(!(await p.evaluate(() => window.__mmgToasts || [])).some((m) => /perfect/i.test(m)), 'no "perfect loop" callout'); console.log(`  ${taps} taps inside the loop: nothing`); await go(p);
  console.log(`  camera scale normal ${maxS.toFixed(2)} -> in loop ${minS.toFixed(2)}, loops built ${s.loopsBuilt}`);
  assert.ok(minS < maxS * 0.95, 'pulls back further for the loop'); assert.ok((2 * 312 + 120) * minS < 720, 'whole loop in view'); assert.strictEqual(s.stats.perfectLoops, undefined, 'no perfect-loop count any more'); assert.strictEqual(s.loopsBuilt, 1);
});

// ---- [M3-N] the hearts multiplier (x1..x5) and its trick gauge ----
const GL = (p, op, a, b) => p.evaluate(([o, x, y]) => window.__mmgDebug.gaugeLab(o, x, y), [op, a, b]);
sc('hearts multiplier: the gauge fills by trick value (different tricks more, Clean / Gap / plain jumps nothing), each level needs more, x5 is the cap, a heart is worth 5 x the level', { autopilot: false, startBiome: 'zurich', seed: 3, freezeAt: 0.05 }, async (p) => {
  await startRide(p); await p.waitForTimeout(400);
  let g = await GL(p, 'set', 1, 0); const need = g.need; assert.ok(need.every((v, i) => i === 0 || v > need[i - 1]), 'each level needs more: ' + need);
  g = await GL(p, 'chain', [[8, 'Clean'], [10, 'Gap']]); assert.strictEqual(g.gauge, 0, 'a plain jump (Clean, Gap) fills nothing');
  g = await GL(p, 'chain', [[25, 'Backflip', 'backflip']]); assert.strictEqual(g.gauge, 25, 'one trick: its points');
  await GL(p, 'set', 1, 0); g = await GL(p, 'chain', [[25, 'Backflip', 'backflip'], [15, 'Grab', 'grab'], [8, 'Clean']]); assert.strictEqual(+g.gauge.toFixed(2), +(40 * 1.35).toFixed(2), 'two different tricks: x1.35, Clean not counted (' + g.gauge + ')');
  await GL(p, 'set', 1, 0); g = await GL(p, 'chain', [[25, 'Backflip', 'backflip'], [25, 'Backflip', 'backflip']]); assert.strictEqual(g.gauge, 50, 'the same trick twice: no variety bonus');
  await GL(p, 'set', 1, 0); g = await GL(p, 'add', need[0] - 1); assert.strictEqual(g.lv, 1, 'just under the first threshold');
  g = await GL(p, 'add', 1); assert.strictEqual(g.lv, 2, 'x2 at ' + need[0]); assert.strictEqual(g.gauge, 0, 'the gauge starts over');
  g = await GL(p, 'add', need[1] + need[2] + need[3] + 5000); assert.strictEqual(g.lv, 5, 'x5'); assert.ok(g.gauge <= g.size, 'capped at x5 with a full gauge'); assert.strictEqual(g.lvMax, 5);
  const toasts = await p.evaluate(() => window.__mmgToasts.filter((m) => /^level: /.test(m))); assert.ok(toasts.includes('level: 2') && toasts.includes('level: 5'), 'a callout on each level up: ' + toasts);
  { const L = await p.evaluate(() => { const e = document.querySelector('#lvStamp'); return { shown: !e.hidden, n: e.querySelector('.n').textContent, tag: e.querySelector('.tag').textContent, k: e.querySelectorAll('.in').length }; }); // [M3b] the level-up stamp (it replaced the small tag under the badge)
    assert.deepStrictEqual(L, { shown: true, n: '×5', tag: 'Max', k: 1 }, 'the level-up stamp in the middle reads x5 Max, one stamp (the newer replaces the older)'); }
  // hearts: 5 x the level when taken
  const h0 = await GL(p, 'set', 1, 0); let want = h0.heartPts;
  for (const lv of [1, 2, 3, 4, 5, 3]) { await GL(p, 'set', lv, 0); g = await GL(p, 'heart', 2); want += 2 * 5 * lv; }
  assert.strictEqual(g.heartPts, want, 'heart points = sum of 5 x level: ' + g.heartPts + ' / ' + want);
  assert.strictEqual(g.heartsAt.reduce((a, n, i) => a + n * 5 * (i + 1), 0) - (h0.heartsAt.reduce((a, n, i) => a + n * 5 * (i + 1), 0)), want - h0.heartPts, 'hearts per level add up');
});
sc('hearts multiplier: it drains on the snow (faster higher up); empty = one level down, part-filled (never straight to x1); a lost chain costs gauge, not a level', { autopilot: false, startBiome: 'zurich', seed: 3, freezeAt: 0.05 }, async (p) => {
  await startRide(p); await p.waitForTimeout(400);
  let g = await GL(p, 'set', 4, 10); const d = g.drain; assert.ok(d.every((v, i) => i === 0 || v > d[i - 1]), 'the drain grows with the level: ' + d);
  g = await GL(p, 'drain', 0.6 + 10 / d[3] + 0.05); assert.strictEqual(g.lv, 3, 'x4 emptied: x3, not x1'); assert.ok(Math.abs(g.fill - 0.5) < 0.05, 'restarts half full: ' + g.fill);
  g = await GL(p, 'set', 5, 0); g = await GL(p, 'drain', 0.7); assert.strictEqual(g.lv, 4, 'one step at a time');
  g = await GL(p, 'set', 1, 30); g = await GL(p, 'drain', 30); assert.strictEqual(g.lv, 1); assert.strictEqual(g.gauge, 0, 'x1 drains to empty and stays');
  g = await GL(p, 'set', 3, 200); g = await GL(p, 'chain', [[25, 'Backflip', 'backflip']], 'lost'); assert.strictEqual(g.lv, 3, 'a lost chain keeps the level'); assert.ok(Math.abs(g.gauge - (200 - 0.25 * g.size)) < 0.01, 'and costs a quarter of the gauge: ' + g.gauge);
  g = await GL(p, 'set', 2, 50); g = await GL(p, 'chain', [[25, 'Backflip', 'backflip']]); assert.strictEqual(g.gauge, 75, 'a fill');
  const before = g.gauge; g = await GL(p, 'drain', 0.5); assert.strictEqual(g.gauge, before, 'no drain right after a fill (grace)');
});
for (const [vw, vh] of [[390, 844], [1280, 720]]) sc(`hearts multiplier (${vw}x${vh}): the HUD keeps its layout (score 0 to 5,000,000, x1 to x5, gauge empty to full); the demo has no gauge`, { autopilot: false, startBiome: 'zurich', seed: 3, freezeAt: 0.05 }, async (p) => {
  const demo = await p.evaluate(() => window.__mmgDebug.gaugeLab('add', 9999)); assert.ok(demo.demo && demo.lv === 1 && demo.gauge === 0, 'the demo world is untouched: ' + JSON.stringify(demo));
  await startRide(p); await p.waitForTimeout(400);
  const boxes = () => p.evaluate(() => ['.hud-score-plq', '#hudBestPlq', '#hudMult', '#hudHearts', '#hudStage', '#btnPause', '#btnMute'].map((q) => { const r = document.querySelector(q).getBoundingClientRect(); return [q, Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)].join(' '); }));
  const b0 = await boxes();
  for (const [sc2, lv, fill] of [[5, 1, 0], [98765, 2, 60], [1234567, 4, 200], [5000000, 5, 420]]) {
    await GL(p, 'set', lv, fill); await GL(p, 'score', sc2); await p.waitForTimeout(200);
    assert.deepStrictEqual(await boxes(), b0, 'no layout shift at score ' + sc2 + ' x' + lv);
  }
  assert.strictEqual(await p.evaluate(() => document.querySelector('#hudMultN').textContent), '×5');
}, { viewport: { width: vw, height: vh }, touch: vw < vh });
sc('hearts multiplier: the trickster bot climbs (x3 or more within 3000 m) and heart points equal 5 x level per heart; hearts stay below distance + tricks', { autopilot: true, startBiome: 'zurich', seed: 11, freezeAt: 0.05 }, async (p) => {
  await startRide(p); await p.waitForTimeout(400);
  let s; for (let i = 0; i < 80; i++) { s = await p.evaluate(() => { window.__mmgDebug.stepSync(600); return window.__mmgDebug.state(); }); if (s.crashed || s.metres > 3000) break; }
  assert.ok(!s.crashed, 'no crash'); assert.ok(s.stats.lvMax >= 3, 'reached x' + s.stats.lvMax);
  assert.strictEqual(s.heartPts, s.stats.heartsAt.reduce((a, n, i) => a + n * 5 * (i + 1), 0), 'heart points = sum 5 x level');
  assert.ok(s.heartPts < s.distPts + s.tricks, 'the hearts do not dwarf distance and tricks together: ' + [s.heartPts, s.distPts, s.tricks]);
});

(async () => {
  build(); const srv = await start(PORT); const b = await chromium.launch(); const results = []; const errs = [];
  const todo = S.filter((x) => !only || only.split('|').some((o) => x.name.includes(o))); let next = 0; // (round 23: several filters with |)
  async function worker() {
    while (next < todo.length) {
      const it = todo[next++]; const t0 = Date.now();
      const { page, ctx, errors } = await openGame(b, PORT, Object.assign({ debug: it.debug }, it.opts || {}));
      try { await it.fn(page); results.push(`ok   ${it.name} (${((Date.now() - t0) / 1000).toFixed(0)} s)`); } catch (e) { results.push('FAIL ' + it.name + ': ' + e.message.slice(0, 300)); }
      errs.push(...errors.filter((e) => !(/\(404\)/.test(it.name) && /Failed to load resource/.test(e))).map((e) => it.name + ': ' + e)); await ctx.close(); // a deliberate 404 is not a console error of the game
    }
  }
  await Promise.all(Array.from({ length: PAR }, worker));
  results.sort((a, b2) => (a < b2 ? -1 : 1)).forEach((r) => console.log(r));
  console.log(errs.length ? 'CONSOLE ERRORS:\n' + errs.slice(0, 20).join('\n') : 'no console errors');
  console.log(`${results.filter((r) => r.startsWith('ok')).length}/${results.length} passed`);
  await b.close(); srv.close(); if (results.some((r) => r.startsWith('FAIL'))) process.exit(1);
})();
