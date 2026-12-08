/* ======================================================================
 * Backdrop engine
 *  - every layer keeps its own scroll offset, accumulated from the camera's
 *    travel (a smoothed, never-decreasing rider x) x its depth; zoom never
 *    feeds into it. Offsets wrap at one shared period (BD_PERIOD layer units)
 *    and every layer's features repeat exactly at that period: no seams.
 *  - zoom scales each layer about the horizon (foreground: about the
 *    bottom edge) without any sideways shift.
 *  - near layers (depth >= BD_SLIDE) of the next biome roll in from the
 *    right at their own depth while the old ones run out; far layers swap
 *    under the fog bank; palette colours interpolate over the connector.
 *  - a layer is an image strip (config manifest) or a procedural painter.
 * ==================================================================== */
const BD_PERIOD = 65536; const BD_SLIDE = 0.12; const BD_BLEND = 1500;
const bdWrap = (v) => v - BD_PERIOD * Math.floor(v / BD_PERIOD); // [M3b]
const Backdrop = {
  artWaits: 0, standIns: 0, // [M3-E] layer draws that waited for their art (drew nothing) / drew a stand-in although the art was delivered
  rt: [], track: 0, k: 1, V: 720, hy: 0, anchor: 0, zr: 1, log: null, frame: 0, drawnImages: 0,
  init() {
    this.rt = [];
    BIOME_DEFS.forEach((b) => {
      b.layers.forEach((L, i) => this.rt.push({ b: b.id, L, fg: false, off: 0, i, key: b.id + ':' + i }));
      b.foreground.forEach((L, i) => this.rt.push({ b: b.id, L, fg: true, off: 0, i, key: b.id + ':fg' + i }));
    });
  },
  // a new world: nothing carries over. [M3b] Not the layers' scroll either: before, each layer kept the offset the menus' demo world had
  // scrolled it to, so a ride's backdrop (where a foreground tree or a hero building stands) depended on how long the menus showed
  // (gpuperf part 4 and audit.js's contrast rows moved with it). Now every layer starts as if the world had already scrolled s0 px,
  // s0 taken from the world's seed: the same seed gives the same backdrop, a new seed a different one
  s0: 0, abs: false,
  reset(trackX, seed) {
    this.track = trackX; this.s0 = seed == null ? 0 : ((seed >>> 0) % 16384) * 2.5;
    for (let i = 0; i < this.rt.length; i++) { const r = this.rt[i]; r.stabItems = null; r.onceXL = null; r.off = bdWrap((this.s0 + trackX) * r.L.depth); }
  },
  update(trackX) {
    let d = trackX - this.track; this.track = trackX;
    if (this.abs) { for (let i = 0; i < this.rt.length; i++) { const r = this.rt[i]; r.off = bdWrap((this.s0 + trackX) * r.L.depth); } this.frame++; return; } // [M3b-K] inspect mode scrolls both ways: the offsets follow the view's place
    if (!(d > 0)) d = 0;
    for (let i = 0; i < this.rt.length; i++) { const r = this.rt[i]; r.off += d * r.L.depth; if (r.off >= BD_PERIOD) r.off -= BD_PERIOD * Math.floor(r.off / BD_PERIOD); }
    if (this.log) { const o = {}; for (let i = 0; i < this.rt.length; i++) o[this.rt[i].key] = this.rt[i].off; this.log.push({ f: this.frame, track: trackX, zr: this.zr, off: o }); if (this.log.length > 40000) this.log.shift(); }
    this.frame++;
  },
  debug() { return { period: BD_PERIOD, track: this.track, layers: this.rt.map((r) => ({ key: r.key, depth: r.L.depth, off: r.off, src: r.L.src, painter: r.L.painter })) }; }
};
// stability counters (tests/stability.js; on with debug.stability): strips / objects that vanish while still in view,
// a quay wall that stops short of the view or the last whole strip, and lit-band renders per layer
const Stab = {
  on: !!DBG.stability, quayY: null, vanished: [], drawn: 0, quayChecks: 0, quayShort: [], renders: [],
  begin(r, c) { if (!this.on) return null; return { r, c, items: new Map() }; },
  add(p, id, x, w) { if (p) p.items.set(id, [x / p.c.k + p.c.off, w / p.c.k]); }, // layer units: scroll-invariant
  end(p, vlo, vhi) {
    if (!p) return; const r = p.r; const c = p.c; this.drawn += p.items.size;
    const prev = r.stabItems; const wrapped = r.stabOff != null && Math.abs(c.off - r.stabOff) > BD_PERIOD / 2; r.stabItems = p.items; r.stabOff = c.off; if (!prev || wrapped) return; // ids restart at a period wrap
    for (const [id, q] of prev) {
      if (p.items.has(id)) continue;
      const x = (q[0] - c.off) * c.k; const w = q[1] * c.k; // where it would be now
      const inView = x + w > vlo + 1 && x < vhi - 1; const crossesBoundary = x < c.rlo || x + w > c.rhi;
      if (inView && !crossesBoundary && this.vanished.length < 50) this.vanished.push({ layer: r.key, id, x: Math.round(x), w: Math.round(w), vlo: Math.round(vlo), vhi: Math.round(vhi), t: +c.t.toFixed(2), ids: [...p.items.keys()].slice(0, 12).join(',') });
    }
  }
};
const smooth01 = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
// palette and biome weights at the camera's travel position
function biomeBlend(trackX) {
  const w = world; const seg = w.segAt(trackX);
  let con = null; for (let i = 0; i < w.cons.length; i++) { const c = w.cons[i]; if (Math.abs(trackX - c.x) < BD_BLEND) { con = c; break; } }
  if (!con) return { A: seg.id, B: seg.id, f: 0, con: null, fog: 0 };
  const f = smooth01((trackX - (con.x - BD_BLEND)) / (2 * BD_BLEND));
  const bell = Math.max(0, 1 - Math.abs(trackX - con.x) / BD_BLEND);
  return { A: con.from, B: con.to, f, con, fog: bell * bell * (3 - 2 * bell) };
}
function horizonY() { return H > W ? H * 0.5 : H * 0.6; }

