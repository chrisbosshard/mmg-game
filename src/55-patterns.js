/* ======================================================================
 * Level design (round 7): flowing lines.
 *   A line chains optional features (kicker chains, kinked rails, rail
 *   transfers, crests, step-downs, boost strips, heart streams) with forced
 *   ones (hazards, gorge runs): a moment every ~1.2-1.5 s, short breathers
 *   (boost strips, chutes) between lines, a big-air feature every ~8-10 s.
 * Fairness: every forced input comes a reaction time (c.lead, at a fast
 * rider's speed) after the last landing zone (world.clearUntil); optional
 * features may fill that space but never start inside a landing zone.
 * Biome transitions are built here too (connectors).
 * ==================================================================== */
const ITEM_KINDS = ['magnet', 'shield']; // round 17: only these two power-ups (the user)
// L = a line, B = a breather (2-3 s, hearts, sometimes a steep pitch), S = a set piece, H = a single hazard;
// A (big air) is slotted in whenever ~10-15 s have passed since the last one
// (round 13) a biome visit holds only three or four patterns and the cycle restarts with every visit, so the biome's own
// set piece (S) comes second, and again two patterns later: every visit shows what is special about its biome
const cycleFor = (d, e) => (d < 0.3 ? ['L', 'S', 'L', 'S', 'B', 'L', 'S', 'L'] : d < 0.65 ? ['L', 'S', 'L', 'H', 'S', 'L', 'B', 'L'] : e < 0.5 ? ['L', 'S', 'H', 'L', 'S', 'L', 'H', 'B', 'L'] : ['L', 'H', 'S', 'H', 'L', 'H', 'S', 'B', 'L', 'H', 'H', 'L']);
// with debug.patterns the old single-feature cycle is used, so a forced pattern comes up often
const DEBUG_CYCLE = ['H', 'S', 'J', 'H', 'B', 'S', 'J'];
// past the overdrive a 'late' factor keeps raising hazard density, so very long runs stay rare
const lateAt = (x) => clamp((metresAt(x) - 7000) / 4500, 0, 1);
// beyond full difficulty (~7 km) an 'overdrive' keeps tightening slowly, so only the best runs go much past 5 minutes
const overAt = (x) => clamp((metresAt(x) - FULL_M) / 5500, 0, 1);
// the opening: something to do from the first second, a hazard of each basic kind, a big air at ~12 s
// (round 13: the terrace with its benches and promenade rail comes third, so the first Zurich visit always has it)
// (round 16: the bench hop, Zurich's challenge, comes sixth instead of the kicker-rail-gorge line)
const OPENING = [['J', 'crest'], ['H', 'bollard'], ['S', 'terrace'], ['J', 'kicker'], ['A', 'bigKicker'], ['S', 'chal'], ['H', 'rock'], ['H', 'quay']]; // (round 18) 'chal': one of Zurich's challenges (the bench hop or the rooftops)
const BIG_EVERY = (d) => lerp(6.2, 5.6, d); // seconds of riding (at a typical speed) between big-air features: ~8-9 s real

World.prototype.feature = function () {
  const s = this.cur; const x = this.last().x;
  if (x >= s.xGenEnd) { this.transition(); return; }
  const c = this.ctx(x); const d = c.d; const e = c.e;
  const lib = PATTERNS[s.id] || PATTERNS.zurich;
  const listOf = (t) => (t === 'J' ? (lib.J || JUMPS) : t === 'A' ? (lib.A || BIG) : t === 'L' ? lib.L : lib[t] || lib.B);
  let type; let pick = null;
  let bigDue = !DBG.patterns && x - this.lastBigX > c.vr * BIG_EVERY(d) && this.curType !== 'A';
  const opening = s.n === 0 && s.id === 'zurich' && !DBG.patterns && s.k < OPENING.length && !(bigDue && s.k >= 5); // (round 18) past its big kicker the opening gives way to a due big air (the landing zones grew this round)
  // (round 17) a visit without its challenge yet takes it in place of a due big air, while the last big air is under ~8 s
  // old (most challenges are big-air features themselves; the next big air is never more than ~15 s away)
  const chalFirst = !DBG.patterns && !s.chalDone && lib.CS.length && bigDue && x - this.lastBigX < c.vr * 6.5 && /* (round 18: was 8 s; a long challenge in its place kept the next big air waiting too long) */ !(s.n === 0 && s.id === 'zurich' && s.k < OPENING.length);
  if (chalFirst) bigDue = false;
  if (opening) { const [t, id] = OPENING[s.k]; type = t; pick = id === 'chal' ? this.pickChal(lib) : listOf(t).find((q) => q.id === id) || null; s.k++; c.lead = Math.max(c.lead, c.v * 1.0); }
  else if (bigDue) type = 'A';
  else if (DBG.patterns && DBG.patterns.A && this.curType !== 'A' && s.k % 3 === 2) { type = 'A'; s.k++; }
  else { const cyc = DBG.patterns ? (DBG.patterns.L ? ['L', 'L', 'B'] : DEBUG_CYCLE) : cycleFor(d, e); type = cyc[s.k % cyc.length]; s.k++; }
  if (pick) { /* scripted */ }
  else if ((type === 'S' || s.k >= 2) && s.id === 'caverns' && !s.loop && !(DBG.patterns && DBG.patterns.L)) { pick = LOOP_PATTERN; s.loop = true; type = 'S'; } // the loop early in every cave visit
  else if (DBG.patterns && DBG.patterns[type] === 'skip') pick = B_CRUISE; // tests: leave this slot out
  else if (chalFirst || (!DBG.patterns && !s.chalDone && lib.CS.length && !bigDue && (type === 'S' || s.k >= 1))) { /* (round 19: never in place of a due big air, which chalFirst allows only while the last one is under 6.5 s old) */ type = 'S'; pick = this.pickChal(lib); } // a visit's first set piece is one of its scene's challenges, and (round 18) its second pattern slot of any kind if none has come up yet
  else if (DBG.patterns && type === 'H' && HZ2[DBG.patterns.H]) pick = { id: DBG.patterns.H, f: (w, c2) => w.pHz2(c2, DBG.patterns.H) }; // (round 19) a new hazard kind, forced
  else if (!DBG.patterns && type === 'H' && this.hz2Slot(c, 'H', false)) pick = { id: 'hz2', f: () => {} }; // (round 19) one of the scene's new kinds (built by hz2Slot)
  else if (DBG.patterns && listOf(type).find((q) => q.id === DBG.patterns[type])) pick = listOf(type).find((q) => q.id === DBG.patterns[type]);
  else {
    const L0 = listOf(type);
    const list = L0.filter((q) => (q.diff <= d + 0.15 || DBG.allPat) && q.id !== s.lastPat && q.id !== this.lastLine && !(q.late && c.l < 0.25 && !DBG.allPat) && !q.chal); // [M3b-K] DBG.allPat: inspect mode's "everything unlocked" // the challenges only by the rule above: the other set pieces keep their turn
    const pool = list.length ? list : L0;
    const wt = (q) => 1 + (2 + 6 * c.l) * q.diff; // harder patterns more often, much more in the late overdrive
    let tot = 0; pool.forEach((q) => { tot += wt(q); }); let r = this.rng() * tot;
    for (const q of pool) { r -= wt(q); if (r <= 0) { pick = q; break; } }
    if (!pick) pick = pool[0];
  }
  s.lastPat = pick.id; if (type === 'L') this.lastLine = pick.id; this.curPat = s.id + '.' + pick.id; this.curType = type;
  const x0 = this.last().x;
  pick.f(this, c);
  if (type === 'S') s.sets++;
  this.decorate(x0, this.last().x, s.id, 1);
  if (this.patLog.length < 400) this.patLog.push(this.curPat);
  if (this.patX.length < 600) this.patX.push([Math.round(x0), this.curPat]);
};

// (round 21) a braking rider (down to 60 % of the cruise speed) is brought back to the speed a hole or a launch lip was
// built for: a marked speed strip over the last ~0.45 s before every lip, at the design floor (c.vLow). Faster riders are
// not touched (a strip only raises the speed); the holes keep their size
World.prototype.brakeStrips = function (from) {
  for (let i = from; i < this.gaps.length; i++) { const g = this.gaps[i]; if (g.strip) continue; g.strip = true; const v = this.ctx(g.x0).vLow; const L = Math.max(240, v * 0.45);
    if (this.boosts.some((b) => b.x1 >= g.x0 - 10 && b.x0 <= g.x0 - L * 0.5 && (b.exact || b.v >= v))) continue; // already on a strip at least as fast
    this.boosts.push({ x0: g.x0 - L, x1: g.x0 - 6, v, exact: false, brake: true }); }
};

/* ---------------- spacing helpers ---------------- */
World.prototype.ctx = function (x) {
  const d = diffAt(x); const e = overAt(x); const l = lateAt(x);
  const v = Math.min(PHYS.vMax - 40, softCapAt(x) * PHYS.tuckCap + 60); // spacing assumes a fast rider (tucked, after a boost)
  const vr = Math.min(v, softCapAt(x) * 0.9); // a typical rider: lengths that are meant as seconds of riding
  // reaction time after a landing zone (zones are simulated and hold a margin): generous early, tight late. The fairness
  // rule needs >= 0.58 s from a landing to an obstacle's front edge (0.3 s to react + the tap ~0.28 s before it)
  const lead = v * Math.max(0.57, lerp(0.68, 0.6, d) - 0.02 * e - 0.01 * l);
  return { d, e, l, v, vr, vLow: vMinAt(x) * 0.95, rng: this.rng, dd: d + 0.6 * e + 0.3 * l, lead };
};
World.prototype.straight = function (len, slope) {
  // the first piece eases from the current slope into the new one: its chord is the mean of both slopes, so the
  // Hermite piece is a plain parabola (no S-shaped overshoot that would throw a fast rider off a hidden bump)
  const a = Math.min(220, len * 0.35); const p = this.last(); const m0 = p.m != null ? p.m : slope;
  this.addPt(p.x + a, p.y + a * (m0 + slope) / 2, slope); if (len - a > 1) this.run(len - a, slope);
  return this.last();
};
World.prototype.runTo = function (x, slope) { const need = x - this.last().x; if (need > 1) this.straight(need, slope); return this.last(); };
// a forced input (hazard, gorge) at x: at least `min` px of approach and a reaction time after the last landing zone
World.prototype.forcedX = function (c, min) { return Math.max(this.last().x + (min || 0), this.clearUntil + c.lead); };
// optional features start right after the last landing zone (never inside it: a ramp under a landing rider throws him)
World.prototype.optStart = function (c, slope) { // never steeper than the slope we come from: a convex break would throw a fast rider early
  const m = this.last().m != null ? this.last().m : 0.2; return this.runTo(this.clearUntil + 30, Math.min(slope == null ? 0.26 : slope, Math.max(0.08, m)));
};
// approach slopes before a forced input never get steeper than the slope we come from: a convex break at speed
// would throw the rider into the air right when he has to act
World.prototype.flatter = function (slope) { const m = this.last().m != null ? this.last().m : slope; return Math.min(slope, Math.max(0.05, m)); };
World.prototype.chainGap = function (c) { this.runTo(this.clearUntil + c.lead * 0.6, 0.24); };
// ballistic flight over the generated terrain (gaps are holes); { x, y, t, open } where it comes down
World.prototype.flight = function (x, y, vx, vy, maxT) {
  const dt = 1 / 60; let t = 0; const end = this.last().x;
  while (t < (maxT || 4.5)) {
    vy += G0 * dt; x += vx * dt; y += vy * dt; t += dt;
    if (x >= end) return { x, y, t, open: true };
    const gy = this.ground(x); if (Number.isFinite(gy) && y >= gy) return { x, y: gy, t };
  }
  return { x, y, t, open: true };
};
// take-off velocity at a lip (speed v along the slope just before x, plus a jump of jv)
// (a take-off without a jump never goes upwards; any take-off is capped at vyMax, as in the game)
World.prototype.launchV = function (x, v, jv) { jv *= jumpScale(v); const th = Math.atan(this.slope(x - 2)); let vx = v * Math.cos(th) + Math.sin(th) * jv * 0.6; let vy = Math.max(-this.vyCap(x), v * Math.sin(th) - Math.cos(th) * jv); if (!jv && vy < 0) { vx = Math.hypot(vx, vy); vy = 0; } return { vx, vy }; };
World.prototype.flyFrom = function (x, y, v, jv) { const lv = this.launchV(x, v, jv); return this.flight(x, y - 1, lv.vx, lv.vy); };
// landing zone of a launch: a fast rider rolling off the lip (jv 0; big-air lips: with a full jump, as the autopilot
// jumps there) lands before clearUntil; extends the landing slope if needed
const ZONE_SPARE = 0.06;
World.prototype.launchZone = function (c, x, y, jv, slope, margin) {
  const j = jv == null ? PHYS.jumpV : jv; // a player may jump at any lip
  let f = this.flyFrom(x, y, c.v, j); let guard = 0;
  while (f.open && guard++ < 8) { this.straight(700, slope || 0.6); f = this.flyFrom(x, y, c.v, j); }
  // a jump may also be released up to the coyote time after rolling off the lip (it flies the lip's arc from there):
  // the zone covers that later start too (round 9: this was the cause of the 'landing too close' cases)
  const late = j > 0 ? c.v * PHYS.coyote : 0;
  // guard: + ZONE_SPARE of slack beyond the simulated landing (tucked riders can carry a little more speed than the design)
  this.clearUntil = Math.max(this.clearUntil, f.x + late + c.v * ((margin == null ? 0.1 : margin) + ZONE_SPARE));
  this.runTo(this.clearUntil + 60, Math.min(0.5, slope || 0.4));
  return f;
};
// where a fast rider comes down after a full jump from x (forced inputs: the landing zone ends a little beyond)
World.prototype.jumpLand = function (c, x, slope) {
  let f = this.flyFrom(x, this.ry(x), c.v, PHYS.jumpV); let guard = 0;
  while (f.open && guard++ < 6) { this.straight(500, slope); f = this.flyFrom(x, this.ry(x), c.v, PHYS.jumpV); }
  return f.x;
};
// hearts along the arc a typical rider flies (leads the eye over the jump)
// (round 8: hearts are grabbed by judging a jump. The arc follows a jump released at the lip at the expected speed;
// some arcs ask for the tucked speed (longer, flatter), some for an early take-off a little before the lip. A rider
// who presses nothing passes under them; only the first heart, just above the take-off, is a lead-in.)
// ride the built terrain from x0 at speed s to x1 the way the player's ground physics does (slopes, the soft
// cap, the speed floor, boosts; tucked or not) and return the speed on reaching x1
World.prototype.rideSpeed = function (x0, s, x1, tuck) {
  const dt = 1 / 60; let px = Math.max(this.pts[0].x + 1, x0); let guard = 0;
  while (px < x1 && guard++ < 600) {
    const th = Math.atan(this.slope(px)); const cap = softCapAt(px) * (tuck ? PHYS.tuckCap : 1);
    let a = G0 * Math.sin(th) * PHYS.slopeK - PHYS.kDrag * (tuck ? 0.75 : 1) * s * s - (s > cap ? (s - cap) * PHYS.capPull : 0);
    if (tuck && s < cap) a += PHYS.tuckAcc;
    const vm = vMinAt(px); if (s < vm) a += (vm - s) * 1.6;
    s = clamp(s + a * dt, 120, PHYS.vMax - 40);
    for (let i = this.boosts.length - 1; i >= 0 && i >= this.boosts.length - 8; i--) { const b = this.boosts[i]; if (px >= b.x0 && px <= b.x1) s = b.exact ? b.v : Math.max(s, b.v); }
    px += Math.max(60, s * Math.cos(th)) * dt;
  }
  return s;
};
// the speed an untucked rider has on reaching x (riding the last ~1.6 s from close to the cap)
World.prototype.lipSpeed = function (x) { const s = softCapAt(x) * 0.97; return this.rideSpeed(x - s * 1.6, s, x, false); };
// would a rider who presses nothing (rolling off the lip at about the expected speed) pass close to q?
World.prototype.nearRollOff = function (x, y, base, q) {
  for (const f of [0.85, 1, 1.15, 1.3]) {
    const lv = this.launchV(x, base * f, 0); if (lv.vx <= 0) continue; const t = (q.x - x) / lv.vx; if (t < 0) continue;
    const yf = y + lv.vy * t + 0.5 * G0 * t * t; if (yf > this.ry(q.x) + 4) continue; // already down on the snow there
    if (Math.abs(q.y - (yf - 24)) < 52) return true; // the pick-up radius is 38
  }
  return false;
};
World.prototype.arcHearts = function (x, y, v, jv, n, dtStep, o) {
  const r = o && o.plain ? 1 : this.rng(); const tuck = r < 0.3; const early = !tuck && r < 0.5;
  const base = this.lipSpeed(x); // the speed an untucked rider has at the lip
  const sp = tuck ? Math.max(base * 1.04, this.rideSpeed(x - base * 1.6, softCapAt(x) * 0.97, x, true)) : base; /* tuck arcs: the speed after ~1.6 s tucked */ const x0 = early ? x - sp * 0.06 : x;
  const lv = this.launchV(early ? x0 : x, sp, PHYS.jumpV); if (early) y = this.ry(x0) - 1;
  const pts = [{ x: x0 - 8, y: this.ry(x0 - 8) - 30 }]; // lead-in, just above the take-off
  for (let i = 1; i <= n; i++) { const t = i * dtStep; const q = { x: x0 + lv.vx * t, y: y + lv.vy * t + 0.5 * G0 * t * t - 30 }; if (q.x > this.last().x || this.ry(q.x) - q.y < 85) break; if (q.y > y - 70 && i < 3) continue; if (this.nearRollOff(x, y, base, q)) continue; pts.push(q); } // well above the snow and the lip // only the part well above the snow
  if (pts.length < 4) { this.heartsAbs(pts.slice(0, 1)); return lv; } // too short to be an arc: just the lead-in
  this.heartsAbs(pts, { arc: true, kind: tuck ? 'tuck' : early ? 'early' : 'lip' });
  this.hints.push({ type: 'launch', x: x0, x1: x0 + 40, tuck, g: this.groupId, lipX: x, sp }); // where the jump for this arc is released (the autopilot reads it)
  return lv;
};

