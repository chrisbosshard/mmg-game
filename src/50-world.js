/* ======================================================================
 * Physics constants, difficulty, the Path abstraction and the World
 * (heightfield + gaps + obstacles + paths + pick-ups), biome segments.
 * ==================================================================== */
const STEP = 1 / 120; const PX_PER_M = 20; const G0 = 1900; // round 7: snappier jumps (same height, ~0.78 s in the air) for a faster pace
const PHYS = {
  // jumps rise ~1.6 rider heights (apex jumpV²/2g ≈ 111 px) up to the opening tuck speed; faster than that the jump
  // grows with the speed (jumpScale), so its arc never leaves the ground flatter than atan(jumpTan) ≈ 32°, up to
  // jumpMax (apex ≈ 232 px, 3.3 rider heights). vyMax caps any take-off (ramps included) at ~4 rider heights (280 px)
  jumpV: 650, jumpTan: 0.625, jumpMax: 940, vyMax: 1030, tapT: 0.16, tuckAcc: 260, tuckCap: 1.12, capPull: 1.6, hitH: 0.8, hitW: 0.8, // hitboxes: 80 % of the drawn hazard
  spinMax: 9.2, spinAcc: 70, spinDelay: 0.1, landTol: 0.68, sloppyTol: 0.42, perfectTol: 0.16,
  // round 7: faster again (lower drag, higher floor and soft cap); speed comes from the slope, speed strips, chutes,
  // clean landings
  kDrag: 0.00016, slopeK: 0.62, vStart: 900, vMax: 2150, flipBoost: 70, landBoost: 110, coyote: 0.1, buffer: 0.13,
  loopFloor: 520, loopG: 0.62, wallTol: 26
};
// how much stronger a jump is at speed sp (1 up to jumpV / jumpTan ≈ 1040 px/s, then proportional, capped at jumpMax)
const jumpScale = (sp) => clamp(sp * PHYS.jumpTan / PHYS.jumpV, 1, PHYS.jumpMax / PHYS.jumpV);
const SCORE = { heart: 5, flip: 25, grab: 15, grabFlip: 20, perfect: 8, loop: 120, grindBase: 8, grindPerM: 1, gap: 10, nearMiss: 10, steam: 25, smash: 15, iceRun: 15, airPerS: 20, airPer100: 6, arc: 20, hop: 15, hopAll: 40, spring: 30 };
SCORE.gate = 15; SCORE.gatesAll = 50; SCORE.ledge = 40; SCORE.pad = 15;
const ROPE_DIP = 16; const ROPE_POP = 300; // the rope bridge: how far the planks give under the rider (px), the small flick off its end (px/s)
// hazards stand on the ground (nothing hangs in the air); the visible part is ~0.9-1.0x rider height (~70 px)
const MIN_HAZ_H = 60;
// tallest drawn hazard (natural ones sink 9 px into the snow; hitboxes are PHYS.hitH of it): a plain, untucked jump
// clears every hazard with a >= 0.30 s release window and >= 0.4 rider heights to spare (tests/mechanics.js)
const HAZ_CAP = { natural: 88, manmade: 82 };
// upright man-made objects only ever stand on level ground
const MANMADE = new Set(['bollard', 'mooring', 'planter', 'statue', 'fountain', 'topiary']);
// hitbox shapes fitted to the visible silhouettes
const OBS_SHAPE = { bollard: 'rect', mooring: 'rect', planter: 'dome', /* the Barcelona planters: a pot under a rounded shrub or a spiky agave */ statue: 'rect', fountain: 'dome', rock: 'dome', boulder: 'cone', lavarock: 'cone', iceblock: 'rect', stump: 'rect', topiary: 'cone', crystal: 'cone' };
// difficulty from distance travelled (0..1 over 7 km: at the round-6 speeds that is ~100 s of riding, as 4.5 km was before)
const FULL_M = 8500;
const metresAt = (x) => x / PX_PER_M + (Number(DBG.startDist) > 0 ? Number(DBG.startDist) : 0); // debug.startDist shifts every ramp
const diffAt = (x) => clamp(metresAt(x) / FULL_M, 0, 1);
// the speed schedule (round 8): start calm, then build. Soft cap by distance (metres); for a typical rider that is
// ~1000 px/s world for the first ~20 s, ~1330 by ~70 s, ~1440 by ~2 min and still rising late (a felt top speed
// after ~3-4 min). The floor follows the cap; the tuck runs up to 12 % ahead of it.
const SPEED_TABLE = [[0, 930], [1000, 960], [3900, 1330], [7400, 1440], [12000, 1600], [17000, 1800], [24000, 1980], [32000, 2100]];
function speedLevel(x) {
  const m = metresAt(x); const T = SPEED_TABLE; if (m <= T[0][0]) return T[0][1];
  for (let i = 1; i < T.length; i++) if (m < T[i][0]) return lerp(T[i - 1][1], T[i][1], (m - T[i - 1][0]) / (T[i][0] - T[i - 1][0]));
  return T[T.length - 1][1];
}
const vMinAt = (x) => speedLevel(x) * 0.74;
// the soft cap keeps creeping up with distance (also past full difficulty)
const softCapAt = (x) => speedLevel(x);
const BIOME_SECONDS = 25;