/* ---------------- frame ---------------- */
function drawBackdrop(t, dt) {
  const B = Backdrop; const hy = horizonY(); B.hy = hy; B.frameN = (B.frameN || 0) + 1;
  B.V = Math.min(H, W * 1.4); B.k = B.V / 720 * 1.05; B.anchor = W * 0.32;
  B.zr = clamp(cam.s / baseScale(), 0.3, 1.4);
  B.update(cam.trackX);
  const bl = biomeBlend(cam.trackX); B.blend = bl;
  const PA = BIOME[bl.A].P; const PB = BIOME[bl.B].P; const P = mixPalette(PA, PB, bl.f); B.P = P;
  if (SKIP.has('bdraw')) { ctx.fillStyle = '#889'; ctx.fillRect(0, 0, W, H); return; }
  if (!SKIP.has('sky')) drawSky(P, PA, PB, bl.f, t);
  // background layers, back to front, both biomes interleaved by depth
  const list = []; B.drawnImages = 0;
  for (let i = 0; i < B.rt.length; i++) {
    const r = B.rt[i]; if (r.fg) continue;
    if (r.b !== bl.A && r.b !== bl.B && !(r.L.depth >= BD_SLIDE && nearSeg(r.b))) continue;
    list.push(r);
  }
  list.sort((a, b) => a.L.depth - b.L.depth);
  for (let i = 0; i < list.length; i++) if (!SKIP.has('L' + i)) drawLayerRT(list[i], bl, P, t); // depth haze: see hazedPalette
  if (bl.fog > 0.01 && !SKIP.has('fog')) fogBank(P, bl, hy, B.V);
  if (B.frameN % 20 === 0) prewarmLayers();
}
// (round 26) the strips and foreground pieces of the current and the next scene are scaled as soon as their files are in,
// at the sizes this view draws them (Art.get: decoded and scaled off the main thread): nothing of the next scene is first
// decoded when its boundary comes into view. A foreground piece is only asked for once here (its size follows the zoom)
function prewarmLayers() {
  const B = Backdrop;
  for (const id of Art.recent) for (const r of B.rt) {
    if (r.b !== id || !r.L.src) continue; const L = r.L;
    if (r.fg && L.srcs.every((q) => { const rc = Art.imgs.get(q); return !rc || rc.scaled.size || rc.pending.size; })) continue;
    layerImgs(L, { h: L.height * (L.screenHeight ? H : B.V), rs: r.fg ? Math.ceil(Math.pow(B.zr, 0.75) * 4) / 4 : 1 }, id);
  }
}
function nearSeg(id) { const S = world.segs; for (let i = 0; i < S.length; i++) if (S[i].id === id && S[i].x1 > cam.trackX - 20000 && S[i].x0 < cam.trackX + 20000) return true; return false; }
function drawForeground(t) {
  const B = Backdrop; const bl = B.blend; if (!bl) return;
  for (let i = 0; i < B.rt.length; i++) { const r = B.rt[i]; if (!r.fg) continue; if (r.b !== bl.A && r.b !== bl.B && !nearSeg(r.b)) continue; drawLayerRT(r, bl, B.P, t); }
}
// a top-hung roof (the caverns' ceiling) is tied to the cave itself, not to the far layers' cross-fade: it shows exactly
// over the cave's stretch of slope, from the cave mouth in to the cave mouth out (world x -> layer x under its zoom)
function hangRanges(r, sc) {
  const out = []; const S = world.segs; const px = W / 2;
  const toL = (wx) => px + (W / 2 + (wx - cam.x) * cam.s - px) / sc;
  for (let i = 0; i < S.length; i++) {
    const s = S[i]; if (s.id !== r.b) continue;
    const lo = s.x0 < -1000 ? -1e6 : toL(s.x0); const hi = s.x1 === Infinity ? 1e6 : toL(s.x1);
    if (hi < -W || lo > 2 * W) continue; out.push({ lo, hi, a: 1, seg: s });
  }
  return out;
}
// screen ranges where a layer of biome `id` is visible: [{lo, hi, a}]
function layerRanges(r, bl) {
  const B = Backdrop; const d = r.L.depth;
  // edge-to-edge strips have no silhouette of their own to end on, so they cross-fade like the far layers instead of
  // stopping at the biome boundary (a cut strip showed a vertical edge and uncovered the seams of the layers behind)
  const edgeToEdge = !r.fg && r.L.src && r.L.mode !== 'once' && r.L.gap && r.L.gap[0] === 0 && r.L.gap[1] === 0 && !r.L.pair && (!r.L.mirror || r.L.seamless); // [M2-H] seamless: a mirrored strip that still fills its slot edge to edge
  if (d < BD_SLIDE || edgeToEdge) {
    const a = r.b === bl.A ? (bl.A === bl.B ? 1 : 1 - bl.f) : r.b === bl.B ? bl.f : 0;
    return a > 0.01 ? [{ lo: -1e6, hi: 1e6, a }] : [];
  }
  const out = []; const S = world.segs; const kd = d * B.k;
  for (let i = 0; i < S.length; i++) {
    const s = S[i]; if (s.id !== r.b) continue;
    const lo = B.anchor + kd * (s.x0 - cam.trackX); const hi = s.x1 === Infinity ? 1e6 : B.anchor + kd * (s.x1 - cam.trackX);
    if (hi < -W || lo > 2 * W) continue;
    out.push({ lo: s.x0 < -1000 ? -1e6 : lo, hi, a: 1, seg: s });
  }
  return out;
}
let sunGlowSpr = null; let sunGlowKey = '';
function sunGlowSprite(P) { // the sun's glow as a small sprite (drawn scaled up): a gradient fill per frame is far dearer
  const key = P.glow.map((v) => v >> 2).join(','); if (sunGlowSpr && sunGlowKey === key) return sunGlowSpr;
  const cv = sunGlowSpr || document.createElement('canvas'); cv.width = cv.height = 96; const g = cv.getContext('2d'); g.clearRect(0, 0, 96, 96);
  const gr = g.createRadialGradient(48, 48, 0, 48, 48, 48); gr.addColorStop(0, rgbStr(P.glow, 1)); gr.addColorStop(0.35, rgbStr(P.glow, 0.5)); gr.addColorStop(1, rgbStr(P.glow, 0));
  g.fillStyle = gr; g.fillRect(0, 0, 96, 96); sunGlowSpr = cv; sunGlowKey = key; return cv;
}
let softCv = null;
function softCtx() { // one spare canvas, the size of the screen, for the layers that fade at a biome boundary
  if (!softCv) softCv = document.createElement('canvas');
  if (softCv.width !== canvas.width || softCv.height !== canvas.height) { softCv.width = canvas.width; softCv.height = canvas.height; }
  const og = softCv.getContext('2d'); og.setTransform(1, 0, 0, 1, 0, 0); og.globalCompositeOperation = 'source-over'; og.globalAlpha = 1; og.imageSmoothingEnabled = true; og.clearRect(0, 0, softCv.width, softCv.height); return og;
}
const ART_FADE_MS = 400; // [M3-E]
function drawLayerRT(r, bl, P, t) {
  const B = Backdrop; const L = r.L; const g = ctx;
  const fg = r.fg;
  let sc = fg ? Math.pow(B.zr, 0.75) : 1 + (B.zr - 1) * clamp(L.depth * 1.6, 0, 1) * 0.7;
  const ranges = L.hang ? hangRanges(r, sc) : layerRanges(r, bl); if (!ranges.length) return;
  const rs = fg ? Math.ceil(sc * 4) / 4 : 1; // foreground SVGs are rasterised at (or just above) the drawn size: quarter steps, drawn scaled down
  // top-hung layers (foreground icicles, the cave roof) scale about the top edge; a hung background strip hangs from
  // the top of the view (`top`: offset as a fraction of the reference frame), so zooming never opens a gap above it
  const px = W / 2; const py = fg ? (L.bottom <= 0.5 ? 0 : H) : L.hang ? 0 : B.hy;
  const h = L.height * (L.screenHeight ? H : B.V); const base = fg ? H * L.bottom : L.hang ? L.top * B.V + h : B.hy + (L.bottom - 0.6) * B.V;
  const vlo = px + (0 - px) / sc - 40; const vhi = px + (W - px) / sc + 40; const v0 = vlo + 40; const v1 = vhi - 40; // v0..v1: the view itself
  g.save(); g.translate(px, py); g.scale(sc, sc); g.translate(-px, -py);
  if (Stab.on && L.quay && L.mode !== 'once') Stab.quayY = py + (base - L.quay * B.V - py) * sc; // screen y of the wall's snow line
  for (const rg of ranges) {
    const c = { v0, v1, rs, fgIndex: r.fg ? r.i : -1, g, base, h, k: B.k, off: r.off, lo: Math.max(vlo, rg.lo), hi: Math.min(vhi, rg.hi), rlo: rg.lo, rhi: rg.hi, cut: rg.lo > -1e5 || rg.hi < 1e5, P, t, L, b: r.b, seg: rg.seg, fg, V: B.V, hy: B.hy };
    if (c.hi <= c.lo) continue;
    g.globalAlpha = rg.a; c.alpha = rg.a;
    if (L.mode === 'once') { const x = onceX(r, rg); if (x == null) continue; c.x = x; }
    const clipIt = (L.mode === 'once' || L.hang) && c.cut; // a landmark never spills over its biome's boundary
    if (clipIt && L.hang) { // the cave roof starts and ends at the cave mouths: a slanted edge, as if the roof rises out of view
      const sl = c.h * 0.9; g.save(); g.beginPath(); g.moveTo(rg.lo > -1e5 ? c.lo + sl : c.lo, c.base + 4); g.lineTo(c.lo, -1e4); g.lineTo(c.hi, -1e4); g.lineTo(rg.hi < 1e5 ? c.hi - sl : c.hi, c.base + 4); g.closePath(); g.clip(); c.cut = false;
    } else if (clipIt) { g.save(); g.beginPath(); g.rect(c.lo, -1e5, c.hi - c.lo, 2e5); g.clip(); }
    // soft biome boundaries: a sliding layer that starts or ends at a biome boundary near the view is drawn into its own
    // canvas and faded in / out over SOFT_F next to the boundary, so a strip or cliff never starts with a hard vertical
    // edge. Strips may then cross the boundary (the fade cuts them), so nothing waits for a whole strip to fit
    let soft = null;
    if (!fg && c.cut && !clipIt) {
      const F = Math.min(W * 0.36, (rg.hi - rg.lo) * 0.3); const R = h * 7 * (L.pair ? 2 : 1) + F;
      const nl = rg.lo > -1e5 && rg.lo > vlo - R && rg.lo < vhi + R; const nh = rg.hi < 1e5 && rg.hi > vlo - R && rg.hi < vhi + R;
      if (nl || nh) { soft = { F, nl, nh }; const og = softCtx(); og.setTransform(g.getTransform()); c.g = og; c.soft = true; c.alpha = 1; }
    }
    // [M3-E] a layer with delivered art never shows its stand-in (the procedural painter) while the art is on its way: nothing
    // is drawn there (the sky and the snow are), and the art fades in over ART_FADE_MS once it is in. The painter is drawn
    // only for a layer without art or whose every file failed (tests/backdrop.js: blocked art)
    const waits = L.src && L.srcs.some((x) => !Art.failed(x)); let fadeA = 1;
    if (waits) {
      fadeA = r.artT0 == null ? 1 : r.artT0 < 0 ? 0 : clamp((performance.now() - r.artT0) / ART_FADE_MS, 0, 1); if (fadeA < 1 && !soft) { g.globalAlpha = rg.a * fadeA; c.alpha = rg.a * fadeA; } // (a soft-edged layer takes it when it is put down below)
      if (!drawImageLayer(c, L, r)) { r.artT0 = -1; Backdrop.artWaits++; } else if (r.artT0 === -1) r.artT0 = performance.now();
    }
    if (!waits && !(L.src && drawImageLayer(c, L, r))) {
      if (L.src && !L.srcs.every((x) => Art.failed(x))) Backdrop.standIns++; // (never: counted for tests/backdrop.js)
      const pf = PAINTERS[L.painter] || PAINTERS['generic.range']; if (!fg) c.P = hazedPalette(P, L.depth);
      // painters pick their features between c.lo and c.hi: widen that band well past the view (canvas clips the rest),
      // so a feature whose anchor is just off screen but whose shape reaches into it never pops in or out at the edge
      const lo0 = c.lo; const hi0 = c.hi; c.lo = Math.max(rg.lo, c.lo - W * 0.6); c.hi = Math.min(rg.hi, c.hi + W * 0.6);
      const qh = L.quay * c.V; if (qh) { c.base -= qh; pf(c); c.base += qh; if (L.mode !== 'once') drawQuay(c.g, c, c.lo, c.hi, qh, null); } else pf(c);
      c.lo = lo0; c.hi = hi0;
    }
    // aerial perspective: the mist at each plane's foot is baked into its strips (config `fog`, see Art.get). Per frame
    // only: the floor of mist under the nearest fogged plane (`fogFloor`, one opaque fill) and the sun's warm glow over
    // the far planes (`sunGlow`, one sprite), both behind the nearer planes
    if (!fg && (L.fogFloor || L.sunGlow) && r.b && BIOME[r.b]) {
      const q = c.g; const a0 = soft ? 1 : rg.a; q.globalAlpha = a0;
      if (L.fogFloor && L.fog && L.mode !== 'once') { q.fillStyle = rgbStr(fogColOf(r.b)); q.fillRect(c.lo - 60, base - 1, c.hi - c.lo + 120, L.fogFloorH ? h * L.fogFloorH : B.V * 1.2); } // fogFloorH: only this many plane heights deep (a nearer plane covers the rest)
      if (L.sunGlow) { const sx = P.sunX * W; const sy = B.hy + (P.sunY - 0.6) * B.V; const rr = B.V * 0.62; q.globalAlpha = a0 * L.sunGlow; q.drawImage(sunGlowSprite(P), sx - rr, sy - rr, rr * 2, rr * 2); }
      q.globalAlpha = a0;
    }
    if (soft) {
      const og = c.g; og.globalAlpha = 1; og.globalCompositeOperation = 'destination-in';
      const ramp = (x0, x1) => { const gr = og.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.3, 'rgba(0,0,0,0.2)'); gr.addColorStop(0.7, 'rgba(0,0,0,0.8)'); gr.addColorStop(1, 'rgba(0,0,0,1)'); og.fillStyle = gr; og.fillRect(vlo - 6000, -30000, vhi - vlo + 12000, 60000); };
      if (soft.nl) ramp(rg.lo, rg.lo + soft.F); if (soft.nh) ramp(rg.hi, rg.hi - soft.F);
      og.globalCompositeOperation = 'source-over';
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = rg.a * fadeA; g.drawImage(og.canvas, 0, 0); g.restore(); g.globalAlpha = rg.a;
    }
    if (clipIt) g.restore();
  }
  g.restore(); g.globalAlpha = 1;
}
// aerial perspective for the procedural layers: their palette is pulled towards the haze colour by depth (instead of
// the wide haze-band fills drawn between layers before round 7, the costliest fills of a phone frame)
const hazeCache = { P: null, m: new Map() };
function hazedPalette(P, depth) {
  const a = depth < 0.035 ? 0.42 : depth < 0.1 ? 0.3 : depth < 0.3 ? 0.1 : 0; if (a <= 0) return P;
  if (hazeCache.P !== P) { hazeCache.P = P; hazeCache.m.clear(); }
  let Q = hazeCache.m.get(a); if (Q) return Q;
  Q = Object.assign({}, P); PAL_KEYS.forEach((k) => { if (k !== 'haze' && k !== 'skyTop' && k !== 'skyMid' && k !== 'skyBot' && k !== 'sun' && k !== 'glow') Q[k] = mixRgb(P[k], P.haze, a); });
  hazeCache.m.set(a, Q); return Q;
}
// a hero landmark sits once per biome visit, `at` of the way into the segment
// screen x of a 'once' landmark when the camera's travel position is T (for the overlap check in the visual test)
function onceXAt(r, seg, T) { const B = Backdrop; const end = seg.xGenEnd != null && Number.isFinite(seg.xGenEnd) ? seg.xGenEnd : seg.x1; const xL = lerp(Math.max(seg.x0, 0), end, r.L.at); return (r.L.depth < BD_SLIDE ? W * 0.55 : B.anchor + W * 0.3) + r.L.depth * B.k * (xL - T); }
function onceX(r, rg) {
  const B = Backdrop; const seg = rg && rg.seg && rg.seg.id === r.b ? rg.seg : world.segs.find((q) => q.id === r.b && q.x1 > cam.trackX - 30000);
  if (!seg) return null;
  // from the planned end (xGenEnd), never from x1: x1 is only known once the generator reaches the biome's end, and
  // switching to it moved the landmark (and the strips butted against it) mid-view (round 10)
  const end = seg.xGenEnd != null && Number.isFinite(seg.xGenEnd) ? seg.xGenEnd : seg.x1; const sk = seg.id + ':' + Math.round(seg.x0); const mm = r.onceXL || (r.onceXL = new Map()); let xL = mm.get(sk); if (xL == null) { xL = lerp(Math.max(seg.x0, 0), end, r.L.at); if (mm.size > 30) mm.clear(); mm.set(sk, xL); } // fixed once per visit
  return (r.L.depth < BD_SLIDE ? W * 0.55 : B.anchor + W * 0.3) + r.L.depth * B.k * (xL - cam.trackX);
}
const fogColOf = (b) => mixRgb(BIOME[b].P.haze, [255, 255, 255], 0.35);
function layerImg(L, c, b) { return Art.get(L.src, c.h * DPR, BIOME[b].P.haze, L.haze, false, 0, L.fog ? fogColOf(b) : null, L.fog, L.fogFloor); }
// all sources of a layer, scaled to one pixel density (so a shorter strip stays shorter); null until all are ready
// [M3-E] a strip whose new size is still being made is drawn from its last size meanwhile (stand: true for every layer, it was
// the foreground only): a resize or a resolution step never blanks a layer
function layerImgs(L, c, b) {
  const recs = []; let maxH = 0;
  for (const src of L.srcs) { const rec = Art.rec(src); if (!rec) { if (Art.failed(src)) continue; return null; } recs.push([src, rec]); maxH = Math.max(maxH, rec.img.naturalHeight); }
  if (!recs.length) return null;
  const out = [];
  // c.rs: extra raster scale (foreground pieces are drawn under a zoom transform; rasterise at that size so they stay crisp)
  const rs = c.rs || 1;
  for (const [src, rec] of recs) {
    const ih = c.h * rec.img.naturalHeight / maxH; const img = (L.shade ? Art.get(src, ih * DPR * rs, BIOME[b].P.dark, L.shade, true, L.fadeBase, L.fog ? fogColOf(b) : null, L.fog, L.fogFloor) : Art.get(src, ih * DPR * rs, BIOME[b].P.haze, L.haze, true, L.fadeBase, L.fog ? fogColOf(b) : null, L.fog, L.fogFloor)); if (!img) return null;
    out.push({ src, img, iw: ih * img.width / img.height, ih, fade: L.fadeBase || 0 });
  }
  return out;
}
let reflSprite = null; let glowSpr = null;
function reflectionSprite() {
  if (reflSprite) return reflSprite;
  const cv = document.createElement('canvas'); cv.width = 8; cv.height = 64; const g = cv.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, 'rgba(255,200,120,0.9)'); gr.addColorStop(0.35, 'rgba(255,190,110,0.45)'); gr.addColorStop(1, 'rgba(255,180,110,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 8, 64); reflSprite = cv; return cv;
}
function bloomSprite() {
  if (glowSpr) return glowSpr;
  const cv = document.createElement('canvas'); cv.width = cv.height = 48; const g = cv.getContext('2d');
  const gr = g.createRadialGradient(24, 24, 1, 24, 24, 24); gr.addColorStop(0, 'rgba(255,214,140,0.85)'); gr.addColorStop(0.3, 'rgba(255,190,110,0.35)'); gr.addColorStop(1, 'rgba(255,170,100,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 48, 48); glowSpr = cv; return cv;
}
// windows that glow: the strip, its bloom (warm-yellow pixels found at load, added once) and its lake
// reflections are baked together once per size, so a lit strip costs a single drawImage per frame
const overlayCache = new Map();
function litStrip(im, L, c) {
  const qh = L.quay * c.V; // reflections start below the quay wall
  const key = im.src + '|' + im.img.width + 'x' + im.img.height + '|' + (L.reflect ? 1 : 0) + (L.glow ? 1 : 0) + '|' + Math.round(c.V);
  let o = overlayCache.get(key); if (o) return o;
  if (!Art.warm(im.src)) return null;
  const d = DPR; const iw = im.iw; const ih = im.ih; const pad = 12 * c.k; const reflH = L.reflect ? c.V * 0.075 * 1.25 + qh : 0;
  const cv = document.createElement('canvas'); cv.width = Math.ceil((iw + pad * 2) * d); cv.height = Math.ceil((ih + pad + Math.max(pad, reflH + 2)) * d);
  const g = cv.getContext('2d'); g.scale(d, d);
  if (L.reflect) { const sp = reflectionSprite(); const len = c.V * 0.075; for (const wc of Art.warm(im.src)) { g.globalAlpha = 0.35 + 0.5 * wc.s; g.drawImage(sp, pad + wc.f * iw - 1.6 * c.k, pad + ih + 1 + qh, 3.2 * c.k, len * (0.6 + 0.6 * wc.s)); } g.globalAlpha = 1; }
  g.drawImage(im.img, pad, pad, iw, ih);
  if (L.glow) { g.globalCompositeOperation = 'lighter'; const sp = bloomSprite(); const r = 7 * c.k; for (const q of Art.glowPts(im.src)) { const rr = r * (0.7 + 0.8 * q.s); g.globalAlpha = 0.45 + 0.3 * q.s; g.drawImage(sp, pad + q.fx * iw - rr, pad + q.fy * ih - rr, rr * 2, rr * 2); } }
  o = { cv, pad, w: iw + pad * 2, h: cv.height / d };
  if (overlayCache.size > 24) overlayCache.delete(overlayCache.keys().next().value);
  overlayCache.set(key, o); return o;
}
function drawStrip(c, L, im, x, y, mirror, g, wFit) {
  g = g || c.g; const iw = wFit || im.iw; const ih = im.ih;
  const o = (L.reflect || L.glow) ? litStrip(im, L, c) : null;
  let cv = im.img; let dx = x; let dy = y; let w = iw; let h = ih;
  if (o) { const sx = iw / im.iw; cv = o.cv; dx = x - o.pad * sx; dy = y - o.pad; w = o.w * sx; h = o.h; }
  if (mirror) { g.save(); g.translate(dx + w, dy); g.scale(-1, 1); g.drawImage(cv, 0, 0, w, h); g.restore(); } else g.drawImage(cv, dx, dy, w, h);
  Backdrop.drawnImages++; Art.stats.drawn++;
}
// flat (vector) layers are lit in code: the strips are drawn into a buffer, then a haze fade towards the base
// and a directional sun tint (warm towards the sun, cooler away) are composited onto the layer's own pixels
// from the current, possibly blended, palette. The lit band is re-rendered when the palette, zoom or size
// changes or after it has scrolled a little; in between it is blitted shifted by the scroll (one drawImage).
const LIT_PAD = 220;
// faster (nearer) lit layers get a wider band, so scrolling re-renders it at most ~1-2 times a second
const litPad = (L) => Math.round(LIT_PAD + 3200 * Math.max(0, L.depth - 0.09));
function litPaletteKey(P) { const q = (c) => ((c[0] >> 3) << 10) | ((c[1] >> 3) << 5) | (c[2] >> 3); return q(P.haze) + ',' + q(P.glow) + ',' + q(P.dark) + ',' + Math.round(P.sunX * 50); }
function litDraw(c, L, r, yTop, drawTiles) {
  const PAD = litPad(L);
  const m = c.g.getTransform();
  // the band is reused while zoom and scroll stay close: it is blitted scaled and shifted (re-rendered only when the
  // scale drifts > 8 %, it no longer covers the screen, the palette or size changes, or a range edge cuts the layer)
  const key = litPaletteKey(c.P) + '|' + canvas.width + 'x' + canvas.height + '|' + (c.cut ? (c.rlo > -1e5 ? Math.round((c.rlo / c.k + c.off) / 4) : 'x') + ':' + (c.rhi < 1e5 ? Math.round((c.rhi / c.k + c.off) / 4) : 'x') : 'full');
  let L2 = r.lit;
  let dx = 0; let dw = 0; let ratio = 1; let ratioY = 1;
  if (L2 && L2.key === key) {
    ratio = m.a / L2.a; ratioY = m.d / L2.d; const shift = (r.off - L2.off) * c.k; // layer units scrolled since the render
    dx = m.a * ((0 - L2.e - PAD * DPR) / L2.a - shift) + m.e; dw = L2.cv.width * ratio;
  }
  const stale = !L2 || L2.key !== key || Math.abs(ratio - 1) > 0.08 || Math.abs(ratioY - 1) > 0.08 || dx > -2 || dx + dw < canvas.width + 2 || c.t - L2.t > 6;
  if (stale) {
    if (!L2) L2 = r.lit = { cv: document.createElement('canvas') };
    Backdrop.litRenders = (Backdrop.litRenders || 0) + 1; if (Stab.on && Stab.renders.length < 20000) Stab.renders.push([r.key, +c.t.toFixed(3), !!(Backdrop.blend && Backdrop.blend.con)]);
    const cv = L2.cv; const pw = canvas.width + Math.ceil(PAD * 2 * DPR);
    if (cv.width !== pw || cv.height !== canvas.height) { cv.width = pw; cv.height = canvas.height; }
    const g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0);
    const by0 = Math.max(0, Math.floor(m.d * (yTop - 8) + m.f)); const by1 = Math.min(cv.height, Math.ceil(m.d * (c.base + (L.reflect ? c.V * 0.1 : 6) + 4) + m.f));
    if (L2.cy0 != null) g.clearRect(0, L2.cy0, cv.width, L2.cy1 - L2.cy0); // clear only the rows used last time
    g.clearRect(0, by0, cv.width, by1 - by0); L2.cy0 = by0; L2.cy1 = by1;
    g.setTransform(m.a, m.b, m.c, m.d, m.e + PAD * DPR, m.f);
    const lo = c.lo; const hi = c.hi; const a0 = c.alpha; c.lo = lo - PAD; c.hi = hi + PAD; c.alpha = 1; g.globalAlpha = 1;
    drawTiles(g); c.alpha = a0; c.lo = lo; c.hi = hi;
    const P = c.P; const y1 = c.base + 6; const yR = c.base + (L.reflect ? c.V * 0.1 : 6); const x0 = lo - PAD - 4; const wd = hi - lo + PAD * 2 + 8;
    g.globalCompositeOperation = 'source-atop';
    if (L.depth >= 0.1) { g.fillStyle = rgbStr(P.dark, 0.3); g.fillRect(x0, yTop - 4, wd, y1 - yTop + 4); } // nearer flat layers sit darker against the haze
    const hz = g.createLinearGradient(0, yTop, 0, c.base); const ha = L.depth < 0.1 ? 0.4 : 0.14; hz.addColorStop(0, rgbStr(P.haze, 0)); hz.addColorStop(0.5, rgbStr(P.haze, ha * 0.2)); hz.addColorStop(1, rgbStr(P.haze, ha));
    g.fillStyle = hz; g.fillRect(x0, yTop - 4, wd, y1 - yTop + 4);
    const sx = P.sunX * W; const sun = g.createLinearGradient(sx - W * 0.9, 0, sx + W * 0.9, 0);
    sun.addColorStop(0, rgbStr(P.dark, 0.16)); sun.addColorStop(0.5, rgbStr(P.glow, 0.24)); sun.addColorStop(1, rgbStr(P.dark, 0.16));
    g.fillStyle = sun; g.fillRect(x0, yTop - 4, wd, y1 - yTop + 4);
    g.globalCompositeOperation = 'source-over';
    Object.assign(L2, { off: r.off, key, t: c.t, a: m.a, d: m.d, e: m.e, f: m.f, dy0: Math.max(0, Math.floor(m.d * (yTop - 4) + m.f)), dy1: Math.min(canvas.height, Math.ceil(m.d * yR + m.f)) });
    ratio = 1; ratioY = 1; dx = -PAD * DPR; dw = cv.width;
  }
  if (L2.dy1 <= L2.dy0) return;
  const h = L2.dy1 - L2.dy0; const dy = m.d * ((L2.dy0 - L2.f) / L2.d) + m.f;
  c.g.save(); c.g.setTransform(1, 0, 0, 1, 0, 0); c.g.globalAlpha = c.alpha == null ? 1 : c.alpha;
  if (Math.abs(ratio - 1) > 0.002) c.g.imageSmoothingEnabled = false; // a slightly scaled band: nearest sampling is much cheaper
  c.g.drawImage(L2.cv, 0, L2.dy0, L2.cv.width, h, dx, dy, dw, h * ratioY); c.g.restore();
}
// (round 17) a foreground silhouette never covers the action: over the rider or the next hazard / hole (Backdrop.action,
// screen boxes set by drawWorld) it fades to FG_FADE within ~0.15 s, and back when clear. The piece's own opaque columns
// count, not its bounding box (a tree's trunk passes the rider, its crown does not). fgCover counts the frames where a
// piece is drawn above half opacity over the action (tests/audit.js)
const FG_FADE = 0.2; const fgA = new Map(); const FGC = { cover: 0, faded: 0 };
function fgFade(c, key, x, y, w, h, im) {
  FGC.calls = (FGC.calls || 0) + 1;
  const m = c.g.getTransform(); const d = DPR || 1; const X0 = (m.a * x + m.e) / d; const X1 = (m.a * (x + w) + m.e) / d; const Y0 = (m.d * y + m.f) / d; const Y1 = (m.d * (y + h) + m.f) / d;
  let hit = false; let near = false; const M = 160; // pieces start fading 160 px before they reach the action
  for (const q of Backdrop.action || []) { if (X1 < q[0] - M || X0 > q[2] + M || Y1 < q[1] || Y0 > q[3]) continue; if (fgSolid(im, (q[0] - M - X0) / (X1 - X0), (q[2] + M - X0) / (X1 - X0), (q[1] - Y0) / (Y1 - Y0), (q[3] - Y0) / (Y1 - Y0))) near = true; if (X1 < q[0] || X0 > q[2] || !q[4]) continue; if (fgSolid(im, (q[0] - X0) / (X1 - X0), (q[2] - X0) / (X1 - X0), (q[1] - Y0) / (Y1 - Y0), (q[3] - Y0) / (Y1 - Y0))) { hit = true; break; } }
  let a = fgA.get(key); if (a == null) a = near ? FG_FADE : 1; a += ((near ? FG_FADE : 1) - a) * 0.4; if (hit && a > 0.45) a = 0.45; // reached the action unfaded (it came into view on it): drop below half at once if (fgA.size > 200) fgA.clear(); fgA.set(key, a);
  if (hit) { if (a > 0.5) FGC.cover++; else FGC.faded++; }
  return a;
}
// is any of the piece's pixels opaque inside the box (fractions of its width / height)? (a coarse alpha grid made once per drawing)
// (round 26) the grid comes from the picture itself, made at load off the frame (Art.grid; the fade at its foot is applied
// here). Before, it was read from the scaled GPU canvas on the frame that first drew the piece: that read waited for the
// card to raster everything queued (the 0.5 s stall at the first tree of a scene). The old way remains for debug.artBitmap false
const fgGrid = new WeakMap();
function fgSolid(im, u0, u1, v0, v1) {
  if (Art.bmp) {
    const A = Art.grid(im.src); if (!A) return true; /* being made (a frame or two): counts as solid */
    if (A.a) {
      const n = A.n; const m = A.m; const fd = im.fade || 0;
      const i0 = Math.max(0, Math.floor(clamp(u0, 0, 1) * n)); const i1 = Math.min(n - 1, Math.floor(clamp(u1, 0, 1) * n)); const j0 = Math.max(0, Math.floor(clamp(v0, 0, 1) * m)); const j1 = Math.min(m - 1, Math.floor(clamp(v1, 0, 1) * m));
      for (let j = j0; j <= j1; j++) { const v = (j + 0.5) / m; const f = fd > 0 && v > 1 - fd ? 1 - (v - (1 - fd)) / fd : 1; for (let i = i0; i <= i1; i++) if (A.a[j * n + i] * f > 90) return true; }
      return false;
    }
  }
  let G = fgGrid.get(im.img);
  if (!G) { G = { n: 24, m: 24, a: null }; try { const cv = document.createElement('canvas'); cv.width = G.n; cv.height = G.m; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(im.img, 0, 0, G.n, G.m); const d = g.getImageData(0, 0, G.n, G.m).data; G.a = new Uint8Array(G.n * G.m); for (let i = 0; i < G.n * G.m; i++) G.a[i] = d[i * 4 + 3] > 90 ? 1 : 0; } catch (e) { G.a = null; } fgGrid.set(im.img, G); }
  if (!G.a) return true;
  const i0 = Math.max(0, Math.floor(clamp(u0, 0, 1) * G.n)); const i1 = Math.min(G.n - 1, Math.floor(clamp(u1, 0, 1) * G.n)); const j0 = Math.max(0, Math.floor(clamp(v0, 0, 1) * G.m)); const j1 = Math.min(G.m - 1, Math.floor(clamp(v1, 0, 1) * G.m));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (G.a[j * G.n + i]) return true;
  return false;
}
function drawImageLayer(c, L, r) {
  const set = layerImgs(L, c, r.b); if (!set) return false;
  const maxIh = Math.max(...set.map((q) => q.ih)); const avgW = set.reduce((a, q) => a + q.iw, 0) / set.length;
  const s = maxIh / Art.rec(set.find((q) => q.ih === maxIh).src).img.naturalHeight; // screen px per source px
  const qh = L.quay * c.V; const yTop = c.base - maxIh - qh;
  if (c.fg) { // centred in this layer's own foreground slots
    const sp0 = Stab.begin(r, c);
    fgSlots(c, (x, j, sp) => { const im = set[j % set.length]; const iw = im.iw * (L.pair ? 2 : 1); const xx = x + (sp - iw) / 2; if (xx + iw < c.lo || xx > c.hi) return; Stab.add(sp0, 's' + Math.round(x / c.k + c.off), xx, iw);
      if (/tree/.test(im.src)) { Backdrop.treeX = xx + iw / 2; Backdrop.treeN = Backdrop.frameN; } // for screenshots
      const a = fgFade(c, r.key + ':' + j, xx, c.base - im.ih, iw, im.ih, im); const a0 = c.g.globalAlpha; if (a < 1) c.g.globalAlpha = a0 * a;
      if (L.pair) { drawStrip(c, L, im, xx, c.base - im.ih, true); drawStrip(c, L, im, xx + im.iw - 4, c.base - im.ih, false); } else drawStrip(c, L, im, xx, c.base - im.ih, false); c.g.globalAlpha = a0; });
    Stab.end(sp0, c.v0, c.v1);
    return true;
  }
  if (L.mode === 'once') {
    const im = set[0]; const x = c.x - im.iw / 2; if (x + im.iw < c.lo - litPad(L) || x > c.hi + litPad(L)) return true;
    const one = (g) => drawStrip(c, L, im, x, c.base - im.ih - qh, false, g);
    if (L.light) litDraw(c, L, r, yTop, one); else one(c.g);
    return true;
  }
  const tiles = (g) => {
  const g0 = L.gap[0] * s; const g1 = L.gap[1] * s; const unit = L.pair ? 2 : 1;
  const slotU = Math.max(20, avgW * unit + (g0 + g1) / 2) / c.k; let N = Math.max(2, Math.round(BD_PERIOD / slotU)); if ((set.length > 1 || (L.mirror && L.seamless)) && N % 2) N++;
  const sp = BD_PERIOD / N; const jitter = (g1 - g0) / 2;
  const seamless = L.gap[0] === 0 && L.gap[1] === 0 && !L.pair && (!L.mirror || L.seamless); // [M2-H] L.seamless: every second strip mirrored, each still stretched to its slot (one delivered strip, no repeat inside a screen, no gaps)
  // butt strips against a hero landmark of the same depth (the bridge must land on a bank)
  let ex0 = Infinity; let ex1 = -Infinity; const butts = []; let qx0 = Infinity; let qx1 = -Infinity; let holes = null;
  if (L.butt) {
    for (const q of Backdrop.rt) {
      if (q.b !== r.b || q.fg || q.L.mode !== 'once' || !q.L.src || Math.abs(q.L.depth - L.depth) > 1e-6) continue;
      const hs = layerImgs(q.L, c, r.b); const hx = onceX(q, { seg: c.seg }); if (hx == null) continue;
      // the hero's width from its loaded image even before its raster is ready, so the strips never rearrange when it is
      const hr = Art.rec(q.L.srcs[0]); if (!hs && !hr) continue; const hw = hs ? hs[0].iw : c.h * hr.img.naturalWidth / hr.img.naturalHeight; /* as layerImgs sizes it (at this layer's height) */ const hx0 = hx - hw / 2; const iw = set[0].iw; const ov = iw * 0.03;
      butts.push(hx0 - iw + ov, hx0 + hw - ov); ex0 = hx0 - iw + ov - 2; ex1 = hx0 + hw - ov + iw + 2;
      if (qh && hs && hx0 + hw > c.lo - litPad(L) && hx0 < c.hi + litPad(L)) { holes = heroOpenings(hs[0].img, hx0, hw); qx0 = Math.min(qx0, hx0); qx1 = Math.max(qx1, hx0 + hw); }
    }
  }
  // start far enough left that a strip wider than the slot spacing (overlapping strips, negative gaps) which begins
  // several slots before the view but reaches into it is still drawn (round 10: Oslo's far hills popped at the left edge)
  const maxIw = Math.max(...set.map((q) => q.iw)) * unit; const i0 = Math.floor((c.off + (c.lo - maxIw - Math.abs(jitter)) / c.k) / sp) - 1; const i1 = Math.ceil((c.off + c.hi / c.k) / sp) + 1; const sp0 = Stab.begin(r, c);
  // `around` (the gorge walls): the strips tile outward from the biome's 'once' landmark of the same depth and density (the
  // arch strip fills one slot, its ground band meeting the walls at the same edge height), so the landmark never needs a cut edge
  let ar = null;
  if (L.around) for (const q of Backdrop.rt) { if (q.b !== r.b || q.fg || q.L.mode !== 'once' || Math.abs(q.L.depth - L.depth) > 1e-6) continue; const hx = onceX(q, { seg: c.seg }); if (hx != null) ar = hx - set[0].iw * unit / 2; }
  if (ar != null) {
    const iw = set[0].iw * unit; const n0 = Math.floor((c.lo - ar) / iw) - 1; const n1 = Math.ceil((c.hi - ar) / iw) + 1;
    for (let n = n0; n <= n1; n++) {
      if (n === 0) continue; const im = set[((n % set.length) + set.length) % set.length]; const x = ar + n * iw;
      if (x + iw < c.lo || x > c.hi) continue; if (c.cut && !c.soft && (x < c.rlo || x + iw > c.rhi)) continue;
      Stab.add(sp0, 'a' + n, x, iw); const m = g.getTransform(); const xd0 = Math.round(m.a * x + m.e) - (n === 1 ? 1 : 0); const xd1 = Math.round(m.a * (x + iw) + m.e) + 1 + (n === -1 ? 1 : 0); // 1 px under the landmark's edges: no hairline
      drawStrip(c, L, im, (xd0 - m.e) / m.a, c.base - im.ih - qh, L.mirror && (n & 1) === 1, g, (xd1 - xd0) / m.a);
    }
  } else
  for (let i = i0; i <= i1; i++) {
    const j = ((i % N) + N) % N; const im = set[j % set.length]; const iw = im.iw * unit;
    const x = (i * sp - c.off) * c.k + (hash(j * 3.7 + 1) - 0.5) * 2 * jitter;
    if (x + iw < c.lo || x > c.hi) continue;
    if (c.cut && !c.soft && (x < c.rlo || x + iw > c.rhi)) continue; // (not near the view: a soft boundary fades the strips that cross it) only whole strips on each side of a biome boundary (c.rlo / c.rhi: the boundary itself, never a view edge, or strips vanish as they touch the screen edge)
    if (x < ex1 - 12 && x + iw > ex0 + 12) continue; // replaced by the butts next to the hero (a 12 px tolerance: a 1 px change in the hero's raster width must not flip a neighbour in and out)
    const y = c.base - im.ih - qh; qx0 = Math.min(qx0, x); qx1 = Math.max(qx1, x + iw); Stab.add(sp0, i, x, iw);
    if (seamless) { // edge-to-edge strips: fill the slot exactly, snapped to device pixels, 1 px overlap against hairlines
      const m = g.getTransform(); const lap = L.mirror ? 2 : 0; // [M2-H] mirrored neighbours meet with the same (soft) edge column of the picture on both sides: 2 px more overlap each way, so a solid column always covers the other strip's edge
      const xd0 = Math.round(m.a * x + m.e) - lap; const xd1 = Math.round(m.a * (x + sp * c.k) + m.e) + 1 + lap;
      drawStrip(c, L, im, (xd0 - m.e) / m.a, y, !!L.mirror && (j & 1) === 1, g, (xd1 - xd0) / m.a); continue;
    }
    if (L.pair) { drawStrip(c, L, im, x, y, true, g); drawStrip(c, L, im, x + im.iw - 4, y, false, g); }
    else drawStrip(c, L, im, x, y, L.mirror && (j & 1) === 1, g);
  }
  for (const bx of butts) { if (bx + set[0].iw < c.lo || bx > c.hi) continue; Stab.add(sp0, 'b' + butts.indexOf(bx), bx, set[0].iw); drawStrip(c, L, set[0], bx, c.base - set[0].ih - qh, false, g); qx0 = Math.min(qx0, bx); qx1 = Math.max(qx1, bx + set[0].iw); }
  // (round 10: >= so the wall also ends with the last whole strip when the boundary itself is the band's edge)
  if (qh) { const wl = c.rlo >= c.lo ? qx0 : c.lo; const wr = c.rhi <= c.hi ? qx1 : c.hi; if (wr > wl) drawQuay(g, c, wl, wr, qh, holes);
    if (Stab.on) { Stab.quayChecks++; const needL = c.rlo >= c.lo ? qx0 : c.lo; const needR = c.rhi <= c.hi ? qx1 : c.hi; if (!(wl <= Math.max(c.lo, needL) + 1 && wr >= Math.min(c.hi, needR) - 1) || (c.rlo < c.lo && wl > c.lo + 1) || (c.rhi > c.hi && wr < c.hi - 1)) { if (Stab.quayShort.length < 50) Stab.quayShort.push({ layer: r.key, wl: Math.round(wl), wr: Math.round(wr), lo: Math.round(c.lo), hi: Math.round(c.hi), t: +c.t.toFixed(2) }); } } }
  if (g === c.g || !L.light) Stab.end(sp0, c.v0, c.v1); else Stab.end(sp0, c.v0 - litPad(L), c.v1 + litPad(L)); // continuous wall: it ends with the last whole strip only at a biome boundary, never in a gap between strips // the embankment under the strips (and the hero's bank), ends with them
  };
  if (L.light) litDraw(c, L, r, yTop, tiles); else tiles(c.g);
  return true;
}
// Zurich quay wall: a low stone embankment the town stands on, from the houses' base down to the waterline. One fill for
// the wall, thin lines for the snow on top, a course line and the waterline, and sparse seeded details (mooring rings,
// steps, drains) placed in layer units so they scroll with the town. Under the hero only below its solid base (the
// bridge's piers and the church's bank), never across an arch opening. Inside a lit layer it is part of the cached band.
function quayCols(P) {
  const body = mixRgb(P.dark, P.near, 0.3);
  return { body: rgbStr(body), course: rgbStr(mixRgb(body, P.deep, 0.35), 0.6), snow: rgbStr(P.snowTop, 0.95), water: rgbStr(mixRgb(P.water, P.snowHi, 0.6), 0.5), det: rgbStr(mixRgb(body, P.deep, 0.55), 0.85), lite: rgbStr(mixRgb(body, P.snowTop, 0.35), 0.7) };
}
function drawQuay(g, c, x0, x1, qh, holes) {
  const Q = quayCols(c.P); const yT = c.base - qh; const spans = [];
  let a = x0; for (const h of (holes || [])) { if (h[1] <= a || h[0] >= x1) continue; if (h[0] > a) spans.push([a, h[0]]); a = Math.max(a, h[1]); } if (a < x1) spans.push([a, x1]);
  const lw = Math.max(qh * 0.08, 2 / Math.max(0.1, g.getTransform().a)); // at least 2 device px: thin lines shimmer while the band is blitted scaled
  g.fillStyle = Q.body; g.beginPath(); spans.forEach(([p, q]) => g.rect(p, yT, q - p, qh + 1)); g.fill();
  g.fillStyle = Q.course; g.beginPath(); spans.forEach(([p, q]) => g.rect(p, yT + qh * 0.5, q - p, lw)); g.fill();
  g.fillStyle = Q.snow; g.beginPath(); spans.forEach(([p, q]) => g.rect(p, yT - lw * 0.6, q - p, lw * 1.8)); g.fill();
  g.fillStyle = Q.water; g.beginPath(); spans.forEach(([p, q]) => g.rect(p, c.base - lw * 0.5, q - p, lw)); g.fill();
  // details every few hundred px (seeded by position along the layer, so they never flicker)
  const U = 70; const det = []; const lite = [];
  spans.forEach(([p, q]) => {
    for (let i = Math.floor((c.off + p / c.k) / U); i * U < c.off + q / c.k; i++) {
      const hv = hash(i * 7.31 + 3.7); const x = (i * U - c.off) * c.k + hash(i * 2.9) * U * 0.5 * c.k; if (x < p + 4 || x > q - 10) continue;
      if (hv < 0.07) { const r = qh * 0.16; det.push([x, yT + qh * 0.3, r * 2, r * 2]); lite.push([x + r * 0.5, yT + qh * 0.3 + r * 0.5, r, r]); } // mooring ring
      else if (hv < 0.11) { const s = qh / 4; for (let k = 0; k < 3; k++) det.push([x + k * s * 1.4, yT + qh * 0.12 + k * s, s * 1.4 * (3 - k), s * 0.35]); } // steps down to the water
      else if (hv < 0.17) det.push([x, yT + qh * 0.62, qh * 0.22, qh * 0.24]); // drain opening
    }
  });
  if (det.length) { g.fillStyle = Q.det; g.beginPath(); det.forEach((d) => g.rect(d[0], d[1], d[2], d[3])); g.fill(); }
  if (lite.length) { g.fillStyle = Q.lite; g.beginPath(); lite.forEach((d) => g.rect(d[0], d[1], d[2], d[3])); g.fill(); }
}
// arch openings along the bottom edge of a hero image (transparent runs of its last rows), as screen spans
const openingsCache = new WeakMap();
function heroOpenings(img, hx0, hw) {
  let runs = img._open || openingsCache.get(img); // (round 26) _open: read from the bitmap when the size was made (Art.get), not from the GPU canvas on a frame
  if (!runs) {
    runs = [];
    try {
      const w = img.width; const h = img.height; const d = img.getContext('2d').getImageData(0, Math.max(0, h - 3), w, Math.min(3, h)).data; let s = -1;
      for (let x = 0; x <= w; x++) { const open = x < w && d[x * 4 + 3] < 40 && d[(w * 2 + x) * 4 + 3] < 40; if (open && s < 0) s = x; if (!open && s >= 0) { if (x - s > w * 0.01) runs.push([s / w, x / w]); s = -1; } }
    } catch (e) { /* tainted or not a canvas: no openings */ }
    openingsCache.set(img, runs);
  }
  return runs.map((q) => [hx0 + q[0] * hw, hx0 + q[1] * hw]);
}
// iterate the features of a layer: fn(x, j, spPx) with x the screen x of slot j
// foreground slots: one grid per biome, each slot owned by at most one foreground layer (or left empty)
const FG_SLOT = 1150;
function fgOwner(b, j) {
  const F = BIOME[b].foreground; let tot = 1.4; F.forEach((L) => { tot += L.weight; });
  let r = hash(j * 5.17 + 0.37) * tot; for (let i = 0; i < F.length; i++) { r -= F[i].weight; if (r < 0) return i; } return -1;
}
function fgSlots(c, fn) {
  const N = Math.max(1, Math.round(BD_PERIOD / FG_SLOT)); const sp = BD_PERIOD / N;
  const i0 = Math.floor((c.off + c.lo / c.k) / sp) - 2; const i1 = Math.ceil((c.off + c.hi / c.k) / sp) + 1;
  for (let i = i0; i <= i1; i++) { const j = ((i % N) + N) % N; if (fgOwner(c.b, j) !== c.fgIndex) continue; fn((i * sp - c.off) * c.k, j, sp * c.k); }
}
function feats(c, spU, fn) {
  const N = Math.max(1, Math.round(BD_PERIOD / spU)); const sp = BD_PERIOD / N;
  const i0 = Math.floor((c.off + c.lo / c.k) / sp) - 2; const i1 = Math.ceil((c.off + c.hi / c.k) / sp) + 2;
  for (let i = i0; i <= i1; i++) { const j = ((i % N) + N) % N; fn((i * sp - c.off) * c.k, j, sp * c.k); }
}
const pc = (c, key, a) => rgbStr(c.P[key], a);
const pmix = (c, k1, k2, f, a) => rgbStr(mixRgb(c.P[k1], c.P[k2], f), a);
function fogBank(P, bl, hy, V) {
  const a = bl.fog * (bl.con.type === 'ridge' ? 0.5 : bl.con.type === 'cave' ? 0.35 : 0.45);
  const g = ctx.createLinearGradient(0, hy - V * 0.45, 0, H);
  g.addColorStop(0, rgbStr(P.fog, 0)); g.addColorStop(0.35, rgbStr(P.fog, a)); g.addColorStop(0.7, rgbStr(P.fog, a * 0.8)); g.addColorStop(1, rgbStr(P.fog, a * 0.4));
  ctx.fillStyle = g; ctx.fillRect(0, hy - V * 0.45, W, H);
}

