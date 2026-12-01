/* ======================================================================
 * Round 22: giant rollers. A ball two rider heights across (the scene's own roller kind, scaled up: a snowball in the
 * Alps, Zurich, the tundra and Vienna, a log in the birch wood, a barrel on the Oslo quay, an ice ball in the caverns, a
 * boulder in the gorge and Barcelona, a lava bomb on the volcanic coast). Two forms:
 *   cross  it comes down a chute from the hillside behind the track, crosses the track in ~0.55 s and rolls on away in
 *          front of it. Rumble and falling snow at the chute's top 0.6 s before it goes, 1.5 s before it reaches the
 *          track; a striped mark across the snow where it will cross. A rider at the design speed meets it mid-track:
 *          brake to let it pass (full brake from the tell arrives ~0.5 s after it has gone) or jump it (a plain jump
 *          clears it at riding and racing speed; racing alone does not get by first).
 *   chase  it breaks loose behind the rider and comes down after him at 1.45 x the soft cap (an arrow at the left edge
 *          shows it before it is on screen); after GIANT.chase.T s it smashes on a rock buttress ahead (in sight from the
 *          start). Racing keeps the rider ahead until then; a cruising rider is caught and jumps as it reaches him (it
 *          rolls under the jump); nothing else is placed in the stretch.
 * Both unlock late (after the timed kinds), come first in an easy form with a hint (the crossing passes just ahead of a
 * cruising rider, the chase never catches him), and the Shield does not stop them. They register a hazard for the bots,
 * the fairness monitor and the landing scan; giantSim() is the shared jump check (bots, the plain-jump table, tests).
 * ==================================================================== */
const GIANT = { r: 70, hitK: 0.72, cross: { tell: 0.6, to: 0.9, on: 0.55, away: 0.9, easyLate: 0.45 }, chase: { k: 1.45, kEasy: 1.3, T: 3.2, TEasy: 2.6, G: 1.3 } };
const GIANT_OF = { alps: 'snowball', tundra: 'snowball', zurich: 'snowball', vienna: 'snowball', birch: 'rollinglog', oslo: 'barrel', caverns: 'iceball', gorge: 'boulderRoll', volcanic: 'lavabomb', barcelona: 'boulderRoll' };
HZ2.giantX = { fam: 'cross', name: 'giant roller', hint: 'Giant roller crossing! Brake to let it pass, or jump it.', shield: 'none', r: GIANT.r, giant: true };
HZ2.giantC = { fam: 'chase', name: 'giant roller', hint: 'Giant roller behind you! Race to stay ahead, or jump as it reaches you.', shield: 'none', r: GIANT.r, giant: true };
HZ2_UNLOCK.cross = 5600; HZ2_UNLOCK.chase = 6200;
const GIANT_KINDS = ['giantX', 'giantC'];
const GIANT_ROCK = { snowball: [190, 200, 222], iceball: [110, 170, 214], log: [130, 98, 70], barrel: [120, 92, 66], boulder: [176, 100, 74], lavabomb: [70, 44, 50] }; // the buttress / chute in the scene's own material
const giantLook = (scene) => HZ2[GIANT_OF[scene] || 'snowball'].look;
const giantName = (o) => 'giant ' + HZ2[GIANT_OF[o.scene] || 'snowball'].name;
// crossing: where the ball is (t: seconds since its release), its depth z (-1 far up the chute, 0 on the track, 1 gone in front)
function giantCrossZ(t) { const C = GIANT.cross; const tm = C.to + C.on / 2; const half = C.on / 2; return t < 0 ? -1 : t < tm ? -1 + (1 - 0) * (t / tm) * 1 : Math.min(1.2, (t - tm) / (C.away + half)); }
const giantOnTrack = (t) => { const C = GIANT.cross; return t >= C.to && t <= C.to + C.on; };

