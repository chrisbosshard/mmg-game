/* ======================================================================
 * Round 19: run-ending hazards of new families, introduced over a run.
 *   over   something low overhead (a girder, a branch, a rope, an icicle): riding under it is safe, a jump under it ends
 *          the run; the answer is not to jump (or to jump well before or after it).
 *   roll   something that rolls down the slope ahead (a snowball, a log, a barrel, a boulder, a lava bomb): it sits on its
 *          pile, wobbles for 0.8 s, then rolls at ~40 % of the rider's speed; jump it like an obstacle (its motion only
 *          makes the window longer).
 *   timed  something that is dangerous on a rhythm (a fountain jet, a swinging gate, a lava spurt): 0.8 s of tell (bubbling,
 *          creaking, glowing) before each active phase; a plain jump always clears it, riding over it is safe while it rests.
 * Each scene has two kinds from two families. Nothing in the first minute (3000 m); then the families unlock one at a time by
 * distance (overhead, rolling, timed), the first two meetings of a kind come alone on a calm stretch in its easiest form,
 * with a one-line hint the first time; their share keeps rising, pairs come from ~2:20 (a ground hazard then an overhead one,
 * an overhead one then a timed one) and everything is in play by ~3 minutes (full difficulty).
 * world.haz2 holds them; each also registers a hazard (world.hz) for the fairness monitor, the bots and the landing scan.
 * ==================================================================== */