/* ---------------- sky ---------------- */
let starCache = null;
function starSprites(hy) {
  const key = W + 'x' + Math.round(hy) + '@' + DPR; if (starCache && starCache.key === key) return starCache.s;
  const h = Math.max(1, Math.ceil(hy)); const s = [0, 1, 2].map(() => { const c = document.createElement('canvas'); c.width = Math.ceil(W * DPR); c.height = Math.ceil(h * DPR); return c; }); s.h = h;
  for (let i = 0; i < 120; i++) { const g = s[i % 3].getContext('2d'); g.setTransform(DPR, 0, 0, DPR, 0, 0); g.globalAlpha = 0.35 + hash(i + 3) * 0.6; g.fillStyle = '#fff8e8'; g.fillRect(hash(i) * W, hash(i + 77) * hy * 0.85, 1.6, 1.6); }
  starCache = { key, s }; return s;
}
// the sky (gradient, floor, sun or moon with its glow) is drawn into a cached canvas, re-rendered only when the
// palette (connector blends), the size or the sun changes; stars twinkle on top, the aurora is cached separately
const skyCache = { c: null, key: '' };
function skyKey(P, PA, PB, f, hy) {
  const q = (c) => ((c[0] >> 2) << 12) | ((c[1] >> 2) << 6) | (c[2] >> 2);
  const sun = (Q) => Q.sunKind + Math.round(Q.sunX * 400) + ',' + Math.round(Q.sunY * 400) + ',' + Math.round(Q.sunR * 1000) + ',' + q(Q.glow) + ',' + q(Q.sun);
  return [q(P.skyTop), q(P.skyMid), q(P.skyBot), q(P.floor), sun(PA), sun(PB), Math.round(f * 64), W, H, DPR, Math.round(hy)].join('|');
}
function drawSky(P, PA, PB, f, t) {
  const hy = horizonY(); const V = Backdrop.V;
  const key = skyKey(P, PA, PB, f, hy);
  if (!skyCache.c) skyCache.c = document.createElement('canvas');
  const C = skyCache.c;
  if (skyCache.key !== key) {
    skyCache.key = key; Backdrop.skyRenders = (Backdrop.skyRenders || 0) + 1;
    const cw = Math.ceil(W * DPR); const ch = Math.ceil(H * DPR); if (C.width !== cw || C.height !== ch) { C.width = cw; C.height = ch; }
    const saved = ctx; ctx = C.getContext('2d'); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.clearRect(0, 0, W, H);
    try {
      const g = ctx.createLinearGradient(0, 0, 0, hy + 10);
      g.addColorStop(0, rgbStr(P.skyTop)); g.addColorStop(0.55, rgbStr(P.skyMid)); g.addColorStop(1, rgbStr(P.skyBot));
      [[PA, 1 - f], [PB, f]].forEach(([Q, w]) => { if (w > 0.01) drawSun(Q, w, hy, V, t); });
      ctx.globalCompositeOperation = 'destination-over'; // the sky goes behind the discs (and fills the moon's cut-out)
      ctx.fillStyle = rgbStr(P.floor); ctx.fillRect(0, hy, W, H - hy); ctx.fillStyle = g; ctx.fillRect(0, 0, W, hy + 10);
      ctx.globalCompositeOperation = 'source-over';
    } finally { ctx = saved; }
  }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(C, 0, 0, canvas.width, canvas.height); ctx.restore();
  if (P.stars > 0.01) { // three pre-drawn groups twinkling out of phase (3 draws instead of 120)
    const S = starSprites(hy);
    for (let k = 0; k < 3; k++) { ctx.globalAlpha = P.stars * (0.6 + 0.4 * Math.sin(t * 2 + k * 2.1)); ctx.drawImage(S[k], 0, 0, W, S.h); }
    ctx.globalAlpha = 1;
  }
  if (P.aurora > 0.01) auroraSky(t, P.aurora);
}
function drawSun(Q, w, hy, V, t) {
  const sx = Q.sunX * W; const sy = hy + (Q.sunY - 0.6) * V; const sr = Q.sunR * V;
  ctx.save(); ctx.globalAlpha = w;
  const gl = ctx.createRadialGradient(sx, sy, sr * 0.5, sx, sy, sr * (Q.sunKind === 'glow' ? 9 : 6));
  gl.addColorStop(0, rgbStr(Q.glow, Q.sunKind === 'moon' ? 0.25 : 0.6)); gl.addColorStop(1, rgbStr(Q.glow, 0));
  ctx.fillStyle = gl; ctx.fillRect(sx - sr * 9, sy - sr * 9, sr * 18, sr * 18);
  if (Q.sunKind === 'sun') { ctx.fillStyle = rgbStr(Q.sun); ctx.beginPath(); ctx.arc(sx, sy, sr, 0, TAU); ctx.fill(); }
  else if (Q.sunKind === 'moon') {
    ctx.fillStyle = rgbStr(Q.sun); ctx.beginPath(); ctx.arc(sx, sy, sr, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'destination-out'; ctx.beginPath(); ctx.arc(sx - sr * 0.45, sy - sr * 0.3, sr * 0.92, 0, TAU); ctx.fill();
  }
  ctx.restore();
}
const auroraCache = { c: null, t: -1, w: 0, h: 0 };
function auroraSky(t, a) {
  const q = 4; const cw = Math.max(1, Math.ceil(W / q)); const chh = Math.max(1, Math.ceil(horizonY() * 0.8 / q));
  if (!auroraCache.c) auroraCache.c = document.createElement('canvas');
  const C = auroraCache.c;
  if (C.width !== cw || C.height !== chh || Math.abs(t - auroraCache.t) > 0.15) {
    if (C.width !== cw || C.height !== chh) { C.width = cw; C.height = chh; }
    const c2 = C.getContext('2d'); c2.clearRect(0, 0, cw, chh); c2.save(); c2.scale(1 / q, 1 / q);
    c2.globalCompositeOperation = 'lighter';
    const Hh = chh * q;
    for (let b = 0; b < 3; b++) {
      const col = b === 1 ? '150,120,255' : '90,240,170';
      for (let x = -20; x < W + 20; x += 12) {
        const y0 = Hh * (0.08 + b * 0.16) + (x / W) * Hh * (b === 2 ? -0.1 : 0.12);
        const y = y0 + Math.sin(x * 0.005 + t * 0.3 + b * 2) * 26 + Math.sin(x * 0.015 + t * 0.55) * 9;
        const h = (70 + 45 * Math.sin(x * 0.008 + b + t * 0.2)) * Backdrop.k;
        const gr = c2.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, `rgba(${col},0)`); gr.addColorStop(0.35, `rgba(${col},0.2)`); gr.addColorStop(1, `rgba(${col},0)`);
        c2.fillStyle = gr; c2.fillRect(x, y, 13, h);
      }
    }
    c2.restore(); auroraCache.t = t;
  }
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a; ctx.drawImage(C, 0, 0, cw * q, chh * q); ctx.restore();
}

