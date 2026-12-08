/* ======================================================================
 * [M3b-K] Admin inspect mode: look through a generated level at one's own pace, without riding it.
 * Entry: the URL hash #inspect, Shift+I on the title, or a 2 s press on the title's name (touch). Gated by config
 * inspectMode. Never in the normal menus; no run is started or ended, so no score is submitted and the leaderboard is
 * never touched.
 * The view is the game's own: the real generator (World) and the real renderer (render()), with no rider running and no
 * crash (step() is never called here). The level is generated ahead as the view moves and KEPT: nothing is pruned in
 * this mode, so scrolling back shows exactly what was there (the same objects, not a regeneration).
 * Reuses: hz2All (debug) for "everything unlocked", the hazards' phase clock (run.t) for the time controls, the hit
 * tests' own geometry (obsHit, hz2Hit's shapes, the holes) for the danger zones, the world's hint records for the
 * intended line, baseScale() for "play size".
 * ==================================================================== */
const INSPECT_ON = CFG.inspectMode !== false;
const INSP = {
  on: false, seed: 1, scene: 'zurich', all: false, x: 0, yOff: 0, s: 1, sT: null, xT: null, t: 0, play: false, rider: false,
  ov: { names: false, danger: false, line: false, ruler: false }, filter: 'all', found: '', collapsed: false, saved: null, ptr: new Map(), pinch: null, el: null, lastUi: 0
};
const INSP_FAM = { obs: 'jump', gap: 'jump', over: 'stay down', grind: 'grind', roll: 'rolling', timed: 'on a beat', cross: 'rolling', chase: 'rolling', struct: 'ride on', ramp: 'jump', rail: 'grind', loop: 'ride on', pad: 'ride on', gate: 'ride through', vent: 'on a beat', boost: 'speed strip', decor: 'decoration' };
const INSP_COL = { jump: '#d9643a', 'stay down': '#8a4f9e', grind: '#2f7f86', rolling: '#c4762a', 'on a beat': '#b23a6b', 'ride on': '#3d6fb0', 'ride through': '#3d6fb0', 'speed strip': '#b88a17', decoration: '#6b7f74' };
const INSP_NAMES = { canyon: 'canyon', harbour: 'harbour gap', thinice: 'thin ice', crevasse: 'crevasse', quay: 'quay gap', floe: 'ice floe gap', jetty: 'jetty gap', stream: 'stream', skijump: 'ski jump', cliffEdge: 'cliff edge', iceblock: 'ice block', lavarock: 'lava rock', boulderRoll: 'rolling boulder', grGirder: 'girder (grind line)', grRope: 'rope (grind line)', grBalcony: 'balcony (grind line)' };
const inspName = (k) => INSP_NAMES[k] || (HZ2[k] && HZ2[k].name) || String(k).replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();

/* ---- what the level holds: one list of pieces, sorted by x (for the names overlay, next / previous and the filter) ---- */
function inspPieces() {
  const w = world; const out = [];
  const add = (x, x1, kind, type, ref) => out.push({ x, x1: x1 == null ? x : x1, kind, fam: INSP_FAM[type] || type, type, ref });
  for (const k of w.obs) add(k.x - k.w / 2, k.x + k.w / 2, k.kind, 'obs', k);
  for (const g of w.gaps) if (g.kind !== 'kick') add(g.x0, g.x1, g.kind, 'gap', g);
  for (const o of w.haz2) add(o.x0 != null ? o.x0 : o.x - (o.r || 30), o.x1 != null ? o.x1 : o.x + (o.r || 30), o.kind, o.giant ? 'roll' : o.fam, o);
  for (const q of w.structs) add(q.x0, q.x1, q.kind, 'struct', q);
  for (const q of w.ramps) add(q.x0 != null ? q.x0 : q.lipX - 300, q.x1 != null ? q.x1 : q.lipX, q.kind || 'ramp', 'ramp', q);
  for (const p of w.paths) { if (p.st || p.hz2) continue; /* a structure's or a grind piece's own line is named with it */ add(p.bx0 + (p.ox || 0), p.bx1 + (p.ox || 0), p.kind, p.mode === 'loop' ? 'loop' : 'rail', p); }
  for (const q of w.pads) add(q.x0, q.x1, 'bounce pad', 'pad', q);
  for (const q of w.gates) add(q.x - 20, q.x + 20, 'speed gate', 'gate', q);
  for (const v of w.vents) add(v.x - 30, v.x + 30, 'geyser', 'vent', v);
  for (const q of w.decor) add(q.x, q.x1 || q.x, q.kind, 'decor', q);
  out.sort((a, b) => a.x - b.x); return out;
}
const inspMatch = (p) => INSP.filter === 'all' ? p.fam !== 'decoration' : INSP.filter.startsWith('fam:') ? p.fam === INSP.filter.slice(4) : p.kind === INSP.filter.slice(5);