World.prototype.hz2GiantX = function (c, kind, def, easy) {
  const C = GIANT.cross; const r = def.r; const vd = softCapAt(this.last().x);
  const xc = this.forcedX(c, vd * 1.8 + 400); this.runTo(xc - vd * 1.0, this.flatter(0.22)); this.runTo(xc + vd * 1.2, 0.24);
  const lead = vd * (C.to + C.on / 2 + (easy ? C.on / 2 + C.easyLate : 0)); // a rider at the soft cap arrives mid-track (easy: just after it has gone)
  const o = { fam: 'cross', kind, giant: true, x: xc, x0: xc - r, x1: xc + r, r, trigX: xc - lead - vd * C.tell, st: 'wait', t: 0, z: -1, rot: 0, look: giantLook(this.cur.id), seed: c.rng(), easy, smashed: false, scene: this.cur.id, art: !!(OBST_ART[GIANT_OF[this.cur.id]] && obstOn(this.cur.id)) };
  this.haz2.push(o); o.hz = this.hazard({ type: 'obs', x: xc - r, x1: xc + r, h: 2 * r, act: 'full', ref: o, giant: o });
  this.clearUntil = Math.max(this.clearUntil, this.jumpLand(c, xc - r - vd * 0.4, 0.24) + vd * (0.25 + ZONE_SPARE), xc + r + vd * 0.6); this.runTo(this.clearUntil, 0.22);
  return o;
};
World.prototype.hz2GiantC = function (c, kind, def, easy) {
  const C = GIANT.chase; const vd = softCapAt(this.last().x); const vb = vd * (easy ? C.kEasy : C.k); const G = vd * C.G; const T = easy ? C.TEasy : C.T;
  const xs = Math.max(this.last().x + G + 300, this.forcedX(c, 200)); this.runTo(xs, 0.27);
  const x0 = xs - G; const xe = x0 + vb * T; this.runTo(xe + vd * 0.9, 0.27);
  const o = { fam: 'chase', kind, giant: true, x: x0, xs, xe, x0, x1: xe, r: def.r, vb, st: 'wait', t: 0, rot: 0, look: giantLook(this.cur.id), seed: c.rng(), easy, smashed: false, scene: this.cur.id, art: !!(OBST_ART[GIANT_OF[this.cur.id]] && obstOn(this.cur.id)) };
  this.haz2.push(o);
  this.clearUntil = Math.max(this.clearUntil, xe + vd * 0.9); this.runTo(this.clearUntil, 0.22);
  return o;
};
// runtime: the tell, the release, the motion; the end (gone in front, or smashed on the buttress)
function giantStep(r, w, o, dt) {
  if (o.smashed) return;
  if (o.fam === 'cross') {
    const C = GIANT.cross;
    if (o.st === 'wait' && r.x >= o.trigX) { o.st = 'tell'; o.t = -C.tell; if (!demo) { Sound.rumble(); if (r.x > o.x - 2600) firstMeetHint({ ref: o }); } }
    if (o.st === 'wait') return;
    o.t += dt; o.z = giantCrossZ(o.t); if (o.t > 0) { o.st = 'roll'; o.rot += dt * 7; }
    if (o.t > 0 && !demo && Math.abs(o.x - r.x) < 900 && !reduceMotion.matches) shake = Math.max(shake, giantOnTrack(o.t) ? 3 : 1.5);
    if (o.z >= 1.15) { o.smashed = true; o.gone = true; }
    return;
  }
  if (o.st === 'wait' && r.x >= o.xs) { o.st = 'roll'; if (run && run.stats) { const mb = run.stats.metBy || (run.stats.metBy = {}); mb.giantC = (mb.giantC || 0) + 1; } if (!demo) { Sound.rumble(); firstMeetHint({ ref: o }); } }
  if (o.st !== 'roll') return;
  o.t += dt; o.x += o.vb * dt * Math.cos(Math.atan(w.slope(o.x))); o.rot += o.vb * dt / o.r;
  if (!demo && Math.abs(o.x - r.x) < 700 && !reduceMotion.matches) shake = Math.max(shake, 2);
  if (!demo && ((o.t * 30) | 0) % 2 === 0) spawn(o.x - o.r * 0.6, w.ry(o.x) - 6, -Math.random() * 200, -Math.random() * 260, 0.6, 2 + Math.random() * 3, 'snow');
  if (o.x >= o.xe) { o.smashed = true; o.gone = true; if (!demo) { Sound.smash(); Sound.rumble(); if (!reduceMotion.matches) shake = Math.max(shake, 7); for (let j = 0; j < 30; j++) spawn(o.x + o.r * 0.6, w.ry(o.x) - o.r, (Math.random() - 0.7) * 520, -Math.random() * 420, 0.9, 3 + Math.random() * 5, 'chunk'); } }
}
// where a giant is a danger right now: its centre on the track, or null
function giantPos(o, w) {
  if (o.smashed || o.st === 'wait') return null;
  if (o.fam === 'cross') return giantOnTrack(o.t) ? { x: o.x, cy: w.ry(o.x) - o.r } : null;
  return { x: o.x, cy: w.ry(o.x) - o.r };
}
function giantHitTest(r, w, o) {
  const p = giantPos(o, w); if (!p || Math.abs(p.x - r.x) > 200 || r.att) return false;
  const bx = r.x + Math.sin(r.ang) * 26; const by = r.y - Math.cos(r.ang) * 26; const rr = o.r * GIANT.hitK;
  return Math.hypot(bx - p.x, by - p.cy) < rr + 10 || Math.hypot(r.x - p.x, r.y - 4 - p.cy) < rr + 2;
}
// the shared jump check: a plain jump taken `delay` s from now (speeds held), does it clear the giant? 'ok' / 'hit' / 'land'
// (lands with it still to come) / 'none' (it is not in the way). m: the slope; at constant speeds on a straight slope.
function giantSim(rx, v, o, m, delay, oT, oX) {
  const th = Math.atan(m); const jv = PHYS.jumpV * jumpScale(v); const dt = 1 / 120; const rr = o.r * GIANT.hitK;
  let x = rx + v * Math.cos(th) * delay; let y = m * x - 1; let vx = v * Math.cos(th) + Math.sin(th) * jv * 0.6; let vy = Math.max(-PHYS.vyMax, v * Math.sin(th) - Math.cos(th) * jv);
  const chase = o.fam === 'chase'; const vbx = chase ? o.vb * Math.cos(th) : 0; let t = oT + delay; let xb = oX + vbx * delay; let met = false;
  for (let i = 0; i < 400; i++) {
    vy += G0 * dt; x += vx * dt; y += vy * dt; t += dt; xb += vbx * dt;
    const on = chase || o.always ? true : giantOnTrack(t); const cy = m * xb - o.r;
    if (on) { const bx = x + Math.sin(th) * 26; const by = y - Math.cos(th) * 26; if (Math.hypot(bx - xb, by - cy) < rr + 10 || Math.hypot(x - xb, y - 4 - cy) < rr + 2) return 'hit'; if (Math.abs(x - xb) < rr + 60) met = true; }
    if (vy > 0 && y >= m * x) {
      if (chase) return xb - rr > x + 30 ? 'ok' : 'land';
      if (x > xb + rr + 10) return met ? 'ok' : 'none';
      return 'land';
    }
  }
  return 'land';
}