/* ---------------- optional features ---------------- */
// rolling terrain between features: gentle, medium or steep pitches with hearts (a short breather)
World.prototype.cruise = function (c, secs) {
  const end = Math.max(this.last().x, this.clearUntil) + c.vr * secs;
  while (this.last().x < end) {
    const p = this.last(); const dx = Math.min(end - p.x + 60, 420 + c.rng() * 300); const r = c.rng();
    const s = r < 0.25 ? 0.12 + c.rng() * 0.08 : r < 0.6 ? 0.24 + c.rng() * 0.1 : 0.48 + c.rng() * 0.16; // more steep pitches than before
    this.addPt(p.x + dx, p.y + dx * s);
    if (c.rng() < 0.7) { if (c.rng() < 0.5) this.heartLine(p.x + 60 + c.rng() * 80, 4 + ((c.rng() * 3) | 0), 50, 32); else this.heartArc(p.x + 40, p.x + dx - 40, 5, 70, 34); }
  }
  this.clearUntil = Math.max(this.clearUntil, this.last().x + c.v * 0.25); // a slope break can throw a fast rider: a short landing margin
};
// speed: a packed-snow speed strip on the slope (orange chevrons), or a steep chute into one
World.prototype.pBoost = function (c, chute) {
  this.optStart(c, 0.3);
  if (chute) { this.run(160, 0.42); this.straight(420 + c.rng() * 200, 0.8); this.run(220, 0.42); }
  const p = this.last(); const len = 420 + c.rng() * 200; this.straight(len + 160, 0.3);
  this.boosts.push({ x0: p.x + 20, x1: p.x + 20 + len, v: Math.min(PHYS.vMax - 40, softCapAt(p.x) * PHYS.tuckCap), exact: false });
  this.heartLine(p.x + 40, Math.floor(len / 60), 60, 30);
  this.clearUntil = Math.max(this.clearUntil, this.last().x + c.v * 0.15);
};
// a long steep pitch that builds speed, then a run-out
World.prototype.pPitch = function (c) {
  this.optStart(c, 0.3); this.run(160, 0.36); const len = 500 + c.rng() * 400; this.straight(len, 0.56 + c.rng() * 0.12); this.run(260, 0.3); this.straight(320, 0.16);
  const p = this.last(); this.heartLine(p.x - len - 300, 9, 70, 30);
  this.clearUntil = this.last().x;
};
World.prototype.arcItem = function (x, y, vx, vy, chance) { // an upgrade or hearts on the jump arc
  const t = Math.max(0.15, -vy / G0); this.maybeItem(x + vx * t, y + vy * t + 0.5 * G0 * t * t - 24, { line: 'jump arc' }, chance);
};
// a crest like the hump in the reference: a short rise, then the slope falls away
World.prototype.pCrest = function (c) {
  this.optStart(c, 0.18); const a = this.last(); this.addPt(a.x + 240, a.y - 16, -0.12);
  const crest = this.addPt(this.last().x + 110, this.last().y - 6, 0); this.addPt(crest.x + 34, crest.y + 14, 0.45); // a small edge at the top: the take-off
  this.gaps.push({ x0: crest.x, x1: crest.x + 34, lipY: crest.y, landY: crest.y + 14, kind: 'kick', depth: 400 });
  this.addPt(crest.x + 340, crest.y + 340 * 0.45, 0.45); this.straight(400, 0.35);
  this.launchZone(c, crest.x, crest.y, PHYS.jumpV, 0.35, 0.12);
  const lv = this.arcHearts(crest.x, crest.y - 4, c.vr, 0, 6, 0.1); this.arcItem(crest.x, crest.y, lv.vx, lv.vy - 200, 0.15);
};
// a step-down: a small edge with a drop, air on the way down
World.prototype.pStep = function (c) {
  this.optStart(c, 0.14); this.run(200, 0.1); const lip = this.last(); const drop = 90 + c.rng() * 80;
  this.addPt(lip.x + 40, lip.y + drop, 0.4); this.gaps.push({ x0: lip.x, x1: lip.x + 40, lipY: lip.y, landY: lip.y + drop, kind: 'kick', depth: 900 });
  this.decor.push({ x: lip.x, kind: 'cliffEdge', y: lip.y, drop: drop + 40, dx: 60, small: true });
  this.straight(500, 0.35);
  this.launchZone(c, lip.x, lip.y, PHYS.jumpV, 0.35, 0.12);
  const lv = this.arcHearts(lip.x, lip.y - 4, c.vr, 0, 5, 0.1); this.arcItem(lip.x, lip.y, lv.vx, lv.vy - 200, 0.12); // (round 18) on the jump's arc like every other launch: a rider rolling off used to pick it up (a magnet then pulled the arc in)
};
// a kicker: a dip, a ramp, a lip, a drop behind it and a long landing slope
World.prototype.kickerRamp = function (c, lipSlope, rise, back, land) {
  const p = this.last(); const a = this.addPt(p.x + 200, p.y + 200 * 0.26);
  const lipX = a.x + 140 + rise * 1.4; const lipY = a.y - rise; this.addPt(lipX, lipY, lipSlope);
  this.addPt(lipX + 44, lipY + back, Math.max(0.6, land));
  this.gaps.push({ x0: lipX, x1: lipX + 44, lipY, landY: lipY + back, kind: 'kick', depth: 500 });
  this.straight(600, land);
  return { lipX, lipY };
};
World.prototype.pKicker = function (c, big) {
  this.optStart(c);
  const k = this.kickerRamp(c, big ? -0.5 : -0.34, big ? 22 : 8, big ? 80 : 50, big ? 0.45 : 0.3); // gentle landings: short, snappy airs
  const f = this.launchZone(c, k.lipX, k.lipY, PHYS.jumpV, big ? 0.45 : 0.3);
  const lv = this.arcHearts(k.lipX, k.lipY, c.vr, 0, 7, 0.1); this.arcItem(k.lipX, k.lipY, lv.vx, lv.vy - 200, 0.12);
  k.landX = f.x; k.landVr = this.flyFrom(k.lipX, k.lipY, c.vr, PHYS.jumpV).x;
  return k;
};
// a kicker chain: the next ramp starts where a typical rider comes down, so each landing is the next take-off
World.prototype.pKickChain = function (c, n) {
  this.optStart(c);
  for (let i = 0; i < n; i++) {
    const k = this.kickerRamp(c, -0.32 - 0.05 * i, 8 + 6 * i, 50, 0.3);
    if (i < n - 1) { // find the typical landing on a provisional slope, then cut the terrain back to it
      const save = this.pts.length; this.straight(1800, 0.3); const lv = this.flyFrom(k.lipX, k.lipY, c.vr, PHYS.jumpV).x;
      this.pts.length = save; this.runTo(lv + 60, 0.3);
    } else this.launchZone(c, k.lipX, k.lipY, PHYS.jumpV, 0.3);
    this.arcHearts(k.lipX, k.lipY, c.vr, 0, 7, 0.1);
  }
};
// a long rail with direction changes: down the slope, flat (the slope falls away under it), then a kink up into a
// launch; jumping off the kink is a big pop
World.prototype.pKinkRail = function (c) {
  this.optStart(c, 0.28); const p0 = this.last();
  const L1 = 420 + c.rng() * 220; const L2 = 240 + c.rng() * 140; const L3 = 170; const ks = 0.45;
  this.straight(L1 + L2 + L3 + 300, 0.3);
  const xa = p0.x + 80; const pts = [];
  for (let x = xa; x <= xa + L1; x += 10) pts.push({ x, y: this.ry(x) - 30 });
  const y1 = pts[pts.length - 1].y; let x = pts[pts.length - 1].x;
  for (let i = 1; i * 10 <= L2; i++) pts.push({ x: x + i * 10, y: y1 });
  x = pts[pts.length - 1].x; for (let i = 1; i * 10 <= L3; i++) pts.push({ x: x + i * 10, y: y1 - i * 10 * ks });
  const path = new Path('slopeRail', 'ride', pts, { style: RAIL_STYLE[this.cur.id] || 'iron', lift: 30, endJump: true }); this.paths.push(path);
  this.hints.push({ type: 'rail', x: xa, x1: path.bx1, p: path });
  this.heartsOnPath(path, 56, 34);
  const xe = path.bx1; const ye = pts[pts.length - 1].y; const th = Math.atan(-ks);
  this.straight(900, 0.45);
  const jvF = PHYS.jumpV * jumpScale(c.v); const jvR = PHYS.jumpV * jumpScale(c.vr); const fly = () => this.flight(xe, ye, c.v * Math.cos(th) + Math.sin(th) * jvF * 0.6, Math.max(-PHYS.vyMax, c.v * Math.sin(th) - Math.cos(th) * jvF));
  let f = fly(); let guard = 0; while (f.open && guard++ < 6) { this.straight(700, 0.5); f = fly(); }
  { const vx = c.vr * Math.cos(th) + Math.sin(th) * jvR * 0.6; const vy = Math.max(-PHYS.vyMax, c.vr * Math.sin(th) - Math.cos(th) * jvR); this.ballisticHearts(xe, ye, vx, vy, 7, 0.11, true); }
  this.clearUntil = Math.max(this.clearUntil, f.x + c.v * 0.1); this.runTo(this.clearUntil + 60, 0.4);
};
// rail to rail: the first rail's end pops the rider onto a second one further down (a jump between them goes further)
World.prototype.pRailTransfer = function (c) {
  this.optStart(c, 0.26); const p0 = this.last(); const la = 420 + c.rng() * 200; const gapX = clamp(c.vr * 0.14, 150, 260); const lb = 700 + c.rng() * 200;
  this.straight(la + gapX + lb + 400, 0.26);
  const st = { style: RAIL_STYLE[this.cur.id] || 'iron' };
  const a = this.rail(p0.x + 80, p0.x + 80 + la, 30, 'slopeRail', st); const b = this.rail(a.bx1 + gapX, a.bx1 + gapX + lb, 30, 'slopeRail', st);
  this.heartsOnPath(a, 56, 34); this.heartsOnPath(b, 56, 34);
  this.clearUntil = Math.max(this.clearUntil, b.bx1 + c.v * 0.25); this.runTo(this.clearUntil + 60, 0.26); this.railEndZone(c, b, 0.26);
};
// a gorge run: two or three gorges in sequence, each a reaction time after the last landing
World.prototype.pGorgeRun = function (c, kind, o) { const n = 2 + (c.d > 0.35 ? 1 : 0); for (let i = 0; i < n; i++) this.pGap(c, kind, o); };
// a big step-down into a rail on the landing slope
World.prototype.pStepRail = function (c) {
  const r = this.pBigStep(c); const lv = this.flyFrom(r.lipX, r.lipY, c.vr, PHYS.jumpV).x;
  const xa = lv - 220; const xb = lv + 600 + c.rng() * 200; this.runTo(xb + 200, 0.5);
  const p = this.rail(xa, xb, 30, 'slopeRail', { style: RAIL_STYLE[this.cur.id] || 'iron' }); this.heartsOnPath(p, 56, 34);
  this.clearUntil = Math.max(this.clearUntil, xb + c.v * 0.25); this.runTo(this.clearUntil + 60, 0.4); this.railEndZone(c, p, 0.4);
};
// a rail placed where the kicker brings a typical rider down: land on it, grind
World.prototype.pKickRail = function (c) {
  const k = this.pKicker(c, false); const xa = k.landVr - 260; const xb = Math.max(k.landVr + 520 + c.rng() * 240, this.clearUntil + 120);
  this.runTo(xb + 260, 0.4);
  const p = this.rail(xa, xb, 30, 'slopeRail', { style: RAIL_STYLE[this.cur.id] || 'iron' }); this.heartsOnPath(p, 56, 34);
  this.clearUntil = Math.max(this.clearUntil, xb + c.v * 0.35); // the rail end pops the rider off
  this.railEndZone(c, p, 0.4);
  return p;
};
// a long low rail on two legs running down the slope, like the one in the reference
World.prototype.pSlopeRail = function (c) {
  this.optStart(c, 0.24); const p0 = this.last(); const len = 520 + c.rng() * 360; this.straight(len + 420, 0.24 + c.rng() * 0.08);
  const p = this.rail(p0.x + 120, p0.x + 120 + len, 30, 'slopeRail', { style: RAIL_STYLE[this.cur.id] || 'iron' }); this.heartsOnPath(p, 56, 34);
  this.maybeItem(p0.x + 120 + len + 30, this.ry(p0.x + 150 + len) - 64, { act: 'rail', at: p0.x + 120, line: 'end of the rail' }, 0.25);
  this.clearUntil = Math.max(this.clearUntil, p0.x + 120 + len + c.v * 0.35); this.railEndZone(c, p, 0.3);
};
// rollers: a row of bumps that pop a fast rider into short hops
World.prototype.pRollers = function (c, withWall) {
  this.optStart(c, 0.18); const p0 = this.last(); const n = 3 + ((c.rng() * 3) | 0); const wl = clamp(c.vr * 0.34, 330, 520); const amp = 28 + wl * 0.04;
  for (let i = 0; i < n; i++) { const p = this.last(); this.addPt(p.x + wl / 2, p.y + wl / 2 * 0.2 - amp, 0.2); const q = this.last(); this.addPt(q.x + wl / 2, q.y + wl / 2 * 0.2 + amp, 0.2); }
  if (withWall) { // after the rollers a level stretch carries the mosaic wall bench (built furniture stands level)
    this.straight(160, 0.12); this.run(80, 0); const a = this.last(); const len = 520 + c.rng() * 260; this.addPt(a.x + len, a.y, 0);
    if (!BIOME.barcelona.props.wall) this.decor.push({ kind: 'mosaicWall', x: a.x + 20, x1: a.x + len - 20, seed: c.rng() }); // the drawn mosaic band (the delivered wall reaches the snow itself)
    const xa = a.x + 70; const xb = a.x + len - 60; const path = this.rail(xa, xb, 34, 'mosaic');
    this.heartsOnPath(path, 56, 34);
    this.maybeItem(xb + 30, this.ry(xb + 30) - 64, { act: 'rail', at: xa, line: 'end of the mosaic bench' }, 0.4); this.wallRail = path;
  } else this.heartArc(p0.x + 40, this.last().x - 40, 2 * n + 1, 46, 40);
  this.straight(240, 0.2);
  this.clearUntil = Math.max(this.clearUntil, this.last().x + c.v * 0.3);
  if (withWall && this.wallRail) { this.railEndZone(c, this.wallRail, 0.24); this.wallRail = null; }
};
const RAIL_STYLE = { birch: 'log', vienna: 'iron', gorge: 'wood', barcelona: 'mosaic' };
World.prototype.pickItem = function () {
  if (ITEM_KINDS.includes(DBG.upgradeKind)) return DBG.upgradeKind;
  return ITEM_KINDS[(this.rng() * ITEM_KINDS.length) | 0];
};
// upgrades sit on risky lines; `act` tells the autopilot how to reach them
World.prototype.maybeItem = function (x, y, hint, chance) {
  const rate = (Number(DBG.upgradeRate) > 0 ? Number(DBG.upgradeRate) : 1) * 1.1; // (round 17) +10 %: the challenges carry fewer pick-ups than the patterns they replaced; this keeps ~2.7 a minute, as in round 16
  if (this.rng() > (chance || 0.45) * rate) return null;
  const it = { x, y, kind: this.pickItem(), taken: false, line: hint ? hint.line : '' };
  this.items.push(it);
  if (hint && hint.act) this.hints.push({ type: 'item', x: hint.at, x1: x + 60, act: hint.act, item: it });
  return it;
};