/* ---- the world: the real generator from a seed and a start scene; "everything unlocked" = debug.hz2All and no stage gate on the patterns ---- */
function inspWorld() {
  DBG.hz2All = INSP.all ? true : INSP.saved.hz2All; DBG.allPat = INSP.all || undefined;
  world = new World(INSP.seed >>> 0 || 1, 0, INSP.scene, false); world.gen(9000); // (the order after the first scene as a ride with debug.startBiome and that seed: a seed from a test log shows its world)
  R = newRider(0, world.ground(0), currentRider().look); demo = false;
  run.seg = world.segAt(0); run.t = INSP.t; run.flags = []; run.chain.pts = 0; run.callout = null; particles.length = 0; popups.length = 0;
  cam = { x: 0, y: 0, s: INSP.s, px: 0, py: 0, ps: INSP.s, ready: true, spdF: 0, sx: 0, trackX: 0 };
  Backdrop.reset(0, world.seed); Backdrop.abs = true; INSP.x = W * 0.2 / INSP.s; INSP.xT = null; INSP.yOff = 0;
  for (const o of world.haz2) if (o.fam === 'roll') o.ix = o.x0;
  inspUi(true);
}
function enterInspect() {
  if (!INSPECT_ON || INSP.on) return;
  INSP.saved = { hz2All: DBG.hz2All, allPat: DBG.allPat };
  INSP.on = true; INSP.s = baseScale(); INSP.t = 0; INSP.play = false;
  if (!INSP.seed || INSP.seed === 1) INSP.seed = (Math.random() * 1e9) | 0;
  INSP.scene = BIOME[DBG.startBiome] ? DBG.startBiome : BIOME[App.startBiome] ? App.startBiome : BIOME_ORDER[0];
  if (!run) resetWorld(currentRider().look, false); // (only for the run record the renderer reads; it is never stepped)
  show('inspect'); inspBuild(); inspWorld();
  try { if (location.hash !== '#inspect') history.replaceState(null, '', '#inspect'); } catch (e) { /* the artifact viewer may refuse: harmless */ }
}
function leaveInspect() {
  if (!INSP.on) return;
  INSP.on = false; Backdrop.abs = false; App.inspNoRider = false; DBG.hz2All = INSP.saved.hz2All; if (INSP.saved.allPat === undefined) delete DBG.allPat; else DBG.allPat = INSP.saved.allPat;
  try { if (location.hash === '#inspect') history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ignore */ }
  demo = false; R = null; show('title'); // a new (unseen) demo world for the menus: nothing of this mode carries over into a ride
}

/* ---- the view ---- */
function inspFit() { // about 600 m of the level across the view, and the snow in that stretch top to bottom
  const w = world; const span = 12000; const x0 = INSP.x - span / 2; let lo = Infinity; let hi = -Infinity;
  for (let x = x0; x <= x0 + span; x += 200) { const y = w.ry(x); if (y < lo) lo = y; if (y > hi) hi = y; }
  return clamp(Math.min(W * 0.95 / span, H * 0.8 / (hi - lo + 700)), 0.02, 4);
}
function inspView(dt) {
  const w = world; const s0 = cam.s;
  if (INSP.sT != null) { INSP.s = Math.exp(lerp(Math.log(INSP.s), Math.log(INSP.sT), Math.min(1, dt * 10))); if (Math.abs(Math.log(INSP.s / INSP.sT)) < 0.002) { INSP.s = INSP.sT; INSP.sT = null; } }
  if (INSP.xT != null) { INSP.x = lerp(INSP.x, INSP.xT, Math.min(1, dt * 8)); if (Math.abs(INSP.x - INSP.xT) < 1) { INSP.x = INSP.xT; INSP.xT = null; } }
  INSP.x = Math.max(-1200, INSP.x); const s = INSP.s;
  if (INSP.x + W / s + 6500 > w.last().x) w.gen(INSP.x + W / s + 9000); // generated ahead as the view goes; nothing is pruned
  // vertically: the snow at the view's centre at 62 % of the height (as in a ride); zoomed out, the stretch in view centred
  const half = W / 2 / s; let lo = Infinity; let hi = -Infinity; for (let i = 0; i <= 16; i++) { const y = w.ry(INSP.x - half + i * half / 8); if (y < lo) lo = y; if (y > hi) hi = y; }
  // (on a phone the panel lies over the lower part: the snow goes to 62 % of the part above it, INSP.vf)
  const vh = H * (INSP.vf || 1); let cy = w.ry(INSP.x) - (0.62 * vh - 0.5 * H) / s; if (hi + 60 > cy + (vh - H / 2) / s || lo - 300 < cy - H / 2 / s) cy = (lo - 300 + hi + 60) / 2 + (H - vh) / 2 / s;
  cy += INSP.yOff; const k = cam.ready && Math.abs(s - s0) < 1e-9 ? Math.min(1, dt * 12) : 1;
  cam.x = cam.px = INSP.x; cam.y = cam.py = lerp(cam.y, cy, k); cam.s = cam.ps = s; cam.ready = true;
  cam.trackX = Math.max(0, INSP.x - (0.5 - 0.3) * W / s); cam.sx = cam.trackX; // the scenes blend where they would with a rider at ~30 % of the width
  run.seg = w.segAt(cam.trackX);
}
function inspFrame(dt) {
  if (INSP.play) INSP.t += dt;
  run.t = INSP.t; inspView(dt);
  // rolling pieces: while the clock runs they roll their whole stretch, start to the meeting point, again and again; paused they stay put
  for (const o of world.haz2) { if (o.fam !== 'roll' || o.ix == null) continue; const L = o.meet - o.ix + 200; const v = Math.max(200, softCapAt(o.ix) * 0.55); o.x = o.ix + ((INSP.t * v) % L); o.rot = (o.x - o.ix) / o.r; o.smashed = false; o.gone = false; }
  if (INSP.rider) { const x = INSP.x; const gy = world.ground(x); const y = Number.isFinite(gy) ? gy : world.ry(x); if (!R || Math.abs(R.x - x) > 0.5 || R.inspY !== y) { R = newRider(x, y, currentRider().look); R.ang = Math.atan(world.slope(x)); R.vx = 0; R.s = 0; R.inspY = y; Sprites.want(currentRider().id); } }
  else if (R) { R.x = INSP.x; R.y = world.ry(INSP.x); }
  App.inspNoRider = !INSP.rider;
  render(1, dt, INSP.t);
  inspOverlays();
  if (performance.now() - INSP.lastUi > 120) inspUi(false);
}

