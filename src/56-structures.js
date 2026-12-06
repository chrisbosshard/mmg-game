/* ======================================================================
 * Round 18: structures that take the rider off the slope, a challenge each, and the rebuilt Alps chairlift.
 * Every one is optional. Its line starts low (a tap hops onto it, like a rail) on a crest or at a station, then the
 * slope drops away under it: the rider runs three or more rider heights over the ground for 1.5 s or more. It ends on a
 * station, on the ground or at a marked take-off over a landing hill. A rider who misses the entry rides the clear slope
 * underneath (a big step-down, nothing else). The Pro form adds hops: the line is cut into pieces, every piece ends on
 * a support, and each hop pays as a chain. The ski jump's Pro form is a farther K-line instead.
 *   world.structs: what is drawn (supports, bodies, stations) and framed by the camera. The rideable pieces are Paths
 *   with p.st pointing at their structure; the last piece carries the completion bonus (p.structEnd).
 * ==================================================================== */
SCORE.struct = 60;
// how far along a line of grade g a full jump off it at speed v carries before coming down on the line again
const hopAlong = (v, g) => { const th = Math.atan(g); const jv = PHYS.jumpV * jumpScale(v); const vx = v * Math.cos(th) + Math.sin(th) * jv * 0.6; let vy = Math.max(-PHYS.vyMax, v * Math.sin(th) - Math.cos(th) * jv); let x = 0; let y = 0; for (let i = 0; i < 900; i++) { vy += G0 / 120; x += vx / 120; y += vy / 120; if (vy > 0 && y >= g * x) return x; } return x; };
// the line's y at x (lines are sampled every 10 px)
function lineAt(L, x) { const i = clamp((x - L[0].x) / 10, 0, L.length - 1.001); const k = Math.floor(i); const f = i - k; return L[k].y + (L[k + 1].y - L[k].y) * f; }
// the highest drawn point of a structure at x (camera framing), from its samples
function structTop(st, x) { const T = st.top; const i = clamp(Math.round((x - st.x0) / 40), 0, T.length - 1); return T[i]; }
World.prototype.finishStruct = function (st, over) {
  // samples of the structure's top for the camera, every 40 px: the line (or the stations) minus what stands above it
  const T = []; for (let x = st.x0; x <= st.x1; x += 40) { const onLine = x >= st.line[0].x && x <= st.line[st.line.length - 1].x; T.push(onLine ? lineAt(st.line, x) - over : this.ry(x) - over); }
  for (const s of st.sup) { const i = Math.round((s.x - st.x0) / 40); if (i >= 0 && i < T.length && s.over != null) T[i] = Math.min(T[i], s.top - s.over); }
  st.top = T; this.structs.push(st); return st;
};
// the rideable pieces of a line, cut at the breaks: a hop chain in the Pro form, the completion bonus on the last piece
World.prototype.structPieces = function (st, pts, breaks, def, hard) {
  const pieces = []; let cur = [];
  for (const q of pts) { if (breaks.some((b) => q.x > b[0] && q.x < b[1])) { if (cur.length > 1) pieces.push(cur); cur = []; } else { if (def.cutSteps && cur.length && Math.abs(q.y - cur[cur.length - 1].y) > 4) { if (cur.length > 1) pieces.push(cur); cur = []; } cur.push(q); } } // (cutSteps: a level piece per house, a drop between them)
  if (cur.length > 1) pieces.push(cur);
  const g = ++this.groupId; const n = pieces.length; st.pieces = [];
  // (round 19) the hop chain counts the stretches between breaks: with cutSteps a stretch is several pieces (one per house),
  // ridden one onto the next without a jump; the jump (and the hop) is only over a break
  const seg = pieces.map((pp) => breaks.filter((b) => b[1] <= pp[0].x).length); const ns = seg[n - 1] + 1;
  pieces.forEach((pp, i) => {
    const chain = ns > 1 && (hard || !def.cutSteps); const brk = i < n - 1 && seg[i + 1] !== seg[i]; const p = new Path(def.path, 'ride', pp, { st, endJump: (brk && chain) || !!def.endJump, hop: chain ? { g, i: seg[i], n: ns, id: def.id, name: def.hopName, hard } : null, structEnd: i === n - 1 && !def.noEnd ? { id: def.id, name: hard ? def.pro : def.name, hard } : null });
    this.paths.push(p); this.hints.push({ type: 'rail', x: p.bx0, x1: p.bx1, p }); this.heartsOnPath(p, 64, 34); st.pieces.push(p);
    if (i < n - 1 && (brk || !def.cutSteps)) { const e = pp[pp.length - 1]; const e0 = pp[pp.length - 3]; const th = Math.atan2(e.y - e0.y, e.x - e0.x); const sp = clamp(this.lipSpeed(st.line[0].x) * 0.97, 700, 1500); const jv = PHYS.jumpV * jumpScale(sp); this.ballisticHearts(e.x, e.y, sp * Math.cos(th) + Math.sin(th) * jv * 0.6, sp * Math.sin(th) - Math.cos(th) * jv, 6, 0.1); }
  });
  return pieces;
};

/* ---------------- the Alps chairlift ----------------
 * An upper station on a level platform at a cliff top, two (sometimes three) towers down the valley, a lower station on
 * a level platform with an unloading ramp. The haul cable runs from bullwheel to bullwheel over every tower head and sags
 * between them; chairs hang under it at even spacing. The rider jumps onto the cable from the upper platform and grinds
 * it down the valley (the chairs hang below, out of the way), and drops off onto the unloading ramp before the lower
 * station. Pro: every tower head has a sheave guard over the cable: hop over each one to keep the chain. */
World.prototype.pLift = function (c) {
  const hard = hardAt(this, c); const rng = c.rng; const id = 'chairlift';
  this.optStart(c, 0.16); this.straight(240, 0.12); this.run(160, 0.02);
  const pl = this.last(); this.run(420, 0); const lip = this.last(); // the upper station's level platform
  const D = 330 + rng() * 60; const bwH = 104; // the bullwheels stand this high over their platforms
  this.addPt(lip.x + 40, lip.y + D * 0.4, 1.0); this.addPt(lip.x + 380, lip.y + D, 0.6);
  this.gaps.push({ x0: lip.x, x1: lip.x + 40, lip: true, lipY: lip.y, landY: lip.y + D * 0.4, kind: 'kick', depth: 900 });
  this.decor.push({ x: lip.x, kind: 'cliffEdge', y: lip.y, drop: D, dx: 380 });
  // spans long enough that a Pro hop over a tower head (at the fastest cable speed) comes down on the next span
  const vTop = Math.min(PHYS.vMax - 40, softCapAt(lip.x) * PHYS.tuckCap + 40); const nS = 3;
  const span = Math.max(1000, hopAlong(vTop, 0.3) + 360, c.vr * 0.85); const X = nS * span + 260; // bullwheel to bullwheel (the last span carries the unloading stretch too)
  const xb0 = lip.x - 60; const yb0 = lip.y - bwH;
  this.straight(X * 0.42, 0.46); this.straight(X * 0.26, 0.26); this.straight(X * 0.2, 0.08);
  this.run(140, 0); const lp = this.last(); // the lower platform
  const xb1 = xb0 + X; this.runTo(xb1 + 360, 0); const le = this.last(); const yb1 = le.y - bwH;
  this.addPt(le.x + 40, le.y + 70, 0.6); this.gaps.push({ x0: le.x, x1: le.x + 40, lipY: le.y, landY: le.y + 70, kind: 'kick', depth: 900 });
  this.straight(700, 0.42);
  // towers along the chord, their heads a little above it; the cable sags 3.5 % of each span between supports
  const chord = (x) => yb0 + (yb1 - yb0) * (x - xb0) / (xb1 - xb0);
  const S = [{ x: xb0, y: yb0 }]; for (let k = 1; k < nS; k++) { const x = xb0 + span * k + (rng() - 0.5) * 60; S.push({ x, y: chord(x) - 8 }); } S.push({ x: xb1, y: yb1 });
  const line = []; let k = 0; for (let x = xb0; x <= xb1 + 0.1; x += 10) { while (k < S.length - 2 && x > S[k + 1].x) k++; const a = S[k]; const b = S[k + 1]; const L = b.x - a.x; const t = clamp((x - a.x) / L, 0, 1); line.push({ x, y: a.y + (b.y - a.y) * t + 4 * 0.035 * L * t * (1 - t) }); } // sampled every 10 px (lineAt relies on it)
  // the rideable cable: from just past the upper bullwheel to the unloading point (in the Pro form cut at each tower)
  const xr0 = xb0 + 40; const xr1 = xb1 - 260; const pts = line.filter((q) => q.x >= xr0 && q.x <= xr1);
  const breaks = hard ? S.slice(1, -1).map((s) => [s.x - 80, s.x + 80]) : [];
  const st = { kind: 'lift', id, hard, x0: pl.x - 40, x1: le.x + 40, xEnd: xr1, line, seed: rng(), held: [[xb0, xb1]], sup: S.slice(1, -1).map((s) => ({ x: s.x, top: s.y, foot: this.ry(s.x) + 12, w: 40, over: 40, tower: true })), up: { x: xb0, y: lip.y, pl: pl.x }, down: { x: xb1, y: le.y, lp: lp.x }, breaks, ends: [] };
  this.structPieces(st, pts, breaks, { id, path: 'liftCable', name: 'Chairlift', pro: 'Pro chairlift', hopName: 'Pro tower hop' }, hard);
  this.finishStruct(st, 60);
  const e = pts[pts.length - 1]; const e0 = pts[pts.length - 3];
  this.maybeItem(e.x + 170, e.y - 12, { line: 'end of the chairlift' }, 0.3);
  const c2 = this.ctx(e.x); c2.v = Math.max(c.v, c2.v); // the lift is long: the design speed at its end
  this.jumpZoneFrom(c2, e.x, e.y - 1, Math.atan2(e.y - e0.y, e.x - e0.x), 0.42); this.launchZone(c2, le.x, le.y, PHYS.jumpV, 0.42); // off the cable, or a jump off the lower platform's edge
  st.clearX = this.clearUntil; this.challenge(id, pl.x, hard); // (not a big air: the next one comes due right after it)
};

/* ---------------- the other structures: one generator, a layout and a drawing each ----------------
 * The site: an approach, a crest the line starts on (lift0 above the snow), a drop (a cliff, or a retaining wall), the
 * ground below running parallel to the line, and past the line's end a landing hill ('drop': the line ends at a marked
 * take-off) or the line ramps down to the snow ('ground'). Sizes are in seconds of riding, so they grow with the speed. */