/* ---------------- generic painters ---------------- */
function pRange(c, o) {
  const g = c.g; const pk = [];
  feats(c, o.sp, (x, j, sp) => { const xf = x + (hash(j * 1.31 + o.seed) - 0.5) * sp * 0.5; if (xf < c.lo || xf > c.hi) return; pk.push({ x: xf, h: lerp(o.hMin, o.hMax, Math.pow(hash(j * 2.7 + o.seed), o.pow || 1)) * c.h, j, sp }); });
  if (!pk.length) return;
  const base = c.base; const sp = pk[0].sp;
  g.fillStyle = pc(c, o.col); g.beginPath(); g.moveTo(pk[0].x - sp * (c.cut ? 0.7 : 2), base + c.V * 0.08); g.lineTo(pk[0].x - sp * (c.cut ? 0.7 : 2), base);
  const vals = [];
  for (let i = 0; i < pk.length; i++) {
    const p = pk[i]; g.lineTo(p.x, base - p.h);
    if (i < pk.length - 1) { const q = pk[i + 1]; const vx = (p.x + q.x) / 2 + (hash(p.j + 9) - 0.5) * sp * 0.2; const vh = Math.min(p.h, q.h) * (o.valley || 0.4 + hash(p.j + 5) * 0.25); g.lineTo(lerp(p.x, vx, 0.6), base - lerp(p.h, vh, 0.55)); g.lineTo(vx, base - vh); vals.push({ x: vx, h: vh }); }
  }
  const lx = pk[pk.length - 1].x + sp * (c.cut ? 0.7 : 2); g.lineTo(lx, base); g.lineTo(lx, base + c.V * 0.08); g.closePath(); g.fill();
  if (o.lit) { // sunlit faces on the side facing the sun
    g.fillStyle = pc(c, o.lit, o.litA || 0.55);
    for (let i = 0; i < pk.length; i++) {
      const p = pk[i]; const side = o.litLeft ? -1 : 1; const v = vals[o.litLeft ? i - 1 : i]; const vx = v ? v.x : p.x + side * sp * 0.5; const vh = v ? v.h : 0;
      g.beginPath(); g.moveTo(p.x, base - p.h); g.lineTo(lerp(p.x, vx, 0.6), base - lerp(p.h, vh, 0.55)); g.lineTo(vx, base - vh); g.lineTo(p.x + side * sp * 0.08, base - p.h * 0.25); g.closePath(); g.fill();
    }
  }
  if (o.snow) {
    g.fillStyle = pc(c, o.snow, o.snowA || 1);
    for (let i = 0; i < pk.length; i++) {
      const p = pk[i]; if (p.h < c.h * (o.snowMin || 0.45)) continue;
      const d = p.h * (o.snowDepth || 0.3); const wd = d * 0.75;
      g.beginPath(); g.moveTo(p.x, base - p.h);
      g.lineTo(p.x + wd, base - p.h + d); g.lineTo(p.x + wd * 0.45, base - p.h + d * 0.72); g.lineTo(p.x + wd * 0.1, base - p.h + d * 0.95);
      g.lineTo(p.x - wd * 0.35, base - p.h + d * 0.7); g.lineTo(p.x - wd * 0.9, base - p.h + d); g.closePath(); g.fill();
    }
  }
}
function pHills(c, o) {
  const g = c.g; const base = c.base; const hs = [];
  feats(c, o.sp, (x, j, sp) => { const xf = x + (hash(j * 3.1 + o.seed) - 0.5) * sp * 0.4; if (xf < c.lo || xf > c.hi) return; hs.push({ x: xf, rx: sp * (0.75 + hash(j * 1.9 + o.seed) * 0.6), h: lerp(o.hMin, o.hMax, hash(j * 5.3 + o.seed)) * c.h, j }); });
  if (!hs.length) return;
  g.fillStyle = pc(c, o.col);
  g.beginPath();
  for (const s of hs) { g.moveTo(s.x - s.rx, base + 2); g.ellipse(s.x, base + 2, s.rx, s.h, 0, Math.PI, TAU); }
  g.fill();
  if (!c.cut || hs.length > 1) g.fillRect(c.cut ? hs[0].x : c.lo - 50, base, (c.cut ? hs[hs.length - 1].x - hs[0].x : c.hi - c.lo + 100), c.V * 0.08);
  else g.fillRect(hs[0].x - hs[0].rx, base, hs[0].rx * 2, c.V * 0.08);
  if (o.trees) { // fir fringe along the crest
    g.fillStyle = pc(c, o.treeCol || o.col);
    g.beginPath();
    for (const s of hs) {
      const n = Math.floor(s.rx * 2 / (7 * c.k));
      for (let i = 1; i < n; i++) {
        const tx = s.x - s.rx + i * 7 * c.k; const e = (tx - s.x) / s.rx; if (Math.abs(e) > 0.97) continue;
        const ty = base + 2 - s.h * Math.sqrt(1 - e * e); const th = (5 + hash(i * 1.7 + s.j) * 6) * c.k * (o.treeH || 1);
        g.moveTo(tx - 3 * c.k, ty + 2); g.lineTo(tx, ty - th); g.lineTo(tx + 3 * c.k, ty + 2);
      }
    }
    g.fill();
  }
  if (o.snowCap) { g.fillStyle = pc(c, o.snowCap, 0.7); g.beginPath(); for (const s of hs) { g.moveTo(s.x - s.rx * 0.5, base + 2 - s.h * 0.85); g.ellipse(s.x, base + 2 - s.h * 0.8, s.rx * 0.5, s.h * 0.2, 0, Math.PI, TAU); } g.fill(); }
}
const floeSprites = new Map();
function floeSprite(col) { // a flat ellipse (11 : 1) in one colour, drawn stretched to each floe's size
  let cv = floeSprites.get(col); if (cv) return cv; if (floeSprites.size > 6) floeSprites.delete(floeSprites.keys().next().value);
  cv = document.createElement('canvas'); cv.width = 640; cv.height = 58; const g = cv.getContext('2d'); g.fillStyle = col; g.beginPath(); g.ellipse(320, 29, 320, 28.8, 0, 0, TAU); g.fill(); floeSprites.set(col, cv); return cv;
}
function pBand(c, o) {
  const g = c.g; const y0 = c.base; const lo = Math.max(c.lo, -50); const hi = Math.min(c.hi, W + 50);
  const gr = g.createLinearGradient(0, y0, 0, y0 + c.V * 0.4); gr.addColorStop(0, pc(c, o.col)); gr.addColorStop(1, pc(c, o.col2 || 'floor'));
  g.fillStyle = gr; g.fillRect(lo, y0, hi - lo, H - y0 + 10);
  if (o.glints) {
    g.fillStyle = pc(c, o.glintCol || 'haze', 0.55);
    feats(c, 90, (x, j, sp) => { if (x < lo || x > hi) return; const y = y0 + 4 + hash(j * 3.3) * c.V * 0.16; g.fillRect(x, y, sp * (0.3 + hash(j) * 0.6), 1.5 * c.k); });
  }
  if (o.floes) {
    g.fillStyle = pc(c, o.floes, o.floeA || 0.75); const spr = GPU.on ? floeSprite(g.fillStyle) : null; // (round 25) on a GPU canvas a floe is a sprite: an ellipse this flat is not one of its ready-made shapes but a path with a mask
    feats(c, 260, (x, j, sp) => { if (hash(j * 7.7) < 0.35) return; const xf = x + hash(j * 1.1) * sp * 0.5; if (xf < lo || xf > hi) return; const y = y0 + (0.02 + hash(j * 2.2) * 0.14) * c.V; const w = sp * (0.25 + hash(j * 4.4) * 0.45); if (spr) { g.drawImage(spr, xf - w, y - w * 0.09, 2 * w, w * 0.18); return; } g.beginPath(); g.ellipse(xf, y, w, w * 0.09, 0, 0, TAU); g.fill(); });
  }
  if (o.sunPath && (c.P.sunKind === 'sun' || c.P.sunKind === 'moon') && c.hy + (c.P.sunY - 0.6) * c.V < y0) { // reflection only under a drawn disc above the water
    const P = c.P; const sx = P.sunX * W; g.fillStyle = rgbStr(P.glow, 0.45);
    for (let i = 0; i < 12; i++) { const y = y0 + 6 * c.k + i * 9 * c.k; const wd = (60 - i * 3) * c.k * (0.7 + 0.3 * Math.sin(c.t * 2 + i)); if (sx + wd < lo || sx - wd > hi) continue; g.fillRect(sx - wd / 2 + Math.sin(c.t + i) * 5, y, wd, 2.5 * c.k); }
  }
}
function windowCol(lit, seed, acc) { const on = hash(seed) < 0.7; return on ? `rgba(${acc[0] | 0},${acc[1] | 0},${acc[2] | 0},${0.45 + 0.55 * lit})` : 'rgba(30,24,60,0.25)'; }
function pCity(c, o) {
  const g = c.g; const base = c.base; const k = c.k; const acc = c.P.accent;
  feats(c, o.sp, (x, j, sp) => {
    const n = o.per || 3; const bw = sp / n;
    for (let m = 0; m < n; m++) {
      const id = j * n + m; const bx = x + m * bw + hash(id * 1.3) * bw * 0.15; if (bx + bw < c.lo || bx > c.hi) continue;
      const w = bw * (0.8 + hash(id * 2.1) * 0.2); const h = c.h * lerp(o.hMin || 0.3, o.hMax || 0.75, hash(id * 3.7));
      g.fillStyle = pc(c, hash(id * 9.1) < 0.5 ? o.col : o.col2 || o.col); g.fillRect(bx, base - h, w, h + 4);
      g.fillStyle = pc(c, o.roof || 'dark');
      if (o.style === 'flat') g.fillRect(bx - 1, base - h - 3 * k, w + 2, 3 * k);
      else { g.beginPath(); g.moveTo(bx - 2 * k, base - h); g.lineTo(bx + w * 0.5, base - h - w * (o.pitch || 0.45)); g.lineTo(bx + w + 2 * k, base - h); g.fill(); }
      if (o.snowRoof) { g.fillStyle = pc(c, o.snowRoof, 0.85); if (o.style === 'flat') g.fillRect(bx - 1, base - h - 5 * k, w + 2, 3 * k); else { g.beginPath(); g.moveTo(bx + w * 0.15, base - h - w * (o.pitch || 0.45) * 0.7); g.lineTo(bx + w * 0.5, base - h - w * (o.pitch || 0.45)); g.lineTo(bx + w * 0.85, base - h - w * (o.pitch || 0.45) * 0.7); g.fill(); } }
      if (o.windows !== false && w > 10 * k) {
        const cols = Math.max(1, Math.floor(w / (11 * k))); const rows = Math.max(1, Math.floor((h - 8 * k) / (13 * k)));
        for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) { g.fillStyle = windowCol(o.lit || 0.8, id * 13 + r * 7 + q, acc); g.fillRect(bx + (q + 0.5) * (w / cols) - 2 * k, base - h + 6 * k + r * 13 * k, 4 * k, 6 * k); }
      }
      if (o.spires && hash(id * 5.5) < o.spires) { g.fillStyle = pc(c, o.roof || 'dark'); g.beginPath(); g.moveTo(bx + w * 0.35, base - h); g.lineTo(bx + w * 0.5, base - h - c.h * 0.4); g.lineTo(bx + w * 0.65, base - h); g.fill(); }
    }
  });
}
function pTrees(c, o) {
  const g = c.g; const k = c.k * (o.scale || 1);
  feats(c, o.sp, (x, j, sp) => {
    if (hash(j * 6.1 + (o.seed || 0)) > (o.dens || 1)) return;
    const xf = x + hash(j * 2.3 + (o.seed || 0)) * sp * 0.6; if (xf < c.lo || xf > c.hi) return;
    const h = c.h * lerp(0.6, 1, hash(j * 4.1)); const y = c.base;
    drawTreeKind(g, o.kind, xf, y, h, k, c, j);
  });
}
function drawTreeKind(g, kind, x, y, h, k, c, j) {
  if (kind === 'pine') {
    const w = h * 0.36; g.fillStyle = pc(c, 'near');
    g.beginPath(); for (let i = 0; i < 3; i++) { const ty = y - h * (0.35 + i * 0.3); const by = y - h * (i * 0.27); const ww = w * (1 - i * 0.25); g.moveTo(x, ty - h * 0.2); g.lineTo(x + ww, by); g.lineTo(x - ww, by); } g.fill();
    g.fillStyle = pc(c, 'farSnow', 0.85); g.beginPath(); g.moveTo(x, y - h * 1.15); g.lineTo(x + w * 0.28, y - h * 0.92); g.lineTo(x - w * 0.28, y - h * 0.92); g.fill();
  } else if (kind === 'birch') {
    const w = Math.max(1.5, h * 0.035); g.fillStyle = pmix(c, 'snowTop', 'haze', 0.35); g.fillRect(x - w / 2, y - h, w, h);
    g.fillStyle = pmix(c, 'dark', 'haze', 0.55);
    for (let i = 0; i < 6; i++) { const yy = y - h * (0.1 + hash(j * 3 + i) * 0.85); g.fillRect(x - w / 2, yy, w * (0.5 + hash(i + j) * 0.5), Math.max(1, w * 0.3)); }
    g.strokeStyle = pmix(c, 'dark', 'haze', 0.72); g.lineWidth = Math.max(0.6, w * 0.22); g.beginPath();
    for (let i = 0; i < 3; i++) { if (hash(j * 3.1 + i) < 0.4) continue; const by = y - h * (0.6 + i * 0.12); const s = hash(j * 7 + i) < 0.5 ? -1 : 1; g.moveTo(x, by); g.quadraticCurveTo(x + s * h * 0.05, by - h * 0.03, x + s * h * 0.09, by - h * 0.1); } g.stroke();
  } else if (kind === 'bare') {
    g.strokeStyle = pc(c, 'dark'); g.lineCap = 'round'; g.lineWidth = Math.max(2, h * 0.05); g.beginPath(); g.moveTo(x, y); g.lineTo(x + h * 0.04, y - h * 0.6); g.stroke();
    g.lineWidth = Math.max(1, h * 0.02); g.beginPath();
    for (let i = 0; i < 5; i++) { const by = y - h * (0.35 + i * 0.12); const s = i % 2 ? -1 : 1; g.moveTo(x + h * 0.03, by); g.quadraticCurveTo(x + s * h * 0.12, by - h * 0.12, x + s * h * 0.25, by - h * 0.22); } g.stroke();
  } else if (kind === 'palm') {
    g.strokeStyle = pc(c, 'dark'); g.lineWidth = Math.max(2, h * 0.045); g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + h * 0.08, y - h * 0.5, x + h * 0.02, y - h); g.stroke();
    g.fillStyle = pc(c, 'dark'); const tx = x + h * 0.02; const ty = y - h;
    for (let i = 0; i < 7; i++) { const a = -Math.PI * 0.95 + i * Math.PI * 0.9 / 6 - 0.1; g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(tx + Math.cos(a) * h * 0.25, ty + Math.sin(a) * h * 0.25 - h * 0.06, tx + Math.cos(a) * h * 0.38, ty + Math.sin(a) * h * 0.2 + h * 0.12); g.quadraticCurveTo(tx + Math.cos(a) * h * 0.2, ty + Math.sin(a) * h * 0.12, tx, ty); g.fill(); }
  } else if (kind === 'topiary') {
    const w = h * 0.3; g.fillStyle = pc(c, 'near'); g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w * 0.6, y - h * 0.6, x, y - h); g.quadraticCurveTo(x + w * 0.6, y - h * 0.6, x + w, y); g.fill();
    g.fillStyle = pc(c, 'snowTop', 0.8); g.beginPath(); g.moveTo(x - w * 0.25, y - h * 0.72); g.quadraticCurveTo(x, y - h * 1.02, x + w * 0.25, y - h * 0.72); g.fill();
  }
}