/* ---------------- drawing ---------------- */
function drawGiantBall(o, P, t, x, cy, r, alpha) {
  ctx.save(); ctx.globalAlpha *= alpha;
  const small = GIANT_OF[o.scene] || 'snowball'; const A = OBST_ART[small]; const src = A && o.art ? obstSrc(o.scene, A.g) : null; const rec = src ? Art.rec(src) : null;
  ctx.fillStyle = 'rgba(16,12,30,0.32)'; ctx.beginPath(); ctx.ellipse(x, world.ry(x) + 3, r * 0.95, 9, Math.atan(world.slope(x)), 0, TAU); ctx.fill();
  ctx.save(); ctx.translate(x, cy); ctx.rotate(o.rot || 0);
  if (rec && rec.vb) { const vb = rec.vb; const kb = 2 * r / Math.max(1, vb[2]); ctx.translate(-vb[2] / 2 * kb, -vb[3] / 2 * kb); artPart(src, vb[0], vb[1], vb[2], vb[3], kb); }
  else drawBallLook(o.look, r, P, t);
  ctx.restore();
  const sh = ctx.createLinearGradient(0, cy - r, 0, cy + r); sh.addColorStop(0, 'rgba(20,14,40,0)'); sh.addColorStop(0.5, 'rgba(20,14,40,0.2)'); sh.addColorStop(1, 'rgba(20,14,40,0.6)');
  ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(x, cy, r, 0, TAU); ctx.fill();
  const ow = Math.max(1.4, 1.5 / ((cam && cam.s) || 1));
  ctx.strokeStyle = dzBody(P, [30, 26, 46], 0.6); ctx.lineWidth = Math.max(5, 3 * ow); ctx.beginPath(); ctx.arc(x, cy, r - 1.5, 0, TAU); ctx.stroke();
  ctx.strokeStyle = DZ.warnA; ctx.lineWidth = Math.max(2.5, 1.6 * ow); ctx.beginPath(); ctx.arc(x, cy, r + 2 * Math.max(1, ow / 1.4), 0, TAU); ctx.stroke();
  ctx.strokeStyle = DZ.rim; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, cy, r - 5, Math.PI * 0.62, Math.PI * 1.38); ctx.stroke();
  ctx.restore();
}
function drawGiant(o, P, t, w) {
  if (o.gone && o.fam === 'cross') { drawGiantChute(o, P, w); return; }
  if (o.fam === 'cross') {
    drawGiantChute(o, P, w); if (o.st === 'wait' || o.gone) return;
    const gy = w.ry(o.x); const z = o.z; const r = o.r;
    if (o.st === 'tell') { ctx.fillStyle = rgbStr(P.snowHi, 0.8); for (let k = 0; k < 6; k++) { const f = ((t * 3 + k / 6) % 1); ctx.beginPath(); ctx.arc(o.x - 300 + k * 14, gy - 330 + f * 60, 3 + f * 3, 0, TAU); ctx.fill(); } }
    const far = Math.max(0, -z); const near = Math.max(0, z); const s = z < 0 ? 1 - 0.45 * far : 1 + 0.35 * near;
    const bx = o.x - 300 * far + 140 * near; const by = gy - r * s - 300 * far + 90 * near + 2; const a = z > 0.85 ? Math.max(0, (1.15 - z) / 0.3) : 1;
    if (z < 0) { ctx.save(); ctx.globalAlpha = 0.55 + 0.45 * (1 - far); drawGiantBall(o, P, t, bx, by, r * s, 1); ctx.restore(); } else drawGiantBall(o, P, t, bx, by, r * s, a);
    return;
  }
  // chase: the buttress it smashes on (in sight from the start), the ball, the left-edge warning while it is off screen
  const xe = o.xe; const ge = w.ry(xe); const rc = GIANT_ROCK[o.look] || [150, 140, 150]; // (round 23) the buttress in the scene's own rock / ice / timber, faceted, with snow on it
  const facet = (pts, c) => { ctx.fillStyle = c; ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(xe + px, ge + py) : ctx.moveTo(xe + px, ge + py))); ctx.closePath(); ctx.fill(); };
  facet([[-40, 12], [-24, -150], [20, -232], [96, -250], [170, -170], [190, w.ry(xe + 190) - ge + 12]], rgbStr(mixRgb(rc, P.deep, 0.3)));
  facet([[-24, -150], [20, -232], [60, -200], [30, -110]], rgbStr(mixRgb(rc, P.snowHi, 0.25))); facet([[96, -250], [170, -170], [120, -120], [80, -190]], rgbStr(mixRgb(rc, P.dark, 0.35)));
  facet([[14, -236], [98, -254], [120, -244], [40, -224]], rgbStr(P.snowTop)); dzStripes(xe - 30, ge - 120, 16, 112);
  if (o.st !== 'roll' || o.smashed) return;
  const cy = w.ry(o.x) - o.r; drawGiantBall(o, P, t, o.x, cy, o.r, 1);
  const left = cam.x - W / 2 / cam.s; if (o.x + o.r < left + 10 && R) { const ax = left + 18 / cam.s; const ay = w.ry(ax) - 110; const pul = 0.6 + 0.4 * Math.sin(t * 14); ctx.fillStyle = `rgba(${DANGER},${pul})`; ctx.beginPath(); ctx.moveTo(ax + 34, ay); ctx.lineTo(ax, ay - 26); ctx.lineTo(ax, ay + 26); ctx.closePath(); ctx.fill(); ctx.fillStyle = DZ.warnB; ctx.beginPath(); ctx.arc(ax - 4, ay, 6, 0, TAU); ctx.fill(); }
}
// the crossing's chute: a groove down the hillside behind the track and a striped mark across the snow where it crosses
function drawGiantChute(o, P, w) {
  const gy = w.ry(o.x); const rc = GIANT_ROCK[o.look] || [200, 205, 220]; ctx.fillStyle = dzBack(P, rc); ctx.beginPath(); ctx.moveTo(o.x - 360, gy - 360); ctx.lineTo(o.x - 250, gy - 380); ctx.lineTo(o.x + o.r, gy - 10); ctx.lineTo(o.x - o.r, gy - 4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = rgbStr(mixRgb(rc, P.dark, 0.3), 0.5); for (let k = 0; k < 14; k++) { const u = hash(k * 1.7 + o.seed) ; const v2 = hash(k * 3.1 + o.seed); ctx.beginPath(); ctx.arc(o.x - 330 + u * 300 + v2 * 40, gy - 360 + u * 340, 3 + v2 * 5, 0, TAU); ctx.fill(); } // (round 23) scree / snow clods down the chute
  ctx.strokeStyle = rgbStr(P.dark, 0.25); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(o.x - 330, gy - 362); ctx.lineTo(o.x - o.r * 0.6, gy - 8); ctx.moveTo(o.x - 280, gy - 372); ctx.lineTo(o.x + o.r * 0.6, gy - 10); ctx.stroke();
  ctx.save(); ctx.translate(o.x, gy); ctx.transform(1, w.slope(o.x), 0, 1, 0, 0); dzStripes(-o.r, -2, 2 * o.r, 5); ctx.restore();
}
// the code look of a ball (the small rollers' drawings), centred at 0,0
function drawBallLook(look, r, P, t) {
  switch (look) {
    case 'snowball': ctx.fillStyle = dzBody(P, [140, 150, 186], 0.48); ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.fillStyle = dzBody(P, [150, 160, 186], 0.3); ctx.beginPath(); ctx.arc(r * 0.18, r * 0.24, r * 0.6, 0, Math.PI); ctx.fill(); ctx.strokeStyle = dzBody(P, [120, 130, 160], 0.3); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0.4, 2.2); ctx.stroke(); break;
    case 'iceball': ctx.fillStyle = dzBody(P, [90, 150, 200], 0.3); ctx.beginPath(); for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.fillStyle = rgbStr(P.accent, 0.45); ctx.beginPath(); ctx.moveTo(-r * 0.4, -r * 0.3); ctx.lineTo(r * 0.2, -r * 0.6); ctx.lineTo(r * 0.1, 0); ctx.fill(); break;
    case 'barrel': ctx.fillStyle = dzBody(P, [150, 98, 62], 0.3); ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.strokeStyle = dzBody(P, [30, 30, 40], 0.5); ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, r - 5, 0, TAU); ctx.stroke(); ctx.lineWidth = 3; ctx.beginPath(); for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI; ctx.moveTo(Math.cos(a) * (r - 6), Math.sin(a) * (r - 6)); ctx.lineTo(-Math.cos(a) * (r - 6), -Math.sin(a) * (r - 6)); } ctx.stroke(); break;
    case 'log': ctx.fillStyle = dzBody(P, [170, 130, 92], 0.28); ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.strokeStyle = dzBody(P, [100, 70, 50], 0.4); ctx.lineWidth = 3; for (const k of [0.75, 0.5, 0.25]) { ctx.beginPath(); ctx.arc(0, 0, r * k, 0, TAU); ctx.stroke(); } ctx.strokeStyle = rgbStr([226, 222, 212]); ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(0, 0, r - 4, 0, TAU); ctx.stroke(); break;
    case 'boulder': ctx.fillStyle = dzBody(P, [170, 90, 66], 0.38); ctx.beginPath(); for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.fillStyle = rgbStr(P.dark, 0.3); ctx.beginPath(); ctx.arc(r * 0.2, r * 0.2, r * 0.55, 0, Math.PI); ctx.fill(); break;
    default: ctx.fillStyle = dzBody(P, [50, 30, 36], 0.5); ctx.beginPath(); for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.strokeStyle = rgbStr([255, 140, 40], 0.75 + 0.2 * Math.sin(t * 9)); ctx.lineWidth = 4; ctx.beginPath(); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + 0.3; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85); } ctx.stroke();
  }
}

