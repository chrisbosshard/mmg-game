/* ======================================================================
 * Round 19: run-ending hazards of new families, introduced over a run.
 *   over   something low overhead (a girder, a branch, a rope, an icicle): riding under it is safe, a jump under it ends
 *          the run; the answer is not to jump (or to jump well before or after it).
 *   grind  [M2-A] (round 26) something low that blocks the slope (a low girder, a lift rope, a mooring line, a balcony's
 *          railing): no way under it, riding into it ends the run; the answer is to jump onto its top and grind along it
 *          (or to jump clean over a short one). These four kinds were overhead pieces until round 25. See GRIND.
 *   roll   something that rolls down the slope ahead (a snowball, a log, a barrel, a boulder, a lava bomb). (Round 26) it
 *          is already rolling when it first comes into view, on any screen: it starts while the rider is still ROLL.view
 *          px away (beyond the right edge of the widest view), and rolls at about a third of the rider's speed, steered
 *          so that the two meet exactly at the place the generator planned (o.meet). Jump it like an obstacle (its
 *          motion only makes the window longer). Once the rider is past, it is harmless, slows to rest in the snow, falls
 *          behind and is removed far off screen. No heap, no wobble.
 *   timed  something that is dangerous on a rhythm (a fountain jet, a lava spurt; round 26: the swinging gate is gone): 0.8 s of tell (bubbling,
 *          creaking, glowing) before each active phase; a plain jump always clears it, riding over it is safe while it rests.
 * Each scene has two kinds from two families. Nothing in the first minute (3000 m); then the families unlock one at a time by
 * distance (overhead, rolling, timed), the first two meetings of a kind come alone on a calm stretch in its easiest form,
 * with a one-line hint the first time; their share keeps rising, pairs come from ~2:20 (a ground hazard then an overhead one,
 * an overhead one then a timed one) and everything is in play by ~3 minutes (full difficulty).
 * world.haz2 holds them; each also registers a hazard (world.hz) for the fairness monitor, the bots and the landing scan.
 * ==================================================================== */