/* ---------------- biome-specific painters and landmarks ---------------- */
function pGrossmunster(c) {
  const g = c.g; const k = c.k; const x = c.x; const b = c.base; if (x < c.lo - 400 * k || x > c.hi + 400 * k) return;
  const acc = c.P.accent; g.fillStyle = pc(c, 'dark');
  // church body and the two towers
  g.fillRect(x - 70 * k, b - 70 * k, 140 * k, 70 * k);
  [-30, 30].forEach((dx) => {
    const tx = x + dx * k; g.fillRect(tx - 14 * k, b - 190 * k, 28 * k, 190 * k); g.fillRect(tx - 11 * k, b - 215 * k, 22 * k, 26 * k);
    g.beginPath(); g.moveTo(tx - 12 * k, b - 215 * k); g.quadraticCurveTo(tx - 12 * k, b - 238 * k, tx, b - 244 * k); g.quadraticCurveTo(tx + 12 * k, b - 238 * k, tx + 12 * k, b - 215 * k); g.fill();
    g.fillRect(tx - 1 * k, b - 256 * k, 2 * k, 13 * k);
    g.fillStyle = `rgba(${acc[0] | 0},${acc[1] | 0},${acc[2] | 0},0.85)`; for (let i = 0; i < 3; i++) g.fillRect(tx - 3 * k, b - (70 + i * 45) * k, 6 * k, 11 * k);
    g.fillStyle = pc(c, 'dark');
  });
  // bridge with arches and a tram to the left
  const bx0 = x - 520 * k; const bx1 = x - 120 * k; const dy = b - 10 * k;
  g.fillRect(bx0, dy - 8 * k, bx1 - bx0, 8 * k);
  for (let i = 0; i < 4; i++) { const ax = bx0 + i * (bx1 - bx0) / 4; g.beginPath(); g.moveTo(ax, dy); g.lineTo(ax + (bx1 - bx0) / 4, dy); g.lineTo(ax + (bx1 - bx0) / 4, dy + 8 * k); g.quadraticCurveTo(ax + (bx1 - bx0) / 8, dy - 2 * k, ax, dy + 8 * k); g.fill(); }
  for (let i = 0; i <= 4; i++) { const lx = bx0 + i * (bx1 - bx0) / 4; g.fillRect(lx - 0.7 * k, dy - 22 * k, 1.4 * k, 14 * k); g.fillStyle = `rgba(${acc[0] | 0},${acc[1] | 0},${acc[2] | 0},0.9)`; g.beginPath(); g.arc(lx, dy - 23 * k, 2.2 * k, 0, TAU); g.fill(); g.fillStyle = pc(c, 'dark'); }
  const ph = (c.t * 0.04) % 2; const f = ph < 1 ? ph : 2 - ph; const tx = bx0 + 20 * k + f * (bx1 - bx0 - 80 * k);
  g.fillStyle = pmix(c, 'accent', 'dark', 0.35); g.fillRect(tx, dy - 22 * k, 50 * k, 13 * k); g.fillStyle = `rgba(${acc[0] | 0},${acc[1] | 0},${acc[2] | 0},0.95)`; for (let i = 0; i < 4; i++) g.fillRect(tx + 4 * k + i * 11.5 * k, dy - 19 * k, 8 * k, 5 * k);
}
function pOperaHouse(c) {
  const g = c.g; const k = c.k; const x = c.x; const b = c.base; if (x < c.lo - 300 * k || x > c.hi + 300 * k) return;
  const acc = c.P.accent;
  g.fillStyle = pc(c, 'near'); g.fillRect(x + 60 * k, b - 78 * k, 120 * k, 78 * k); // fly tower
  g.fillStyle = pmix(c, 'snowHi', 'haze', 0.15); g.beginPath(); g.moveTo(x - 200 * k, b); g.lineTo(x + 20 * k, b - 52 * k); g.lineTo(x + 230 * k, b - 58 * k); g.lineTo(x + 240 * k, b - 46 * k); g.lineTo(x + 40 * k, b - 40 * k); g.lineTo(x - 140 * k, b); g.fill();
  g.fillStyle = `rgba(${acc[0] | 0},${acc[1] | 0},${acc[2] | 0},0.9)`; g.beginPath(); g.moveTo(x + 10 * k, b - 40 * k); g.lineTo(x + 110 * k, b - 44 * k); g.lineTo(x + 110 * k, b - 14 * k); g.lineTo(x - 30 * k, b - 6 * k); g.fill();
  g.fillStyle = pc(c, 'dark', 0.5); for (let i = 0; i < 7; i++) g.fillRect(x + (5 + i * 15) * k, b - 42 * k, 1.5 * k, 32 * k);
}
function pPalace(c) {
  const g = c.g; const k = c.k; const x = c.x; const b = c.base; if (x < c.lo - 420 * k || x > c.hi + 420 * k) return;
  const wall = pmix(c, 'snowTop', 'accent', 0.35); const roof = pc(c, 'near'); const win = pmix(c, 'accent', 'skyBot', 0.3);
  g.fillStyle = wall; g.fillRect(x - 290 * k, b - 50 * k, 580 * k, 50 * k); g.fillRect(x - 80 * k, b - 78 * k, 160 * k, 78 * k);
  g.fillStyle = roof; g.fillRect(x - 294 * k, b - 58 * k, 588 * k, 9 * k); g.fillRect(x - 84 * k, b - 86 * k, 168 * k, 10 * k);
  g.beginPath(); g.moveTo(x - 30 * k, b - 86 * k); g.lineTo(x, b - 104 * k); g.lineTo(x + 30 * k, b - 86 * k); g.fill();
  for (let i = -3; i <= 3; i++) { g.beginPath(); g.arc(x + i * 22 * k, b - 90 * k, 3 * k, 0, TAU); g.fill(); }
  g.fillStyle = win;
  for (let i = 0; i < 26; i++) { const wx = x - 280 * k + i * 21.6 * k; if (wx > x - 85 * k && wx < x + 80 * k) continue; g.fillRect(wx, b - 42 * k, 7 * k, 12 * k); g.fillRect(wx, b - 24 * k, 7 * k, 12 * k); }
  for (let i = 0; i < 7; i++) { const wx = x - 72 * k + i * 22 * k; g.beginPath(); g.moveTo(wx, b - 12 * k); g.lineTo(wx, b - 58 * k); g.arc(wx + 5 * k, b - 58 * k, 5 * k, Math.PI, 0); g.lineTo(wx + 10 * k, b - 12 * k); g.fill(); }
}
function pStephansdom(c) {
  const g = c.g; const k = c.k; const x = c.x; const b = c.base; if (x < c.lo - 200 * k || x > c.hi + 200 * k) return;
  g.fillStyle = pc(c, 'near');
  g.beginPath(); g.moveTo(x - 10 * k, b); g.lineTo(x - 7 * k, b - 140 * k); g.lineTo(x, b - 210 * k); g.lineTo(x + 7 * k, b - 140 * k); g.lineTo(x + 10 * k, b); g.fill();
  g.beginPath(); g.moveTo(x + 10 * k, b); g.lineTo(x + 10 * k, b - 46 * k); g.lineTo(x + 40 * k, b - 70 * k); g.lineTo(x + 70 * k, b - 46 * k); g.lineTo(x + 70 * k, b); g.fill();
  g.fillStyle = pmix(c, 'near', 'accent', 0.25); for (let i = 0; i < 4; i++) for (let q = 0; q < 3; q++) { g.beginPath(); g.moveTo(x + (16 + q * 18) * k, b - (46 - i * 5) * k); g.lineTo(x + (25 + q * 18) * k, b - (52 - i * 5) * k); g.lineTo(x + (34 + q * 18) * k, b - (46 - i * 5) * k); g.fill(); }
  g.fillStyle = pc(c, 'near'); g.beginPath(); g.ellipse(x - 150 * k, b - 50 * k, 26 * k, 30 * k, 0, Math.PI, TAU); g.fill(); g.fillRect(x - 176 * k, b - 50 * k, 52 * k, 50 * k); g.fillRect(x - 151 * k, b - 92 * k, 2 * k, 14 * k);
}
function pSagrada(c) {
  const g = c.g; const k = c.k; const x = c.x; const b = c.base; if (x < c.lo - 200 * k || x > c.hi + 260 * k) return;
  g.fillStyle = pmix(c, 'mid', 'near', 0.4);
  const sp = [[-36, 150], [-14, 185], [10, 190], [32, 160], [-58, 100], [56, 110]];
  for (const [dx, hh] of sp) { g.beginPath(); g.moveTo(x + (dx - 9) * k, b - 30 * k); g.lineTo(x + (dx - 5) * k, b - hh * 0.75 * k); g.quadraticCurveTo(x + dx * k, b - hh * k * 1.05, x + (dx + 5) * k, b - hh * 0.75 * k); g.lineTo(x + (dx + 9) * k, b - 30 * k); g.fill(); }
  g.fillRect(x - 70 * k, b - 40 * k, 140 * k, 40 * k);
  g.fillStyle = pc(c, 'haze', 0.35); for (const [dx, hh] of sp) for (let i = 1; i < 6; i++) g.fillRect(x + (dx - 3) * k, b - hh * 0.12 * i * k - 30 * k, 6 * k, 2 * k);
  // the sail-shaped hotel on the shore
  g.fillStyle = pmix(c, 'mid', 'skyBot', 0.5); g.beginPath(); g.moveTo(x + 230 * k, b - 4 * k); g.quadraticCurveTo(x + 232 * k, b - 70 * k, x + 262 * k, b - 76 * k); g.quadraticCurveTo(x + 250 * k, b - 40 * k, x + 258 * k, b - 4 * k); g.fill();
}
function pGorgeArch(c) {
  const g = c.g; const k = c.k; const x = c.x; const b = c.base; if (x < c.lo - 300 * k || x > c.hi + 300 * k) return;
  g.fillStyle = pc(c, 'near'); g.beginPath();
  g.moveTo(x - 220 * k, b); g.lineTo(x - 210 * k, b - 150 * k); g.lineTo(x - 140 * k, b - 190 * k); g.lineTo(x + 120 * k, b - 200 * k); g.lineTo(x + 200 * k, b - 170 * k); g.lineTo(x + 215 * k, b);
  g.lineTo(x + 150 * k, b); g.lineTo(x + 140 * k, b - 90 * k); g.quadraticCurveTo(x, b - 175 * k, x - 140 * k, b - 90 * k); g.lineTo(x - 150 * k, b); g.closePath(); g.fill();
  g.fillStyle = pc(c, 'snowTop', 0.9); g.beginPath(); g.moveTo(x - 140 * k, b - 190 * k); g.lineTo(x + 120 * k, b - 200 * k); g.lineTo(x + 200 * k, b - 170 * k); g.lineTo(x + 120 * k, b - 192 * k); g.lineTo(x - 130 * k, b - 184 * k); g.fill();
  g.fillStyle = pc(c, 'dark', 0.25); g.beginPath(); g.moveTo(x + 140 * k, b); g.lineTo(x + 140 * k, b - 90 * k); g.lineTo(x + 200 * k, b - 170 * k); g.lineTo(x + 215 * k, b); g.fill();
}
function pVolcano(c) {
  const g = c.g; const k = c.k; const x = c.x; const b = c.base; const P = c.P;
  const gl = g.createRadialGradient(x, b - 150 * k, 10 * k, x, b - 150 * k, 260 * k); gl.addColorStop(0, rgbStr(P.glow, 0.55)); gl.addColorStop(1, rgbStr(P.glow, 0)); g.fillStyle = gl; g.fillRect(x - 280 * k, b - 420 * k, 560 * k, 420 * k);
  g.fillStyle = pc(c, 'far'); g.beginPath(); g.moveTo(x - 330 * k, b); g.quadraticCurveTo(x - 120 * k, b - 90 * k, x - 40 * k, b - 140 * k); g.lineTo(x + 30 * k, b - 142 * k); g.quadraticCurveTo(x + 120 * k, b - 90 * k, x + 340 * k, b); g.fill();
  g.fillStyle = pc(c, 'farSnow'); g.beginPath(); g.moveTo(x - 40 * k, b - 140 * k); g.lineTo(x + 30 * k, b - 142 * k); g.lineTo(x + 70 * k, b - 112 * k); g.lineTo(x + 40 * k, b - 118 * k); g.lineTo(x + 10 * k, b - 100 * k); g.lineTo(x - 20 * k, b - 116 * k); g.lineTo(x - 70 * k, b - 110 * k); g.fill();
  g.fillStyle = rgbStr(P.accent, 0.5); g.beginPath(); g.ellipse(x - 5 * k, b - 141 * k, 34 * k, 3 * k, 0, 0, TAU); g.fill();
  for (let i = 0; i < 4; i++) { const sy = b - 150 * k - i * 26 * k - ((c.t * 12) % 26) * k; g.fillStyle = rgbStr(P.haze, 0.18 * (1 - i / 4)); g.beginPath(); g.arc(x + Math.sin(c.t * 0.5 + i) * 10 * k, sy, (14 + i * 9) * k, 0, TAU); g.fill(); }
}
function pParkGuell(c) {
  const g = c.g; const k = c.k; const x = c.x; const b = c.base; if (x < c.lo - 300 * k || x > c.hi + 300 * k) return;
  g.fillStyle = pmix(c, 'snowTop', 'accent', 0.25); g.fillRect(x - 160 * k, b - 70 * k, 240 * k, 70 * k);
  g.fillStyle = pc(c, 'near', 0.75); for (let i = 0; i < 5; i++) { const ax = x - 145 * k + i * 46 * k; g.beginPath(); g.moveTo(ax, b); g.lineTo(ax, b - 38 * k); g.arc(ax + 16 * k, b - 38 * k, 16 * k, Math.PI, 0); g.lineTo(ax + 32 * k, b); g.fill(); }
  mosaicStrip(g, x - 168 * k, b - 82 * k, 256 * k, 13 * k, k, 3);
  g.fillStyle = pc(c, 'snowHi'); g.beginPath(); g.ellipse(x - 40 * k, b - 84 * k, 130 * k, 7 * k, 0, Math.PI, TAU); g.fill();
  // the gingerbread tower
  const tx = x - 210 * k; g.fillStyle = pmix(c, 'snowTop', 'accent', 0.4); g.fillRect(tx - 18 * k, b - 90 * k, 36 * k, 90 * k);
  g.beginPath(); g.moveTo(tx - 14 * k, b - 90 * k); g.quadraticCurveTo(tx - 12 * k, b - 140 * k, tx, b - 160 * k); g.quadraticCurveTo(tx + 12 * k, b - 140 * k, tx + 14 * k, b - 90 * k); g.fill();
  g.fillStyle = '#5a7fb0'; for (let i = 0; i < 5; i++) for (let q = 0; q < 2; q++) { g.beginPath(); const yy = b - (96 + i * 11) * k; const xx = tx + (q ? 3 : -7) * k * (1 - i * 0.12); g.moveTo(xx, yy); g.lineTo(xx + 3 * k, yy - 5 * k); g.lineTo(xx + 6 * k, yy); g.lineTo(xx + 3 * k, yy + 5 * k); g.fill(); }
  g.fillStyle = pc(c, 'snowHi'); g.beginPath(); g.arc(tx, b - 160 * k, 6 * k, 0, TAU); g.fill();
}
const MOSAIC = ['#e8b04a', '#5aa0b0', '#e07a5f', '#f2d3a0', '#7fb069', '#c56b8c', '#f6efe0'];
function mosaicStrip(g, x, y, w, h, k, seed) {
  const n = Math.max(2, Math.floor(w / (7 * k)));
  for (let i = 0; i < n; i++) { g.fillStyle = MOSAIC[(hash(i * 3.3 + seed) * MOSAIC.length) | 0]; g.fillRect(x + i * w / n + 0.6, y + hash(i + seed) * h * 0.3, w / n - 1.2, h * (0.6 + hash(i * 1.7 + seed) * 0.4)); }
}
function pArches(c, o) {
  const g = c.g; const k = c.k;
  feats(c, o.sp, (x, j, sp) => {
    if (hash(j * 4.9 + o.seed) > (o.dens || 0.7)) return; const xf = x + hash(j * 1.7 + o.seed) * sp * 0.3; if (xf < c.lo || xf > c.hi) return;
    const w = sp * (0.6 + hash(j * 2.2) * 0.4); const h = c.h * (0.55 + hash(j * 3.9) * 0.45); const th = w * 0.18;
    g.fillStyle = pc(c, o.col);
    g.beginPath(); g.moveTo(xf - w / 2 - th, c.base); g.lineTo(xf - w / 2 - th * 0.6, c.base - h * 0.6); g.lineTo(xf - w * 0.25, c.base - h - th * 0.5); g.lineTo(xf + w * 0.2, c.base - h - th * 0.7); g.lineTo(xf + w / 2 + th * 0.6, c.base - h * 0.55); g.lineTo(xf + w / 2 + th, c.base);
    g.lineTo(xf + w / 2, c.base); g.lineTo(xf + w / 2 - th * 0.2, c.base - h * 0.5); g.lineTo(xf + w * 0.15, c.base - h + th * 0.4); g.lineTo(xf - w * 0.22, c.base - h + th * 0.5); g.lineTo(xf - w / 2 + th * 0.2, c.base - h * 0.55); g.lineTo(xf - w / 2, c.base); g.closePath(); g.fill();
    g.fillStyle = pc(c, o.hi, 0.55); g.beginPath(); g.moveTo(xf - w * 0.25, c.base - h - th * 0.5); g.lineTo(xf + w * 0.2, c.base - h - th * 0.7); g.lineTo(xf + w * 0.15, c.base - h + th * 0.4); g.lineTo(xf - w * 0.22, c.base - h + th * 0.5); g.fill();
    g.fillStyle = pc(c, o.hi, 0.3); g.beginPath(); g.moveTo(xf - w / 2 - th, c.base); g.lineTo(xf - w / 2 - th * 0.6, c.base - h * 0.6); g.lineTo(xf - w / 2 + th * 0.2, c.base - h * 0.55); g.lineTo(xf - w / 2, c.base); g.fill();
  });
}
function pCaveBack(c) {
  const g = c.g; const k = c.k; const P = c.P;
  // walls rising to the edges of the cave, with cyan crystal veins
  feats(c, 300, (x, j, sp) => {
    if (x < c.lo - sp || x > c.hi + sp) return;
    const h = c.h * (0.7 + hash(j * 2.9) * 0.3);
    g.fillStyle = pmix(c, 'far', 'skyMid', 0.4); g.beginPath(); g.moveTo(x - sp * 0.6, c.base); g.lineTo(x - sp * 0.2, c.base - h); g.lineTo(x + sp * 0.3, c.base - h * 0.8); g.lineTo(x + sp * 0.7, c.base); g.fill();
    g.strokeStyle = rgbStr(P.farSnow, 0.4); g.lineWidth = 2 * k; g.beginPath(); g.moveTo(x - sp * 0.3, c.base - h * 0.2); g.lineTo(x - sp * 0.1, c.base - h * 0.7); g.lineTo(x + sp * 0.1, c.base - h * 0.6); g.stroke();
  });
}
function pStalactites(c, o) {
  const g = c.g; const k = c.k; const top = c.hy - c.V * 0.62;
  g.fillStyle = pc(c, o.col); g.fillRect(c.lo, top - c.V, c.hi - c.lo, c.V + 2);
  feats(c, o.sp, (x, j, sp) => {
    const xf = x + hash(j * 2.1) * sp * 0.5; if (xf < c.lo || xf > c.hi) return;
    const len = c.h * (0.3 + hash(j * 3.3) * 0.7); const w = len * 0.16;
    g.fillStyle = pc(c, o.col); g.beginPath(); g.moveTo(xf - w, top); g.lineTo(xf, top + len); g.lineTo(xf + w, top); g.fill();
    g.fillStyle = pc(c, o.hi, 0.45); g.beginPath(); g.moveTo(xf, top); g.lineTo(xf, top + len); g.lineTo(xf + w, top); g.fill();
  });
}
function pMesas(c, o) {
  const g = c.g; const k = c.k;
  feats(c, o.sp, (x, j, sp) => {
    if (hash(j * 3.7 + o.seed) > (o.dens || 0.75)) return; const xf = x + hash(j * 1.5 + o.seed) * sp * 0.4; if (xf < c.lo || xf > c.hi) return;
    const w = sp * (0.5 + hash(j * 2.6) * 0.7); const h = c.h * (0.45 + hash(j * 4.4) * 0.55); const butte = hash(j * 7.1) < 0.3;
    g.fillStyle = pc(c, o.col); g.beginPath();
    if (butte) { g.moveTo(xf - w * 0.2, c.base); g.lineTo(xf - w * 0.12, c.base - h * 0.7); g.lineTo(xf - w * 0.08, c.base - h); g.lineTo(xf + w * 0.06, c.base - h); g.lineTo(xf + w * 0.1, c.base - h * 0.7); g.lineTo(xf + w * 0.2, c.base); }
    else { g.moveTo(xf - w * 0.75, c.base); g.lineTo(xf - w * 0.5, c.base - h * 0.6); g.lineTo(xf - w * 0.42, c.base - h); g.lineTo(xf + w * 0.38, c.base - h); g.lineTo(xf + w * 0.48, c.base - h * 0.62); g.lineTo(xf + w * 0.8, c.base); }
    g.fill();
    if (o.snow) { g.fillStyle = pc(c, o.snow, 0.8); if (!butte) g.fillRect(xf - w * 0.42, c.base - h - 2 * k, w * 0.8, 3 * k); }
    if (o.lit) { g.fillStyle = pc(c, o.lit, 0.35); g.beginPath(); g.moveTo(xf + w * 0.38, c.base - h); g.lineTo(xf + w * 0.48, c.base - h * 0.62); g.lineTo(xf + w * 0.8, c.base); g.lineTo(xf + w * 0.3, c.base); g.fill(); }
  });
}
function pCliffs(c, o) {
  const g = c.g; const k = c.k; const P = c.P;
  feats(c, o.sp, (x, j, sp) => {
    if (hash(j * 2.7 + o.seed) > (o.dens || 0.8)) return; const xf = x + hash(j * 1.3 + o.seed) * sp * 0.3; if (xf < c.lo || xf > c.hi) return;
    const w = sp * (0.7 + hash(j * 5.1) * 0.6); const h = c.h * (0.45 + hash(j * 2.2) * 0.55); const sh = hash(j * 9.2) * 0.25;
    g.fillStyle = pc(c, o.col); g.beginPath(); g.moveTo(xf - w * 0.55, c.base + 2);
    g.lineTo(xf - w * 0.48, c.base - h * (0.55 + sh)); g.lineTo(xf - w * 0.36, c.base - h * (0.62 + sh)); g.lineTo(xf - w * 0.3, c.base - h);
    g.lineTo(xf + w * 0.3, c.base - h * 0.97); g.lineTo(xf + w * 0.42, c.base - h * 0.6); g.lineTo(xf + w * 0.55, c.base + 2); g.closePath(); g.fill();
    g.fillStyle = pc(c, o.shade, 0.4); g.beginPath(); g.moveTo(xf + w * 0.3, c.base - h * 0.97); g.lineTo(xf + w * 0.42, c.base - h * 0.6); g.lineTo(xf + w * 0.55, c.base + 2); g.lineTo(xf + w * 0.18, c.base + 2); g.closePath(); g.fill();
    if (o.snow) { g.fillStyle = pc(c, o.snow, 0.92); g.beginPath(); g.moveTo(xf - w * 0.3, c.base - h - 2 * k); g.lineTo(xf + w * 0.3, c.base - h * 0.97 - 2 * k); g.lineTo(xf + w * 0.28, c.base - h * 0.97 + 3 * k); g.lineTo(xf - w * 0.31, c.base - h + 4 * k); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(xf - w * 0.48, c.base - h * (0.55 + sh) - 1.5 * k); g.lineTo(xf - w * 0.36, c.base - h * (0.62 + sh) - 1.5 * k); g.lineTo(xf - w * 0.36, c.base - h * (0.62 + sh) + 2.5 * k); g.lineTo(xf - w * 0.48, c.base - h * (0.55 + sh) + 2.5 * k); g.fill(); }
    if (o.lava && hash(j * 4.7) < 0.6) { g.strokeStyle = rgbStr(P.accent, 0.75); g.lineWidth = 1.6 * k; g.beginPath(); const lx = xf + w * (hash(j) - 0.3) * 0.5; g.moveTo(lx, c.base - h * 0.8); g.lineTo(lx + 4 * k, c.base - h * 0.55); g.lineTo(lx - 2 * k, c.base - h * 0.3); g.stroke(); }
    if (o.steam && hash(j * 6.3) < 0.5) { for (let i = 0; i < 5; i++) { const ph = ((c.t * 0.25 + i / 5 + hash(j)) % 1); g.fillStyle = rgbStr(P.snowHi, 0.22 * (1 - ph)); g.beginPath(); g.arc(xf - w * 0.1 + ph * 26 * k + Math.sin(ph * 6 + j) * 6 * k, c.base - h - ph * 90 * k, (5 + ph * 16) * k, 0, TAU); g.fill(); } }
  });
}
function pIslands(c) {
  const g = c.g; const k = c.k;
  feats(c, 620, (x, j, sp) => {
    if (hash(j * 3.1) > 0.55) return; const xf = x + hash(j * 2.3) * sp * 0.5; if (xf < c.lo || xf > c.hi) return;
    const w = (60 + hash(j * 4.1) * 120) * k; const h = (10 + hash(j * 1.9) * 22) * k;
    g.fillStyle = pc(c, 'near'); g.beginPath(); g.ellipse(xf, c.base, w, h, 0, Math.PI, TAU); g.fill();
    g.beginPath(); for (let i = 1; i < w / (5 * k) * 2 - 1; i++) { const tx = xf - w + i * 5 * k; const e = (tx - xf) / w; const ty = c.base - h * Math.sqrt(Math.max(0, 1 - e * e)); const th = (6 + hash(i + j) * 8) * k; g.moveTo(tx - 2.5 * k, ty + 2); g.lineTo(tx, ty - th); g.lineTo(tx + 2.5 * k, ty + 2); } g.fill();
  });
}
function pIslands2(c) { // low snowy ice ridges on the frozen plain
  const g = c.g; const k = c.k;
  feats(c, 380, (x, j, sp) => { if (hash(j * 2.9) > 0.6) return; const xf = x + hash(j * 1.7) * sp * 0.5; if (xf < c.lo || xf > c.hi) return;
    const w = (80 + hash(j * 3.3) * 160) * k; const h = (6 + hash(j * 4.1) * 12) * k;
    g.fillStyle = pc(c, 'snowTop', 0.85); g.beginPath(); g.moveTo(xf - w, c.base); g.quadraticCurveTo(xf - w * 0.2, c.base - h * 2, xf + w * 0.4, c.base - h); g.lineTo(xf + w, c.base); g.fill();
    g.fillStyle = pc(c, 'near', 0.5); g.fillRect(xf - w, c.base, w * 2, 2 * k); });
}
function pMasts(c) {
  const g = c.g; const k = c.k;
  feats(c, 520, (x, j, sp) => {
    if (hash(j * 5.3) > 0.6) return; const xf = x + hash(j * 2.7) * sp * 0.4; if (xf < c.lo || xf > c.hi) return;
    const L = (70 + hash(j * 3.3) * 50) * k; const hw = (40 + hash(j) * 20) * k; const y = c.base;
    g.fillStyle = pc(c, 'dark'); g.beginPath(); g.moveTo(xf - hw, y - 12 * k); g.lineTo(xf + hw, y - 12 * k); g.lineTo(xf + hw * 0.8, y); g.lineTo(xf - hw * 0.85, y); g.fill();
    g.fillStyle = pc(c, 'snowTop'); g.fillRect(xf - hw * 0.6, y - 15 * k, hw * 1.1, 3 * k);
    g.strokeStyle = pc(c, 'dark'); g.lineWidth = 1.6 * k; g.beginPath(); g.moveTo(xf, y - 12 * k); g.lineTo(xf, y - 12 * k - L * 2); g.stroke();
    g.lineWidth = 0.7 * k; g.beginPath(); g.moveTo(xf, y - 12 * k - L * 2); g.lineTo(xf - hw * 0.9, y - 12 * k); g.moveTo(xf, y - 12 * k - L * 2); g.lineTo(xf + hw * 0.9, y - 12 * k); g.stroke();
  });
}
function pGardens(c) {
  const g = c.g; const k = c.k;
  g.fillStyle = pmix(c, 'snowTop', 'haze', 0.3); g.fillRect(c.lo, c.base - 10 * k, c.hi - c.lo, c.V * 0.1);
  g.fillStyle = pc(c, 'near', 0.55); g.fillRect(c.lo, c.base - 14 * k, c.hi - c.lo, 4 * k); g.fillRect(c.lo, c.base + 6 * k, c.hi - c.lo, 3 * k);
  feats(c, 150, (x, j, sp) => { const xf = x + sp * 0.5; if (xf < c.lo || xf > c.hi) return; drawTreeKind(g, 'topiary', xf, c.base - 12 * k, c.h * (0.6 + hash(j) * 0.3), k, c, j); });
}