// (the plain-jump table) a giant: the window of take-off moments that clear it, at each speed. Crossing: a plain jump over it
// standing on the track (the worst case: it stays on for the whole flight); chasing: a plain jump as it comes up from behind
// at its speed (k x the soft cap). Plus the speed answers: a full brake from the crossing's tell, racing through a chase.
function giantRows() {
  const rows = []; const m = 0.24; const mC = 0.27; const RH = 70;
  for (const [sn, X] of [['unlock', 5600 * PX_PER_M], ['late', 32000 * PX_PER_M]]) {
    const S = speedLevel(X); const speeds = [['brake', S * BRAKE.refMin * BRAKE.k], ['cruise', S], ['race', Math.min(PHYS.vMax - 40, S * PHYS.tuckCap + 60)]];
    for (const [vn, v] of speeds) {
      const oX = { fam: 'cross', r: GIANT.r, always: true }; let first = null; let last = null; let best = 0; let run0 = 0; const st = 4;
      for (let d = 0; d <= v * 1.5; d += st) { const q = giantSim(-d, v, oX, m, 0, 0, 0); if (q === 'ok') { run0 += st; best = Math.max(best, run0); if (first == null) first = d; last = d; } else run0 = 0; }
      rows.push({ biome: '*', kind: 'giantX', type: 'cross', speed: sn + ' ' + vn, v: Math.round(v), slope: m, h: 2 * GIANT.r, window: +(best / v).toFixed(3), ok: vn === 'brake' ? true : best / v >= 0.3, note: vn === 'brake' ? 'a braking rider passes behind it (see the timing row)' : '' });
      for (const k of [GIANT.chase.k, GIANT.chase.kEasy]) {
        const vb = S * k; if (vb <= v) { rows.push({ biome: '*', kind: 'giantC', type: 'chase', speed: sn + ' ' + vn + ' k' + k, v: Math.round(v), vb: Math.round(vb), slope: mC, window: null, ok: true, note: 'it never catches this speed' }); continue; }
        const oC = { fam: 'chase', r: GIANT.r, vb }; let bestC = 0; let runC = 0;
        for (let d = 0; d <= (vb - v) * 2; d += 2) { const q = giantSim(0, v, oC, mC, 0, 0, -d); if (q === 'ok') { runC += 2; bestC = Math.max(bestC, runC); } else runC = 0; }
        const caughtAt = (S * GIANT.chase.G) / (vb - v); const T = k === GIANT.chase.k ? GIANT.chase.T : GIANT.chase.TEasy;
        rows.push({ biome: '*', kind: 'giantC', type: 'chase', speed: sn + ' ' + vn + ' k' + k, v: Math.round(v), vb: Math.round(vb), slope: mC, window: +(bestC / (vb - v)).toFixed(3), caughtAfter: +caughtAt.toFixed(2), smashesAfter: T, ok: vn === 'brake' ? true : caughtAt > T + 0.2 || bestC / (vb - v) >= 0.3, note: vn === 'brake' ? 'braking is the wrong answer to a chase: let go and race or jump' : '' });
      }
    }
    // the crossing's timing at the soft cap: a full brake from the tell, racing from the tell
    const C = GIANT.cross; const L = S * (C.tell + C.to + C.on / 2); const enter = C.tell + C.to; const leave = enter + C.on;
    const tgt = S * BRAKE.refMin * BRAKE.k; let x = 0; let v = S; let t = 0; while (x < L && t < 6) { v += (tgt - v) * BRAKE.rate / 120; x += v / 120; t += 1 / 120; } // (the brake's exponential approach, as in groundStep)
    rows.push({ biome: '*', kind: 'giantX', type: 'cross timing', speed: sn, v: Math.round(S), braked: +t.toFixed(2), leaves: +leave.toFixed(2), margin: +(t - leave).toFixed(2), ok: t - leave >= 0.3, note: 'full brake from the tell: arrival after it has left the track' });
  }
  return rows;
}
// the bots (all autopilots): a crossing one is ridden through when it will not be on the track as they pass, else jumped at
// the middle of the clearing window; a chase is raced when racing keeps them ahead until it smashes, else jumped at the
// middle of the window (the human-like bots a little off the middle). 'jump' / 'race' / null
function giantPilot(r, w, v, HP) {
  if (!r.grounded || r.att) return null;
  for (let i = 0; i < w.haz2.length; i++) {
    const o = w.haz2[i]; if (!o.giant || o.smashed) continue; const rr = o.r * GIANT.hitK; const m = w.slope(o.x);
    if (o.hbOff == null) o.hbOff = HP ? (Math.random() - 0.5) * 0.1 : 0;
    if (o.fam === 'cross') {
      if (o.x + rr < r.x || o.x - r.x > v * 2.4) continue;
      const C = GIANT.cross; const oT = o.st === 'wait' ? -C.tell - Math.max(0, o.trigX - r.x) / v : o.t;
      const tIn = (o.x - rr - 40 - r.x) / v + oT; const tOut = (o.x + rr + 20 - r.x) / v + oT;
      if (tOut < C.to || tIn > C.to + C.on) return null; // it will not be on the track as we pass
      return giantJumpNow(r, v, o, m, oT, o.x, o.hbOff);
    }
    if (o.st !== 'roll' || o.x - rr > r.x + 40 || r.x > o.xe + 60) continue;
    const canRace = DBG.autopilot !== 'tapper' && DBG.autopilot !== 'crawler'; const race = canRace ? Math.min(PHYS.vMax - 40, softCapAt(r.x) * PHYS.tuckCap + 60) : v; const gap = r.x - 30 - (o.x + rr);
    const tCatch = o.vb > race ? gap / (o.vb - race) : Infinity; const tEnd = (o.xe - o.x) / o.vb;
    if (tCatch > tEnd + 0.15) { if (canRace && !(HP && o.hbOff > 0.03)) return 'race'; if (!canRace) return null; } // (some human-like riders jump it instead)
    return giantJumpNow(r, v, o, m, o.t, o.x, o.hbOff);
  }
  return null;
}
function giantJumpNow(r, v, o, m, oT, oX, off) {
  let first = null; let last = null;
  for (let d = 0; d <= 1.2; d += 1 / 60) { if (giantSim(r.x, v, o, m, d, oT, oX) === 'ok') { if (first == null) first = d; last = d; } else if (first != null) break; }
  if (first == null) return null; const mid = (first + last) / 2 + (off || 0);
  return mid <= 1 / 100 ? 'jump' : null;
}
// a chase is on: the ball rolling behind the rider (the braking bots let go of the brake: braking is the wrong answer)
const giantChaseOn = (w, r) => w.haz2.some((o) => o.fam === 'chase' && o.st === 'roll' && !o.smashed && o.x < r.x + 60 && r.x < o.xe + 60);