const HZ2 = {
  // [M2-A] (round 26) four kinds are no longer overhead: they stand low on the slope, block it, and are ground along (fam 'grind', see GRIND)
  girder: { fam: 'grind', name: 'low girder', hint: 'Low girder: jump onto it and grind.', shield: 'lift', hh: 60, ww: 30, look: 'girder' },
  liftrope: { fam: 'grind', name: 'lift rope', hint: 'Lift rope: jump onto it and grind.', shield: 'lift', hh: 60, ww: 30, look: 'rope' },
  stalactite: { fam: 'over', name: 'icicles', hint: 'Icicles overhead: stay down, don’t jump.', shield: 'shatter', bw: 90, th: 30, look: 'stalactite' },
  mooringline: { fam: 'grind', name: 'mooring line', hint: 'Mooring line: jump onto it and grind.', shield: 'lift', hh: 60, ww: 30, look: 'rope' },
  icelintel: { fam: 'over', name: 'ice arch', hint: 'Low ice arch: stay down, don’t jump.', shield: 'shatter', bw: 140, th: 34, look: 'icelintel' },
  lowbranch: { fam: 'over', name: 'low branch', hint: 'Low branch: stay down, don’t jump.', shield: 'shatter', bw: 190, th: 20, look: 'branch' },
  pergola: { fam: 'over', name: 'pergola beam', hint: 'Pergola: stay down, don’t jump.', shield: 'shatter', bw: 170, th: 22, look: 'pergola' },
  overhang: { fam: 'over', name: 'rock overhang', hint: 'Rock overhang: stay down, don’t jump.', shield: 'shatter', bw: 160, th: 40, look: 'overhang' },
  balcony: { fam: 'grind', name: 'balcony', hint: 'Balcony railing: jump onto it and grind.', shield: 'lift', hh: 60, ww: 30, look: 'balcony' },
  snowball: { fam: 'roll', name: 'snowball', hint: 'A snowball is rolling down ahead of you. Jump it.', shield: 'shatter', r: 34, look: 'snowball' },
  iceball: { fam: 'roll', name: 'ice ball', hint: 'An ice ball is rolling down ahead of you. Jump it.', shield: 'shatter', r: 33, look: 'iceball' },
  barrel: { fam: 'roll', name: 'barrel', hint: 'A barrel is rolling down ahead of you. Jump it.', shield: 'shatter', r: 31, look: 'barrel' },
  rollinglog: { fam: 'roll', name: 'rolling log', hint: 'A log is rolling down ahead of you. Jump it.', shield: 'shatter', r: 30, look: 'log' },
  boulderRoll: { fam: 'roll', name: 'rolling boulder', hint: 'A boulder is rolling down ahead of you. Jump it.', shield: 'shatter', r: 36, look: 'boulder' },
  lavabomb: { fam: 'roll', name: 'lava bomb', hint: 'A lava bomb is rolling down ahead of you. Jump it.', shield: 'shatter', r: 32, look: 'lavabomb' },
  jet: { fam: 'timed', name: 'fountain jet', hint: 'Fountain jet: it shoots up on a beat. Brake and wait for it to rest, or jump it.', shield: 'deflect', ww: 40, hh: 78, look: 'jet' },
  lavaspurt: { fam: 'timed', name: 'lava spurt', hint: 'Lava spurt: the crack glows, then spurts. Brake and wait for it to rest, or jump it.', shield: 'deflect', ww: 40, hh: 80, look: 'spurt' }
};
// (round 21) the obstacle artwork ordered per scene (art/obstacles-prompts.md): one file art/<scene>/obstacles.svg, viewBox
// 0 0 1672 600, 2 units per world px, y = 600 the snow line. Overhead pieces: a level underside at y = 400 (100 px over the
// snow) over the gap [g0, g1], the support on the right; ropes between two posts at [p0, p1], fixed at y = 290, lowest at
// y = 370; a rolling thing: an exactly circular ball group (its heap group is no longer used: round 26); timed things: a base and an active column, or
// (a gate post and a gate leaf in Barcelona's file are no longer used: round 26). While a scene has the file (OBST_FILES, written by the build; debug.obstArt adds scenes for
// tests), its hazards take the art's dimensions and draw the art as their core; until a group has loaded, or without the
// file, the code drawing stands in.
const OBST_ART = {
  girder: { g: 'girder', gap: [100, 380], mirror: true, level: true, shaft: 520 }, liftrope: { g: 'lift-rope', rope: [80, 800] }, stalactite: { g: 'icicles', gap: [80, 300] }, mooringline: { g: 'mooring-line', rope: [80, 840] },
  icelintel: { g: 'ice-arch', gap: [100, 360], mirror: true }, lowbranch: { g: 'low-branch', gap: [100, 460] }, pergola: { g: 'pergola', gap: [100, 420], mirror: true, level: true, shaft: 500 }, overhang: { g: 'overhang', gap: [100, 400] }, balcony: { g: 'balcony', gap: [100, 420], level: true, shaft: 520, house: true },
  snowball: { g: 'snowball', d: 136 }, iceball: { g: 'ice-ball', d: 132 }, barrel: { g: 'barrel', d: 124 }, rollinglog: { g: 'log', d: 120 }, boulderRoll: { g: 'boulder', d: 144 }, lavabomb: { g: 'lava-bomb', d: 128 },
  jet: { base: 'basin', col: 'jet', top: 430, foot: 40 }, lavaspurt: { base: 'crack', col: 'spurt', top: 430, foot: 40 }
};
const obstOn = (scene) => !!scene && (OBST_FILES.includes(scene) || (Array.isArray(DBG.obstArt) && DBG.obstArt.includes(scene)));
const obstSrc = (scene, g) => 'art/' + scene + '/obstacles.svg#' + g;
function HZ2_SCENE_KINDS(sc) { return (HZ2_SCENE[sc] || []); }
// a kind's dimensions: the code's, or the art's where the scene has its file (spans and heights; balls are the same size)
function hz2Def(kind, scene) {
  const d = HZ2[kind]; const A = OBST_ART[kind]; if (!A || !obstOn(scene)) return d; const o = Object.assign({}, d, { art: true });
  if (A.gap) o.bw = (A.gap[1] - A.gap[0]) / 2; if (A.rope) { o.len = (A.rope[1] - A.rope[0]) / 2; o.ropeMid = (600 - 370) / 2; o.ropeEnd = (600 - 290) / 2; }
  if (A.d) o.r = A.d / 4; if (A.col) o.hh = (600 - A.top) / 2;
  return o;
}
// [r35] the overhead pieces to ride under (icicles, ice arch, low branch, pergola, rock overhang) are out of the level: they
// did not read clearly. Their code stays (tests and the inspect mode can still ask for one by name)
const HZ2_SCENE = { zurich: ['girder', 'snowball'], alps: ['liftrope', 'snowball'], caverns: ['iceball'], oslo: ['mooringline', 'barrel'], tundra: ['snowball'], birch: ['rollinglog'], vienna: ['jet'], gorge: ['boulderRoll'], barcelona: ['balcony'], volcanic: ['lavaspurt', 'lavabomb'] };
for (const sc of Object.keys(BIOME)) if (obstOn(sc)) for (const k of HZ2_SCENE_KINDS(sc)) { const A = OBST_ART[k]; for (const g of [A.g, A.base, A.col]) if (g && BIOME[sc].props) BIOME[sc].props['obs:' + g] = obstSrc(sc, g); }
const HZ2_UNLOCK = { over: 3000, grind: 3000, roll: 3900, timed: 4800 }; const HZ2_PAIRS = 6500; // metres (a newcomer reaches ~3 km at 1:00, a skilled rider at ~0:55; then ~1:15, ~1:35, ~2:10) (round 19: from 2100 so the first minute stays as it was)
const OVER_H = 100; // an overhead piece's underside stands this high over the snow (a riding rider's head is at ~62)
// (round 26) ROLL.view: how far ahead of the rider a rolling thing starts to roll. The widest view in use: a 21:9 screen at
// the widest zoom (0.5 x base: 2000 world px high, 4780 wide), the rider no further left than 16 % of the width (CAM.airMin)
// -> at most ~4010 px of slope ahead of the rider are in view; 4200 leaves a margin. Fixed: the same on every screen, so
// the generator, the bots and the fairness monitor see one world. ROLL.behind: how far behind the rider it is removed
// (the same view shows at most ~2500 px behind the rider, with a chasing giant's wider band)
const ROLL = { k: 0.4, kEasy: 0.32, D: 1.25, view: 4200, behind: 2700 }; const TIMED = { period: 2.4, on: 0.9, tell: 0.8 };
const hz2Unlocked = (kind, x) => !!DBG.hz2All || metresAt(x) >= HZ2_UNLOCK[HZ2[kind].fam];
World.prototype.hz2Seen = function (kind) { return (this.hz2Count || (this.hz2Count = {}))[kind] || 0; };
// the scene's new kinds available here, the least-met first (a kind's first two meetings come alone, easy, with calm around)
World.prototype.hz2Pick = function (c) {
  const ks = (HZ2_SCENE[this.cur.id] || []).concat(typeof GIANT_KINDS !== 'undefined' && !DBG.noGiant ? GIANT_KINDS : []).filter((k) => hz2Unlocked(k, this.last().x)); if (!ks.length) return null; // (round 22) the giant rollers join late
  const fresh = ks.filter((k) => this.hz2Seen(k) < 2); if (fresh.length) { fresh.sort((a, b) => this.hz2Seen(a) - this.hz2Seen(b)); return fresh[0]; }
  return ks[(c.rng() * ks.length) | 0];
};
// share of hazard slots that are one of the new kinds: rising from the unlock to full difficulty (~3 min)
const hz2Share = (x) => clamp(0.3 + 0.5 * (metresAt(x) - HZ2_UNLOCK.over) / (7500 - HZ2_UNLOCK.over), 0.3, 0.8) + 0.25 * overAt(x); // and on into the overdrive
World.prototype.pHz2 = function (c, kind) {
  const def = hz2Def(kind, this.cur.id); const seen = this.hz2Seen(kind); this.hz2Count[kind] = seen + 1; const easy = seen < 2 && !DBG.hz2Hard;
  if (easy) c.lead = Math.max(c.lead, c.v * 1.0); // calm before a first meeting
  const o = def.fam === 'over' ? this.hz2Over(c, kind, def, easy) : def.fam === 'grind' ? this.hz2Grind(c, kind, def, easy) : def.fam === 'roll' ? this.hz2Roll(c, kind, def, easy) : def.fam === 'cross' ? this.hz2GiantX(c, kind, def, easy) : def.fam === 'chase' ? this.hz2GiantC(c, kind, def, easy) : this.hz2Timed(c, kind, def, easy);
  if (easy) { this.straight(c.v * 0.8, 0.2); this.clearUntil = Math.max(this.clearUntil, this.last().x); } // and calm after
  if (this.hz2Log && this.hz2Log.length < 400) this.hz2Log.push([Math.round(o.x), kind]); else if (!this.hz2Log) this.hz2Log = [[Math.round(o.x), kind]];
  return o;
};
World.prototype.hz2Over = function (c, kind, def, easy) {
  const x = this.forcedX(c, c.v * 0.6 + 300); const span = (def.len || def.bw) * (easy ? 1 : 1 + 0.6 * c.e); /* (wider in the overdrive) */ this.runTo(x - span / 2 - c.v * 0.5, this.flatter(0.22)); this.runTo(x + span / 2 + 260, this.flatter(0.2));
  const gy = this.ry(x); const o = { fam: 'over', kind, x, x0: x - span / 2, x1: x + span / 2, gy, th: def.th || 0, look: def.look, seed: c.rng(), easy, rope: !!def.len, smashed: false, scene: this.cur.id, art: !!def.art };
  const rm = def.ropeMid || OVER_H + 4; const re = def.ropeEnd || OVER_H + 50; o.level = !!(def.art && OBST_ART[kind] && OBST_ART[kind].level); const uL = this.ry(o.x0) - OVER_H; o.under = (xx) => (o.level ? uL : this.ry(xx) - (o.rope ? rm + (re - rm) * Math.pow((xx - x) / (span / 2), 2) : OVER_H)); // a rope sags to ~104 px over the snow mid-span, ~150 at its posts; (round 22) architecture drawn from delivered art is level: 100 px over the snow at its uphill end, more downhill
  this.haz2.push(o); o.hz = this.hazard({ type: 'over', x: o.x0, x1: o.x1, h: OVER_H, act: 'down', ref: o });
  this.heartLine(o.x0 - 40, Math.max(3, Math.round(span / 60) + 2), 60, 26); // low hearts: the line to take is under it
  this.clearUntil = Math.max(this.clearUntil, o.x1 + c.v * 0.35); this.runTo(this.clearUntil, this.flatter(0.2));
  return o;
};
/* [M2-A] (round 26) the grind family: a piece that stands low on the slope and blocks it. There is no way under it: riding
 * (or jumping too low) into it ends the run. A jump that comes down on its top is caught by its path like any rail: a grind
 * along it with the usual score, sparks and sound, a drop or a hop at its end. (A rider whose jump carries past its far end has simply jumped it.)
 * The top where the rider gets on is at most 60 px over the snow (a bench: 66; a plain jump clears every hazard up to 88).
 * Geometry per kind, from the delivered art (art/<scene>/obstacles.svg, 2 units per world px): the art point (u0, vLine)
 * is the uphill end of one section's grind line and (u1, vLine) its downhill end; that line stands `top` px over the snow
 * at both ends (the whole group is moved down by that much and drawn BEFORE the terrain, so the snow covers the posts' and
 * columns' feet and most of their height); a rope's line hangs `sag` px lower mid-span as drawn, x `ky` (the art is drawn
 * at that share of its height: a flatter rope reads as one line to ride). nMax: the most sections in a row. crop: the part of the
 * group that is drawn (the balcony without its house); mirror: from this art x the support is repeated, mirrored, at the
 * uphill end. path: the path kind (its grind name in PATH_NAMES). Shield: the bubble lifts the rider onto the top
 * (a grind, counted as a deflect); nothing shatters. */