/* ---------------- foreground silhouettes (pass in front of the rider) ---------------- */
function fgFeats(c, spU, dens, fn) { fgSlots(c, (x, j, sp) => { const xf = x + sp * (0.35 + hash(j * 3.71) * 0.3); if (xf < c.lo - 300 || xf > c.hi + 300) return; fn(xf, j, sp); }); }
function fgCol(c, a) { return rgbStr(mixRgb(c.P.deep, [10, 8, 20], 0.35), a == null ? 0.95 : a); }
function fgRocks(c) {
  const g = c.g; const k = c.k; g.fillStyle = fgCol(c);
  fgFeats(c, 700, 0.75, (x, j) => {
    const w = (80 + hash(j) * 140) * k; const h = (40 + hash(j * 2) * 90) * k; const y = c.base;
    g.beginPath(); g.moveTo(x - w / 2, y + 10); g.lineTo(x - w * 0.35, y - h * 0.7); g.lineTo(x - w * 0.05, y - h); g.lineTo(x + w * 0.3, y - h * 0.75); g.lineTo(x + w / 2, y + 10); g.fill();
    g.fillStyle = pc(c, 'snowTop', 0.9); g.beginPath(); g.moveTo(x - w * 0.36, y - h * 0.7); g.lineTo(x - w * 0.05, y - h); g.lineTo(x + w * 0.3, y - h * 0.75); g.lineTo(x, y - h * 0.84); g.fill(); g.fillStyle = fgCol(c);
  });
}
function fgBollards(c) {
  const g = c.g; const k = c.k;
  fgFeats(c, 900, 0.7, (x, j) => {
    const y = c.base; const gap = 120 * k;
    for (let i = 0; i < 3; i++) { const bx = x + i * gap; g.fillStyle = fgCol(c); g.fillRect(bx - 9 * k, y - 62 * k, 18 * k, 70 * k); g.fillStyle = pc(c, 'snowTop'); g.beginPath(); g.ellipse(bx, y - 62 * k, 10 * k, 4 * k, 0, 0, TAU); g.fill(); }
    g.strokeStyle = fgCol(c); g.lineWidth = 3 * k; g.beginPath(); for (let i = 0; i < 2; i++) { const bx = x + i * gap; g.moveTo(bx, y - 50 * k); g.quadraticCurveTo(bx + gap / 2, y - 30 * k, bx + gap, y - 50 * k); } g.stroke();
  });
}
function fgBranches(c) {
  const g = c.g; const k = c.k;
  fgFeats(c, 2200, 0.5, (x, j) => { drawTreeKind(g, 'bare', x, c.base + 20, c.V * 0.9, k, Object.assign({}, c, { P: Object.assign({}, c.P, { dark: mixRgb(c.P.deep, [10, 8, 20], 0.35) }) }), j); });
}
function fgIcicles(c) {
  const g = c.g; const k = c.k; const top = -10;
  g.fillStyle = fgCol(c, 0.9);
  fgFeats(c, 520, 0.8, (x, j) => { const len = (60 + hash(j * 2.4) * 120) * k; const w = len * 0.18; g.beginPath(); g.moveTo(x - w * 2, top); g.lineTo(x - w, top + len * 0.4); g.lineTo(x, top + len); g.lineTo(x + w, top + len * 0.3); g.lineTo(x + w * 2.2, top); g.fill(); });
}
function fgCrystals(c) {
  const g = c.g; const k = c.k;
  fgFeats(c, 800, 0.7, (x, j) => {
    const y = c.base + 6; for (let i = 0; i < 3; i++) { const h = (50 + hash(j * 3 + i) * 90) * k; const w = h * 0.22; const cx = x + (i - 1) * w * 1.4; const lean = (i - 1) * 0.25;
      g.fillStyle = fgCol(c); g.beginPath(); g.moveTo(cx - w, y); g.lineTo(cx - w * 0.7 + lean * h, y - h * 0.85); g.lineTo(cx + lean * h, y - h); g.lineTo(cx + w * 0.7 + lean * h, y - h * 0.85); g.lineTo(cx + w, y); g.fill();
      g.fillStyle = pc(c, 'accent', 0.35); g.beginPath(); g.moveTo(cx + lean * h, y - h); g.lineTo(cx + w * 0.7 + lean * h, y - h * 0.85); g.lineTo(cx + w * 0.3, y); g.lineTo(cx + lean * h * 0.5, y); g.fill(); }
  });
}
function fgBoat(c) {
  const g = c.g; const k = c.k;
  fgFeats(c, 1600, 0.6, (x, j) => {
    const y = c.base; const hw = 120 * k; g.fillStyle = fgCol(c); g.beginPath(); g.moveTo(x - hw, y - 50 * k); g.lineTo(x + hw, y - 50 * k); g.lineTo(x + hw * 0.8, y + 10); g.lineTo(x - hw * 0.9, y + 10); g.fill();
    g.fillStyle = pc(c, 'snowTop'); g.fillRect(x - hw * 0.7, y - 54 * k, hw * 1.2, 5 * k);
    g.strokeStyle = fgCol(c); g.lineWidth = 4 * k; g.beginPath(); g.moveTo(x - 10 * k, y - 50 * k); g.lineTo(x - 10 * k, -20); g.stroke(); g.lineWidth = 1.5 * k; g.beginPath(); g.moveTo(x - 10 * k, y - 400 * k); g.lineTo(x + hw, y - 50 * k); g.stroke();
  });
}
function fgBirch(c) {
  const g = c.g; const k = c.k;
  fgFeats(c, 1300, 0.65, (x, j) => {
    const w = (22 + hash(j) * 16) * k; g.fillStyle = pmix(c, 'snowTop', 'body', 0.25); g.fillRect(x - w / 2, -20, w, H + 40);
    g.fillStyle = fgCol(c, 0.9); for (let i = 0; i < 14; i++) { const yy = H * hash(j * 5 + i); g.beginPath(); g.moveTo(x - w / 2, yy); g.lineTo(x - w / 2 + w * (0.4 + hash(i * 3 + j) * 0.5), yy + 2 * k); g.lineTo(x - w / 2, yy + 5 * k); g.fill(); }
    g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(x + w * 0.15, -20, w * 0.35, H + 40);
  });
}
function fgStatue(c) {
  const g = c.g; const k = c.k;
  fgFeats(c, 1500, 0.55, (x, j) => {
    const y = c.base; g.fillStyle = fgCol(c); g.fillRect(x - 34 * k, y - 120 * k, 68 * k, 130 * k); g.fillRect(x - 40 * k, y - 128 * k, 80 * k, 10 * k);
    g.beginPath(); g.ellipse(x, y - 180 * k, 20 * k, 52 * k, 0, 0, TAU); g.fill(); g.beginPath(); g.arc(x + 2 * k, y - 245 * k, 13 * k, 0, TAU); g.fill();
    g.fillStyle = pc(c, 'snowTop', 0.9); g.fillRect(x - 40 * k, y - 132 * k, 80 * k, 5 * k); g.beginPath(); g.ellipse(x + 2 * k, y - 256 * k, 11 * k, 4 * k, 0, 0, TAU); g.fill();
  });
}
function fgHedge(c) {
  const g = c.g; const k = c.k;
  fgFeats(c, 760, 0.8, (x, j) => {
    const y = c.base + 10; const r = (40 + hash(j) * 40) * k; g.fillStyle = fgCol(c); g.beginPath(); g.arc(x, y, r, Math.PI, TAU); g.arc(x + r * 1.1, y, r * 0.8, Math.PI, TAU); g.fill();
    g.fillStyle = pc(c, 'snowTop', 0.95); g.beginPath(); g.ellipse(x, y - r * 0.92, r * 0.7, r * 0.18, 0, Math.PI, TAU); g.ellipse(x + r * 1.1, y - r * 0.74, r * 0.5, r * 0.14, 0, Math.PI, TAU); g.fill();
  });
}
function fgPalm(c) {
  const g = c.g; const k = c.k;
  fgFeats(c, 1700, 0.55, (x, j) => { const P2 = Object.assign({}, c.P, { dark: mixRgb(c.P.deep, [10, 8, 20], 0.3) }); drawTreeKind(g, 'palm', x, c.base + 10, c.V * 0.85, k, Object.assign({}, c, { P: P2 }), j); });
}
function fgAgave(c) {
  const g = c.g; const k = c.k;
  fgFeats(c, 820, 0.7, (x, j) => { const y = c.base + 8; g.fillStyle = fgCol(c); for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * 0.32; const L = (60 + hash(j + i) * 50) * k; g.beginPath(); g.moveTo(x - 7 * k, y); g.quadraticCurveTo(x + Math.cos(a) * L * 0.5, y + Math.sin(a) * L * 0.6, x + Math.cos(a) * L, y + Math.sin(a) * L); g.lineTo(x + 7 * k, y); g.fill(); } });
}
function fgShards(c) {
  const g = c.g; const k = c.k;
  fgFeats(c, 760, 0.75, (x, j) => {
    const y = c.base + 8; const h = (60 + hash(j * 2) * 110) * k; const w = (50 + hash(j) * 80) * k;
    g.fillStyle = fgCol(c); g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x - w * 0.2, y - h); g.lineTo(x + w * 0.1, y - h * 0.8); g.lineTo(x + w / 2, y); g.fill();
    g.fillStyle = pc(c, 'snowTop', 0.7); g.beginPath(); g.moveTo(x - w * 0.2, y - h); g.lineTo(x + w * 0.1, y - h * 0.8); g.lineTo(x - w * 0.12, y - h * 0.82); g.fill();
  });
}
function fgCliff(c) {
  const g = c.g; const k = c.k;
  fgFeats(c, 1100, 0.6, (x, j) => {
    const y = c.base + 10; const h = (120 + hash(j * 2) * 200) * k; const w = (90 + hash(j) * 90) * k;
    g.fillStyle = fgCol(c); g.beginPath(); g.moveTo(x - w, y); g.lineTo(x - w * 0.7, y - h * 0.6); g.lineTo(x - w * 0.5, y - h); g.lineTo(x + w * 0.3, y - h * 0.95); g.lineTo(x + w * 0.5, y - h * 0.5); g.lineTo(x + w * 0.8, y); g.fill();
    g.fillStyle = pc(c, 'snowTop', 0.85); g.fillRect(x - w * 0.5, y - h - 3 * k, w * 0.8, 5 * k);
  });
}