/* ---------------- forced features ---------------- */
// obstacles, each a reaction time after the last landing zone and followed by its own landing zone
World.prototype.pObstacles = function (c, kind, n, h0, h1, w0, w1) {
  for (let i = 0; i < n; i++) {
    const level = MANMADE.has(kind); const slope = level ? 0 : 0.13 + c.rng() * 0.08; // gentle: a jump comes down within ~0.85 s
    const ox = this.forcedX(c, c.v * 0.5 + 260); // the take-off (~0.3 s before) is on the steady approach slope, past any transition
    const h = Math.min(level ? HAZ_CAP.manmade : HAZ_CAP.natural, lerp(h0, h1, c.rng()) * (1 + 0.2 * c.dd) * 1.1); // capped: a plain jump clears it
    const w = lerp(w0, w1, c.rng()) * (1 + 0.1 * c.dd); // a little bigger later
    if (level) { this.runTo(ox - c.v * 0.5 - 120, this.flatter(0.24)); this.run(80, 0.06); const p = this.last(); // the take-off happens on the level plaza too
      this.runTo(ox + 260, 0.02); this.decor.push({ kind: 'plaza', x: p.x, x1: this.last().x, y: p.y, seed: c.rng() }); }
    else this.runTo(ox + 200, this.flatter(slope));
    this.obstacle(ox, kind, h, w);
    this.heartArc(ox - 160, ox + 190, 5, 70 + h, 40);
    // landing zone: past where a fast rider lands after a full jump released early (0.37 s before the front edge)
    this.runTo(ox + c.v * 1.3, level ? 0.16 : this.flatter(slope));
    this.clearUntil = Math.max(ox + w / 2 + c.v * 0.4, this.jumpLand(c, ox - w / 2 - c.v * 0.33, 0.16) + c.v * (0.07 + ZONE_SPARE)); // tap ~0.3 s before the front edge
    this.runTo(this.clearUntil, level ? 0.16 : this.flatter(slope));
  }
};
// a close pair cleared by one good jump (harder)
World.prototype.pPair = function (c, kind, h, w) {
  const ox = this.forcedX(c, c.v * 0.5 + 260); const gap = 100 + c.rng() * 40;
  this.runTo(ox + gap + 200, this.flatter(0.16));
  this.obstacle(ox, kind, h, w); const o2 = this.obstacle(ox + gap, kind, h * 0.9, w); o2.hz.paired = true; // cleared by the same jump
  this.heartArc(ox - 130, ox + gap + 170, 6, 90 + h, 40);
  this.runTo(ox + gap + c.v * 1.3, 0.16);
  this.clearUntil = Math.max(ox + gap + w / 2 + c.v * 0.45, this.jumpLand(c, ox - w / 2 - c.v * 0.33, 0.16) + c.v * (0.1 + ZONE_SPARE));
  this.runTo(this.clearUntil, 0.16);
};
// a gorge with a flat lip; the landing is a touch higher so it always needs a jump,
// and narrow enough for a jump at the slowest expected speed
World.prototype.pGap = function (c, kind, o) {
  o = o || {};
  const lipSlope = o.lipSlope != null ? o.lipSlope : 0.06; const rise = Math.max(GAP_RISE, o.rise != null ? o.rise : 10);
  const lipX = this.forcedX(c, o.approach || 320);
  if (!o.noApproach) { this.runTo(lipX - 200, this.flatter(0.24)); this.runTo(lipX, Math.min(lipSlope, this.last().m != null ? Math.max(this.last().m, -0.1) : lipSlope)); }
  const wid = gapWidth(lerp(o.w0 || 200, o.w1 || 300, c.rng()) * (1 + 0.2 * c.dd + 1.4 * c.l), c.vLow, c.v, lipSlope, rise); // a plain jump from up to 0.30 s early clears it
  const lip = this.last();
  const g = this.gap(kind, wid, -rise, { landSlope: o.landSlope != null ? o.landSlope : 0.14, depth: o.depth || 240, act: o.act || 'jump', extra: o.extra });
  this.straight(c.v * 0.8, 0.15);
  if (!o.noHearts) {
    this.arcHearts(lip.x, lip.y - 2, c.vr, 0, 6, 0.1, { plain: true }); // along a plain jump from the lip
  }
  if (o.item) this.maybeItem((lip.x + g.x1) / 2, lip.y - 150, { act: 'full', at: lip.x, line: 'over a gap' }, o.itemChance);
  this.clearUntil = Math.max(g.x1 + c.v * 0.3, this.jumpLand(c, lip.x + 20, 0.15) + c.v * (0.14 + PHYS.coyote + ZONE_SPARE)); // a jump from the lip, or up to the coyote time past it
  return g;
};
// a rail on the approach that ends right at a gorge lip: grind it, then drop off the end over the gorge (jump)
World.prototype.pRailGorge = function (c, kind, o, from) {
  o = Object.assign({}, o || {}); const lipX = this.forcedX(c, 700);
  const xa = Math.max(from != null ? from : this.clearUntil + 40, lipX - 1100, this.last().x + 60);
  this.runTo(lipX - 200, this.flatter(0.26)); this.runTo(lipX, o.lipSlope != null ? o.lipSlope : 0.06);
  const p = this.rail(xa, lipX - 4, 30, 'slopeRail', { style: RAIL_STYLE[this.cur.id] || 'iron' }); this.heartsOnPath(p, 56, 34);
  o.noApproach = true; const g = this.pGap(c, kind, o);
  p.endHaz = g.hz; // the autopilot jumps off the rail end
  // a jump from the rail end starts 30 px higher than one from the lip: its landing sets the zone
  const lv = this.launchV(lipX - 4, c.v, PHYS.jumpV); let f = this.flight(lipX - 4, this.ry(lipX - 4) - 31, lv.vx, lv.vy); let guard = 0;
  while (f.open && guard++ < 6) { this.straight(500, 0.15); f = this.flight(lipX - 4, this.ry(lipX - 4) - 31, lv.vx, lv.vy); }
  this.clearUntil = Math.max(this.clearUntil, f.x + c.v * 0.14);
  return g;
};

/* ---------------- big air (every ~10-15 s): several rider heights up, 1.5-3 s in the air ---------------- */
// a launch ramp: dip, steep lip, then a long clean landing slope
// big-air landings: a slope this steep keeps the air time <= ~1.9 s at the fastest expected speed (landing not far below
// the take-off; round 9: shortened drops instead of zooming further out)
const BIG_LAND = 0.55;
World.prototype.pBigKicker = function (c, railFirst) {
  this.optStart(c, 0.3);
  if (railFirst) { // a rail that ends in the kicker
    const p0 = this.last(); const len = 520 + c.rng() * 240; this.straight(len + 120, 0.3);
    const rp = this.rail(p0.x + 60, p0.x + 60 + len, 30, 'slopeRail', { style: RAIL_STYLE[this.cur.id] || 'iron' }); this.heartsOnPath(rp, 56, 34);
  }
  const k = this.kickerRamp(c, -0.7 - c.rng() * 0.15, 50 + c.rng() * 25, 150, BIG_LAND); this.straight(900, BIG_LAND);
  return this.bigLanding(c, k.lipX, k.lipY, 'big kicker');
};
// a cliff launch: a small kick at the edge of a cliff, a long drop to a steep landing
World.prototype.pCliffLaunch = function (c) {
  this.optStart(c, 0.2); this.straight(260, 0.14);
  const p = this.last(); const lipX = p.x + 160; const lipY = p.y - 12; this.addPt(lipX, lipY, -0.32);
  const drop = 300 + c.rng() * 140; this.addPt(lipX + 40, lipY + drop * 0.45, 1.0); this.addPt(lipX + 420, lipY + drop, BIG_LAND + 0.05);
  this.gaps.push({ x0: lipX, x1: lipX + 40, lip: true, lipY, landY: lipY + drop * 0.45, kind: 'kick', depth: 900 });
  this.decor.push({ x: lipX, kind: 'cliffEdge', y: lipY, drop, dx: 420 });
  this.straight(900, BIG_LAND);
  return this.bigLanding(c, lipX, lipY, 'cliff');
};
// a long step-down: a flat edge and a big drop
World.prototype.pBigStep = function (c) {
  this.optStart(c, 0.2); this.straight(320, 0.08); const lip = this.last(); const drop = 320 + c.rng() * 160;
  this.addPt(lip.x + 40, lip.y + drop * 0.4, 1.0); this.addPt(lip.x + 380, lip.y + drop, BIG_LAND + 0.05);
  this.gaps.push({ x0: lip.x, x1: lip.x + 40, lip: true, lipY: lip.y, landY: lip.y + drop * 0.4, kind: 'kick', depth: 900 });
  this.decor.push({ x: lip.x, kind: 'cliffEdge', y: lip.y, drop, dx: 380 });
  this.straight(900, BIG_LAND);
  return this.bigLanding(c, lip.x, lip.y, 'step-down');
};
// a gorge jump from a raised lip (and, with `knuckle`, ramp-to-ramp: the far side is a landing ramp at lip height).
// The lip carries even the slowest rider across: no input needed, the gorge is scenery under a big air.
World.prototype.pGorgeLaunch = function (c, kind, knuckle) {
  // a gorge behind a raised lip: jump at the lip (forced) for a big, wide air; rolling off drops into the gorge.
  // The far side is level with the lip (`knuckle`: a landing ramp), so only a jump clears it.
  const lipX = this.forcedX(c, 900);
  this.runTo(lipX - 560, this.flatter(0.28)); const p = this.last(); this.addPt(p.x + 280, p.y + 280 * 0.2);
  const lipY = this.last().y - 40; const ls = -0.55 - c.rng() * 0.15; this.addPt(lipX, lipY, ls);
  const th = Math.atan(ls); const jvL = PHYS.jumpV * jumpScale(c.vLow); const vx = c.vLow * Math.cos(th) + Math.sin(th) * jvL * 0.6; const vy = Math.max(-PHYS.vyMax, c.vLow * Math.sin(th) - Math.cos(th) * jvL);
  let x = lipX; let y = lipY; let vy2 = vy; const drop = knuckle ? 0 : 30; // widest gorge a plain jump at the speed floor clears, with slack
  for (let i = 0; i < 900 && !(vy2 > 0 && y > lipY + drop); i++) { vy2 += G0 / 120; x += vx / 120; y += vy2 / 120; }
  const roll = c.v * Math.sqrt(2 * (drop + PHYS.wallTol) / G0) + 60; // rolling off without a jump falls short of this
  const wid = clamp((x - lipX) * 0.75, roll, Math.max(roll, (x - lipX) * 0.9));
  const g = this.gap(kind, wid, drop, { landSlope: BIG_LAND, depth: 600, act: 'jump' });
  this.straight(1400, BIG_LAND);
  return this.bigLanding(c, lipX, lipY, knuckle ? 'transfer' : 'gorge jump', g);
};
// shared: hearts along the typical arc, a launch hint (the autopilot jumps at the lip for bigger air), an upgrade at
// the apex sometimes, a landing zone for the furthest landing (fast rider with a full jump), the run-out
World.prototype.bigLanding = function (c, lipX, lipY, name) {
  const f = this.launchZone(c, lipX, lipY, PHYS.jumpV, BIG_LAND, 0.12);
  const lv = this.arcHearts(lipX, lipY - 6, c.vr, 0, 12, 0.13);
  this.arcItem(lipX, lipY, lv.vx, lv.vy, 0.2); this.camFeat(lipX, lipY, c.v, f.x, f.y, name);
  this.run(200, 0.55);
  this.lastBigX = lipX; this.bigs = (this.bigs || 0) + 1; (this.bigLog || (this.bigLog = [])).length < 2000 && this.bigLog.push(Math.round(lipX));
  return { lipX, lipY, name, landX: f.x };
};