const GRIND_LEVEL = 0.02; // [M3b] the snow under a grind piece (visual.js allows furniture up to 0.03)
const GRIND = {
  girder: { top: 40, sag: 0, u0: 60, u1: 540, vLine: 348, mirror: 440, nMax: 8, path: 'grGirder' }, // the lattice girder low over the snow, its columns behind the snow edge
  liftrope: { top: 60, sag: 40, ky: 0.6, u0: 80, u1: 800, vLine: 290, nMax: 6, path: 'grRope' }, // the rope's ends 60 px up at the posts; as delivered it hangs 40 px lower mid-span, drawn at ky of its height: 24 px
  mooringline: { top: 60, sag: 40, ky: 0.6, u0: 80, u1: 840, vLine: 290, nMax: 6, path: 'grRope' },
  balcony: { top: 56, sag: 0, u0: 68, u1: 470, vLine: 277, crop: [58, 270, 412, 132], nMax: 9, path: 'grBalcony', ow: 1.8 } // slab, railing and pots only: the slab's foot 5 px into the snow, the railing's top is the line
};
for (const k in GRIND) { const G = GRIND[k]; G.sec = (G.u1 - G.u0) / 2; if (DBG.ropeSag && G.ky) G.ky = Number(DBG.ropeSag); /* (debug: 1 = the delivered sag, for the comparison pictures) */ G.sagPx = G.sag * (G.ky || 1); }
// A jump that clears the front face flies on for 250 px (slow) to 1500 px (fast) past it, so a piece only one art section
// long (200-380 px) could never be come down on. The piece is therefore the delivered section repeated end to end (a long
// low girder on its columns, a rope from post to post, a row of balconies), from the face to a little past where a fast
// rider's jump over the face lands; each section follows the snow between its own two ends.
World.prototype.hz2Grind = function (c, kind, def, easy) {
  const G = GRIND[kind]; const sec = G.sec;
  // [M3b] it stands on level snow (GRIND_LEVEL, like every furniture-type rideable): the slope eases out a little before
  // the take-off (one 220 px ease, done before xa - c.v * 0.5) and stays level to past the downhill end; it was laid on
  // the 0.2 slope before, so every piece stood on a slope (visual.js: 'furniture on a slope', seen only when a ride met one)
  const xa = this.forcedX(c, c.v * 0.6 + 300); this.runTo(xa - c.v * 0.5 - 240, this.flatter(0.22)); this.runTo(xa + 600, GRIND_LEVEL);
  const far = this.jumpLand(c, xa - c.v * 0.3, GRIND_LEVEL); const n = clamp(Math.ceil((far + 200 - xa) / sec), 3, G.nMax); const span = n * sec; const xb = xa + span; this.runTo(xb + 300, GRIND_LEVEL);
  const g = []; for (let i = 0; i <= n; i++) g.push(this.ry(xa + i * sec));
  // the grind line: per section straight between the snow at its two ends (each art section is sheared to that chord), a rope lower mid-span
  const line = (xx) => { const u = clamp((xx - xa) / sec, 0, n - 1e-6); const i = Math.floor(u); const f = u - i; return g[i] + (g[i + 1] - g[i]) * f - (G.top - G.sagPx * 4 * f * (1 - f)); };
  const pts = []; const m = Math.round(span / 10); for (let i = 0; i <= m; i++) { const xx = xa + span * i / m; pts.push({ x: xx, y: line(xx) }); }
  const p = this.span(pts, G.path, { endJump: true, hz2: true, lift: G.top });
  const o = { fam: 'grind', kind, x: xa + span / 2, x0: xa, x1: xb, gy: this.ry(xa + span / 2), hh: G.top, ww: span, n, g, look: def.look, seed: c.rng(), easy, smashed: false, scene: this.cur.id, art: !!def.art, path: p, line };
  // for the bots and the fairness monitor it is an obstacle at its front face, as high as its top there: the jump that
  // clears that face comes down on the line
  this.haz2.push(o); o.hz = this.hazard({ type: 'obs', x: xa, x1: xa + def.ww, h: def.hh, act: 'full', ref: o, grind: o });
  this.heartsOnPath(p, 84, 34); // the hearts run along the top: the line to take
  this.clearUntil = Math.max(this.clearUntil, xb + c.v * 0.35); this.railEndZone(c, p, 0.2); // (as a rail: the end pops the rider off)
  return o;
};
World.prototype.hz2Roll = function (c, kind, def, easy) {
  // the stretch is laid out as before (the meeting point and what follows it are where they were): a clear slope of
  // D + meetOff. (Round 26) the thing starts at its upper end (x0 - D, where the rider used to be when it was let go)
  // and rolls the whole of it, set off when the rider is still ROLL.view px before that start; its speed is the share
  // k of the rider's that brings both to the meeting point together (hz2Step keeps to that share as the rider's speed
  // changes, so the meeting zone registered here stays exact however the rider rides the approach)
  const k0 = easy ? ROLL.kEasy : ROLL.k + 0.12 * c.e; const D = c.vr * ROLL.D; /* (a longer stretch, so a faster ball, in the overdrive) */ const meetOff = k0 / (1 - k0) * D;
  const x0 = this.forcedX(c, D + 200); this.runTo(x0 - D - 100, this.flatter(0.22)); this.runTo(x0 + meetOff + c.v * 0.9, this.flatter(0.24));
  const meet = x0 + meetOff; const xs = x0 - D; const k = (meet - xs) / (ROLL.view + meet - xs);
  const o = { fam: 'roll', kind, x0: xs, x: xs, meet, r: def.r, D: ROLL.view, k, look: def.look, seed: c.rng(), easy, rel: false, passed: false, vx: 0, vb: 0, smashed: false, scene: this.cur.id, art: !!def.art };
  this.haz2.push(o); o.hz = this.hazard({ type: 'obs', x: meet - def.r, x1: meet + def.r, h: def.r * 2, act: 'full', ref: o, roll: o });
  this.heartArc(meet - 160, meet + 190, 5, 70 + def.r * 2, 40);
  this.clearUntil = Math.max(this.clearUntil, this.jumpLand(c, meet - def.r - c.v * 0.33, 0.2) + c.v * (0.25 + ZONE_SPARE), meet + c.v * 0.5); this.runTo(this.clearUntil, this.flatter(0.22));
  return o;
};
World.prototype.hz2Timed = function (c, kind, def, easy) {
  const x = this.forcedX(c, c.v * 0.5 + 260); this.runTo(x - c.v * 0.5 - 120, this.flatter(0.2)); this.run(80, 0.04); this.runTo(x + 260, 0.04);
  const o = { fam: 'timed', kind, x, ww: def.ww, hh: def.hh, look: def.look, seed: c.rng(), easy, period: TIMED.period * (easy ? 1.15 : 1), on: TIMED.on * (easy ? 0.8 : 1), phase: c.rng() * TIMED.period, smashed: false , scene: this.cur.id, art: !!def.art };
  this.haz2.push(o); o.hz = this.hazard({ type: 'obs', x: x - def.ww / 2, x1: x + def.ww / 2, h: def.hh, act: 'full', ref: o });
  this.heartArc(x - 160, x + 190, 5, 70 + def.hh, 40);
  this.runTo(x + c.v * 1.3, 0.16); this.clearUntil = Math.max(x + def.ww / 2 + c.v * 0.4, this.jumpLand(c, x - def.ww / 2 - c.v * 0.33, 0.16) + c.v * (0.07 + ZONE_SPARE)); this.runTo(this.clearUntil, 0.16);
  return o;
};
// pairs (from ~2:20): a ground hazard then an overhead one (jump, then stay down), or an overhead one then a timed or rolling one
World.prototype.hz2Pair = function (c) {
  const ks = (HZ2_SCENE[this.cur.id] || []).filter((k) => hz2Unlocked(k, this.last().x) && this.hz2Seen(k) >= 2); /* (giants never come in a pair) */ const over = ks.find((k) => HZ2[k].fam === 'over'); const other = ks.find((k) => HZ2[k].fam !== 'over' && HZ2[k].fam !== 'grind');
  // [M2-A] a pair with a grind piece: the piece first (jump on, grind, come off), then, after its own clear stretch, the scene's
  // other kind; never a ground obstacle right before its face (the landing from that jump would be the take-off for this one).
  // Barcelona has no other kind: the planter follows the balcony
  const grind = ks.find((k) => HZ2[k].fam === 'grind');
  if (grind) { this.pHz2(c, grind); if (other) this.pHz2(c, other); else if (this.cur.id === 'barcelona') this.pObstacles(c, 'planter', 1, 60, 64, 62, 76); return true; }
  if (over && (!other || c.rng() < 0.5)) { const pk = PAIR_KIND[this.cur.id]; if (pk) this.pObstacles(c, pk, 1, 70, 76, 58, 70); else if (other) this.pHz2(c, other); else if (this.cur.id === 'barcelona') this.pObstacles(c, 'planter', 1, 60, 64, 62, 76); /* (round 26: the gate is gone; a planter, then the balcony) */ this.pHz2(c, over); return true; }
  if (over && other) { this.pHz2(c, over); this.pHz2(c, other); return true; }
  return false;
};
// a hazard slot: one of the scene's new kinds when unlocked (first meetings always come in H slots), else null
World.prototype.hz2Slot = function (c, type, inLine) {
  if (DBG.patterns || DBG.noHz2 || (type !== 'H' && !inLine)) return false; // (debug.noHz2: a run without the new kinds, for before/after batches)
  if (inLine && metresAt(this.last().x) >= HZ2_PAIRS && c.rng() < (0.32 + 0.4 * overAt(this.last().x)) * clamp((metresAt(this.last().x) - HZ2_PAIRS) / 1500, 0.3, 1)) { if (this.hz2Pair(c)) return true; }
  const k = this.hz2Pick(c); if (!k) return false;
  const fresh = this.hz2Seen(k) < 2; if (!fresh && c.rng() > hz2Share(this.last().x) * (inLine ? 0.6 + 0.3 * overAt(this.last().x) : 1)) return false;
  this.pHz2(c, k); return true;
};