/* ---------------- painter registry (names used by the config manifest) ---------------- */
const R_ = (o) => (c) => pRange(c, o); const H_ = (o) => (c) => pHills(c, o);
const PAINTERS = {
  'generic.range': R_({ sp: 240, hMin: 0.5, hMax: 1, col: 'far', snow: 'farSnow', seed: 11 }),
  'generic.hills': H_({ sp: 300, hMin: 0.4, hMax: 1, col: 'mid', seed: 3 }),
  'zurich.alps': R_({ sp: 210, hMin: 0.35, hMax: 1, col: 'far', snow: 'farSnow', lit: 'farSnow', litA: 0.25, seed: 11, pow: 1.4 }),
  'zurich.hills': H_({ sp: 360, hMin: 0.45, hMax: 1, col: 'mid', trees: true, seed: 5 }),
  'zurich.lake': (c) => pBand(c, { col: 'water', glints: true, sunPath: true }),
  'zurich.city': (c) => pCity(c, { sp: 220, per: 4, col: 'near', col2: 'mid', roof: 'dark', hMin: 0.25, hMax: 0.7, pitch: 0.5, snowRoof: 'farSnow', spires: 0.08, lit: 0.9 }),
  'zurich.grossmunster': (c) => pGrossmunster(c),
  'zurich.trees': (c) => pTrees(c, { sp: 260, kind: 'bare', dens: 0.6 }),
  'alps.peaks': R_({ sp: 260, hMin: 0.4, hMax: 1, col: 'far', snow: 'farSnow', snowDepth: 0.38, lit: 'farSnow', litA: 0.6, litLeft: false, seed: 23, pow: 1.3 }),
  'alps.clouds': (c) => pClouds(c, { sp: 70, col: 'water', a: 0.92 }),
  'alps.ridges': R_({ sp: 200, hMin: 0.3, hMax: 1, col: 'mid', snow: 'farSnow', snowDepth: 0.5, snowMin: 0.2, lit: 'farSnow', litA: 0.45, seed: 31 }),
  'alps.cloudsNear': (c) => pClouds(c, { sp: 90, col: 'fog', a: 0.85 }),
  'alps.pines': (c) => pTrees(c, { sp: 70, kind: 'pine', dens: 0.55, scale: 1 }),
  none: () => {}, // an art-only layer with no procedural stand-in (left out while its image is missing)
  'caverns.back': (c) => pCaveBack(c),
  'caverns.archesFar': (c) => pArches(c, { sp: 420, col: 'far', hi: 'farSnow', seed: 4, dens: 0.8 }),
  'caverns.arches': (c) => pArches(c, { sp: 560, col: 'mid', hi: 'accent', seed: 9, dens: 0.75 }),
  'caverns.ceiling': (c) => pStalactites(c, { sp: 90, col: 'dark', hi: 'farSnow' }),
  'oslo.hillsFar': H_({ sp: 380, hMin: 0.5, hMax: 1, col: 'far', trees: true, seed: 2 }),
  'oslo.hills': H_({ sp: 330, hMin: 0.35, hMax: 0.9, col: 'mid', trees: true, seed: 8 }),
  'oslo.water': (c) => pBand(c, { col: 'water', floes: 'farSnow', floeA: 0.6, sunPath: true }),
  'oslo.islands': (c) => pIslands(c),
  'oslo.city': (c) => pCity(c, { sp: 260, per: 4, col: 'mid', col2: 'near', roof: 'near', style: 'flat', hMin: 0.15, hMax: 0.45, lit: 0.8 }),
  'oslo.opera': (c) => pOperaHouse(c),
  'oslo.masts': (c) => pMasts(c),
  'tundra.mountains': R_({ sp: 260, hMin: 0.3, hMax: 1, col: 'far', snow: 'farSnow', snowDepth: 0.45, lit: 'farSnow', litA: 0.3, seed: 41, pow: 1.6 }),
  'tundra.hills': R_({ sp: 220, hMin: 0.2, hMax: 0.55, col: 'mid', seed: 43, valley: 0.6 }),
  'tundra.ice': (c) => pBand(c, { col: 'water', floes: 'snowTop', floeA: 0.35, glints: true, glintCol: 'farSnow' }),
  'tundra.floes': (c) => pIslands2(c),
  'birch.hillsFar': H_({ sp: 420, hMin: 0.5, hMax: 1, col: 'far', seed: 12 }),
  'birch.treesFar': (c) => pTrees(c, { sp: 55, kind: 'birch', dens: 0.7, seed: 1 }),
  'birch.hills': H_({ sp: 380, hMin: 0.35, hMax: 0.9, col: 'mid', seed: 14 }),
  'birch.trees': (c) => pTrees(c, { sp: 120, kind: 'birch', dens: 0.75, seed: 2 }),
  'birch.treesNear': (c) => pTrees(c, { sp: 260, kind: 'birch', dens: 0.6, seed: 3, scale: 1.3 }),
  'vienna.hills': H_({ sp: 420, hMin: 0.4, hMax: 1, col: 'far', seed: 21 }),
  'vienna.city': (c) => pCity(c, { sp: 260, per: 5, col: 'mid', col2: 'near', roof: 'near', hMin: 0.2, hMax: 0.5, windows: false, pitch: 0.3, spires: 0.06 }),
  'vienna.stephansdom': (c) => pStephansdom(c),
  'vienna.palace': (c) => pPalace(c),
  'vienna.gardens': (c) => pGardens(c),
  'vienna.topiary': (c) => pTrees(c, { sp: 170, kind: 'topiary', dens: 0.8 }),
  'gorge.mesasFar': (c) => pMesas(c, { sp: 460, col: 'far', seed: 1, dens: 0.8 }),
  'gorge.mesas': (c) => pMesas(c, { sp: 380, col: 'mid', seed: 3, lit: 'farSnow', dens: 0.85 }),
  'gorge.walls': (c) => pCliffs(c, { sp: 420, col: 'near', shade: 'dark', snow: 'snowTop', seed: 5, dens: 0.9 }),
  'gorge.arch': (c) => pGorgeArch(c),
  'gorge.wallsNear': (c) => pCliffs(c, { sp: 520, col: 'dark', shade: 'deep', snow: 'snowTop', seed: 7, dens: 0.7 }),
  'barcelona.hills': R_({ sp: 320, hMin: 0.35, hMax: 0.8, col: 'far', seed: 51, valley: 0.7 }),
  'barcelona.sea': (c) => pBand(c, { col: 'water', col2: 'water', sunPath: true, glints: true, glintCol: 'snowHi' }),
  'barcelona.city': (c) => pCity(c, { sp: 220, per: 5, col: 'mid', col2: 'near', roof: 'near', style: 'flat', hMin: 0.15, hMax: 0.5, windows: false, snowRoof: 'snowTop' }),
  'barcelona.sagrada': (c) => pSagrada(c),
  'barcelona.park': (c) => pParkGuell(c),
  'barcelona.palms': (c) => pTrees(c, { sp: 330, kind: 'palm', dens: 0.6 }),
  'volcanic.volcano': (c) => pVolcano(c),
  'volcanic.sea': (c) => pBand(c, { col: 'water', glints: true, glintCol: 'mid', floes: 'near', floeA: 0.8 }),
  'volcanic.cliffs': (c) => pCliffs(c, { sp: 480, col: 'mid', shade: 'dark', snow: 'snowTop', lava: true, steam: true, seed: 2, dens: 0.8 }),
  'volcanic.cliffsNear': (c) => pCliffs(c, { sp: 560, col: 'near', shade: 'deep', snow: 'snowTop', lava: true, seed: 4, dens: 0.65 }),
  'fg.rocks': fgRocks, 'fg.bollards': fgBollards, 'fg.branches': fgBranches, 'fg.icicles': fgIcicles, 'fg.crystals': fgCrystals, 'fg.boat': fgBoat,
  'fg.birch': fgBirch, 'fg.statue': fgStatue, 'fg.hedge': fgHedge, 'fg.palm': fgPalm, 'fg.agave': fgAgave, 'fg.shards': fgShards, 'fg.cliff': fgCliff,
};
function pClouds(c, o) {
  const g = c.g; const k = c.k; g.fillStyle = pc(c, o.col, o.a); g.beginPath();
  feats(c, o.sp, (x, j, sp) => { if (x < c.lo - sp || x > c.hi + sp) return; const r = (30 + hash(j * 2.3) * 34) * k; g.moveTo(x + r, c.base); g.arc(x, c.base - r * 0.2, r, 0, TAU); });
  g.fill(); g.fillRect(Math.max(c.lo, -50), c.base, Math.min(c.hi, W + 50) - Math.max(c.lo, -50), c.V * 0.25);
}