World.prototype.pHigh = function (c, def) {
  const hard = hardAt(this, c); const rng = c.rng; const lift0 = def.lift0 || 26; const D = def.drop[0] + rng() * def.drop[1];
  this.optStart(c, 0.16); this.straight(240, 0.12); this.run(160, def.crestG);
  const a = this.last(); const xa = a.x + 20; this.run(def.crest, def.crestG); const lip = this.last();
  const vTop = Math.min(PHYS.vMax - 40, softCapAt(lip.x) * PHYS.tuckCap + 40); const hopMax = hopAlong(vTop, def.gL);
  const head = lip.x + (def.wall ? 44 : 380) - xa; // the entry and the drop
  let total = head + Math.max(def.minLen, c.vr * def.secs); const breaks = [];
  if (hard && def.breaks) { const n = def.breaks + 1; const bw = def.bw; const Lp = Math.max(hopMax + 240, (total - (n - 1) * bw) / n, head + 300); total = n * Lp + (n - 1) * bw; for (let k = 1; k < n; k++) { const b0 = xa + k * Lp + (k - 1) * bw; breaks.push([b0, b0 + bw]); } }
  const xm = xa + total; // the end of the high part
  if (def.wall) this.addPt(lip.x + 44, lip.y + D, Math.max(0.3, def.g)); else { this.addPt(lip.x + 40, lip.y + D * 0.4, 1.0); this.addPt(lip.x + 380, lip.y + D, Math.max(0.45, def.g + 0.25)); }
  this.gaps.push({ x0: lip.x, x1: lip.x + (def.wall ? 44 : 40), lip: true, lipY: lip.y, landY: lip.y + (def.wall ? D : D * 0.4), kind: 'kick', depth: 900 });
  if (def.wall) this.decor.push({ kind: 'terrace', style: def.wall, x: a.x - 160, x1: lip.x, y: lip.y, drop: D, seed: rng() }); else this.decor.push({ x: lip.x, kind: 'cliffEdge', y: lip.y, drop: D, dx: 380 });
  this.run(260, def.g);
  const st = { kind: def.kind, id: def.id, hard, x0: a.x - 80, x1: 0, xa, lip, D, g: def.g, breaks, seed: rng(), sup: [], ends: [] };
  const L0 = def.layout ? def.layout(st, this, c, xa, xm) : null; // supports, and the line's own shape (offset from the plain line)
  if (def.end === 'drop') { this.runTo(xm + 220, def.g); this.straight(1100, def.land || 0.52); } else this.runTo(xm + 200, def.g);
  // the line: the crest's grade, easing into the structure's grade past the drop, then the structure's own shape
  const pts = []; let y = this.ry(xa) - lift0; let x = xa;
  for (; x <= xm + 0.1; x += 10) { const gr = x < lip.x + 40 ? def.crestG : lerp(def.crestG, def.gL, smooth01((x - lip.x - 40) / 320)); pts.push({ x, y: y + (L0 && L0.dy ? L0.dy(x) : 0) }); y += gr * 10; }
  if (def.end === 'ground') { // ramps down (easing to def.gR) until it meets the snow; the ground runs on far enough first
    const hm = this.ry(xm) - y; this.runTo(xm + 320 + hm / Math.max(0.12, def.gR - def.g) * 1.15, def.g);
    for (let k = 0; k < 500; k++) { const gr = lerp(def.gL, def.gR, smooth01(k / 30)); y += gr * 10; if (y >= this.ry(x) - lift0 - 2) break; pts.push({ x, y }); x += 10; }
  }
  st.line = pts; st.xEnd = pts[pts.length - 1].x; st.x1 = st.xEnd + (def.tail || 80);
  st.held = []; { let h0 = pts[0].x; for (const b of breaks) { st.held.push([h0, b[0]]); h0 = b[1]; } st.held.push([h0, st.xEnd]); } // the parts of the body that carry the line
  if (L0 && L0.after) L0.after(st, this, c);
  this.structPieces(st, pts, breaks, def, hard);
  this.finishStruct(st, def.over || 60);
  const e = pts[pts.length - 1]; const e0 = pts[pts.length - 3]; const th = Math.atan2(e.y - e0.y, e.x - e0.x); const c2 = this.ctx(e.x); c2.v = Math.max(c.v, c2.v); // the design speed at its end
  if (def.end === 'drop') { st.takeoff = { x: e.x, y: e.y }; this.jumpZoneFrom(c2, e.x, e.y - 1, th, def.land || 0.52); }
  else { this.clearUntil = Math.max(this.clearUntil, e.x + c2.v * 0.5); this.jumpZoneFrom(c2, e.x, e.y - 1, th, def.g); } // rolled or jumped off its foot
  this.maybeItem(e.x + 140, Math.min(e.y + 20, this.ry(e.x + 140) - 70), { line: 'end of the ' + def.name.toLowerCase() }, 0.3);
  st.clearX = this.clearUntil; if (def.big) this.lastBigX = e.x; this.challenge(def.id, a.x, hard); // only the ski jump is a big air itself: after any other structure the next big air comes due at once
  return st;
};
const STRUCT_DEFS = {
  // Zurich: a row of old-town houses stepping down a steep lane; their roof ridges are the line (Pro: alleys to hop)
  rooftops: { id: 'rooftops', kind: 'houses', path: 'roof', name: 'Rooftop run', pro: 'Pro rooftop run', hopName: 'Pro roof hop', cutSteps: true, drop: [300, 40], crest: 200, crestG: 0.04, g: 0.2, gL: 0.16, secs: 2.0, minLen: 2000, end: 'drop', breaks: 2, bw: 150, lift0: 52, over: 70, tail: 40,
    layout: (st, w, c, xa, xm) => { // houses ~250-330 wide, level ridges, a step down at each party wall (an alley in the Pro form)
      const H = []; let x = xa - 30;
      while (x < xm - 120) { let wd = 250 + c.rng() * 80; const b = st.breaks.find((q) => q[0] > x + 100 && q[0] < x + wd + 140); let sp = false; if (b) { wd = b[0] - x; if (wd > 330) { wd /= 2; sp = true; } } else if (xm - (x + wd) < 180) wd = xm - x > 330 ? (xm - x) / 2 : xm - x; H.push({ x0: x, x1: x + wd, col: c.rng(), seed: c.rng() }); x = b && !sp ? b[1] : x + wd; } // (round 19) a stretch to a Pro break wider than an art house (330 px) is two houses (cropped when narrow), so no ridden line is left without a house under it // (round 19) never wider than the art's houses (330 px): a long last stretch is two houses
      let prev = -1; for (const h of H) { h.art = (prev + 1 + ((c.rng() * 4) | 0)) % 5; prev = h.art; } // which of the five drawings, never the same twice in a row
      st.houses = H;
      return { after: (s2) => { // each ridge level at the plain line's height near the house's start; a 24 px step down between houses
        const L = s2.line; for (const h of H) h.ridge = lineAt(L, Math.max(L[0].x, h.x0 + 20));
        for (const q of L) { let i = H.findIndex((h) => q.x >= h.x0 && q.x < h.x1); if (i < 0) { const j = H.findIndex((h) => h.x0 > q.x); if (j > 0) { q.y = lerp(H[j - 1].ridge, H[j].ridge, (q.x - H[j - 1].x1) / (H[j].x0 - H[j - 1].x1)); continue; } i = j === 0 ? 0 : H.length - 1; } q.y = H[i].ridge; } // (round 19) each ridge level to the house's end (the art's ridge), a small drop onto the next (in an alley the line is only drawn, never ridden)
        for (const h of H) s2.sup.push({ x: (h.x0 + h.x1) / 2, top: h.ridge, foot: w.ry((h.x0 + h.x1) / 2) + 12, w: h.x1 - h.x0, wall: true });
      } }; } },
  // Crystal Caverns: a natural ice arcade: ice arches on crystal pillars, from the crest across the drop and down to the
  // cave floor (Pro: an arch fallen in; hop the gap between two pillars)
  iceArch: { id: 'iceArch', kind: 'arch', path: 'iceArch', name: 'Ice arches', pro: 'Pro ice arches', hopName: 'Pro arch hop', drop: [320, 40], crest: 160, crestG: 0.04, g: 0.2, gL: 0.12, gR: 0.5, secs: 1.6, minLen: 1500, end: 'ground', breaks: 1, bw: 170, lift0: 26, over: 40, tail: 60 },
  // Oslo: a ski jump: the in-run on a steel trestle from the start hut on the crest, the take-off table, the landing hill
  // with its K-line (Pro: the far, red K-line; only a jump at the table edge reaches it)
  skiJump: { id: 'skiJump', kind: 'skijump', path: 'inrun', name: 'Ski jump', pro: 'Pro ski jump', hopName: 'Ski jump', drop: [260, 40], crest: 140, crestG: 0.06, g: 0.46, gL: 0.46, secs: 1.0, minLen: 1100, end: 'drop', land: 0.62, lift0: 26, over: 150, tail: 40, endJump: true, noEnd: true, big: true,
    layout: (st, w, c, xa, xm) => ({ dy: (x) => { const t = clamp((x - (xm - 420)) / 420, 0, 1); return -(0.46 - 0.06) * 420 * (t * t * t - t * t * t * t / 2); } }) }, // the table: the grade eases from the in-run's to ~0.06 over the last 420 px
  // Aurora Tundra: an old ship frozen fast at the edge of the ice shelf, its bow out over the drop (Pro: a second wreck on a
  // pressure ridge, a hop from the first one's bow)
  icebound: { id: 'icebound', kind: 'ship', path: 'shipDeck', name: 'Icebound ship', pro: 'Pro icebound ship', hopName: 'Pro deck hop', drop: [300, 40], crest: 420, crestG: 0.06, g: 0.14, gL: 0.06, secs: 1.4, /* (round 19) a straight deck, so the delivered hull sections lie on it */ minLen: 1100, end: 'drop', breaks: 1, bw: 190, lift0: 30, over: 230, tail: 120,
    layout: (st, w, c, xa, xm) => ({ after: (s2) => { // each hull: frozen into the shelf at its stern (the first one), held up by pressure ridges of ice blocks over the lower ice
      const L = s2.line; const parts = []; let a0 = L[0].x; for (const b of s2.breaks) { parts.push([a0, b[0]]); a0 = b[1]; } parts.push([a0, L[L.length - 1].x]); s2.parts = parts; s2.ridges = [];
      parts.forEach(([pa, pb], k) => { const len = pb - pa; const depth = Math.min(150, 60 + len * 0.06); const ya = lineAt(L, pa) + depth; const yb = lineAt(L, pb) + depth * 0.8; const keel = (x) => lerp(ya, yb, (x - pa - 40) / (len - 80)) - 4;
        if (k === 0) s2.sup.push({ x: (pa + s2.lip.x) / 2, top: lineAt(L, pa), foot: w.ry((pa + s2.lip.x) / 2) + 12, w: s2.lip.x - pa, hull: true });
        for (let x = k === 0 ? s2.lip.x + 420 : pa + 260; x < pb - 120; x += 640) { s2.ridges.push({ x, top: keel(x) }); s2.sup.push({ x, top: keel(x), foot: w.ry(x) + 12, w: 120, ridge: true }); } });
    } }) },
  // Silver Birch: a treetop walkway: plank platforms round tall birch trunks, rope spans between them, a long stair-span
  // down to the snow at the end (Pro: two spans missing; hop platform to platform)
  walkway: { id: 'walkway', kind: 'walkway', path: 'walkway', name: 'Treetop walk', pro: 'Pro treetop walk', hopName: 'Pro span hop', drop: [300, 40], crest: 160, crestG: 0.05, g: 0.2, gL: 0.18, gR: 0.46, secs: 1.8, minLen: 1800, end: 'ground', breaks: 2, bw: 200, lift0: 30, over: 220, tail: 60,
    layout: (st, w, c, xa, xm) => { // platforms (trunks) every 300-380 px, the Pro breaks span exactly the gaps between two platforms
      const P = [xa + 70]; let x = xa + 70; const B = st.breaks;
      while (x < xm - 200) { const b = B.find((q) => q[0] > x - 10 && q[0] < x + 420); if (b) { if (b[0] - 30 - P[P.length - 1] < 90) P.pop(); P.push(b[0] - 30, b[1] + 30); x = b[1] + 30; } else { x += 300 + c.rng() * 80; if (x < xm - 160) P.push(x); } } // (a gap starting right after a trunk takes that trunk's place)
      P.push(xm + 60); st.trunks = P;
      return { dy: (xx) => { const i = P.findIndex((q) => q > xx); if (i <= 0) return 0; const a0 = P[i - 1] + 30; const b0 = P[i] - 30; if (xx <= a0 || xx >= b0) return 0; const t = (xx - a0) / (b0 - a0); return 4 * 16 * t * (1 - t); },
        after: (s2) => { for (const px of P) { if (px > s2.xEnd - 40) continue; s2.sup.push({ x: px, top: lineAt(s2.line, px), foot: w.ry(px) + 12, w: 60, over: 230, trunk: true }); } } }; } },
  // Vienna: a palm house below the upper terrace, a long glass roof with a dome; entered from the terrace (Pro: two glass
  // houses with a garden between them)
  glasshouse: { id: 'glasshouse', kind: 'glass', path: 'glassRoof', name: 'Glass house roof', pro: 'Pro glass house roof', hopName: 'Pro roof hop', drop: [270, 30], crest: 180, crestG: 0, g: 0.1, gL: 0.1, secs: 1.8, minLen: 1800, end: 'drop', breaks: 1, bw: 200, lift0: 30, wall: 'balustrade', over: 90, tail: 40, land: 0.5,
    layout: (st, w, c, xa, xm) => { // (round 19) laid out like the delivered art: end + bays + dome + bays + end, the line over the dome follows the art's arc
      const parts = []; let x0 = st.lip.x + 44 + 30; for (const b of st.breaks.concat([[xm, xm]])) { parts.push([x0, b[0]]); x0 = b[1]; } st.parts = parts;
      return { after: (s2) => { const L = s2.line; s2.glass = [];
        for (const [p0, p1r] of parts) { const p1 = Math.min(p1r, s2.xEnd); let hs = 0; let nh = 0; for (let x = p0; x <= p1; x += 40) { hs += w.ry(x) - lineAt(L, x); nh++; }
          const k = hs / nh / 380; const nb = Math.max(0, Math.floor(((p1 - p0) / k - 220 - 540) / 400)); const kk = (p1 - p0) / (220 + 540 + 400 * nb); // whole bays: the scale grows a little (the plinth sinks into the snow), never stretched
          const left = Math.floor(nb / 2); const bay = (i) => ({ key: i % 2 ? 'glassBayB' : 'glassBayA', u0: i % 2 ? 480 : 20, uw: 400 });
          const secs = [{ key: 'glassEnd', u0: 1540, uw: 110, mirror: true }]; for (let i = 0; i < left; i++) secs.push(bay(i)); secs.push({ key: 'glassDome', u0: 940, uw: 540, dome: true }); for (let i = left; i < nb; i++) secs.push(bay(i)); secs.push({ key: 'glassEnd', u0: 1540, uw: 110 });
          let x = p0; for (const q of secs) { q.x = x; x += q.uw * kk; }
          const d = secs.find((q) => q.dome); for (const q of L) { if (q.x <= d.x || q.x >= d.x + 540 * kk) continue; q.y += (glassDomeY(940 + (q.x - d.x) / kk) - 220) * kk; }
          s2.glass.push({ p0, p1, k: kk, secs, dome: d }); s2.sup.push({ x: (p0 + p1) / 2, top: lineAt(L, (p0 + p1) / 2), foot: w.ry((p0 + p1) / 2) + 12, w: p1 - p0, wall: true, over: 120 });
        } } };
    } },
  // Barcelona: an old stone aqueduct of arches carried across the hillside on tall piers (Pro: two arches fallen in)
  aqueduct: { id: 'aqueduct', kind: 'aqueduct', path: 'aqueduct', name: 'Aqueduct', pro: 'Pro aqueduct', hopName: 'Pro arch hop', drop: [300, 40], crest: 160, crestG: 0.04, g: 0.18, gL: 0.16, secs: 2.0, minLen: 2000, end: 'drop', breaks: 2, bw: 180, lift0: 30, over: 30, tail: 60,
    layout: (st, w, c, xa, xm) => { // piers every ~210 px; the Pro breaks lie exactly between two piers
      const P = []; let x = st.lip.x + 60; const B = st.breaks;
      while (x < xm - 40) { const b = B.find((q) => q[0] > x - 10 && q[0] < x + 260); if (b) { P.push(b[0] - 22, b[1] + 22); x = b[1] + 22 + 200; } else { P.push(x); x += 200 + c.rng() * 30; } }
      P.push(xm - 22); st.piers = P.filter((q, i) => i === 0 || q - P[i - 1] > 60);
      return { after: (s2) => { for (const px of s2.piers) s2.sup.push({ x: px, top: lineAt(s2.line, Math.min(px, s2.xEnd)) + 34, foot: w.ry(px) + 12, w: 44, pier: true }); s2.sup.push({ x: s2.xa + 40, top: lineAt(s2.line, s2.xa + 40) + 6, foot: w.ry(s2.xa + 40) + 12, w: 60, pier: true, abut: true }); } }; } }
  ,
  // Red Rock Gorge: an old mine trestle: a cart track on timber bents from the mine mouth on the crest across the side canyon
  // (Pro: two bents burnt out; hop the gaps)
  trestle: { id: 'trestle', kind: 'trestle', path: 'track', name: 'Mine trestle', pro: 'Pro mine trestle', hopName: 'Pro trestle hop', drop: [300, 40], crest: 170, crestG: 0.04, g: 0.2, gL: 0.17, secs: 1.9, minLen: 1900, end: 'drop', breaks: 2, bw: 180, lift0: 28, over: 40, tail: 60,
    layout: (st, w, c, xa, xm) => ({ after: (s2) => { const L = s2.line; const xs = []; let x = s2.lip.x + 40; const B = s2.breaks; // bents every ~170 px; one either side of a Pro gap
      while (x < s2.xEnd - 20) { const b = B.find((q) => q[0] > x - 10 && q[0] < x + 200); if (b) { xs.push(b[0] - 20, b[1] + 20); x = b[1] + 20 + 170; } else { xs.push(x); x += 160 + c.rng() * 20; } }
      xs.push(s2.xEnd - 14); s2.bents = xs.filter((q, i) => i === 0 || q - xs[i - 1] > 60); for (const px of s2.bents) s2.sup.push({ x: px, top: lineAt(L, Math.min(px, s2.xEnd)) + 10, foot: w.ry(px) + 12, w: 40, bent: true }); } }) },
  // Volcanic Coast: a geothermal steam pipeline on steel stilts, out of the plant on the crest and down the lava slope, an
  // expansion loop or two on the way (Pro: cut at two valve houses; hop from pipe to pipe)
  pipeline: { id: 'pipeline', kind: 'pipeline', path: 'pipe', name: 'Steam pipeline', pro: 'Pro steam pipeline', hopName: 'Pro pipe hop', drop: [300, 40], crest: 200, crestG: 0.04, g: 0.2, gL: 0.18, secs: 1.9, minLen: 1900, end: 'drop', breaks: 2, bw: 170, lift0: 34, over: 60, tail: 60,
    layout: (st, w, c, xa, xm) => { const loops = []; for (let x = st.lip.x + 600; x < xm - 500; x += 900 + c.rng() * 300) if (!st.breaks.some((b) => x > b[0] - 260 && x < b[1] + 260)) loops.push(x); st.loops = loops;
      return { dy: (x) => { for (const m of loops) if (Math.abs(x - m) < 110) { const t = (x - m) / 110; return -52 * Math.cos(t * Math.PI / 2) ** 2; } return 0; }, // an expansion loop: a hump the rider rides over
        after: (s2) => { const L = s2.line; const xs = []; let x = s2.lip.x + 70; const B = s2.breaks;
          while (x < s2.xEnd - 20) { const b = B.find((q) => q[0] > x - 10 && q[0] < x + 220); if (b) { xs.push(b[0] - 24, b[1] + 24); x = b[1] + 24 + 190; } else { if (!loops.some((m) => Math.abs(m - x) < 60)) xs.push(x); x += 180 + c.rng() * 20; } }
          xs.push(s2.xEnd - 16); s2.stilts = xs.filter((q, i) => i === 0 || q - xs[i - 1] > 60); for (const px of s2.stilts) s2.sup.push({ x: px, top: lineAt(L, Math.min(px, s2.xEnd)) + 30, foot: w.ry(px) + 12, w: 44, stilt: true, valve: B.some((b) => Math.abs(b[0] - 24 - px) < 2 || Math.abs(b[1] + 24 - px) < 2) }); } }; } }
  ,
  // Aurora Tundra: a long bridge of old sea ice on ice pillars across a hollow; it collapses behind the rider (the collapse
  // follows at 70 % of his speed; Pro: 88 %, right behind him). A rider it
  // catches simply drops onto the snow below.
  iceBridge: { id: 'iceBridge', kind: 'collapse', path: 'iceDeck', name: 'Ice bridge', pro: 'Pro ice bridge', hopName: 'Ice bridge', drop: [280, 40], crest: 160, crestG: 0.04, g: 0.2, gL: 0.18, secs: 1.8, minLen: 1800, end: 'drop', lift0: 28, over: 30, tail: 60,
    layout: (st, w, c) => ({ after: (s2) => { s2.collapse = true; s2.cK = s2.hard ? 0.88 : 0.7; const L = s2.line; s2.pillars = []; for (let x = s2.lip.x + 120; x < s2.xEnd - 40; x += 360 + c.rng() * 60) { s2.pillars.push(x); s2.sup.push({ x, top: lineAt(L, x) + 26, foot: w.ry(x) + 12, w: 40 }); } s2.sup.push({ x: s2.xEnd - 20, top: lineAt(L, s2.xEnd - 20) + 26, foot: w.ry(s2.xEnd - 20) + 12, w: 40 }); s2.pillars.push(s2.xEnd - 20); } }) },
  // Crystal Caverns: an ice tube on crystal pillars: hop into its mouth on the crest, a speed strip inside shoots the rider
  // through and out over the drop (Pro: the tube is cracked through once; hop the gap)
  iceTube: { id: 'iceTube', kind: 'tube', path: 'tube', name: 'Ice tube', pro: 'Pro ice tube', hopName: 'Pro tube hop', drop: [300, 40], crest: 160, crestG: 0.04, g: 0.22, gL: 0.2, secs: 1.7, minLen: 1700, end: 'drop', breaks: 1, bw: 170, lift0: 28, over: 110, tail: 60,
    layout: (st, w, c, xa, xm) => ({ after: (s2) => { const L = s2.line; s2.pillars = []; let x = s2.lip.x + 140; const B = s2.breaks; while (x < s2.xEnd - 30) { const b = B.find((q) => q[0] > x - 10 && q[0] < x + 420); if (b) { s2.pillars.push(b[0] - 26, b[1] + 26); x = b[1] + 26 + 380; } else { s2.pillars.push(x); x += 380 + c.rng() * 40; } } s2.pillars.push(s2.xEnd - 20); for (const px of s2.pillars) s2.sup.push({ x: px, top: lineAt(L, Math.min(px, s2.xEnd)) + 24, foot: w.ry(px) + 12, w: 40 }); } }),
    post: (w, c, st) => { for (const p of st.pieces) p.boost = Math.min(PHYS.vMax - 40, softCapAt(st.xa) * PHYS.tuckCap + 40); } }
};
// the ice arch's shape: rises a little over the crest, a long convex curve down to the snow (its own 'ground' ramp)
STRUCT_DEFS.iceArch.layout = (st, w, c, xa, xm) => ({ dy: (x) => -38 * Math.sin(Math.PI * clamp((x - xa) / (xm - xa), 0, 1)),
  after: (s2) => { // crystal pillars every ~400-460 px wherever the arcade stands high enough; one either side of a Pro gap
    const L = s2.line; const xs = []; let x = s2.lip.x + 150; const end = s2.xEnd - 90;
    while (x < end) { const b = s2.breaks.find((q) => q[0] > x - 30 && q[0] < x + 470); if (b) { xs.push(b[0] - 26, b[1] + 26); x = b[1] + 26 + 420; } else { if (w.ry(x) - lineAt(L, x) > 90) xs.push(x); x += 400 + c.rng() * 60; } }
    s2.pillars = xs; for (const px of xs) s2.sup.push({ x: px, top: lineAt(L, px) + 30, foot: w.ry(px) + 12, w: 40, pillar: true });
  } });