/* ---- overlays (drawn over the frame, in the frame's own transform) ---- */
function inspOverlays() {
  const o = INSP.ov; if (!o.names && !o.danger && !o.line && !o.ruler) return;
  const w = world; const s = cam.s; const cx = cam.x; const cy = cam.y; const x0 = cx - W / 2 / s - 200; const x1 = cx + W / 2 / s + 200;
  ctx.save(); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.translate(W / 2, H / 2); ctx.scale(s, s); ctx.translate(-cx, -cy);
  const px = 1 / s; // one screen pixel in world units
  if (o.ruler) { // a metre ruler along the slope: a tick every 10 m, a longer one every 50 m, the distance every 100 m (every 500 m zoomed out)
    const step = s < 0.12 ? 50 : 10; const lab = s < 0.06 ? 1000 : s < 0.2 ? 500 : 100; ctx.lineWidth = 2 * px; ctx.strokeStyle = 'rgba(21,59,70,0.85)'; ctx.fillStyle = '#153B46';
    ctx.font = `700 ${12 * px}px ${UI_FONT_STACK}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (let m = Math.ceil(metresAt(Math.max(0, x0)) / step) * step; ; m += step) { const x = (m - (Number(DBG.startDist) > 0 ? Number(DBG.startDist) : 0)) * PX_PER_M; if (x > x1) break; if (x < 0) continue; const y = w.ry(x) + 14 * px; const L = (m % 50 === 0 ? 14 : 7) * px;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + L); ctx.stroke(); if (m % lab === 0) inspTag(fmt(m) + ' m', x, y + L + 3 * px, px, '#153B46', 'top'); }
  }
  if (o.danger) inspDanger(x0, x1, px);
  if (o.line) inspLine(x0, x1, px);
  if (o.names) { // every piece with its name and family; labels kept apart on screen (three rows)
    const rows = [-1e9, -1e9, -1e9];
    const vx0 = cx - W / 2 / s + 60 * px; const vx1 = cx + W / 2 / s - 60 * px; // a long piece (a structure, a long rail) is named over the part in view
    for (const p of inspPieces()) { if (p.x1 < x0 || p.x > x1) continue; const xa = Math.max(p.x, vx0); const xb = Math.min(p.x1, vx1); const xm = xb >= xa ? (xa + xb) / 2 : (p.x + p.x1) / 2; const sx = (xm - cx) * s; const top = inspTop(p, xm);
      let r = 0; while (r < 3 && sx - rows[r] < 150) r++; if (r === 3) continue; rows[r] = sx;
      const yl = top - (18 + r * 30) * px; const col = INSP_COL[p.fam] || '#153B46';
      ctx.strokeStyle = col; ctx.lineWidth = 1.5 * px; ctx.beginPath(); ctx.moveTo(xm, top); ctx.lineTo(xm, yl); ctx.stroke();
      inspTag(inspName(p.kind) + ' · ' + p.fam, xm, yl, px, col, 'bottom'); }
  }
  ctx.restore();
}
const UI_FONT_STACK = "Rubik, 'Segoe UI', 'Helvetica Neue', Arial, system-ui, sans-serif";
function inspTop(p, at) { const w = world; const q = p.ref; const xm = at != null ? at : (p.x + p.x1) / 2;
  if (p.type === 'obs') return w.ry(q.x) - q.h; if (p.type === 'struct') { let t = Infinity; for (let x = Math.max(q.x0, xm - 300); x <= Math.min(q.x1, xm + 300); x += 40) t = Math.min(t, structTop(q, x)); return Number.isFinite(t) ? t : w.ry(xm) - 60; }
  if (p.type === 'over') return q.under(q.x) - (q.th || 30) - 20; if (p.type === 'grind') return q.line(q.x) - 10; if (p.type === 'roll') return w.ry(q.x) - 2 * q.r;
  if (p.type === 'timed') return w.ry(q.x) - q.hh; if (p.type === 'rail' || p.type === 'loop') return (q.yAtX ? Math.min(q.yAtX(xm) || w.ry(xm), w.ry(xm)) : w.ry(xm)) - (p.type === 'loop' ? 2 * (q.R || 200) : 20);
  if (p.type === 'ramp') return Math.min(q.lipY != null ? q.lipY : w.ry(xm), w.ry(xm)) - 120; return w.ry(xm) - 60; }
function inspTag(txt, x, y, px, col, base) { // a small snow tag with the family's colour edge, text in screen size
  ctx.font = `700 ${12 * px}px ${UI_FONT_STACK}`; const tw = ctx.measureText(txt).width; const h = 18 * px; const y0 = base === 'top' ? y : y - h;
  ctx.fillStyle = 'rgba(255,244,230,0.94)'; ctx.strokeStyle = col; ctx.lineWidth = 1.5 * px; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x - tw / 2 - 6 * px, y0, tw + 12 * px, h, 6 * px); else ctx.rect(x - tw / 2 - 6 * px, y0, tw + 12 * px, h); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#153B46'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, x, y0 + h / 2 + 0.5 * px); }
// what ends a run, in one colour (the hit tests' own shapes: obsHit for the ground obstacles, hz2Hit's for the new kinds, the
// holes); harmless standing pieces marked in another
const DZ_FILL = 'rgba(226,52,40,0.42)'; const DZ_EDGE = '#b3201a'; const OK_EDGE = 'rgba(47,127,134,0.95)';
function inspDanger(x0, x1, px) {
  const w = world; ctx.fillStyle = DZ_FILL; ctx.strokeStyle = DZ_EDGE; ctx.lineWidth = 1.5 * px;
  for (const k of w.obs) { if (k.x < x0 - 100 || k.x > x1 + 100) continue; const gy = w.ry(k.x); const st = Math.max(3, 1.5 / cam.s); // sampled with the hit test itself (a 3 px grid; coarser zoomed out)
    ctx.beginPath(); for (let yy = gy - k.h - 6; yy <= gy + 6; yy += st) for (let xx = k.x - k.w * 0.6; xx <= k.x + k.w * 0.6; xx += st) if (obsHit(k, gy, xx, yy, 0)) ctx.rect(xx - st / 2, yy - st / 2, st, st); ctx.fill(); }
  for (const g of w.gaps) { if (g.kind === 'kick' || g.covered || g.x1 < x0 || g.x0 > x1) continue; const y0 = Math.min(g.lipY, g.landY); ctx.fillRect(g.x0, y0, g.x1 - g.x0, (g.depth || 220) + Math.abs(g.landY - g.lipY)); ctx.strokeRect(g.x0, y0, g.x1 - g.x0, (g.depth || 220) + Math.abs(g.landY - g.lipY)); }
  for (const o of w.haz2) { const a = o.x0 != null ? o.x0 : o.x - 200; const b = o.x1 != null ? o.x1 : o.x + 200; if (b < x0 || a > x1) continue; ctx.beginPath();
    if (o.giant) { const p = typeof giantPos === 'function' ? giantPos(o, w) : null; if (p) ctx.arc(p.x, p.cy, o.r * GIANT.hitK + 6, 0, TAU); }
    else if (o.fam === 'over') { ctx.moveTo(o.x0, o.under(o.x0)); for (let x = o.x0; x <= o.x1; x += 8) ctx.lineTo(x, o.under(x)); for (let x = o.x1; x >= o.x0; x -= 8) ctx.lineTo(x, o.under(x) - (o.rope ? 400 : o.th + 140)); ctx.closePath(); } // the head (58 px up) must not be here: under the underside, above it is the body of the piece
    else if (o.fam === 'grind') { ctx.moveTo(o.x0 + 6, o.line(o.x0 + 6) + 12); for (let x = o.x0 + 6; x <= o.x1 - 6; x += 8) ctx.lineTo(x, o.line(x) + 12); for (let x = o.x1 - 6; x >= o.x0 + 6; x -= 8) ctx.lineTo(x, w.ry(x) + 6); ctx.closePath(); } // its body, under the line: come down on the line or clear it
    else if (o.fam === 'roll') { const cy = w.ry(o.x) - o.r; ctx.arc(o.x, cy, o.r * 0.82 + 6, 0, TAU); }
    else { const gy = w.ry(o.x); const hw = o.ww * 0.5 * PHYS.hitW + 6; const on = hz2Phase(o).on; ctx.rect(o.x - hw, gy - o.hh * PHYS.hitH, 2 * hw, o.hh * PHYS.hitH + 6); if (!on) { ctx.save(); ctx.setLineDash([5 * px, 4 * px]); ctx.stroke(); ctx.restore(); continue; } } // a timed piece: solid while it is on, dashed at rest
    ctx.fill(); ctx.stroke(); }
  // harmless: the decoration standing about (a dashed teal bracket on the snow and "harmless")
  ctx.strokeStyle = OK_EDGE; ctx.lineWidth = 2 * px; ctx.setLineDash([6 * px, 4 * px]);
  for (const d of w.decor) { const a = d.x; const b = d.x1 || d.x + 40; if (b < x0 || a > x1) continue; const y = w.ry((a + b) / 2) - 4 * px; ctx.beginPath(); ctx.moveTo(a - 10, y - 26); ctx.lineTo(a - 10, y); ctx.lineTo(b + 10, y); ctx.lineTo(b + 10, y - 26); ctx.stroke(); }
  ctx.setLineDash([]);
  if (cam.s > 0.25) for (const d of w.decor) { const a = d.x; const b = d.x1 || d.x + 40; if (b < x0 || a > x1) continue; inspTag('harmless', (a + b) / 2, w.ry((a + b) / 2) + 8 * px, px, OK_EDGE, 'top'); }
}
// the intended line: the hearts (joined in their groups), where to jump (take-off zones) and where it comes down (landing zones), grind lines
function inspLine(x0, x1, px) {
  const w = world; const T = { x: 0, y: 0 }; const groups = new Map();
  for (const h of w.hearts) { if (h.taken) continue; w.heartPos(h, T); if (T.x < x0 || T.x > x1) continue; const g = groups.get(h.g) || []; g.push([T.x, T.y]); groups.set(h.g, g); }
  ctx.strokeStyle = 'rgba(230,64,110,0.85)'; ctx.lineWidth = 3 * px; ctx.setLineDash([2 * px, 6 * px]); ctx.lineCap = 'round';
  for (const g of groups.values()) { if (g.length < 2) continue; g.sort((a, b) => a[0] - b[0]); ctx.beginPath(); ctx.moveTo(g[0][0], g[0][1]); for (const q of g) ctx.lineTo(q[0], q[1]); ctx.stroke(); }
  ctx.setLineDash([]); ctx.lineCap = 'butt';
  const zone = (a, b, col, label) => { if (b < x0 || a > x1) return; ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(a, w.ry(a) - 3); for (let x = a; x <= b; x += 10) ctx.lineTo(x, w.ry(x) - 3); for (let x = b; x >= a; x -= 10) ctx.lineTo(x, w.ry(x) - 3 - 10 * px); ctx.closePath(); ctx.fill(); if (cam.s > 0.2) inspTag(label, (a + b) / 2, w.ry((a + b) / 2) - 16 * px, px, col, 'bottom'); };
  for (const h of w.hints) { if (h.x1 < x0 || h.x > x1) continue;
    if (h.type === 'launch') zone(h.x - 40, Math.max(h.x1, h.lipX || h.x1), '#2e9a4f', h.tuck ? 'race, then jump' : 'jump');
    else if (h.type === 'tuck') zone(h.x, h.x1, '#b88a17', 'race');
    else if (h.type === 'rail') { const p = h.p; if (!p || !p.yAtX) continue; ctx.strokeStyle = 'rgba(47,127,134,0.9)'; ctx.lineWidth = 5 * px; ctx.beginPath(); let st = false; for (let x = h.x; x <= h.x1; x += 10) { const y = p.yAtX(x); if (!Number.isFinite(y)) continue; if (!st) { ctx.moveTo(x, y - 4); st = true; } else ctx.lineTo(x, y - 4); } ctx.stroke(); } }
  for (const g of w.gaps) { if (g.kind === 'kick' || g.covered) continue; zone(g.x1 + 10, g.x1 + 260, '#3d6fb0', 'landing'); }
  for (const q of w.ramps) { if (q.xJ == null || q.xR == null) continue; zone(Math.min(q.xJ, q.xR), Math.max(q.xJ, q.xR), '#3d6fb0', 'landing'); }
}

/* ---- the panel ---- */
function inspBuild() {
  if (INSP.el) return; const host = $('inspPanel'); if (!host) return; INSP.el = host;
  const opt = (v, t) => `<option value="${v}">${t}</option>`;
  host.innerHTML = `
  <div class="insp-head"><h2 class="insp-h" id="inspH">Inspect</h2><span class="insp-where" id="inspWhere"></span>
    <button class="ib icon" id="inspFold" type="button" aria-expanded="true" aria-controls="inspBody" aria-label="Collapse the panel">▾</button>
    <button class="ib icon" id="inspClose" type="button" aria-label="Leave inspect mode">✕</button></div>
  <div class="insp-body" id="inspBody">
    <div class="insp-row"><label for="inspScene">Scene</label><select id="inspScene">${BIOME_DEFS.map((b) => opt(b.id, b.name)).join('')}</select></div>
    <div class="insp-row"><label for="inspSeed">Seed</label><input id="inspSeed" type="number" inputmode="numeric" min="1"><button class="ib primary" id="inspNew" type="button">New level</button></div>
    <div class="insp-row"><label for="inspGo">Distance</label><span class="insp-val" id="inspDist">0 m</span><input id="inspGo" type="number" inputmode="numeric" min="0" step="50" placeholder="go to m"><button class="ib" id="inspGoBtn" type="button">Go</button></div>
    <div class="insp-row wrap stage"><span class="lbl">Stage</span><span class="insp-val" id="inspStage"></span><label class="sw"><input type="checkbox" id="inspAll"> Everything unlocked</label></div>
    <div class="insp-row"><span class="lbl">Time</span><button class="ib" id="inspPlay" type="button">Play</button><button class="ib" id="inspStep" type="button">Step</button><span class="insp-val" id="inspT"></span></div>
    <div class="insp-row"><span class="lbl">Zoom</span><button class="ib icon" id="inspOut" type="button" aria-label="Zoom out">−</button><button class="ib icon" id="inspIn" type="button" aria-label="Zoom in">+</button><button class="ib" id="inspFit" type="button">Fit</button><button class="ib" id="inspPlaySize" type="button">Play size</button><span class="insp-val" id="inspZ"></span></div>
    <div class="insp-row"><span class="lbl">Rider</span><label class="sw"><input type="checkbox" id="inspRider"> Stand at the centre</label></div>
    <div class="insp-row wrap"><span class="lbl">Show</span><label class="sw"><input type="checkbox" data-ov="names"> Names</label><label class="sw"><input type="checkbox" data-ov="danger"> Danger zones</label><label class="sw"><input type="checkbox" data-ov="line"> Intended line</label><label class="sw"><input type="checkbox" data-ov="ruler"> Ruler</label></div>
    <div class="insp-row"><label for="inspFilter">Find</label><select id="inspFilter"></select><button class="ib icon" id="inspPrev" type="button" aria-label="Previous piece">◀</button><button class="ib icon" id="inspNext" type="button" aria-label="Next piece">▶</button></div>
    <div class="insp-found" id="inspFound" aria-live="polite"></div>
    <p class="insp-help">Drag, wheel or the arrow keys to move along (Shift: fast), Home: the start. Pinch, Ctrl+wheel or + and −: zoom.</p>
  </div>`;
  const on = (id, ev, f) => $(id).addEventListener(ev, f);
  on('inspClose', 'click', leaveInspect);
  on('inspFold', 'click', () => { INSP.collapsed = !INSP.collapsed; inspUi(true); });
  on('inspScene', 'change', (e) => { INSP.scene = e.target.value; INSP.x = 0; inspWorld(); });
  on('inspSeed', 'change', (e) => { const v = Math.round(Number(e.target.value)); if (v > 0) { INSP.seed = v; inspWorld(); } });
  on('inspNew', 'click', () => { INSP.seed = 1 + ((Math.random() * 1e9) | 0); inspWorld(); });
  const go = () => { const m = Number($('inspGo').value); if (Number.isFinite(m) && m >= 0) inspGoto(m * PX_PER_M - (Number(DBG.startDist) > 0 ? Number(DBG.startDist) * PX_PER_M : 0), true); };
  on('inspGoBtn', 'click', go); on('inspGo', 'keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
  on('inspAll', 'change', (e) => { INSP.all = e.target.checked; const x = INSP.x; inspWorld(); inspGoto(x, false); });
  on('inspPlay', 'click', () => { INSP.play = !INSP.play; inspUi(true); });
  on('inspStep', 'click', () => { INSP.play = false; INSP.t += 0.1; inspUi(true); });
  on('inspOut', 'click', () => inspZoom(1 / 1.25)); on('inspIn', 'click', () => inspZoom(1.25));
  on('inspFit', 'click', () => { INSP.sT = inspFit(); INSP.yOff = 0; }); on('inspPlaySize', 'click', () => { INSP.sT = baseScale(); INSP.yOff = 0; });
  on('inspRider', 'change', (e) => { INSP.rider = e.target.checked; });
  host.querySelectorAll('[data-ov]').forEach((c) => c.addEventListener('change', () => { INSP.ov[c.dataset.ov] = c.checked; }));
  on('inspFilter', 'change', (e) => { INSP.filter = e.target.value; INSP.found = ''; inspUi(true); });
  on('inspPrev', 'click', () => inspFind(-1)); on('inspNext', 'click', () => inspFind(1));
}
function inspGoto(x, smooth) { x = Math.max(0, x); if (x + W / INSP.s + 6500 > world.last().x) world.gen(x + W / INSP.s + 9000); INSP.yOff = 0; if (smooth && Math.abs(x - INSP.x) < 6000) INSP.xT = x; else { INSP.x = x; INSP.xT = null; } }
function inspZoom(f, ax) { // about a screen point (ax: CSS px across), the centre by default
  const s0 = INSP.sT != null ? INSP.sT : INSP.s; const s1 = clamp(s0 * f, 0.02, 4); const a = ax == null ? W / 2 : ax;
  if (ax != null) { const wx = INSP.x + (a - W / 2) / INSP.s; INSP.x = wx - (a - W / 2) / s1; } INSP.s = s1; INSP.sT = null; }
function inspFind(dir) {
  const L = inspPieces().filter(inspMatch); const here = INSP.xT != null ? INSP.xT : INSP.x;
  let p = null; if (dir > 0) p = L.find((q) => (q.x + q.x1) / 2 > here + 4); else for (let i = L.length - 1; i >= 0; i--) if ((L[i].x + L[i].x1) / 2 < here - 4) { p = L[i]; break; }
  if (!p && dir > 0 && dir < 9) { world.gen(world.last().x + 12000); return inspFind(dir + 1); } // none ahead yet: generate further (up to ~5 km more)
  if (!p) { INSP.found = dir < 0 ? 'Nothing before this point.' : 'Nothing found ahead.'; inspUi(true); return; }
  inspGoto((p.x + p.x1) / 2, true); const i = L.indexOf(p) + 1;
  INSP.found = `${i} of ${L.length} so far: ${inspName(p.kind)} (${p.fam}) at ${fmt(metresAt(p.x))} m`; inspUi(true);
}
function inspUi(force) {
  if (!INSP.el || !world) return; INSP.lastUi = performance.now();
  const pr = INSP.el.getBoundingClientRect(); INSP.vf = pr.width > innerWidth * 0.8 && pr.top > innerHeight * 0.3 ? pr.top / innerHeight : 1; // the share of the height above a bottom panel
  const set = (id, v) => { const e = $(id); if (e && e.textContent !== v) e.textContent = v; };
  const m = metresAt(Math.max(0, INSP.x)); const seg = world.segAt(Math.max(0, INSP.x)); const d = diffAt(Math.max(0, INSP.x));
  set('inspDist', fmt(m) + ' m'); set('inspWhere', BIOME[seg.id].name + ' · ' + fmt(m) + ' m');
  set('inspStage', Math.round(d * 100) + ' %' + (lateAt(INSP.x) > 0 ? ' + late' : '') + (overAt(INSP.x) > 0 ? ' + overdrive' : ''));
  set('inspT', INSP.t.toFixed(1) + ' s'); set('inspZ', (INSP.s / baseScale()).toFixed(2) + '×');
  set('inspFound', INSP.found);
  if (force || performance.now() - (INSP.selT || 0) > 1000) inspFilterOpts(); // the kinds met so far (the level grows as the view goes)
  if (!force) return;
  INSP.el.classList.toggle('collapsed', INSP.collapsed); const fb = $('inspFold'); fb.setAttribute('aria-expanded', String(!INSP.collapsed)); fb.textContent = INSP.collapsed ? '▴' : '▾'; fb.setAttribute('aria-label', INSP.collapsed ? 'Open the panel' : 'Collapse the panel');
  $('inspScene').value = INSP.scene; if (document.activeElement !== $('inspSeed')) $('inspSeed').value = String(INSP.seed); $('inspAll').checked = INSP.all; $('inspRider').checked = INSP.rider;
  set('inspPlay', INSP.play ? 'Pause' : 'Play');
  INSP.el.querySelectorAll('[data-ov]').forEach((c) => { c.checked = !!INSP.ov[c.dataset.ov]; });
}
function inspFilterOpts() {
  INSP.selT = performance.now(); const sel = $('inspFilter'); if (!sel) return; const kinds = [...new Set([...Object.keys(HZ2), ...inspPieces().filter((p) => p.fam !== 'decoration').map((p) => p.kind)])].sort(); // every hazard kind (it may lie further on) and every kind met so far
  const want = ['all', ...Object.keys(INSP_COL).map((f) => 'fam:' + f), ...kinds.map((k) => 'kind:' + k)];
  if (sel.dataset.sig !== want.join('|')) { sel.innerHTML = want.map((v) => `<option value="${v}">${v === 'all' ? 'Every piece' : v.startsWith('fam:') ? 'Family: ' + v.slice(4) : inspName(v.slice(5))}</option>`).join(''); sel.dataset.sig = want.join('|'); }
  sel.value = want.includes(INSP.filter) ? INSP.filter : 'all';
}

/* ---- input ---- */
window.addEventListener('keydown', (e) => {
  if (App.screen === 'title' && INSPECT_ON && e.shiftKey && (e.key === 'I' || e.key === 'i') && !(e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName))) { e.preventDefault(); enterInspect(); return; }
  if (App.screen !== 'inspect') return;
  if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.key !== 'Escape') return;
  const view = W / INSP.s; const k = e.key;
  if (k === 'ArrowRight' || k === 'ArrowLeft') { e.preventDefault(); const d = (k === 'ArrowRight' ? 1 : -1) * view * (e.shiftKey ? 3 : 0.25); inspGoto((INSP.xT != null ? INSP.xT : INSP.x) + d, !e.shiftKey); }
  else if (k === 'Home') { e.preventDefault(); inspGoto(0, false); }
  else if (k === '+' || k === '=') { e.preventDefault(); inspZoom(1.25); } else if (k === '-' || k === '_') { e.preventDefault(); inspZoom(1 / 1.25); }
  else if (k === 'Escape') { e.preventDefault(); leaveInspect(); }
});
canvas.addEventListener('wheel', (e) => {
  if (App.screen !== 'inspect') return; e.preventDefault();
  const u = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? H : 1; // lines / pages to pixels
  if (e.ctrlKey || e.metaKey) { inspZoom(Math.exp(-e.deltaY * u * 0.0025), e.offsetX); return; } // (a trackpad pinch arrives as Ctrl+wheel)
  const d = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * u; INSP.xT = null; INSP.x = Math.max(-1200, INSP.x + d / INSP.s * (e.shiftKey ? 4 : 1));
}, { passive: false });
canvas.addEventListener('pointerdown', (e) => {
  if (App.screen !== 'inspect') return; e.preventDefault(); try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
  INSP.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); INSP.xT = null; INSP.sT = null;
  if (INSP.ptr.size === 2) { const [a, b] = [...INSP.ptr.values()]; INSP.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: INSP.s, mx: (a.x + b.x) / 2 }; }
});
canvas.addEventListener('pointermove', (e) => {
  if (App.screen !== 'inspect' || !INSP.ptr.has(e.pointerId)) return; const p = INSP.ptr.get(e.pointerId); const dx = e.clientX - p.x; const dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (INSP.ptr.size >= 2 && INSP.pinch) { const [a, b] = [...INSP.ptr.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); const f = (INSP.pinch.s * d / Math.max(1, INSP.pinch.d)) / INSP.s; const r = canvas.getBoundingClientRect(); inspZoom(f, (a.x + b.x) / 2 - r.left); return; }
  INSP.x = Math.max(-1200, INSP.x - dx / INSP.s); INSP.yOff -= dy / INSP.s;
});
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(ev, (e) => { if (!INSP.ptr.delete(e.pointerId)) return; if (INSP.ptr.size < 2) INSP.pinch = null; });
canvas.addEventListener('dblclick', (e) => { if (App.screen === 'inspect') { e.preventDefault(); INSP.yOff = 0; } });
// the title's name held for 2 s (touch, or a mouse) opens the mode
{ const ttl = $('ttl'); let hold = 0; const cancel = () => { clearTimeout(hold); hold = 0; };
  if (ttl && INSPECT_ON) { ttl.addEventListener('pointerdown', () => { cancel(); hold = setTimeout(() => { hold = 0; if (App.screen === 'title') enterInspect(); }, 2000); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) ttl.addEventListener(ev, cancel); ttl.addEventListener('contextmenu', (e) => e.preventDefault()); } }
// the URL hash: #inspect opens it (also later, by editing the address)
const inspHash = () => { if (INSPECT_ON && location.hash === '#inspect' && App.screen !== 'inspect' && App.screen !== 'ride' && App.screen !== 'pause') enterInspect(); };
window.addEventListener('hashchange', inspHash); inspHash();
// tests: the mode's state (read-only)
function inspectState() { return INSP.on ? { on: true, x: Math.round(INSP.x), m: Math.round(metresAt(INSP.x)), s: +(INSP.s / baseScale()).toFixed(3), seed: INSP.seed, scene: INSP.scene, sceneHere: world.segAt(Math.max(0, INSP.x)).id, genTo: Math.round(world.last().x), t: +INSP.t.toFixed(2), play: INSP.play, all: INSP.all, rider: INSP.rider, ov: Object.assign({}, INSP.ov), found: INSP.found, pieces: inspPieces().length, inView: inspPieces().filter((q) => q.x1 > INSP.x - W / 2 / INSP.s && q.x < INSP.x + W / 2 / INSP.s).map((q) => [q.kind, q.fam, Math.round(q.x - INSP.x), Math.round(q.x1 - INSP.x)]), collapsed: INSP.collapsed, hz2All: !!DBG.hz2All, bdAbs: Backdrop.abs } : { on: false, hz2All: !!DBG.hz2All, allPat: !!DBG.allPat, bdAbs: Backdrop.abs }; }