/* ---------------- set pieces ---------------- */
// a ride path over a gap (log bridge, natural arch, rock bridge): roll on at the lip
World.prototype.pSpan = function (c, kind, wid, arc, gapKind) {
  this.optStart(c, 0.2); this.straight(300, 0.1);
  const lip = this.last();
  const g = this.gap(gapKind, wid, 0, { landSlope: 0.25, depth: gapKind === 'stream' ? 160 : 520, noHazard: true });
  const pts = []; const n = Math.round((wid + 24) / 10);
  for (let i = 0; i <= n; i++) { const t = i / n; const x = lerp(lip.x - 12, g.x1 + 12, t); const sn = Math.sin(Math.PI * t); pts.push({ x, y: lip.y + 3 + (g.landY - lip.y) * t - arc * sn * sn }); }
  const path = this.span(pts, kind, { gap: g }); g.span = path;
  this.heartsOnPath(path, 60, 34);
  this.maybeItem(g.x1 + 20, g.landY - 50, { line: 'end of the ' + kind }, 0.5);
  this.straight(c.v * 0.6, 0.26);
  this.clearUntil = g.x1 + c.v * 0.6; this.railEndZone(c, path, 0.26);
  return path;
};
// a terrace: the slope runs onto a short level platform held by a retaining wall, flush on the uphill side,
// a wall face and a drop at the downhill end (a little air when leaving). Rideables stand on it in one line.
// (round 26) wallDrop: the end of a built terrace. The snow comes down an almost upright face right under the edge
// (WALL_FACE px wide, hidden by the wall's end pier) and then runs out to the same landing point as before. All of it
// lies inside the 'kick' gap, where there is no ground for the rider, so the ride is as it was; only the picture
// differs (before, the hillside bulged out 44 px beyond the wall's upright end)
const WALL_FACE = 8;
World.prototype.wallDrop = function (ex, y, drop, m) { this.addPt(ex + WALL_FACE, y + drop - (44 - WALL_FACE) * m, m); return this.addPt(ex + 44, y + drop, m); };
World.prototype.terrace = function (c, style, items, lamps) {
  this.optStart(c, 0.2); this.straight(200, 0.2); this.run(110, 0.0);
  const a = this.last(); let len = 150; for (const it of items) len += it.len + 34; len += 70;
  const b = this.addPt(a.x + len, a.y, 0);
  const drop = 80 + c.rng() * 50; const ex = b.x;
  this.wallDrop(ex, b.y, drop, 0.55);
  this.gaps.push({ x0: ex, x1: ex + 44, lipY: b.y, landY: b.y + drop, kind: 'kick', depth: 900 });
  this.decor.push({ kind: 'terrace', style, x: a.x, x1: ex, y: a.y, drop, seed: c.rng() });
  let x = a.x + 150; const paths = [];
  for (const it of items) { const path = this.rail(x, x + it.len, it.lift, it.kind, it.extra); paths.push(path); x += it.len + 34; }
  const gid = ++this.groupId; // one flowing line of hearts above the whole run of rideables
  for (let hx = a.x + 170; hx < x - 40; hx += 56) { const pth = paths.find((q) => hx >= q.bx0 && hx <= q.bx1); this.hearts.push({ x: hx, absY: (pth ? pth.yAtX(hx) : a.y - 40) - 36, kind: 'abs', g: gid, taken: false }); }
  if (lamps) for (let lx = a.x + 90; lx < ex - 60; lx += 480 + c.rng() * 160) if (this.decorClear(lx, 'lamp', true)) this.decor.push({ kind: 'lamp', x: lx, h: 0.8 + c.rng() * 0.3, seed: c.rng(), back: true });
  const last = paths[paths.length - 1];
  this.maybeItem(last.bx1 + 20, a.y - last.lift - 34, { act: 'rail', at: paths[0].bx0, line: 'end of the ' + last.kind }, 0.5);
  this.straight(700, 0.5);
  this.launchZone(c, ex, b.y, PHYS.jumpV, 0.5); this.railEndZone(c, last, 0.5); // (round 18) a full jump off the terrace edge or the last rail
  return { x0: a.x, x1: ex, y: a.y };
};
const TERRACES = {
  zurich: (w, c) => w.terrace(c, 'stone', [{ kind: 'bench', len: 88 * 2, lift: 66 }, { kind: 'bench', len: 88, lift: 66 }, { kind: 'railing', len: 380 + c.rng() * 200, lift: 38 }], true),
  vienna: (w, c) => w.terrace(c, 'balustrade', [{ kind: 'balustrade', len: 420 + c.rng() * 260, lift: 40 }], false),
  oslo: (w, c) => w.terrace(c, 'quay', [{ kind: BIOME.oslo.props.bench ? 'bench' : 'gunwale', len: 300 + c.rng() * 160, lift: 34 }], false), // the harbour bench: its seat top is the grind line
  barcelona: (w, c) => w.terrace(c, 'mosaic', [{ kind: 'mosaic', len: 460 + c.rng() * 200, lift: 34, extra: { wave: !BIOME.barcelona.props.wall } }], false), // the delivered wall has a level top: no wave
  birch: (w, c) => w.terrace(c, 'logdeck', [{ kind: 'log', len: 300 + c.rng() * 160, lift: 24 }], false)
};
// a line: steps in order; each forced step places itself a reaction time after the previous landing zone
// (a big-air feature is slotted in mid-line when one is overdue, so they never come more than ~12 s apart)
World.prototype.pChain = function (c, steps) {
  steps.forEach((st) => {
    // the speed schedule keeps rising along a long line: each step is spaced for the speeds where it is built (round 9:
    // a line spaced for its start speed left late landings too close to the next hazard)
    const c2 = this.ctx(Math.max(this.last().x, this.clearUntil)); c.v = Math.max(c.v, c2.v); c.vr = Math.max(c.vr, c2.vr); c.vLow = Math.max(c.vLow, c2.vLow); c.lead = Math.max(c.lead, c2.lead);
    if (!DBG.patterns && this.last().x - this.lastBigX > c.vr * 8) { const A = (PATTERNS[this.cur.id] || PATTERNS.zurich).A; A[(c.rng() * A.length) | 0].f(this, c); }
    st(this, c);
  });
};
World.prototype.pThinIce = function (c, item) {
  const x0 = this.forcedX(c, 600); this.runTo(x0 - 220, 0.34); this.run(220, 0.05);
  const L = 480 + c.rng() * 260 + c.d * 260;
  const g = this.gap('thinice', L, -L * 0.03, { covered: true, landSlope: 0.03, depth: 260, act: 'speed', extra: { t: 0, broken: false, vNeed: (vMinAt(this.last().x) + 170) * (Number(DBG.iceNeed) > 0 ? Number(DBG.iceNeed) : 1) } });
  g.len = L;
  this.heartLine(g.x0 + 60, Math.floor(L / 70), 70, 30);
  if (item) this.maybeItem(g.x1 - 60, g.lipY + L * 0.03 - 34, { act: 'speed', at: g.x0, line: 'across thin ice' }, 0.5);
  this.straight(c.v * 0.6, 0.24);
  this.clearUntil = Math.max(g.x1 + c.v * 0.5, this.jumpLand(c, g.x1 - 30, 0.2) + c.v * 0.12); // tucked riders release into a jump at the end
};
// geysers (round 16, the volcanic coast's challenge): each erupts on a visible rhythm (it bubbles and spurts for
// GEYSER_TELL s first); riding over one while it erupts throws the rider sky-high, over a resting one nothing happens.
// They stand about where a launched rider comes down, each phased to erupt when a rider launched by the one before
// gets there, so a lucky or well-read start chains them (the bonus grows per geyser)
const GEYSER = { period: 2.6, tell: 0.8, h: 330, vy: 1030 };
World.prototype.pVents = function (c) {
  const hard = hardAt(this, c); if (!DBG.patterns && this.last().x - this.lastBigX > c.vr * 2.5) this.pBigKicker(c, false); // (round 18) a long geyser field missed from its first eruption has no big air in it: a big kicker leads in
  this.optStart(c, 0.14); this.straight(200, 0.14); const p = this.last(); const n = hard ? 5 : 3 + ((c.rng() * 2) | 0);
  const lv = { vx: Math.max(420, c.vr), vy: -GEYSER.vy }; const air = (2 * GEYSER.vy) / G0 + 0.12; const sp = clamp(lv.vx * air + c.vr * 0.35, 1100, 2100); // a launch comes down a little before the next one
  this.straight(n * sp + 900, 0.16);
  const on = hard ? 0.62 : lerp(1.15, 0.9, c.d); let ph = c.rng() * GEYSER.period; // hard: short eruptions, five geysers
  for (let i = 0; i < n; i++) {
    const x = p.x + 300 + i * sp;
    this.vents.push({ x, period: GEYSER.period, on, phase: ph, lifted: false, hard });
    this.ballisticHearts(x, this.ry(x), lv.vx, lv.vy, 8, 0.12);
    ph = ((ph - sp / lv.vx) % GEYSER.period + GEYSER.period) % GEYSER.period; // the next one erupts as a launched rider arrives
  }
  const xl = p.x + 300 + (n - 1) * sp; let f = this.flight(xl, this.ry(xl) - 2, c.v, lv.vy); let guard = 0;
  while (f.open && guard++ < 6) { this.straight(700, 0.3); f = this.flight(xl, this.ry(xl) - 2, c.v, lv.vy); }
  this.clearUntil = Math.max(this.last().x, f.x + c.v * 0.3); this.runTo(this.clearUntil, 0.3);
  { const x0 = p.x + 300; const gy0 = this.ry(x0); this.camF.push({ xl: x0, xb: f.x, top: Math.min(gy0, this.ry(xl)) - GEYSER.vy * GEYSER.vy / (2 * G0) - 60, bot: f.y, kind: 'geysers' }); } // the camera frames the field from its approach on
  this.challenge('geysers', p.x + 300, hard); // (round 18) not counted as the scene's big air: a missed eruption is no air, so the next big air comes due right after
};
World.prototype.pOpera = function (c) {
  this.optStart(c, 0.22); this.straight(500, 0.22); const p = this.last();
  const v = 1000; this.boosts.push({ x0: p.x - 360, x1: p.x + 505, v, exact: true });
  const top = this.addPt(p.x + 520, p.y - 520 * 0.32, -0.34);
  this.decor.push({ kind: 'opera', x: p.x - 40, x1: top.x, y0: p.y, y1: top.y });
  const g = this.gap('harbour', 470, 130, { landSlope: 0.32, depth: 400, act: 'jump' }); // jump off the roof edge (forced)
  const a = Math.atan(-0.34); this.ballisticHearts(top.x, top.y, v * Math.cos(a), v * Math.sin(a), 7, 0.1);
  const jvO = PHYS.jumpV * jumpScale(v); const vj = { vx: v * Math.cos(a) + Math.sin(a) * jvO * 0.6, vy: v * Math.sin(a) - Math.cos(a) * jvO };
  const ta = -vj.vy / G0; this.maybeItem(top.x + vj.vx * ta, top.y + vj.vy * ta + 0.5 * G0 * ta * ta - 20, { act: 'jump', at: top.x - 20, line: 'over the harbour' }, 0.6);
  this.straight(c.v * 1.2, 0.3);
  this.clearUntil = g.x1 + c.v; { const fo = this.flight(top.x, top.y - 1, vj.vx, vj.vy); this.camF.push({ xl: top.x, xb: fo.x, top: top.y - vj.vy * vj.vy / (2 * G0), bot: fo.y, kind: 'opera' }); }
};
World.prototype.pAurora = function (c) {
  const k = this.pKicker(c, false);
  const xa = Math.max(k.landVr - 200, k.lipX + 170); const len = 760 + c.rng() * 220; const base = this.ry(xa) - 30; const sl = this.slope(xa); const pts = [];
  for (let x = 0; x <= len; x += 10) pts.push({ x: xa + x, y: base + x * Math.min(0.3, sl) + Math.sin(x / 120) * 18 });
  const L = this.last(); if (L.x < xa + len + 400) this.straight(xa + len + 400 - L.x, 0.3);
  const path = this.span(pts, 'aurora', { hue: c.rng() }); this.heartsOnPath(path, 64, 34);
  this.maybeItem(xa + len + 30, base + len * 0.2 - 40, { line: 'end of the aurora' }, 0.5);
  this.clearUntil = Math.max(this.clearUntil, xa + len + c.v * 0.6); this.railEndZone(c, path, 0.3);
};
/* ---------------- round 16: a challenge of its own per scene ----------------
 * Every one is optional (missing it never costs more than the bonus), needs at most plain taps, and its landing zone is
 * simulated for a fast rider's full jump, like every other feature. world.chal logs them (census), world.tips holds the
 * one-line hint shown the first time a browser meets each. */