// the ski jump: the K-lines on the landing hill, where a rolled-off rider and a jumping one come down
STRUCT_DEFS.skiJump.post = (w, c, st) => {
  const e = st.line[st.line.length - 1]; const e0 = st.line[st.line.length - 3]; const th = Math.atan2(e.y - e0.y, e.x - e0.x);
  const land = (v, jv) => { const vx = v * Math.cos(th) + Math.sin(th) * jv * 0.6; const vy = jv ? Math.max(-PHYS.vyMax, v * Math.sin(th) - Math.cos(th) * jv) : Math.max(0, v * Math.sin(th)); return w.flight(e.x, e.y - 1, vx, vy).x; };
  const vLo = Math.max(c.vLow, 700); const vHi = Math.min(PHYS.vMax - 40, softCapAt(e.x) * PHYS.tuckCap + 40);
  const roll = land(vLo, 0); const rollHi = land(vHi, 0); const jumpHi = land(vHi, PHYS.jumpV * jumpScale(vHi));
  st.kEasy = roll - 60; st.kPro = Math.max(rollHi + 80, (rollHi + jumpHi) / 2); // easy: any roll-off passes it; Pro: only a jump at the table edge
  st.k = st.hard ? st.kPro : st.kEasy; st.pieces[st.pieces.length - 1].ski = { st }; st.x1 = Math.max(st.x1, st.k + 120); // the K-line board is part of it
};
World.prototype.pStruct = function (c, id) { const def = STRUCT_DEFS[id]; const st = this.pHigh(c, def); if (def.post) def.post(this, c, st); return st; };
Object.assign(CHAL_TIPS, {
  chairlift: 'Chairlift: jump onto the cable at the top station and ride it down the valley.',
  rooftops: 'Rooftops: hop onto the first roof from the lane and ride the ridges down the old town.',
  iceArch: 'Ice arches: hop onto the arcade on the crest and ride it across the drop.',
  skiJump: 'Ski jump: hop onto the in-run at the start hut. Jump at the table to pass the K-line.',
  icebound: 'Icebound ship: hop onto the stern, ride the deck and fly off the bow.',
  walkway: 'Treetop walk: hop onto the walkway and ride it through the birch tops.',
  glasshouse: 'Glass house: hop onto the roof from the terrace and ride it over the dome.',
  aqueduct: 'Aqueduct: hop onto it at the top and ride the arches across the hillside.',
  trestle: 'Mine trestle: hop onto the cart track at the mine mouth and ride it across the canyon.',
  pipeline: 'Steam pipeline: hop onto the pipe at the plant and ride it down the lava slope.',
  awnings: 'Market awnings: jump onto the first awning; each one bounces you up to the next.',
  firTops: 'Fir tops: jump onto the first snowy fir top; each one bounces you on to the next.',
  wallRide: 'Wall ride: hop onto the foot of the rock fin and ride up its face to the top.',
  iceBridge: 'Ice bridge: hop on and keep going: it falls away behind you.',
  iceTube: 'Ice tube: hop into the tube and shoot through it.',
  megaRamp: 'Huge ramp: ride down the face, jump at the lip and glide over the valley. The banner shows the air time to beat.',
  skiHill: 'Ski-jump hill: ride down the in-run, jump at the table and glide past the K-line. The banner shows your distance.'
});