// horizontal distance a jump covers before falling `drop` px below the lip (generation-time check)
// a mandatory gap: wide enough that rolling off at the fastest expected speed falls short (the far side stands GAP_RISE
// higher, so a roll-off meets its wall), narrow enough that a plain jump at the speed floor released anywhere in the last
// 0.30 s before the lip still lands a rider length past the far lip
const GAP_RISE = 22; const GAP_SPARE = 70; const GAP_EARLY = 0.3; const GAP_MAX = 400; // widest hole (the faster, higher jumps would allow far wider ones)
function gapWidth(desired, vLow, vFast, lipSlope, rise) {
  desired = Math.min(desired, GAP_MAX);
  const plain = jumpReach(vLow, lipSlope, PHYS.jumpV, -rise) - GAP_EARLY * vLow - GAP_SPARE;
  const roll = jumpReach(vFast, lipSlope, 0, -rise + PHYS.wallTol) + 40;
  return clamp(desired, Math.min(roll, plain), plain);
}
function jumpReach(v, lipSlope, jv, drop) {
  jv *= jumpScale(v); const th = Math.atan(lipSlope); const ux = Math.sin(th); const uy = -Math.cos(th);
  let vx = v * Math.cos(th) + ux * jv * 0.6; let vy = v * Math.sin(th) + uy * jv; let x = 0; let y = 0; const dt = 1 / 120;
  for (let i = 0; i < 600; i++) { vy += G0 * dt; x += vx * dt; y += vy * dt; if (vy > 0 && y > drop) return x; }
  return x;
}

/* ---------------- Path: everything the rider can attach to ----------------
 *   mode 'ride'  catch from above, ride to the end, a jump leaves it (rails, logs, arches, aurora)
 *   mode 'loop'  entered from the ground, ride through, a tap does nothing in it (round 26: the apex ring is gone) */