// how far a jump from a level rideable at speed sp carries before coming down dy px lower (negative: higher)
const hopDist = (sp, dy) => { const vy = PHYS.jumpV * jumpScale(sp); const d = vy * vy + 2 * G0 * (dy || 0); return sp * (vy + Math.sqrt(Math.max(0, d))) / G0; };
const CHAL_TIPS = {
  geysers: 'Geysers: ride over one while it erupts and it throws you sky-high. Watch it bubble first.',
  benchHop: 'Bench hop: grind a bench, jump at its end, land on the next. The bonus grows.',
  doubleFlight: 'Double flight: grind the handrail, jump the landing, grind the next one.',
  ropeBridge: 'Rope bridge: jump at its far end and the rope springs you up.',
  boatHop: 'Boat hop: jump from deck to deck across the frozen harbour.',
  crystalSpring: 'Crystal spring: jump on the glowing crystal pad to reach the high ice ledge.',
  sandstoneSpring: 'Sandstone spring: jump on the marked slab to reach the high rock ledge.',
  auroraGates: 'Aurora gates: race (hold Space / the screen) and pass each gate fast enough to light it.',
  slalomGates: 'Slalom gates: race (hold Space / the screen) and pass each marker fast enough to light it.',
  gardenGates: 'Garden gates: race (hold Space / the screen) and pass each hedge arch fast enough to light it.',
  logRamps: 'Log ramps: ride up a leaning log, jump at its top onto the next one.',
  mosaicSnake: 'Mosaic snake: hop along the mosaic benches, up and down.',
  basaltHop: 'Basalt columns: hop from column top to column top.'
};
// round 17: the harder form of a challenge comes in as the run gets longer (debug.hard forces it on or off)
const hardAt = (w, c) => (DBG.hard === true ? true : DBG.hard === false ? false : c.d > 0.4 && w.rng() < clamp((c.d - 0.35) / 0.45, 0, 1));
World.prototype.challenge = function (id, x, hard) { this.cur.chalDone = true; if (this.lastBigX >= x - 200) (this.bigLog || (this.bigLog = [])).push(Math.round(this.lastBigX)); this.cur.lastChal = id; if (this.chal.length < 400) this.chal.push([Math.round(x), id, hard ? 1 : 0]); this.tips.push({ x, id, text: CHAL_TIPS[id] || '' }); };
// a rideable of a hop chain: its end is a take-off (the autopilot jumps there), catching the next one by a jump scores
World.prototype.hopRail = function (xa, xb, lift, kind, hop, extra) { const p = this.rail(xa, xb, lift, kind, extra); p.endJump = true; p.hop = hop; return p; };
// the landing zone of a full jump (fast rider) off a rideable at (x, y) along angle th; extends the terrain if needed
World.prototype.jumpZoneFrom = function (c, x, y, th, slope, jvMul) {
  const jv = PHYS.jumpV * jumpScale(c.v) * (jvMul || 1); const fly = () => this.flight(x, y, c.v * Math.cos(th) + Math.sin(th) * jv * 0.6, Math.max(-PHYS.vyMax, c.v * Math.sin(th) - Math.cos(th) * jv));
  let f = fly(); let guard = 0; while (f.open && guard++ < 8) { this.straight(700, slope || 0.45); f = fly(); }
  this.clearUntil = Math.max(this.clearUntil, f.x + c.v * (PHYS.coyote + ZONE_SPARE + 0.06)); this.runTo(this.clearUntil + 60, slope || 0.45);
  return f;
};
// (round 18) a player may jump off the end of any rideable: its landing zone covers a full jump from the end at the fast
// design speed (before, plain rails only reserved room for rolling off the end; a jump there could land on the next hazard)
World.prototype.railEndZone = function (c, p, slope) { const e = p.pts[p.pts.length - 1]; const e0 = p.pts[Math.max(0, p.pts.length - 3)]; return this.jumpZoneFrom(c, e.x + p.ox, e.y - 1, Math.atan2(e.y - e0.y, e.x - e0.x), slope); };
// Zurich, bench hop: three or four benches in a row on a level promenade terrace, spaced so that a jump off one bench's
// end comes down on the next (grind, hop, grind); each bench caught by a hop scores more than the last
World.prototype.pBenchHop = function (c) {
  this.optStart(c, 0.2); this.straight(200, 0.2); this.run(110, 0);
  const hard = hardAt(this, c); const a = this.last(); const n = hard ? 5 : 3 + (c.d > 0.35 || c.rng() < 0.35 ? 1 : 0); const lift = 66; const len = 88 * (hard ? 2 : 3); // hard: five shorter benches
  const sp = clamp(this.lipSpeed(a.x) * 0.97, c.vLow * 1.05, c.v * 0.92); const D = hopDist(sp, 0); const g = ++this.groupId; const xs = [];
  let x = a.x + 160; for (let i = 0; i < n; i++) { xs.push(x); x += len + Math.max(240, D - len * 0.42); }
  const ex = xs[n - 1] + len + 150; const b = this.addPt(ex, a.y, 0);
  const drop = 80 + c.rng() * 50; this.wallDrop(ex, b.y, drop, 0.55);
  this.gaps.push({ x0: ex, x1: ex + 44, lipY: b.y, landY: b.y + drop, kind: 'kick', depth: 900 });
  this.decor.push({ kind: 'terrace', style: 'stone', x: a.x, x1: ex, y: a.y, drop, seed: c.rng() });
  xs.forEach((xa, i) => { const p = this.hopRail(xa, xa + len, lift, 'bench', { g, i, n, id: 'benchHop', name: hard ? 'Pro bench hop' : 'Bench hop', hard }); this.heartsOnPath(p, 56, 34);
    if (i < n - 1) this.ballisticHearts(xa + len, a.y - lift, sp, -PHYS.jumpV * jumpScale(sp), 5, 0.12); });
  for (let lx = a.x + 90; lx < ex - 60; lx += 520 + c.rng() * 160) if (this.decorClear(lx, 'lamp', true)) this.decor.push({ kind: 'lamp', x: lx, h: 0.8 + c.rng() * 0.3, seed: c.rng(), back: true });
  this.maybeItem(xs[n - 1] + len + 20, a.y - lift - 34, { act: 'rail', at: xs[0], line: 'end of the bench row' }, 0.4);
  this.straight(700, 0.5); this.launchZone(c, ex, b.y, PHYS.jumpV, 0.5);
  this.jumpZoneFrom(c, xs[n - 1] + len, a.y - lift - 1, 0, 0.5);
  this.challenge('benchHop', a.x, hard);
};
// Oslo, boat hop: sailboats frozen into the harbour ice, their short level decks (the hull rim is the ride line) spaced a
// hop apart; a quick tap at each deck's end carries the rider to the next. Missing one lands on the ice
const BOAT_ART = [{ deck: 0.784, w: 422, h: 541 }, { deck: 0.769, w: 282, h: 372 }]; // the hull rim's height in the drawing (from its top), crop size
World.prototype.pBoatHop = function (c) {
  this.optStart(c, 0.18); this.straight(220, 0.16); this.run(110, 0);
  const hard = hardAt(this, c); const a = this.last(); const n = hard ? 5 : 3 + (c.rng() < 0.4 + c.d * 0.4 ? 1 : 0); const g = ++this.groupId; const sp = clamp(this.lipSpeed(a.x) * 0.97, c.vLow * 1.05, c.v * 0.92);
  const boats = []; let x = a.x + 220; let prevLift = 0;
  for (let i = 0; i < n; i++) {
    const kind = i % 2 === 0 ? 0 : 1; const A = BOAT_ART[kind]; const len = (kind === 0 ? 250 + c.rng() * 30 : 205 + c.rng() * 25) * (hard ? 0.78 : 1); // hard: shorter decks
    const wd = len / 0.94; const hd = wd * A.h / A.w; const lift = Math.round((1 - A.deck) * hd - 8);
    if (i > 0) x += Math.max(220, hopDist(sp, lift - prevLift) - len * 0.45); // a hop off the last deck lands just before this deck's middle
    boats.push({ x, len, lift, kind, wd, hd }); x += len; prevLift = lift;
  }
  const ex = x + 260; this.addPt(ex, a.y, 0);
  this.decor.push({ kind: 'harbourIce', x: a.x, x1: ex, y: a.y, seed: c.rng() });
  boats.forEach((q, i) => { const p = this.hopRail(q.x, q.x + q.len, q.lift, 'deck', { g, i, n, id: 'boatHop', name: hard ? 'Pro boat hop' : 'Boat hop', hard }, { boat: q.kind, wd: q.wd, hd: q.hd, preTerrain: true }); this.heartsOnPath(p, 60, 34);
    if (i < n - 1) this.ballisticHearts(q.x + q.len, a.y - q.lift, sp, -PHYS.jumpV * jumpScale(sp), 5, 0.12); });
  const L = boats[n - 1]; this.maybeItem(L.x + L.len + 30, a.y - L.lift - 40, { act: 'rail', at: boats[0].x, line: 'last boat' }, 0.4);
  this.straight(500, 0.24); this.jumpZoneFrom(c, L.x + L.len, a.y - L.lift - 1, 0, 0.3);
  this.challenge('boatHop', a.x, hard);
};
// Vienna, double flight: two flights of garden steps (snow-covered) with an iron handrail down each and a level landing
// between them; the first handrail ends in a short level run over the landing, a jump there carries the rider onto the
// second handrail's level start (grind, hop, grind); the bottom of the second flight is the drop-off
World.prototype.pDoubleFlight = function (c) {
  this.optStart(c, 0.18); this.straight(200, 0.16); this.run(140, 0.02);
  const hard = hardAt(this, c); const top = this.last(); const F = (hard ? 620 : 440) + c.rng() * 120; const st = 0.5; const lift = 34; const g = ++this.groupId;
  this.straight(F, st); const f1 = this.last(); this.run(110, 0); // the foot of the flight eases out onto the level landing
  const sp = clamp(Math.min(c.v, this.lipSpeed(top.x) + 150), c.vLow * 1.1, c.v); const D0 = hopDist(sp * 0.85, 0); const D1 = hopDist(c.v, 0);
  const yl = this.last().y; const xe1 = this.last().x + 70; const land = this.addPt(xe1 + D1 + 140, yl, 0); this.straight(F, st); const f2 = this.last(); this.straight(500, 0.32);
  this.decor.push({ kind: 'stairs', x: top.x, x1: f1.x, seed: c.rng() }, { kind: 'stairs', x: land.x, x1: f2.x, seed: c.rng() });
  const pts1 = []; for (let xx = top.x + 30; xx <= xe1; xx += 10) pts1.push({ x: xx, y: Math.min(this.ry(xx), yl) - lift });
  const x2 = xe1 + Math.max(160, D0 - 90); /* the second handrail's level start: from a slow rider's hop to past a fast rider's */ const pts2 = []; for (let xx = x2; xx <= f2.x - 30; xx += 10) pts2.push({ x: xx, y: Math.max(this.ry(xx), yl) - lift });
  const nn = hard ? 3 : 2; const mk = (pts, i) => { const p = new Path('slopeRail', 'ride', pts, { style: 'stone', lift, endJump: true, hop: { g, i, n: nn, id: 'doubleFlight', name: hard ? 'Pro double flight' : 'Double flight', hard } }); this.paths.push(p); this.hints.push({ type: 'rail', x: p.bx0, x1: p.bx1, p }); this.heartsOnPath(p, 56, 34); return p; };
  mk(pts1, 0); let p2;
  if (hard) { // hard: the second handrail is broken half way down the flight; a hop clears the break (grind, hop, grind, hop, grind)
    const m = Math.max(4, Math.round(((land.x + f2.x) / 2 - x2) / 10)); const brk = 14; /* 140 px break half way down the second flight */ mk(pts2.slice(0, m), 1); p2 = mk(pts2.slice(m + brk), 2);
  } else p2 = mk(pts2, 1);
  this.ballisticHearts(xe1, yl - lift, sp, -PHYS.jumpV * jumpScale(sp), 6, 0.11);
  this.maybeItem(p2.bx1 + 30, this.ry(p2.bx1 + 30) - 60, { act: 'rail', at: top.x, line: 'foot of the steps' }, 0.35);
  const e = p2.pts[p2.pts.length - 1]; this.jumpZoneFrom(c, e.x, e.y - 1, Math.atan(st), 0.35);
  this.challenge('doubleFlight', top.x, hard);
};
// Red Rock Gorge, rope bridge: a plank bridge sags across a canyon (and sags further under the rider); its far end
// rises to the anchor and springs the rider up: a jump there is a big spring launch
World.prototype.pRopeBridge = function (c, second) {
  const hard = second ? false : hardAt(this, c);
  this.optStart(c, 0.2); this.straight(300, 0.1); const lip = this.last(); const wid = 620 + c.rng() * 160;
  const g = this.gap('canyon', wid, 8, { landSlope: 0.18, depth: 520, noHazard: true });
  const sag = 70 + c.rng() * 25; const x1 = lip.x - 12; const y1 = lip.y + 1; const x2 = g.x1 + 6; const y2 = this.ry(x2) - 2; /* both ends anchored on the lips, not in the snow */ const pts = []; const N = Math.round((x2 - x1) / 10);
  for (let i = 0; i <= N; i++) { const t = i / N; pts.push({ x: lerp(x1, x2, t), y: lerp(y1, y2, t) + 4 * sag * t * (1 - t) }); }
  const path = this.span(pts, 'rope', { gap: g, sag, endJump: true, spring: true, dip: 0, hard: hard || second }); g.span = path; this.heartsOnPath(path, 60, 34);
  // the spring arc: a jump off the rising end (the spring adds to it)
  const th = Math.atan((pts[N].y - pts[N - 2].y) / (pts[N].x - pts[N - 2].x)); const sp = c.vr; const jv = PHYS.jumpV * jumpScale(sp) * ROPE_SPRING;
  this.ballisticHearts(x2, y2 - 3, sp * Math.cos(th) + Math.sin(th) * jv * 0.6, Math.max(-PHYS.vyMax, sp * Math.sin(th) - Math.cos(th) * jv), 8, 0.11, true);
  this.straight(c.v * 0.6, 0.26);
  this.maybeItem(x2 + 40, y2 - 160, { act: 'jump', at: x2 - 40, line: 'over the rope bridge spring' }, 0.35);
  this.clearUntil = Math.max(this.clearUntil, g.x1 + c.v * 0.6); this.jumpZoneFrom(c, x2, y2 - 4, th, 0.3, ROPE_SPRING);
  if (!second) this.challenge('ropeBridge', lip.x, hard);
  if (hard) this.pRopeBridge(c, true); // hard: a second bridge right after the first one's landing (both springs pay double)
};
const ROPE_SPRING = 1.3; // a jump off the rope bridge's far end is this much stronger
/* ---------------- round 17: eight more challenges (three new mechanics, themed per scene) ---------------- */
// spring pads: a jump started on a pad is PAD_MUL stronger (the only way up to a high ledge); the low line rides under
const PAD_MUL = 1.5;
World.prototype.pSpringLedge = function (c, theme) {
  const hard = hardAt(this, c); const id = theme === 'crystal' ? 'crystalSpring' : 'sandstoneSpring';
  this.optStart(c, 0.16); this.straight(240, 0.15); const p0 = this.last(); const padLen = 300; this.straight(padLen + 140, 0.15);
  const padX0 = p0.x + 30; const padX1 = padX0 + padLen; const H0 = hard ? 195 : 170; const sp = clamp(this.lipSpeed(padX1), c.vLow * 1.05, c.v * 0.95);
  const yL = this.ry(padX1) - H0;
  // where a pad jump (released anywhere on the pad, at the slow to the fast expected speed) comes down through the ledge's height
  const cross = (xr, v) => { const th0 = Math.atan(this.slope(xr)); const j = PHYS.jumpV * jumpScale(v) * PAD_MUL; const ux = v * Math.cos(th0) + Math.sin(th0) * j * 0.6; let uy = Math.max(-PHYS.vyMax, v * Math.sin(th0) - Math.cos(th0) * j); let x = xr; let y = this.ry(xr) - 1; for (let i = 0; i < 480; i++) { uy += G0 / 120; x += ux / 120; y += uy / 120; if (uy > 0 && y >= yL) return x; } return x; };
  const lo = Math.max(c.vLow, sp * 0.85); const hi = Math.min(c.v, sp * 1.15);
  const xa = Math.max(padX1 + 160, cross(padX0 + 40, lo) - 90); const xb = Math.min(xa + 1150, cross(padX1, hi) + 90); const L = xb - xa;
  const xr = padX1 - 60; const th = Math.atan(this.slope(xr)); const jv = PHYS.jumpV * jumpScale(sp) * PAD_MUL; const vx = sp * Math.cos(th) + Math.sin(th) * jv * 0.6; const vy = Math.max(-PHYS.vyMax, sp * Math.sin(th) - Math.cos(th) * jv);
  // the ground steps down under the ledge, so the low line passes well below it
  this.runTo(padX1 + 60, 0.15); const s1 = this.last(); this.addPt(s1.x + 40, s1.y + 60, 1.0); this.addPt(s1.x + 300, s1.y + 160, 0.4); this.gaps.push({ x0: s1.x, x1: s1.x + 40, lipY: s1.y, landY: s1.y + 60, kind: 'kick', depth: 900 });
  this.runTo(xb + 500, 0.3);
  this.pads.push({ x0: padX0, x1: padX1, mul: PAD_MUL, theme, id });
  const g = ++this.groupId; const mk = (x0, x1, i, n) => { const pts = []; for (let xx = x0; xx <= x1; xx += 10) pts.push({ x: xx, y: yL }); const q = this.span(pts, 'ledge', { theme, ledge: true, hard, endJump: n > 1 && i < n - 1, hop: n > 1 ? { g, i, n, id, name: theme === 'crystal' ? 'Pro ice ledge' : 'Pro rock ledge', hard } : null }); this.hints.push({ type: 'rail', x: q.bx0, x1: q.bx1, p: q }); this.heartsOnPath(q, 64, 34); return q; };
  let xe = xb; if (hard) { const x2 = xb + Math.max(260, hopDist(Math.max(lo, sp * 0.95), 0) - 160); xe = x2 + 520; mk(xa, xb, 0, 2); mk(x2, xe, 1, 2); } else mk(xa, xb, 0, 1); // hard: higher, and a second shelf a hop further on (grind, hop, grind)
  if (hard) this.runTo(xe + 500, 0.3);
  for (const px of hard ? [xa + 40, xb - 40, xe - 480, xe - 40] : [xa + 40, (xa + xb) / 2, xb - 40]) this.decor.push({ kind: 'pillar', x: px, top: yL + 8, theme, seed: c.rng() });
  this.ballisticHearts(xr, this.ry(xr) - 1, vx, vy, 7, 0.1);
  this.jumpZoneFrom(c, xe, yL - 1, 0, 0.3); { const f = this.flight(xr, this.ry(xr) - 1, c.v * Math.cos(th) + Math.sin(th) * PHYS.jumpV * jumpScale(c.v) * PAD_MUL * 0.6, -PHYS.vyMax); this.clearUntil = Math.max(this.clearUntil, f.x + c.v * 0.25); this.runTo(this.clearUntil + 60, 0.3); } // a pad jump that misses the ledge
  this.camF.push({ xl: padX0, xb: xe + 300, top: yL - 220, bot: this.ry(xe), kind: id }); // (round 19) the camera frames the pad jump and the ledge
  this.challenge(id, padX0, hard); // (round 18) not counted as a big air either (a pad jump onto the ledge is often under 1.2 s)
};
// speed gates: a long, gentle tuck lane; each gate passed fast enough (only a held tuck gets there) lights up; the lane
// ends in a kicker. The gates' posts are the scene's props (cairns, piste markers, tall topiary)
World.prototype.pSpeedGates = function (c, theme) {
  const hard = hardAt(this, c); const id = { aurora: 'auroraGates', slalom: 'slalomGates', garden: 'gardenGates' }[theme];
  this.optStart(c, 0.16); this.straight(200, 0.18); const x0 = this.last().x; const n = hard ? 6 : 4; const gapG = 520; this.straight(n * gapG + 360, hard ? 0.16 : 0.18);
  const s0 = this.lipSpeed(x0) * 0.97; const g = ++this.groupId;
  for (let i = 0; i < n; i++) { const xg = x0 + 300 + i * gapG; const a = this.rideSpeed(x0, s0, xg, false); const b = this.rideSpeed(x0, s0, xg, true); this.gates.push({ x: xg, need: Math.round(a + (b - a) * (hard ? 0.75 : 0.5)), i, n, g, theme, id, hard, lit: false, passed: false }); }
  const hi = this.hints.length; const k = this.pKicker(c, true); this.hints.splice(hi, 0, { type: 'tuck', x: x0, x1: k.lipX - 4 }); // before the kicker's own take-off hint
  this.challenge(id, x0, hard);
};
// hop rows: short rideables at different heights, spaced a hop apart (a chain bonus per catch)
World.prototype.pHopRow = function (c, theme) {
  const hard = hardAt(this, c); const id = theme === 'snake' ? 'mosaicSnake' : 'basaltHop'; const name = (hard ? 'Pro ' : '') + (theme === 'snake' ? 'mosaic snake' : 'basalt hop');
  this.optStart(c, 0.18); this.straight(200, 0.18); this.run(110, 0); const a = this.last(); const n = hard ? 6 : 4; const g = ++this.groupId;
  const lifts = theme === 'snake' ? [34, 64] : [52, 92, 66, 104]; const len0 = theme === 'snake' ? (hard ? 170 : 220) : (hard ? 120 : 155);
  const sp = clamp(this.lipSpeed(a.x) * 0.97, c.vLow * 1.05, c.v * 0.92); const units = []; let x = a.x + 200; let prev = 0;
  for (let i = 0; i < n; i++) { const lift = lifts[i % lifts.length]; if (i > 0) x += Math.max(200, hopDist(sp, prev - lift) - len0 * 0.45); units.push({ x, lift }); x += len0; prev = lift; }
  const ex = x + 220; this.addPt(ex, a.y, 0);
  if (theme === 'snake') { const drop = 70 + c.rng() * 40; this.wallDrop(ex, a.y, drop, 0.5); this.gaps.push({ x0: ex, x1: ex + 44, lipY: a.y, landY: a.y + drop, kind: 'kick', depth: 900 }); this.decor.push({ kind: 'terrace', style: 'mosaic', x: a.x, x1: ex, y: a.y, drop, seed: c.rng() }); }
  else this.decor.push({ kind: 'basaltFloor', x: a.x, x1: ex, y: a.y, seed: c.rng() });
  units.forEach((u, i) => { const q = this.hopRail(u.x, u.x + len0, u.lift, theme === 'snake' ? 'mosaic' : 'column', { g, i, n, id, name: name.charAt(0).toUpperCase() + name.slice(1), hard }, theme === 'snake' ? null : { preTerrain: true, seed: c.rng() }); this.heartsOnPath(q, 52, 34);
    if (i < n - 1) this.ballisticHearts(u.x + len0, a.y - u.lift, sp, -PHYS.jumpV * jumpScale(sp), 5, 0.11); });
  const L = units[n - 1]; this.straight(600, theme === 'snake' ? 0.45 : 0.24); this.jumpZoneFrom(c, L.x + len0, a.y - L.lift - 1, 0, 0.3);
  this.challenge(id, a.x, hard);
};
// Silver Birch, log ramps: logs lean on stumps (the delivered stump drawing holds up each top end); ride up one, jump off
// its raised end, come down on the next (a hop chain going downhill in steps up)
World.prototype.pLogRamps = function (c) {
  const hard = hardAt(this, c); const id = 'logRamps'; this.optStart(c, 0.2); this.straight(200, 0.2); const x0 = this.last().x; const n = hard ? 5 : 3; const g = ++this.groupId;
  this.straight(n * 1300 + 600, 0.2); const sp = clamp(this.lipSpeed(x0) * 0.95, c.vLow * 1.05, c.v * 0.9); const L = hard ? 330 : 380; const Hh = hard ? 130 : 112;
  let xa = x0 + 220; let last = null;
  for (let i = 0; i < n; i++) {
    const xb = xa + L; const ya = this.ry(xa) - 12; const yb = this.ry(xb) - Hh; const pts = []; for (let k = 0; k <= 30; k++) pts.push({ x: lerp(xa, xb, k / 30), y: lerp(ya, yb, k / 30) });
    const q = new Path('log', 'ride', pts, { endJump: true, hop: { g, i, n, id, name: hard ? 'Pro log ramps' : 'Log ramps', hard }, lean: true }); this.paths.push(q); this.hints.push({ type: 'rail', x: q.bx0, x1: q.bx1, p: q }); this.heartsOnPath(q, 52, 30);
    this.decor.push({ kind: 'logStump', x: xb - 14, top: yb + 10, seed: c.rng() }); last = q;
    // where a jump off this log's raised end comes down to 40 px above the snow: the next log's middle lies under that path
    const th = Math.atan((yb - ya) / L); const v = Math.max(sp, c.vr) * 1.02; const jv = PHYS.jumpV * jumpScale(v); let x = xb; let y = yb; let vx = v * Math.cos(th) + Math.sin(th) * jv * 0.6; let vy = Math.max(-PHYS.vyMax, v * Math.sin(th) - Math.cos(th) * jv);
    for (let k = 0; k < 400; k++) { vy += G0 / 120; x += vx / 120; y += vy / 120; if (vy > 0 && y > this.ry(x) - 55) break; }
    if (i < n - 1) { this.ballisticHearts(xb, yb, v * Math.cos(th) + Math.sin(th) * jv * 0.6, Math.max(-PHYS.vyMax, v * Math.sin(th) - Math.cos(th) * jv), 5, 0.1); xa = Math.max(xb + 160, x - L * 0.42); }
  }
  const e = last.pts[last.pts.length - 1]; this.jumpZoneFrom(c, e.x, e.y - 1, Math.atan((e.y - last.pts[0].y) / L), 0.3);
  this.challenge(id, x0, hard);
};