/* ---------------- drawing ---------------- */
// (round 25) structures that never move are drawn from cached tiles on a GPU canvas (wlDraw); the lift's chairs and the
// pipeline's steam are their moving parts (WLPART 2), drawn every frame over the tiles
const WL_STRUCTS = new Set(['lift', 'houses', 'arch', 'ship', 'walkway', 'glass', 'aqueduct', 'trestle', 'pipeline', 'wall']);
function drawStruct(st, P, t) {
  if (WL_STRUCTS.has(st.kind) && WLPART === 0 && wlDraw(st, st.breaks ? st.breaks.length : 0, P, () => drawStructKind(st, P, t))) { if (st.kind === 'lift' || st.kind === 'pipeline') { WLPART = 2; try { drawStructKind(st, P, t); } finally { WLPART = 0; } } return; }
  drawStructKind(st, P, t);
}
function drawStructKind(st, P, t) {
  switch (st.kind) {
    case 'lift': drawLift(st, P, t); break;
    case 'houses': artOrCode(drawHousesArt(st)) || drawHouses(st, P, t); break; // (round 19) the delivered art, the code drawing while it loads or if it is missing
    case 'arch': drawIceArch(st, P, t); break;
    case 'skijump': drawSkiJump(st, P, t); break;
    case 'ship': artOrCode(drawShipArt(st, P)) || drawShip(st, P, t); break;
    case 'walkway': drawWalkway(st, P, t); break;
    case 'glass': artOrCode(drawGlassArt(st)) || drawGlassHouse(st, P, t); break;
    case 'aqueduct': drawAqueduct(st, P, t); break;
    case 'trestle': drawTrestle(st, P, t); break;
    case 'pipeline': drawPipeline(st, P, t); break;
    case 'ramp': drawRamp(st, P, t); break;
    case 'bounce': drawBounce(st, P, t); break;
    case 'wall': drawWall(st, P, t); break;
    case 'collapse': drawCollapse(st, P, t); break;
    case 'tube': drawTube(st, P, t); break;
  }
}
function artOrCode(drawn) { const k = drawn ? 'structArt' : 'structCode'; Art.stats[k] = (Art.stats[k] || 0) + 1; return drawn; } // counts frames drawn from the delivered art or by code (tests/backdrop.js)
function strokeLine(L, i0, i1, dy) { ctx.beginPath(); for (let i = i0; i <= i1; i++) { const q = L[i]; if (i === i0) ctx.moveTo(q.x, q.y + dy); else ctx.lineTo(q.x, q.y + dy); } }
// the index range of a line inside [x0, x1]
function lineRange(L, x0, x1) { return [clamp(Math.floor((x0 - L[0].x) / 10), 0, L.length - 1), clamp(Math.ceil((x1 - L[0].x) / 10), 0, L.length - 1)]; }
function inBreak(st, x) { for (const b of st.breaks) if (x > b[0] && x < b[1]) return true; return false; }
function drawLift(st, P, t) {
  const w = world; const L = st.line; const steel = rgbStr(mixRgb(P.deep, P.dark, 0.45)); const steelHi = rgbStr(mixRgb(P.dark, P.mid, 0.5)); const concrete = rgbStr(mixRgb(P.mid, P.snowTop, 0.45));
  const wood = rgbStr(mixRgb([132, 96, 72], P.dark, 0.3)); const woodDk = rgbStr(mixRgb([96, 68, 52], P.deep, 0.35)); const roof = rgbStr(mixRgb([150, 64, 52], P.dark, 0.35));
  // the stations: a timber hut with a pitched roof and the bullwheel on a steel frame (the upper one at the platform's
  // downhill end, the lower one at the uphill end of its platform)
  const station = (s, dir) => {
    const bx = s.x; const by = s.y; const hx = dir > 0 ? bx - 250 : bx + 70; const hw = 180; const hh = 92;
    ctx.fillStyle = wood; ctx.fillRect(hx, by - hh, hw, hh + 12); ctx.fillStyle = woodDk; for (let x = hx + 14; x < hx + hw; x += 18) ctx.fillRect(x, by - hh, 2, hh + 12);
    ctx.fillStyle = rgbStr(P.accent, 0.85); ctx.fillRect(hx + 30, by - hh + 26, 34, 24); ctx.fillRect(hx + hw - 64, by - hh + 26, 34, 24);
    ctx.fillStyle = roof; ctx.beginPath(); ctx.moveTo(hx - 18, by - hh + 4); ctx.lineTo(hx + hw / 2, by - hh - 46); ctx.lineTo(hx + hw + 18, by - hh + 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgbStr(P.snowTop); ctx.beginPath(); ctx.moveTo(hx - 20, by - hh + 2); ctx.lineTo(hx + hw / 2, by - hh - 50); ctx.lineTo(hx + hw + 20, by - hh + 2); ctx.lineTo(hx + hw + 8, by - hh + 2); ctx.lineTo(hx + hw / 2, by - hh - 38); ctx.lineTo(hx - 8, by - hh + 2); ctx.closePath(); ctx.fill();
    // the bullwheel frame: two legs from the platform, a drive housing on top, the wheel (flat, seen edge-on) under it
    const wy = by - 104; ctx.fillStyle = steel; ctx.fillRect(bx - 6 - dir * 40, wy - 26, 12, 26 + 104 + 10); ctx.fillRect(bx - 4 - dir * 4, wy - 26, 8, 30);
    ctx.fillStyle = steelHi; ctx.fillRect(bx - dir * 40 - 34, wy - 40, 72, 18); ctx.fillStyle = rgbStr(P.snowTop); ctx.fillRect(bx - dir * 40 - 36, wy - 44, 76, 5);
    ctx.fillStyle = steel; ctx.beginPath(); ctx.ellipse(bx - dir * 30, wy + 2, 34, 8, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = steelHi; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(bx - dir * 30, wy + 2, 34, 8, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = concrete; ctx.fillRect(bx - dir * 40 - 16, by - 6, 32, 16);
  };
  if (WLPART !== 2) {
  station(st.up, 1); station(st.down, -1);
  // towers: a footing on the slope, a tapered tubular mast, a crossarm with the sheave train the cable runs over
  for (const s of st.sup) {
    const x = s.x; const top = s.top; const gy = w.ry(x); const base = gy + 10;
    ctx.fillStyle = concrete; ctx.beginPath(); ctx.moveTo(x - 20, base); ctx.lineTo(x - 16, gy - 14); ctx.lineTo(x + 16, gy - 14); ctx.lineTo(x + 20, base); ctx.closePath(); ctx.fill();
    ctx.fillStyle = steel; ctx.beginPath(); ctx.moveTo(x - 11, gy - 12); ctx.lineTo(x - 6, top + 16); ctx.lineTo(x + 6, top + 16); ctx.lineTo(x + 11, gy - 12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = steelHi; ctx.beginPath(); ctx.moveTo(x - 7, gy - 12); ctx.lineTo(x - 4, top + 16); ctx.lineTo(x - 1, top + 16); ctx.lineTo(x - 2, gy - 12); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = steel; ctx.lineWidth = 1.2; ctx.beginPath(); for (let y = gy - 40; y > top + 40; y -= 22) { ctx.moveTo(x + 9, y); ctx.lineTo(x + 15, y); } ctx.moveTo(x + 15, gy - 40); ctx.lineTo(x + 15, top + 40); ctx.stroke(); // the maintenance ladder
    ctx.fillStyle = steel; ctx.fillRect(x - 40, top + 22, 80, 8); ctx.fillRect(x - 3, top + 8, 6, 16); ctx.fillStyle = rgbStr(P.snowTop); ctx.fillRect(x - 42, top + 19, 84, 4); // the crossarm and the sheave train's hanger
    const a = Math.atan2(lineAt(L, x + 20) - lineAt(L, x - 20), 40); ctx.save(); ctx.translate(x, top); ctx.rotate(a); // the sheave train follows the cable
    ctx.fillStyle = steel; ctx.fillRect(-32, 7, 64, 6); ctx.fillStyle = steelHi; for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.arc(k * 12, 5, 5, 0, TAU); ctx.fill(); } ctx.restore();
  }
  // the haul cable, bullwheel to bullwheel over every tower head
  ctx.lineCap = 'round'; ctx.strokeStyle = rgbStr(mixRgb(P.deep, [20, 20, 30], 0.5)); ctx.lineWidth = 3.5; strokeLine(L, 0, L.length - 1, 0); ctx.stroke();
  ctx.strokeStyle = rgbStr(P.snowHi, 0.8); ctx.lineWidth = 1.4; strokeLine(L, 0, L.length - 1, -1.5); ctx.stroke();
  }
  // chairs at even spacing, hanging below the cable (clear of the towers and the bullwheels); they sway: the moving part
  const supX = st.sup.map((s) => s.x).concat([st.up.x, st.down.x]); if (WLPART === 2) ctx.lineCap = 'butt'; // (over the cached tiles: a plain line, its ends are under the grip and the seat)
  if (WLPART !== 1) for (let i = 12; i < L.length - 12; i += 16) {
    const q = L[i]; if (supX.some((sx) => Math.abs(sx - q.x) < 90)) continue; const sw = Math.sin(t * 1.3 + i * 0.7) * 2;
    const cx = q.x + sw; const cy = q.y; ctx.strokeStyle = steel; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(q.x, cy); ctx.lineTo(cx, cy + 40); ctx.stroke();
    ctx.fillStyle = steel; ctx.fillRect(q.x - 4, cy - 2, 8, 5); // the grip
    ctx.fillStyle = rgbStr(mixRgb(P.accent, [210, 70, 60], 0.55)); ctx.fillRect(cx - 12, cy + 40, 24, 5); ctx.fillRect(cx - 14, cy + 26, 4, 19); // seat and back rest
    ctx.fillStyle = steel; ctx.fillRect(cx - 10, cy + 33, 22, 2); ctx.fillRect(cx + 10, cy + 45, 2, 9); ctx.fillRect(cx + 4, cy + 53, 10, 2); // the safety bar, the foot rest
    ctx.fillStyle = rgbStr(P.snowTop); ctx.fillRect(cx - 12, cy + 37, 22, 3); ctx.fillRect(cx - 15, cy + 24, 6, 3);
  }
  // Pro: a sheave guard over the cable at every tower head (the rideable line breaks there: hop over it)
  if (st.hard && WLPART !== 2) for (const s of st.sup) {
    const x = s.x; const y = s.top; const a = Math.atan2(lineAt(L, x + 20) - lineAt(L, x - 20), 40); ctx.save(); ctx.translate(x, y); ctx.rotate(a); // the guard sits on the sheave train, square to the cable
    ctx.strokeStyle = rgbStr(mixRgb(P.accent, [230, 120, 40], 0.6)); ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-42, 12); ctx.lineTo(-42, -14); ctx.quadraticCurveTo(0, -34, 42, -14); ctx.lineTo(42, 12); ctx.stroke();
    ctx.strokeStyle = rgbStr(P.deep); ctx.lineWidth = 2; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.moveTo(-42, -14); ctx.quadraticCurveTo(0, -34, 42, -14); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = rgbStr(P.snowTop); ctx.beginPath(); ctx.ellipse(0, -27, 26, 5, 0, 0, TAU); ctx.fill(); ctx.restore();
  }
}
// facades in the scene's palette, warm windows, a tiled roof band under each snowy ridge, party walls
function drawHouses(st, P, t) {
  const w = world; const cols = [mixRgb(P.snowTop, P.accent, 0.35), mixRgb(P.mid, P.snowTop, 0.35), mixRgb([214, 170, 150], P.mid, 0.3), mixRgb([226, 206, 160], P.near, 0.3), mixRgb([170, 190, 200], P.mid, 0.35)];
  const tile = rgbStr(mixRgb([140, 66, 54], P.dark, 0.35)); const tileDk = rgbStr(mixRgb([100, 46, 40], P.deep, 0.4)); const RH = 40;
  for (const h of st.houses) {
    if (h.x0 > st.xEnd) continue; const x0 = h.x0; const x1 = Math.min(h.x1, st.xEnd + 6); const ey = h.ridge + RH; // the eave line
    ctx.fillStyle = rgbStr(cols[(h.col * cols.length) | 0]); ctx.beginPath(); ctx.moveTo(x0, ey - 2); ctx.lineTo(x1, ey - 2); for (let x = x1; x >= x0; x -= 30) ctx.lineTo(x, w.ry(x) + 12); ctx.lineTo(x0, w.ry(x0) + 12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgbStr(P.deep, 0.18); ctx.fillRect(x0, ey - 2, 6, Math.max(0, w.ry(x0) - ey + 12)); ctx.fillRect(x1 - 6, ey - 2, 6, Math.max(0, w.ry(x1) - ey + 12)); // party walls
    // windows: rows below the eaves, columns across the facade, only where the facade stands above the snow
    for (let wy = ey + 22; wy < ey + 900; wy += 50) { let any = false; for (let wx = x0 + 22; wx < x1 - 30; wx += 46) { if (w.ry(wx + 8) - wy < 46) continue; any = true; const lit = hash(wx * 0.31 + wy * 0.17 + h.seed * 9) < 0.55; ctx.fillStyle = lit ? rgbStr(P.accent, 0.9) : rgbStr(mixRgb(P.deep, P.dark, 0.5), 0.75); ctx.fillRect(wx, wy, 16, 24); ctx.fillStyle = rgbStr(P.snowTop, 0.9); ctx.fillRect(wx - 2, wy + 24, 20, 3); } if (!any && wy > ey + 60) break; }
    // the roof band: tiles from the ridge to the eave, a dormer or two, snow along the ridge
    ctx.fillStyle = tile; ctx.beginPath(); ctx.moveTo(x0 - 4, h.ridge); ctx.lineTo(x1 + 4, h.ridge); ctx.lineTo(x1 + 10, ey); ctx.lineTo(x0 - 10, ey); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = tileDk; ctx.lineWidth = 1.2; ctx.beginPath(); for (let yy = h.ridge + 12; yy < ey; yy += 9) { ctx.moveTo(x0 - 6, yy); ctx.lineTo(x1 + 6, yy); } ctx.stroke();
    if (x1 - x0 > 200) { const dx = x0 + (x1 - x0) * (0.3 + 0.4 * h.seed); ctx.fillStyle = rgbStr(cols[((h.col * 7) % 1 * cols.length) | 0]); ctx.fillRect(dx - 14, h.ridge + 16, 28, RH - 14); ctx.fillStyle = rgbStr(P.accent, 0.85); ctx.fillRect(dx - 7, h.ridge + 22, 14, 14); ctx.fillStyle = tileDk; ctx.beginPath(); ctx.moveTo(dx - 19, h.ridge + 18); ctx.lineTo(dx, h.ridge + 6); ctx.lineTo(dx + 19, h.ridge + 18); ctx.closePath(); ctx.fill(); ctx.fillStyle = rgbStr(P.snowTop); ctx.fillRect(dx - 17, h.ridge + 13, 34, 3); }
    ctx.fillStyle = rgbStr(P.snowTop); ctx.fillRect(x0 - 4, h.ridge - 4, x1 - x0 + 8, 9); ctx.fillStyle = rgbStr(P.snowHi); ctx.fillRect(x0 - 2, h.ridge - 4, x1 - x0 + 4, 3);
  }
  if (st.takeoff) { const e = st.takeoff; ctx.fillStyle = RIDE; ctx.fillRect(e.x - 3, e.y - 10, 6, 14); } // the last gable: the take-off
}
function drawIceArch(st, P, t) {
  const w = world; const L = st.line; const n = L.length; const ice = rgbStr(mixRgb(P.near, P.snowTop, 0.25), 0.94); const iceDk = rgbStr(mixRgb(P.dark, P.mid, 0.45), 0.95); const glow = rgbStr(P.accent, 0.4); const e = L[n - 1];
  // springing points: the cliff face at the crest, each pillar, the foot where the arcade meets the cave floor
  const spr = [{ x: st.lip.x + 24, h: 0 }].concat(st.pillars.map((x) => ({ x, h: 1 })), [{ x: e.x, h: 0 }]);
  const soffit = (x) => { let k = 0; while (k < spr.length - 2 && spr[k + 1].x < x) k++; const a = spr[k]; const b = spr[k + 1]; const f = clamp((x - a.x) / (b.x - a.x), 0, 1); const sa = a.h ? Math.min(170, (w.ry(a.x) - lineAt(L, a.x)) * 0.6) : w.ry(a.x) - lineAt(L, a.x) + 12; const sb = b.h ? Math.min(170, (w.ry(b.x) - lineAt(L, b.x)) * 0.6) : w.ry(b.x) - lineAt(L, b.x) + 12; const u = 2 * f - 1; return lineAt(L, x) + 34 + (lerp(sa, sb, f) - 34) * u * u; }; // springing heights at the ends, the crown 34 px under the line
  const gapAt = (x) => st.breaks.some((q) => x > q[0] && x < q[1]);
  // the crest abutment: solid ice from the line down into the hillside
  const [j0, j1] = lineRange(L, L[0].x, st.lip.x + 30); ctx.fillStyle = ice; ctx.beginPath(); ctx.moveTo(L[j0].x, L[j0].y); for (let i = j0; i <= j1; i++) ctx.lineTo(L[i].x, L[i].y); ctx.lineTo(L[j1].x, w.ry(L[j1].x) + 12); ctx.lineTo(L[j0].x, w.ry(L[j0].x) + 12); ctx.closePath(); ctx.fill();
  // the arches: the band under the line and the soffit curving up between springing points (nothing where an arch fell in)
  ctx.fillStyle = ice; ctx.beginPath(); let on = false; const xs0 = st.lip.x + 24; const pts = [];
  const flush = () => { if (pts.length < 2) { pts.length = 0; return; } ctx.moveTo(pts[0].x, pts[0].y); for (const q of pts) ctx.lineTo(q.x, q.y); for (let i = pts.length - 1; i >= 0; i--) ctx.lineTo(pts[i].x, Math.max(pts[i].y + 10, soffit(pts[i].x))); ctx.closePath(); pts.length = 0; };
  for (let i = 0; i < n; i++) { const q = L[i]; if (q.x < xs0) continue; if (gapAt(q.x)) { if (on) flush(); on = false; continue; } on = true; pts.push(q); } flush(); ctx.fill();
  ctx.strokeStyle = iceDk; ctx.lineWidth = 5; ctx.beginPath(); for (let x = xs0; x < e.x; x += 12) { if (gapAt(x)) continue; const y = soffit(x); ctx.moveTo(x, y - 3); ctx.lineTo(x + 12, soffit(Math.min(e.x, x + 12)) - 3); } ctx.stroke(); // the shadowed soffit edge
  // pillars: tapered crystal columns from the floor to the springing, a lit facet, a glow seam
  for (const x of st.pillars) { const top = lineAt(L, x) + 26; const gy = w.ry(x) + 12; ctx.fillStyle = iceDk; ctx.beginPath(); ctx.moveTo(x - 24, gy); ctx.lineTo(x - 15, top); ctx.lineTo(x + 15, top); ctx.lineTo(x + 24, gy); ctx.closePath(); ctx.fill(); ctx.fillStyle = ice; ctx.beginPath(); ctx.moveTo(x - 18, gy); ctx.lineTo(x - 11, top); ctx.lineTo(x - 2, top); ctx.lineTo(x - 4, gy); ctx.closePath(); ctx.fill(); ctx.fillStyle = glow; ctx.fillRect(x + 6, top + 20, 2, gy - top - 40); }
  // icicles under each crown, broken ends at a fallen arch
  ctx.fillStyle = ice; for (let k = 0; k < spr.length - 1; k++) { const m = (spr[k].x + spr[k + 1].x) / 2; if (gapAt(m)) continue; const y = soffit(m) - 4; for (let j = -2; j <= 2; j++) { const hh = 14 + hash(m + j) * 26; ctx.beginPath(); ctx.moveTo(m + j * 14 - 5, y); ctx.lineTo(m + j * 14, y + hh); ctx.lineTo(m + j * 14 + 5, y); ctx.closePath(); ctx.fill(); } }
  for (const b of st.breaks) for (const [x, d] of [[b[0], -1], [b[1], 1]]) { const y = lineAt(L, x); ctx.fillStyle = ice; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + d * 30, y + 4); ctx.lineTo(x + d * 18, y + 24); ctx.lineTo(x + d * 26, y + 46); ctx.lineTo(x, y + 52); ctx.closePath(); ctx.fill(); }
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = glow; ctx.lineWidth = 2; ctx.beginPath(); for (let x = xs0 + 40; x < e.x - 30; x += 110) { if (gapAt(x)) continue; const y = lineAt(L, x); ctx.moveTo(x, y + 12); ctx.lineTo(x + 20, y + 26); } ctx.stroke(); ctx.restore();
  ctx.strokeStyle = rgbStr(P.snowTop); ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); on = false; for (let i = 0; i < n; i++) { const q = L[i]; if (q.x > L[0].x + 1 && gapAt(q.x) && q.x > st.lip.x) { on = false; continue; } if (!on) { ctx.moveTo(q.x, q.y + 2); on = true; } else ctx.lineTo(q.x, q.y + 2); } ctx.stroke();
}
function drawSkiJump(st, P, t) {
  const w = world; const L = st.line; const n = L.length; const steel = rgbStr(mixRgb(P.deep, P.dark, 0.4)); const deck = rgbStr(mixRgb(P.mid, P.snowTop, 0.3)); const e = L[n - 1];
  // the trestle: legs from the in-run down to the hill every 130 px, cross-bracing between them
  const legs = []; for (let x = st.lip.x + 40; x < e.x - 30; x += 130) legs.push(x); legs.push(e.x - 20);
  ctx.strokeStyle = steel; ctx.lineWidth = 5; ctx.beginPath(); for (const x of legs) { ctx.moveTo(x, lineAt(L, x) + 14); ctx.lineTo(x, w.ry(x) + 12); } ctx.stroke();
  ctx.lineWidth = 1.6; ctx.beginPath(); for (let i = 0; i < legs.length - 1; i++) { const xa = legs[i]; const xb = legs[i + 1]; const ya = lineAt(L, xa) + 14; const yb = lineAt(L, xb) + 14; const ga = w.ry(xa); const gb = w.ry(xb); for (let f = 0; f < 0.95; f += 0.34) { const y1 = lerp(ya, ga, f); const y2 = lerp(yb, gb, f + 0.34); if (y2 > gb || y1 > ga) break; ctx.moveTo(xa, y1); ctx.lineTo(xb, Math.min(y2, gb)); } } ctx.stroke();
  // the in-run deck: a box girder under the track, the side rails, the snow track
  ctx.fillStyle = steel; ctx.beginPath(); ctx.moveTo(L[0].x, L[0].y + 4); for (let i = 0; i < n; i += 2) ctx.lineTo(L[i].x, L[i].y + 4); ctx.lineTo(e.x, e.y + 4); for (let i = n - 1; i >= 0; i -= 2) ctx.lineTo(L[i].x, L[i].y + 18); ctx.closePath(); ctx.fill();
  ctx.fillStyle = deck; ctx.beginPath(); ctx.moveTo(L[0].x, L[0].y); for (let i = 0; i < n; i += 2) ctx.lineTo(L[i].x, L[i].y); ctx.lineTo(e.x, e.y); for (let i = n - 1; i >= 0; i -= 2) ctx.lineTo(L[i].x, L[i].y + 6); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = steel; ctx.lineWidth = 1.5; strokeLine(L, 0, n - 1, -16); ctx.stroke(); ctx.beginPath(); for (let i = 0; i < n; i += 6) { ctx.moveTo(L[i].x, L[i].y); ctx.lineTo(L[i].x, L[i].y - 16); } ctx.stroke(); // the side rail
  ctx.strokeStyle = rgbStr(P.snowTop); ctx.lineWidth = 4; strokeLine(L, 0, n - 1, 1); ctx.stroke();
  // the start hut on the crest, a flag on it
  const s = L[0]; const gy = w.ry(s.x - 40); ctx.fillStyle = rgbStr(mixRgb([180, 70, 60], P.dark, 0.3)); ctx.fillRect(s.x - 100, gy - 88, 78, 100); ctx.fillStyle = rgbStr(P.accent, 0.9); ctx.fillRect(s.x - 86, gy - 72, 22, 18); ctx.fillRect(s.x - 56, gy - 72, 22, 18);
  ctx.fillStyle = rgbStr(P.snowTop); ctx.fillRect(s.x - 106, gy - 94, 90, 8); ctx.fillStyle = steel; ctx.fillRect(s.x - 64, gy - 150, 3, 62); ctx.fillStyle = rgbStr(mixRgb([220, 80, 70], P.accent, 0.2)); ctx.beginPath(); ctx.moveTo(s.x - 61, gy - 150); ctx.lineTo(s.x - 61 + 26 + 3 * Math.sin(t * 4), gy - 143); ctx.lineTo(s.x - 61, gy - 136); ctx.closePath(); ctx.fill();
  // the take-off table's edge, and the K-line across the landing hill (red: the Pro one; blue: the easy one)
  ctx.fillStyle = RIDE; ctx.fillRect(e.x - 4, e.y - 2, 6, 22);
  if (st.k) { const k = st.k; const ky = w.ry(k); ctx.save(); ctx.translate(k, ky); ctx.rotate(Math.atan(w.slope(k))); ctx.fillStyle = st.hard ? 'rgba(220,60,50,0.85)' : 'rgba(60,110,210,0.8)'; ctx.fillRect(-4, -3, 8, 12); ctx.restore();
    ctx.fillStyle = st.hard ? 'rgb(200,52,44)' : 'rgb(52,96,190)'; ctx.fillRect(k - 2, ky - 56, 4, 56); ctx.fillRect(k - 2, ky - 58, 26, 18); ctx.fillStyle = '#fff'; ctx.font = "500 14px Jost, 'Avenir Next', 'Segoe UI', system-ui, sans-serif"; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('K', k + 11, ky - 49); }
}
function drawShip(st, P, t) {
  const w = world; const L = st.line; const hull = rgbStr(mixRgb([70, 58, 62], P.deep, 0.35)); const hullHi = rgbStr(mixRgb([150, 64, 56], P.dark, 0.3)); const wood = rgbStr(mixRgb([150, 116, 86], P.mid, 0.3)); const mast = rgbStr(mixRgb([110, 84, 64], P.deep, 0.3));
  const parts = []; let a0 = L[0].x; for (const b of st.breaks) { parts.push([a0, b[0]]); a0 = b[1]; } parts.push([a0, L[L.length - 1].x]);
  parts.forEach(([xa, xb], k) => {
    const len = xb - xa; const depth = Math.min(150, 60 + len * 0.06); const ya = lineAt(L, xa); const yb = lineAt(L, xb);
    // the hull: a raked bow, a counter stern, the keel line under it; frozen into the shelf (or a pressure ridge) at the stern
    ctx.fillStyle = hull; ctx.beginPath(); ctx.moveTo(xa - 18, ya - 4); const [i0, i1] = lineRange(L, xa, xb); for (let i = i0; i <= i1; i++) ctx.lineTo(L[i].x, L[i].y - 4); ctx.lineTo(xb + 46, yb - 26); ctx.lineTo(xb - 40, yb + depth * 0.8); ctx.lineTo(xa + 40, ya + depth); ctx.lineTo(xa - 6, ya + depth * 0.55); ctx.closePath(); ctx.fill();
    ctx.fillStyle = hullHi; ctx.beginPath(); ctx.moveTo(xa - 14, ya + 6); for (let i = i0; i <= i1; i++) ctx.lineTo(L[i].x, L[i].y + 6); ctx.lineTo(xb + 34, yb - 12); ctx.lineTo(xb + 30, yb - 2); for (let i = i1; i >= i0; i--) ctx.lineTo(L[i].x, L[i].y + 16); ctx.closePath(); ctx.fill(); // the painted sheer strake
    ctx.fillStyle = rgbStr(P.snowTop, 0.85); for (let x = xa + 30; x < xb - 30; x += 38) { const y = lineAt(L, x) + 30; ctx.beginPath(); ctx.arc(x, y, 5, 0, TAU); ctx.fill(); } // portholes (frosted)
    // the bowsprit, two masts with yards and rigging (behind the rider's line), a deckhouse low on the deck
    ctx.strokeStyle = mast; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(xb + 20, yb - 18); ctx.lineTo(xb + 110, yb - 52); ctx.stroke();
    for (const f of [0.3, 0.68]) { const mx = xa + len * f; const my = lineAt(L, mx); const mh = 170 + len * 0.04; ctx.strokeStyle = mast; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx, my - mh); ctx.stroke(); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(mx - 60, my - mh * 0.72); ctx.lineTo(mx + 60, my - mh * 0.72); ctx.moveTo(mx - 44, my - mh * 0.95); ctx.lineTo(mx + 44, my - mh * 0.95); ctx.stroke();
      ctx.strokeStyle = rgbStr(P.dark, 0.6); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(mx, my - mh); ctx.lineTo(xa + len * (f - 0.25), lineAt(L, xa + len * Math.max(0, f - 0.25))); ctx.moveTo(mx, my - mh); ctx.lineTo(Math.min(xb + 100, xa + len * (f + 0.3)), lineAt(L, Math.min(xb, xa + len * (f + 0.3))) - (f > 0.5 ? 30 : 0)); ctx.stroke();
      ctx.fillStyle = rgbStr(P.snowTop); ctx.fillRect(mx - 62, my - mh * 0.72 - 4, 124, 4); ctx.fillRect(mx - 46, my - mh * 0.95 - 4, 92, 4); }
    ctx.fillStyle = rgbStr(P.snowTop); ctx.lineCap = 'round'; ctx.strokeStyle = rgbStr(P.snowTop); ctx.lineWidth = 6; strokeLine(L, i0, i1, 0); ctx.stroke();
    // what holds it: the shelf under the first one, a pressure ridge of ice blocks under a later one
    for (const rg of st.ridges) { if (rg.x < xa || rg.x > xb) continue; const gy = w.ry(rg.x) + 10; const cols = [mixRgb(P.snowTop, P.mid, 0.2), mixRgb(P.mid, P.snowTop, 0.35), mixRgb(P.mid, P.dark, 0.25)]; // a pressure ridge: tilted slabs of sea ice heaped from the lower ice up under the keel
      const rows = Math.max(3, Math.round((gy - rg.top) / 40)); for (let r = 0; r < rows; r++) { const f = r / (rows - 1); const yb = lerp(gy, rg.top + 34, f); const hw = lerp(120, 44, f); const nb = r < rows - 1 ? 3 : 2; for (let k = 0; k < nb; k++) { const h1 = hash(rg.x * 0.01 + r * 3.1 + k * 7.7); const cx = rg.x - hw + (k + 0.5) * (2 * hw / nb); const bw = 2 * hw / nb * 0.62 + 10; const bh = 40 + h1 * 14; const tilt = (h1 - 0.5) * 0.7; ctx.fillStyle = rgbStr(cols[(h1 * 3) | 0]); ctx.save(); ctx.translate(cx, yb - bh * 0.4); ctx.rotate(tilt); ctx.beginPath(); ctx.moveTo(-bw, bh * 0.4); ctx.lineTo(-bw * 0.8, -bh * 0.6); ctx.lineTo(bw * 0.7, -bh * 0.55); ctx.lineTo(bw, bh * 0.4); ctx.closePath(); ctx.fill(); ctx.fillStyle = rgbStr(P.snowTop, 0.9); ctx.fillRect(-bw * 0.8, -bh * 0.6 - 2, bw * 1.5, 5); ctx.restore(); } } }
  });
  if (st.takeoff) { const e = st.takeoff; ctx.fillStyle = RIDE; ctx.fillRect(e.x - 3, e.y - 12, 6, 14); }
}
function drawWalkway(st, P, t) {
  const w = world; const L = st.line; const bark = rgbStr(mixRgb([236, 232, 222], P.snowTop, 0.3)); const barkDk = rgbStr(mixRgb([60, 56, 54], P.dark, 0.3)); const plank = rgbStr(mixRgb([130, 96, 70], P.dark, 0.3)); const rope = rgbStr(mixRgb([96, 74, 58], P.dark, 0.35));
  // trunks: from the snow up past the walkway into the canopy, dark bark marks
  for (const s of st.sup) { const x = s.x; const gy = w.ry(x) + 12; const top = s.top - 420; ctx.fillStyle = bark; ctx.beginPath(); ctx.moveTo(x - 15, gy); ctx.lineTo(x - 9, top); ctx.lineTo(x + 9, top); ctx.lineTo(x + 15, gy); ctx.closePath(); ctx.fill();
    ctx.fillStyle = barkDk; for (let y = gy - 30; y > top + 10; y -= 34) { const o = hash(x + y) * 8 - 4; ctx.fillRect(x - 12 + o, y, 10 + o, 3); }
    ctx.strokeStyle = barkDk; ctx.lineCap = 'round'; for (let k = 0; k < 5; k++) { const by = top + 20 + k * 38; const d = k % 2 ? 1 : -1; const L2 = 46 + hash(x + k) * 40; ctx.lineWidth = 3 - k * 0.3; ctx.beginPath(); ctx.moveTo(x + d * 6, by); ctx.lineTo(x + d * L2, by - L2 * 0.8); ctx.lineTo(x + d * (L2 + 14), by - L2 * 0.8 - 22); ctx.moveTo(x + d * L2 * 0.6, by - L2 * 0.48); ctx.lineTo(x + d * L2 * 0.9, by - L2 * 0.3); ctx.stroke(); } // bare winter branches
    ctx.fillStyle = rgbStr(P.snowTop); ctx.beginPath(); ctx.moveTo(x - 9, top); ctx.lineTo(x, top - 26); ctx.lineTo(x + 9, top); ctx.closePath(); ctx.fill(); }
  // spans: planks on two ropes, a hand rope with uprights; platforms round each trunk: a deck with a railing
  const n = L.length; ctx.fillStyle = plank; for (let i = 0; i < n - 1; i++) { const q = L[i]; if (inBreak(st, q.x)) continue; ctx.fillRect(q.x - 3.5, q.y, 8, 7); }
  ctx.strokeStyle = rope; ctx.lineWidth = 2.4; ctx.beginPath(); let on = false; for (let i = 0; i < n; i++) { const q = L[i]; if (inBreak(st, q.x)) { on = false; continue; } if (!on) { ctx.moveTo(q.x, q.y + 7); on = true; } else ctx.lineTo(q.x, q.y + 7); } ctx.stroke();
  ctx.lineWidth = 1.6; ctx.beginPath(); on = false; for (let i = 0; i < n; i++) { const q = L[i]; if (inBreak(st, q.x)) { on = false; continue; } if (!on) { ctx.moveTo(q.x, q.y - 30); on = true; } else ctx.lineTo(q.x, q.y - 30); } ctx.stroke();
  ctx.lineWidth = 1.2; ctx.beginPath(); for (let i = 2; i < n - 1; i += 5) { const q = L[i]; if (inBreak(st, q.x)) continue; ctx.moveTo(q.x, q.y); ctx.lineTo(q.x, q.y - 30); } ctx.stroke();
  for (const s of st.sup) { const y = s.top; ctx.fillStyle = plank; ctx.fillRect(s.x - 34, y, 68, 12); ctx.fillStyle = barkDk; ctx.beginPath(); ctx.moveTo(s.x - 30, y + 12); ctx.lineTo(s.x - 12, y + 40); ctx.lineTo(s.x - 8, y + 40); ctx.lineTo(s.x - 24, y + 12); ctx.moveTo(s.x + 30, y + 12); ctx.lineTo(s.x + 12, y + 40); ctx.lineTo(s.x + 8, y + 40); ctx.lineTo(s.x + 24, y + 12); ctx.fill(); ctx.fillStyle = rgbStr(P.snowTop); ctx.fillRect(s.x - 35, y - 3, 70, 4); }
  ctx.strokeStyle = rgbStr(P.snowTop, 0.9); ctx.lineWidth = 3; ctx.beginPath(); on = false; for (let i = 0; i < n; i++) { const q = L[i]; if (inBreak(st, q.x)) { on = false; continue; } if (!on) { ctx.moveTo(q.x, q.y - 1); on = true; } else ctx.lineTo(q.x, q.y - 1); } ctx.stroke();
  const e = L[n - 1]; ctx.fillStyle = plank; ctx.fillRect(e.x - 4, e.y, 8, w.ry(e.x) - e.y + 10); // the last stair's foot on the snow
}
function drawGlassHouse(st, P, t) {
  const w = world; const L = st.line; const iron = rgbStr(mixRgb([60, 70, 72], P.dark, 0.4)); const glass = rgbStr(mixRgb([190, 225, 235], P.snowTop, 0.35), 0.55); const plinth = rgbStr(mixRgb(P.snowTop, P.near, 0.4)); const green = rgbStr(mixRgb([70, 120, 80], P.dark, 0.35), 0.8);
  for (const s of st.sup) {
    const xa = s.x - s.w / 2; const xb = s.x + s.w / 2; const [i0, i1] = lineRange(L, xa, xb);
    // glass walls from the roof line down to a stone plinth on the snow, palms inside
    ctx.fillStyle = glass; ctx.beginPath(); ctx.moveTo(xa, L[i0].y + 8); for (let i = i0; i <= i1; i++) ctx.lineTo(L[i].x, L[i].y + 8); for (let x = xb; x >= xa; x -= 30) ctx.lineTo(x, w.ry(x) - 30); ctx.lineTo(xa, w.ry(xa) - 30); ctx.closePath(); ctx.fill();
    ctx.save(); ctx.clip(); ctx.fillStyle = green; for (let x = xa + 60; x < xb - 40; x += 150) { const gy = w.ry(x) - 30; ctx.fillRect(x - 3, gy - 120, 6, 120); for (let k = 0; k < 5; k++) { const a = -2.6 + k * 0.55; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * 34, gy - 124 + Math.sin(a) * 16, 36, 9, a, 0, TAU); ctx.fill(); } } ctx.restore();
    ctx.strokeStyle = iron; ctx.lineWidth = 3; ctx.beginPath(); for (let x = xa; x <= xb; x += 46) { const y = lineAt(L, Math.min(x, L[L.length - 1].x)) + 8; ctx.moveTo(x, y); ctx.lineTo(x, w.ry(x) - 30); } ctx.stroke();
    ctx.lineWidth = 1.4; ctx.beginPath(); for (let k = 1; k < 8; k++) { let first = true; for (let x = xa; x <= xb; x += 30) { const y = lineAt(L, Math.min(x, L[L.length - 1].x)) + 8; const gy = w.ry(x) - 30; const yy = y + (gy - y) * k / 8; if (first) { ctx.moveTo(x, yy); first = false; } else ctx.lineTo(x, yy); } } ctx.stroke();
    ctx.fillStyle = plinth; ctx.beginPath(); ctx.moveTo(xa - 6, w.ry(xa) - 32); for (let x = xa; x <= xb; x += 30) ctx.lineTo(x, w.ry(x) - 32); ctx.lineTo(xb + 6, w.ry(xb) - 32); ctx.lineTo(xb + 6, w.ry(xb) + 12); for (let x = xb; x >= xa; x -= 30) ctx.lineTo(x, w.ry(x) + 12); ctx.lineTo(xa - 6, w.ry(xa) + 12); ctx.closePath(); ctx.fill();
    // the dome's ribs and lantern, the roof's iron frame, snow along the top
    const m = (xa + xb) / 2; const ym = lineAt(L, m); ctx.strokeStyle = iron; ctx.lineWidth = 2; ctx.beginPath(); for (let k = -3; k <= 3; k++) { const x = m + k * 40; if (x < xa || x > xb) continue; ctx.moveTo(x, lineAt(L, x) + 8); ctx.lineTo(m + k * 52, lineAt(L, x) + 60); } ctx.stroke();
    ctx.fillStyle = iron; ctx.fillRect(m - 12, ym - 26, 24, 22); ctx.fillStyle = rgbStr(P.accent, 0.8); ctx.fillRect(m - 7, ym - 22, 14, 12); ctx.fillStyle = rgbStr(P.snowTop); ctx.fillRect(m - 15, ym - 30, 30, 5);
    ctx.strokeStyle = iron; ctx.lineWidth = 7; ctx.lineCap = 'butt'; strokeLine(L, i0, i1, 6); ctx.stroke(); ctx.strokeStyle = rgbStr(P.snowTop); ctx.lineWidth = 5; strokeLine(L, i0, i1, 1); ctx.stroke();
  }
  // the iron footbridge from the terrace onto the roof (its legs stand on the terrace)
  const g0 = L[0].x; const g1 = st.sup.length ? st.sup[0].x - st.sup[0].w / 2 : g0; if (g1 > g0 + 20) { const [i0, i1] = lineRange(L, g0, g1 + 10); ctx.strokeStyle = iron; ctx.lineWidth = 6; strokeLine(L, i0, i1, 5); ctx.stroke(); ctx.lineWidth = 2; strokeLine(L, i0, i1, -26); ctx.stroke(); ctx.beginPath(); for (let i = i0; i <= i1; i += 4) { ctx.moveTo(L[i].x, L[i].y); ctx.lineTo(L[i].x, L[i].y - 26); } for (const lx of [g0 + 20, Math.min(g1 - 10, st.lip.x - 16)]) { ctx.moveTo(lx, lineAt(L, lx) + 6); ctx.lineTo(lx, w.ry(lx) + 10); } ctx.stroke(); ctx.strokeStyle = rgbStr(P.snowTop); ctx.lineWidth = 4; strokeLine(L, i0, i1, 1); ctx.stroke(); }
  if (st.takeoff) { const e = st.takeoff; ctx.fillStyle = RIDE; ctx.fillRect(e.x - 3, e.y - 10, 6, 14); }
}
function drawAqueduct(st, P, t) {
  const w = world; const L = st.line; const stone = rgbStr(mixRgb([214, 176, 136], P.near, 0.35)); const stoneDk = rgbStr(mixRgb([150, 112, 86], P.dark, 0.35)); const shade = rgbStr(mixRgb(P.deep, P.dark, 0.5), 0.5);
  const piers = st.sup.filter((s) => s.pier).map((s) => s.x).sort((a, b) => a - b); const e = L[L.length - 1];
  // the channel: a deep stone band under the line, mosaic trim; arches between piers that stand on the hillside
  const band = (xa, xb) => { const [i0, i1] = lineRange(L, xa, xb); ctx.beginPath(); ctx.moveTo(L[i0].x, L[i0].y); for (let i = i0; i <= i1; i++) ctx.lineTo(L[i].x, L[i].y); for (let i = i1; i >= i0; i--) ctx.lineTo(L[i].x, L[i].y + 40); ctx.closePath(); };
  const parts = []; let a0 = L[0].x; for (const b of st.breaks) { parts.push([a0, b[0] + 2]); a0 = b[1] - 2; } parts.push([a0, e.x]);
  for (let i = 0; i < piers.length; i++) { const x = piers[i]; const top = lineAt(L, Math.min(x, e.x)) + 30; const gy = w.ry(x) + 12; ctx.fillStyle = stone; ctx.fillRect(x - 22, top, 44, gy - top); ctx.fillStyle = stoneDk; ctx.fillRect(x + 12, top, 10, gy - top); ctx.fillRect(x - 26, gy - 24, 52, 14); }
  for (let i = 0; i < piers.length - 1; i++) { const xa = piers[i] + 22; const xb = piers[i + 1] - 22; if (st.breaks.some((b) => xa >= b[0] - 30 && xb <= b[1] + 30)) continue; const ya = lineAt(L, xa) + 38; const yb = lineAt(L, xb) + 38; const r = (xb - xa) / 2; ctx.fillStyle = stone; ctx.beginPath(); ctx.moveTo(xa, ya); ctx.lineTo(xb, yb); ctx.lineTo(xb, yb + r * 0.55); ctx.quadraticCurveTo((xa + xb) / 2, (ya + yb) / 2 - 4, xa, ya + r * 0.55); ctx.closePath(); ctx.fill(); ctx.strokeStyle = stoneDk; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(xb, yb + r * 0.55); ctx.quadraticCurveTo((xa + xb) / 2, (ya + yb) / 2 - 4, xa, ya + r * 0.55); ctx.stroke(); }
  for (const [xa, xb] of parts) { ctx.fillStyle = stone; band(xa, xb); ctx.fill(); ctx.save(); band(xa, xb); ctx.clip(); for (let x = xa; x < xb - 6; x += 9) { ctx.fillStyle = MOSAIC[(hash(x * 0.37 + st.seed) * MOSAIC.length) | 0]; ctx.fillRect(x, lineAt(L, x) + 12, 8, 8); } ctx.fillStyle = shade; for (let x = xa; x < xb; x += 34) ctx.fillRect(x, lineAt(L, x) + 26, 2, 14); ctx.restore(); }
  for (const b of st.breaks) for (const x of [b[0], b[1]]) { const y = lineAt(L, x); ctx.fillStyle = stoneDk; ctx.beginPath(); ctx.moveTo(x - 6, y); ctx.lineTo(x + 6, y + 8); ctx.lineTo(x - 4, y + 22); ctx.lineTo(x + 5, y + 40); ctx.lineTo(x - 8, y + 40); ctx.closePath(); ctx.fill(); } // the broken ends
  ctx.strokeStyle = rgbStr(P.snowTop); ctx.lineWidth = 5; ctx.lineCap = 'round'; for (const [xa, xb] of parts) { const [i0, i1] = lineRange(L, xa, xb); strokeLine(L, i0, i1, 1); ctx.stroke(); }
  // the abutment on the crest, the end pier's take-off
  const s0 = L[0]; ctx.fillStyle = stone; ctx.fillRect(s0.x - 10, s0.y, 70, w.ry(s0.x + 30) - s0.y + 12);
  if (st.takeoff) { ctx.fillStyle = RIDE; ctx.fillRect(e.x - 3, e.y - 10, 6, 14); }
}
// the mine trestle: timber bents (two splayed legs, girts, X bracing) under a track of ties and two rails; the mine mouth
// (a timber portal) on the crest where the track comes out
function drawTrestle(st, P, t) {
  const w = world; const L = st.line; const n = L.length; const e = L[n - 1]; const wood = rgbStr(mixRgb([150, 104, 70], P.dark, 0.3)); const woodDk = rgbStr(mixRgb([100, 66, 46], P.deep, 0.35)); const steel = rgbStr(mixRgb(P.deep, [40, 40, 50], 0.4));
  const s0 = L[0]; const gy0 = w.ry(s0.x - 40); ctx.fillStyle = rgbStr(mixRgb(P.deep, [20, 14, 14], 0.5)); ctx.beginPath(); ctx.moveTo(s0.x - 96, gy0 + 6); ctx.lineTo(s0.x - 90, gy0 - 76); ctx.quadraticCurveTo(s0.x - 56, gy0 - 96, s0.x - 22, gy0 - 76); ctx.lineTo(s0.x - 16, gy0 + 6); ctx.closePath(); ctx.fill(); // the dark mine mouth
  ctx.fillStyle = wood; ctx.fillRect(s0.x - 104, gy0 - 86, 12, 94); ctx.fillRect(s0.x - 22, gy0 - 86, 12, 94); ctx.fillRect(s0.x - 112, gy0 - 98, 110, 14); ctx.fillStyle = rgbStr(P.snowTop); ctx.fillRect(s0.x - 114, gy0 - 102, 114, 5);
  for (const s of st.sup) { const x = s.x; const top = s.top; const gy = w.ry(x) + 12; const h = gy - top; const sp = Math.min(46, 10 + h * 0.1);
    ctx.strokeStyle = wood; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x - 6, top); ctx.lineTo(x - 6 - sp, gy); ctx.moveTo(x + 6, top); ctx.lineTo(x + 6 + sp, gy); ctx.stroke();
    ctx.strokeStyle = woodDk; ctx.lineWidth = 2.5; ctx.beginPath(); let prev = top; for (let y = top + 56; y < gy - 10; y += 56) { const f = (y - top) / h; const f0 = (prev - top) / h; ctx.moveTo(x - 6 - sp * f, y); ctx.lineTo(x + 6 + sp * f, y); ctx.moveTo(x - 6 - sp * f0, prev); ctx.lineTo(x + 6 + sp * f, y); ctx.moveTo(x + 6 + sp * f0, prev); ctx.lineTo(x - 6 - sp * f, y); prev = y; } ctx.stroke();
    ctx.fillStyle = wood; ctx.fillRect(x - 18, top - 2, 36, 8); }
  // stringers between bents (none over a Pro gap), the ties and the two rails, snow on the ties
  const gapAt = (x) => st.breaks.some((q) => x > q[0] && x < q[1]);
  ctx.strokeStyle = woodDk; ctx.lineWidth = 8; ctx.lineCap = 'butt'; ctx.beginPath(); let on = false; for (let i = 0; i < n; i++) { const q = L[i]; if (gapAt(q.x)) { on = false; continue; } if (!on) { ctx.moveTo(q.x, q.y + 8); on = true; } else ctx.lineTo(q.x, q.y + 8); } ctx.stroke();
  ctx.fillStyle = wood; for (let i = 0; i < n; i += 2) { const q = L[i]; if (gapAt(q.x)) continue; ctx.fillRect(q.x - 5, q.y - 1, 10, 6); }
  ctx.strokeStyle = steel; ctx.lineWidth = 2.5; ctx.beginPath(); on = false; for (let i = 0; i < n; i++) { const q = L[i]; if (gapAt(q.x)) { on = false; continue; } if (!on) { ctx.moveTo(q.x, q.y - 2); on = true; } else ctx.lineTo(q.x, q.y - 2); } ctx.stroke();
  for (const b of st.breaks) for (const [x, d] of [[b[0], 1], [b[1], -1]]) { const y = lineAt(L, x); ctx.fillStyle = woodDk; ctx.beginPath(); ctx.moveTo(x, y - 2); ctx.lineTo(x + d * 10, y + 2); ctx.lineTo(x + d * 4, y + 14); ctx.lineTo(x - d * 6, y + 12); ctx.closePath(); ctx.fill(); } // charred, broken stringer ends
  ctx.fillStyle = woodDk; ctx.fillRect(e.x - 6, e.y - 16, 12, 20); ctx.fillStyle = RIDE; ctx.fillRect(e.x - 3, e.y - 14, 6, 10); // the buffer stop at the end: the take-off
}
// the steam pipeline: a clad pipe on steel stilts (concrete feet), cladding bands, expansion loops, valve houses at the Pro
// cuts, the plant on the crest it comes out of, a little steam
function drawPipeline(st, P, t) {
  const w = world; const L = st.line; const n = L.length; const e = L[n - 1]; const clad = rgbStr(mixRgb([200, 200, 196], P.snowTop, 0.3)); const cladDk = rgbStr(mixRgb([130, 130, 128], P.dark, 0.35)); const steel = rgbStr(mixRgb(P.deep, [40, 40, 48], 0.4)); const conc = rgbStr(mixRgb(P.mid, P.snowTop, 0.35)); const R0 = 15;
  const s0 = L[0]; const gy0 = w.ry(s0.x - 60);
  if (WLPART === 2) { for (let k = 0; k < 4; k++) { const f = ((t * 0.35 + k / 4) % 1); ctx.fillStyle = rgbStr(P.snowHi, 0.4 * (1 - f)); ctx.beginPath(); ctx.arc(s0.x - 61 + f * 40, gy0 - 196 - f * 110, 12 + f * 26, 0, TAU); ctx.fill(); } return; }
  ctx.fillStyle = conc; ctx.fillRect(s0.x - 170, gy0 - 120, 150, 132); ctx.fillStyle = cladDk; ctx.fillRect(s0.x - 160, gy0 - 100, 130, 10); ctx.fillStyle = rgbStr(P.accent, 0.8); ctx.fillRect(s0.x - 150, gy0 - 76, 24, 18); ctx.fillRect(s0.x - 112, gy0 - 76, 24, 18); ctx.fillStyle = rgbStr(P.snowTop); ctx.fillRect(s0.x - 174, gy0 - 124, 158, 6); // the plant
  ctx.fillStyle = cladDk; ctx.fillRect(s0.x - 70, gy0 - 190, 18, 70); if (WLPART !== 1) for (let k = 0; k < 4; k++) { const f = ((t * 0.35 + k / 4) % 1); ctx.fillStyle = rgbStr(P.snowHi, 0.4 * (1 - f)); ctx.beginPath(); ctx.arc(s0.x - 61 + f * 40, gy0 - 196 - f * 110, 12 + f * 26, 0, TAU); ctx.fill(); } // its steam stack (the puffs move: not in the cached tiles)
  for (const s of st.sup) { const x = s.x; const top = s.top; const gy = w.ry(x) + 12;
    if (s.valve) { ctx.fillStyle = conc; ctx.fillRect(x - 34, top - 4, 68, gy - top + 4); ctx.fillStyle = cladDk; ctx.fillRect(x - 28, top + 14, 56, 6); ctx.fillStyle = rgbStr(mixRgb([200, 60, 50], P.accent, 0.3)); ctx.beginPath(); ctx.arc(x, top - 34, 9, 0, TAU); ctx.fill(); ctx.fillStyle = steel; ctx.fillRect(x - 2, top - 30, 4, 26); ctx.fillStyle = rgbStr(P.snowTop); ctx.fillRect(x - 36, top - 8, 72, 5); continue; } // a valve house under a Pro cut
    ctx.fillStyle = steel; ctx.fillRect(x - 15, top, 5, gy - top); ctx.fillRect(x + 10, top, 5, gy - top); ctx.fillRect(x - 18, top - 2, 36, 6); ctx.strokeStyle = steel; ctx.lineWidth = 1.5; ctx.beginPath(); for (let y = top + 30; y < gy - 20; y += 44) { ctx.moveTo(x - 12, y); ctx.lineTo(x + 12, y + 30); ctx.moveTo(x + 12, y); ctx.lineTo(x - 12, y + 30); } ctx.stroke(); ctx.fillStyle = conc; ctx.fillRect(x - 20, gy - 18, 40, 14); }
  // the pipe: a thick clad tube under the ride line (it is the ride line's body), cladding bands
  const gapAt = (x) => st.breaks.some((q) => x > q[0] && x < q[1]);
  ctx.lineCap = 'round'; ctx.strokeStyle = cladDk; ctx.lineWidth = 2 * R0 + 4; let on = false; ctx.beginPath(); for (let i = 0; i < n; i++) { const q = L[i]; if (gapAt(q.x)) { on = false; continue; } if (!on) { ctx.moveTo(q.x, q.y + R0); on = true; } else ctx.lineTo(q.x, q.y + R0); } ctx.stroke();
  ctx.strokeStyle = clad; ctx.lineWidth = 2 * R0 - 4; ctx.stroke();
  ctx.strokeStyle = cladDk; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < n; i += 4) { const q = L[i]; if (gapAt(q.x)) continue; ctx.moveTo(q.x, q.y + 2); ctx.lineTo(q.x, q.y + 2 * R0 - 2); } ctx.stroke();
  ctx.strokeStyle = rgbStr(P.snowTop); ctx.lineWidth = 5; ctx.beginPath(); on = false; for (let i = 0; i < n; i++) { const q = L[i]; if (gapAt(q.x)) { on = false; continue; } if (!on) { ctx.moveTo(q.x, q.y + 1); on = true; } else ctx.lineTo(q.x, q.y + 1); } ctx.stroke();
  for (const b of st.breaks) for (const x of [b[0], b[1]]) { const y = lineAt(L, x); ctx.fillStyle = steel; ctx.fillRect(x - 4, y - 4, 8, 2 * R0 + 8); } // blind flanges at the cuts
  ctx.fillStyle = steel; ctx.fillRect(e.x - 4, e.y - 4, 10, 2 * R0 + 8); ctx.fillStyle = RIDE; ctx.fillRect(e.x - 2, e.y - 12, 6, 10); // the end cap: the take-off
}