function Path(kind, mode, pts, extra) {
  this.kind = kind; this.mode = mode; this.pts = pts; this.ox = 0; this.used = false;
  const n = pts.length; this.cum = new Float64Array(n); this.ang = new Float64Array(n);
  for (let i = 1; i < n; i++) this.cum[i] = this.cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)]; const b = pts[Math.min(n - 1, i + 1)]; this.ang[i] = Math.atan2(b.y - a.y, b.x - a.x); }
  this.len = this.cum[n - 1];
  let x0 = Infinity; let x1 = -Infinity; for (const p of pts) { if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x; }
  this.bx0 = x0; this.bx1 = x1;
  if (extra) Object.assign(this, extra);
}
Path.prototype.at = function (s, out) {
  const c = this.cum; s = clamp(s, 0, this.len); let lo = 0; let hi = c.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (c[m] <= s) lo = m; else hi = m; }
  const a = this.pts[lo]; const b = this.pts[hi]; const t = (s - c[lo]) / ((c[hi] - c[lo]) || 1);
  out.x = a.x + (b.x - a.x) * t + this.ox; out.y = a.y + (b.y - a.y) * t;
  out.a = this.ang[lo] + wrapAng(this.ang[hi] - this.ang[lo]) * t; out.tx = Math.cos(out.a); out.ty = Math.sin(out.a);
  return out;
};
Path.prototype.yAtX = function (x) {
  const P = this.pts; const lx = x - this.ox; if (lx < P[0].x || lx > P[P.length - 1].x) return NaN;
  let lo = 0; let hi = P.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m].x <= lx) lo = m; else hi = m; }
  const t = (lx - P[lo].x) / ((P[hi].x - P[lo].x) || 1); return P[lo].y + (P[hi].y - P[lo].y) * t;
};
Path.prototype.sAtX = function (x) {
  const P = this.pts; const lx = clamp(x - this.ox, P[0].x, P[P.length - 1].x);
  let lo = 0; let hi = P.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m].x <= lx) lo = m; else hi = m; }
  const t = (lx - P[lo].x) / ((P[hi].x - P[lo].x) || 1); return this.cum[lo] + (this.cum[hi] - this.cum[lo]) * t;
};
const TMP = { x: 0, y: 0, a: 0, tx: 1, ty: 0 }; const TMP2 = { x: 0, y: 0, a: 0, tx: 1, ty: 0 };

/* ---------------- World ---------------- */
function World(seed, startX, firstBiome, keepOrder) {
  this.rng = mulberry32(seed); this.seed = seed;
  this.pts = []; this.gaps = []; this.obs = []; this.overs = []; // overs: overhead hazards (none since round 6)
  this.paths = []; this.hearts = []; this.items = [];
  this.boosts = []; this.vents = []; this.decor = []; this.hz = []; this.hints = []; this.segs = []; this.cons = [];
  this.groupId = 0; this.clearUntil = startX + 500 + (Number(DBG.calm) > 0 ? Number(DBG.calm) * 700 : 0); /* debug.calm: seconds without forced inputs */ this.loopsBuilt = 0; this.patLog = []; this.lastBigX = startX; this.curType = ''; this.arcSize = {}; this.patX = []; this.chal = []; this.tips = []; this.pads = []; this.gates = []; this.structs = []; this.chalBy = {}; this.camF = []; this.haz2 = []; this.ramps = [];
  this.bag = new BiomeBag(this.rng, firstBiome, keepOrder);
  this.addPt(startX - 1600, -480, null); this.addPt(startX - 800, -240, null); this.addPt(startX, 0, null);
  this.newSeg(this.bag.next(), startX - 4000, null);
}
World.prototype.addPt = function (x, y, m) {
  const p = { x, y, m: m == null ? null : m, fixed: m != null };
  this.pts.push(p); const n = this.pts.length;
  if (n >= 3) { const q = this.pts[n - 2]; if (!q.fixed) { const a = this.pts[n - 3]; q.m = (p.y - a.y) / (p.x - a.x); } }
  if (n === 2 && !this.pts[0].fixed) this.pts[0].m = (p.y - this.pts[0].y) / (p.x - this.pts[0].x);
  return p;
};
World.prototype.last = function () { return this.pts[this.pts.length - 1]; };
World.prototype.seg = function (x) {
  const P = this.pts; let lo = 0; let hi = P.length - 1;
  if (x <= P[0].x) return 0; if (x >= P[hi].x) return hi - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (P[mid].x <= x) lo = mid; else hi = mid; }
  return lo;
};
World.prototype.inGap = function (x) { for (let i = 0; i < this.gaps.length; i++) { const g = this.gaps[i]; if (x > g.x0 && x < g.x1 && !g.covered) return g; } return null; };
World.prototype.gapAt = function (x) { for (let i = 0; i < this.gaps.length; i++) { const g = this.gaps[i]; if (x > g.x0 && x < g.x1) return g; } return null; };
World.prototype.raw = function (x) {
  const P = this.pts; const i = this.seg(x); const a = P[i]; const b = P[i + 1];
  const h = b.x - a.x; const t = (x - a.x) / h; const t2 = t * t; const t3 = t2 * t;
  const ma = a.m == null ? (b.y - a.y) / h : a.m; const mb = b.m == null ? (b.y - a.y) / h : b.m;
  const y = (2 * t3 - 3 * t2 + 1) * a.y + (t3 - 2 * t2 + t) * h * ma + (-2 * t3 + 3 * t2) * b.y + (t3 - t2) * h * mb;
  const d = ((6 * t2 - 6 * t) * a.y + (3 * t2 - 4 * t + 1) * h * ma + (-6 * t2 + 6 * t) * b.y + (3 * t2 - 2 * t) * h * mb) / h;
  RAW[0] = y; RAW[1] = d; return RAW;
};
const RAW = [0, 0];
World.prototype.ry = function (x) { return this.raw(x)[0]; };
World.prototype.ground = function (x) { if (this.inGap(x)) return NaN; return this.raw(x)[0]; };
World.prototype.slope = function (x) { return this.raw(x)[1]; };