World.prototype.pLoop = function (c) {
  this.optStart(c, 0.2);
  const R = 312; const p = this.last();
  const A = this.addPt(p.x + 420, p.y + 420 * 0.1, 0);
  const xe = A.x + 760; const ye = A.y; this.addPt(xe, ye, 0); // a short run-up: boost strip and a stream of hearts
  const drift = 0.75 * R; const loopEnd = xe + drift;
  this.addPt(loopEnd + 520, ye, 0); this.straight(600, 0.22);
  const g = G0 * PHYS.loopG; const vTop = Math.sqrt(g * R) * 1.25; const vIn = Math.min(PHYS.vMax - 10, Math.sqrt(vTop * vTop + 4 * g * R));
  this.boosts.push({ x0: xe - 700, x1: xe - 90, v: vIn, exact: true, loop: true });
  const pts = []; for (let x = xe - 70; x < xe; x += 7) pts.push({ x, y: ye });
  const steps = Math.ceil(2 * Math.PI * R / 6);
  for (let i = 0; i <= steps; i++) { const ph = i / steps * TAU; pts.push({ x: xe + drift * ph / TAU + R * Math.sin(ph), y: ye - R + R * Math.cos(ph) }); }
  for (let x = loopEnd + 7; x <= loopEnd + 70; x += 7) pts.push({ x, y: ye });
  const path = new Path('loop', 'loop', pts, { R, N: 1, xe, ye, drift, entryX: xe - 70 });
  const sTop = path.cum[Math.round(10 + steps / 2)];
  path.topS = sTop; // (round 26: the tap ring at the top is gone; the top is still known for the camera shots)
  this.paths.push(path); this.loopsBuilt++;
  const gid = ++this.groupId; for (let k = 1; k < 14; k++) this.hearts.push({ kind: 'path', p: path, s: path.cum[10] + (path.len - path.cum[10] * 2) * k / 14, off: 36, g: gid, taken: false, x: 0 });
  this.heartLine(xe - 700, 8, 80, 30);
  this.clearUntil = loopEnd + 900;
};
const LOOP_PATTERN = { id: 'giantLoop', diff: 0, f: (w, c) => w.pLoop(c) };

/* ---------------- the pattern library ---------------- */
// optional jump features
const K = (big) => (w, c) => w.pKicker(c, big); const CR = (w, c) => w.pCrest(c); const ST = (w, c) => w.pStep(c);
const KR = (w, c) => w.pKickRail(c); const SR = (w, c) => w.pSlopeRail(c); const RO = (w, c) => w.pRollers(c, false);
const JUMPS = [
  { id: 'kicker', diff: 0, f: K(false) }, { id: 'crest', diff: 0, f: CR }, { id: 'step', diff: 0, f: ST },
  { id: 'kickRail', diff: 0, f: KR }, { id: 'rollers', diff: 0, f: RO }, { id: 'slopeRail', diff: 0, f: SR }];