const HZ2 = {
  girder: { fam: 'over', name: 'low girder', hint: 'Low girder: stay down, don’t jump.', shield: 'deflect', bw: 150, th: 26, look: 'girder' },
  liftrope: { fam: 'over', name: 'lift rope', hint: 'Lift rope: stay down, don’t jump.', shield: 'deflect', len: 360, look: 'rope' },
  stalactite: { fam: 'over', name: 'icicles', hint: 'Icicles overhead: stay down, don’t jump.', shield: 'shatter', bw: 90, th: 30, look: 'stalactite' },
  mooringline: { fam: 'over', name: 'mooring line', hint: 'Mooring line: stay down, don’t jump.', shield: 'deflect', len: 380, look: 'rope' },
  icelintel: { fam: 'over', name: 'ice arch', hint: 'Low ice arch: stay down, don’t jump.', shield: 'shatter', bw: 140, th: 34, look: 'icelintel' },
  lowbranch: { fam: 'over', name: 'low branch', hint: 'Low branch: stay down, don’t jump.', shield: 'shatter', bw: 190, th: 20, look: 'branch' },
  pergola: { fam: 'over', name: 'pergola beam', hint: 'Pergola: stay down, don’t jump.', shield: 'shatter', bw: 170, th: 22, look: 'pergola' },
  overhang: { fam: 'over', name: 'rock overhang', hint: 'Rock overhang: stay down, don’t jump.', shield: 'shatter', bw: 160, th: 40, look: 'overhang' },
  balcony: { fam: 'over', name: 'balcony', hint: 'Low balcony: stay down, don’t jump.', shield: 'deflect', bw: 170, th: 30, look: 'balcony' },
  snowball: { fam: 'roll', name: 'snowball', hint: 'Snowball: it rolls down at you. Jump it.', shield: 'shatter', r: 34, look: 'snowball' },
  iceball: { fam: 'roll', name: 'ice ball', hint: 'Ice ball: it rolls down at you. Jump it.', shield: 'shatter', r: 33, look: 'iceball' },
  barrel: { fam: 'roll', name: 'barrel', hint: 'Barrel: it rolls down the quay. Jump it.', shield: 'shatter', r: 31, look: 'barrel' },
  rollinglog: { fam: 'roll', name: 'rolling log', hint: 'Rolling log: it comes down the slope. Jump it.', shield: 'shatter', r: 30, look: 'log' },
  boulderRoll: { fam: 'roll', name: 'rolling boulder', hint: 'Rolling boulder: it comes down the slope. Jump it.', shield: 'shatter', r: 36, look: 'boulder' },
  lavabomb: { fam: 'roll', name: 'lava bomb', hint: 'Lava bomb: it rolls down glowing. Jump it.', shield: 'shatter', r: 32, look: 'lavabomb' },
  jet: { fam: 'timed', name: 'fountain jet', hint: 'Fountain jet: it shoots up on a beat. Brake and wait for it to rest, or jump it.', shield: 'deflect', ww: 40, hh: 78, look: 'jet' },
  irongate: { fam: 'timed', name: 'iron gate', hint: 'Swinging gate: it closes on a beat. Brake and wait for it to open, or jump it.', shield: 'deflect', ww: 36, hh: 76, look: 'gate' },
  lavaspurt: { fam: 'timed', name: 'lava spurt', hint: 'Lava spurt: the crack glows, then spurts. Brake and wait for it to rest, or jump it.', shield: 'deflect', ww: 40, hh: 80, look: 'spurt' }
};
// (round 21) the obstacle artwork ordered per scene (art/obstacles-prompts.md): one file art/<scene>/obstacles.svg, viewBox
// 0 0 1672 600, 2 units per world px, y = 600 the snow line. Overhead pieces: a level underside at y = 400 (100 px over the
// snow) over the gap [g0, g1], the support on the right; ropes between two posts at [p0, p1], fixed at y = 290, lowest at
// y = 370; a rolling thing: an exactly circular ball group and a heap group; timed things: a base and an active column, or
// a gate post and a gate leaf. While a scene has the file (OBST_FILES, written by the build; debug.obstArt adds scenes for
// tests), its hazards take the art's dimensions and draw the art as their core; until a group has loaded, or without the
// file, the code drawing stands in.
const OBST_ART = {
  girder: { g: 'girder', gap: [100, 380], mirror: true, level: true, shaft: 520 }, liftrope: { g: 'lift-rope', rope: [80, 800] }, stalactite: { g: 'icicles', gap: [80, 300] }, mooringline: { g: 'mooring-line', rope: [80, 840] },
  icelintel: { g: 'ice-arch', gap: [100, 360], mirror: true }, lowbranch: { g: 'low-branch', gap: [100, 460] }, pergola: { g: 'pergola', gap: [100, 420], mirror: true, level: true, shaft: 500 }, overhang: { g: 'overhang', gap: [100, 400] }, balcony: { g: 'balcony', gap: [100, 420], level: true, shaft: 520, house: true },
  snowball: { g: 'snowball', heap: 'snow-heap', d: 136 }, iceball: { g: 'ice-ball', heap: 'ice-heap', d: 132 }, barrel: { g: 'barrel', heap: 'cradle', d: 124 }, rollinglog: { g: 'log', heap: 'log-pile', d: 120 }, boulderRoll: { g: 'boulder', heap: 'scree', d: 144 }, lavabomb: { g: 'lava-bomb', heap: 'rock-heap', d: 128 },
  jet: { base: 'basin', col: 'jet', top: 430, foot: 40 }, irongate: { post: 'gate-post', leaf: 'gate-leaf', leafW: 130, leafTop: 448 }, lavaspurt: { base: 'crack', col: 'spurt', top: 430, foot: 40 }
};
const obstOn = (scene) => !!scene && (OBST_FILES.includes(scene) || (Array.isArray(DBG.obstArt) && DBG.obstArt.includes(scene)));
const obstSrc = (scene, g) => 'art/' + scene + '/obstacles.svg#' + g;
function HZ2_SCENE_KINDS(sc) { return (HZ2_SCENE[sc] || []); }
// a kind's dimensions: the code's, or the art's where the scene has its file (spans and heights; balls are the same size)
function hz2Def(kind, scene) {
  const d = HZ2[kind]; const A = OBST_ART[kind]; if (!A || !obstOn(scene)) return d; const o = Object.assign({}, d, { art: true });
  if (A.gap) o.bw = (A.gap[1] - A.gap[0]) / 2; if (A.rope) { o.len = (A.rope[1] - A.rope[0]) / 2; o.ropeMid = (600 - 370) / 2; o.ropeEnd = (600 - 290) / 2; }
  if (A.d) o.r = A.d / 4; if (A.col) o.hh = (600 - A.top) / 2; if (A.leaf) { o.hh = (600 - A.leafTop) / 2; o.ww = Math.round(A.leafW / 2 * 0.62); }
  return o;
}
const HZ2_SCENE = { zurich: ['girder', 'snowball'], alps: ['liftrope', 'snowball'], caverns: ['stalactite', 'iceball'], oslo: ['mooringline', 'barrel'], tundra: ['icelintel', 'snowball'], birch: ['lowbranch', 'rollinglog'], vienna: ['pergola', 'jet'], gorge: ['overhang', 'boulderRoll'], barcelona: ['balcony', 'irongate'], volcanic: ['lavaspurt', 'lavabomb'] };
for (const sc of Object.keys(BIOME)) if (obstOn(sc)) for (const k of HZ2_SCENE_KINDS(sc)) { const A = OBST_ART[k]; for (const g of [A.g, A.heap, A.base, A.col, A.post, A.leaf]) if (g && BIOME[sc].props) BIOME[sc].props['obs:' + g] = obstSrc(sc, g); }
const HZ2_UNLOCK = { over: 3000, roll: 3900, timed: 4800 }; const HZ2_PAIRS = 6500; // metres (a newcomer reaches ~3 km at 1:00, a skilled rider at ~0:55; then ~1:15, ~1:35, ~2:10) (round 19: from 2100 so the first minute stays as it was)
const OVER_H = 100; // an overhead piece's underside stands this high over the snow (a riding rider's head is at ~62)
const ROLL = { k: 0.4, kEasy: 0.32, D: 1.25, tell: 0.8 }; const TIMED = { period: 2.4, on: 0.9, tell: 0.8 };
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
  const o = def.fam === 'over' ? this.hz2Over(c, kind, def, easy) : def.fam === 'roll' ? this.hz2Roll(c, kind, def, easy) : def.fam === 'cross' ? this.hz2GiantX(c, kind, def, easy) : def.fam === 'chase' ? this.hz2GiantC(c, kind, def, easy) : this.hz2Timed(c, kind, def, easy);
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
World.prototype.hz2Roll = function (c, kind, def, easy) {
  const k = easy ? ROLL.kEasy : ROLL.k + 0.12 * c.e; const D = c.vr * ROLL.D; /* (faster in the overdrive) */ const meetOff = k / (1 - k) * D; // released when the rider is D away; it meets him ~meetOff further on
  const x0 = this.forcedX(c, D + 200); this.runTo(x0 - D - 100, this.flatter(0.22)); this.runTo(x0 + meetOff + c.v * 0.9, this.flatter(0.24));
  const meet = x0 + meetOff; const o = { fam: 'roll', kind, x0, x: x0, meet, r: def.r, D, k, look: def.look, seed: c.rng(), easy, rel: false, smashed: false, scene: this.cur.id, art: !!def.art };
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
  const ks = (HZ2_SCENE[this.cur.id] || []).filter((k) => hz2Unlocked(k, this.last().x) && this.hz2Seen(k) >= 2); /* (giants never come in a pair) */ const over = ks.find((k) => HZ2[k].fam === 'over'); const other = ks.find((k) => HZ2[k].fam !== 'over');
  if (over && (!other || c.rng() < 0.5)) { const pk = PAIR_KIND[this.cur.id]; if (pk) this.pObstacles(c, pk, 1, 70, 76, 58, 70); else if (other) this.pHz2(c, other); this.pHz2(c, over); return true; }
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
// the rolling ones move: on its pile until the rider is D away (wobbling for the 0.8 s before), then down the slope at k x his speed
function hz2Step(r, w, dt) {
  for (let i = 0; i < w.haz2.length; i++) { const o = w.haz2[i]; if (o.giant) { giantStep(r, w, o, dt); continue; } if (o.fam !== 'roll' || o.smashed) continue;
    if (!o.rel && o.x0 - r.x < o.D) { o.rel = true; o.vb = Math.max(160, (r.att ? r.att.v : r.grounded ? r.s : r.vx) * o.k); }
    if (o.rel) { o.x += o.vb * dt * Math.cos(Math.atan(w.slope(o.x))); o.rot = (o.rot || 0) + o.vb * dt / o.r;
      // (round 19) once the rider is past it, or it has rolled well past where it was meant to meet him, it breaks up in the
      // snow: it never rolls on into a later stretch where nothing warns of it
      if (r.x - o.x > 120 || o.x > o.meet + 600) { o.smashed = true; o.gone = true; if (!demo) for (let j = 0; j < 10; j++) spawn(o.x, w.ry(o.x) - o.r, (Math.random() - 0.5) * 260, -Math.random() * 200, 0.6, 2 + Math.random() * 3, 'snow'); } } }
}
function hz2Hit(r, w, shield) {
  const hx = r.x + Math.sin(r.ang) * 58; const hy = r.y - Math.cos(r.ang) * 58; const bx = r.x + Math.sin(r.ang) * 26; const by = r.y - Math.cos(r.ang) * 26;
  for (let i = 0; i < w.haz2.length; i++) {
    const o = w.haz2[i]; if (o.smashed) continue; let hit = false;
    if (o.giant) { if (giantHitTest(r, w, o)) { crash(r, o.kind); return true; } continue; } // (round 22) a giant roller: the Shield does not stop it
    if (o.fam === 'over') { if (hx < o.x0 || hx > o.x1 || r.att) continue; const u = o.under(hx); hit = hy < u && hy > u - (o.rope ? 400 : o.th + 140); } // the head above the underside: through it
    else if (o.fam === 'roll') { if (Math.abs(o.x - r.x) > 120 || r.att) continue; const cy = w.ry(o.x) - o.r; const rr = o.r * 0.82; hit = Math.hypot(bx - o.x, by - cy) < rr + 10 || Math.hypot(r.x - o.x, r.y - 4 - cy) < rr + 2; }
    else { if (Math.abs(o.x - r.x) > 80 || r.att) continue; if (!hz2Phase(o).on) continue; const gy = w.ry(o.x); const top = gy - o.hh * PHYS.hitH; hit = [[bx, by], [r.x, r.y - 4]].some(([px, py]) => Math.abs(px - o.x) < o.ww * 0.5 * PHYS.hitW + 6 && py > top && py < gy + 6); }
    if (!hit) continue;
    if (shield) { hz2Shield(r, o); continue; }
    crash(r, o.kind); return true;
  }
  return false;
}
// the Shield: wood, ice, rock, snow and lava bombs shatter on its bubble; iron (girder, balcony, gate) and ropes push the
// bubble down and under them; a jet or a spurt splashes off it
function hz2Shield(r, o) {
  const how = HZ2[o.kind].shield; run.stats.effects.shield++; run.stats.smashes++; addChain(SCORE.smash, how === 'shatter' ? 'Smash' : 'Deflect');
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
  if (o.fam === 'over' && !o.giant && !HIDE.kind && wlDraw(o, (o.smashed ? 1 : 0) + (o.art ? 2 : 0), P, () => drawHz2Direct(o, P, t))) return;
  drawHz2Direct(o, P, t);
}
function drawHz2Direct(o, P, t) {
  if (o.gone) return; const w = world; ctx.save(); if (o.smashed) ctx.globalAlpha = 0.18;
  if (HIDE.kind === o.kind && o.giant) { if (o.fam === 'cross') drawGiantChute(o, P, w); ctx.restore(); return; }
  if (HIDE.kind === o.kind) { if (!drawHz2Art(o, P, t, w, true)) { if (o.fam === 'over') drawOver(o, P, t, w, true); else if (o.fam === 'roll') drawRoll(o, P, t, w, true); else drawTimed(o, P, t, w, true); } ctx.restore(); return; } // (the contrast check: the surroundings without the core)
  if (o.giant) { drawGiant(o, P, t, w); ctx.restore(); return; }
  if (!drawHz2Art(o, P, t, w)) switch (o.fam) { case 'over': drawOver(o, P, t, w); break; case 'roll': drawRoll(o, P, t, w); break; default: drawTimed(o, P, t, w); }
  ctx.restore();
}
// (round 21/22) the delivered art as the hazard's core: the scene's surroundings behind (code, only what the art does not
// already bring: no second set of posts, abutments, columns, walls or ball sources), the group sheared to the slope (balls
// rotating), then the shared danger language over it without covering the art: a dark outline round the art (it is
// re-drawn darkened, offset ~1.5 screen px each way, behind itself), a thin stripe band exactly along an overhead piece's
// underside, a dark under-stroke along a rope, a non-rotating shade and a dark ring on a ball. Bridge-like pieces (mirror)
// get the art's own support again at their left end, mirrored. False while a group has not loaded (the code drawing stands
// in). hide: the surroundings only (the contrast check). Measured bounds: a ball is scaled from its measured circle; a
// column's or gate's hitbox height shrinks to the art's if lower
function drawHz2Art(o, P, t, w, hide) {
  if (!o.art || !obstOn(o.scene)) return false; const A = OBST_ART[o.kind]; if (!A) return false; const k = 0.5;
  const rec = (g) => { const r = Art.rec(obstSrc(o.scene, g)); return r && r.vb ? r : null; };
  const put = (g, ux, uy, kk) => { const src = obstSrc(o.scene, g); const vb = Art.rec(src).vb; ctx.save(); ctx.translate((vb[0] - ux) * kk, (vb[1] - uy) * kk); const ok = artPart(src, vb[0], vb[1], vb[2], vb[3], kk); ctx.restore(); return ok; };
  const ow = Math.max(1.4, 1.5 / ((cam && cam.s) || 1)); // the outline: ~1.5 screen px
  const outlined = (fn) => { if (ctx.filter !== undefined && !SKIP.has('rim')) { ctx.save(); ctx.filter = 'brightness(0.2) saturate(1.4)'; for (const [dx, dy] of [[ow, 0], [-ow, 0], [0, -ow], [0, ow]]) { ctx.save(); ctx.translate(dx, dy); fn(); ctx.restore(); } ctx.restore(); ctx.filter = 'none'; } fn(); };
  const count = () => { if (!hide) Art.stats.obstArt = (Art.stats.obstArt || 0) + 1; return true; };
  if (o.fam === 'over') {
    if (!rec(A.g)) return false; drawOver(o, P, t, w, 'art'); if (hide) return true;
    const gy0 = w.ry(o.x0); const sl = (w.ry(o.x1) - gy0) / Math.max(1, o.x1 - o.x0); const u0 = A.gap ? A.gap[0] : A.rope[0];
    if (o.rope) { ctx.strokeStyle = dzBody(P, [30, 30, 44], 0.6); ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); for (let xx = o.x0; xx <= o.x1 + 0.1; xx += 12) { const y = o.under(Math.min(xx, o.x1)) - 2; if (xx === o.x0) ctx.moveTo(xx, y); else ctx.lineTo(xx, y); } ctx.stroke(); } // the rope reads as a thick line
    const lvl = !!(A.level && o.level); ctx.save(); ctx.translate(o.x0, gy0); if (!lvl) ctx.transform(1, sl, 0, 1, 0, 0);
    const span = A.gap ? (A.gap[1] - A.gap[0]) * k : 0; const rb = rec(A.g); const vb = rb.vb; const src = obstSrc(o.scene, A.g);
    // a piece the art cuts off straight at its top (y = 0: icicles from the roof, a trunk, a house wall) goes on upwards: its
    // top slice repeated; a level piece's supports reach down to the snow below them: their bottom slice repeated
    const slice = (v0, h, dy, n) => { const st = h - 4; for (let i = 1; i <= n; i++) { ctx.save(); ctx.translate((vb[0] - u0) * k, (v0 - 600) * k + dy * i * st * k); artPart(src, vb[0], v0, vb[2], h, k); ctx.restore(); } }; // (the slices overlap: no seams)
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
    if (rec(A.heap)) { const hx = o.x0 - 30; ctx.save(); ctx.translate(hx, w.ry(hx)); ctx.transform(1, (w.ry(hx + 40) - w.ry(hx - 40)) / 80, 0, 1, 0, 0); put(A.heap, 1450, 600, k); ctx.restore(); } // the heap stays where it was after the ball has gone
    const x = o.x; const gy = w.ry(x); const r = o.r; const cy = gy - r + 2; const vb = rb.vb; const kb = 2 * r / Math.max(1, vb[2]);
    dzShadow(x - r * 0.9, x + r * 0.9, gy, 0.9); // the contact shadow belongs to the snow (drawn with the surroundings)
    if (hide) return true;
    const pre = !o.rel && R && o.x0 - R.x < o.D + (R.s || 900) * ROLL.tell; const wob = pre ? Math.sin(t * 22) * 3 : 0;
    ctx.save(); ctx.translate(x + wob, cy); ctx.rotate(o.rot || 0); put(A.g, vb[0] + vb[2] / 2, vb[1] + vb[3] / 2, kb); ctx.restore();
    // a non-rotating shade (lit from above, darker below) and a dark ring, then the bright rim on the rider's side and the warm line
    const sh = ctx.createLinearGradient(0, cy - r, 0, cy + r); sh.addColorStop(0, 'rgba(20,14,40,0)'); sh.addColorStop(0.45, 'rgba(20,14,40,0.18)'); sh.addColorStop(1, 'rgba(20,14,40,0.62)');
    ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(x + wob, cy, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = dzBody(P, [30, 26, 46], 0.6); ctx.lineWidth = Math.max(4, 2.8 * ow); ctx.beginPath(); ctx.arc(x + wob, cy, r - 1, 0, TAU); ctx.stroke(); ctx.strokeStyle = DZ.warnA; ctx.lineWidth = Math.max(1.2, (o.kind === 'lavabomb' ? 2.2 : 1.1) / ((cam && cam.s) || 1)); ctx.beginPath(); ctx.arc(x + wob, cy, r + 0.5 + ctx.lineWidth / 2, 0, TAU); ctx.stroke(); // (round 23: a thin warm ring, ~1 screen px wider than the dark one; the dark ring carries the contrast) // a warm warning ring outside the dark one: it reads on snow and on a dark backdrop alike
    ctx.strokeStyle = DZ.rim; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x + wob, cy, r - 3, Math.PI * 0.62, Math.PI * 1.38); ctx.stroke(); 
    if (pre) { ctx.strokeStyle = DZ.warnA; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + r + 8, cy - 10); ctx.lineTo(x + r + 26, cy - 10); ctx.moveTo(x + r + 18, cy - 18); ctx.lineTo(x + r + 26, cy - 10); ctx.lineTo(x + r + 18, cy - 2); ctx.stroke(); }
    return count();
  }
  // timed: a base and a column that grows on the beat, or a gate post and a leaf that swings across
  const x = o.x; const gy = w.ry(x); const ph = hz2Phase(o);
  if (A.col) {
    const rb = rec(A.base); const rc = rec(A.col); if (!rb || !rc) return false; drawTimed(o, P, t, w, 'art'); dzShadow(x - 40, x + 40, gy, 1); if (hide) return true;
    if (!o.hhChecked) { o.hhChecked = true; o.hh = Math.min(o.hh, (600 - rc.vb[1]) / 2); }
    ctx.save(); ctx.translate(x, gy); outlined(() => put(A.base, rb.vb[0] + rb.vb[2] / 2, 600, k)); dzStripes(-rb.vb[2] * k / 2, -1.5, rb.vb[2] * k, 3); dzRim(-rb.vb[2] * k / 2, -(600 - rb.vb[1]) * k, 0); ctx.restore();
    const on = ph.on ? Math.min(1, ph.f * 6) * (ph.f > 0.85 ? (1 - ph.f) / 0.15 : 1) : ph.tell ? 0.08 * ph.f : 0;
    if (on > 0.01) { ctx.save(); ctx.translate(x, gy); ctx.scale(1, on); outlined(() => put(A.col, rc.vb[0] + rc.vb[2] / 2, 600, k)); ctx.restore(); }
    return count();
  }
  const rp = rec(A.post); const rl = rec(A.leaf); if (!rp || !rl) return false; drawTimed(o, P, t, w, 'art'); dzShadow(x - 50, x + 40, gy, 1); if (hide) return true;
  if (!o.hhChecked) { o.hhChecked = true; o.hh = Math.min(o.hh, (600 - rl.vb[1]) / 2); }
  ctx.save(); ctx.translate(x - 50, gy); outlined(() => put(A.post, rp.vb[0], 600, k)); dzRim(0, -(600 - rp.vb[1]) * k, 0); ctx.restore();
  const shut = ph.on ? 1 : ph.tell ? ph.f : 0; if (shut > 0.02) { ctx.save(); ctx.translate(x - 50 + rp.vb[2] * k, gy); ctx.scale(shut, 1); outlined(() => put(A.leaf, rl.vb[0], 600, k)); ctx.restore(); }
  return count();
}
function drawOver(o, P, t, w, back) { // back: the surroundings only; 'art': the surroundings the delivered art does not bring itself
  const art = back === 'art'; const x = o.x; const gy = w.ry(x); const u = gy - OVER_H; const L = o.x0; const Rr = o.x1; const snow = rgbStr(P.snowTop); const th = o.th || 26; const sd = o.seed || 0.5;
  const gL = w.ry(L); const gR = w.ry(Rr);
  dzShadow(L, Rr, gy, 1);
  switch (o.look) {
    case 'rope': {
      const moor = o.kind === 'mooringline'; const steel = dzBack(P, moor ? [104, 84, 66] : [70, 80, 96]);
      if (moor) { // a quay crane post on the left, a moored boat's mast on the right (its hull behind the quay edge); the art brings its own posts
        ctx.fillStyle = steel; if (!art) ctx.fillRect(L - 12, gL - 250, 18, 262); ctx.fillRect(L - 12, gL - 250, 120, 10); ctx.fillRect(L + 96, gL - 250, 4, 60); ctx.fillRect(L - 60, gL - 250, 50, 10); ctx.fillRect(L - 66, gL - 252, 14, 30);
        ctx.fillStyle = dzBack(P, [60, 70, 84]); ctx.beginPath(); ctx.moveTo(Rr - 40, gR + 14); ctx.lineTo(Rr + 150, gR + 14); ctx.lineTo(Rr + 170, gR - 22); ctx.lineTo(Rr - 56, gR - 22); ctx.closePath(); ctx.fill();
        ctx.fillStyle = steel; if (!art) { ctx.fillRect(Rr - 4, gR - 300, 8, 290); ctx.fillRect(Rr - 30, gR - 240, 60, 5); }
      } else { // two lattice lift pylons and the lift hut beside the right one
        if (!art) for (const px of [L, Rr]) { const g = w.ry(px); ctx.fillStyle = steel; ctx.beginPath(); ctx.moveTo(px - 14, g + 12); ctx.lineTo(px - 5, g - 190); ctx.lineTo(px + 5, g - 190); ctx.lineTo(px + 14, g + 12); ctx.closePath(); ctx.fill(); ctx.fillRect(px - 26, g - 196, 52, 8); ctx.fillStyle = snow; ctx.fillRect(px - 27, g - 200, 54, 4); }
        ctx.fillStyle = dzBack(P, [120, 80, 60]); ctx.fillRect(Rr + 34, gR - 70, 90, 80); ctx.fillStyle = dzBack(P, [80, 50, 44]); ctx.beginPath(); ctx.moveTo(Rr + 26, gR - 70); ctx.lineTo(Rr + 79, gR - 104); ctx.lineTo(Rr + 132, gR - 70); ctx.closePath(); ctx.fill(); ctx.fillStyle = snow; ctx.fillRect(Rr + 28, gR - 74, 102, 4); ctx.fillStyle = 'rgba(255,214,140,0.9)'; ctx.fillRect(Rr + 50, gR - 50, 18, 16);
      }
      if (back) break;
      // the danger posts in front: striped near their tops, rimmed on the left
      for (const px of [L, Rr]) { const g = w.ry(px); ctx.fillStyle = dzBody(P, moor ? [110, 84, 64] : [60, 66, 80]); ctx.fillRect(px - 7, g - 158, 14, 170); dzStripes(px - 7, g - 150, 14, 40); dzRim(px - 7, g - 158, g + 10); ctx.fillStyle = snow; ctx.fillRect(px - 9, g - 162, 18, 5); }
      // the rope: thick and dark, with warning flags along it
      ctx.strokeStyle = dzBody(P, [40, 40, 50], 0.6); ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); for (let xx = L; xx <= Rr; xx += 12) { const y = o.under(xx) - 3; if (xx === L) ctx.moveTo(xx, y); else ctx.lineTo(xx, y); } ctx.stroke();
      ctx.strokeStyle = DZ.rim; ctx.lineWidth = 1.5; ctx.beginPath(); for (let xx = L; xx <= Rr; xx += 12) { const y = o.under(xx) - 6.5; if (xx === L) ctx.moveTo(xx, y); else ctx.lineTo(xx, y); } ctx.stroke();
      for (let xx = L + 26, k = 0; xx < Rr - 16; xx += 30, k++) { const y = o.under(xx); ctx.fillStyle = moor ? ['#d8584a', '#f2d36b', '#5aa0b0'][k % 3] : (k % 2 ? DZ.warnA : DZ.warnB); ctx.beginPath(); ctx.moveTo(xx - 8, y - 1); ctx.lineTo(xx + 8, y - 1); ctx.lineTo(xx, y + 16); ctx.closePath(); ctx.fill(); }
      if (!moor) { ctx.fillStyle = dzBody(P, [200, 90, 60], 0.2); for (let xx = L + 70; xx < Rr - 50; xx += 110) { const y = o.under(xx); ctx.fillRect(xx - 2, y, 4, 20); ctx.fillRect(xx - 12, y + 18, 24, 4); } } // T-bar hangers
      break; }
    case 'girder': { // a little footbridge: stone abutments on both sides, a lattice girder over the track, a handrail
      if (art) break; // the art: its own column, mirrored at the left end
      const stone = dzBack(P, [150, 140, 150]); ctx.fillStyle = stone; ctx.beginPath(); ctx.moveTo(L - 70, gL + 12); ctx.lineTo(L - 70, u - th - 4); ctx.lineTo(L, u - th - 4); ctx.lineTo(L, gL + 12); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(Rr, gR + 12); ctx.lineTo(Rr, u - th - 4); ctx.lineTo(Rr + 70, u - th - 4); ctx.lineTo(Rr + 70, gR + 12); ctx.closePath(); ctx.fill();
      ctx.fillStyle = snow; ctx.fillRect(L - 72, u - th - 8, 74, 5); ctx.fillRect(Rr - 2, u - th - 8, 74, 5);
      if (back) break;
      const iron = dzBody(P, [60, 60, 90]); ctx.fillStyle = iron; ctx.fillRect(L, u - th, Rr - L, th); ctx.fillRect(L - 70, u - th - 34, Rr - L + 140, 3); for (let xx = L - 66; xx <= Rr + 66; xx += 22) ctx.fillRect(xx, u - th - 34, 3, 34);
      ctx.strokeStyle = rgbStr(mixRgb(P.mid, P.dark, 0.2)); ctx.lineWidth = 2; ctx.beginPath(); for (let xx = L + 4; xx < Rr - 10; xx += 22) { ctx.moveTo(xx, u - 9); ctx.lineTo(xx + 11, u - th + 3); ctx.lineTo(xx + 22, u - 9); } ctx.stroke();
      dzStripes(L, u - 8, Rr - L, 8); dzRim(L, u - th, u); ctx.fillStyle = snow; ctx.fillRect(L - 3, u - th - 4, Rr - L + 6, 4);
      break; }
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
    case 'balcony': { // a whole house front on the right, the low balcony jutting out over the track
      if (art) { // (round 23) the art brings the house's corner strip; the house itself goes on downhill behind it: a facade in the
        // wall's colours, three storeys, shuttered windows like the art's, a cornice and a tiled roof
        const g0 = w.ry(L); const hx0 = L + 186; const hw = 430; const roof = g0 - 340; const wallC = rgbStr(mixRgb(mixRgb([222, 150, 128], P.deep, 0.18), P.mid, 0.12));
        ctx.fillStyle = wallC; ctx.beginPath(); ctx.moveTo(hx0, roof); ctx.lineTo(hx0 + hw, roof); ctx.lineTo(hx0 + hw, w.ry(hx0 + hw) + 12); for (let xx = hx0 + hw; xx >= hx0; xx -= 40) ctx.lineTo(xx, w.ry(xx) + 12); ctx.closePath(); ctx.fill();
        ctx.fillStyle = rgbStr(mixRgb([170, 90, 70], P.deep, 0.25)); ctx.fillRect(hx0 - 6, roof - 14, hw + 12, 14); ctx.fillStyle = rgbStr(mixRgb([150, 70, 52], P.deep, 0.3)); ctx.beginPath(); ctx.moveTo(hx0 - 10, roof - 14); ctx.lineTo(hx0 + hw + 10, roof - 14); ctx.lineTo(hx0 + hw - 30, roof - 56); ctx.lineTo(hx0 + 30, roof - 56); ctx.closePath(); ctx.fill(); ctx.fillStyle = rgbStr(P.snowTop); ctx.fillRect(hx0 + 26, roof - 60, hw - 52, 5);
        const shut = rgbStr(mixRgb([70, 110, 100], P.deep, 0.3)); const glass = rgbStr(mixRgb([60, 60, 80], P.deep, 0.3));
        for (let r2 = 0; r2 < 3; r2++) for (let c2 = 0; c2 < 4; c2++) { const wx = hx0 + 90 + c2 * 88; const wy = roof + 36 + r2 * 104; if (r2 === 2 && c2 === 1) { ctx.fillStyle = rgbStr(mixRgb([90, 60, 50], P.dark, 0.3)); ctx.fillRect(wx, w.ry(wx) - 92, 40, 92); continue; } if (wy + 56 > w.ry(wx) - 10) continue; ctx.fillStyle = glass; ctx.fillRect(wx + 8, wy, 26, 52); ctx.fillStyle = shut; ctx.fillRect(wx, wy, 8, 52); ctx.fillRect(wx + 34, wy, 8, 52); ctx.fillStyle = rgbStr(mixRgb(P.snowTop, [230, 200, 190], 0.3)); ctx.fillRect(wx - 4, wy + 52, 50, 5); }
        break; }
      const wall = dzBack(P, [214, 150, 120]); const hx = Rr - 8; const gH = Math.max(gR, w.ry(hx + 210)); ctx.fillStyle = wall; ctx.fillRect(hx, u - 330, 210, gH - u + 342); ctx.fillStyle = dzBack(P, [150, 90, 70]); ctx.fillRect(hx - 8, u - 342, 226, 14);
      ctx.fillStyle = rgbStr(mixRgb([60, 70, 90], P.dark, 0.3)); for (let r2 = 0; r2 < 3; r2++) for (let c2 = 0; c2 < 3; c2++) if (!(r2 === 2 && c2 === 0)) ctx.fillRect(hx + 24 + c2 * 64, u - 300 + r2 * 96, 30, 50); ctx.fillStyle = rgbStr(mixRgb([90, 60, 50], P.dark, 0.3)); ctx.fillRect(hx + 84, gR - 80, 40, 92);
      if (back) break;
      ctx.fillStyle = dzBody(P, [150, 96, 70], 0.38); ctx.fillRect(L, u - 14, Rr - L + 8, 14); for (let xx = L; xx < Rr; xx += 9) { ctx.fillStyle = MOSAIC[(hash(xx * 0.3) * MOSAIC.length) | 0]; ctx.fillRect(xx, u - 12, 8, 4); }
      ctx.strokeStyle = dzBody(P, [40, 34, 50], 0.5); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(L, u - 14); ctx.lineTo(L, u - th - 14); ctx.lineTo(Rr, u - th - 14); for (let xx = L + 10; xx < Rr; xx += 12) { ctx.moveTo(xx, u - 14); ctx.lineTo(xx, u - th - 14); } ctx.stroke();
      ctx.fillStyle = rgbStr(mixRgb([90, 130, 80], P.dark, 0.3)); ctx.beginPath(); ctx.arc(L + 30, u - th - 16, 10, 0, TAU); ctx.arc(L + 80, u - th - 18, 12, 0, TAU); ctx.fill(); dzStripes(L, u - 6, Rr - L, 6); dzRim(L, u - th - 14, u); ctx.fillStyle = snow; ctx.fillRect(L - 2, u - th - 17, Rr - L, 4); break; }
  }
}
// the source uphill of a rolling thing (o.x0: where it sits until it goes): a cornice, a log stack, a barrel rack, a scree chute
// or a lava vent, striped where the thing leaves it
function drawRollSource(o, P, w) {
  const x0 = o.x0; const g = w.ry(x0); const back = (c) => dzBack(P, c);
  switch (o.look) {
    case 'snowball': case 'iceball': { ctx.fillStyle = back(o.look === 'iceball' ? [120, 170, 210] : [220, 226, 236]); ctx.beginPath(); ctx.moveTo(x0 - 150, g - 10); ctx.lineTo(x0 - 120, g - 120); ctx.lineTo(x0 - 30, g - 140); ctx.lineTo(x0 + 10, g - 110); ctx.lineTo(x0 + 6, g - 70); ctx.lineTo(x0 + 30, g + 10); ctx.closePath(); ctx.fill(); ctx.fillStyle = rgbStr(P.snowHi); ctx.beginPath(); ctx.moveTo(x0 - 124, g - 118); ctx.lineTo(x0 - 30, g - 144); ctx.lineTo(x0 + 22, g - 112); ctx.lineTo(x0 + 10, g - 104); ctx.lineTo(x0 - 30, g - 132); ctx.closePath(); ctx.fill(); break; }
    case 'log': { ctx.fillStyle = back([120, 92, 70]); for (let k = 0; k < 5; k++) { const cx = x0 - 120 + (k % 3) * 34 + (k > 2 ? 17 : 0); const cy = g - 14 - (k > 2 ? 30 : 0); ctx.beginPath(); ctx.arc(cx, cy, 17, 0, TAU); ctx.fill(); } ctx.fillRect(x0 - 140, g - 8, 110, 18); break; }
    case 'barrel': { ctx.fillStyle = back([110, 84, 62]); ctx.fillRect(x0 - 150, g - 96, 10, 108); ctx.fillRect(x0 - 40, g - 96, 10, 108); ctx.fillRect(x0 - 156, g - 100, 132, 8); ctx.fillRect(x0 - 156, g - 48, 132, 6); ctx.fillStyle = back([150, 104, 70]); for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(x0 - 120 + k * 34, g - 66, 15, 0, TAU); ctx.fill(); } break; }
    case 'boulder': case 'lavabomb': { const lava = o.look === 'lavabomb'; ctx.fillStyle = back(lava ? [70, 40, 46] : [180, 100, 76]); ctx.beginPath(); ctx.moveTo(x0 - 200, g + 10); ctx.lineTo(x0 - 160, g - 150); ctx.lineTo(x0 - 110, g - 160); ctx.lineTo(x0 - 40, g - 40); ctx.lineTo(x0 + 24, g + 10); ctx.closePath(); ctx.fill(); if (lava) { ctx.fillStyle = 'rgba(255,130,40,0.8)'; ctx.fillRect(x0 - 150, g - 156, 34, 6); } else { ctx.fillStyle = rgbStr(P.dark, 0.25); for (let k = 0; k < 6; k++) ctx.fillRect(x0 - 150 + k * 18, g - 130 + k * 22, 12, 6); } break; }
  }
  dzStripes(x0 - 46, g + 2, 40, 5);
}
function drawRoll(o, P, t, w, back) {
  const x = o.x; const gy = w.ry(x); const cy = gy - o.r + 2; const r = o.r; const pre = !o.rel && R && o.x0 - R.x < o.D + (R.s || 900) * ROLL.tell; const wob = pre ? Math.sin(t * 22) * 3 : 0;
  if (back !== 'art') drawRollSource(o, P, w); // the art brings its own heap
  if (o.rel) { ctx.fillStyle = rgbStr(P.dark, 0.22); for (let xx = o.x0; xx < x - r; xx += 14) { const g = w.ry(xx); ctx.fillRect(xx, g - 1, 9, 3); } } // its track on the snow
  if (!o.rel && back !== 'art') { ctx.fillStyle = dzBack(P, o.look === 'lavabomb' ? [60, 36, 40] : o.look === 'barrel' || o.look === 'log' ? [110, 84, 64] : [210, 214, 226]); ctx.beginPath(); ctx.ellipse(o.x0 - 30, gy + 6, 54, 20, 0, Math.PI, TAU); ctx.fill(); }
  dzShadow(x - r * 0.9, x + r * 0.9, gy, 0.9); // the contact shadow belongs to the snow
  if (back) return;
  if (pre) { ctx.strokeStyle = DZ.warnA; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + r + 8, cy - 10); ctx.lineTo(x + r + 26, cy - 10); ctx.moveTo(x + r + 18, cy - 18); ctx.lineTo(x + r + 26, cy - 10); ctx.lineTo(x + r + 18, cy - 2); ctx.stroke(); } // the tell: it wobbles, an arrow shows where it will go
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
  if (o.rel && o.look !== 'lavabomb') { ctx.fillStyle = rgbStr(P.snowHi, 0.6); for (let k = 0; k < 3; k++) { const f = ((t * 4 + k / 3) % 1); ctx.beginPath(); ctx.arc(x - r - f * 40, gy - 4 - f * 16, 4 + f * 4, 0, TAU); ctx.fill(); } } // spray behind it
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
    case 'gate': { // a gateway in a garden wall: wall on both sides, an arch high above (clear of a jump), the leaf swings shut on a beat
      if (back === 'art') break; // (round 22) the delivered art stands alone: no code statue, walls or fissures beside it
      const wall = dzBack(P, [210, 160, 130]); ctx.fillStyle = wall; ctx.fillRect(x - 170, gy - 120, 120, 132); ctx.fillRect(x + 48, gy - 120, 120, 132); ctx.fillStyle = rgbStr(P.snowTop); ctx.fillRect(x - 172, gy - 124, 124, 5); ctx.fillRect(x + 46, gy - 124, 124, 5);
      ctx.fillStyle = wall; ctx.beginPath(); ctx.moveTo(x - 50, gy - 230); ctx.quadraticCurveTo(x, gy - 280, x + 48, gy - 230); ctx.lineTo(x + 48, gy - 214); ctx.quadraticCurveTo(x, gy - 262, x - 50, gy - 214); ctx.closePath(); ctx.fill();
      if (back) break;
      dzShadow(x - 50, x + 48, gy, 1); ctx.fillStyle = dzBody(P, [186, 136, 100], 0.34); ctx.fillRect(x - 50, gy - 230, 22, 242); ctx.fillRect(x + 34, gy - 230, 14, 242); dzStripes(x - 50, gy - h - 20, 22, 10); dzRim(x - 50, gy - 230, gy + 10);
      const open = ph.on ? 0 : ph.tell ? 1 - ph.f : 1; const wd = lerp(o.ww + 28, 8, open); const iron = dzBody(P, [40, 34, 50], 0.5); ctx.fillStyle = iron; ctx.fillRect(x - 30, gy - h, wd, 6); ctx.fillRect(x - 30, gy - h * 0.45, wd, 4); ctx.fillRect(x - 30, gy - 10, wd, 4);
      ctx.strokeStyle = iron; ctx.lineWidth = 2.5; ctx.beginPath(); for (let k = 0; k <= 4; k++) { const xx = x - 30 + wd * k / 4; ctx.moveTo(xx, gy - h); ctx.lineTo(xx, gy - 6); } ctx.stroke(); if (wd > 20) dzStripes(x - 30, gy - h - 6, wd, 6);
      if (ph.tell || ph.on) { ctx.fillStyle = rgbStr([255, 90, 60], 0.55 + 0.4 * Math.sin(t * 20)); ctx.beginPath(); ctx.arc(x - 39, gy - h - 34, 6, 0, TAU); ctx.fill(); } // a warning lamp on the post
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