/* ---------------- round 19: set pieces built on other kinds of movement ---------------- */
// High Alps, the huge ramp: a long steep in-run down a snow face (marker poles, a start banner), a tall curved kicker, a cliff
// under the lip and a long steep landing slope down the valley. A jump at the lip flies ~2.5 s (room for several flips);
// rolling off without a jump flies flat and lands safely on the same slope. The camera eases out from the in-run on. Easy:
// a flight of at least the roll-off's air time (any roll-off does); Pro: the air time only a jump at the lip gives (the banner says it).
World.prototype.pRamp = function (c) { return this.bigJump(c, 'megaRamp', 'alps'); };
World.prototype.pSkiHill = function (c) { return this.bigJump(c, 'skiHill', 'oslo'); };
// (round 23) the two big jumps, one builder: an in-run with an exact speed strip (every rider leaves the lip at RAMP.v: no
// input, a tap, a race and a brake all fly the same family of flights), a lip (the Alps: a kicker; Oslo: a take-off table),
// then a glide (GLIDE: half gravity, a sink speed easing to 500 px/s). The landing hill follows the lowest of the flights
// (the roll-off and jumps released up to 140 px before the lip) a little below them, meets the roll-off where it has
// glided RAMP.tR s, then flattens over RAMP.flat px to RAMP.sEnd: a jump at the lip glides ~3 s and comes down where the
// hill is flatter than its path (well under 40 degrees), the roll-off where the hill matches its path.
World.prototype.bigJump = function (c, id, style) {
  const hard = hardAt(this, c); const oslo = style === 'oslo';
  this.optStart(c, 0.2); this.straight(240, 0.3); const top = this.last();
  this.straight(RAMP.v * (oslo ? 2.4 : 3.0), oslo ? 0.72 : 0.9); const inEnd = this.last(); // the in-run (Oslo: along its tower)
  let lipX; let lipY; let lipM;
  if (oslo) { lipM = 0.1; const p = this.addPt(inEnd.x + 320, inEnd.y + 320 * 0.32, 0.12); lipX = p.x + 280; lipY = p.y + lipM * 280; this.addPt(lipX, lipY, lipM); } // the take-off table, slightly downhill
  else { lipM = RAMP.lipM; const p = this.addPt(inEnd.x + 320, inEnd.y + 320 * 0.45, 0.08); const k0 = this.addPt(p.x + 220, p.y - 60, lipM); lipX = k0.x + 200; lipY = k0.y + lipM * 200; this.addPt(lipX, lipY, lipM); } // the kicker
  const vR = RAMP.v; this.boosts.push({ x0: top.x + 260, x1: lipX + 4, v: vR, exact: true });
  const jv = PHYS.jumpV * jumpScale(vR); const dt = 1 / 120;
  const path = (x, y, vx, vy) => { const o = []; let t = 0; y -= 1; while (t < 6.5) { vy = glideVy(vy, dt); x += vx * dt; y += vy * dt; t += dt; o.push({ x, y, t }); } return o; };
  const launch = (xk) => { const tk = Math.atan(this.slope(xk - 2)); return path(xk, this.ry(xk), vR * Math.cos(tk) + Math.sin(tk) * jv * 0.6, Math.max(-RAMP.cap, vR * Math.sin(tk) - Math.cos(tk) * jv)); };
  const J = launch(lipX); const thL = Math.atan(lipM); const Rr = thL > 0 ? path(lipX, lipY, vR * Math.cos(thL), vR * Math.sin(thL)) : path(lipX, lipY, vR, 0); /* (a roll-off leaves an up-kicker flat, a downhill table along it) */ const early = [60, 140].map((d) => launch(lipX - d));
  const at = (P2, x) => { let k = 0; while (k < P2.length - 1 && P2[k + 1].x < x) k++; const a = P2[k]; const b = P2[Math.min(P2.length - 1, k + 1)]; return b.x > a.x ? a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x) : a.y; };
  const low = (x) => Math.max(at(J, x), at(Rr, x), ...early.map((P2) => at(P2, x))); // the lowest flight at x
  const rl = Rr.find((q) => q.t >= RAMP.tR); const xR = rl.x; const sR = (at(Rr, xR + 5) - at(Rr, xR - 5)) / 10;
  const gap0 = 220; const gapAt = (x) => { const u = clamp((x - lipX) / (xR - lipX), 0, 1); return gap0 * (1 - u) * (1 - u) + 60 * u * (1 - u); };
  this.gaps.push({ x0: lipX, x1: lipX + 50, lip: true, lipY, landY: lipY + gap0, kind: 'kick', depth: 900 });
  for (let x = lipX + 50; x < xR - 1; x += 100) { const y = low(x) + gapAt(x); const m = (low(x + 10) + gapAt(x + 10) - y) / 10; this.addPt(x, y, m); }
  let y = low(xR); let x = xR; this.addPt(x, y, sR); const L = oslo ? 1700 : RAMP.flat; // (Oslo: its table throws lower and longer: a shorter flattening brings it down at ~3 s too)
  while (x < xR + L) { const s2 = sR - (sR - RAMP.sEnd) * Math.min(1, (x + 100 - xR) / L); y += s2 * 200; x += 200; this.addPt(x, y, s2); } // the landing hill flattens
  this.straight(1400, RAMP.sEnd); this.straight(900, 0.2); this.straight(600, 0.3); // the out-run, then the course goes on
  const hill = (xx) => this.ry(xx); const landOf = (P2) => P2.find((q) => q.x > lipX + 60 && q.y >= hill(q.x)) || P2[P2.length - 1];
  const lJ = landOf(J); const lR = landOf(Rr); const xEnd = Math.max(lJ.x, lR.x) + 1500;
  this.decor.push({ x: lipX, kind: 'cliffEdge', y: lipY, drop: gap0, dx: 420 });
  const st = { kind: 'ramp', id, style, hard, x0: top.x - 60, x1: xEnd + 600, xEnd: lipX, line: [{ x: top.x, y: top.y }, { x: lipX, y: lipY }], sup: [], breaks: [], seed: c.rng(), top, lipX, lipY, inEnd, xJ: lJ.x, xR: lR.x, apexY: Math.min(...J.map((q) => q.y)),
    airJ: lJ.t, airR: lR.t, capped: true, glide: true, kX: lJ.x - 120 }; // (Oslo: the K-line a little short of where a jump at the table comes down)
  st.airEasy = Math.max(1.0, st.airR - 0.15); st.airPro = Math.max(st.airR + 0.25, st.airJ - 0.35); st.air = hard ? st.airPro : st.airEasy; this.ramps.push(st);
  const pts = []; for (let k = 18; k < J.length && J[k].t < lJ.t - 0.3; k += 30) pts.push({ x: J[k].x, y: J[k].y - 20 }); this.heartsAbs(pts); this.hints.push({ type: 'launch', x: lipX - 24, x1: lipX + 16, lipX, sp: vR }); // hearts along the glide of a jump at the lip; the autopilots jump at the lip
  this.camF.push({ xl: top.x, xb: xEnd, top: st.apexY, bot: hill(lJ.x), kind: 'ramp', deep: true });
  this.lastBigX = lipX; this.bigs = (this.bigs || 0) + 1; this.clearUntil = Math.max(this.clearUntil, xEnd + c.v * 0.5);
  this.challenge(id, top.x, hard); st.clearX = this.clearUntil; return st;
};
// the ramp's line: a take-off from its lip, a landing past the line
function rampLanding(r) {
  const w = world; if (!w.ramps || r.airT < 1.0) return; const st = w.ramps.find((q) => Math.abs((r.lastGX || 0) - q.lipX) < 140 && r.x > q.lipX);
  const km = st && st.style === 'oslo' ? Math.round((r.x - st.kX) / PX_PER_M) : null; // (round 23) the Oslo hill: metres past the K-line
  if (st && !st.metCounted) { st.metCounted = true; const mb = run.stats.metBy || (run.stats.metBy = {}); mb[st.id] = (mb[st.id] || 0) + 1; } // (round 23) big jumps flown, per run
  if (st) run.stats.rampLast = { id: st.id, air: +r.airT.toFixed(2), need: +st.air.toFixed(2), jumped: !!r.jumped, v: Math.round(r.preS || 0), x: Math.round(r.x - st.lipX), k: km };
  if (st && km != null) { const ok = km >= (st.hard ? 0 : -15); const b2 = ok ? SCORE.struct * (st.hard ? 2 : 1) + Math.max(0, km) * 2 : 0; const nm2 = 'K' + (km >= 0 ? '+' : '\u2212') + Math.abs(km) + ' m \u00b7 ' + r.airT.toFixed(1) + ' s';
    if (ok) { run.stats.structs.skiHill = (run.stats.structs.skiHill || 0) + 1; addChain(b2, (st.hard ? 'Pro ski jump ' : 'Ski jump ') + nm2); } callout((ok && st.hard ? 'Pro ' : '') + nm2, b2); return; }
  if (!st || r.airT < st.air) return; const b = SCORE.struct * (st.hard ? 2 : 1); const nm = (st.hard ? 'Pro huge ramp ' : 'Huge ramp ') + r.airT.toFixed(1) + ' s';
  run.stats.structs.megaRamp = (run.stats.structs.megaRamp || 0) + 1; run.stats.rampAir = Math.max(run.stats.rampAir || 0, +r.airT.toFixed(2)); addChain(b, nm); callout(nm, b);
}
// (round 23) the Oslo hill, drawn in code: the in-run stands on a steel lattice tower above a hillside far below (the space
// under the in-run is painted as distance, the tower's legs and braces in front of it), a start hut at the top, the
// take-off table's edge, a red K-line and distance boards every 10 m on the landing hill (metres from the table), a judges'
// tower beside the hill, floodlight masts, flags and the stands by the out-run as background shapes
function drawSkiHill(st, P, t) {
  const w = world; const top = st.top; const ie = st.inEnd; const steel = rgbStr(mixRgb([70, 86, 104], P.deep, 0.35)); const far = rgbStr(mixRgb(P.mid, P.snowTop, 0.25));
  const base = (x) => w.ry(ie.x) + 80 + (ie.x - x) * 0.12; // the hillside far below the tower
  ctx.fillStyle = far; ctx.beginPath(); ctx.moveTo(top.x + 40, w.ry(top.x + 40) + 16); for (let x = top.x + 40; x <= ie.x; x += 60) ctx.lineTo(x, w.ry(x) + 16); ctx.lineTo(ie.x, base(ie.x)); ctx.lineTo(top.x + 40, base(top.x + 40)); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = steel; ctx.lineWidth = 9; ctx.beginPath(); const legs = []; for (let x = top.x + 60; x < ie.x - 40; x += 220) legs.push(x); legs.push(ie.x - 40);
  for (const x of legs) { ctx.moveTo(x, w.ry(x) + 14); ctx.lineTo(x, base(x) + 6); } ctx.stroke();
  ctx.lineWidth = 4; ctx.beginPath(); for (let k = 0; k < legs.length - 1; k++) { const a = legs[k]; const b2 = legs[k + 1]; for (let f = 0; f < 3; f++) { const ya = w.ry(a) + 14 + (base(a) - w.ry(a)) * f / 3; const yb = w.ry(b2) + 14 + (base(b2) - w.ry(b2)) * (f + 1) / 3; ctx.moveTo(a, ya); ctx.lineTo(b2, yb); ctx.moveTo(a, w.ry(a) + 14 + (base(a) - w.ry(a)) * (f + 1) / 3); ctx.lineTo(b2, w.ry(b2) + 14 + (base(b2) - w.ry(b2)) * f / 3); } } ctx.stroke();
  ctx.fillStyle = steel; for (let x = top.x + 40; x < ie.x; x += 40) ctx.fillRect(x, w.ry(x) + 10, 41, 7); // the in-run's deck edge
  // the start hut at the top
  const gt = w.ry(top.x); ctx.fillStyle = rgbStr(mixRgb([180, 70, 60], P.deep, 0.25)); ctx.fillRect(top.x - 120, gt - 110, 110, 112); ctx.fillStyle = rgbStr(mixRgb([60, 50, 60], P.deep, 0.3)); ctx.beginPath(); ctx.moveTo(top.x - 132, gt - 108); ctx.lineTo(top.x - 65, gt - 150); ctx.lineTo(top.x + 2, gt - 108); ctx.closePath(); ctx.fill(); ctx.fillStyle = rgbStr(P.snowTop); ctx.fillRect(top.x - 134, gt - 112, 138, 5); ctx.fillStyle = 'rgba(255,214,140,0.95)'; ctx.fillRect(top.x - 100, gt - 80, 26, 22); ctx.fillRect(top.x - 56, gt - 80, 26, 22);
  ctx.fillStyle = steel; ctx.fillRect(top.x - 6, gt - 70, 5, 72); ctx.fillStyle = 'rgb(214,64,54)'; ctx.fillRect(top.x - 6, gt - 70, 60, 8); // the start gate bar
  // floodlight masts and the judges' tower behind the hill
  const xk = st.kX; for (const xm of [st.lipX + 500, xk + 700]) { const g = w.ry(xm); ctx.fillStyle = steel; ctx.fillRect(xm - 4, g - 520, 8, 530); ctx.fillRect(xm - 40, g - 530, 80, 22); ctx.fillStyle = 'rgba(255,246,200,0.95)'; for (let i = 0; i < 4; i++) ctx.fillRect(xm - 36 + i * 19, g - 526, 14, 14); }
  const xj = xk - 900; const gj = w.ry(xj); ctx.fillStyle = rgbStr(mixRgb([200, 200, 210], P.mid, 0.4)); ctx.fillRect(xj - 50, gj - 300, 100, 310); ctx.fillStyle = rgbStr(mixRgb([60, 80, 110], P.deep, 0.3)); ctx.fillRect(xj - 56, gj - 300, 112, 60); ctx.fillStyle = 'rgba(190,220,240,0.9)'; ctx.fillRect(xj - 46, gj - 288, 92, 30);
  // the stands and flags by the out-run
  const xs0 = st.x1 - 1500; for (let i = 0; i < 3; i++) { const xs = xs0 + i * 300; const g = w.ry(xs); ctx.fillStyle = rgbStr(mixRgb([120, 130, 150], P.mid, 0.45)); ctx.beginPath(); ctx.moveTo(xs, g - 4); ctx.lineTo(xs + 260, g - 4); ctx.lineTo(xs + 260, g - 110); ctx.closePath(); ctx.fill(); }
  for (let i = 0; i < 6; i++) { const xf = xk + 200 + i * 260; const g = w.ry(xf); ctx.fillStyle = steel; ctx.fillRect(xf - 2, g - 120, 4, 124); ctx.fillStyle = ['rgb(214,64,54)', 'rgb(250,250,250)', 'rgb(40,80,160)'][i % 3]; const wave = Math.sin(t * 3 + i) * 6; ctx.beginPath(); ctx.moveTo(xf + 2, g - 120); ctx.lineTo(xf + 46, g - 110 + wave); ctx.lineTo(xf + 2, g - 98); ctx.closePath(); ctx.fill(); }
  // the K-line and the distance boards (metres from the table) every 10 m
  const gk = w.ry(xk); ctx.save(); ctx.translate(xk, gk); ctx.rotate(Math.atan(w.slope(xk))); ctx.fillStyle = 'rgb(214,40,40)'; ctx.fillRect(-4, -2, 8, 14); ctx.restore();
  ctx.fillStyle = 'rgb(214,40,40)'; ctx.fillRect(xk - 3, gk - 70, 6, 70); ctx.fillRect(xk - 22, gk - 96, 44, 28); ctx.fillStyle = '#fff'; ctx.font = "500 18px Jost, 'Avenir Next', 'Segoe UI', system-ui, sans-serif"; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('K', xk, gk - 82);
  ctx.font = "500 13px Jost, 'Avenir Next', 'Segoe UI', system-ui, sans-serif";
  for (let m = Math.ceil((xk - 1400 - st.lipX) / PX_PER_M / 10) * 10; st.lipX + m * PX_PER_M < xk + 900; m += 10) { const xb = st.lipX + m * PX_PER_M; if (Math.abs(xb - xk) < 40) continue; const g = w.ry(xb); ctx.fillStyle = rgbStr(mixRgb([40, 80, 160], P.deep, 0.2)); ctx.fillRect(xb - 2, g - 46, 4, 46); ctx.fillRect(xb - 20, g - 64, 40, 20); ctx.fillStyle = '#fff'; ctx.fillText(String(m), xb, g - 54); }
  ctx.fillStyle = RIDE; ctx.fillRect(st.lipX - 3, st.lipY - 2, 6, 14); // the table's edge
}
function drawRamp(st, P, t) {
  if (st.style === 'oslo') { drawSkiHill(st, P, t); return; }
  const w = world; const top = st.top; const steel = rgbStr(mixRgb(P.deep, P.dark, 0.4));
  // a start banner on two poles at the top of the snow face, red and blue marker poles down it, a timing banner at the lip
  const gy0 = w.ry(top.x); ctx.fillStyle = steel; ctx.fillRect(top.x - 70, gy0 - 150, 6, 160); ctx.fillRect(top.x + 64, gy0 - 150, 6, 160); ctx.fillStyle = rgbStr(mixRgb([220, 70, 60], P.accent, 0.2)); ctx.fillRect(top.x - 72, gy0 - 152, 144, 28); ctx.fillStyle = '#fff'; ctx.font = "500 18px Jost, 'Avenir Next', 'Segoe UI', system-ui, sans-serif"; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('START', top.x, gy0 - 138);
  for (let x = top.x + 200, k = 0; x < st.lipX - 120; x += 220, k++) { const gy = w.ry(x); ctx.fillStyle = k % 2 ? 'rgb(60,110,210)' : 'rgb(214,64,54)'; ctx.fillRect(x - 3, gy - 70, 6, 78); ctx.fillStyle = rgbStr(P.snowTop); ctx.fillRect(x - 4, gy - 73, 8, 4); }
  const gl = w.ry(st.lipX - 60); ctx.fillStyle = steel; ctx.fillRect(st.lipX - 64, gl - 190, 6, 200); ctx.fillRect(st.lipX + 26, gl - 190, 6, 196); ctx.fillStyle = st.hard ? 'rgb(200,52,44)' : rgbStr(mixRgb(P.accent, [240, 160, 60], 0.4)); ctx.fillRect(st.lipX - 66, gl - 196, 100, 26); ctx.fillStyle = st.hard ? '#fff' : rgbStr(P.deep); ctx.font = "500 14px Jost, 'Avenir Next', 'Segoe UI', system-ui, sans-serif"; ctx.fillText((st.hard ? 'PRO AIR ' : 'AIR ') + st.air.toFixed(1) + ' s', st.lipX - 16, gl - 183); // the timing banner over the lip
  ctx.fillStyle = RIDE; ctx.fillRect(st.lipX - 3, st.lipY - 2, 6, 14); // the lip edge
}