/* ---------------- runtime ---------------- */
function hz2Phase(o) { if (DBG.hz2On) return { on: true, tell: false, f: 0.5 }; /* (debug) always active */ const ph = ((run ? run.t : 0) + o.phase) % o.period; return { on: ph < o.on, tell: ph > o.period - TIMED.tell, f: ph < o.on ? ph / o.on : ph > o.period - TIMED.tell ? (ph - (o.period - TIMED.tell)) / TIMED.tell : 0 }; }
// the rolling ones move. (Round 26) set off when the rider is ROLL.view px before its start (out of sight on any screen);
// from then on its horizontal speed is the rider's times (its way to the meeting point / the rider's way to it), followed
// smoothly: both arrive there together whatever the rider does on the approach (racing, braking, jumping something
// else). Close to the meeting it keeps its speed. Once the rider is past it: harmless (hz2Hit), it slows to rest within a
// few hundred px (never beyond the clear stretch after the meeting point, never catching a braking rider up) and is
// removed when it is ROLL.behind px behind the rider, far outside any view
function hz2Step(r, w, dt) {
  for (let i = 0; i < w.haz2.length; i++) { const o = w.haz2[i]; if (o.giant) { giantStep(r, w, o, dt); continue; } if (o.fam !== 'roll' || o.smashed) continue;
    if (!o.rel && o.x0 - r.x < o.D) { o.rel = true; o.vx = 0; }
    if (!o.rel) continue;
    const vr = Math.max(120, r.att ? r.att.v : r.grounded ? r.s : r.vx);
    if (!o.passed) {
      const dr = o.meet - r.x; const db = o.meet - o.x;
      if (!r.crashed && dr > Math.max(260, vr * 0.3) && db > 20) { const want = vr * db / dr; o.vx = o.vx > 0 ? o.vx + (want - o.vx) * Math.min(1, dt * 5) : want; }
      else if (!(o.vx > 0)) o.vx = vr * o.k;
      o.vx = Math.max(o.vx, 90);
      if (!r.crashed && r.x > o.x + o.r + 30) o.passed = true;
    } else {
      o.vx *= Math.exp(-dt * 1.3); if (o.vx < 16 || o.x > o.meet + 420) o.vx = 0; // it runs out in the snow
      if (r.x - o.x > ROLL.behind) { o.smashed = true; o.gone = true; continue; }
    }
    const m = w.slope(o.x); o.x += o.vx * dt; o.vb = o.vx * Math.sqrt(1 + m * m); o.rot = (o.rot || 0) + o.vb * dt / o.r; }
}
function hz2Hit(r, w, shield) {
  const hx = r.x + Math.sin(r.ang) * 58; const hy = r.y - Math.cos(r.ang) * 58; const bx = r.x + Math.sin(r.ang) * 26; const by = r.y - Math.cos(r.ang) * 26;
  for (let i = 0; i < w.haz2.length; i++) {
    const o = w.haz2[i]; if (o.smashed) continue; let hit = false;
    if (o.giant) { if (giantHitTest(r, w, o)) { crash(r, o.kind); return true; } continue; } // (round 22) a giant roller: the Shield does not stop it
    if (o.fam === 'over') { if (hx < o.x0 || hx > o.x1 || r.att) continue; const u = o.under(hx); hit = hy < u && hy > u - (o.rope ? 400 : o.th + 140); } // the head above the underside: through it
    else if (o.fam === 'grind') { if (r.att || r.x < o.x0 - 40 || r.x > o.x1 + 40) continue; hit = [[bx, by], [r.x, r.y - 4]].some(([px, py]) => px > o.x0 + 6 && px < o.x1 - 6 && py > o.line(px) + 12 && py < w.ry(px) + 6); } // [M2-A] inside its body: under the line, over the snow (a rider coming down on the line has been caught by its path before)
    else if (o.fam === 'roll') { if (o.passed || Math.abs(o.x - r.x) > 120 || r.att) continue; const cy = w.ry(o.x) - o.r; const rr = o.r * 0.82; hit = Math.hypot(bx - o.x, by - cy) < rr + 10 || Math.hypot(r.x - o.x, r.y - 4 - cy) < rr + 2; }
    else { if (Math.abs(o.x - r.x) > 80 || r.att) continue; if (!hz2Phase(o).on) continue; const gy = w.ry(o.x); const top = gy - o.hh * PHYS.hitH; hit = [[bx, by], [r.x, r.y - 4]].some(([px, py]) => Math.abs(px - o.x) < o.ww * 0.5 * PHYS.hitW + 6 && py > top && py < gy + 6); }
    if (!hit) continue;
    if (shield) { hz2Shield(r, o); continue; }
    crash(r, o.kind); return true;
  }
  return false;
}
// the Shield: wood, ice, rock, snow and lava bombs shatter on its bubble; iron (girder, balcony) and ropes push the
// bubble down and under them; a jet or a spurt splashes off it
function hz2Shield(r, o) {
  const how = HZ2[o.kind].shield; run.stats.effects.shield++; run.stats.smashes++; addChain(SCORE.smash, how === 'shatter' ? 'Smash' : 'Deflect');
  if (o.fam === 'grind') { // [M2-A] the bubble rides up its face: the rider is set on the top and grinds on from there
    const p = o.path; const s = p.sAtX(clamp(r.x, p.bx0 + 2, p.bx1 - 2)); const v = Math.max(320, r.grounded ? r.s : Math.hypot(r.vx, r.vy)); p.at(s, TMP); r.x = TMP.x; r.y = TMP.y; r.ang = TMP.a;
    attach(r, p, s, v); r.rot = 0; r.rotF = 0; r.airT = 0; r.overGap = null; o.deflT = run.t; r.inv = Math.max(r.inv, 0.25); if (!demo) { popup('Deflect!', r.x, r.y - 90, '#7fd8ff'); Sound.smash(); }
    for (let i = 0; i < 14; i++) spawn(r.x + 10, r.y + 10, 80 + Math.random() * 200, -Math.random() * 300, 0.6, 2 + Math.random() * 2, 'snow'); return; }
  if (how === 'shatter' || o.fam === 'roll') { o.smashed = true; const y = o.fam === 'over' ? o.under(r.x) - 10 : world.ry(o.x) - (o.r || 40); if (!demo) { Sound.smash(); popup('Smash!', r.x, y - 40, '#ffb340'); shake = Math.max(shake, 5); } for (let i = 0; i < 22; i++) spawn(o.fam === 'over' ? r.x : o.x, y, (Math.random() - 0.3) * 480, -Math.random() * 360, 0.8, 2 + Math.random() * 4, 'chunk'); return; }
  if (o.fam === 'over') { const u = o.under(r.x); r.y = Math.min(r.y, u + 62); if (r.vy < 260) r.vy = 260; } // pressed down under it
  o.deflT = run.t; if (!demo) { popup('Deflect!', r.x, r.y - 90, '#7fd8ff'); Sound.smash(); } r.inv = Math.max(r.inv, 0.25);
  for (let i = 0; i < 14; i++) spawn(r.x + 20, r.y - 40, 120 + Math.random() * 200, -Math.random() * 300, 0.6, 2 + Math.random() * 2, 'snow');
}

/* ---------------- drawing (each in its scene's palette, attached to what holds it) ---------------- */
/* ---------------- drawing (round 21: one danger language, built into the scene) ----------------
 * Every run-ending hazard: a body darker and more saturated than the scenery around it, a thin bright rim on the side the
 * rider comes from (left), red-and-dark warning stripes on the edge that hurts (an overhead piece's underside, a timed
 * thing's base, a rolling thing's source), and a soft contact shadow on the snow. Each is part of something that belongs
 * where it stands (both abutments of a footbridge, lift pylons and their hut, a quay crane and a moored boat's mast, a real
 * birch, a run of pergola columns, a rock wall, a whole house front, an arch on two feet, a lower piece of cave roof; a
 * cornice, log stack, barrel rack, scree chute or lava vent uphill of a rolling thing, which leaves a track; a fountain, a
 * gateway in a wall, a fissure field). The surroundings are drawn behind, a little hazed; nothing is drawn in an overhead
 * piece's gap. The delivered art (art/<scene>/obstacles.svg) replaces the hazard's core when it has loaded. */