const B_PITCH = { id: 'pitch', diff: 0, f: (w, c) => w.pPitch(c) };
const B_CRUISE = { id: 'cruise', diff: 0, f: (w, c) => w.cruise(c, 0.3 + c.rng() * 0.3) };
const B_BOOST = { id: 'boost', diff: 0, f: (w, c) => w.pBoost(c, false) };
const B_CHUTE = { id: 'chute', diff: 0, f: (w, c) => w.pBoost(c, true) };
// forced building blocks (visible part of a natural hazard ~0.9-1.0x rider height, man-made ~0.9x; natural ones sink 9 px)
const O = (kind, h0, h1, w0, w1) => (w, c) => w.pObstacles(c, kind, 1, h0, h1, w0, w1);
const G = (kind, o) => (w, c) => w.pGap(c, kind, o);
const FULL = { lipSlope: -0.1, rise: 0, depth: 700, act: 'full' };
const T = (id) => (w, c) => TERRACES[id](w, c);
const CH = (id, diff, steps) => ({ id, diff, f: (w, c) => w.pChain(c, steps) });
const RG = (kind, o) => (w, c) => w.pRailGorge(c, kind, o);
// kicker -> air with a heart arc -> land on a rail -> drop off the rail end over a gorge
const KRG = (kind, o) => (w, c) => { const k = w.pKicker(c, false); w.pRailGorge(c, kind, o, k.landVr - 240); };
// big air
const BIG = [
  { id: 'bigKicker', diff: 0, f: (w, c) => w.pBigKicker(c, false) },
  { id: 'cliffLaunch', diff: 0, f: (w, c) => w.pCliffLaunch(c) },
  { id: 'bigStep', diff: 0, f: (w, c) => w.pBigStep(c) },
  { id: 'railKicker', diff: 0.1, f: (w, c) => w.pBigKicker(c, true) },
  { id: 'stepRail', diff: 0, f: (w, c) => w.pStepRail(c) }];
const gorgeBig = (kind) => [{ id: 'gorgeLaunch', diff: 0, f: (w, c) => w.pGorgeLaunch(c, kind, false) }, { id: 'transfer', diff: 0, f: (w, c) => w.pGorgeLaunch(c, kind, true) }];
// lines from a biome's hazards: H = [single hazards], g = its gorge (kind, opts)
const PAIR_KIND = { zurich: 'rock', alps: 'rock', caverns: 'crystal', tundra: 'iceblock', birch: 'stump', gorge: 'boulder', volcanic: 'lavarock' };
function linesFor(H, g, extra, own) { // own: the biome's own features (benches, vents, the aurora...), mixed into every line's optional slots
  // late in a run (overdrive), a hazard slot is more and more often a close pair cleared by one jump
  const pick = (w, c) => { if (w.hz2Slot(c, 'H', true)) return null; /* (round 19) the scene's new kinds, once met twice, and pairs */ const pk = PAIR_KIND[w.cur.id]; if (pk && c.l > 0 && c.rng() < c.l * 0.8) return w.pPair(c, pk, 76, 72); return H[(c.rng() * H.length) | 0](w, c); };
  const gap = G(g[0], g[1]);
  // an optional feature between forced ones: something to ride or fly over while the next hazard comes up
  const OPT = [K(false), (w, c) => w.pKickChain(c, 2), SR, KR, CR, ST, (w, c) => w.pBoost(c, false), (w, c) => w.pRailTransfer(c)].concat(own || [], own || [], own || []); // the biome's own features three times as likely as each generic one
  const opt = (w, c) => (c.rng() < 0.35 * c.d + 0.6 * c.l ? pick(w, c) : OPT[(c.rng() * OPT.length) | 0](w, c)); // late: more and more hazards
  return [ // flowing lines: optional features (kickers, rails, boosts) between forced ones (hazards, gorges)
    CH('kickHaz', 0, [K(false), pick, opt, pick, SR, pick]),
    CH('kickRailGorge', 0, [KRG(g[0], g[1]), opt, pick]),
    CH('kickChain', 0, [(w, c) => w.pKickChain(c, 3), pick, opt, pick]),
    CH('kinkRail', 0, [(w, c) => w.pKinkRail(c), pick, K(false), pick]),
    CH('railTransfer', 0, [(w, c) => w.pRailTransfer(c), gap, opt, pick]),
    CH('gorgeRun', 0.1, [(w, c) => w.pGorgeRun(c, g[0], g[1]), K(false), pick]),
    CH('boostLine', 0, [(w, c) => w.pBoost(c, false), K(true), pick, opt, pick]),
    CH('crestKick', 0, [CR, pick, K(false), pick, opt, pick]),
    CH('railGorgeKick', 0.1, [RG(g[0], g[1]), K(false), pick, opt, pick]),
    CH('stepRun', 0.25, [ST, pick, opt, pick, CR, pick]),
    CH('kickGapRail', 0.2, [K(false), gap, opt, pick, KR]),
    CH('hazRun', 0.45, [pick, opt, pick, K(true), pick, opt, pick]),
    Object.assign(CH('gauntlet', 0.6, [pick, gap, opt, pick, pick, gap, pick]), { late: true }), // late-only
    Object.assign(CH('kinkGauntlet', 0.6, [(w, c) => w.pKinkRail(c), pick, pick, gap, opt, pick]), { late: true })
  ].concat(extra || []);
}
const BIOME_GORGE = { zurich: 'quay', alps: 'crevasse', caverns: 'crevasse', oslo: 'harbour', tundra: 'crevasse', birch: 'stream', vienna: 'steps', gorge: 'canyon', barcelona: 'steps', volcanic: 'lava' };
function bigFor(id) { return BIG.concat(gorgeBig(BIOME_GORGE[id])); }
const ZH = [O('bollard', 62, 66, 0, 0), O('rock', 72, 80, 74, 90), G('quay', { w0: 200, w1: 270 })];
const AH = [O('rock', 72, 80, 74, 92), G('crevasse', { w0: 190, w1: 270 })];
const CVH = [O('crystal', 74, 82, 58, 70), O('crystal', 72, 80, 56, 68), G('crevasse', { w0: 190, w1: 260 })];
const OH = [O('mooring', 60, 64, 40, 48), G('floe', { w0: 200, w1: 260, lipSlope: 0, rise: 8, landSlope: 0.06, depth: 200 })];
const TH = [O('iceblock', 72, 80, 64, 78), (w, c) => w.pThinIce(c, false)];
const BH = [O('stump', 70, 78, 58, 70), G('stream', { w0: 220, w1: 290, depth: 160 })];
const VH = [O('topiary', 64, 70, 44, 52), O('fountain', 60, 64, 104, 120), O('statue', 72, 78, 40, 48)];
const GH = [O('boulder', 72, 80, 74, 92), G('canyon', Object.assign({ w0: 300, w1: 380 }, FULL))];
const BCH = [O('planter', 60, 64, 62, 76), G('steps', { w0: 200, w1: 270, lipSlope: 0 })];
const VOH = [O('lavarock', 72, 80, 72, 88), G('lava', { w0: 170, w1: 240, depth: 140 })];
const SPRING = (th) => (w, c) => w.pSpringLedge(c, th); const GATES = (th) => (w, c) => w.pSpeedGates(c, th); const HOPROW = (th) => (w, c) => w.pHopRow(c, th); const LOG_RAMPS = (w, c) => w.pLogRamps(c);
const BENCH_HOP = (w, c) => w.pBenchHop(c); const BOAT_HOP = (w, c) => w.pBoatHop(c); const DOUBLE_FLIGHT = (w, c) => w.pDoubleFlight(c); const LIFT = (w, c) => w.pLift(c); const STRUCT = (id) => (w, c) => w.pStruct(c, id); const ROPE = (w, c) => w.pRopeBridge(c);
const PATTERNS = {
  zurich: { // bollards, rocks, the quay edge; terraces with benches and the promenade rail
    H: [{ id: 'bollard', diff: 0, f: ZH[0] }, { id: 'rock', diff: 0, f: ZH[1] }, { id: 'quay', diff: 0.1, f: ZH[2] },
      { id: 'bollard2', diff: 0.3, f: (w, c) => w.pObstacles(c, 'bollard', 2, 62, 66, 0, 0) },
      CH('chain', 0.45, [ZH[1], ZH[0], G('quay', { w0: 220, w1: 280 })])],
    L: linesFor(ZH, ['quay', { w0: 210, w1: 280 }], [CH('terraceLine', 0.2, [K(false), T('zurich')])], [T('zurich'), BENCH_HOP]),
    B: [B_BOOST, B_CHUTE, B_PITCH],
    S: [{ id: 'terrace', diff: 0, f: T('zurich') }, { id: 'benchHop', diff: 0, f: BENCH_HOP, chal: true }, { id: 'rooftops', diff: 0, f: STRUCT('rooftops'), chal: true },
      { id: 'terraceGap', diff: 0.4, f: (w, c) => { T('zurich')(w, c); G('quay', { w0: 220, w1: 290 })(w, c); } }]
  },
  alps: {
    H: [{ id: 'crevasse', diff: 0, f: G('crevasse', { w0: 180, w1: 260, item: true, itemChance: 0.25 }) },
      { id: 'rocks', diff: 0, f: AH[0] },
      { id: 'rockPair', diff: 0.4, f: (w, c) => w.pPair(c, 'rock', 72, 80) },
      { id: 'crevasse2', diff: 0.5, f: (w, c) => w.pChain(c, [G('crevasse', { w0: 220, w1: 300 }), AH[0]]) },
      CH('chain', 0.6, [AH[0], G('crevasse', { w0: 230, w1: 300 }), AH[0]])],
    L: linesFor(AH, ['crevasse', { w0: 200, w1: 280 }], null, [LIFT, GATES('slalom')]),
    B: [B_BOOST, B_CHUTE, B_PITCH],
    S: [{ id: 'cliff', diff: 0, f: (w, c) => w.pCliffLaunch(c) }, { id: 'chairlift', diff: 0, f: LIFT, chal: true }, { id: 'megaRamp', diff: 0, f: (w, c) => w.pRamp(c), chal: true }, { id: 'slalomGates', diff: 0, f: GATES('slalom'), chal: true }, { id: 'bigKicker', diff: 0, f: (w, c) => w.pBigKicker(c, false) }]
  },
  caverns: { // crystals and ice crevasses under the cave roof (nothing hangs from it into the riding line)
    H: [{ id: 'crystal', diff: 0, f: CVH[0] },
      { id: 'crevasse', diff: 0, f: CVH[2] },
      { id: 'crystal2', diff: 0.4, f: (w, c) => w.pObstacles(c, 'crystal', 2, 72, 80, 56, 68) },
      CH('chain', 0.5, [CVH[0], CVH[2], CVH[1]])],
    L: linesFor(CVH, ['crevasse', { w0: 190, w1: 260 }], null, [SPRING('crystal')]),
    B: [B_BOOST, B_CHUTE, B_PITCH],
    S: [{ id: 'crystalKicker', diff: 0, f: (w, c) => w.pKickRail(c) }, { id: 'crystalSpring', diff: 0, f: SPRING('crystal'), chal: true }, { id: 'iceArch', diff: 0, f: STRUCT('iceArch'), chal: true }, { id: 'iceTube', diff: 0, f: STRUCT('iceTube'), chal: true }]
  },
  oslo: {
    H: [{ id: 'floes', diff: 0, f: (w, c) => { const n = 1 + (c.d > 0.3 ? 1 : 0) + (c.rng() < 0.4 ? 1 : 0); for (let i = 0; i < n; i++) w.pGap(c, 'floe', { w0: 200, w1: 260, lipSlope: 0, rise: 8, landSlope: 0.06, depth: 200 }); } },
      { id: 'mooring', diff: 0, f: OH[0] },
      { id: 'jetty', diff: 0.3, f: G('jetty', { w0: 240, w1: 320, lipSlope: 0, item: true, itemChance: 0.3 }) },
      CH('chain', 0.5, [OH[0], OH[1], G('jetty', { w0: 260, w1: 320, lipSlope: 0 })])],
    L: linesFor(OH, ['jetty', { w0: 230, w1: 300, lipSlope: 0 }], [CH('quayLine', 0.2, [CR, T('oslo')])], [T('oslo'), BOAT_HOP]),
    B: [B_BOOST, B_CHUTE, B_PITCH],
    S: [{ id: 'opera', diff: 0, f: (w, c) => w.pOpera(c) }, { id: 'boatHop', diff: 0, f: BOAT_HOP, chal: true }, { id: 'skiHill', diff: 0, f: (w, c) => w.pSkiHill(c), chal: true },
      { id: 'quay', diff: 0, f: T('oslo') },
      { id: 'boats', diff: 0.2, f: (w, c) => { w.pGap(c, 'deck', { w0: 200, w1: 250, rise: 4, lipSlope: 0, landSlope: 0.04, extra: { boat: true } }); T('oslo')(w, c); } }]
  },
  tundra: {
    H: [{ id: 'thinIce', diff: 0, f: TH[1] },
      { id: 'iceBlock', diff: 0, f: TH[0] },
      { id: 'iceBlock2', diff: 0.4, f: (w, c) => w.pObstacles(c, 'iceblock', 2, 72, 80, 64, 78) },
      CH('chain', 0.5, [TH[0], TH[1], TH[0]])],
    L: linesFor([TH[0], TH[0], TH[1]], ['crevasse', { w0: 190, w1: 260 }], null, [(w, c) => w.pAurora(c), GATES('aurora')]),
    B: [B_BOOST, B_CHUTE, B_PITCH],
    S: [{ id: 'aurora', diff: 0, f: (w, c) => w.pAurora(c) }, { id: 'auroraGates', diff: 0, f: GATES('aurora'), chal: true }, { id: 'icebound', diff: 0, f: STRUCT('icebound'), chal: true }, { id: 'iceBridge', diff: 0, f: STRUCT('iceBridge'), chal: true },
      { id: 'iceRun', diff: 0, f: (w, c) => w.pThinIce(c, true) }]
  },
  birch: {
    H: [{ id: 'stump', diff: 0, f: BH[0] },
      { id: 'stream', diff: 0, f: BH[1] },
      { id: 'stump2', diff: 0.35, f: (w, c) => w.pObstacles(c, 'stump', 2, 70, 78, 58, 70) },
      CH('chain', 0.55, [BH[0], BH[1], BH[0]])],
    L: linesFor(BH, ['stream', { w0: 220, w1: 290, depth: 160 }], [CH('deckLine', 0.2, [RO, T('birch')])], [T('birch'), LOG_RAMPS]),
    B: [B_BOOST, B_CHUTE, B_PITCH],
    S: [{ id: 'logBridge', diff: 0, f: (w, c) => w.pSpan(c, 'log', 380 + c.rng() * 160, 6, 'stream') }, { id: 'logRamps', diff: 0, f: LOG_RAMPS, chal: true }, { id: 'walkway', diff: 0, f: STRUCT('walkway'), chal: true },
      { id: 'logDeck', diff: 0, f: T('birch') }]
  },
  vienna: {
    H: [{ id: 'topiary', diff: 0, f: VH[0] },
      { id: 'fountain', diff: 0.2, f: VH[1] },
      { id: 'statue', diff: 0.4, f: VH[2] },
      { id: 'topiary2', diff: 0.35, f: (w, c) => w.pObstacles(c, 'topiary', 2, 64, 70, 44, 52) },
      CH('chain', 0.55, [VH[0], VH[1], VH[2]])],
    L: linesFor(VH, ['steps', { w0: 200, w1: 270, lipSlope: 0 }], [CH('balustradeLine', 0.2, [K(false), T('vienna')])], [T('vienna'), DOUBLE_FLIGHT, GATES('garden')]),
    B: [B_BOOST, B_CHUTE, B_PITCH],
    S: [{ id: 'balustrade', diff: 0, f: T('vienna') }, { id: 'doubleFlight', diff: 0, f: DOUBLE_FLIGHT, chal: true }, { id: 'gardenGates', diff: 0, f: GATES('garden'), chal: true }, { id: 'glasshouse', diff: 0, f: STRUCT('glasshouse'), chal: true },
      { id: 'terraceStatue', diff: 0.4, f: (w, c) => { T('vienna')(w, c); VH[2](w, c); } }]
  },
  gorge: {
    H: [{ id: 'canyon', diff: 0, f: G('canyon', Object.assign({ w0: 330, w1: 420, item: true, itemChance: 0.3 }, FULL)) },
      { id: 'boulder', diff: 0, f: GH[0] },
      { id: 'boulderPair', diff: 0.4, f: (w, c) => w.pPair(c, 'boulder', 72, 82) },
      CH('chain', 0.55, [GH[0], G('canyon', Object.assign({ w0: 340, w1: 420 }, FULL)), GH[0]])],
    L: linesFor(GH, ['canyon', Object.assign({ w0: 300, w1: 380 }, FULL)], null, [ROPE, SPRING('sandstone')]),
    B: [B_BOOST, B_CHUTE, B_PITCH],
    S: [{ id: 'arch', diff: 0, f: (w, c) => w.pSpan(c, 'arch', 720 + c.rng() * 180, 110, 'canyon') }, { id: 'ropeBridge', diff: 0, f: ROPE, chal: true }, { id: 'sandstoneSpring', diff: 0, f: SPRING('sandstone'), chal: true }, { id: 'trestle', diff: 0, f: STRUCT('trestle'), chal: true }, { id: 'wallRide', diff: 0, f: (w, c) => w.pWall(c), chal: true },
      { id: 'canyonItem', diff: 0, f: G('canyon', Object.assign({ w0: 300, w1: 380, item: true, itemChance: 0.7 }, FULL)) },
      { id: 'archGap', diff: 0.4, f: (w, c) => { w.pSpan(c, 'arch', 720 + c.rng() * 180, 110, 'canyon'); G('canyon', Object.assign({ w0: 320, w1: 400 }, FULL))(w, c); } }]
  },
  barcelona: {
    H: [{ id: 'planter', diff: 0, f: BCH[0] },
      { id: 'steps', diff: 0.25, f: BCH[1] },
      { id: 'planter2', diff: 0.4, f: (w, c) => w.pObstacles(c, 'planter', 2, 60, 64, 62, 76) },
      CH('chain', 0.55, [BCH[0], G('steps', { w0: 220, w1: 280, lipSlope: 0 }), BCH[0]])],
    L: linesFor(BCH, ['steps', { w0: 210, w1: 280, lipSlope: 0 }], [CH('benchLine', 0.1, [(w, c) => w.pRollers(c, true), BCH[0]])], [T('barcelona'), (w, c) => w.pRollers(c, true), HOPROW('snake')]),
    B: [B_BOOST, B_CHUTE, B_PITCH],
    S: [{ id: 'mosaicBench', diff: 0, f: T('barcelona') }, { id: 'mosaicSnake', diff: 0, f: HOPROW('snake'), chal: true }, { id: 'aqueduct', diff: 0, f: STRUCT('aqueduct'), chal: true }, { id: 'awnings', diff: 0, f: (w, c) => w.pBounce(c, 'awning'), chal: true },
      { id: 'mosaicRollers', diff: 0, f: (w, c) => w.pRollers(c, true) },
      { id: 'mosaicGap', diff: 0.4, f: (w, c) => { T('barcelona')(w, c); G('steps', { w0: 220, w1: 280, lipSlope: 0 })(w, c); } }]
  },
  volcanic: {
    H: [{ id: 'lavaCrack', diff: 0, f: VOH[1] },
      { id: 'lavaRock', diff: 0, f: VOH[0] },
      { id: 'lavaCrack2', diff: 0.4, f: (w, c) => w.pChain(c, [G('lava', { w0: 190, w1: 260, depth: 140 }), G('lava', { w0: 170, w1: 240, depth: 140 })]) },
      CH('chain', 0.55, [VOH[0], G('lava', { w0: 200, w1: 260, depth: 140 }), VOH[0]])],
    L: linesFor(VOH, ['lava', { w0: 180, w1: 250, depth: 140 }], [CH('ventLine', 0.1, [(w, c) => w.pVents(c), VOH[0]])], [(w, c) => w.pVents(c), HOPROW('basalt')]),
    B: [B_BOOST, B_CHUTE, B_PITCH],
    S: [{ id: 'geysers', diff: 0, f: (w, c) => w.pVents(c), chal: true }, { id: 'basaltHop', diff: 0, f: HOPROW('basalt'), chal: true }, { id: 'pipeline', diff: 0, f: STRUCT('pipeline'), chal: true },
      { id: 'rockBridge', diff: 0, f: (w, c) => w.pSpan(c, 'rockbridge', 560 + c.rng() * 160, 60, 'inlet') }]
  }
};
for (const id in PATTERNS) { PATTERNS[id].A = bigFor(id); PATTERNS[id].CS = PATTERNS[id].S.filter((q) => q.chal); } // CS: the scene's challenges
// the scene's challenge for this visit: any of its challenges but the one it showed last time (round 18), evenly
// (structures that leave the slope count twice: the user likes them, and the other challenges also come up inside lines)
World.prototype.pickChal = function (lib) { const last = this.chalBy[this.cur.id]; const L = lib.CS.filter((q) => q.id !== last); const pool = L.length ? L : lib.CS; const wt = (q) => (q.id === 'megaRamp' || q.id === 'skiHill' ? (metresAt(this.last().x) < 2500 ? 0.01 : 6) : STRUCT_IDS.has(q.id) ? 2 : 1); /* (round 23: the big jumps in most Alps / Oslo visits, not in the first minute) */ /* (round 22: the huge ramp in most Alps visits) */ let r = this.rng() * pool.reduce((a, q) => a + wt(q), 0); let q = pool[pool.length - 1]; for (const p of pool) { r -= wt(p); if (r <= 0) { q = p; break; } } this.chalBy[this.cur.id] = q.id; return q; };
const STRUCT_IDS = new Set(['skiHill', 'iceTube', 'iceBridge', 'wallRide', 'awnings', 'megaRamp', 'chairlift', 'rooftops', 'iceArch', 'skiJump', 'icebound', 'walkway', 'glasshouse', 'trestle', 'aqueduct', 'pipeline']);