// Barcelona market awnings / Silver Birch snow-laden fir tops: a row of springy tops, each higher over the descending
// slope than the one before; land on one and it throws you up and on (a set speed) to the next. A jump from the slope gets
// onto the first. Easy: 4, Pro: 6 narrower ones (a chain bonus per bounce, the last one pays the set piece)
const BOUNCE = { vy: 820, vx: 860, dh: 100 };
World.prototype.pBounce = function (c, theme) {
  const hard = hardAt(this, c); const id = theme === 'awning' ? 'awnings' : 'firTops'; const nm = theme === 'awning' ? 'Market awnings' : 'Fir tops';
  this.optStart(c, 0.18); this.straight(200, 0.18); const a = this.last(); const n = hard ? 6 : 4; const wd = hard ? 190 : 250;
  const tt = (BOUNCE.vy + Math.sqrt(BOUNCE.vy * BOUNCE.vy + 4 * 950 * BOUNCE.dh)) / 1900; const dx = BOUNCE.vx * tt;
  this.straight((n - 1) * dx + wd + 700, 0.2);
  const g = ++this.groupId; const c0 = a.x + 320; const y0 = this.ry(c0) - 62; const pads = []; const st = { kind: 'bounce', theme, id, hard, x0: a.x - 40, x1: 0, sup: [], breaks: [], seed: c.rng(), pieces: [], pads };
  for (let i = 0; i < n; i++) {
    const cx = c0 + i * dx; const y = y0 + i * BOUNCE.dh; const pts = []; for (let x = cx - wd / 2; x <= cx + wd / 2 + 0.1; x += 10) pts.push({ x, y }); pads.push({ cx, y, wd, seed: c.rng() });
    const p = new Path('bounce', 'ride', pts, { st, bounce: BOUNCE, hop: { g, i, n, id, name: hard ? 'Pro ' + nm.toLowerCase() : nm, hard }, structEnd: i === n - 1 ? { id, name: hard ? 'Pro ' + nm.toLowerCase() : nm, hard } : null });
    this.paths.push(p); st.pieces.push(p); this.hints.push({ type: 'rail', x: p.bx0, x1: p.bx1, p }); st.sup.push({ x: cx, top: y, foot: this.ry(cx) + 12, w: wd, over: theme === 'firtop' ? 0 : 60 });
    if (i < n - 1) this.ballisticHearts(cx, y - 4, BOUNCE.vx, -BOUNCE.vy, 7, 0.12);
  }
  st.pieces.forEach((p, i) => { if (i < n - 1) p.next = { x: pads[i + 1].cx, t: tt }; }); // each throws the rider at the next one's middle
  const L = []; for (let x = c0 - wd / 2; x <= c0 + (n - 1) * dx + wd / 2 + 0.1; x += 10) { const k = clamp((x - c0) / dx, 0, n - 1); L.push({ x, y: y0 + k * BOUNCE.dh }); } // (not ridden: the camera and the audit read it)
  st.line = L; st.xEnd = L[L.length - 1].x; st.x1 = st.xEnd + 80; st.held = pads.map((q) => [q.cx - q.wd / 2, q.cx + q.wd / 2]);
  this.finishStruct(st, theme === 'firtop' ? 20 : 80);
  const lp = pads[n - 1]; let f = this.flight(lp.cx + wd / 2, lp.y - 2, BOUNCE.vx * 1.08, -BOUNCE.vy); let guard = 0; while (f.open && guard++ < 6) { this.straight(700, 0.3); f = this.flight(lp.cx + wd / 2, lp.y - 2, BOUNCE.vx * 1.08, -BOUNCE.vy); }
  this.clearUntil = Math.max(this.clearUntil, f.x + c.v * 0.3); this.runTo(this.clearUntil + 60, 0.3); this.camF.push({ xl: c0, xb: f.x, top: lp.y - 300, bot: f.y, kind: id });
  st.clearX = this.clearUntil; this.challenge(id, a.x, hard);
};
function drawBounce(st, P, t) {
  const w = world; const now = run ? run.t : 0;
  st.pads.forEach((q, i) => { const p = st.pieces[i]; const flex = p.flexT != null ? Math.max(0, 1 - (now - p.flexT) / 0.4) * Math.sin((now - p.flexT) * 30) * 10 : 0; const L = q.cx - q.wd / 2; const Rr = q.cx + q.wd / 2; const gy = w.ry(q.cx);
    if (st.theme === 'awning') { // a market house behind the street: its wall, a window, and a striped canvas awning on iron brackets
      ctx.fillStyle = rgbStr(mixRgb([226, 180, 140], P.near, 0.3)); ctx.fillRect(L - 30, q.y - 150, q.wd + 50, gy - q.y + 162); ctx.fillStyle = rgbStr(P.accent, 0.8); ctx.fillRect(q.cx - 40, q.y - 120, 80, 60); ctx.fillStyle = rgbStr(mixRgb(P.dark, [80, 50, 40], 0.3)); ctx.fillRect(L - 30, q.y - 156, q.wd + 50, 8);
      ctx.strokeStyle = rgbStr(P.deep); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(L - 20, q.y + 40); ctx.lineTo(L + 10, q.y + 4); ctx.moveTo(Rr - 10, q.y + 40); ctx.lineTo(Rr - 20, q.y + 4); ctx.stroke();
      const cols = ['#d8584a', '#f6efe0']; for (let k = 0; k < 8; k++) { ctx.fillStyle = cols[k % 2]; const x0 = L + k * q.wd / 8; ctx.beginPath(); ctx.moveTo(x0, q.y + flex); ctx.lineTo(x0 + q.wd / 8, q.y + flex); ctx.lineTo(x0 + q.wd / 8 + 6, q.y + 26 + flex); ctx.lineTo(x0 + 6, q.y + 26 + flex); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = rgbStr(P.snowTop); ctx.fillRect(L - 2, q.y - 4 + flex, q.wd + 4, 6);
    } else { // a big fir whose snow-laden top tier is the springy surface
      const h = gy - q.y; ctx.fillStyle = rgbStr(mixRgb([96, 72, 56], P.dark, 0.3)); ctx.fillRect(q.cx - 9, q.y + 20, 18, h - 8); const green = rgbStr(mixRgb([70, 104, 84], P.dark, 0.3));
      for (let k = 0; k < 4; k++) { const ty = q.y + 14 + k * (h - 40) / 4; const hw = q.wd / 2 + k * 24; ctx.fillStyle = green; ctx.beginPath(); ctx.moveTo(q.cx - hw, ty + 50); ctx.lineTo(q.cx, ty - 10 + (k ? 0 : flex)); ctx.lineTo(q.cx + hw, ty + 50); ctx.closePath(); ctx.fill(); ctx.fillStyle = rgbStr(P.snowTop); ctx.beginPath(); ctx.moveTo(q.cx - hw * 0.8, ty + 34); ctx.lineTo(q.cx, ty - 8 + (k ? 0 : flex)); ctx.lineTo(q.cx + hw * 0.8, ty + 34); ctx.lineTo(q.cx + hw * 0.5, ty + 20); ctx.lineTo(q.cx - hw * 0.5, ty + 20); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = rgbStr(P.snowTop); ctx.beginPath(); ctx.ellipse(q.cx, q.y + 2 + flex, q.wd / 2, 9, 0, 0, TAU); ctx.fill();
    } });
}
// Red Rock Gorge, the wall ride: a sandstone fin standing on the slope; its face curves from the snow up to a level top
// (ride up it, lose speed, run along the top), then the far side drops away. Jump onto its foot like a rail. Pro: a taller fin.
World.prototype.pWall = function (c) {
  const hard = hardAt(this, c); const id = 'wallRide'; this.optStart(c, 0.2); this.straight(220, 0.2); const a = this.last(); const H = hard ? 330 : 240; const up = hard ? 420 : 360; const flat = 240;
  this.straight(up + flat + 900, 0.24); const xa = a.x + 120; const pts = []; const y0 = this.ry(xa) - 26;
  for (let x = xa; x <= xa + up + flat; x += 10) { const f = clamp((x - xa) / up, 0, 1); const yy = y0 + (x - xa) * 0.24 - H * Math.pow(Math.sin(f * Math.PI / 2), 1.6); pts.push({ x, y: Math.min(yy, this.ry(x) - 26) }); }
  const e = pts[pts.length - 1]; const st = { kind: 'wall', id, hard, x0: a.x - 40, x1: e.x + 120, xEnd: e.x, line: pts, sup: [{ x: xa + (up + flat) / 2, top: e.y, foot: this.ry(xa + (up + flat) / 2) + 12, w: up + flat, wall: true }], breaks: [], seed: c.rng(), held: [[xa, e.x]] };
  this.structPieces(st, pts, [], { id, path: 'wallFace', name: 'Wall ride', pro: 'Pro wall ride', hopName: 'Wall ride' }, hard); this.finishStruct(st, 50);
  st.takeoff = { x: e.x, y: e.y }; this.jumpZoneFrom(c, e.x, e.y - 1, 0, 0.3); this.camF.push({ xl: xa, xb: this.clearUntil, top: e.y - 200, bot: this.ry(e.x + 300), kind: id });
  st.clearX = this.clearUntil; this.challenge(id, a.x, hard);
};
function drawWall(st, P, t) {
  const w = world; const L = st.line; const n = L.length; const rock = rgbStr(mixRgb(P.near, P.dark, 0.3)); const rock2 = rgbStr(mixRgb(P.near, P.dark, 0.5)); const e = L[n - 1];
  ctx.fillStyle = rock; ctx.beginPath(); ctx.moveTo(L[0].x, w.ry(L[0].x) + 12); for (const q of L) ctx.lineTo(q.x, q.y + 4); ctx.lineTo(e.x + 40, e.y + 30); ctx.lineTo(e.x + 70, w.ry(e.x + 70) + 12); ctx.closePath(); ctx.fill();
  ctx.save(); ctx.clip(); ctx.strokeStyle = rock2; ctx.lineWidth = 3; ctx.beginPath(); for (let y = e.y + 30; y < w.ry(e.x) + 10; y += 26) { ctx.moveTo(L[0].x, y); ctx.lineTo(e.x + 80, y + 10); } ctx.stroke(); ctx.restore(); // sandstone strata
  ctx.strokeStyle = rgbStr(P.snowTop); ctx.lineWidth = 7; ctx.lineCap = 'round'; strokeLine(L, 0, n - 1, 2); ctx.stroke(); ctx.fillStyle = RIDE; ctx.fillRect(e.x - 3, e.y - 12, 6, 14);
}

function drawCollapse(st, P, t) {
  const w = world; const L = st.line; const n = L.length; const cx = st.cx != null ? st.cx : -Infinity; const ice = rgbStr(mixRgb(P.near, P.snowTop, 0.35)); const iceDk = rgbStr(mixRgb(P.dark, P.mid, 0.4));
  for (const x of st.pillars) { const top = lineAt(L, x) + 24; const gy = w.ry(x) + 12; ctx.fillStyle = iceDk; ctx.beginPath(); ctx.moveTo(x - 22, gy); ctx.lineTo(x - 14, top); ctx.lineTo(x + 14, top); ctx.lineTo(x + 22, gy); ctx.closePath(); ctx.fill(); }
  for (let i = 0; i < n - 1; i += 3) { const q = L[i]; const q2 = L[Math.min(n - 1, i + 3)]; let dy = 0; let rot = 0; if (q.x < cx) { const dt = (cx - q.x) / Math.max(200, st.vc || 600); if (dt > 1.6) continue; dy = 950 * dt * dt; rot = dt * (hash(q.x) - 0.5) * 2; } // fallen slabs drop away
    ctx.save(); ctx.translate(q.x, q.y + dy); ctx.rotate(rot); ctx.fillStyle = ice; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(q2.x - q.x + 1, q2.y - q.y); ctx.lineTo(q2.x - q.x - 2, q2.y - q.y + 26); ctx.lineTo(2, 30); ctx.closePath(); ctx.fill(); ctx.fillStyle = rgbStr(P.snowTop); ctx.fillRect(0, -3, q2.x - q.x + 1, 5); ctx.restore(); }
  ctx.strokeStyle = iceDk; ctx.lineWidth = 1.2; ctx.beginPath(); for (let i = 6; i < n; i += 9) { const q = L[i]; if (q.x < cx) continue; ctx.moveTo(q.x, q.y + 4); ctx.lineTo(q.x + 6, q.y + 18); ctx.lineTo(q.x - 2, q.y + 26); } ctx.stroke(); // cracks
  if (st.takeoff) { const e = st.takeoff; ctx.fillStyle = RIDE; ctx.fillRect(e.x - 3, e.y - 10, 6, 14); }
}
function drawTube(st, P, t) {
  const w = world; const L = st.line; const n = L.length; const iceDk = rgbStr(mixRgb(P.dark, P.mid, 0.45)); const gapAt = (x) => st.breaks.some((q) => x > q[0] && x < q[1]); const sx = st.lip.x - 40;
  for (const x of st.pillars) { const top = lineAt(L, Math.min(x, st.xEnd)) + 24; const gy = w.ry(x) + 12; ctx.fillStyle = iceDk; ctx.beginPath(); ctx.moveTo(x - 22, gy); ctx.lineTo(x - 14, top); ctx.lineTo(x + 14, top); ctx.lineTo(x + 22, gy); ctx.closePath(); ctx.fill(); }
  const run2 = (fn) => { let on = false; ctx.beginPath(); for (let i = 0; i < n; i++) { const q = L[i]; if (gapAt(q.x)) { on = false; continue; } const p = fn(q); if (!on) { ctx.moveTo(p[0], p[1]); on = true; } else ctx.lineTo(p[0], p[1]); } };
  // the floor, the translucent tube around the line (its back half darker), frost rings, the speed strip's chevrons
  ctx.fillStyle = rgbStr(mixRgb(P.near, P.snowTop, 0.2), 0.35); for (let i = 0; i < n - 1; i++) { const q = L[i]; if (gapAt(q.x)) continue; ctx.fillRect(q.x, q.y - 92, 11, 104); }
  ctx.strokeStyle = rgbStr(mixRgb(P.accent, P.snowHi, 0.4), 0.8); ctx.lineWidth = 3; run2((q) => [q.x, q.y - 94]); ctx.stroke(); ctx.strokeStyle = iceDk; ctx.lineWidth = 10; run2((q) => [q.x, q.y + 6]); ctx.stroke();
  ctx.strokeStyle = rgbStr(P.snowHi, 0.5); ctx.lineWidth = 2; ctx.beginPath(); for (let i = 4; i < n; i += 9) { const q = L[i]; if (gapAt(q.x)) continue; ctx.moveTo(q.x, q.y + 2); ctx.quadraticCurveTo(q.x - 10, q.y - 46, q.x, q.y - 94); } ctx.stroke();
  ctx.fillStyle = 'rgba(255,170,60,0.7)'; for (let i = 6; i < n; i += 7) { const q = L[i]; if (gapAt(q.x)) continue; const a = 0.4 + 0.5 * Math.sin(t * 10 - q.x * 0.05); ctx.fillStyle = `rgba(255,170,60,${a})`; ctx.beginPath(); ctx.moveTo(q.x, q.y - 4); ctx.lineTo(q.x + 12, q.y - 4); ctx.lineTo(q.x + 18, q.y + 2); ctx.lineTo(q.x + 12, q.y + 8); ctx.lineTo(q.x, q.y + 8); ctx.lineTo(q.x + 6, q.y + 2); ctx.closePath(); ctx.fill(); }
  for (const b of st.breaks) for (const x of [b[0], b[1]]) { const y = lineAt(L, x); ctx.fillStyle = rgbStr(mixRgb(P.near, P.snowTop, 0.3)); ctx.beginPath(); ctx.moveTo(x, y + 10); ctx.lineTo(x - 6, y - 40); ctx.lineTo(x + 4, y - 96); ctx.lineTo(x + 8, y - 30); ctx.closePath(); ctx.fill(); }
  if (st.takeoff) { const e = st.takeoff; ctx.fillStyle = RIDE; ctx.fillRect(e.x - 3, e.y - 10, 6, 14); }
}
// (round 19) the ice bridge's collapse: it starts when the rider gets on and follows him at a share of his speed
function structStep(r, w, dt) { for (const st of w.structs) { if (!st.collapse) continue; if (st.cx == null && r.att && r.att.p.st === st) { st.cx = st.line[0].x; st.vc = st.cK * r.att.v; } if (st.cx != null) st.cx += st.vc * dt; } }

/* ---------------- round 19: delivered artwork for the rooftops, the icebound ship and the glass house ---------------- */
// the glass house dome's roof edge (two cubic Beziers in the art, 220 -> 160 -> 220 over x 940..1480): y at x = u
function glassDomeY(u) {
  const segs = [[940, 220, 1028, 220, 1105, 160, 1210, 160], [1210, 160, 1315, 160, 1392, 220, 1480, 220]]; const S2 = u <= 1210 ? segs[0] : segs[1];
  const bz = (a, b, c2, d, t) => { const m = 1 - t; return m * m * m * a + 3 * m * m * t * b + 3 * m * t * t * c2 + t * t * t * d; };
  let lo = 0; let hi = 1; for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (bz(S2[0], S2[2], S2[4], S2[6], mid) < u) lo = mid; else hi = mid; } const t = (lo + hi) / 2; return bz(S2[1], S2[3], S2[5], S2[7], t);
}
// one group of a delivered SVG sheet: draws its crop (u0, v0) .. (u0 + uw, v0 + vh) in source units at k px per unit, the
// unit (u0, v0) at the current origin; false while it is not ready (the caller draws the code-drawn version)
const STRUCT_ART = { houses: 'zurich', shipStern: 'tundra', shipMid: 'tundra', shipBow: 'tundra', mastMain: 'tundra', mastFore: 'tundra', iceRidge: 'tundra', glassBayA: 'vienna', glassBayB: 'vienna', glassDome: 'vienna', glassEnd: 'vienna' };
function artSrc(key, i) { const b = BIOME[STRUCT_ART[key]]; const v = b && b.props && b.props[key]; return Array.isArray(v) ? v[i || 0] : v; }
function artReady(keys) { return keys.every((k) => { const r = Art.rec(artSrc(k)); return r && r.vb; }); }
function artPart(src, u0, v0, uw, vh, k) {
  const rec = Art.rec(src); if (!rec || !rec.vb) return false; const vb = rec.vb;
  const want = vb[3] * k * cam.s * DPR; const hb = Math.ceil(Math.pow(2, Math.ceil(Math.log2(Math.max(8, want)) * 4) / 4)); // geometric size buckets (19 %)
  const cv = Art.get(src, hb, null, 0, true); if (!cv) return false; const f = cv.height / vb[3];
  const sx = Math.max(0, (u0 - vb[0]) * f); const sy = Math.max(0, (v0 - vb[1]) * f); const sw = Math.min(cv.width - sx, uw * f); const sh = Math.min(cv.height - sy, vh * f); if (sw <= 0 || sh <= 0) return true;
  ctx.drawImage(cv, sx, sy, sw, sh, 0, 0, sw / f * k, sh / f * k); return true;
}
function drawHousesArt(st) {
  const srcs = [0, 1, 2, 3, 4].map((i) => artSrc('houses', i)); if (!srcs.every((q) => { const r = Art.rec(q); return r && r.vb; })) return false;
  st.aj = []; for (const h of st.houses) { if (h.x0 > st.xEnd) continue; st.aj.push(h.x0); const wd = Math.min(h.x1, st.xEnd + 6) - h.x0; const k = clamp(wd, 250, 330) / 280; const src = srcs[h.art]; const vb = Art.rec(src).vb; const gx = 20 + 320 * h.art;
    ctx.save(); ctx.translate(h.x0, h.ridge + (vb[1] - 40) * k); artPart(src, gx, vb[1], Math.min(280, wd / k), 1000 - vb[1], k); ctx.restore(); } // the ridge (art y = 40) on the ride line; cropped at the right when narrower
  if (st.takeoff) { const e = st.takeoff; ctx.fillStyle = RIDE; ctx.fillRect(e.x - 3, e.y - 10, 6, 14); }
  return true;
}
function drawShipArt(st, P) {
  if (!artReady(['shipStern', 'shipMid', 'shipBow', 'mastMain', 'mastFore', 'iceRidge'])) return false;
  const w = world; const L = st.line; st.aj = []; const sec = (key, x0, u0, uw, k) => { st.aj.push(x0); const src = artSrc(key); const vb = Art.rec(src).vb; const x1 = x0 + uw * k; const a = Math.atan2(lineAt(L, x1) - lineAt(L, x0), x1 - x0); ctx.save(); ctx.translate(x0, lineAt(L, x0)); ctx.rotate(a); ctx.translate(0, (vb[1] - 300) * k); artPart(src, u0, vb[1], uw + 2, vb[1] + vb[3] - vb[1], k); ctx.restore(); }; // each section along the deck at its own slope (the deck is gently curved)
  st.parts.forEach(([pa, pb]) => { const len = pb - pa; const depth = Math.min(150, 60 + len * 0.06); const k = depth / 190; const T = len / k; const n = Math.max(0, Math.floor((T - 810) / 500)); const part = Math.max(0, T - 810 - 500 * n);
    for (const [key, f] of [['mastMain', 0.3], ['mastFore', 0.68]]) { const src = artSrc(key); const vb = Art.rec(src).vb; const mx = pa + len * f; const cxu = key === 'mastMain' ? 240 : 770; ctx.save(); ctx.translate(mx + (vb[0] - cxu) * k, lineAt(L, mx) + (vb[1] - 600) * k); artPart(src, vb[0], vb[1], vb[2], vb[3], k); ctx.restore(); } // the masts on the deck, behind the rider
    let x = pa; sec('shipStern', x, 30, 400, k); x += 400 * k; for (let i = 0; i < n; i++) { sec('shipMid', x, 520, 500, k); x += 500 * k; } if (part > 1) { sec('shipMid', x, 520, part, k); x += part * k; }
    const bvb = Art.rec(artSrc('shipBow')).vb; sec('shipBow', x, 1110, bvb[0] + bvb[2] - 1110, k);
    for (const rg of st.ridges) { if (rg.x < pa || rg.x > pb) continue; const src = artSrc('iceRidge'); const vb = Art.rec(src).vb; const keel = lineAt(L, rg.x) + depth; const kr = (w.ry(rg.x) + 14 - keel) / 300; if (kr <= 0) continue; ctx.save(); ctx.translate(rg.x + (vb[0] - 1277) * kr, keel + (vb[1] - 300) * kr); artPart(src, vb[0], vb[1], vb[2], vb[3], kr); ctx.restore(); } // its flat top under the keel, its foot on the ice
  });
  if (st.takeoff) { const e = st.takeoff; ctx.fillStyle = RIDE; ctx.fillRect(e.x - 3, e.y - 12, 6, 14); }
  return true;
}
function drawGlassArt(st) {
  if (!st.glass || !artReady(['glassBayA', 'glassBayB', 'glassDome', 'glassEnd'])) return false;
  const L = st.line; st.aj = [];
  for (const g of st.glass) for (const q of g.secs) { st.aj.push(q.x); const src = artSrc(q.key); const vb = Art.rec(src).vb; const x1 = q.x + q.uw * g.k; const y0 = q.dome ? lineAt(L, q.x) : lineAt(L, q.x); const slope = ((q.dome ? lineAt(L, x1) : lineAt(L, x1)) - y0) / (x1 - q.x);
    ctx.save(); ctx.translate(q.x, y0); ctx.transform(1, slope, 0, 1, 0, 0); if (q.mirror) { ctx.translate(q.uw * g.k, 0); ctx.scale(-1, 1); } ctx.translate(0, (vb[1] - 220) * g.k); artPart(src, q.u0 - 1, vb[1], q.uw + 2, 600 - vb[1] + 2, g.k); ctx.restore(); } // sheared to the slope: the roof edge (art y = 220) on the line, the plinth on the snow
  // the iron footbridge from the terrace onto the roof, as in the code-drawn version
  const iron = 'rgb(60,62,70)'; const g0 = L[0].x; const g1 = st.glass[0].p0; if (g1 > g0 + 20) { const [i0, i1] = lineRange(L, g0, g1 + 10); ctx.strokeStyle = iron; ctx.lineWidth = 6; strokeLine(L, i0, i1, 5); ctx.stroke(); ctx.lineWidth = 2; strokeLine(L, i0, i1, -26); ctx.stroke(); ctx.beginPath(); for (let i = i0; i <= i1; i += 4) { ctx.moveTo(L[i].x, L[i].y); ctx.lineTo(L[i].x, L[i].y - 26); } for (const lx of [g0 + 20, Math.min(g1 - 10, st.lip.x - 16)]) { ctx.moveTo(lx, lineAt(L, lx) + 6); ctx.lineTo(lx, world.ry(lx) + 10); } ctx.stroke(); }
  if (st.takeoff) { const e = st.takeoff; ctx.fillStyle = RIDE; ctx.fillRect(e.x - 3, e.y - 10, 6, 14); }
  return true;
}