const HIDE = { kind: null }; // (round 21, the contrast check) the kind whose core is left out of a render
const DZ = { rim: '#fff1c4', warnA: '#e8452c', warnB: '#2a1f33', shadow: 'rgba(16,12,30,0.30)' };
const dzBody = (P, base, k) => rgbStr(mixRgb(mixRgb(base, P.deep, 0.35), [22, 14, 34], k == null ? 0.42 : k));
const dzBack = (P, base) => rgbStr(mixRgb(mixRgb(base, P.deep, 0.3), P.mid, 0.45)); // surroundings: behind, hazed
function dzStripes(x0, y0, wd, ht) { ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, wd, ht); ctx.clip(); ctx.fillStyle = DZ.warnB; ctx.fillRect(x0, y0, wd, ht); ctx.fillStyle = DZ.warnA; const st = 12; for (let xx = x0 - ht; xx < x0 + wd + ht; xx += st * 2) { ctx.beginPath(); ctx.moveTo(xx, y0 + ht); ctx.lineTo(xx + ht, y0); ctx.lineTo(xx + ht + st, y0); ctx.lineTo(xx + st, y0 + ht); ctx.closePath(); ctx.fill(); } ctx.restore(); }
function dzShadow(x0, x1, gy, k) { const cx = (x0 + x1) / 2; const w = world; const cy = w ? w.ry(cx) : gy; const a = w && x1 - x0 > 1 ? Math.atan2(w.ry(x1) - w.ry(x0), x1 - x0) : 0; ctx.fillStyle = DZ.shadow; ctx.beginPath(); ctx.ellipse(cx, cy + 3, Math.max(8, (x1 - x0) / 2), 6 * (k || 1), a, 0, TAU); ctx.fill(); } // (round 22) it lies along the slope
function dzRim(x, y0, y1) { ctx.fillStyle = DZ.rim; ctx.fillRect(x, Math.min(y0, y1), 2.5, Math.abs(y1 - y0)); }
// (round 25) an overhead hazard never moves: on a GPU canvas it is drawn from cached tiles (wlDraw), so its dark outline
// (the art re-drawn four times under a filter, with up to 70 repeated slices each) is made once, not every frame
function drawHz2(o, P, t) {
  if (o.gone) return;
  if ((o.fam === 'over' || o.fam === 'grind') && !o.giant && !HIDE.kind && wlDraw(o, (o.smashed ? 1 : 0) + (o.art ? 2 : 0), P, () => drawHz2Direct(o, P, t))) return; // ([M2-A] a grind piece never moves either)
  drawHz2Direct(o, P, t);
}
function drawHz2Direct(o, P, t) {
  if (o.gone) return; const w = world; ctx.save(); if (o.smashed) ctx.globalAlpha = 0.18;
  if (HIDE.kind === o.kind && o.giant) { if (o.fam === 'cross') drawGiantChute(o, P, w); ctx.restore(); return; }
  if (HIDE.kind === o.kind) { if (!drawHz2Art(o, P, t, w, true)) { if (o.fam === 'over') drawOver(o, P, t, w, true); else if (o.fam === 'grind') drawGrind(o, P, t, w, true); else if (o.fam === 'roll') drawRoll(o, P, t, w, true); else drawTimed(o, P, t, w, true); } ctx.restore(); return; } // (the contrast check: the surroundings without the core)
  if (o.giant) { drawGiant(o, P, t, w); ctx.restore(); return; }
  if (!drawHz2Art(o, P, t, w)) switch (o.fam) { case 'over': drawOver(o, P, t, w); break; case 'grind': drawGrind(o, P, t, w); break; case 'roll': drawRoll(o, P, t, w); break; default: drawTimed(o, P, t, w); }
  ctx.restore();
}
// [M2-A] a grind piece without its art (a scene without the file, or the file still loading): a plain solid body from the
// line down to the snow (no gap that reads as a way through), striped and rimmed on the face the rider comes to.
// back: the surroundings only (the contrast check): its contact shadow
function drawGrind(o, P, t, w, back) {
  const ga = w.ry(o.x0); const gb = w.ry(o.x1); dzShadow(o.x0, o.x1, w.ry(o.x), 1); if (back) return;
  ctx.fillStyle = dzBody(P, o.look === 'rope' ? [40, 40, 50] : o.look === 'balcony' ? [150, 96, 84] : [60, 66, 96]);
  ctx.beginPath(); ctx.moveTo(o.x0, ga + 10); for (let xx = o.x0; xx < o.x1; xx += 12) ctx.lineTo(xx, o.line(xx)); ctx.lineTo(o.x1, o.line(o.x1)); ctx.lineTo(o.x1, gb + 10); ctx.closePath(); ctx.fill();
  const top = o.line(o.x0); dzStripes(o.x0, top + 3, 12, Math.max(4, ga - top)); dzRim(o.x0 - 1, top, ga + 4);
}
// (round 21/22) the delivered art as the hazard's core: the scene's surroundings behind (code, only what the art does not
// already bring: no second set of posts, abutments, columns, walls or ball sources), the group sheared to the slope (balls
// rotating), then the shared danger language over it without covering the art: a dark outline round the art (it is
// re-drawn darkened, offset ~1.5 screen px each way, behind itself), a thin stripe band exactly along an overhead piece's
// underside, a dark under-stroke along a rope, a non-rotating shade and a dark ring on a ball. Bridge-like pieces (mirror)
// get the art's own support again at their left end, mirrored. False while a group has not loaded (the code drawing stands
// in). hide: the surroundings only (the contrast check). Measured bounds: a ball is scaled from its measured circle; a
// column's hitbox height shrinks to the art's if lower
function drawHz2Art(o, P, t, w, hide) {
  if (!o.art || !obstOn(o.scene)) return false; const A = OBST_ART[o.kind]; if (!A) return false; const k = 0.5;
  const rec = (g) => { const r = Art.rec(obstSrc(o.scene, g)); return r && r.vb ? r : null; };
  const put = (g, ux, uy, kk) => { const src = obstSrc(o.scene, g); const vb = Art.rec(src).vb; ctx.save(); ctx.translate((vb[0] - ux) * kk, (vb[1] - uy) * kk); const ok = artPart(src, vb[0], vb[1], vb[2], vb[3], kk); ctx.restore(); return ok; };
  const ow = Math.max(1.4, 1.5 / ((cam && cam.s) || 1)) * (o.fam === 'grind' && GRIND[o.kind] && GRIND[o.kind].ow || 1); // the outline: ~1.5 screen px
  // ([M3b] the balcony's x 1.8: its orange top rail and light tile slab stood against Barcelona's warm houses with a hair-thin
  // edge; audit.js measured its phone edge at 23-24 delta E, under the 25 for delivered art, in every run once the frames repeated)
  let dark = false; // (true while the outline's darkened copies are drawn)
  const outlined = (fn) => { if (ctx.filter !== undefined && !SKIP.has('rim')) { ctx.save(); ctx.filter = 'brightness(0.2) saturate(1.4)'; dark = true; for (const [dx, dy] of [[ow, 0], [-ow, 0], [0, -ow], [0, ow]]) { ctx.save(); ctx.translate(dx, dy); fn(); ctx.restore(); } dark = false; ctx.restore(); ctx.filter = 'none'; } fn(); };
  const count = () => { if (!hide) Art.stats.obstArt = (Art.stats.obstArt || 0) + 1; return true; };
  if (o.fam === 'grind') { // [M2-A] the delivered section, repeated end to end, moved down so that its grind line stands GRIND.top over the snow, each section sheared to the snow between its ends; drawn before the terrain (drawWorld), so the snow covers what is below
    const G = GRIND[o.kind]; if (!rec(A.g)) return false; const src = obstSrc(o.scene, A.g); const ky = G.ky || 1;
    dzShadow(o.x0, o.x1, w.ry(o.x), 1); if (hide) return true;
    const part = () => { if (G.crop) { ctx.save(); ctx.translate((G.crop[0] - G.u0) * k, (G.crop[1] - G.vLine) * k); artPart(src, G.crop[0], G.crop[1], G.crop[2], G.crop[3], k); ctx.restore(); } else put(A.g, G.u0, G.vLine, k); };
    const body = () => { for (let i = 0; i < o.n; i++) { ctx.save(); ctx.translate(o.x0 + i * G.sec, o.g[i] - G.top); ctx.transform(1, (o.g[i + 1] - o.g[i]) / G.sec, 0, ky, 0, 0); // the origin: the section's uphill end of the line = the art point (u0, vLine)
      part(); if (G.mirror && i === 0) { ctx.save(); ctx.translate(G.sec, 0); ctx.scale(-1, 1); ctx.beginPath(); ctx.rect((G.mirror - G.u0) * k, -400, (G.u1 - G.mirror) * k + 12, 1400); ctx.clip(); part(); ctx.restore(); } // the art's own support again at the uphill end
      ctx.restore(); } };
    outlined(body);
    dzRim(o.x0 - 1, o.g[0] - G.top, o.g[0] + 4); // the bright rim on the face the rider comes to
    return count();
  }
  if (o.fam === 'over') {
    if (!rec(A.g)) return false; drawOver(o, P, t, w, 'art'); if (hide) return true;
    const gy0 = w.ry(o.x0); const sl = (w.ry(o.x1) - gy0) / Math.max(1, o.x1 - o.x0); const u0 = A.gap ? A.gap[0] : A.rope[0];
    if (o.rope) { ctx.strokeStyle = dzBody(P, [30, 30, 44], 0.6); ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); for (let xx = o.x0; xx <= o.x1 + 0.1; xx += 12) { const y = o.under(Math.min(xx, o.x1)) - 2; if (xx === o.x0) ctx.moveTo(xx, y); else ctx.lineTo(xx, y); } ctx.stroke(); } // the rope reads as a thick line
    const lvl = !!(A.level && o.level); ctx.save(); ctx.translate(o.x0, gy0); if (!lvl) ctx.transform(1, sl, 0, 1, 0, 0);
    const span = A.gap ? (A.gap[1] - A.gap[0]) * k : 0; const rb = rec(A.g); const vb = rb.vb; const src = obstSrc(o.scene, A.g);
    // a piece the art cuts off straight at its top (y = 0: icicles from the roof, a trunk, a house wall) goes on upwards: its
    // top slice repeated; a level piece's supports reach down to the snow below them: their bottom slice repeated
    const slice = (v0, h, dy, n) => { const st = h - 4;
      // (round 26, found with the sign tests) the outline's darkened copies of the continuation: ONE stretched slice each (the
      // silhouette of a straight continuation is the same). They were n filtered draws per copy = 280 a frame for the icicles
      // and the low branch: over a second per frame without a graphics card, in every version since round 22
      if (dark) { ctx.save(); ctx.translate((vb[0] - u0) * k, (v0 - 600) * k + (dy < 0 ? -n * st * k : st * k)); ctx.scale(1, (n * st + h - st) / h); artPart(src, vb[0], v0, vb[2], h, k); ctx.restore(); return; }
      for (let i = 1; i <= n; i++) { ctx.save(); ctx.translate((vb[0] - u0) * k, (v0 - 600) * k + dy * i * st * k); artPart(src, vb[0], v0, vb[2], h, k); ctx.restore(); } }; // (the slices overlap: no seams)
    const drop = lvl ? Math.max(0, w.ry(o.x0 + (vb[0] + vb[2] - u0) * k) - gy0) : 0; // how far the snow falls away under the far end
    // (round 23) a support that must reach lower snow is one taller column: the art above its shaft row as drawn, the part
    // below (the base) moved down to the snow, the shaft row (A.shaft, a uniform stretch of it) repeated in between
    const shaftV = A.shaft || 520; const cut = (v0) => (v0 - 600) * k;
    const stretched = () => { ctx.save(); ctx.beginPath(); ctx.rect(-4000, -4000, 9000, 4000 + cut(shaftV)); ctx.clip(); put(A.g, u0, 600, k); ctx.restore();
      ctx.save(); ctx.translate(0, drop); ctx.beginPath(); ctx.rect(-4000, cut(shaftV + 12), 9000, 4000); ctx.clip(); put(A.g, u0, 600, k); ctx.restore();
      const n = Math.ceil(drop / (8 * k)) + 1; for (let i = 0; i < n; i++) { ctx.save(); ctx.translate((vb[0] - u0) * k, cut(shaftV) + i * 8 * k); ctx.beginPath(); ctx.rect(-4000, 0, 9000, Math.min(12 * k, drop - i * 8 * k + 12 * k)); ctx.clip(); artPart(src, vb[0], shaftV, vb[2], 12, k); ctx.restore(); } };
    const one = () => { if (vb[1] < 4 && !A.house) slice(vb[1] + 2, 20, -1, 70); if (drop > 1) stretched(); else put(A.g, u0, 600, k); };
    const body = () => { one(); if (A.mirror) { ctx.save(); ctx.translate(span, 0); ctx.scale(-1, 1); ctx.beginPath(); ctx.rect(span, -900, 1200, 900 + drop + 40); ctx.clip(); put(A.g, u0, 600, k); ctx.restore(); } };
    outlined(body);
    if (!o.rope) dzStripes(0, -OVER_H - 1.5, o.x1 - o.x0, 3);
    ctx.restore(); return count();
  }
  if (o.fam === 'roll') {
    const rb = rec(A.g); if (!rb) return false; drawRoll(o, P, t, w, 'art');
    const x = o.x; const gy = w.ry(x); const r = o.r; const cy = gy - r + 2; const vb = rb.vb; const kb = 2 * r / Math.max(1, vb[2]);
    dzShadow(x - r * 0.9, x + r * 0.9, gy, 0.9); // the contact shadow belongs to the snow (drawn with the surroundings)
    if (hide) return true;
    const wob = 0; // (round 26: no wobble before it goes; it is rolling whenever it is seen)
    ctx.save(); ctx.translate(x + wob, cy); ctx.rotate(o.rot || 0); put(A.g, vb[0] + vb[2] / 2, vb[1] + vb[3] / 2, kb); ctx.restore();
    // a non-rotating shade (lit from above, darker below) and a dark ring, then the bright rim on the rider's side and the warm line
    const sh = ctx.createLinearGradient(0, cy - r, 0, cy + r); sh.addColorStop(0, 'rgba(20,14,40,0)'); sh.addColorStop(0.45, 'rgba(20,14,40,0.18)'); sh.addColorStop(1, 'rgba(20,14,40,0.62)');
    ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(x + wob, cy, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = dzBody(P, [30, 26, 46], 0.6); ctx.lineWidth = Math.max(4, 2.8 * ow); ctx.beginPath(); ctx.arc(x + wob, cy, r - 1, 0, TAU); ctx.stroke(); ctx.strokeStyle = DZ.warnA; ctx.lineWidth = Math.max(1.2, (o.kind === 'lavabomb' ? 2.2 : 1.1) / ((cam && cam.s) || 1)); ctx.beginPath(); ctx.arc(x + wob, cy, r + 0.5 + ctx.lineWidth / 2, 0, TAU); ctx.stroke(); // (round 23: a thin warm ring, ~1 screen px wider than the dark one; the dark ring carries the contrast) // a warm warning ring outside the dark one: it reads on snow and on a dark backdrop alike
    ctx.strokeStyle = DZ.rim; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x + wob, cy, r - 3, Math.PI * 0.62, Math.PI * 1.38); ctx.stroke(); 
    return count();
  }
  // timed (the fountain jet, the lava spurt): a base and a column that grows on the beat
  // ((round 26) the gate's post-and-leaf path went with the gate; this branch was cut with it by mistake in the first freeze and is back)
  if (!A.col) return false;
  const x = o.x; const gy = w.ry(x); const ph = hz2Phase(o);
  const rb = rec(A.base); const rc = rec(A.col); if (!rb || !rc) return false; drawTimed(o, P, t, w, 'art'); dzShadow(x - 40, x + 40, gy, 1); if (hide) return true;
  if (!o.hhChecked) { o.hhChecked = true; o.hh = Math.min(o.hh, (600 - rc.vb[1]) / 2); }
  ctx.save(); ctx.translate(x, gy); outlined(() => put(A.base, rb.vb[0] + rb.vb[2] / 2, 600, k)); dzStripes(-rb.vb[2] * k / 2, -1.5, rb.vb[2] * k, 3); dzRim(-rb.vb[2] * k / 2, -(600 - rb.vb[1]) * k, 0); ctx.restore();
  const on = ph.on ? Math.min(1, ph.f * 6) * (ph.f > 0.85 ? (1 - ph.f) / 0.15 : 1) : ph.tell ? 0.08 * ph.f : 0;
  if (on > 0.01) { ctx.save(); ctx.translate(x, gy); ctx.scale(1, on); outlined(() => put(A.col, rc.vb[0] + rc.vb[2] / 2, 600, k)); ctx.restore(); }
  return count();
}
function drawOver(o, P, t, w, back) { // back: the surroundings only; 'art': the surroundings the delivered art does not bring itself
  const art = back === 'art'; const x = o.x; const gy = w.ry(x); const u = gy - OVER_H; const L = o.x0; const Rr = o.x1; const snow = rgbStr(P.snowTop); const th = o.th || 26; const sd = o.seed || 0.5;
  const gL = w.ry(L); const gR = w.ry(Rr);
  dzShadow(L, Rr, gy, 1);
  switch (o.look) {
    // (round 26, M2-A) the rope (lift rope, mooring line), girder and balcony looks are gone from here: those four kinds are grind pieces (drawGrind, drawHz2Art)
    case 'stalactite': { // a lower piece of the cave roof over the track, a thick ice column hanging from it
      const top = art ? gy - 306 : Math.min(gy - 470, u - 210); const roof = dzBack(P, [40, 50, 80]); ctx.fillStyle = roof; ctx.beginPath(); ctx.moveTo(L - 120, top - 120); ctx.lineTo(Rr + 120, top - 120); ctx.lineTo(Rr + 90, top - 20); ctx.lineTo(Rr + 30, top + 10); ctx.lineTo(L - 30, top + 10); ctx.lineTo(L - 100, top - 30); ctx.closePath(); ctx.fill();
      if (back) break;
      const ice = dzBody(P, [80, 140, 190], 0.32); ctx.fillStyle = ice; ctx.beginPath(); ctx.moveTo(x - 34, top); ctx.lineTo(x + 34, top); ctx.lineTo(Rr + 2, u - th); ctx.lineTo(L - 2, u - th + 4); ctx.closePath(); ctx.fill();
      ctx.beginPath(); for (let k = 0; k < 6; k++) { const xx = L + 6 + k * (Rr - L - 12) / 5; const d = 8 + hash(sd * 9 + k) * 10; ctx.moveTo(xx - 7, u - th); ctx.lineTo(xx, u - th + 14 + (k % 2 ? 0 : d)); ctx.lineTo(xx + 7, u - th); } ctx.fill(); ctx.fillRect(L, u - th - 2, Rr - L, th - 6);
      ctx.fillStyle = rgbStr(mixRgb(P.accent, P.snowHi, 0.5), 0.8); ctx.fillRect(x - 12, top, 4, u - top - 34); dzRim(L - 2, u - th - 2, top + 10); dzStripes(L, u - th - 8, Rr - L, 6); break; }
    case 'icelintel': { // an arch of old sea ice on two feet, the lintel over the track, icicles under it
      if (art) break; // the art: its own pillar, mirrored at the left end
      const ice2 = dzBack(P, [120, 140, 180]); ctx.fillStyle = ice2; ctx.beginPath(); ctx.moveTo(L - 46, gL + 12); ctx.lineTo(L - 34, u - th); ctx.lineTo(L, u - th); ctx.lineTo(L - 4, gL + 12); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(Rr + 4, gR + 12); ctx.lineTo(Rr, u - th); ctx.lineTo(Rr + 36, u - th); ctx.lineTo(Rr + 48, gR + 12); ctx.closePath(); ctx.fill();
      if (back) break;
      ctx.fillStyle = dzBody(P, [70, 90, 140], 0.36); ctx.beginPath(); ctx.moveTo(L - 40, u); ctx.lineTo(Rr + 40, u); ctx.lineTo(Rr + 46, u - th); ctx.quadraticCurveTo(x, u - th - 22, L - 46, u - th); ctx.closePath(); ctx.fill();
      ctx.fillStyle = snow; ctx.beginPath(); ctx.moveTo(L - 48, u - th - 2); ctx.quadraticCurveTo(x, u - th - 26, Rr + 48, u - th - 2); ctx.lineTo(Rr + 48, u - th + 3); ctx.quadraticCurveTo(x, u - th - 20, L - 48, u - th + 3); ctx.closePath(); ctx.fill();
      dzStripes(L, u - 7, Rr - L, 7); ctx.fillStyle = dzBody(P, [70, 90, 140], 0.36); for (let k = 0; k < 5; k++) { const xx = L + 14 + k * (Rr - L - 28) / 4; ctx.beginPath(); ctx.moveTo(xx - 5, u); ctx.lineTo(xx, u + 10 + (k % 2) * 4); ctx.lineTo(xx + 5, u); ctx.fill(); } dzRim(L - 40, u - th, u); break; }
    case 'branch': { // a real birch in the tree line: trunk, crown of bare branches, its long low limb over the track
      const bark = rgbStr(mixRgb([226, 222, 212], P.mid, 0.25)); const dkb = dzBody(P, [56, 50, 48], 0.4); ctx.fillStyle = dzBack(P, [200, 196, 186]); ctx.fillRect(Rr + 60, gR - 420, 18, 432); ctx.fillRect(Rr + 120, gR - 380, 14, 392);
      // its trunk and crown are the scene (drawn with the surroundings; delivered art brings its own tree); the low limb is the danger
      if (!(o.art && obstOn(o.scene))) { ctx.fillStyle = bark; ctx.fillRect(Rr - 16, gR - 460, 28, 472); ctx.fillStyle = dkb; for (let y = gR - 30; y > gR - 440; y -= 34) ctx.fillRect(Rr - 14, y, 12, 3);
      ctx.strokeStyle = dzBack(P, [80, 70, 66]); ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); for (let k = 0; k < 7; k++) { const y0 = gR - 300 - k * 22; const dir = k % 2 ? 1 : -1; ctx.moveTo(Rr - 2, y0); ctx.lineTo(Rr - 2 + dir * (60 + hash(sd * 3 + k) * 50), y0 - 50 - hash(sd + k) * 40); } ctx.stroke(); }
      if (back) break;
      ctx.strokeStyle = dkb; ctx.lineWidth = th + 2; ctx.beginPath(); ctx.moveTo(Rr - 4, u - th / 2 - 34); ctx.quadraticCurveTo(x, u - th / 2 + 2, L, u - th / 2 - 4); ctx.stroke();
      ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x - 20, u - 12); ctx.lineTo(x - 40, u - 44); ctx.moveTo(L + 40, u - 14); ctx.lineTo(L + 24, u - 40); ctx.stroke();
      dzStripes(L + 6, u - 6, Math.min(70, Rr - L - 20), 5); ctx.fillStyle = DZ.rim; ctx.beginPath(); ctx.arc(L + 1, u - th / 2 - 4, th / 2 + 1, Math.PI * 0.55, Math.PI * 1.45); ctx.fill(); ctx.fillStyle = dkb; ctx.beginPath(); ctx.arc(L + 3, u - th / 2 - 4, th / 2, 0, TAU); ctx.fill();
      ctx.fillStyle = snow; ctx.fillRect(L, u - th - 10, Rr - L - 10, 4); break; }
    case 'pergola': { // a run of pergola columns: one each side of the track and more beyond, the beam over all of them
      if (art) break; // the art: its own column, mirrored at the left end
      const col = dzBack(P, [210, 200, 190]); const run0 = L - 140; const run1 = Rr + 140; ctx.fillStyle = col; for (const cx of [run0, L - 12, Rr + 12, run1]) { const g = w.ry(cx); ctx.fillRect(cx - 10, u - th, 20, g - u + th + 12); ctx.fillRect(cx - 14, u - th - 2, 28, 6); }
      ctx.fillStyle = dzBack(P, [96, 70, 52]); ctx.fillRect(run0 - 16, u - th - 6, L - run0 + 10, th - 4); ctx.fillRect(Rr + 6, u - th - 6, run1 - Rr + 10, th - 4); ctx.fillStyle = dzBack(P, [240, 240, 244]); ctx.fillRect(run0 - 16, u - th - 10, L - run0 + 10, 4); ctx.fillRect(Rr + 6, u - th - 10, run1 - Rr + 26, 4);
      if (back) break;
      ctx.fillStyle = dzBody(P, [84, 50, 34], 0.58); ctx.fillRect(L - 6, u - th, Rr - L + 12, th); for (let xx = L - 4; xx < Rr; xx += 34) ctx.fillRect(xx, u - th - 12, 10, 12);
      ctx.fillStyle = rgbStr(mixRgb([70, 110, 70], P.dark, 0.35)); for (let xx = L + 10; xx < Rr; xx += 26) { ctx.beginPath(); ctx.ellipse(xx, u - th + 4, 9, 6, 0, 0, TAU); ctx.fill(); }
      dzStripes(L - 6, u - 7, Rr - L + 12, 7); dzRim(L - 6, u - th, u); ctx.fillStyle = snow; ctx.fillRect(L - 6, u - th - 4, Rr - L + 12, 3); break; }
    case 'overhang': { // a red rock wall on the right, its cap rock growing out over the track
      if (art) break; // the art: its own rock stem
      const rockB = dzBack(P, [170, 90, 70]); ctx.fillStyle = rockB; ctx.beginPath(); ctx.moveTo(Rr - 30, gR + 12); ctx.lineTo(Rr - 20, u - th - 40); ctx.lineTo(Rr + 20, u - th - 220); ctx.lineTo(Rr + 200, u - th - 240); ctx.lineTo(Rr + 220, w.ry(Rr + 220) + 12); ctx.closePath(); ctx.fill();
      if (back) break;
      ctx.fillStyle = dzBody(P, [150, 70, 56], 0.4); ctx.beginPath(); ctx.moveTo(L, u); ctx.lineTo(Rr - 10, u + 2); ctx.lineTo(Rr + 10, u - th - 30); ctx.lineTo(Rr - 30, u - th - 20); ctx.lineTo(L + 16, u - th); ctx.closePath(); ctx.fill();
      ctx.fillStyle = rgbStr(P.dark, 0.35); ctx.fillRect(L + 4, u - 12, Rr - L - 14, 4); dzStripes(L + 2, u - 7, Rr - L - 14, 7); dzRim(L, u - th + 2, u); ctx.fillStyle = snow; ctx.fillRect(L + 14, u - th - 4, Rr - L - 20, 5); break; }
  }
}
// (round 26: the source uphill of a rolling thing (a cornice, a log stack, a barrel rack, a scree chute, a lava vent) is no
// longer drawn: the thing is rolling down the open slope whenever it is in view)
function drawRoll(o, P, t, w, back) {
  const x = o.x; const gy = w.ry(x); const cy = gy - o.r + 2; const r = o.r; const wob = 0;
  if (o.rel) { ctx.fillStyle = rgbStr(P.dark, 0.22); for (let xx = Math.max(o.x0, x - 520); xx < x - r; xx += 14) { const g = w.ry(xx); ctx.fillRect(xx, g - 1, 9, 3); } } // its track on the snow (the last stretch of it)
  dzShadow(x - r * 0.9, x + r * 0.9, gy, 0.9); // the contact shadow belongs to the snow
  if (back) return;
  ctx.save(); ctx.translate(x + wob, cy); ctx.rotate(o.rot || 0);
  switch (o.look) {
    case 'snowball': ctx.fillStyle = dzBody(P, [140, 150, 186], 0.48); ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.fillStyle = dzBody(P, [150, 160, 186], 0.3); ctx.beginPath(); ctx.arc(6, 8, r * 0.6, 0, Math.PI); ctx.fill(); ctx.strokeStyle = dzBody(P, [120, 130, 160], 0.3); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0.4, 2.2); ctx.stroke(); break;
    case 'iceball': ctx.fillStyle = dzBody(P, [90, 150, 200], 0.3); ctx.beginPath(); for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.fillStyle = rgbStr(P.accent, 0.45); ctx.beginPath(); ctx.moveTo(-r * 0.4, -r * 0.3); ctx.lineTo(r * 0.2, -r * 0.6); ctx.lineTo(r * 0.1, 0); ctx.fill(); break;
    case 'barrel': ctx.fillStyle = dzBody(P, [150, 98, 62], 0.3); ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.strokeStyle = dzBody(P, [30, 30, 40], 0.5); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, r - 3, 0, TAU); ctx.stroke(); ctx.lineWidth = 2; ctx.beginPath(); for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI; ctx.moveTo(Math.cos(a) * (r - 4), Math.sin(a) * (r - 4)); ctx.lineTo(-Math.cos(a) * (r - 4), -Math.sin(a) * (r - 4)); } ctx.stroke(); break;
    case 'log': ctx.fillStyle = dzBody(P, [170, 130, 92], 0.28); ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.strokeStyle = dzBody(P, [100, 70, 50], 0.4); ctx.lineWidth = 2; for (const k of [0.75, 0.5, 0.25]) { ctx.beginPath(); ctx.arc(0, 0, r * k, 0, TAU); ctx.stroke(); } ctx.strokeStyle = rgbStr([226, 222, 212]); ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, r - 2, 0, TAU); ctx.stroke(); break;
    case 'boulder': ctx.fillStyle = dzBody(P, [170, 90, 66], 0.38); ctx.beginPath(); for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.fillStyle = rgbStr(P.dark, 0.3); ctx.beginPath(); ctx.arc(r * 0.2, r * 0.2, r * 0.55, 0, Math.PI); ctx.fill(); break;
    case 'lavabomb': ctx.fillStyle = dzBody(P, [50, 30, 36], 0.5); ctx.beginPath(); for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.strokeStyle = rgbStr([255, 140, 40], 0.75 + 0.2 * Math.sin(t * 9)); ctx.lineWidth = 3; ctx.beginPath(); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + 0.3; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85); } ctx.stroke(); break;
  }
  ctx.restore();
  // the rim on the side the rider comes from, a warm warning line round the rest
  ctx.strokeStyle = DZ.rim; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x + wob, cy, r - 1, Math.PI * 0.62, Math.PI * 1.38); ctx.stroke();
  ctx.strokeStyle = DZ.warnA; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x + wob, cy, r + 1, Math.PI * 1.45, Math.PI * 2.55); ctx.stroke();
  if (o.rel && o.vb > 40 && o.look !== 'lavabomb') { ctx.fillStyle = rgbStr(P.snowHi, 0.6); for (let k = 0; k < 3; k++) { const f = ((t * 4 + k / 3) % 1); ctx.beginPath(); ctx.arc(x - r - f * 40, gy - 4 - f * 16, 4 + f * 4, 0, TAU); ctx.fill(); } } // spray behind it
}
function drawTimed(o, P, t, w, back) {
  const x = o.x; const gy = w.ry(x); const ph = hz2Phase(o); const h = o.hh;
  switch (o.look) {
    case 'jet': { // a real fountain: a wide stone basin with a statue on its pedestal behind; the jet shoots up on a beat
      if (back === 'art') break; // (round 22) the delivered art stands alone: no code statue, walls or fissures beside it
      ctx.fillStyle = dzBack(P, [200, 190, 190]); ctx.fillRect(x + 40, gy - 150, 24, 160); ctx.beginPath(); ctx.arc(x + 52, gy - 162, 14, 0, TAU); ctx.fill(); ctx.fillRect(x + 34, gy - 150, 36, 8);
      if (back) break;
      dzShadow(x - 80, x + 80, gy, 1.2); ctx.fillStyle = dzBody(P, [170, 160, 170], 0.36); ctx.beginPath(); ctx.moveTo(x - 80, gy + 8); ctx.lineTo(x - 74, gy - 18); ctx.lineTo(x + 74, gy - 18); ctx.lineTo(x + 80, gy + 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = rgbStr(mixRgb([150, 200, 220], P.snowHi, 0.3)); ctx.fillRect(x - 66, gy - 21, 132, 4); dzStripes(x - 74, gy - 10, 148, 6); dzRim(x - 80, gy - 18, gy + 8);
      if (ph.on) { const k = Math.min(1, ph.f * 6) * (ph.f > 0.85 ? (1 - ph.f) / 0.15 : 1); ctx.fillStyle = rgbStr(mixRgb([140, 200, 236], P.snowHi, 0.2), 0.92); ctx.beginPath(); ctx.moveTo(x - 10, gy - 18); ctx.lineTo(x - 16, gy - h * k); ctx.quadraticCurveTo(x, gy - h * k - 22, x + 16, gy - h * k); ctx.lineTo(x + 10, gy - 18); ctx.closePath(); ctx.fill(); ctx.fillStyle = DZ.rim; ctx.fillRect(x - 15, gy - h * k, 2.5, h * k - 18); ctx.fillStyle = rgbStr(P.snowHi, 0.8); for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(x + (i - 2) * 10, gy - h * k - 6 + Math.abs(i - 2) * 6, 5, 0, TAU); ctx.fill(); } }
      else if (ph.tell) { ctx.fillStyle = rgbStr(P.snowHi, 0.9); for (let i = 0; i < 4; i++) { const f = ((t * 4 + i / 4) % 1); ctx.beginPath(); ctx.arc(x + (i - 1.5) * 9, gy - 20 - f * (10 + 30 * ph.f), 3 + 2 * ph.f, 0, TAU); ctx.fill(); } }
      break; }
    case 'spurt': { // a fissure field: smaller glowing cracks around, the big one in the middle spurts lava on a beat
      if (back === 'art') break; // (round 22) the delivered art stands alone: no code statue, walls or fissures beside it
      for (const [dx, sz] of [[-120, 0.5], [-64, 0.4], [70, 0.45], [130, 0.6]]) { const g2 = w.ry(x + dx); ctx.fillStyle = dzBack(P, [40, 26, 30]); ctx.fillRect(x + dx - 22 * sz, g2 - 2, 44 * sz, 8); ctx.fillStyle = rgbStr([255, 120, 40], 0.45); ctx.fillRect(x + dx - 16 * sz, g2, 32 * sz, 2); }
      if (back) break;
      dzShadow(x - 36, x + 36, gy, 0.8); ctx.fillStyle = dzBody(P, [40, 20, 24], 0.5); ctx.beginPath(); ctx.moveTo(x - 36, gy + 4); ctx.lineTo(x - 10, gy - 8); ctx.lineTo(x + 6, gy - 2); ctx.lineTo(x + 36, gy - 7); ctx.lineTo(x + 36, gy + 8); ctx.lineTo(x - 36, gy + 8); ctx.closePath(); ctx.fill(); dzRim(x - 36, gy - 4, gy + 6); dzStripes(x - 36, gy + 4, 72, 4);
      const glow = ph.on ? 1 : ph.tell ? 0.3 + 0.7 * ph.f : 0.2; ctx.strokeStyle = rgbStr([255, 120, 40], glow); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 26, gy - 1); ctx.lineTo(x - 8, gy - 5); ctx.lineTo(x + 8, gy); ctx.lineTo(x + 26, gy - 4); ctx.stroke();
      if (ph.on) { const k = Math.min(1, ph.f * 6) * (ph.f > 0.85 ? (1 - ph.f) / 0.15 : 1); ctx.fillStyle = 'rgba(255,124,32,0.95)'; ctx.beginPath(); ctx.moveTo(x - 9, gy - 2); ctx.lineTo(x - 14, gy - h * k); ctx.quadraticCurveTo(x, gy - h * k - 22, x + 14, gy - h * k); ctx.lineTo(x + 9, gy - 2); ctx.closePath(); ctx.fill(); ctx.fillStyle = 'rgba(255,220,120,0.95)'; ctx.fillRect(x - 3, gy - h * k * 0.9, 6, h * k * 0.85); ctx.fillStyle = DZ.rim; ctx.fillRect(x - 13, gy - h * k, 2.5, h * k); }
      else if (ph.tell) { ctx.fillStyle = 'rgba(255,150,60,0.85)'; for (let i = 0; i < 3; i++) { const f = ((t * 5 + i / 3) % 1); ctx.beginPath(); ctx.arc(x + (i - 1) * 8, gy - 6 - f * 24 * ph.f, 3, 0, TAU); ctx.fill(); } }
      break; }
  }
}