/* ---------------- biome transitions ---------------- */
World.prototype.transition = function () {
  const from = this.cur.id; const to = this.bag.next(); const type = connectorType(from, to);
  const need = this.clearUntil - this.last().x; if (need > 0) this.straight(need, 0.24);
  const x0 = this.last().x; let xC;
  if (type === 'ridge') {
    this.roll(460, -0.05); const p = this.last(); this.addPt(p.x + 360, p.y - 28, 0); xC = this.last().x - 120;
    this.roll(520, 0.32); this.run(560, 0.36);
    this.heartArc(xC - 300, xC + 300, 7, 60, 40);
  } else if (type === 'cave') { // a kicker into the cave mouth: something to do across the boundary too
    this.pKicker(this.ctx(x0), false); xC = this.last().x; this.straight(500, 0.15);
    this.heartLine(xC - 250, 6, 90, 30);
  } else if (type === 'trees') {
    this.pCrest(this.ctx(x0)); xC = this.last().x; this.straight(500, 0.22);
    this.heartArc(xC - 300, xC + 200, 6, 50, 36);
  } else {
    this.straight(400, 0.3); this.run(300, 0.06); xC = this.last().x + 150; this.straight(500, 0.05); this.run(260, 0.2);
    this.heartLine(xC - 250, 6, 80, 30);
  }
  const con = { x: xC, type, from, to, x0, x1: this.last().x };
  this.cons.push(con); this.cur.x1 = xC;
  this.decorate(x0, this.last().x, from, 1, con);
  this.newSeg(to, xC, type);
  this.clearUntil = this.last().x;
};

/* ---------------- background decoration along the track ---------------- */
const DECOR_KIND = { zurich: 'lamp', alps: 'pine', caverns: 'crystalTree', oslo: 'mast', tundra: 'pineSnow', birch: 'birch', vienna: 'topiaryTall', gorge: 'spire', barcelona: 'palm', volcanic: 'fumarole' };
// half-widths of standing decoration and challenge posts (world px), for the clearances below and tests/audit.js
const DECOR_HALF = { lamp: 14, marker: 12, cairn: 26, urn: 20, bush: 30, stones: 26, pine: 42, pineSnow: 42, birch: 34, palm: 48, topiaryTall: 26, crystalTree: 30, mast: 22, spire: 30, fumarole: 24, pillar: 15, logStump: 18 };
// (round 17) standing decoration never stands in or over a hole, on a lip, behind a rideable, on a terrace, steps or a
// challenge piece, or against a challenge structure's post (tests/audit.js checks the same rules)
World.prototype.decorClear = function (x, kind, onTerrace) {
  const hw = DECOR_HALF[kind] || 30;
  for (const g of this.gaps) { if (g.kind === 'kick') { if (x > g.x0 - hw - 40 && x < g.x1 + hw + 10) return false; } else if (x > g.x0 - hw - 90 && x < g.x1 + hw + 90) return false; } // a hole: nothing over it or standing on its lips
  for (const p of this.paths) { if (p.mode === 'loop' || x < p.bx0 + p.ox - hw - 30 || x > p.bx1 + p.ox + hw + 30) continue; const y = p.yAtX(clamp(x, p.bx0, p.bx1)); if (this.ry(x) - y < 340) return false; }
  if (!onTerrace) for (const d of this.decor) { if (d.x1 != null && ['terrace', 'stairs', 'harbourIce', 'basaltFloor', 'opera'].includes(d.kind) && x > d.x - hw && x < d.x1 + hw) return false; }
  for (const d of this.decor) if ((d.kind === 'pillar' || d.kind === 'logStump') && Math.abs(d.x - x) < hw + DECOR_HALF[d.kind] + 20) return false;
  for (const st of this.structs) if (x > st.x0 - hw - 40 && x < st.x1 + hw + 40) return false; // (round 18) a structure fills its span
  for (const o of this.haz2) { const a = o.fam === 'roll' ? o.x0 - 140 : o.x0 != null ? o.x0 : o.x - 60; const b = o.fam === 'roll' ? o.meet + 120 : o.x1 != null ? o.x1 : o.x + 60; if (x > a - hw - 60 && x < b + hw + 60) return false; } // (round 19) nor at a new hazard
  if (this.gates.some((q) => Math.abs(q.x - x) < hw + 80) || this.pads.some((q) => x > q.x0 - hw - 10 && x < q.x1 + hw + 10) || this.vents.some((v) => Math.abs(v.x - x) < hw + 60)) return false;
  return true;
};
World.prototype.decorate = function (x0, x1, id, dens, con) {
  const r = this.rng; let x = x0 + 120 + r() * 200;
  while (x < x1) {
    let kind = DECOR_KIND[id]; let gapX = 260 + r() * 420;
    if (id === 'alps' && !con && r() < 0.12) kind = 'marker'; // an occasional piste marker on the back plane
    else if (id === 'tundra' && !con && BIOME.tundra.props.cairn && r() < 0.08) kind = 'cairn'; // an occasional cairn (art only)
    else if (id === 'vienna' && !con && BIOME.vienna.props.urn && r() < 0.08) kind = 'urn'; // an occasional garden urn (art only)
    else if ((id === 'gorge' || id === 'volcanic') && !con && BIOME[id].props.bush && r() < 0.12) kind = r() < 0.5 ? 'bush' : 'stones'; // desert scrub (art only)
    if (con) { // thicken towards the boundary: trees into the birch forest, cave pillars, etc.
      const f = clamp(1 - Math.abs(x - con.x) / 900, 0, 1);
      if (con.type === 'trees') { kind = 'birch'; gapX = lerp(420, 90, f); }
      else if (x > con.x) kind = DECOR_KIND[con.to];
    }
    const clearR = kind === 'lamp' ? 320 : kind === 'marker' || kind === 'cairn' || kind === 'urn' || kind === 'bush' || kind === 'stones' ? 500 : con ? 160 : 200; // all standing decor keeps clear of trip hazards
    const nearHaz = clearR > 0 && this.obs.some((o) => Math.abs(o.x - x) < clearR);
    if (!nearHaz && this.decorClear(x, kind) && !this.overs.some((o) => x > o.x0 - 40 && x < o.x1 + 40)) { const d = { x, kind, h: 0.75 + r() * 0.6, seed: r() }; if ((con || x < x1 - (DECOR_HALF[kind] || 30) - 90) && kind !== 'topiaryTall') this.decor.push(d); } // (round 26) Vienna's tall topiary cones are not placed along the track any more (the same shape as the topiary obstacle; the backdrop has its own cones): the random draws stay the same // (round 18) clear of the pattern's end: the next pattern may start a rideable right there (same random draws either way)
    x += (kind === 'lamp' ? gapX * 2.2 : gapX) / dens;
  }
};