/* ---- biome segments ---- */
World.prototype.newSeg = function (id, x0, con) {
  const d = diffAt(Math.max(0, x0));
  const s = { id, x0, x1: Infinity, xGenEnd: Math.max(x0, 0) + BIOME_SECONDS * speedLevel(Math.max(x0, 0)) * 0.95 * (x0 < 0 ? 1.1 : 1), con, k: 0, loop: false, n: this.segs.length, sets: 0 };
  if (x0 < 0) s.xGenEnd = BIOME_SECONDS * speedLevel(0) * 0.95 - 1500;
  s.landmarkX = Math.max(x0, 0) + (s.xGenEnd - Math.max(x0, 0)) * 0.3;
  this.segs.push(s); this.cur = s;
  Art.requestBiome(id); const nx = this.bag.peek(); if (nx) Art.requestBiome(nx);
  return s;
};
World.prototype.segAt = function (x) { const S = this.segs; for (let i = S.length - 1; i >= 0; i--) if (x >= S[i].x0) return S[i]; return S[0]; };
World.prototype.biomeAt = function (x) { return this.segAt(x).id; };
// connector near x (for palette blending and connector drawing)
World.prototype.conNear = function (x, range) { for (let i = 0; i < this.cons.length; i++) { const c = this.cons[i]; if (Math.abs(c.x - x) < range) return c; } return null; };

/* ---- generation helpers ---- */
// a run ending at `slope`: the chord is the mean of the start and end slopes, so the Hermite piece is a parabola that
// eases from one gradient into the other (no S-shaped overshoot that would throw a fast rider off a hidden bump)
World.prototype.run = function (len, slope) { const p = this.last(); const m0 = p.m != null ? p.m : slope; return this.addPt(p.x + len, p.y + len * (m0 + slope) / 2, slope); };
World.prototype.roll = function (len, slope) { const p = this.last(); return this.addPt(p.x + len, p.y + len * slope); };
World.prototype.hazard = function (o) { o.id = this.hz.length ? this.hz[this.hz.length - 1].id + 1 : 1; o.seen = false; o.pat = this.curPat || ''; o.biome = this.cur.id; this.hz.push(o); return o; };
World.prototype.obstacle = function (x, kind, h, w) {
  h = Math.max(h, MIN_HAZ_H); w = Math.max(w, h * 0.55);
  // Zurich bollards follow the prop art in use: the SVG post is narrow and solid, the WebP one wider with a cap
  let hitW = 0.95; if (kind === 'bollard') { const svg = /\.svg$/i.test((BIOME.zurich.props || {}).bollard || ''); w = h * (svg ? 0.46 : 0.84); hitW = svg ? 0.97 : 0.78; }
  const seed = this.rng();
  // an image prop (e.g. the Alps boulders, two variants by seed): width from the drawing, hitbox a little inside it
  const pv = BIOME[this.cur.id] && BIOME[this.cur.id].props[kind]; const psrc = Array.isArray(pv) ? pv[Math.min(pv.length - 1, (seed * pv.length) | 0)] : (kind !== 'bollard' && typeof pv === 'string' ? pv : null); // one drawing or several
  if (psrc) { const asp = Art.aspect(psrc) || 1.2; w = h * asp; hitW = 0.85; }
  const o = { x, kind, h, w, seed, passed: false, smashed: false, shape: OBS_SHAPE[kind] || 'ellipse', hitW, psrc: psrc && !Art.aspect(psrc) ? psrc : null }; // psrc: width still to fit once the drawing has loaded
  this.obs.push(o); o.hz = this.hazard({ type: 'obs', x: x - w / 2, x1: x + w / 2, h, act: 'full', ref: o });
  return o;
};
// a gap: lip at the current end, landing `wid` further and `drop` lower
World.prototype.gap = function (kind, wid, drop, opts) {
  opts = opts || {};
  const p = this.last(); const lipX = p.x; const lipY = p.y;
  const landX = lipX + wid; const landY = lipY + drop;
  this.addPt(landX, landY, opts.landSlope != null ? opts.landSlope : 0.35);
  const g = { x0: lipX, x1: landX, lipY, landY, kind, depth: opts.depth || 220, seed: this.rng() };
  if (opts.covered) g.covered = true;
  Object.assign(g, opts.extra || {});
  this.gaps.push(g);
  if (!opts.noHazard) g.hz = this.hazard({ type: 'gap', x: lipX, x1: landX, act: opts.act || 'jump', ref: g, drop });
  return g;
};
// a rail that follows the ground at `lift` px (benches, railings, balustrades, mosaic walls)
World.prototype.rail = function (xa, xb, lift, kind, extra) {
  const pts = []; const n = Math.max(6, Math.round((xb - xa) / 10));
  for (let i = 0; i <= n; i++) { const x = lerp(xa, xb, i / n); pts.push({ x, y: this.ry(x) - lift - (extra && extra.wave ? 9 * Math.sin((i / n) * Math.PI * 4) * Math.sin((i / n) * Math.PI) : 0) }); }
  const p = new Path(kind, 'ride', pts, Object.assign({ lift }, extra || {})); this.paths.push(p);
  this.hints.push({ type: 'rail', x: xa, x1: xb, p });
  return p;
};
// a free path given by points (logs, arches, rock bridges, aurora)
World.prototype.span = function (pts, kind, extra) { const p = new Path(kind, 'ride', pts, extra); this.paths.push(p); return p; };
World.prototype.heartLine = function (x0, n, gap, lift) { const gid = ++this.groupId; for (let i = 0; i < n; i++) this.hearts.push({ x: x0 + i * gap, lift, kind: 'ground', g: gid, taken: false }); };
World.prototype.heartArc = function (xa, xb, n, peak, base) {
  const gid = ++this.groupId;
  for (let i = 0; i < n; i++) { const t = n === 1 ? 0.5 : i / (n - 1); this.hearts.push({ x: lerp(xa, xb, t), lift: base + peak * 4 * t * (1 - t), kind: 'ground', g: gid, taken: false }); }
};
// an arc (opts.arc) is a jump to judge: all of it collected gives a small bonus
World.prototype.heartsAbs = function (pts, opts) { const gid = ++this.groupId; const arc = !!(opts && opts.arc); if (arc) this.arcSize[gid] = pts.length; pts.forEach((q) => this.hearts.push({ x: q.x, absY: q.y, kind: 'abs', g: gid, taken: false, arc })); };
World.prototype.heartsOnPath = function (p, step, off) { const gid = ++this.groupId; for (let s = 40; s < p.len - 30; s += step) this.hearts.push({ kind: 'path', p, s, off: off || 32, g: gid, taken: false, x: 0 }); };
// a jump arc of hearts from (x,y) with launch speed (vx,vy)
World.prototype.ballisticHearts = function (x, y, vx, vy, n, dtStep, arc) {
  const pts = []; for (let i = 1; i <= n; i++) { const t = i * dtStep; const q = { x: x + vx * t, y: y + vy * t + 0.5 * G0 * t * t - 34 }; if (q.y > this.ry(q.x) - 30) break; pts.push(q); } // (round 17) never into the snow
  this.heartsAbs(pts, { arc });
};
World.prototype.prune = function (minX) {
  let k = 0; while (k < this.pts.length - 4 && this.pts[k + 2].x < minX) k++;
  if (k > 0) this.pts.splice(0, k);
  const keepX = (o) => (o.x1 != null ? o.x1 : o.x) > minX;
  this.gaps = this.gaps.filter(keepX); this.obs = this.obs.filter(keepX); this.overs = this.overs.filter(keepX); this.decor = this.decor.filter((o) => (o.x1 || o.x) > minX - 600);
  this.items = this.items.filter(keepX); this.tips = this.tips.filter((q) => q.x > minX - 400); this.pads = this.pads.filter((q) => q.x1 > minX); this.gates = this.gates.filter((q) => q.x > minX - 200); this.boosts = this.boosts.filter(keepX); this.vents = this.vents.filter(keepX); this.hints = this.hints.filter(keepX); this.structs = this.structs.filter((q) => q.x1 > minX - 600); this.camF = this.camF.filter((q) => q.xb > minX - 2000); this.ramps = this.ramps.filter((q) => q.x1 > minX - 3000); this.haz2 = this.haz2.filter((q) => (q.fam === 'roll' ? Math.max(q.x, q.meet) : q.x1 || q.x) > minX - 400);
  this.hz = this.hz.filter((h) => h.x1 > minX - 400);
  this.paths = this.paths.filter((p) => p.bx1 + p.ox > minX || (R && R.att && R.att.p === p));
  this.hearts = this.hearts.filter((h) => (h.kind === 'path' ? this.paths.includes(h.p) : h.x > minX));
  while (this.segs.length > 3 && this.segs[1].x0 < minX - 40000) this.segs.shift();
  while (this.cons.length > 4 && this.cons[0].x < minX - 40000) this.cons.shift();
};
World.prototype.heartPos = function (h, out) {
  if (h.kind === 'path') { h.p.at(h.s, out); out.x += out.ty * h.off; out.y += -out.tx * h.off; return out; }
  out.x = h.x; out.y = h.kind === 'abs' ? h.absY : this.ry(h.x) - h.lift; return out;
};
// (round 19) a big feature the camera frames from its approach on: its lip, where it comes down, and the top and bottom of
// the flight of a full jump at the fast design speed (the camera eases out before the lip, never at the take-off)
// (round 20, in progress) the take-off cap: PHYS.vyMax everywhere but at a ramp lip marked capped (the rebuilt huge ramp, not in this build)
const RAMP = { v: 1500, cap: 600, lipM: -0.4, tR: 1.6, flat: 3000, sEnd: 0.12 }; // (round 23) the big jumps (Alps ramp, Oslo hill): strip speed, take-off cap, kicker angle, roll-off touchdown, landing hill flattening
// (round 23) a big-jump flight glides: from the lip of the Alps ramp or the Oslo hill to touchdown, gravity is halved and the
// sink speed eases towards GLIDE.vT, so a jump at the lip flies ~3 s long and flat instead of dropping 80 degrees
const GLIDE = { g: 0.5, vT: 500, kT: 3 };
const glideVy = (vy, dt) => { vy += G0 * GLIDE.g * dt; if (vy > GLIDE.vT) vy = GLIDE.vT + (vy - GLIDE.vT) * Math.exp(-GLIDE.kT * dt); return vy; };
World.prototype.vyCap = function (x) { const R2 = this.ramps; if (R2) for (let i = 0; i < R2.length; i++) { const q = R2[i]; if (q.capped && x > q.lipX - 200 && x < q.lipX + 260) return RAMP.cap; } return PHYS.vyMax; };
World.prototype.camFeat = function (xl, yl, v, landX, landY, kind) { const lv = this.launchV(xl, v, PHYS.jumpV); const top = yl - (lv.vy < 0 ? lv.vy * lv.vy / (2 * G0) : 0); this.camF.push({ xl, xb: landX, top, bot: Math.max(yl, landY), kind }); };
World.prototype.gen = function (toX) { let guard = 0; while (this.last().x < toX && guard++ < 300) { this.feature(); this.brakeStrips(Math.max(0, this.gaps.length - 24)); } };
