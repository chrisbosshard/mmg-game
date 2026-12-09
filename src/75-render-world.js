/* ======================================================================
 * World rendering: terrain, gaps, obstacles (procedural or prop art),
 * rideable paths, upgrades, hearts, decor, the rider and the speed effects.
 * ==================================================================== */
const UI_SNOW = '#f4f2f7'; const UI_SCARF = '#f08a24'; // (round 24) the UI's snow and scarf, for the canvas popups and callouts
// (round 24) the canvas text's soft shadow (screen px, like the HUD's): under the thin edge only, never under the fill
/* (round 25) on a GPU canvas the popups, the chain and the trick callout are drawn once into a small sprite (the thin ink
   edge with its blurred shadow, then the snow fill: the same drawing as below) and blitted after that; a blurred
   shadow under stroked text every frame is a filter pass each time. The sprite is in device pixels and is set on whole
   pixels while it matches the zoom (crisp, as drawn directly); it is re-made when the size moves by more than 1 %. */
const TXT = { m: new Map(), frame: 0, ver: 0 };
// [M3-Q] the HUD groups' size on screen (CSS px), measured when the ride starts and on resize, never per frame: the popups and the
// trick callout keep clear of them
const HUDBOX = { lW: 470, lH: 100, rW: 130, rH: 64 };
if (typeof document !== 'undefined' && document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { TXT.ver++; });
function textSprite(text, F, lw, alphabetic, fill) { // F: font size, lw: edge width, both in device px; fill: the letters' colour (snow)
  const Fq = Math.max(4, Math.round(F * 2) / 2); const key = text + '|' + Fq + '|' + (alphabetic ? 1 : 0) + '|' + (fill || '') + '|' + TXT.ver; let q = TXT.m.get(key);
  if (!q) {
    if (TXT.m.size > 24) { let old = null; for (const [k2, v] of TXT.m) if (!old || v.used < old[1].used) old = [k2, v]; cvFree(old[1].c); TXT.m.delete(old[0]); }
    const c = document.createElement('canvas'); let g = c.getContext('2d'); const font = `700 ${Fq}px Rubik, 'Segoe UI', 'Helvetica Neue', Arial, system-ui, sans-serif`; g.font = font; const pad = 20 + Math.ceil(lw);
    const tw = g.measureText(text).width; c.width = Math.ceil(tw) + 2 * pad; c.height = Math.ceil(Fq * 1.5) + 2 * pad; g = c.getContext('2d'); g.font = font;
    const ax = c.width / 2; const ay = alphabetic ? pad + Math.round(Fq * 1.1) : c.height / 2; g.textAlign = 'center'; g.textBaseline = alphabetic ? 'alphabetic' : 'middle'; g.lineJoin = 'round'; g.lineWidth = lw; g.strokeStyle = 'rgba(21,59,70,0.8)';
    g.shadowColor = 'rgba(20,18,48,0.5)'; g.shadowBlur = 8; g.shadowOffsetY = 1; g.strokeText(text, ax, ay); g.shadowColor = 'rgba(0,0,0,0)'; g.shadowBlur = 0; g.shadowOffsetY = 0; g.fillStyle = fill || UI_SNOW; g.fillText(text, ax, ay);
    q = { c, ax, ay, F: Fq, tw }; TXT.m.set(key, q);
  }
  q.used = TXT.frame; return q;
}
// draws text centred on device point (dx, dy) (its middle, or its baseline when alphabetic) at font size F with opacity a;
// [M3b] pop: an extra scale for an animation (the sprite made at F is blitted larger, never re-made per frame); fill as above
function drawTextSprite(text, dx, dy, F, lw, a, alphabetic, pop, fill) {
  const q = textSprite(text, F, lw, alphabetic, fill); const k = F / q.F * (pop || 1); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = a;
  if (Math.abs(k - 1) < 0.004) ctx.drawImage(q.c, Math.round(dx - q.ax), Math.round(dy - q.ay)); else ctx.drawImage(q.c, dx - q.ax * k, dy - q.ay * k, q.c.width * k, q.c.height * k);
  ctx.restore();
}
function softShadow(on) { if (on) { ctx.shadowColor = 'rgba(20,18,48,0.5)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 1; } else { ctx.shadowColor = 'rgba(0,0,0,0)'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; } }
/* (round 25) which rasteriser draws the canvas decides what is cheap. On a graphics card (the normal case in a browser) an
   image blit, a plain rectangle, a circle or a butt-capped line is nearly free, while every large or many-part path is
   rasterised to a coverage mask on the CPU and uploaded, frame after frame; in software rendering a solid path fill is
   the cheapest thing there is and a scaled blit is dear. So the big static shapes (the terrain, rails, set pieces, hazards with
   their outlines) are drawn from cached world-space tiles on a GPU canvas and as plain fills on a software canvas.
   GPU.on: config gpuCanvas ('auto' = any browser whose WebGL reports a hardware renderer: everything but the known software
   renderers (SwiftShader, llvmpipe, "Software ...") and a browser without WebGL; true / false force it), debug.gpuPath
   overrides (the tests set it). Only Chromium's GPU canvas could be measured (round 25): Safari and Firefox get the
   cached path on the strength of the same principle, unmeasured; gpuCanvas: false in config.js is the way back.
   The caches' canvases are counted and capped (gpuMem, GPU.cap below): a phone browser allows a page only so much canvas memory. */
const GPU = { on: (() => {
  if (DBG.gpuPath != null) return !!DBG.gpuPath; if (CFG.gpuCanvas === true || CFG.gpuCanvas === false) return CFG.gpuCanvas;
  try { const c = document.createElement('canvas'); const gl = c.getContext('webgl') || c.getContext('experimental-webgl'); if (!gl) return false;
    const e = gl.getExtension('WEBGL_debug_renderer_info'); const r = String(e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || '');
    const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
    return !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(r); } catch (er) { return false; } // (Safari's masked "Apple GPU" and Firefox's sanitised names count as hardware)
})(), cap: 0, capped: 0, tight: 0 };
/* the caches' canvas memory (4 bytes a pixel): the terrain tiles, the world-layer tiles, the small sprites and the text
   sprites. A canvas that leaves a cache is released at once (width = height = 0: Safari keeps a canvas's memory until
   then), the pools keep only the empty elements. GPU.cap (set each frame from the stage's size: three stages' worth,
   at least 48 MB, at most 192 MB) bounds the total: over it, the largest world-layer drawings go back to being drawn
   directly while they are in view (wlFrame), and if the terrain tiles alone pass it, the terrain is drawn directly for
   the rest of the session (drawTerrainTiles). No canvas is larger than 4096 px high and (400 world px at the tile
   scale + 2) wide, far under a phone's 16.7 M px a canvas. */
function cvBytes(c) { return c ? c.width * c.height * 4 : 0; }
function cvFree(c) { if (c) { c.width = 0; c.height = 0; } return c; }
function gpuMem() {
  let terrain = 0; for (const t of TT.tiles.values()) terrain += cvBytes(t.c) + cvBytes(t.d);
  let layers = 0; for (const o of WL.owners) { const c = o._wl; if (c) for (const t of c.tiles.values()) layers += cvBytes(t.c); }
  let sprites = 0; for (const q of SPR.values()) sprites += cvBytes(q.c); let text = 0; for (const q of TXT.m.values()) text += cvBytes(q.c);
  return { terrain, layers, sprites, text, total: terrain + layers + sprites + text, cap: GPU.cap, capped: GPU.capped };
}
/* (round 25) adaptive resolution: a ride that stays under ~43 frames a second (two 2-second windows in a row) lowers the
   canvas resolution one step: 3/4, then 1/2 of the display's, never under one canvas pixel per CSS pixel. It only goes
   down: what a frame costs depends far more on what is on screen than on anything measured before and after a step, so
   a "did it help" check is not reliable. A steady 30 frames a second (a display or a power-saving mode that caps the
   rate) is left alone. Off in the tests (debug.adapt: false, set by tests/lib.js); adaptiveResolution: false in
   config.js switches it off for everyone. */
const Adapt = { on: DBG.adapt !== false && CFG.adaptiveResolution !== false, k: 1, steps: [0.75, 0.5], i: -1, n: 0, ms: 0, sq: 0, slow: 0, skip: 2, done: false, log: [] };
function adaptTick(ms) {
  const A = Adapt; if (!A.on || A.done || ms > 250) return; A.n++; A.ms += ms; A.sq += ms * ms; if (A.ms < 2000) return;
  const avg = A.ms / A.n; const sd = Math.sqrt(Math.max(0, A.sq / A.n - avg * avg)); A.n = 0; A.ms = 0; A.sq = 0;
  if (A.skip > 0) { A.skip--; return; } // the first windows of a ride and the two after a step load art: not measured
  const capped = avg > 31.5 && avg < 35.5 && sd < 3; // a steady 30 Hz: the display's pace, not the game's
  if (avg > 23 && !capped) A.slow++; else A.slow = 0;
  if (A.slow < 2) return;
  const floorK = 1 / Math.min(2, window.devicePixelRatio || 1); if (A.k <= floorK + 1e-6 || A.i + 1 >= A.steps.length) { A.done = true; return; }
  A.i++; A.k = Math.max(floorK, A.steps[A.i]); A.slow = 0; A.skip = 2; A.log.push([A.k, +avg.toFixed(1)]); resize(); if (A.k <= floorK + 1e-6 || A.i + 1 >= A.steps.length) A.done = true;
}
function resize() {
  const rect = stage.getBoundingClientRect();
  W = Math.max(1, rect.width); H = Math.max(1, rect.height); DPR = Math.min(2, window.devicePixelRatio || 1) * Adapt.k;
  stage.width = Math.round(W * DPR); stage.height = Math.round(H * DPR);
  initFlakes();
}
const flakes = []; const streaks = [];
function initFlakes() {
  const n = Math.round(clamp(W * H / 9000, 40, 140)); flakes.length = 0;
  for (let i = 0; i < n; i++) flakes.push({ x: Math.random() * W, y: Math.random() * H, z: 0.3 + Math.random() * 0.7, ph: Math.random() * TAU });
  streaks.length = 0; for (let i = 0; i < 22; i++) streaks.push({ x: Math.random() * W, y: Math.random() * H, l: 0.5 + Math.random(), z: 0.5 + Math.random() * 0.5 });
}
// prop image for an obstacle / rail kind in the biome at x, scaled for the current zoom
function propSrc(kind, x, seed) {
  const b = BIOME[world.biomeAt(x)]; const v = b && b.props[kind]; if (!v) return null;
  return Array.isArray(v) ? v[Math.min(v.length - 1, ((seed || 0) * v.length) | 0)] : v;
}
function propImg(kind, x, h, seed) {
  const src = propSrc(kind, x, seed); if (!src) return null;
  const px = Math.max(8, h * cam.s * DPR); const sz = Math.ceil(Math.pow(2, Math.ceil(Math.log2(px) * 4) / 4)); return PROP_TINT ? Art.get(src, sz, PROP_TINT.rgb, PROP_TINT.a, true) : Art.get(src, sz); // geometric buckets (19 %), drawn scaled down: few re-rasters while the camera zooms
}

/* ---------------- terrain ---------------- */
// particles in one path per kind and fade level (4 levels) instead of one fill each. (round 25) On a GPU canvas each
// particle is its own circle (drawParticlesGpu): a single circle is a ready-made shape there, while one path of many
// scattered circles is rasterised to a mask as large as their whole spread, every frame
const PART_COL = { spark: [255, 214, 110] };
function drawParticles(P) {
  if (SKIP.has('particles')) return; if (GPU.on) { drawParticlesGpu(P); return; }
  for (const kind of ['snow', 'spark', 'chunk']) {
    for (let lv = 0; lv < 4; lv++) {
      let any = false;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i]; if ((p.kind === kind) !== true) continue; const a = p.life / p.max; if (Math.min(3, (a * 4) | 0) !== lv) continue;
        if (!any) { any = true; ctx.beginPath(); }
        const r = p.size * (kind === 'spark' ? 1 : 0.6 + a * 0.6); ctx.moveTo(p.x + r, p.y); ctx.arc(p.x, p.y, r, 0, TAU);
      }
      if (!any) continue; const a = (lv + 0.5) / 4;
      ctx.fillStyle = kind === 'chunk' ? rgbStr(P.body, a) : kind === 'snow' ? rgbStr(P.snowHi, a * 0.95) : rgbStr(PART_COL[kind], a); ctx.fill();
    }
  }
}
function drawParticlesGpu(P) {
  for (const kind of ['snow', 'spark', 'chunk']) {
    for (let lv = 0; lv < 4; lv++) {
      let any = false;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i]; if ((p.kind === kind) !== true) continue; const a = p.life / p.max; if (Math.min(3, (a * 4) | 0) !== lv) continue;
        if (!any) { any = true; const a2 = (lv + 0.5) / 4; ctx.fillStyle = kind === 'chunk' ? rgbStr(P.body, a2) : kind === 'snow' ? rgbStr(P.snowHi, a2 * 0.95) : rgbStr(PART_COL[kind], a2); }
        const r = p.size * (kind === 'spark' ? 1 : 0.6 + a * 0.6); ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill();
      }
    }
  }
}
// one run of terrain between two holes: its geometry (terrainRunGeom: the sampled ride line, the snow band's thinning f on
// walls, the smoothed line sm of the deep band) and its painting (paintTerrainRun), which the direct draw and the cached
// tiles share
function terrainRunGeom(pts, s, gL, gR) {
  // a hole's banks (gL: the run starts at a hole's landing lip, gR: it ends at a take-off lip): the band ends in an oblique
  // cut along the depth vector and the front face in a vertical edge under its lower corner (see 'terrain breaks')
  const G = { gL, gR, top: Math.min(...pts.map((p) => p[1])) - 400, x0: pts[0][0], lip: null, m: 0 };
  if (gR) { const a = pts[pts.length - 2]; const b = pts[pts.length - 1]; const m = (b[1] - a[1]) / Math.max(1e-3, b[0] - a[0]); pts = pts.concat([[b[0] + HOLE_DX + 8, b[1] + m * (HOLE_DX + 8)]]); G.lip = b; G.m = m; }
  // the snow band is the top surface: where the profile turns steeper than ~55 degrees (the fall of a step, a cliff, a
  // drop) it thins smoothly to nothing by ~65 degrees, so a drop reads as a snow lip, a bare wall and snow again at the foot
  const f0 = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)]; const b = pts[Math.min(pts.length - 1, i + 1)]; const deg = Math.atan2(Math.abs(b[1] - a[1]), Math.max(1e-3, b[0] - a[0])) * 180 / Math.PI; const u = clamp((deg - 55) / 10, 0, 1); return 1 - u * u * (3 - 2 * u); });
  G.f = f0.map((v, i) => { let m = v; for (let j = Math.max(0, i - 2); j <= Math.min(pts.length - 1, i + 2); j++) m = Math.min(m, f0[j] + Math.abs(pts[j][0] - pts[i][0]) / 30); return m; }); // no hard start or stop of the band
  // the deep light-to-dark band follows a smoothed ride line (a moving average over ~20 points), so under a drop it
  // turns a soft diagonal instead of a vertical step (the round-10 'ghost column')
  // (round 13: averaged over a fixed distance, +-240 px, not over a number of points: a drop is sampled every 3 px, so
  // 20 points spanned only 60 px there and the band's lower edge still fell almost vertically under tall drops)
  const yAt = (x) => { let lo = 0; let hi = pts.length - 1; if (x <= pts[0][0]) return pts[0][1]; if (x >= pts[hi][0]) return pts[hi][1]; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (pts[m][0] <= x) lo = m; else hi = m; } const a = pts[lo]; const b = pts[hi]; return a[1] + (b[1] - a[1]) * (x - a[0]) / Math.max(1e-3, b[0] - a[0]); };
  G.sm = pts.map((p) => { let a = 0; for (let k = -6; k <= 6; k++) a += Math.max(yAt(p[0] + k * 40), p[1]); return a / 13; });
  G.pts = pts; return G;
}
// mode 0: the whole run as it has always been drawn (the direct drawing). The cached tiles split it in two, because the
// deep band's lower edge lies 150 SCREEN px under the smoothed line at any zoom: mode 1, the top: the body in the band's
// tone (what 85 % body over the deep fill comes to), the snow bands and the snow line; mode 2, the deep fill: everything
// below the smoothed line itself, which the tiles draw shifted down by that depth at the frame's zoom
// (the band's tone is computed the way the software canvas blends "body at alpha 0.85 over the deep fill" in 8 bits, so the
// tiles' flat tones are the direct drawing's to the level)
function terrainTones(P) { const deep = mixRgb(P.body, P.deep, 0.55); return { deep: rgbStr(deep), band: rgbStr(deep.map((d, c) => Math.round((P.body[c] | 0) * 217 / 255) + (((d | 0) * 39) >> 8))) }; }
function paintTerrainRun(G, P, yBot, s, style, mode) {
  const pts = G.pts; const f = G.f; const sm = G.sm; const top = G.top; ctx.save();
  if (mode === 2) { // only the hole walls bound the deep fill (the oblique cuts are in the snow band, far above it)
    const xa = G.gL ? pts[0][0] + HOLE_DX : G.x0 - 60; const xb = G.gR ? G.lip[0] + HOLE_DX : pts[pts.length - 1][0] + 60; ctx.beginPath(); ctx.rect(xa, top, xb - xa, yBot + 40 - top); ctx.clip();
    ctx.fillStyle = terrainTones(P).deep; ctx.beginPath(); ctx.moveTo(pts[0][0], yBot); for (let j = 0; j < pts.length; j++) ctx.lineTo(pts[j][0], sm[j]); ctx.lineTo(pts[pts.length - 1][0], yBot); ctx.closePath(); ctx.fill(); ctx.restore(); return;
  }
  if (G.gR) { const b = G.lip; const m = G.m; const fx = b[0] + HOLE_DX; const fy = b[1] + m * HOLE_DX + BAND; ctx.beginPath(); ctx.moveTo(G.x0 - 60, top); ctx.lineTo(b[0], top); ctx.lineTo(b[0], b[1]); ctx.lineTo(fx, fy); ctx.lineTo(fx, yBot + 40); ctx.lineTo(G.x0 - 60, yBot + 40); ctx.closePath(); ctx.clip(); }
  if (G.gL) { const p0 = pts[0]; const fx = p0[0] + HOLE_DX; const fy = world.ry(fx) + BAND; const xe = pts[pts.length - 1][0] + 60;
    ctx.beginPath(); ctx.moveTo(p0[0], top); ctx.lineTo(p0[0], p0[1]); ctx.lineTo(fx, fy); ctx.lineTo(fx, yBot + 40); ctx.lineTo(xe, yBot + 40); ctx.lineTo(xe, top); ctx.closePath(); ctx.clip(); }
  // the body: one solid fill (a full-height gradient was the costliest fill of the frame on phones), then a lighter
  // band just under the surface for the light-to-deep fade
  ctx.fillStyle = mode === 1 ? terrainTones(P).band : rgbStr(mixRgb(P.body, P.deep, 0.55)); ctx.beginPath(); ctx.moveTo(pts[0][0], yBot);
  for (const p of pts) ctx.lineTo(p[0], p[1]);
  ctx.lineTo(pts[pts.length - 1][0], yBot); ctx.closePath(); ctx.fill();
  const band = (c, th) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const p of pts) ctx.lineTo(p[0], p[1]); for (let j = pts.length - 1; j >= 0; j--) ctx.lineTo(pts[j][0], pts[j][1] + th * f[j]); ctx.closePath(); ctx.fill(); };
  if (style === 'thinice') { band(rgbStr(mixRgb(P.water, P.snowHi, 0.45), 0.92), 14); }
  else {
    if (mode === 0) { ctx.globalAlpha = 0.85; ctx.fillStyle = rgbStr(P.body); ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const p of pts) ctx.lineTo(p[0], p[1]); for (let j = pts.length - 1; j >= 0; j--) ctx.lineTo(pts[j][0], sm[j] + 150 / s); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1; }
    band(rgbStr(mixRgb(P.snowTop, P.body, 0.35)), BAND); band(rgbStr(P.snowTop), BAND / 2);
  }
  // the bright snow line, only along the snow (it fades out with the band on a wall)
  ctx.strokeStyle = rgbStr(P.snowHi, 0.55); ctx.lineWidth = 3 / s; ctx.beginPath(); let on = false;
  for (let i = 0; i < pts.length; i++) { if (f[i] > 0.5) { if (on) ctx.lineTo(pts[i][0], pts[i][1]); else ctx.moveTo(pts[i][0], pts[i][1]); on = true; } else on = false; }
  ctx.stroke(); ctx.restore();
}
function drawTerrainRun(pts, P, yBot, s, style, gL, gR) { if (pts.length < 2) return; paintTerrainRun(terrainRunGeom(pts, s, gL, gR), P, yBot, s, style, 0); }
// the terrain between xa and xb as runs split at the holes; a drop (a 'kick' gap) is part of its run, sampled finely
function terrainRuns(xa, xb, stepX, cb) {
  const w = world; let pts = []; let runFrom = null; const flush = (to) => { if (pts.length) cb(pts, runFrom, to || null); pts = []; runFrom = null; };
  for (let x = xa; x <= xb + stepX; x += stepX) {
    const gp = w.gapAt(x);
    if (gp && gp.kind === 'kick') { const n = Math.max(4, Math.ceil((gp.x1 - gp.x0) / 3)); for (let k = 0; k <= n; k++) { const xx = lerp(gp.x0, gp.x1, k / n); pts.push([xx, w.ry(xx)]); } x = gp.x1 - stepX + 0.01; continue; } // a drop: one unbroken hillside, sampled finely so the lip stays round
    if (gp) { if (pts.length) { pts.push([gp.x0, w.ry(gp.x0)]); flush(gp); } x = gp.x1 - stepX + 0.01; continue; } // a hole (snow bridges are drawn separately over their gorge)
    if (!pts.length) { const gPrev = w.gaps.find((q) => q.kind !== 'kick' && Math.abs(q.x1 - x) <= stepX); if (gPrev) { pts.push([gPrev.x1, w.ry(gPrev.x1)]); runFrom = gPrev; } }
    pts.push([x, w.ry(x)]);
  }
  flush();
}
/* (round 25) the terrain on a GPU canvas: world-space tiles, TT.W world px wide, each rendered once (the same painting
   as the direct draw, into two canvases at the tile scale TT.ts: the top and the deep fill, see paintTerrainRun) and
   then only blitted; below a tile the body is one opaque rectangle per stretch of solid ground. The tile scale follows the camera's zoom in steps (a tile is drawn up
   to 12 % smaller or larger than rendered; a stale tile is re-rendered one per frame); a biome change cross-fades
   the two biomes' tiles (the palette mix is linear, so that is the same colour), nothing is re-rendered for it. */
// a tile is always drawn resampled (it sits at a fraction of a pixel and up to 2 % off its scale), which softens thin
// lines by about half a pixel. On a 1x display that would show, so there the tiles hold twice the resolution and are
// drawn scaled down (crisp); on a 2x display half a device pixel is a quarter of a CSS pixel and the tiles stay 1:1
function tileQ() { return clamp(2 / DPR, 1, 2); }
const TT = { W: 400, tiles: new Map(), pool: [], ts: 0, world: null, dpr: 0, frame: 0, renders: 0, off: false, soft: DBG.tileSoft !== false };
function ttClear() { for (const t of TT.tiles.values()) TT.pool.push(cvFree(t.c), cvFree(t.d)); TT.tiles.clear(); if (TT.pool.length > 24) TT.pool.length = 24; }
function ttRender(t, b, i) {
  const w = world; const T = TT; const X0 = i * T.W; const X1 = X0 + T.W; const ts = T.ts; const k = ts * DPR * tileQ(); const P = BIOME[b].P; const M = 300; const stepX = 11 / ts;
  const runs = []; terrainRuns(Math.floor((X0 - M) / stepX) * stepX, X1 + M, stepX, (pts, gL, gR) => { if (pts.length >= 2) runs.push(terrainRunGeom(pts, ts, gL, gR)); });
  // the two canvases' heights: the top from just above the highest snow in the tile to just below its snow band, the
  // deep fill from just above the smoothed line's highest point in the tile to just below its lowest
  let ymin = 1e9; let ymax = -1e9; let smin = 1e9; let smax = -1e9; const e = 4 / k;
  for (const G of runs) for (let j = 0; j < G.pts.length; j++) { const x = G.pts[j][0]; if (x < X0 - e - stepX || x > X1 + e + stepX) continue; const y = G.pts[j][1]; if (y < ymin) ymin = y; if (y > ymax) ymax = y; const m = G.sm[j]; if (m < smin) smin = m; if (m > smax) smax = m; }
  if (ymin > ymax) { ymin = ymax = smin = smax = w.ry(X0); } // all hole: empty tiles
  const cw = Math.ceil(T.W * k) + 2; const mk = (c, y0, y1, mode) => { const top = y0 - 6 - 4 / ts; const ch = clamp(Math.ceil((y1 + 6 - top) * k), 1, 4096); c.width = cw; c.height = ch; const g = c.getContext('2d', T.soft ? { willReadFrequently: true } : undefined);
    g.setTransform(k, 0, 0, k, 1 - X0 * k, -top * k); const bot = top + ch / k; const saved = ctx; ctx = g; try { for (const G of runs) paintTerrainRun(G, P, bot + 60, ts, null, mode); } finally { ctx = saved; } return [top, bot]; };
  if (!t) t = { c: T.pool.pop() || document.createElement('canvas'), d: T.pool.pop() || document.createElement('canvas') };
  const [top, bot] = mk(t.c, ymin, ymax + BAND + 4, 1); const [dtop, dbot] = mk(t.d, smin, smax, 2);
  // the solid ground below the tiles: everything but the holes (a hole's walls are the vertical edges HOLE_DX right of its lips)
  const solid = []; let a = X0 - 1 / k; const xe = X1 + 1 / k; const holes = w.gaps.filter((q) => q.kind !== 'kick' && q.x1 + HOLE_DX > a && q.x0 + HOLE_DX < xe).sort((p, q) => p.x0 - q.x0);
  for (const q of holes) { if (q.x0 + HOLE_DX > a) solid.push([a, q.x0 + HOLE_DX]); a = Math.max(a, q.x1 + HOLE_DX); } if (a < xe) solid.push([a, xe]);
  const tones = terrainTones(P); t.b = b; t.i = i; t.ts = ts; t.k = k; t.x = X0 - 1 / k; t.top = top; t.bot = bot; t.dtop = dtop; t.dbot = dbot; t.solid = solid; t.band = tones.band; t.deep = tones.deep; T.renders++;
  return t;
}
function drawTerrainTiles(x0, x1, yBot, s) {
  const T = TT; const w = world; const bl = Backdrop.blend; T.frame++;
  if (T.frame % 30 === 0 && GPU.cap > 0) { let b = 0; for (const t of T.tiles.values()) b += cvBytes(t.c) + cvBytes(t.d); if (b > GPU.cap) { T.off = true; GPU.capped++; ttClear(); return false; } } // (the memory cap, see gpuMem: the caller draws the terrain directly from here on)
  const A = bl.A; const B = bl.B !== bl.A && bl.f > 0.004 ? bl.B : null; const f = bl.f; let budget = 1; const D = 150 / s; // the deep fill starts 150 screen px under the smoothed line
  const i0 = Math.floor(x0 / T.W); const i1 = Math.floor(x1 / T.W);
  const get = (b, i, must) => { const key = b + ':' + i; let t = T.tiles.get(key);
    if (!t) { if (!must && budget <= 0) return null; if (!must) budget--; t = ttRender(null, b, i); T.tiles.set(key, t); }
    else if (t.ts !== T.ts && budget > 0) { budget--; ttRender(t, b, i); }
    return t; };
  // four layers per tile, bottom to top: the band's tone down to the screen's foot, the top tile, the deep tone from under
  // the deep tile down, the deep tile. At a biome boundary each layer is drawn for the old biome and then, at the
  // blend's strength, for the new one (layer by layer, so every pixel ends as the mix of the two biomes' colours)
  const rects = (t, col, y) => { ctx.fillStyle = col; for (const q of t.solid) ctx.fillRect(q[0], y, q[1] - q[0], yBot - y); };
  const layer = (t, n) => { if (n === 0) rects(t, t.band, t.bot - 2 / t.k); else if (n === 1) ctx.drawImage(t.c, t.x, t.top, t.c.width / t.k, t.c.height / t.k); else if (n === 2) rects(t, t.deep, t.dbot + D - 2 / t.k); else ctx.drawImage(t.d, t.x, t.dtop + D, t.d.width / t.k, t.d.height / t.k); };
  // (a layer at a time across all the tiles, not a tile at a time: a tile's rectangles end on a fraction of a pixel, and
  // the next tile's lower layer over this tile's upper one left a 1-px seam a few levels off)
  const row = []; for (let i = i0; i <= i1; i++) row.push([get(A, i, true), B ? get(B, i, f > 0.03) : null]);
  for (let n = 0; n < 4; n++) for (const [tA, tB] of row) { layer(tA, n); if (tB) { ctx.globalAlpha = f; layer(tB, n); ctx.globalAlpha = 1; } }
  if (budget > 0 && (i1 + 1) * T.W + T.W < w.pts[w.pts.length - 2].x) { get(A, i1 + 1, false); if (B && budget > 0) get(B, i1 + 1, false); } // the tile about to scroll in, ahead of time
  for (const [key, t] of T.tiles) if (t.i < i0 - 1 || t.i > i1 + 2 || (t.b !== A && t.b !== bl.B)) { T.tiles.delete(key); cvFree(t.c); cvFree(t.d); if (T.pool.length < 24) T.pool.push(t.c, t.d); }
  return true;
}
/* (round 25) static world drawings on a GPU canvas (rails, benches, walls, the set pieces' structures): the same idea as the
   terrain tiles. wlDraw(owner, sig, P, paint): `paint` draws the thing in world coordinates with the global ctx; it runs
   once against a recorder that only notes where it draws (per 400-px tile column, so each tile's canvas is just as tall
   as what is in it), then once per tile into that tile's canvas, and after that the tiles are blitted. Re-rendered when
   the tile scale moves (stale tiles: WL.budget per frame), when a picture it uses arrives or gets a new size (round 26:
   the sources its painting asked about, and their change counts Art.ver; before, any picture arriving anywhere) or `sig` changes; not
   used while the palette is moving at a biome boundary (wlDraw returns false: the caller draws directly). Tiles abut
   exactly (the source rectangle leaves out the 1 px border): Chromium does not anti-alias the edges of an upright
   image, so every pixel is drawn once, translucent drawings included. WLPART: 0 everything (direct), 1 the static part
   (into a tile), 2 the moving part (every frame, over the tiles). */
const WL = { on: GPU.on && DBG.worldCache !== false, TW: 400, owners: new Set(), pool: [], budget: 0, frame: 0, renders: 0, x0: 0, x1: 0, a: 0, e: 0, snap: DBG.snapTiles != null ? !!DBG.snapTiles : !/Chrome\/|Chromium\//.test(navigator.userAgent), soft: DBG.tileSoft !== false };
let WLPART = 0;
const WL_GRAD = { addColorStop() {} };
function wlRec(TW) {
  let m = [1, 0, 0, 1, 0, 0]; const stack = []; let cx = 0; let cy = 0; let sx = 0; let sy = 0; let has = false; let lw = 1;
  const rec = { B: new Map(), pad: 2, bad: false, ctx: null }; const B = rec.B;
  const add = (i, y0, y1) => { const q = B.get(i); if (!q) B.set(i, [y0, y1]); else { if (y0 < q[0]) q[0] = y0; if (y1 > q[1]) q[1] = y1; } };
  const seg = (x1, y1, x2, y2) => {
    if (x2 < x1) { const a = x1; x1 = x2; x2 = a; const b = y1; y1 = y2; y2 = b; }
    const i1 = Math.floor(x1 / TW); const i2 = Math.floor(x2 / TW);
    if (i1 === i2) { add(i1, Math.min(y1, y2), Math.max(y1, y2)); return; }
    if (i2 - i1 > 300) { rec.bad = true; return; }
    const dy = (y2 - y1) / (x2 - x1);
    for (let i = i1; i <= i2; i++) { const xa = Math.max(x1, i * TW); const xb = Math.min(x2, (i + 1) * TW); const ya = y1 + (xa - x1) * dy; const yb = y1 + (xb - x1) * dy; add(i, Math.min(ya, yb), Math.max(ya, yb)); }
  };
  const fin = (...a) => { for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) return false; return true; };
  const tp = (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  const mv = (x, y) => { if (!fin(x, y)) return; const p = tp(x, y); cx = sx = p[0]; cy = sy = p[1]; has = true; };
  const ln = (x, y) => { if (!fin(x, y)) return; const p = tp(x, y); if (has) seg(cx, cy, p[0], p[1]); else { sx = p[0]; sy = p[1]; has = true; seg(p[0], p[1], p[0], p[1]); } cx = p[0]; cy = p[1]; };
  const close = () => { if (has) { seg(cx, cy, sx, sy); cx = sx; cy = sy; } };
  const box = (x, y, w, h) => { if (!fin(x, y, w, h)) return; const a = tp(x, y); const b = tp(x + w, y); const c = tp(x + w, y + h); const d = tp(x, y + h); seg(a[0], a[1], b[0], b[1]); seg(b[0], b[1], c[0], c[1]); seg(c[0], c[1], d[0], d[1]); seg(d[0], d[1], a[0], a[1]); };
  const sf = () => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])); const note = () => { rec.pad = Math.max(rec.pad, lw * sf() * 2 + 2); };
  const text = (c, t, x, y) => { if (!fin(x, y)) return; const fs = parseFloat((String(c.font || '').match(/(\d+(\.\d+)?)px/) || [0, 20])[1]); const tw = c.measureText(t).width; box(x - tw, y - fs, 2 * tw, 2 * fs); };
  const c = {
    save() { stack.push(m.slice()); }, restore() { if (stack.length) m = stack.pop(); },
    translate(x, y) { if (!fin(x, y)) return; m[4] += m[0] * x + m[2] * y; m[5] += m[1] * x + m[3] * y; },
    scale(x, y) { if (!fin(x, y)) return; m[0] *= x; m[1] *= x; m[2] *= y; m[3] *= y; },
    rotate(a) { if (!fin(a)) return; const co = Math.cos(a); const si = Math.sin(a); const a0 = m[0]; const a1 = m[1]; m[0] = a0 * co + m[2] * si; m[1] = a1 * co + m[3] * si; m[2] = -a0 * si + m[2] * co; m[3] = -a1 * si + m[3] * co; },
    transform(a, b, c2, d, e, f) { if (!fin(a, b, c2, d, e, f)) return; const n = [m[0] * a + m[2] * b, m[1] * a + m[3] * b, m[0] * c2 + m[2] * d, m[1] * c2 + m[3] * d, m[0] * e + m[2] * f + m[4], m[1] * e + m[3] * f + m[5]]; m = n; },
    setTransform() { rec.bad = true; }, resetTransform() { rec.bad = true; }, getTransform() { rec.bad = true; return new DOMMatrix(); },
    beginPath() { has = false; }, moveTo: mv, lineTo: ln, closePath: close,
    quadraticCurveTo(a, b, x, y) { const ox = cx; const oy = cy; const h0 = has; ln(a, b); ln(x, y); if (h0) seg(cx, cy, ox, oy); },
    bezierCurveTo(a, b, c2, d, x, y) { const ox = cx; const oy = cy; const h0 = has; ln(a, b); ln(c2, d); ln(x, y); if (h0) seg(cx, cy, ox, oy); },
    arc(x, y, r, a0, a1) { if (!fin(x, y, r, a0, a1)) return; ln(x + r * Math.cos(a0), y + r * Math.sin(a0)); box(x - r, y - r, 2 * r, 2 * r); const p = tp(x + r * Math.cos(a1), y + r * Math.sin(a1)); cx = p[0]; cy = p[1]; },
    ellipse(x, y, rx, ry, rot, a0, a1) { if (!fin(x, y, rx, ry)) return; const r = Math.max(rx, ry); ln(x, y); box(x - r, y - r, 2 * r, 2 * r); },
    arcTo(x1, y1, x2, y2) { ln(x1, y1); ln(x2, y2); },
    rect(x, y, w, h) { box(x, y, w, h); mv(x, y); }, roundRect(x, y, w, h) { box(x, y, w, h); mv(x, y); },
    fill() { close(); }, clip() { close(); }, stroke() { note(); },
    fillRect: box, clearRect: box, strokeRect(x, y, w, h) { box(x, y, w, h); note(); },
    drawImage(img, ...a) { if (a.length >= 8) box(a[4], a[5], a[6], a[7]); else if (a.length >= 4) box(a[0], a[1], a[2], a[3]); else box(a[0], a[1], img.width, img.height); },
    fillText(t, x, y) { text(this, t, x, y); }, strokeText(t, x, y) { text(this, t, x, y); note(); },
    measureText(t) { const f = stageCtx.font; stageCtx.font = this.font || f; const r = stageCtx.measureText(t); stageCtx.font = f; return r; },
    createLinearGradient: () => WL_GRAD, createRadialGradient: () => WL_GRAD, createConicGradient: () => WL_GRAD, createPattern: () => null,
    setLineDash() {}, getLineDash: () => [], isPointInPath: () => false, isPointInStroke: () => false
  };
  Object.defineProperty(c, 'lineWidth', { get: () => lw, set: (v) => { if (Number.isFinite(v) && v > 0) lw = v; } });
  Object.defineProperty(c, 'shadowBlur', { get: () => 0, set: (v) => { if (v > 0) rec.pad = Math.max(rec.pad, v * 3); } });
  rec.ctx = c; return rec;
}
// the stage's drawing state that a painting may rely on without setting it (the cap and join of its strokes, ...)
const WL_STATE = ['lineCap', 'lineJoin', 'miterLimit', 'lineWidth', 'font', 'textAlign', 'textBaseline', 'fillStyle', 'strokeStyle', 'imageSmoothingEnabled', 'imageSmoothingQuality'];
function wlRender(c, t, i, yb, paint, pal) {
  const TW = WL.TW; const ts = TT.ts; const k = ts * DPR * tileQ(); const pad = c.pad + 3 / k; const top = yb[0] - pad; const ch = clamp(Math.ceil((yb[1] + pad - top) * k), 1, 4096); const sw = TW * k;
  if (!t) t = { c: WL.pool.pop() || document.createElement('canvas') };
  const cv = t.c; cv.width = Math.ceil(sw) + 2; cv.height = ch; const g = cv.getContext('2d', WL.soft ? { willReadFrequently: true } : undefined);
  for (const key of WL_STATE) g[key] = ctx[key];
  g.setTransform(k, 0, 0, k, 1 - i * TW * k, -top * k);
  const saved = ctx; const part = WLPART; const tr = Art.track = new Set(); ctx = g; WLPART = 1; try { paint(); } finally { ctx = saved; WLPART = part; Art.track = null; }
  if (tr.size) { if (!c.deps) c.deps = []; for (const q of tr) if (!c.deps.includes(q)) { c.deps.push(q); c.av += Art.ver(q); } } // a source only this tile's painting asked about
  t.ts = ts; t.k = k; t.top = top; t.sw = sw; t.ver = c.ver; t.pal = pal; t.dpr = DPR; WL.renders++; return t;
}
function wlDraw(o, sig, P, paint) {
  const bl = Backdrop.blend; if (!WL.on || WLPART !== 0 || !bl || P !== BIOME[bl.A].P || !(TT.ts > 0)) return false;
  let c = o._wl; let av = 0; if (c && c.deps) for (let i = 0; i < c.deps.length; i++) av += Art.ver(c.deps[i]);
  if (!c || c.sig !== sig || c.av !== av || c.world !== world) {
    const rec = wlRec(WL.TW); const saved = ctx; const part = WLPART; const tr = Art.track = new Set(); ctx = rec.ctx; WLPART = 1; try { paint(); } catch (e) { rec.bad = true; } finally { ctx = saved; WLPART = part; Art.track = null; }
    if (!c) c = o._wl = { tiles: new Map(), ver: 0 };
    c.deps = tr.size ? Array.from(tr) : null; av = 0; if (c.deps) for (let i = 0; i < c.deps.length; i++) av += Art.ver(c.deps[i]);
    c.sig = sig; c.av = av; c.world = world; c.B = rec.B; c.pad = rec.pad; c.bad = rec.bad; c.ver++;
  }
  if (c.bad) return false;
  WL.owners.add(o); c.used = WL.frame;
  if (c.rest || (GPU.tight > WL.frame && !c.tiles.size)) return false; // (the memory cap, wlFrame: drawn directly while it is in view; nothing new is cached for ten seconds after the cap bit)
  const TW = WL.TW; const i0 = Math.floor(WL.x0 / TW); const i1 = Math.floor(WL.x1 / TW);
  for (const [i, yb] of c.B) {
    if (i < i0 || i > i1) continue;
    let t = c.tiles.get(i); const stale = t && (t.ts !== TT.ts || t.ver !== c.ver || t.pal !== bl.A || t.dpr !== DPR);
    if (!t || (stale && WL.budget > 0)) { if (t) WL.budget--; t = wlRender(c, t, i, yb, paint, bl.A); c.tiles.set(i, t); }
    // Chromium does not anti-alias an upright image's edges, so there two tiles abut exactly wherever they fall (checked).
    // Other browsers may anti-alias them, and an anti-aliased edge between two tiles is a hairline seam: there
    // (WL.snap) a tile's left and right edges are set on whole device pixels (the world transform is a scale and a
    // shift), which stretches the tile by under a pixel. debug.snapTiles forces it either way (the tests look at both)
    const xl = WL.a > 0 ? (Math.round(i * TW * WL.a + WL.e) - WL.e) / WL.a : i * TW; const xr = WL.a > 0 ? (Math.round((i + 1) * TW * WL.a + WL.e) - WL.e) / WL.a : (i + 1) * TW;
    ctx.drawImage(t.c, 1, 0, t.sw, t.c.height, xl, t.top, xr - xl, t.c.height / t.k);
  }
  if (WL.budget > 0 && c.B.has(i1 + 1) && !c.tiles.has(i1 + 1)) { WL.budget--; c.tiles.set(i1 + 1, wlRender(c, null, i1 + 1, c.B.get(i1 + 1), paint, bl.A)); } // the tile about to scroll in, ahead of time (so the tiles of several things do not all fall due on the frame the view crosses a tile edge)
  for (const [i, t] of c.tiles) if (i < i0 - 1 || i > i1 + 2) { c.tiles.delete(i); cvFree(t.c); if (WL.pool.length < 16) WL.pool.push(t.c); }
  return true;
}
// once a frame: the frame's view and budget; the tiles of things that are no longer drawn go back to the pool
function wlFree(c) { for (const t of c.tiles.values()) { cvFree(t.c); if (WL.pool.length < 16) WL.pool.push(t.c); } c.tiles.clear(); }
function wlFrame(x0, x1) {
  WL.frame++; WL.x0 = x0; WL.x1 = x1; WL.budget = 2;
  const m = ctx.getTransform(); if (WL.snap && m.b === 0 && m.c === 0 && m.a > 0) { WL.a = m.a; WL.e = m.e; } else WL.a = 0; // the world's transform in device px (for the tiles' edges)
  GPU.cap = DBG.gpuMemCap > 0 ? DBG.gpuMemCap : clamp(canvas.width * canvas.height * 12, 48e6, 192e6);
  if (WL.frame % 30 !== 0) return;
  for (const o of WL.owners) { const c = o._wl; if (c && WL.frame - c.used < 60) continue; if (c) { wlFree(c); o._wl = null; } WL.owners.delete(o); }
  // the memory cap: the largest drawings first go back to direct drawing (for as long as they stay in view)
  const M = gpuMem(); if (M.total <= GPU.cap) return;
  const own = []; for (const o of WL.owners) { let n = 0; for (const t of o._wl.tiles.values()) n += cvBytes(t.c); own.push([n, o]); } own.sort((p, q) => q[0] - p[0]); let b = M.total;
  for (const [n, o] of own) { if (b <= GPU.cap * 0.8 || n === 0) break; wlFree(o._wl); o._wl.rest = true; b -= n; GPU.capped++; }
  GPU.tight = WL.frame + 600;
}
// (round 25) small drawings that only move, scale or fade (a pick-up's glow and icon, the shield bubble, a speed strip's
// chevron) as sprites on a GPU canvas: drawn once per tile scale, centred on (0, 0) within +-hw, +-hh world px, then
// blitted. Their curved strokes and little polygons each cost a path a frame otherwise
const SPR = new Map();
function sprite(key, hw, hh, paint) {
  const k = TT.ts * DPR * tileQ(); let q = SPR.get(key);
  if (!q || q.k !== k) {
    const c = q ? q.c : document.createElement('canvas'); c.width = Math.ceil(2 * hw * k); c.height = Math.ceil(2 * hh * k); const g = c.getContext('2d');
    for (const key2 of WL_STATE) g[key2] = ctx[key2]; g.setTransform(k, 0, 0, k, hw * k, hh * k);
    const saved = ctx; ctx = g; try { paint(g); } finally { ctx = saved; }
    q = { c, k, hw, hh }; SPR.set(key, q);
  }
  return q;
}
function drawSprite(q, x, y, sc) { ctx.drawImage(q.c, x - q.hw * sc, y - q.hh * sc, 2 * q.hw * sc, 2 * q.hh * sc); }
// (round 26) drawSurfaceMarks (ovals, strokes and specks on the snow) was never called since round 25 and is removed: the
// only marks drawn on the ground were the shoreline connector's (drawConnectorFX), which now read as snow
/* ---------------- terrain breaks ----------------
 * We look at the slope from the front-left and slightly above: the body fill is the hill's front face and the snow band
 * its top surface (the ride line is the back edge, the band's lower edge the front edge). That is all the depth there
 * is, with one depth vector for the whole game: from a front corner to its back corner it goes HOLE_DX to the left and
 * BAND up, so left-facing walls show and right-facing ones do not.
 *  - drops, steps, kickers, terraces, cliffs (the ground goes on below the lip as one mass): no edge graphics at all; the
 *    band thins to nothing where the profile is steeper than ~55-65 degrees (drawTerrainRun), so a drop reads as a snow
 *    lip, a bare wall in the body tone and snow again at the foot;
 *  - holes (gaps the rider jumps): the landing bank's band ends in an oblique cut from the lip corner down and to the
 *    right to its front edge, and the bank's left wall hangs below that cut, the cut its top edge, darker than the front
 *    face; the take-off bank's band ends in the parallel cut and its front face in a plain vertical edge under the
 *    cut's lower corner. Nothing stands in the hole: the backdrop shows through. The landing corner is the physics lip. */
const BAND = 26; const HOLE_DX = 22;
const GORGE_WALL = { alps: 'ice', caverns: 'ice', tundra: 'ice', gorge: 'red', volcanic: 'basalt', zurich: 'stone', oslo: 'stone' };
const wallToneCache = { P: null, m: new Map() };
function wallTone(P, style) { // the landing wall: the body darkened (it faces away from the low sun), tinted by the ground's material
  if (wallToneCache.P !== P) { wallToneCache.P = P; wallToneCache.m.clear(); }
  let T = wallToneCache.m.get(style); if (T) return T;
  const tint = style === 'ice' ? P.mid : style === 'red' ? P.near : style === 'basalt' ? [30, 22, 30] : style === 'stone' ? P.dark : P.deep;
  const c = mixRgb(mixRgb(P.body, P.deep, 0.62), tint, 0.22); const lum = (q) => q[0] * 0.3 + q[1] * 0.59 + q[2] * 0.11;
  const front = mixRgb(P.body, P.deep, 0.2); const wall = lum(c) > lum(front) * 0.78 ? mixRgb(c, [10, 10, 22], 0.3) : c;
  T = { wall: rgbStr(wall), facet: rgbStr(mixRgb(wall, front, 0.18)), low: rgbStr(mixRgb(wall, [8, 8, 18], 0.35)), glow: style === 'basalt' ? P.accent : null, ice: style === 'ice' };
  wallToneCache.m.set(style, T); return T;
}
// the hole's landing wall (left-facing, under the oblique end of the landing bank's band), running off-screen below
function drawGapFill(g, P, yBot, t) {
  if (g.kind === 'kick') return; // drops: no edge graphics
  const w = world; const T = wallTone(P, GORGE_WALL[w.biomeAt(g.x0)] || 'rock');
  const px = g.x1; const py = w.ry(px); const fx = px + HOLE_DX; const fy = w.ry(fx) + BAND; const yb = yBot + 20;
  const gr = ctx.createLinearGradient(0, py, 0, Math.min(yb, py + 520)); gr.addColorStop(0, T.wall); gr.addColorStop(1, T.low);
  ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(fx, fy); ctx.lineTo(fx, yb); ctx.lineTo(px, yb); ctx.closePath(); ctx.fill();
  if (T.glow) { const a = 0.16 + 0.06 * Math.sin(t * 2 + g.x0); const yl = Math.max(g.lipY, g.landY); const gg = ctx.createLinearGradient(0, yl + 70, 0, yl + 420); gg.addColorStop(0, rgbStr(T.glow, 0)); gg.addColorStop(1, rgbStr(T.glow, a * 2.2)); ctx.fillStyle = gg; ctx.fillRect(g.x0, yl + 70, px - g.x0, 900); } // lava glow rising from the crack
}
function drawSnowBridge(g, P) { // a thin snow slab over the gorge; it sags and cracks as a slow rider loads it
  const f = clamp(g.t / (g.len / g.vNeed), 0, 1); const w = world;
  ctx.fillStyle = rgbStr(mixRgb(P.snowTop, P.body, 0.15)); ctx.beginPath(); ctx.moveTo(g.x0, w.ry(g.x0));
  for (let x = g.x0; x <= g.x1; x += 12) ctx.lineTo(x, w.ry(x));
  for (let x = g.x1; x >= g.x0; x -= 12) ctx.lineTo(x, w.ry(x) + 16 + 6 * Math.sin(Math.PI * (x - g.x0) / (g.x1 - g.x0)));
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = rgbStr(P.snowTop); ctx.beginPath(); ctx.moveTo(g.x0, w.ry(g.x0)); for (let x = g.x0; x <= g.x1; x += 12) ctx.lineTo(x, w.ry(x)); for (let x = g.x1; x >= g.x0; x -= 12) ctx.lineTo(x, w.ry(x) + 6); ctx.fill();
  ctx.strokeStyle = rgbStr(P.deep, 0.35 + f * 0.5); ctx.lineWidth = 1.5 + f * 1.5; ctx.beginPath();
  for (let x = g.x0 + 20; x < g.x1 - 10; x += 45) { const y = w.ry(x); ctx.moveTo(x, y + 2); ctx.lineTo(x + 12 + hash(x) * 10, y + 9); if (hash(x * 3) < f) { ctx.moveTo(x + 12, y + 9); ctx.lineTo(x + 30, y + 4); } }
  ctx.stroke();
}
/* ---------------- obstacles ---------------- */
// one visual language: every hazard (all of them stand on the ground, every biome) is a dark silhouette with a snow cap and a
// warm-red rim light that pulses once it is within reaction distance; every rideable carries the scarf-orange
// edge strip; decor stays on the back plane with its base hidden; only hearts and pick-ups glow gold.
const DANGER = '255,72,52'; const RIDE = '#ff8a1f';
function dangerOn(x0, t) {
  if (SKIP.has('rim') || HIDE.noGlow) return; // (the contrast check measures the solid silhouette, without the pulsing halo)
  const v = R ? Math.max(300, Math.hypot(R.vx, R.vy)) : 500; const dx = R ? x0 - R.x : 1e9;
  const near = dx > -40 && dx < v * 1.4; const pulse = near ? 0.5 + 0.5 * Math.sin(t * 9) : 0;
  ctx.shadowColor = `rgba(${DANGER},${0.85 + 0.15 * pulse})`; ctx.shadowBlur = 5 + pulse * 9; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
}
function dangerOff() { ctx.shadowColor = 'rgba(0,0,0,0)'; ctx.shadowBlur = 0; }
const NATURAL = new Set(['rock', 'boulder', 'lavarock', 'stump', 'iceblock', 'crystal']);
// natural hazards lie with the slope (rotated to the local gradient) and are drawn before the terrain, sunk
// NATURAL_SINK px, so the snow lip covers their base; man-made ones stand upright on level ground
const NATURAL_SINK = 9;
function fitObstacle(k) { // a hazard built before its drawing had loaded: its width (and hitbox) follow the drawing once it has
  const a = Art.aspect(k.psrc); if (!a) return; k.w = k.h * a; k.psrc = null; if (k.hz) { k.hz.x = k.x - k.w / 2; k.hz.x1 = k.x + k.w / 2; }
}
const LIGHT_OBS = new Set(['iceblock', 'crystal', 'stump']); // (round 21) light drawings: a dark outline all round instead of the bright rim
function drawObstacle(k, gy, P, t) {
  if (k.smashed) return; if (k.psrc) fitObstacle(k);
  // (round 25) on a GPU canvas: the whole drawing (contact shadow, rim and outline, the shape with its resting glow)
  // from a cached tile, and while the glow pulses a second tile (the shape with the glow at full strength) faded over
  // it by the pulse. The outline's filters and the glow's blur are then made once per obstacle, not 4-5 times a frame
  if (WL.on && WLPART === 0 && !HIDE.kind && !HIDE.noGlow && !SKIP.has('rim') && ctx.filter !== undefined && propImg(k.kind, k.x, k.h, k.seed)) {
    const o0 = k.wl0 || (k.wl0 = {}); const sig = k.w + '|' + k.h;
    if (wlDraw(o0, sig, P, () => drawObstacleFull(k, gy, P, t, 0))) {
      const v = R ? Math.max(300, Math.hypot(R.vx, R.vy)) : 500; const dx = R ? k.x - k.w / 2 - R.x : 1e9; const pulse = dx > -40 && dx < v * 1.4 ? 0.5 + 0.5 * Math.sin(t * 9) : 0;
      if (pulse > 0.02) { ctx.globalAlpha = pulse; wlDraw(k.wl1 || (k.wl1 = {}), sig, P, () => drawObstacleFull(k, gy, P, t, 1)); ctx.globalAlpha = 1; }
      return;
    }
  }
  drawObstacleFull(k, gy, P, t, -1);
}
// glow: -1 as it is now (the direct drawing); 0 everything with the resting glow; 1 only the shape with the full glow
function drawObstacleFull(k, gy, P, t, glow) {
  // (round 21) the shared danger language: a soft contact shadow, a bright rim on the side the rider comes from and a dark
  // outline on the others (the drawing re-drawn brightened / darkened, offset ~2 px, at least ~1.2 screen px on a phone, behind itself), the red rim glow
  if (glow !== 1) { const lt = LIGHT_OBS.has(k.kind); ctx.fillStyle = lt ? 'rgba(16,12,30,0.5)' : 'rgba(16,12,30,0.30)'; ctx.beginPath(); ctx.ellipse(k.x, gy + 4, k.w * (lt ? 0.66 : 0.58), lt ? 8 : 6, 0, 0, TAU); ctx.fill(); } // light drawings: a darker contact shadow (white on snow)
  if (HIDE.kind === k.kind) return; // (the contrast check: the shadow belongs to the snow, the rest is the hazard)
  if (glow !== 1 && ctx.filter !== undefined && !SKIP.has('rim')) { const nat = NATURAL.has(k.kind); const cs = (cam && cam.s) || 1; const o = LIGHT_OBS.has(k.kind) ? Math.max(2.6, 2.6 / cs) : Math.max(1.6, 1.2 / cs); /* light drawings: a heavier dark outline (~2.6 screen px) */ ctx.save(); for (const [dx, dy, f] of (LIGHT_OBS.has(k.kind) ? [[o, 0], [0, -o], [-o, 0], [0, o * 0.6]].map((q) => q.concat('brightness(0.22) saturate(1.6)')) : k.kind === 'lavarock' ? [[o, 0], [0, -o], [-o, 0]].map((q) => q.concat('brightness(0) invert(0.7) sepia(1) saturate(12) hue-rotate(-30deg)')) /* a dark rock on a dark coast: a glowing ember outline */ : [[o, 0, 'brightness(0.22) saturate(1.6)'], [0, -o, 'brightness(0.22) saturate(1.6)'], [-o * 1.25, 0, 'brightness(2.4) saturate(0.4)']])) { ctx.filter = f; ctx.save(); ctx.translate(dx, dy); if (nat) { ctx.translate(k.x, gy + NATURAL_SINK); ctx.rotate(Math.atan(world.slope(k.x))); ctx.translate(-k.x, -gy); } drawObstacleShape(k, gy, P, t); ctx.restore(); } ctx.restore(); ctx.filter = 'none'; }
  if (glow < 0) dangerOn(k.x - k.w / 2, t); else if (!HIDE.noGlow) { ctx.shadowColor = `rgba(${DANGER},${0.85 + 0.15 * glow})`; ctx.shadowBlur = (5 + glow * 9) * tileQ(); ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0; } // (a blur is in canvas pixels: scaled with the tile's resolution)
  if (NATURAL.has(k.kind)) { ctx.save(); ctx.translate(k.x, gy + NATURAL_SINK); ctx.rotate(Math.atan(world.slope(k.x))); ctx.translate(-k.x, -gy); drawObstacleShape(k, gy, P, t); ctx.restore(); }
  else drawObstacleShape(k, gy, P, t);
  dangerOff();
}
function drawObstacleShape(k, gy, P, t) {
  const img = propImg(k.kind, k.x, k.h, k.seed);
  if (img) { ctx.drawImage(img, k.x - k.w / 2, gy - k.h + (k.kind === 'crystal' ? -6 : 4), k.w, k.h); return; } // cave crystals have no snow base: seated on the snow (the natural sink is 9 px)
  const x = k.x; const h = k.h; const w = k.w; gy += NATURAL.has(k.kind) ? 0 : 4;
  const dark = rgbStr(mixRgb(P.deep, [12, 10, 22], 0.35)); const mid = rgbStr(mixRgb(P.deep, P.body, 0.25)); const snow = rgbStr(P.snowTop);
  switch (k.kind) {
    case 'bollard': case 'mooring': { // mooring bollard: flared base, waisted body, collar, rounded head, snow cap
      ctx.fillStyle = dark; ctx.beginPath();
      ctx.moveTo(x - w * 0.5, gy); ctx.quadraticCurveTo(x - w * 0.32, gy - h * 0.12, x - w * 0.3, gy - h * 0.3); ctx.lineTo(x - w * 0.26, gy - h * 0.62);
      ctx.lineTo(x - w * 0.4, gy - h * 0.66); ctx.lineTo(x - w * 0.4, gy - h * 0.74); ctx.quadraticCurveTo(x - w * 0.42, gy - h * 1.0, x, gy - h * 1.0);
      ctx.quadraticCurveTo(x + w * 0.42, gy - h * 1.0, x + w * 0.4, gy - h * 0.74); ctx.lineTo(x + w * 0.4, gy - h * 0.66); ctx.lineTo(x + w * 0.26, gy - h * 0.62);
      ctx.lineTo(x + w * 0.3, gy - h * 0.3); ctx.quadraticCurveTo(x + w * 0.32, gy - h * 0.12, x + w * 0.5, gy); ctx.closePath(); ctx.fill();
      ctx.fillStyle = mid; ctx.fillRect(x + w * 0.06, gy - h * 0.6, w * 0.12, h * 0.5);
      ctx.fillStyle = snow; ctx.beginPath(); ctx.ellipse(x, gy - h * 0.95, w * 0.38, h * 0.1, 0, Math.PI, TAU); ctx.fill(); ctx.fillRect(x - w * 0.42, gy - h * 0.74, w * 0.84, 3); break;
    }
    case 'crystal': case 'iceblock':
      ctx.fillStyle = k.kind === 'crystal' ? rgbStr(mixRgb(P.accent, P.snowHi, 0.3), 0.92) : rgbStr(mixRgb(P.water, P.snowHi, 0.4), 0.95);
      ctx.beginPath(); ctx.moveTo(x - w * 0.5, gy + 4); ctx.lineTo(x - w * 0.35, gy - h * 0.7); ctx.lineTo(x - w * 0.05, gy - h); ctx.lineTo(x + w * 0.3, gy - h * 0.8); ctx.lineTo(x + w * 0.5, gy + 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.moveTo(x - w * 0.05, gy - h); ctx.lineTo(x + w * 0.1, gy - h * 0.5); ctx.lineTo(x - w * 0.15, gy - h * 0.4); ctx.closePath(); ctx.fill(); break;
    case 'stump': { // tree stump: roots, tapered trunk, bark lines, snow on the cut
      ctx.fillStyle = '#4e4039'; ctx.beginPath(); ctx.moveTo(x - w * 0.75, gy + 4); ctx.quadraticCurveTo(x - w * 0.45, gy - h * 0.08, x - w * 0.38, gy - h * 0.3);
      ctx.lineTo(x - w * 0.42, gy - h); ctx.lineTo(x + w * 0.4, gy - h * 0.96); ctx.lineTo(x + w * 0.36, gy - h * 0.3); ctx.quadraticCurveTo(x + w * 0.5, gy - h * 0.06, x + w * 0.8, gy + 4); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#2f2622'; ctx.lineWidth = 1.5; ctx.beginPath(); for (let i = 0; i < 4; i++) { const bx = x - w * 0.28 + i * w * 0.19; ctx.moveTo(bx, gy - h * 0.92); ctx.lineTo(bx + 2, gy - h * 0.2); } ctx.stroke();
      ctx.fillStyle = '#b89a7e'; ctx.beginPath(); ctx.ellipse(x - 1, gy - h * 0.98, w * 0.41, 5, -0.03, 0, TAU); ctx.fill();
      ctx.fillStyle = snow; ctx.beginPath(); ctx.ellipse(x - 1, gy - h * 1.0, w * 0.44, 7, -0.03, Math.PI, TAU); ctx.fill(); break;
    }
    case 'topiary':
      ctx.fillStyle = rgbStr(P.near); ctx.beginPath(); ctx.moveTo(x - w / 2, gy); ctx.quadraticCurveTo(x - w * 0.3, gy - h * 0.6, x, gy - h); ctx.quadraticCurveTo(x + w * 0.3, gy - h * 0.6, x + w / 2, gy); ctx.fill();
      ctx.fillStyle = snow; ctx.beginPath(); ctx.moveTo(x - w * 0.18, gy - h * 0.72); ctx.quadraticCurveTo(x, gy - h * 1.04, x + w * 0.18, gy - h * 0.72); ctx.fill(); break;
    case 'fountain': {
      ctx.fillStyle = rgbStr(mixRgb(P.snowTop, P.body, 0.35)); ctx.beginPath(); ctx.ellipse(x, gy - 6, w / 2, 9, 0, 0, TAU); ctx.fill(); ctx.fillRect(x - w / 2, gy - 14, w, 12);
      ctx.fillRect(x - 5, gy - h * 0.8, 10, h * 0.7); ctx.beginPath(); ctx.ellipse(x, gy - h * 0.78, w * 0.28, 5, 0, 0, TAU); ctx.fill(); ctx.fillRect(x - 3, gy - h, 6, h * 0.25);
      ctx.fillStyle = 'rgba(220,240,255,0.8)'; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(x - w * 0.26 + i * w * 0.1, gy - h * 0.78); ctx.lineTo(x - w * 0.24 + i * w * 0.1, gy - h * 0.55); ctx.lineTo(x - w * 0.22 + i * w * 0.1, gy - h * 0.78); ctx.fill(); }
      break; }
    case 'statue':
      ctx.fillStyle = rgbStr(mixRgb(P.dark, P.near, 0.4)); ctx.fillRect(x - w / 2, gy - h * 0.38, w, h * 0.4); ctx.beginPath(); ctx.ellipse(x, gy - h * 0.66, w * 0.24, h * 0.27, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(x + 2, gy - h * 0.94, w * 0.15, 0, TAU); ctx.fill();
      ctx.fillStyle = snow; ctx.fillRect(x - w / 2 - 2, gy - h * 0.4, w + 4, 4); break;
    case 'planter':
      ctx.fillStyle = rgbStr(mixRgb(P.snowTop, P.accent, 0.3)); ctx.fillRect(x - w / 2, gy - h * 0.7, w, h * 0.72); mosaicStrip(ctx, x - w / 2, gy - h * 0.62, w, h * 0.4, 1, k.seed * 10);
      ctx.fillStyle = '#4f6a4a'; ctx.beginPath(); ctx.ellipse(x, gy - h * 0.72, w * 0.46, h * 0.3, 0, Math.PI, TAU); ctx.fill(); ctx.fillStyle = snow; ctx.beginPath(); ctx.ellipse(x, gy - h * 0.92, w * 0.32, h * 0.1, 0, 0, TAU); ctx.fill(); break;
    default: { // rock / boulder / lava rock
      const lava = k.kind === 'lavarock';
      ctx.fillStyle = lava ? rgbStr(P.deep) : mid; ctx.beginPath(); ctx.moveTo(x - w * 0.55, gy + 6);
      ctx.quadraticCurveTo(x - w * 0.6, gy - h * 0.8, x - w * 0.1, gy - h); ctx.quadraticCurveTo(x + w * 0.5, gy - h, x + w * 0.55, gy + 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = lava ? rgbStr(P.accent, 0.5 + 0.3 * Math.sin(t * 4 + x)) : dark; ctx.beginPath(); ctx.moveTo(x - w * 0.1, gy - h); ctx.quadraticCurveTo(x + w * 0.45, gy - h, x + w * 0.5, gy); ctx.lineTo(x + w * 0.1, gy); ctx.closePath(); ctx.fill();
      ctx.fillStyle = snow; ctx.beginPath(); ctx.moveTo(x - w * 0.45, gy - h * 0.72); ctx.quadraticCurveTo(x - w * 0.05, gy - h * 1.18, x + w * 0.42, gy - h * 0.75); ctx.quadraticCurveTo(x, gy - h * 0.88, x - w * 0.45, gy - h * 0.72); ctx.fill();
    }
  }
}
/* ---------------- rideable paths ---------------- */
function ribbon(p, a0, a1, wTop, wBody, colTop, colBody) {
  const pts = p.pts;
  for (let pass = 0; pass < 2; pass++) {
    const off = pass === 0 ? wBody / 2 + 1 : wTop / 2; ctx.strokeStyle = pass === 0 ? colBody : colTop; ctx.lineWidth = pass === 0 ? wBody : wTop; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = a0; i <= a1; i++) { const q = pts[i]; const ang = p.ang[i]; const ux = Math.sin(ang); const uy = -Math.cos(ang); const x = q.x + p.ox - ux * off; const y = q.y - uy * off; if (i === a0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
    ctx.stroke();
  }
}
function polyline(p, dy) { ctx.beginPath(); for (let i = 0; i < p.pts.length; i++) { const q = p.pts[i]; if (i) ctx.lineTo(q.x, q.y + (dy || 0)); else ctx.moveTo(q.x, q.y + (dy || 0)); } }
function rideStrip(p) { ctx.save(); ctx.strokeStyle = RIDE; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.globalAlpha = 0.95; polyline(p, -1.5); ctx.stroke(); ctx.restore(); }
// furniture drawn from art stands on the snow: drawn before the terrain, so the snow band covers its foot
function preTerrain(p) { const k = p.kind; return k === 'aurora' || k === 'railing' || k === 'balustrade' || k === 'bench' || (k === 'mosaic' && !!propSrc('wall', p.bx0)) || !!p.preTerrain; }
const WL_PATHS = new Set(['slopeRail', 'bench', 'railing', 'balustrade', 'mosaic', 'gunwale', 'log', 'arch', 'rockbridge', 'deck', 'ledge']); // path kinds that never move or change
function drawPath(p, P, t) {
  if (SKIP.has('paths')) return;
  if (WL_PATHS.has(p.kind) && wlDraw(p, p.ox, P, () => { drawPathShape(p, P, t); rideStrip(p); })) return;
  drawPathShape(p, P, t);
  if (p.kind === 'rope') { const on = R && R.att && R.att.p === p; ctx.save(); ctx.strokeStyle = RIDE; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); for (let i = 0; i < p.pts.length; i++) { const q = p.pts[i]; const y = q.y - 2.5 + (on ? p.dip * Math.exp(-Math.pow((q.x - p.dipX) / (p.len * 0.28), 2)) : 0); if (i) ctx.lineTo(q.x, y); else ctx.moveTo(q.x, y); } ctx.stroke(); ctx.restore(); } // the orange strip follows the planks' give
  else if (p.kind !== 'loop' && p.kind !== 'aurora') rideStrip(p);
  else if (p.kind === 'aurora') { ctx.save(); ctx.globalAlpha = 0.8; if (!wlDraw(p.wlR || (p.wlR = {}), 0, P, () => rideStrip(p))) rideStrip(p); ctx.restore(); }
}
function drawPathShape(p, P, t) {
  if (p.hz2) return; // [M2-A] a grind hazard draws itself (57-hazards.js); its path only brings the orange ride strip along the top
  const w = world; const a = p.pts[0]; const b = p.pts[p.pts.length - 1];
  switch (p.kind) {
    case 'slopeRail': { // a long low rail on two legs following the gradient, snow on top (palette-coloured per biome)
      const st = p.style || 'iron'; const col = st === 'log' ? 'rgb(107,84,70)' : st === 'wood' ? rgbStr(mixRgb(P.dark, [120, 80, 60], 0.4)) : st === 'mosaic' ? rgbStr(mixRgb(P.snowTop, P.accent, 0.3)) : rgbStr(mixRgb(P.dark, [20, 20, 34], 0.35));
      const n = Math.max(2, Math.round((b.x - a.x) / 320) + 1);
      ctx.fillStyle = col; for (let i = 0; i < n; i++) { const x = lerp(a.x + 14, b.x - 14, i / (n - 1)); const y = p.yAtX(x); ctx.fillRect(x - 3, y, 6, w.ry(x) - y + 6); if (st === 'iron') ctx.fillRect(x - 7, w.ry(x) - 2, 14, 5); }
      ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.lineWidth = st === 'log' ? 11 : 6; polyline(p, st === 'log' ? 6 : 3); ctx.stroke();
      if (st === 'mosaic') { for (let x = a.x; x < b.x; x += 9) { ctx.fillStyle = MOSAIC[(hash(x * 0.37) * MOSAIC.length) | 0]; ctx.fillRect(x, p.yAtX(Math.min(x, b.x - 1)) + 1, 7, 4); } }
      ctx.strokeStyle = rgbStr(P.snowTop); ctx.lineWidth = 4; polyline(p, -2); ctx.stroke(); break;
    }
    case 'bench': {
      const img = propImg('bench', a.x, p.lift + 4); // units as wide as the drawing (Zurich's bench is ~88 px, Oslo's long harbour bench ~3.5x its height)
      const unit = img ? Math.max(60, (p.lift + 4) * img.width / img.height) : 88; const n = Math.max(1, Math.round((b.x - a.x) / unit)); const uw = (b.x - a.x) / n;
      for (let i = 0; i < n; i++) {
        const x = a.x + i * uw; const gy = w.ry(x + uw / 2);
        if (img) { ctx.drawImage(img, x, gy - p.lift - 2, uw, p.lift + 4); continue; }
        ctx.fillStyle = rgbStr(P.dark); ctx.fillRect(x + 6, gy - p.lift * 0.5, 5, p.lift * 0.5); ctx.fillRect(x + uw - 11, gy - p.lift * 0.5, 5, p.lift * 0.5);
        ctx.fillRect(x + 2, gy - p.lift * 0.55, uw - 4, 8); ctx.fillRect(x + 4, gy - p.lift, uw - 8, p.lift * 0.35);
        ctx.fillStyle = rgbStr(P.snowTop); ctx.fillRect(x + 3, gy - p.lift - 3, uw - 6, 5);
      }
      break;
    }
    case 'railing': {
      const ih = p.lift + 2; const img = propImg('railing', a.x, ih);
      if (img) { const uw = ih * img.width / img.height; const n = Math.max(1, Math.round((b.x - a.x) / (uw * 0.88))); const step = (b.x - a.x - uw) / Math.max(1, n - 1);
        for (let i = 0; i < n; i++) { const x = a.x + i * step; ctx.drawImage(img, x, w.ry(x + uw / 2) - p.lift, uw, ih); } break; }
      ctx.fillStyle = rgbStr(P.dark); for (let x = a.x; x <= b.x; x += 70) ctx.fillRect(x - 2.5, p.yAtX(Math.min(x, b.x - 1)), 5, p.lift);
      ctx.strokeStyle = rgbStr(P.dark); ctx.lineWidth = 6; polyline(p, 3); ctx.stroke(); ctx.strokeStyle = rgbStr(P.snowTop); ctx.lineWidth = 3; polyline(p, 0); ctx.stroke(); break;
    }
    case 'balustrade': {
      const ih = p.lift + 4; const img = propImg('balustrade', a.x, ih); // the Vienna drawing: whole units, its top rail is the grind line
      if (img) { const unit = ih * img.width / img.height; const n = Math.max(1, Math.round((b.x - a.x) / unit)); const uw = (b.x - a.x) / n; for (let i = 0; i < n; i++) { const x = a.x + i * uw; ctx.drawImage(img, x, w.ry(x + uw / 2) - p.lift - 2, uw, ih); } break; }
      const stone = rgbStr(mixRgb(P.snowTop, P.body, 0.25)); ctx.fillStyle = stone;
      for (let x = a.x + 6; x < b.x - 4; x += 13) { const y = p.yAtX(x); const gy = w.ry(x); ctx.beginPath(); ctx.ellipse(x, (y + gy) / 2 + 2, 4, (gy - y) / 2 - 3, 0, 0, TAU); ctx.fill(); }
      for (let x = a.x; x <= b.x; x += 130) { const y = p.yAtX(Math.min(x, b.x - 1)); ctx.fillRect(x - 6, y, 12, w.ry(x) - y); }
      ctx.strokeStyle = stone; ctx.lineWidth = 8; polyline(p, 4); ctx.stroke(); ctx.strokeStyle = rgbStr(P.snowHi); ctx.lineWidth = 3; polyline(p, -1); ctx.stroke(); break;
    }
    case 'mosaic': case 'gunwale': {
      if (p.kind === 'mosaic') { const ih = p.lift + 4; const img = propImg('wall', a.x, ih); // Barcelona's mosaic wall: whole units, its level top is the grind line
        if (img) { const unit = ih * img.width / img.height; const n = Math.max(1, Math.round((b.x - a.x) / unit)); const uw = (b.x - a.x) / n; for (let i = 0; i < n; i++) { const x = a.x + i * uw; ctx.drawImage(img, x - 1, w.ry(x + uw / 2) - p.lift - 1, uw + 2, ih); } break; } }
      ctx.fillStyle = p.kind === 'mosaic' ? rgbStr(mixRgb(P.snowTop, P.accent, 0.2)) : rgbStr(P.dark);
      ctx.beginPath(); ctx.moveTo(a.x, w.ry(a.x)); for (const q of p.pts) ctx.lineTo(q.x, q.y); ctx.lineTo(b.x, w.ry(b.x)); ctx.closePath(); ctx.fill();
      if (p.kind === 'mosaic') { for (let x = a.x; x < b.x; x += 7) { const y = p.yAtX(x); ctx.fillStyle = MOSAIC[(hash(x * 0.37) * MOSAIC.length) | 0]; ctx.fillRect(x, y + 4, 6, 9); } }
      ctx.strokeStyle = rgbStr(P.snowHi); ctx.lineWidth = 4; polyline(p, 0); ctx.stroke(); break;
    }
    case 'log': {
      ctx.strokeStyle = '#6b5446'; ctx.lineWidth = 16; ctx.lineCap = 'round'; polyline(p, 9); ctx.stroke();
      ctx.strokeStyle = '#8a7060'; ctx.lineWidth = 3; polyline(p, 5); ctx.stroke(); ctx.strokeStyle = rgbStr(P.snowTop); ctx.lineWidth = 5; polyline(p, 1); ctx.stroke(); break;
    }
    case 'arch': case 'rockbridge': {
      const g = p.gap; const rock = rgbStr(p.kind === 'arch' ? P.near : mixRgb(P.deep, P.body, 0.3));
      ctx.fillStyle = rock; ctx.beginPath(); ctx.moveTo(a.x, a.y); for (const q of p.pts) ctx.lineTo(q.x, q.y);
      const th = p.kind === 'arch' ? 60 : 44; for (let i = p.pts.length - 1; i >= 0; i--) { const q = p.pts[i]; const f = i / (p.pts.length - 1); ctx.lineTo(q.x, q.y + th + 160 * Math.pow(Math.abs(f - 0.5) * 2, 3)); }
      ctx.closePath(); ctx.fill();
      if (g) { ctx.fillRect(g.x0 - 4, g.lipY, 40, 240); ctx.fillRect(g.x1 - 36, g.landY, 40, 240); }
      ctx.strokeStyle = rgbStr(P.snowTop); ctx.lineWidth = 6; polyline(p, 2); ctx.stroke(); break;
    }
    case 'deck': { // Oslo: a sailboat frozen into the harbour ice, its hull rim on the ride line
      const src = propSrc('boat', a.x, p.boat === 1 ? 0.9 : 0.1); const img = src ? Art.get(src, Math.ceil(Math.pow(2, Math.ceil(Math.log2(Math.max(8, p.hd * cam.s * DPR)) * 4) / 4))) : null;
      const A = BOAT_ART[p.boat || 0]; const x0 = a.x - (p.wd - (b.x - a.x)) / 2; const y0 = a.y - A.deck * p.hd;
      if (img) { ctx.drawImage(img, x0, y0, p.wd, p.hd); break; }
      const gy = w.ry((a.x + b.x) / 2) + 8; ctx.fillStyle = rgbStr(mixRgb(P.dark, [20, 30, 40], 0.3)); ctx.beginPath(); ctx.moveTo(a.x - 8, a.y); ctx.lineTo(b.x + 10, a.y); ctx.lineTo(b.x - 20, gy); ctx.lineTo(a.x + 24, gy); ctx.closePath(); ctx.fill();
      ctx.fillRect((a.x + b.x) / 2 - 2, y0, 4, a.y - y0); ctx.fillStyle = rgbStr(P.snowTop); ctx.fillRect(a.x, a.y - 4, b.x - a.x, 5); break;
    }
    case 'ledge': { // caverns: an ice shelf / gorge: a sandstone shelf, held up by pillars (decor), reached from a spring pad
      const ice = p.theme === 'crystal'; ctx.fillStyle = ice ? rgbStr(mixRgb(P.dark, P.mid, 0.45)) : rgbStr(mixRgb(P.near, P.dark, 0.25));
      ctx.beginPath(); ctx.moveTo(a.x - 8, a.y); ctx.lineTo(b.x + 8, b.y); ctx.lineTo(b.x - 6, b.y + 30); ctx.lineTo(a.x + 6, a.y + 30); ctx.closePath(); ctx.fill();
      ctx.fillStyle = ice ? rgbStr(mixRgb(P.accent, P.snowHi, 0.4), 0.75) : rgbStr(mixRgb(P.near, P.snowTop, 0.3)); ctx.fillRect(a.x - 4, a.y + 3, b.x - a.x + 8, 9);
      ctx.fillStyle = ice ? rgbStr(P.accent, 0.5) : rgbStr(P.dark, 0.35); ctx.fillRect(a.x, a.y + 20, b.x - a.x, 4);
      ctx.strokeStyle = rgbStr(P.snowTop); ctx.lineWidth = 5; polyline(p, 0); ctx.stroke(); break;
    }
    case 'column': { // volcanic: a hexagonal basalt column from the snow up to its flat top (the ride line)
      const gy = w.ry((a.x + b.x) / 2) + 12; const wd = b.x - a.x; ctx.fillStyle = rgbStr(mixRgb(P.deep, P.body, 0.3));
      ctx.beginPath(); ctx.moveTo(a.x, a.y + 4); ctx.lineTo(b.x, b.y + 4); ctx.lineTo(b.x - 4, gy); ctx.lineTo(a.x + 4, gy); ctx.closePath(); ctx.fill();
      ctx.fillStyle = rgbStr(mixRgb(P.body, P.near, 0.4)); ctx.fillRect(a.x + wd * 0.12, a.y + 6, wd * 0.26, gy - a.y - 6); ctx.fillStyle = rgbStr(P.deep, 0.6); ctx.fillRect(a.x + wd * 0.74, a.y + 6, wd * 0.12, gy - a.y - 6); // a lit facet and a shadowed one: a hexagonal column
      ctx.strokeStyle = rgbStr(P.accent, 0.35 + 0.15 * Math.sin(t * 3 + a.x)); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(a.x + wd * 0.62, a.y + 18); ctx.lineTo(a.x + wd * 0.7, (a.y + gy) / 2); ctx.lineTo(a.x + wd * 0.6, gy - 6); ctx.stroke();
      ctx.fillStyle = rgbStr(P.snowTop); ctx.fillRect(a.x - 2, a.y - 3, wd + 4, 6); break;
    }
    case 'rope': { // Red Rock Gorge: a plank bridge on two ropes, giving under the rider
      const R0 = R && R.att && R.att.p === p; if (!R0) { p.dip *= 0.9; } const dip = (x) => (Math.abs(p.dip) < 0.2 ? 0 : p.dip * Math.exp(-Math.pow((x - (p.dipX || x)) / (p.len * 0.28), 2)) * (R0 ? 1 : Math.cos((run ? run.t - (p.dipT || 0) : 0) * 14)));
      const wood = rgbStr(mixRgb(P.dark, [120, 80, 52], 0.45)); const rope = rgbStr(mixRgb(P.dark, [70, 46, 36], 0.4)); const pt = p.pts; const n = pt.length;
      ctx.strokeStyle = rope; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < n; i++) { const q = pt[i]; const y = q.y + dip(q.x) - 30 + 4 * Math.sin(Math.PI * i / (n - 1)); if (i) ctx.lineTo(q.x, y); else ctx.moveTo(q.x, y); } ctx.stroke(); // the hand rope
      ctx.lineWidth = 1.2; ctx.beginPath(); for (let i = 3; i < n - 2; i += 5) { const q = pt[i]; const y = q.y + dip(q.x); ctx.moveTo(q.x, y); ctx.lineTo(q.x, y - 30 + 4 * Math.sin(Math.PI * i / (n - 1))); } ctx.stroke();
      ctx.fillStyle = wood; for (let i = 0; i < n - 1; i++) { const q = pt[i]; const y = q.y + dip(q.x); ctx.fillRect(q.x - 3.5, y, 8, 7); }
      ctx.strokeStyle = rope; ctx.lineWidth = 2.5; ctx.beginPath(); for (let i = 0; i < n; i++) { const q = pt[i]; const y = q.y + dip(q.x) + 7; if (i) ctx.lineTo(q.x, y); else ctx.moveTo(q.x, y); } ctx.stroke();
      ctx.fillStyle = wood; for (const q of [pt[0], pt[n - 1]]) { const gy = w.ry(q.x); ctx.fillRect(q.x - 5, gy - 44, 10, 56); ctx.fillStyle = rgbStr(P.snowTop); ctx.fillRect(q.x - 6, gy - 47, 12, 4); ctx.fillStyle = wood; }
      ctx.strokeStyle = rgbStr(P.snowTop, 0.85); ctx.lineWidth = 3; ctx.beginPath(); for (let i = 0; i < n; i++) { const q = pt[i]; const y = q.y + dip(q.x) - 1; if (i) ctx.lineTo(q.x, y); else ctx.moveTo(q.x, y); } ctx.stroke();
      break;
    }
    case 'aurora': {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      // (round 25) on a GPU canvas: the two still lines from cached tiles (drawn into them once, added to the picture as
      // before), the wide wavering glow as one butt-capped line per segment (they abut; added light sums to the same
      // across a joint), a half disc at each end for the round caps
      const still = () => { ctx.lineCap = 'round'; for (let pass = 1; pass < 3; pass++) { ctx.strokeStyle = pass === 1 ? 'rgba(150,120,255,0.35)' : 'rgba(220,255,240,0.9)'; ctx.lineWidth = [26, 12, 3][pass]; ctx.beginPath(); for (let i = 0; i < p.pts.length; i++) { const q = p.pts[i]; if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); } ctx.stroke(); } };
      if (wlDraw(p.wlS || (p.wlS = {}), 0, P, () => { ctx.globalCompositeOperation = 'lighter'; still(); })) {
        ctx.strokeStyle = 'rgba(90,255,190,0.18)'; ctx.lineWidth = 26; ctx.lineCap = 'butt'; const n = p.pts.length; const yy = (i) => p.pts[i].y + Math.sin(t * 2 + i * 0.2) * 3;
        for (let i = 1; i < n; i++) { let xa = p.pts[i - 1].x; let ya = yy(i - 1); let xb = p.pts[i].x; let yb = yy(i); if (xb < WL.x0 - 40 || xa > WL.x1 + 40) continue; ctx.beginPath(); ctx.moveTo(xa, ya); ctx.lineTo(xb, yb); ctx.stroke();
          if (i === 1 || i === n - 1) { const an = Math.atan2(yb - ya, xb - xa); ctx.fillStyle = 'rgba(90,255,190,0.18)'; if (i === 1) { ctx.beginPath(); ctx.arc(xa, ya, 13, an + Math.PI / 2, an + Math.PI * 1.5); ctx.closePath(); ctx.fill(); } if (i === n - 1) { ctx.beginPath(); ctx.arc(xb, yb, 13, an - Math.PI / 2, an + Math.PI / 2); ctx.closePath(); ctx.fill(); } } } // the round ends: two half discs
        ctx.restore(); break;
      }
      for (let pass = 0; pass < 3; pass++) { ctx.strokeStyle = pass === 0 ? 'rgba(90,255,190,0.18)' : pass === 1 ? 'rgba(150,120,255,0.35)' : 'rgba(220,255,240,0.9)'; ctx.lineWidth = [26, 12, 3][pass]; ctx.beginPath(); for (let i = 0; i < p.pts.length; i++) { const q = p.pts[i]; const y = q.y + (pass === 0 ? Math.sin(t * 2 + i * 0.2) * 3 : 0); if (i) ctx.lineTo(q.x, y); else ctx.moveTo(q.x, y); } ctx.stroke(); }
      ctx.restore(); break;
    }
    case 'loop': drawLoop(p, P, t); break;
  }
}
function drawLoop(p, P, t) {
  const n = p.pts.length; const ice = rgbStr(mixRgb(P.snowTop, [200, 240, 255], 0.35)); const body = rgbStr(mixRgb(P.mid, P.deep, 0.35));
  // (round 25) the legs and the ribbon never change, the glowing line only in strength: on a GPU canvas both come from
  // cached tiles (the line drawn once at full strength and blitted at the moment's strength, still added to the picture)
  const frame = () => { ctx.strokeStyle = body; ctx.lineWidth = 12;
    const cx = p.xe + p.drift * 0.5; ctx.beginPath(); ctx.moveTo(cx - p.R * 0.7, p.ye - p.R * 0.3); ctx.lineTo(cx - p.R * 0.95, p.ye + 4); ctx.moveTo(cx + p.R * 0.7, p.ye - p.R * 0.3); ctx.lineTo(cx + p.R * 0.95, p.ye + 4); ctx.stroke();
    ribbon(p, 0, n - 1, 11, 26, ice, body); };
  const line = (a) => { ctx.strokeStyle = rgbStr(P.accent, a); ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; /* as the ribbon leaves them */ ctx.beginPath(); for (let i = 0; i < n; i += 2) { const q = p.pts[i]; if (i === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y); } ctx.stroke(); };
  const glowA = 0.4 + 0.2 * Math.sin(t * 3);
  if (!wlDraw(p, p.ox + '|' + p.drift, P, frame)) frame();
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = glowA; if (!wlDraw(p.wlG || (p.wlG = {}), p.ox + '|' + p.drift, P, () => line(1))) { ctx.globalAlpha = 1; line(glowA); } ctx.restore();
}
/* ---------------- decor, ceiling, connectors, vents ---------------- */
// decor never stands on the riding line: it stands just behind the snow edge (only its foot hidden by the
// terrain, drawn after it), smaller and hazed
// (round 26) The back plane. Nothing harmless stands on the riding line looking like a thing to jump: harmless standing
// pieces are drawn before the terrain (the snow edge covers their feet), smaller, sunk, and tinted towards their scene's
// haze (baked into the scaled drawing, Art.get), so they sit with the backdrop; real obstacles keep their rim, outline and
// full contrast. Pieces of obstacle size (marker, cairn, urn, bush, stones, Barcelona's shrubs and pots) are set back most.
// Vienna's tall topiary is not placed along the track at all: it shares its shape with the topiary obstacle.
const SMALL_DECOR = new Set(['marker', 'cairn', 'urn', 'bush', 'stones']);
function decorPlane(d) { const k = d.kind; if (k === 'lamp') return { sink: 8, scale: 0.9, haze: 0.34 }; if (SMALL_DECOR.has(k) || (k === 'palm' && d.seed < 0.3)) return { sink: 12, scale: 0.7, haze: 0.5 }; return { sink: 10, scale: 0.82, haze: k === 'spire' ? 0.5 : 0.38 }; } // (the gorge's rock spires are made of the boulder obstacle's rock: paler)
const backTone = (P, rgb, k) => rgbStr(mixRgb(rgb, P.haze, k == null ? 0.4 : k)); // a code-drawn back-plane piece's colour
let PROP_TINT = null; // { rgb, a }: while set, propImg returns the drawing tinted towards rgb by a
const STANDING_DECOR = new Set(['lamp', 'marker', 'cairn', 'urn', 'bush', 'stones', 'pine', 'pineSnow', 'birch', 'palm', 'topiaryTall', 'crystalTree', 'mast', 'spire', 'fumarole']);
function drawDecor(d, P, t) {
  if (STANDING_DECOR.has(d.kind)) {
    const pl = decorPlane(d); const gy = world.ry(d.x); const b = BIOME[world.biomeAt(d.x)];
    ctx.save(); ctx.globalAlpha = 0.9; ctx.translate(d.x, gy + pl.sink); ctx.scale(pl.scale, pl.scale); ctx.translate(-d.x, -gy);
    PROP_TINT = b ? { rgb: b.P.haze, a: pl.haze } : null; try { drawDecorShape(d, P, t); } finally { PROP_TINT = null; } ctx.restore(); return;
  }
  drawDecorShape(d, P, t);
}
function drawDecorShape(d, P, t) {
  const w = world; const x = d.x; const gy = w.ry(x);
  switch (d.kind) {
    case 'lamp': {
      const h = 150 + d.seed * 14; const img = propImg('lamp', x, h);
      if (img) { const iw = h * img.width / img.height; ctx.drawImage(img, x - iw / 2, gy - h + 6, iw, h); }
      else { ctx.fillStyle = rgbStr(P.dark); ctx.fillRect(x - 3, gy - h, 6, h); ctx.fillRect(x - 8, gy - h - 16, 16, 18); }
      const gl = ctx.createRadialGradient(x, gy - h + 18, 0, x, gy - h + 18, 46); gl.addColorStop(0, 'rgba(255,238,220,0.3)'); gl.addColorStop(1, 'rgba(255,238,220,0)'); ctx.fillStyle = gl; ctx.fillRect(x - 46, gy - h - 28, 92, 92);
      break;
    }
    case 'pine': case 'pineSnow': { // the biome's fir art when it has some (Alps), else the drawn pine
      const h = 90 + d.h * 70; const img = propImg('fir', x, h, d.seed);
      if (img) { const iw = h * img.width / img.height; ctx.drawImage(img, x - iw / 2, gy - h + 14, iw, h); } else drawTreeKind(ctx, 'pine', x, gy + 14, h, 1, { P }, d.seed * 100);
      break;
    }
    case 'bush': case 'stones': { if (world.obs.some((o) => Math.abs(o.x - x) < 520)) break; const h = d.kind === 'bush' ? 46 + d.h * 12 : 22 + d.h * 6; const img = propImg(d.kind, x, h, d.seed); if (img) { const iw = h * img.width / img.height; ctx.drawImage(img, x - iw / 2, gy - h + 6, iw, h); } break; }
    case 'urn': { if (world.obs.some((o) => Math.abs(o.x - x) < 520)) break; const h = 54 + d.h * 10; const img = propImg('urn', x, h, d.seed); if (img) { const iw = h * img.width / img.height; ctx.drawImage(img, x - iw / 2, gy - h + 8, iw, h); } break; }
    case 'cairn': { if (world.obs.some((o) => Math.abs(o.x - x) < 520)) break; const h = 62 + d.h * 14; const img = propImg('cairn', x, h, d.seed); if (img) { const iw = h * img.width / img.height; ctx.drawImage(img, x - iw / 2, gy - h + 10, iw, h); } break; }
    case 'marker': { if (world.obs.some((o) => Math.abs(o.x - x) < 520)) break; // never next to a hazard
      const h = 120 + d.h * 20; const img = propImg('marker', x, h, d.seed); if (img) { const iw = h * img.width / img.height; ctx.drawImage(img, x - iw / 2, gy - h + 10, iw, h); } else { ctx.fillStyle = rgbStr(P.dark); ctx.fillRect(x - 4, gy - h, 8, h); ctx.fillStyle = '#d0794a'; ctx.fillRect(x - 6, gy - h, 12, 20); } break; }
    case 'birch': { const h = 210 + d.h * 140; const img = propImg('sapling', x, h, d.seed); if (img) { const iw = h * img.width / img.height; ctx.drawImage(img, x - iw / 2, gy - h + 10, iw, h); if (d.seed < 0.35) { const sh = propImg('shrub', x + 60, 46, d.seed); if (sh) ctx.drawImage(sh, x + 30, gy - 40, 46 * sh.width / sh.height, 46); } break; } }
    // falls through to the drawn birch
    case 'birchDrawn': drawTreeKind(ctx, 'birch', x, gy + 10, 260 + d.h * 220, 1, { P }, d.seed * 100); break;
    case 'palm': { // Barcelona's palms, shrubs and pots when the art is present (shrubs and pots kept clear of hazards), else the drawn palm
      const k = d.seed < 0.18 ? 'shrub' : d.seed < 0.3 ? 'pot' : 'palm'; const h = k === 'palm' ? 170 + d.h * 90 : k === 'shrub' ? 50 + d.h * 14 : 46 + d.h * 10; const img = propImg(k, x, h, d.seed);
      if (img) { if (k === 'palm' || !world.obs.some((o) => Math.abs(o.x - x) < 520)) { const iw = h * img.width / img.height; ctx.drawImage(img, x - iw / 2, gy - h + 6, iw, h); } break; }
      drawTreeKind(ctx, 'palm', x, gy + 10, 150 + d.h * 90, 1, { P }, d.seed * 100); break; }
    case 'topiaryTall': { const h = 110 + d.h * 60; const img = propImg('topiaryTall', x, h, d.seed); if (img) { if (!world.obs.some((o) => Math.abs(o.x - x) < 200)) { const iw = h * img.width / img.height; ctx.drawImage(img, x - iw / 2, gy - h + 8, iw, h); } break; } }
    // falls through to the drawn topiary
    case 'topiaryDrawn': drawTreeKind(ctx, 'topiary', x, gy + 8, 70 + d.h * 40, 1, { P }, d.seed * 100); break;
    case 'crystalTree': { // the caverns' spire art when present (kept clear of hazards), else drawn crystals
      const h = 120 + d.h * 90; const img = propImg('spire', x, h, d.seed);
      if (img) { if (!world.obs.some((o) => Math.abs(o.x - x) < 300)) { const iw = h * img.width / img.height; ctx.drawImage(img, x - iw / 2, gy - h + 6, iw, h); } break; }
    }
    // falls through to the drawn crystals
    case 'crystalTreeDrawn': ctx.fillStyle = rgbStr(mixRgb(P.accent, P.mid, 0.4), 0.75); for (let i = 0; i < 3; i++) { const hh = 60 + hash(d.seed + i) * 90; ctx.beginPath(); ctx.moveTo(x - 10 + i * 12, gy + 8); ctx.lineTo(x - 4 + i * 12 + (i - 1) * 16, gy - hh); ctx.lineTo(x + 4 + i * 12, gy + 8); ctx.fill(); } break;
    case 'mast': { // Oslo's slim lamp posts when the art is present (tall like the Zurich lamps, kept clear of hazards)
      const h = 150 + d.seed * 14; const img = propImg('post', x, h, d.seed);
      if (img) { if (!world.obs.some((o) => Math.abs(o.x - x) < 240) && !world.gapAt(x)) { const iw = h * img.width / img.height; ctx.drawImage(img, x - iw / 2, gy - h + 6, iw, h); } break; }
    }
    // falls through to the drawn mast
    case 'mastDrawn': ctx.strokeStyle = rgbStr(P.dark); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, gy + 10); ctx.lineTo(x, gy - 220 * d.h); ctx.stroke(); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, gy - 220 * d.h); ctx.lineTo(x + 70, gy + 6); ctx.stroke(); break;
    case 'spire': { const h = 120 + d.h * 110; const img = propImg('spire', x, h, d.seed); if (img) { if (!world.obs.some((o) => Math.abs(o.x - x) < 260)) { const iw = h * img.width / img.height; ctx.drawImage(img, x - iw / 2, gy - h + 8, iw, h); } break; } }
    // falls through to the drawn spire
    case 'spireDrawn': ctx.fillStyle = rgbStr(P.near); ctx.beginPath(); ctx.moveTo(x - 24, gy + 10); ctx.lineTo(x - 12, gy - 120 * d.h); ctx.lineTo(x + 6, gy - 130 * d.h); ctx.lineTo(x + 22, gy + 10); ctx.fill(); ctx.fillStyle = rgbStr(P.snowTop); ctx.fillRect(x - 13, gy - 132 * d.h, 20, 5); break;
    case 'fumarole': for (let i = 0; i < 4; i++) { const ph = ((t * 0.3 + i / 4 + d.seed) % 1); ctx.fillStyle = rgbStr(P.snowHi, 0.18 * (1 - ph)); ctx.beginPath(); ctx.arc(x + ph * 30, gy - 10 - ph * 120, 8 + ph * 22, 0, TAU); ctx.fill(); } break;
    case 'opera': {
      ctx.fillStyle = rgbStr(mixRgb(P.snowHi, P.water, 0.25)); ctx.beginPath(); ctx.moveTo(d.x, d.y0 + 4); ctx.lineTo(d.x1, d.y1 + 4); ctx.lineTo(d.x1, d.y0 + 200); ctx.lineTo(d.x, d.y0 + 200); ctx.fill();
      ctx.fillStyle = rgbStr(P.accent, 0.85); for (let i = 0; i < 6; i++) { const xx = lerp(d.x + 60, d.x1 - 30, i / 5); const yt = lerp(d.y0, d.y1, (xx - d.x) / (d.x1 - d.x)) + 30; ctx.fillRect(xx - 24, yt, 48, d.y0 + 170 - yt); }
      ctx.fillStyle = rgbStr(P.dark, 0.5); for (let i = 0; i < 12; i++) ctx.fillRect(lerp(d.x + 40, d.x1 - 10, i / 11), lerp(d.y0, d.y1, i / 11) + 30, 2, 160);
      break;
    }
    case 'mosaicWall': {
      ctx.save(); ctx.beginPath(); for (let xx = d.x; xx <= d.x1; xx += 12) { const y = w.ry(xx); if (xx === d.x) ctx.moveTo(xx, y + 14); else ctx.lineTo(xx, y + 14); } ctx.lineTo(d.x1, w.ry(d.x1) + 40); for (let xx = d.x1; xx >= d.x; xx -= 12) ctx.lineTo(xx, w.ry(xx) + 40); ctx.closePath(); ctx.clip();
      for (let xx = d.x; xx < d.x1; xx += 9) { const y = w.ry(xx); ctx.fillStyle = MOSAIC[(hash(xx * 0.13 + d.seed) * MOSAIC.length) | 0]; ctx.fillRect(xx, y + 14, 8, 12); ctx.fillStyle = MOSAIC[(hash(xx * 0.29 + d.seed) * MOSAIC.length) | 0]; ctx.fillRect(xx + 3, y + 27, 8, 12); }
      ctx.restore(); break;
    }
    case 'cliffEdge': break; // the cliff is the unbroken hillside's own profile: no edge graphics
    case 'pillar': { // the spring ledge's supports: crystal (caverns) or sandstone (gorge) columns from the snow to the shelf
      const base = w.ry(x) + 12; const ice = d.theme === 'crystal'; const wd = 40; ctx.fillStyle = ice ? rgbStr(mixRgb(P.dark, P.mid, 0.5)) : rgbStr(mixRgb(P.near, P.dark, 0.35));
      ctx.beginPath(); ctx.moveTo(x - wd / 2, base); ctx.lineTo(x - wd * 0.4, d.top); ctx.lineTo(x + wd * 0.4, d.top); ctx.lineTo(x + wd / 2, base); ctx.closePath(); ctx.fill();
      ctx.fillStyle = ice ? rgbStr(mixRgb(P.accent, P.snowHi, 0.3), 0.6) : rgbStr(mixRgb(P.near, P.snowTop, 0.25), 0.8); ctx.fillRect(x - wd * 0.3, d.top + 4, wd * 0.2, base - d.top - 4); break;
    }
    case 'logStump': { // birch log ramps: the delivered stump drawing holds up a log's raised end
      const base = w.ry(x) + 10; const hh = base - d.top; if (hh < 8) break; const img = propImg('stump', x, hh, 0.9);
      if (img) { const iw = hh * img.width / img.height; ctx.drawImage(img, x - iw / 2, d.top, iw, hh); } /* at the drawing's own proportions */ else { ctx.fillStyle = '#4e4039'; ctx.fillRect(x - 14, d.top, 28, hh); } break;
    }
  }
}
// a geyser: a crater (the vent art) that bubbles, spurts and glows for GEYSER.tell s (the tell), then a tall plume of
// steam and water for the eruption, settling back to a wisp
function drawVent(v, P, t) {
  const gy = world.ry(v.x); const ph = (run.t + v.phase) % v.period; const on = ph < v.on; const pre = !on && ph > v.period - GEYSER.tell; const tf = pre ? (ph - (v.period - GEYSER.tell)) / GEYSER.tell : 0;
  const vh = 34 + hash(v.x * 0.01) * 22; const vimg = propImg('vent', v.x, vh, hash(v.x * 0.013)); let top = gy - 2; // the vent's cone (art) or a drawn mound
  if (vimg) { const iw = vh * vimg.width / vimg.height; ctx.drawImage(vimg, v.x - iw / 2, gy - vh + 6, iw, vh); top = gy - vh + 10; } else { ctx.fillStyle = rgbStr(mixRgb(P.deep, P.body, 0.3)); ctx.beginPath(); ctx.ellipse(v.x, gy + 4, 34, 14, 0, Math.PI, TAU); ctx.fill(); }
  const gA = on ? 0.95 : pre ? 0.45 + 0.5 * tf * (0.6 + 0.4 * Math.sin(t * (18 + 30 * tf))) : 0.22;
  ctx.fillStyle = rgbStr(P.accent, gA); ctx.beginPath(); ctx.ellipse(v.x, top, 12 + (pre ? 4 * tf : on ? 5 : 0), 4, 0, 0, TAU); ctx.fill();
  if (pre) { // the tell: a glowing ring on the snow, bubbles and rising spurts
    ctx.strokeStyle = rgbStr(P.accent, 0.25 + 0.5 * tf); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(v.x, gy + 2, 30 + 26 * tf, 6 + 3 * tf, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = rgbStr(P.snowHi, 0.75); for (let i = 0; i < 4; i++) { const f = ((t * 3 + i / 4) % 1); const hh = (14 + 70 * tf) * f; ctx.beginPath(); ctx.arc(v.x + (i - 1.5) * 6 + Math.sin(t * 9 + i) * 3, top - hh, 3 + 3 * tf * (1 - f), 0, TAU); ctx.fill(); }
    ctx.fillStyle = rgbStr(P.snowHi, 0.18 + 0.2 * tf); ctx.beginPath(); ctx.arc(v.x, top - 18 - 20 * tf, 14 + 12 * tf, 0, TAU); ctx.fill();
  } else if (on) { // the eruption: a column to GEYSER.h with a billowing crown
    const rise = Math.min(1, ph / 0.18); const fade = ph > v.on - 0.25 ? (v.on - ph) / 0.25 : 1; const Hh = GEYSER.h * rise;
    ctx.fillStyle = rgbStr(mixRgb(P.snowHi, P.water, 0.15), 0.5 * fade); ctx.beginPath(); ctx.moveTo(v.x - 10, top); ctx.lineTo(v.x - 26, top - Hh); ctx.lineTo(v.x + 26, top - Hh); ctx.lineTo(v.x + 10, top); ctx.closePath(); ctx.fill();
    for (let i = 0; i < 12; i++) { const f = ((ph * 1.6 + i / 12) % 1); const yy = top - f * Hh; ctx.fillStyle = rgbStr(P.snowHi, 0.6 * fade * (1 - f * 0.5)); ctx.beginPath(); ctx.arc(v.x + Math.sin(i * 2.3 + t * 7) * (6 + 14 * f), yy, 9 + 16 * f, 0, TAU); ctx.fill(); }
    ctx.fillStyle = rgbStr(P.snowHi, 0.5 * fade); for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(v.x + (i - 2) * 16 + Math.sin(t * 3 + i) * 5, top - Hh - 6 + Math.abs(i - 2) * 9, 18 + 4 * Math.sin(t * 5 + i), 0, TAU); ctx.fill(); }
  } else { ctx.fillStyle = rgbStr(P.snowHi, 0.12); ctx.beginPath(); ctx.arc(v.x + 6, gy - 20 - (t * 20 % 40), 10, 0, TAU); ctx.fill(); }
  if (!on && v.lifted && ph > v.on + 0.2) v.lifted = false;
}
// a spring pad: glowing crystal plates (caverns) or a sandstone slab with arrows (gorge) set into the snow
function drawPad(q, P, t) {
  const w = world; const ice = q.theme === 'crystal'; const pulse = 0.55 + 0.35 * Math.sin(t * 6);
  for (let x = q.x0; x < q.x1 - 10; x += 34) { const y = w.ry(x); const y2 = w.ry(x + 26);
    ctx.fillStyle = ice ? rgbStr(mixRgb(P.accent, P.snowHi, 0.3), 0.5 + 0.4 * pulse) : rgbStr(mixRgb(P.accent, P.near, 0.35), 0.75);
    ctx.beginPath(); ctx.moveTo(x, y + 1); ctx.lineTo(x + 26, y2 + 1); ctx.lineTo(x + 24, y2 + 8); ctx.lineTo(x + 2, y + 8); ctx.closePath(); ctx.fill();
    if (!ice) { ctx.fillStyle = rgbStr(P.snowHi, 0.6 * pulse); ctx.beginPath(); ctx.moveTo(x + 8, y + 7); ctx.lineTo(x + 13, y - 1); ctx.lineTo(x + 18, y2 + 7); ctx.closePath(); ctx.fill(); } }
  if (ice) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgbStr(P.accent, 0.12 * pulse); for (let x = q.x0 + 20; x < q.x1; x += 60) { const y = w.ry(x); ctx.beginPath(); ctx.ellipse(x, y - 4, 26, 10, 0, 0, TAU); ctx.fill(); } ctx.restore(); }
}
// a speed gate: the scene's own prop as its post behind the snow edge, a ring over the ride line that glows when the
// rider is fast enough, gold once lit, faint red once missed
// (round 26) a speed gate's post is harmless: it stands on the back plane (before the terrain, at its own ground height,
// smaller, hazed). Vienna's garden gates have no post: the tall topiary shares its shape with the topiary obstacle
function drawGatePost(q, P, t) {
  if (q.theme !== 'aurora' && q.theme !== 'slalom') return; const px = q.x + 54; const ph = (q.theme === 'aurora' ? 70 : 130) * 0.78; const gy = world.ry(px); const b = BIOME[world.biomeAt(q.x)];
  PROP_TINT = b ? { rgb: b.P.haze, a: 0.48 } : null; const img = propImg(q.theme === 'aurora' ? 'cairn' : 'marker', q.x, ph, 0.4); PROP_TINT = null;
  if (img) { const iw = ph * img.width / img.height; ctx.drawImage(img, px - iw / 2, gy - ph + 12, iw, ph); }
}
function drawGate(q, P, t) {
  const w = world; const gy = w.ry(q.x);
  const v = R ? (R.att ? R.att.v : R.grounded ? R.s : R.vx) : 0; const near = R && q.x - R.x > -20 && q.x - R.x < 900 && !q.passed;
  const col = q.lit ? [255, 207, 90] : q.missed ? [255, 120, 110] : near && v >= q.need ? [140, 255, 190] : [235, 245, 255];
  const a = q.lit ? 0.95 : q.missed ? 0.35 : near && v >= q.need ? 0.75 + 0.2 * Math.sin(t * 12) : 0.45;
  ctx.save(); ctx.strokeStyle = rgbStr(col, a); ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(q.x, gy - 66, 16, 62, 0, 0, TAU); ctx.stroke();
  if (q.lit || (near && v >= q.need)) { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgbStr(col, 0.25); ctx.lineWidth = 12; ctx.beginPath(); ctx.ellipse(q.x, gy - 66, 16, 62, 0, 0, TAU); ctx.stroke(); }
  ctx.restore();
}
function drawCeiling(P, x0, x1, top) {
  const w = world; let drew = false; const artRoof = BIOME.caverns.layers.some((L) => L.hang && L.src && Art.rec(L.src) && !Art.failed(L.src));
  for (const s of w.segs) {
    if (s.id !== 'caverns' || s.x1 < x0 || s.x0 > x1) continue;
    const a = Math.max(x0, s.x0); const b = Math.min(x1, s.x1);
    const cY = (x) => { let y = w.ry(x) - 460 - hash(Math.floor(x / 60)) * 30; for (const p of w.paths) if (p.mode === 'loop' && x > p.xe - 900 && x < p.xe + p.drift + p.R + 700) y = Math.min(y, p.ye - 2 * p.R - 170); return y; };
    // with the caverns art the roof is the top-hung ceiling strip of the backdrop; the drawn roof (following the slope)
    // is the fallback while that strip is missing
    if (!artRoof) {
      ctx.fillStyle = rgbStr(mixRgb(P.deep, P.skyTop, 0.3)); ctx.beginPath(); ctx.moveTo(a, top);
      for (let x = a; x <= b; x += 30) ctx.lineTo(x, cY(x)); ctx.lineTo(b, top); ctx.closePath(); ctx.fill();
      ctx.fillStyle = rgbStr(mixRgb(P.accent, P.mid, 0.35), 0.8);
      for (let x = Math.ceil(a / 70) * 70; x < b; x += 70) { const y = cY(x); const L = 30 + hash(x * 0.11) * 70; ctx.beginPath(); ctx.moveTo(x - 9, y - 2); ctx.lineTo(x, y + L); ctx.lineTo(x + 9, y - 2); ctx.fill(); }
    }
    // cave mouths at the ends of the cavern segment (drawn roof only: with the art, the ceiling strip cross-fades in and out)
    if (!artRoof) [s.x0, s.x1].forEach((mx) => { if (mx < x0 - 400 || mx > x1 + 400 || !Number.isFinite(mx)) return; const gy = w.ry(mx); ctx.fillStyle = rgbStr(mixRgb(P.deep, P.skyTop, 0.15)); ctx.beginPath(); ctx.moveTo(mx - 160, top); ctx.lineTo(mx + 160, top); ctx.lineTo(mx + 120, gy - 470); ctx.quadraticCurveTo(mx + 30, gy - 330, mx + 40, gy - 260); ctx.quadraticCurveTo(mx - 10, gy - 340, mx - 120, gy - 480); ctx.closePath(); ctx.fill(); });
    drew = true;
  }
  return drew;
}
function drawConnectorFX(P, x0, x1, top, yBot) {
  for (const c of world.cons) {
    if (c.x < x0 - 1500 || c.x > x1 + 1500) continue;
    if (c.type === 'ridge') { // fog bank rolling over the crest
      const gy = world.ry(c.x); const gr = ctx.createRadialGradient(c.x, gy - 40, 40, c.x, gy - 40, 900); gr.addColorStop(0, rgbStr(P.fog, 0.55)); gr.addColorStop(1, rgbStr(P.fog, 0));
      ctx.fillStyle = gr; ctx.fillRect(c.x - 900, gy - 940, 1800, 1800);
    } else if (c.type === 'shore') {
      // (round 26) the shoreline: no dark oval "pebbles" in the snow band and no mooring posts any more (the posts were short
      // dark posts on the riding line, the ovals read as stones or holes). What marks the shore now is snow: thin, short,
      // light wind ripples in the band (lighter than the band, low contrast), along the slope
      ctx.strokeStyle = rgbStr(P.snowHi, 0.42); ctx.lineWidth = Math.max(1, 1.3 / ((cam && cam.s) || 1)); ctx.lineCap = 'round'; ctx.beginPath();
      for (let i = 0; i < 26; i++) { const x = c.x - 650 + i * 52 + hash(i) * 20; const d = 7 + hash(i * 3) * 11; const L = 14 + hash(i * 5) * 18; ctx.moveTo(x, world.ry(x) + d); ctx.lineTo(x + L, world.ry(x + L) + d); } ctx.stroke();
    }
  }
}
/* ---------------- terraces and plazas (level ground for man-made objects), drawn from the palette ---------------- */
function drawStructure(d, P, t) {
  const x0 = d.x; const x1 = d.x1; const y = d.y;
  if (d.kind === 'plaza') return; // level stretches for man-made hazards look like plain snow
  if (d.kind === 'stairs') { // Vienna's garden steps under the snow: stone nosings in the snow band, a riser shadow below each
    const w = world; ctx.fillStyle = rgbStr(mixRgb(P.snowTop, P.near, 0.35)); ctx.beginPath(); for (let x = x0 + 10; x < x1 - 6; x += 30) { const yy = w.ry(x); ctx.rect(x, yy + 3, 18, 4); } ctx.fill();
    ctx.fillStyle = rgbStr(mixRgb(P.near, P.dark, 0.35), 0.55); ctx.beginPath(); for (let x = x0 + 10; x < x1 - 6; x += 30) { const yy = w.ry(x); ctx.rect(x + 18, yy + 3, 3, BAND - 6); } ctx.fill(); return;
  }
  if (d.kind === 'basaltFloor') { // volcanic: the level plateau of the basalt columns: dark hexagon tiles in the snow band
    const w = world; ctx.fillStyle = rgbStr(mixRgb(P.deep, P.body, 0.25), 0.8); ctx.beginPath(); for (let x = x0 + 20; x < x1 - 30; x += 46) { const yy = w.ry(x); ctx.moveTo(x, yy + 6); ctx.lineTo(x + 14, yy + 3); ctx.lineTo(x + 30, yy + 6); ctx.lineTo(x + 30, yy + 14); ctx.lineTo(x + 14, yy + 17); ctx.lineTo(x, yy + 14); ctx.closePath(); } ctx.fill(); return;
  }
  if (d.kind === 'harbourIce') { // Oslo: the boats stand in harbour ice; a blue-grey sheet in the snow band with cracks
    const w = world; ctx.fillStyle = rgbStr(mixRgb(P.water, P.snowHi, 0.35), 0.9); ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, w.ry(x1)); ctx.lineTo(x1, w.ry(x1) + BAND - 4); ctx.lineTo(x0, y + BAND - 4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = rgbStr(P.snowHi, 0.7); ctx.lineWidth = 1.5; ctx.beginPath(); for (let x = x0 + 40; x < x1 - 40; x += 90) { const yy = w.ry(x); const s2 = hash(x * 0.37 + d.seed * 9); ctx.moveTo(x, yy + 4); ctx.lineTo(x + 20 + s2 * 20, yy + 10 + s2 * 8); ctx.lineTo(x + 34 + s2 * 30, yy + 6); } ctx.stroke(); return;
  }
  // (round 26) a built wall standing on the slope: the top is level, the foot runs along the hillside under it down to
  // the landing snow (a thin line of snow lies against it), and the end is an upright pier from the top edge down into
  // the landing snow (the terrain itself drops upright behind it: World.wallDrop). No piles hang under the quay
  const st = d.style; const w = world; const xa = x0 + 30; const xe = x1 + WALL_FACE + 4; const yL = w.ry(xe); const drop = yL - y;
  const bot = (x) => lerp(y + 22, yL + 4, clamp((x - xa) / (xe - xa), 0, 1));
  const cols = {
    stone: [mixRgb(P.mid, P.dark, 0.45), mixRgb(P.dark, [10, 10, 20], 0.2), mixRgb(P.snowTop, P.mid, 0.45)],
    balustrade: [mixRgb(P.snowTop, P.near, 0.45), mixRgb(P.near, P.dark, 0.4), mixRgb(P.snowTop, P.body, 0.15)],
    quay: [[107, 84, 70], [70, 54, 46], [150, 120, 96]],
    mosaic: [mixRgb(P.snowTop, P.accent, 0.25), mixRgb(P.near, P.dark, 0.3), mixRgb(P.snowTop, P.body, 0.1)],
    logdeck: [[118, 92, 72], [78, 60, 48], [156, 126, 98]]
  }[st] || [P.mid, P.dark, P.snowTop];
  const [face, shadow, coping] = cols;
  const wedge = () => { ctx.beginPath(); ctx.moveTo(xa, y + 16); ctx.lineTo(xe, y + 16); ctx.lineTo(xe, bot(xe)); ctx.lineTo(xa, bot(xa)); ctx.closePath(); };
  ctx.fillStyle = rgbStr(face); wedge(); ctx.fill();
  ctx.save(); wedge(); ctx.clip();
  ctx.strokeStyle = rgbStr(shadow, 0.55); ctx.lineWidth = 1.5; ctx.beginPath();
  if (st === 'quay' || st === 'logdeck') {
    for (let yy = y + 26; yy < yL + 8; yy += 12) { ctx.moveTo(xa, yy); ctx.lineTo(xe, yy); }
    ctx.stroke();
    if (st === 'quay') { ctx.fillStyle = rgbStr(shadow, 0.85); for (let x = xe - 96; x > xa + 40; x -= 96) ctx.fillRect(x - 4, y + 16, 8, bot(x) - y - 16); } // the quay's upright timbers stand on the slope (they end at the wall's foot)
    else { ctx.fillStyle = rgbStr(shadow, 0.8); for (let x = xe - 150; x > xa + 60; x -= 150) for (let yy = y + 32; yy < bot(x) - 4; yy += 24) { ctx.beginPath(); ctx.arc(x, yy, 4.5, 0, TAU); ctx.fill(); } } // the crib's cross logs, seen end-on
  } else {
    let row = 0; for (let yy = y + 30; yy < yL + 8; yy += 16, row++) { ctx.moveTo(xa, yy); ctx.lineTo(xe, yy); for (let x = xa + (row % 2) * 17; x < xe; x += 34) { ctx.moveTo(x, yy - 16); ctx.lineTo(x, yy); } }
    ctx.stroke();
  }
  if (st === 'mosaic') mosaicStrip(ctx, xa, y + 18, x1 - xa - 6, 12, 1, d.seed * 10);
  ctx.restore();
  // the snow lying against the wall's foot, the coping along the top
  if (drop < 0.4 * (xe - xa)) { ctx.fillStyle = rgbStr(mixRgb(P.snowTop, P.body, 0.18)); ctx.beginPath(); ctx.moveTo(xa - 40, y + 21); ctx.lineTo(xe, bot(xe) - 5); ctx.lineTo(xe, bot(xe) + 2); ctx.lineTo(xa - 40, y + 24); ctx.closePath(); ctx.fill(); } // (not under a tall, short wall such as the glass house's: a steep white line in the hillside reads as nothing)
  ctx.fillStyle = rgbStr(coping); ctx.fillRect(xa, y + 13, xe - xa, 6);
  // the end pier: upright from under the snow cap down into the landing snow, a cap stone, a little drift at its foot
  const px = x1 - 8; const pw = xe - px;
  ctx.fillStyle = rgbStr(shadow); ctx.fillRect(px, y + 8, pw, yL + 4 - (y + 8));
  if (st === 'logdeck') { ctx.fillStyle = rgbStr(coping); for (let yy = y + 30; yy < yL - 4; yy += 16) { ctx.beginPath(); ctx.arc(px + pw / 2, yy, 6, 0, TAU); ctx.fill(); } }
  else if (st === 'quay') { ctx.fillStyle = rgbStr(coping, 0.5); ctx.fillRect(px + 3, y + 20, 2, yL - y - 22); }
  else { ctx.fillStyle = rgbStr(coping); ctx.fillRect(px - 3, y + 12, pw + 5, 7); ctx.fillStyle = rgbStr(face, 0.35); ctx.fillRect(px, y + 19, 3, yL - y - 17); }
  ctx.fillStyle = rgbStr(P.snowTop); ctx.beginPath(); ctx.moveTo(xe - 1, yL - 9); ctx.quadraticCurveTo(xe + 8, yL + 2, xe + 26, w.ry(xe + 26) + 1); ctx.lineTo(xe - 1, yL + 3); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x1 - 34, y + 1); ctx.quadraticCurveTo(xe - 2, y - 3, xe + 3, y + 8); ctx.quadraticCurveTo(xe - 2, y + 13, x1 - 10, y + 10); ctx.lineTo(x1 - 34, y + 10); ctx.fill();
}
/* ---------------- hearts, upgrades, flags ---------------- */
const glowSprites = {};
function glowSprite(kind) {
  if (glowSprites[kind]) return glowSprites[kind];
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(255,214,110,0.65)'); gr.addColorStop(1, 'rgba(255,190,90,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(32, 32, 30, 0, TAU); g.fill(); glowSprites[kind] = c; return c;
}
// a heart with its glow, pre-drawn at the current zoom (bucketed) so each heart costs one drawImage
// [M3-N] one sprite per hearts-multiplier level: the glow grows larger and stronger with the level (x1 is the old heart,
// 64 units; x5 reaches 104 units), made once per zoom bucket and level, never a shadowBlur
const HEART_GLOW = [[30, 0.65, 0], [33, 0.72, 0.12], [36, 0.8, 0.2], [40, 0.86, 0.28], [45, 0.92, 0.36]]; // radius, inner alpha, warm ring alpha
const heartSprs = [];
function heartSprite(s, lv) {
  lv = clamp(lv | 0 || 1, 1, 5); const q = Math.max(0.25, Math.round(s * DPR * 8) / 8); const old = heartSprs[lv]; if (old && old.q === q) return old;
  const G = HEART_GLOW[lv - 1]; const U = lv === 1 ? 64 : Math.ceil(G[0] + 2) * 2; const m = U / 2;
  const c = document.createElement('canvas'); c.width = c.height = Math.ceil(U * q); const g = c.getContext('2d'); g.scale(q, q);
  if (lv === 1) g.drawImage(glowSprite('heart'), 0, 0);
  else {
    const gr = g.createRadialGradient(m, m, 2, m, m, G[0]); gr.addColorStop(0, 'rgba(255,214,110,' + G[1] + ')'); gr.addColorStop(0.45, 'rgba(255,186,96,' + (G[1] * 0.55).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,170,90,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(m, m, G[0], 0, TAU); g.fill();
    if (G[2] > 0) { g.lineWidth = 2.5; g.strokeStyle = 'rgba(255,236,170,' + G[2] + ')'; g.beginPath(); g.arc(m, m, 17 + lv, 0, TAU); g.stroke(); } // a soft ring round the heart from x2 up
  }
  heartPath(g, m, m, 11); g.fillStyle = '#ffc94a'; g.fill(); g.lineWidth = 2.2; g.strokeStyle = '#fff1c4'; g.stroke();
  heartPath(g, m - 2, m - 2, 4.5); g.fillStyle = 'rgba(255,250,220,0.7)'; g.fill();
  const spr = { c, q, U }; heartSprs[lv] = spr; return spr;
}
function drawHearts(t, x0, x1, s) {
  const w = world; let prev = null; const hs = heartSprite(s, run && !demo ? run.lv : 1); const spr = hs.c; const U = hs.U; const U2 = U / 2; const dots = []; const show = []; // [M3-N] the glow of the multiplier's level
  for (let i = 0; i < w.hearts.length; i++) {
    const h = w.hearts[i]; let x; let y;
    if (h.pull && !h.taken) { x = h.px; y = h.py; } else { if (h.kind !== 'path' && (h.x < x0 - 80 || h.x > x1 + 80)) { prev = null; continue; } w.heartPos(h, TMP2); x = TMP2.x; y = TMP2.y + Math.sin(t * 3 + i) * 3; }
    if (x < x0 - 60 || x > x1 + 60) { prev = null; continue; }
    if (prev && prev.g === h.g && !h.taken && !prev.taken) dots.push(prev.x, prev.y, x, y);
    prev = { x, y, g: h.g, taken: h.taken }; if (!h.taken) show.push(x, y);
  }
  if (dots.length) { // the dotted line that leads the eye from heart to heart
    if (GPU.on) { ctx.fillStyle = 'rgba(255,214,120,0.85)'; /* (round 25) one circle each, see drawParticlesGpu */ for (let i = 0; i < dots.length; i += 4) for (let k = 1; k <= 3; k++) { const f = k / 4; const px = lerp(dots[i], dots[i + 2], f); const py = lerp(dots[i + 1], dots[i + 3], f); const rr = 1.8 + (k === 2 ? 0.6 : 0); ctx.beginPath(); ctx.arc(px, py, rr, 0, TAU); ctx.fill(); } }
    else {
      ctx.fillStyle = 'rgba(255,214,120,0.85)'; ctx.beginPath();
      for (let i = 0; i < dots.length; i += 4) for (let k = 1; k <= 3; k++) { const f = k / 4; const px = lerp(dots[i], dots[i + 2], f); const py = lerp(dots[i + 1], dots[i + 3], f); const rr = 1.8 + (k === 2 ? 0.6 : 0); ctx.moveTo(px + rr, py); ctx.arc(px, py, rr, 0, TAU); }
      ctx.fill();
    }
  }
  for (let i = 0; i < show.length; i += 2) ctx.drawImage(spr, show[i] - U2, show[i + 1] - U2, U, U);
}
// upgrade icons (also used by the HUD)
function drawUpgradeIcon(g, kind, x, y, r, t) {
  const U = UPGRADES[kind]; g.save(); g.translate(x, y);
  g.fillStyle = '#262449'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.lineWidth = r * 0.16; g.strokeStyle = U.col; g.stroke();
  const s = r / 17; g.scale(s, s); g.fillStyle = U.col; g.strokeStyle = U.col; g.lineCap = 'round'; g.lineJoin = 'round';
  switch (kind) {
    case 'magnet': g.lineWidth = 5; g.beginPath(); g.arc(0, -1, 7, Math.PI, 0); g.lineTo(7, 7); g.moveTo(-7, -1); g.lineTo(-7, 7); g.stroke(); g.fillStyle = '#fbf3ee'; g.fillRect(-10, 5, 6, 4); g.fillRect(4, 5, 6, 4); break;
    case 'shield': g.lineWidth = 3; g.beginPath(); g.moveTo(0, -11); g.quadraticCurveTo(9, -9, 9, -3); g.quadraticCurveTo(8, 7, 0, 11); g.quadraticCurveTo(-8, 7, -9, -3); g.quadraticCurveTo(-9, -9, 0, -11); g.closePath(); g.globalAlpha = 0.35; g.fill(); g.globalAlpha = 1; g.stroke(); g.beginPath(); g.moveTo(-4, -3); g.quadraticCurveTo(0, -7, 4, -4); g.stroke(); break;
  }
  g.restore();
}
function starPath(c, x, y, r) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5; const rr = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath(); }
function drawItem(it, t) {
  const y = it.y + Math.sin(t * 3 + it.x) * 4; const U = UPGRADES[it.kind];
  if (GPU.on) { // the glow and the icon as sprites (the icon pulses: drawn scaled)
    drawSprite(sprite('glow:' + it.kind, 48, 48, (g) => { const gl = g.createRadialGradient(0, 0, 4, 0, 0, 46); gl.addColorStop(0, rgbStr(hexRgb(U.col), 0.7)); gl.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gl; g.beginPath(); g.arc(0, 0, 46, 0, TAU); g.fill(); }), it.x, y, 1);
    drawSprite(sprite('icon:' + it.kind, 24, 24, (g) => drawUpgradeIcon(g, it.kind, 0, 0, 19, 0)), it.x, y, 1 + 0.06 * Math.sin(t * 6)); return;
  }
  const gl = ctx.createRadialGradient(it.x, y, 4, it.x, y, 46); gl.addColorStop(0, rgbStr(hexRgb(U.col), 0.7)); gl.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(it.x, y, 46, 0, TAU); ctx.fill();
  drawUpgradeIcon(ctx, it.kind, it.x, y, 19 * (1 + 0.06 * Math.sin(t * 6)), t);
}
const flagImgs = new Map();
function flagImage(rider) {
  if (!rider) return null; if (flagImgs.has(rider.id)) return flagImgs.get(rider.id);
  const rec = { img: null, canvas: portraitCanvas(rider, 64), ok: false }; flagImgs.set(rider.id, rec);
  if (rider.photo) { const im = new Image(); im.onload = () => { rec.ok = true; }; im.src = rider.photo; rec.img = im; }
  return rec;
}
function drawFlags(x0, x1, t) {
  if (!run || demo) return;
  for (let i = 0; i < run.flags.length; i++) {
    const f = run.flags[i]; if (f.x < x0 - 80 || f.x > x1 + 80) continue;
    let gy = world.ground(f.x); if (!Number.isFinite(gy)) gy = world.ry(f.x);
    const big = f.record ? 1.45 : 1; const ph = 90 * big;
    ctx.fillStyle = '#25234a'; ctx.fillRect(f.x - 2, gy - ph, 4, ph);
    const wave = Math.sin(t * 5 + i) * 4;
    ctx.fillStyle = f.record ? '#ffcf5a' : f.me ? '#ff8a1f' : '#f2a0b4';
    ctx.beginPath(); ctx.moveTo(f.x + 2, gy - ph); ctx.quadraticCurveTo(f.x + 30 * big, gy - ph + wave, f.x + 58 * big, gy - ph + 6 + wave); ctx.lineTo(f.x + 58 * big, gy - ph + 34 * big + wave); ctx.quadraticCurveTo(f.x + 30 * big, gy - ph + 28 * big - wave, f.x + 2, gy - ph + 34 * big); ctx.closePath(); ctx.fill();
    const r = 15 * big; const cx = f.x + 2; const cy = gy - ph - r + 2;
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fillStyle = '#f2a98e'; ctx.fill(); ctx.clip();
    const im = f.pic; if (im && im.ok) ctx.drawImage(im.img, cx - r * 1.3, cy - r * 1.05, r * 2.6, r * 2.6); else if (im) ctx.drawImage(im.canvas, cx - r, cy - r, r * 2, r * 2);
    ctx.restore(); ctx.lineWidth = 2.5; ctx.strokeStyle = f.record ? '#ffcf5a' : '#fbf3ee'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
    ctx.font = `700 ${Math.round(13 * big)}px Rubik, 'Segoe UI', Arial, system-ui, sans-serif`; /* [M3-Q] Rubik */ ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#262449'; ctx.fillText(f.label, f.x + 7, gy - ph + 17 * big + wave * 0.5);
  }
}
/* ---------------- rider ---------------- */
// the drawn rider sprite (round 10): one scale per rider (the neutral figure SPRITE_H world px tall), each pose placed
// with its board's underside centre on the rider's position and its built-in board angle undone, so the board lies on
// the ride line and follows the physics angle; pose changes cross-fade over ~80 ms
const SPRITE_H = Math.max(50, Math.min(110, Number(SPRITE_CFG.height) || 74)); // config riderSprites.height
const BODY_H = 70; // the code-drawn rider's height (board to head)
function riderDrawnH() { const id = spriteRiderId(); return id && Sprites.ready(id) ? SPRITE_H : BODY_H; }
function spriteRiderId() { return Sprites.on ? currentRider().id : null; } // (round 14) the title-screen demo rides as the chosen rider's sprite too
// while a rider's sprite is still loading nothing is drawn in its place (the code-drawn figure is kept only for a load error)
function spriteLoading(id) { if (!id || !Sprites.on) return false; if (!Sprites.man) return !Sprites.manFailed; if (!Sprites.has(id)) return false; const s = Sprites.sets.get(id); return !s || (!s.failed && !Sprites.ready(id)); }
function drawSpritePose(id, pose, al) {
  const m = Sprites.meta(id, pose); const n = Sprites.meta(id, 'neutral'); const k = SPRITE_H / (n.bbox[3] - n.bbox[1]) * (m.scale > 0 ? m.scale : 1); // scale: poses drawn smaller in the art (scripts/pose-scale.py)
  const cv = Sprites.canvas(id, pose, k * cam.s * DPR); const S = Sprites.man.size || 512;
  ctx.save(); if (al < 1) ctx.globalAlpha = al;
  if (m.center) ctx.drawImage(cv, -m.center.cx * k, -m.center.cy * k - SPRITE_H * 0.45, S * k, S * k); // crash / crash-body: the body centre about the rider's middle
  else if (m.axis) { ctx.rotate(-m.axis.angle * Math.PI / 180); ctx.drawImage(cv, -m.axis.cx * k, -m.axis.cy * k, S * k, S * k); } // the loose board: its own centre and long axis
  else { const b = m.board; ctx.rotate(-b.angle * Math.PI / 180); ctx.drawImage(cv, -b.cx * k, -b.cy * k, S * k, S * k); }
  ctx.restore();
}
function drawRiderSprite(id, r, t) {
  const air = !r.grounded && !r.att; const grind = r.att && r.att.p.mode !== 'loop';
  const has = (p) => Sprites.hasPose(id, p); const now0 = run ? run.t : t; let pose;
  // crash: the crash pose (board on the feet) for the first 0.15 s, then the board comes off: the body tumbles in the
  // crash-body pose and the board flies as its own body (R.board) in the crash-board drawing
  if (r.crashed) { if (r.crashAt == null) r.crashAt = now0; r.spriteBoardOff = now0 - r.crashAt > 0.15 && has('crash-body') && has('crash-board'); pose = r.spriteBoardOff ? 'crash-body' : has('crash') ? 'crash' : 'jump'; }
  else {
    // a spin (flip) is flown with the arms spread (the 'grind' drawing), from the moment the rider starts turning until the landing
    if (!air) r.spinPose = false; else if (Math.abs(r.angV) > 1.5) r.spinPose = true;
    r.crashAt = null; r.spriteBoardOff = false; pose = air ? (r.grabT > 0 && has('grab') ? 'grab' : r.spinPose && has('grind') ? 'grind' : 'jump') : grind ? (has('grind') ? 'grind' : 'neutral') : r.brakeOn ? (has('grind') ? 'grind' : 'neutral') : r.tuck ? 'race' : 'neutral'; }
  const now = run ? run.t : t; if (pose !== r.sPose) { r.sPrev = r.sPose || pose; r.sPose = pose; r.sT = now; }
  const f = clamp((now - r.sT) / 0.08, 0, 1);
  // (round 21) braking: the carving stance, leaned back against the slope (eased in and out)
  r.leanB = (r.leanB || 0) + ((r.brakeOn && !air ? 1 : 0) - (r.leanB || 0)) * 0.25; if (r.leanB > 0.01) { ctx.save(); ctx.rotate(-0.22 * r.leanB); }
  if (f < 1 && r.sPrev !== pose) drawSpritePose(id, r.sPrev, 1 - f);
  drawSpritePose(id, pose, f < 1 ? Math.max(f, 0.35) : 1);
  if (r.leanB > 0.01) ctx.restore();
  Sprites.lastPose = pose; Sprites.drawn = (Sprites.drawn || 0) + 1;
}
function drawRider(r, alpha, t) {
  if (SKIP.has('rider')) return; // (debug) the reference pictures leave the rider out
  const P = r.scarf;
  // board trail while tricking
  // (round 25) on a GPU canvas round-capped segments are drawn as a butt-capped line plus a circle at each end (the same shape in an opaque
  // colour): lines and circles are ready-made shapes for a GPU canvas, a round-capped stroke is a path with a mask
  if (GPU.on) {
    for (let i = 0; i < r.trail.length; i++) { const q = r.trail[i]; ctx.strokeStyle = rgbStr(hexRgb(r.look.board), q.life / 0.35 * 0.35); ctx.lineWidth = 3; ctx.lineCap = 'butt'; const dx = q.x2 - q.x1; const dy = q.y2 - q.y1; const e = 1.17 / Math.max(1e-3, Math.hypot(dx, dy)); ctx.beginPath(); ctx.moveTo(q.x1 - dx * e, q.y1 - dy * e); ctx.lineTo(q.x2 + dx * e, q.y2 + dy * e); ctx.stroke(); } // (translucent: lengthened by what the caps added instead)
    ctx.strokeStyle = r.look.scarf; ctx.fillStyle = r.look.scarf; ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
    for (let i = 1; i < P.length; i++) { ctx.lineWidth = lerp(6.5, 3, i / P.length); ctx.beginPath(); ctx.moveTo(P[i - 1].x, P[i - 1].y); ctx.lineTo(P[i].x, P[i].y); ctx.stroke(); }
    for (let i = 1; i < P.length; i++) { const lw = lerp(6.5, 3, i / P.length); ctx.beginPath(); ctx.arc(P[i - 1].x, P[i - 1].y, lw / 2, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(P[i].x, P[i].y, lw / 2, 0, TAU); ctx.fill(); } // (all the lines, then all the circles: shapes of one kind in a row go to the graphics card as one batch)
    ctx.lineCap = 'round';
  } else {
    for (let i = 0; i < r.trail.length; i++) { const q = r.trail[i]; ctx.strokeStyle = rgbStr(hexRgb(r.look.board), q.life / 0.35 * 0.35); ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(q.x1, q.y1); ctx.lineTo(q.x2, q.y2); ctx.stroke(); }
    ctx.strokeStyle = r.look.scarf; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = 1; i < P.length; i++) { ctx.lineWidth = lerp(6.5, 3, i / P.length); ctx.beginPath(); ctx.moveTo(P[i - 1].x, P[i - 1].y); ctx.lineTo(P[i].x, P[i].y); ctx.stroke(); }
  }
  const x = lerp(r.px, r.x, alpha); const y = lerp(r.py, r.y, alpha); const a = r.pang + wrapAng(r.ang - r.pang) * alpha;
  const sid = spriteRiderId(); if (sid) Sprites.want(sid); const spr = sid && Sprites.ready(sid); const wait = !spr && spriteLoading(sid);
  if (r.crashed && wait) return;
  if (r.crashed && spr) { ctx.save(); ctx.translate(x, y - 12); ctx.rotate(a); ctx.translate(0, 12); drawRiderSprite(sid, r, t); ctx.restore(); // tumbling
    if (r.spriteBoardOff) { const b = r.board; ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a); drawSpritePose(sid, 'crash-board', 1); ctx.restore(); Sprites.drawnBoard = (Sprites.drawnBoard || 0) + 1; } // the board, off
    return; }
  if (r.crashed) {
    const b = r.board; ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a);
    ctx.fillStyle = r.look.board; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(-30, -5, 60, 6, 3); else ctx.rect(-30, -5, 60, 6); ctx.fill(); ctx.restore();
    ctx.save(); ctx.translate(x, y - 12); ctx.rotate(a); ctx.translate(0, 28);
    drawRiderBody(ctx, Object.assign({}, r.look, { board: 'rgba(0,0,0,0)' }), { crouch: 8, tuck: 0.7 + 0.3 * Math.sin(t * 14), t, arms: 1 }); ctx.restore();
    return;
  }
  const up = upKind(); const look = r.look;
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  const sq = r.squash; ctx.scale(1 + sq * 0.35, 1 - sq * 0.45);
  const air = !r.grounded && !r.att; const grind = r.att && r.att.p.mode !== 'loop';
  const tuck = air ? clamp(Math.abs(r.angV) / PHYS.spinMax, 0, 1) : 0;
  const pose = { crouch: 4 + sq * 22 + (r.att && r.att.p.mode === 'loop' ? 4 : 0), tuck, t, arms: air ? 0.6 - tuck * 0.6 : 0 };
  if (r.tuck && !grind) { pose.crouch = 18; pose.lean = 1; pose.arms = 0; } // racing tuck: body low, board flat
  else if (grind) { pose.spread = 1; pose.crouch = r.tuck ? 14 : 8; }
  if (air && r.grabT > 0) { pose.grab = clamp(r.grabT / 0.12, 0, 1); pose.arms = 0; }
  if (spr) { // the board's angle on screen never jumps at a take-off or landing (the physics angle snaps to the slope there): at most 5 deg a frame while grounded
    // (round 23) 5 deg per 1/60 s of render time (it was per frame: a slow machine drew fewer frames and the board lagged the
    // slope; and the rotation itself had slipped into the comment, so the eased angle was never drawn)
    const fdt = r.sAt != null ? clamp(t - r.sAt, 0, 0.1) : 1 / 60; r.sAt = t;
    const prev = r.sA == null ? a : r.sA; const d = wrapAng(a - prev); const mx = 0.087 * Math.max(1, fdt * 60); r.sA = air && r.airT > 0.12 ? a : prev + clamp(d, -mx, mx); // and for the first ~0.1 s in the air (the take-off frame)
    ctx.rotate(r.sA - a);
    drawRiderSprite(sid, r, t);
  } else if (!wait) drawRiderBody(ctx, look, pose); // the code-drawn body only when the sprite cannot be loaded (never while it is still loading)
  if (up === 'shield' && GPU.on) { const rem = r.up.t; const fl = rem < 1.2 ? 0.5 + 0.5 * Math.sin(t * 22) : 1; const pu = 1 + 0.04 * Math.sin(t * 6); ctx.save(); ctx.globalAlpha = fl; // the bubble as a sprite, scaled by its pulse
    drawSprite(sprite('shield', 52, 60, (g) => { g.fillStyle = 'rgba(127,216,255,0.16)'; g.beginPath(); g.ellipse(0, 0, 44, 52, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(127,216,255,0.9)'; g.lineWidth = 4; g.beginPath(); g.ellipse(0, 0, 44, 52, 0, -1.15, 1.15); g.stroke(); g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 2; g.beginPath(); g.ellipse(0, 0, 36, 44, 0, -0.9, -0.2); g.stroke(); }), 6, -34, pu); ctx.restore(); }
  else if (up === 'shield') { const rem = r.up.t; const fl = rem < 1.2 ? 0.5 + 0.5 * Math.sin(t * 22) : 1; const pu = 1 + 0.04 * Math.sin(t * 6); ctx.save(); ctx.globalAlpha = fl; ctx.fillStyle = 'rgba(127,216,255,0.16)'; ctx.strokeStyle = 'rgba(232,250,255,0.85)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(6, -34, 44 * pu, 52 * pu, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(127,216,255,0.9)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(6, -34, 44 * pu, 52 * pu, 0, -1.15, 1.15); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(6, -34, 36 * pu, 44 * pu, 0, -0.9, -0.2); ctx.stroke(); ctx.restore(); } // a translucent bubble with a bright front arc (the side that meets the obstacles); it flickers in its last second
  ctx.restore();
  if (up === 'magnet') { ctx.strokeStyle = `rgba(255,107,107,${0.35 + 0.3 * Math.sin(t * 10)})`; ctx.lineWidth = 2.5; const rr = 60 + Math.sin(t * 5) * 4;
    if (GPU.on) { // (round 25) the dashed ring as its dashes, each a plain butt-capped line (5 px on, 7 px off round the circle, from the same start): one dashed circle cost the emulated GPU more than the rest of the frame
      ctx.lineCap = 'butt'; const C = TAU * rr; for (let d = 0; d < C; d += 12) { const a0 = d / rr; const a1 = Math.min(d + 5, C) / rr; ctx.beginPath(); ctx.moveTo(x + rr * Math.cos(a0), y - 34 + rr * Math.sin(a0)); ctx.lineTo(x + rr * Math.cos(a1), y - 34 + rr * Math.sin(a1)); ctx.stroke(); } ctx.lineCap = 'round';
    } else { ctx.setLineDash([5, 7]); ctx.beginPath(); ctx.arc(x, y - 34, rr, 0, TAU); ctx.stroke(); ctx.setLineDash([]); } }
}
/* ---------------- the world pass ---------------- */
// a world x for text of world width w centred there, moved so the whole text stays on screen
function inView(x, w, cx, s) { const lo = cx - W / 2 / s + w / 2 + 8 / s; const hi = cx + W / 2 / s - w / 2 - 8 / s; return lo > hi ? cx : clamp(x, lo, hi); }
/* [M2-O] (round 26) the warning sign: a small red triangle with a snow-white "!" and a thin ink edge floats just over
 * every piece that ends the run (over an overhead piece: at its underside's level, at the end the rider comes to; on a
 * grind piece: at its front face), the same in all ten scenes, in addition to the piece's red rim. From the moment the
 * piece is in view until the rider is past it; a rolling piece carries it along. It pulses (scale 1 -> 1.15 and a soft
 * halo, twice a second, all signs in phase); a timed piece at rest (riding over it is safe then) shows it still and dimmed.
 * Never on anything harmless. It is drawn before the hearts and moved up where it would sit on one. Two pre-made sprites
 * (the sign, the halo) scaled by drawImage: no path, no filter, no shadow per frame. Its size on screen follows the
 * rider's head (WARN.head world px at the view's zoom, the pulse included), never under WARN.min px (readable on a phone;
 * only when the view is pulled far back is that more than the head) and never over WARN.max px. config obstacleWarning:
 * false switches it off.
 * WARN.list: what the last frame showed (the tests: __mmgDebug.warns()). */
/* [r35] twice the size it was (22 / 10-16 px), and standing on the piece's base (its foot on the snow at the piece's
 * uphill foot, on the piece's lower front) so it reads as the piece's own sign, not a thing of its own in the air */
const WARN = { on: CFG.obstacleWarning !== false && DBG.obstacleWarning !== false, head: 44, min: 22, max: 34, pulse: 0.15, hz: 2, c: null, halo: null, list: [], T: { x: 0, y: 0 } };
function warnSprites() {
  if (WARN.c) return;
  const css = (name, fb) => { try { const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim(); return v || fb; } catch (e) { return fb; } };
  const mk = (paint) => { const c = document.createElement('canvas'); c.width = 96; c.height = 96; paint(c.getContext('2d')); return c; };
  WARN.c = mk((g) => { g.lineJoin = 'round'; g.beginPath(); g.moveTo(48, 12); g.lineTo(86, 82); g.lineTo(10, 82); g.closePath();
    g.lineWidth = 14; g.strokeStyle = css('--ink', '#1b1b2f'); g.stroke(); g.lineWidth = 7; g.strokeStyle = DZ.warnA; g.stroke(); g.fillStyle = DZ.warnA; g.fill();
    g.fillStyle = css('--snow', '#ffffff'); g.fillRect(43, 32, 10, 27); g.beginPath(); g.arc(48, 70, 6, 0, TAU); g.fill(); });
  WARN.halo = mk((g) => { const gr = g.createRadialGradient(48, 48, 8, 48, 48, 48); gr.addColorStop(0, 'rgba(232,69,44,0.6)'); gr.addColorStop(1, 'rgba(232,69,44,0)'); g.fillStyle = gr; g.fillRect(0, 0, 96, 96); });
}
function drawWarnings(t, x0, x1, s, yTop) {
  WARN.list.length = 0; if (!WARN.on || WARN.off || SKIP.has('warn') || HIDE.kind) return; /* (WARN.off, HIDE.kind: the contrast checks' renders without them) */ const w = world; const r = R; if (!w || !r) return; warnSprites();
  const size = clamp(WARN.head * s, WARN.min, WARN.max) / (1 + WARN.pulse) / s; /* (at the pulse's peak: the rider's head, never under WARN.min nor over WARN.max px on screen; between beats 1 / 1.15 of that) */ const beat = reduceMotion.matches ? 0.5 : 0.5 + 0.5 * Math.sin(t * TAU * WARN.hz); /* (reduced motion: shown, not pulsing) */ const rx = r.x; const T = WARN.T;
  const put = (kind, ax, ay, rest, o) => { // (ax, ay): where the sign's foot points; moved up while a heart is in its place
    if (ax < x0 + 40 - size || ax > x1 - 40 + size) return; // (x0, x1: the view and 40 px each side)
    for (let n = 0; n < 4; n++) { let onHeart = false; for (let i = 0; i < w.hearts.length; i++) { const h = w.hearts[i]; if (h.taken || (h.x != null && Math.abs(h.x - ax) > 400)) continue; w.heartPos(h, T); if (Math.abs(T.x - ax) < size * 0.5 + 16 && T.y > ay - size - 16 && T.y < ay + 16) { onHeart = true; break; } } if (!onHeart) break; ay -= size + 18; }
    const k = rest ? 1 : 1 + WARN.pulse * beat; const sz = size * k; WARN.list.push({ kind, x: ax, y: ay, size: sz * s, rest: !!rest, pid: o ? pieceId(o) : 0 });
    if (!rest && !HIDE.noGlow) { ctx.globalAlpha = 0.25 + 0.4 * beat; const hs = size * 2.1; ctx.drawImage(WARN.halo, ax - hs / 2, ay - size * 0.5 - hs / 2, hs, hs); }
    ctx.globalAlpha = rest ? 0.45 : 1; ctx.drawImage(WARN.c, ax - sz / 2, ay - sz, sz, sz); ctx.globalAlpha = 1; };
  for (let i = 0; i < w.obs.length; i++) { const k = w.obs[i]; if (k.smashed || rx > k.x + k.w * 0.5 || k.x < x0 - 60 || k.x > x1 + 60) continue; const ax = Math.min(k.x, k.x - k.w * 0.5 + size * 0.6); put(k.kind, ax, w.ry(ax) + size * 0.06, false, k); } // on its uphill foot (a narrow piece: centred on it)
  for (let i = 0; i < w.haz2.length; i++) { const o = w.haz2[i]; if (o.smashed || o.gone) continue;
    if (o.giant) { if (o.st === 'wait' || (o.fam === 'cross' && rx > o.x + o.r)) continue; const ax = o.x - o.r * 0.45; put(o.kind, ax, w.ry(ax) - 2, false, o); continue; } // a giant: over the ball (a crossing one: over where it crosses, from its tell on), kept under the score line when the ball's top is out of view
    if (o.fam === 'over') { if (rx > o.x1) continue; put(o.kind, o.x0 + 14, o.under(o.x0 + 14) + size + 6, false, o); } // hanging just under the underside's uphill end: where a head would hit
    else if (o.fam === 'grind') { if (rx > o.x0 + 20) continue; const ax = o.x0 + size * 0.2; put(o.kind, ax, w.ry(ax) + size * 0.06, false, o); } // on the foot of its front face
    else if (o.fam === 'roll') { if (!o.rel || o.passed) continue; const ax = o.x - o.r * 0.45; put(o.kind, ax, w.ry(ax) - 2, false, o); } // on its lower front, rolling with it
    else { if (rx > o.x + o.ww) continue; const ph = hz2Phase(o); const ax = Math.min(o.x, o.x - o.ww * 0.5 + size * 0.6); put(o.kind, ax, w.ry(ax) + size * 0.06, !(ph.on || ph.tell), o); } }
}
function drawWorld(P, alpha, t) {
  const w = world; const r = R;
  const cx = lerp(cam.px, cam.x, alpha); const cy = lerp(cam.py, cam.y, alpha); const s = lerp(cam.ps, cam.s, alpha);
  const sx = shake > 0 ? (Math.random() - 0.5) * shake : 0; const sy = shake > 0 ? (Math.random() - 0.5) * shake : 0;
  ctx.save();
  ctx.translate(W / 2 + sx, H / 2 + sy); ctx.scale(s, s); ctx.translate(-cx, -cy);
  const x0 = cx - W / 2 / s - 40; const x1 = cx + W / 2 / s + 40; const yBot = cy + H / 2 / s + 60; const top = cy - H / 2 / s - 60;
  TXT.frame++;
  if (GPU.on) { // the tiles' scale follows the zoom in steps of 12 %: nothing in a tile but the 3 px snow line depends on the zoom it was made at (the deep band's depth, 150 screen px, is applied when the tiles are drawn)
    if (TT.world !== w || TT.dpr !== DPR) { ttClear(); TT.world = w; TT.dpr = DPR; TT.ts = 0; }
    if (!(s <= TT.ts * 1.12 && s >= TT.ts / 1.12)) TT.ts = s; wlFrame(x0, x1); }
  drawCeiling(P, x0, x1, top);
  if (!SKIP.has('decor')) for (let i = 0; i < w.decor.length; i++) { const d = w.decor[i]; if ((d.x1 || d.x) < x0 - 300 || d.x > x1 + 300) continue; drawDecor(d, P, t); }
  for (let i = 0; i < w.structs.length; i++) { const st = w.structs[i]; if (st.x1 < x0 - 200 || st.x0 > x1 + 200) continue; drawStruct(st, P, t); } // (round 18) behind the terrain: their feet stand in the snow
  for (const q of w.ramps) if (q.x1 > x0 - 200 && q.x0 < x1 + 200) drawRampBack(q, P, t); // (round 26) a big jump's banners, poles and boards stand behind the snow edge
  for (const q of w.gates) { if (q.x < x0 - 120 || q.x > x1 + 120) continue; drawGatePost(q, P, t); } // (round 26) and a speed gate's post
  for (let i = 0; i < w.paths.length; i++) { const p = w.paths[i]; if (p.bx1 + p.ox < x0 - 60 || p.bx0 + p.ox > x1 + 60) continue; if (preTerrain(p)) drawPath(p, P, t); }
  for (let i = 0; i < w.gaps.length; i++) { const g = w.gaps[i]; if (g.x1 < x0 || g.x0 > x1) continue; drawGapFill(g, P, yBot, t); } // (round 17) nothing else is drawn in a hole: the stream stones and the drifting floe are gone
  // [M2-A] a grind piece (low girder, lift rope, mooring line, balcony) stands behind the snow edge: its posts and columns go down into the snow
  for (let i = 0; i < w.haz2.length; i++) { const o = w.haz2[i]; if (o.fam !== 'grind' || o.x1 + 260 < x0 || o.x0 - 260 > x1) continue; drawHz2(o, P, t); }
  // natural hazards go behind the snow edge: drawn before the terrain so the snow lip covers their base
  for (let i = 0; i < w.obs.length; i++) { const k = w.obs[i]; if (!NATURAL.has(k.kind) || k.x < x0 - 60 || k.x > x1 + 60) continue; drawObstacle(k, w.ry(k.x), P, t); }
  // terrain, split by the holes: cached tiles on a GPU canvas, plain fills in software (round 25, see GPU)
  if (!SKIP.has('terrain')) {
    if (!(GPU.on && !TT.off && P === Backdrop.P && Backdrop.blend && drawTerrainTiles(x0, x1, yBot, s))) terrainRuns(x0, x1, 11 / s, (pts, gL, gR) => drawTerrainRun(pts, P, yBot, s, null, gL, gR)); // the Hermite slope is smooth: ~11 screen px per segment
  }
  if (DBG.ghostLine) for (const g of w.gaps) if (g.kind === 'kick' && g.x1 > x0 && g.x0 < x1) { ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(g.x0 - 1 / cam.s, g.lipY, 2 / cam.s, 3000); } // the visual test's sensitivity check for its vertical-line check (2 screen px wide at any zoom, round 19)
  for (let i = 0; i < w.decor.length; i++) { const d = w.decor[i]; if ((d.kind === 'terrace' || d.kind === 'plaza' || d.kind === 'stairs' || d.kind === 'harbourIce' || d.kind === 'basaltFloor') && d.x1 > x0 - 50 && d.x < x1 + 50) { if (d.kind === 'plaza' || !wlDraw(d, 0, P, () => drawStructure(d, P, t))) drawStructure(d, P, t); } }
  for (const g of w.gaps) { if (g.kind === 'thinice' && !g.broken && g.x1 > x0 && g.x0 < x1) drawSnowBridge(g, P); }
  for (const q of w.ramps) if (q.x1 > x0 - 200 && q.x0 < x1 + 200) drawRamp(q, P, t); // the lip's edge, the K-line and the Oslo tower: on the snow (round 26: the poles, banners and boards are behind it, drawRampBack)
  drawConnectorFX(P, x0, x1, top, yBot);
  for (let i = 0; i < w.boosts.length; i++) {
    const b = w.boosts[i]; if (b.x1 < x0 || b.x0 > x1) continue;
    if (GPU.on) { const q = sprite('chevron', 14, 9, (g) => { g.fillStyle = 'rgb(255,170,60)'; g.beginPath(); g.moveTo(-13, -8); g.lineTo(3, -8); g.lineTo(13, 0); g.lineTo(3, 8); g.lineTo(-13, 8); g.lineTo(-3, 0); g.closePath(); g.fill(); }); for (let x = b.x0; x < b.x1; x += 42) { if (x < x0 - 30 || x > x1) continue; ctx.globalAlpha = 0.45 + 0.45 * Math.sin(t * 10 - x * 0.05); drawSprite(q, x + 13, w.ry(x) + 5, 1); } ctx.globalAlpha = 1; continue; } // (round 25) one chevron sprite, faded per place
    for (let x = b.x0; x < b.x1; x += 42) { const y = w.ry(x); const a = 0.45 + 0.45 * Math.sin(t * 10 - x * 0.05); ctx.fillStyle = `rgba(255,170,60,${a})`; ctx.beginPath(); ctx.moveTo(x, y - 3); ctx.lineTo(x + 16, y - 3); ctx.lineTo(x + 26, y + 5); ctx.lineTo(x + 16, y + 13); ctx.lineTo(x, y + 13); ctx.lineTo(x + 10, y + 5); ctx.closePath(); ctx.fill(); }
  }
  for (const q of w.pads) { if (q.x1 < x0 || q.x0 > x1) continue; drawPad(q, P, t); }
  for (const q of w.gates) { if (q.x < x0 - 120 || q.x > x1 + 120) continue; drawGate(q, P, t); }
  for (let i = 0; i < w.paths.length; i++) { const p = w.paths[i]; if (p.bx1 < x0 - 60 || p.bx0 > x1 + 60) continue; if (!preTerrain(p)) drawPath(p, P, t); }
  for (let i = 0; i < w.vents.length; i++) { const v = w.vents[i]; if (v.x > x0 - 60 && v.x < x1 + 60) drawVent(v, P, t); }
  for (let i = 0; i < w.haz2.length; i++) { const o = w.haz2[i]; if (o.fam === 'grind') continue; /* [M2-A] drawn before the terrain */ const a = o.fam === 'roll' ? o.x - 560 : o.fam === 'cross' ? o.x0 - 460 : (o.x0 != null ? o.x0 : o.x) - 260; const b = o.fam === 'roll' ? o.x + 80 : (o.x1 != null ? o.x1 : o.x) + 260; /* (round 21: the surroundings reach out) */ if (b < x0 || a > x1) continue; drawHz2(o, P, t); } // (round 19) the new hazard families
  for (let i = 0; i < w.obs.length; i++) { const k = w.obs[i]; if (NATURAL.has(k.kind) || k.x < x0 - 60 || k.x > x1 + 60) continue; drawObstacle(k, w.ry(k.x), P, t); }
  for (let i = 0; i < w.items.length; i++) { const it = w.items[i]; if (it.taken || it.x < x0 - 60 || it.x > x1 + 60) continue; drawItem(it, t); }
  drawFlags(x0, x1, t);
  drawWarnings(t, x0, x1, s, top + 60); // [M2-O] before the hearts: a heart is never covered
  if (!SKIP.has('hearts')) drawHearts(t, x0, x1, s);
  if (!App.inspNoRider) drawRider(r, alpha, t); // [M3b-K] inspect mode: the rider only when asked for
  { // the action the foreground must not cover (screen boxes, CSS px): the rider, and the next hazard or hole within ~1.4 s
    const toS = (x, y) => [W / 2 + (x - cx) * s, H / 2 + (y - cy) * s]; const A = []; const [rx, ry] = toS(r.x, r.y); A.push([rx - 44 * s, ry - 96 * s, rx + 44 * s, ry + 12 * s, 1]);
    const v = Math.max(400, r.att ? r.att.v : Math.hypot(r.vx, r.vy)); for (const q of w.hz) { if (q.x1 < r.x || q.x - r.x > v * 2.2) continue; const gy = w.ry(q.x); const [a0, b0] = toS(q.x - 30, gy - (q.ref && q.ref.h ? q.ref.h : 70) - 20); const [a1, b1] = toS(q.x1 + 40, gy + 30); A.push([a0, b0, a1, b1, q.x - r.x < v * 1.4 ? 1 : 0]); break; } // (pieces fade for it from 2.2 s ahead; it must be clear from 1.4 s)
    for (const g of w.gaps) { if (g.kind === 'kick' || g.covered || g.span || g.x1 < x0 || g.x0 > x1) continue; const [a0, b0] = toS(g.x0, Math.min(g.lipY, g.landY) - 20); const [a1] = toS(g.x1, 0); A.push([a0, b0, a1, H, 1]); } // holes in view: no foreground piece stands in one
    Backdrop.action = A;
  }
  drawParticles(P);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const fs = Math.round(22 / Math.max(0.6, s));
  for (let i = 0; i < popups.length && !SKIP.has('ui'); i++) {
    const p = popups[i]; const a = 1 - clamp((p.t - 0.8) / 0.5, 0, 1);
    ctx.font = `700 ${Math.round(fs * p.size)}px Rubik, 'Segoe UI', 'Helvetica Neue', Arial, system-ui, sans-serif`;
    const tw = ctx.measureText(p.text).width; const px = inView(p.x, tw, cx, s); // (round 17) never cut off at a screen edge
    let py = p.y - p.t * 24; { /* the HUD has no plates any more: a popup that would drift into the score or the record line is held just below that group */
      const sL = W / 2 + (px - tw / 2 - cx) * s; const sR = sL + tw * s; const sY = H / 2 + (py - cy) * s; const half = fs * p.size * s * 0.6;
      const floor = sL < HUDBOX.lW + 10 ? HUDBOX.lH + 8 : sR > W - HUDBOX.rW - 10 ? HUDBOX.rH + 8 : 0; if (sY - half < floor) py += (floor - (sY - half)) / s; } // [M3-Q] the HUD's own boxes (measured on resize)
    // (round 24) calm: snow type with a thin soft ink edge (the popup's own colour is kept only as a hint of tint)
    if (GPU.on) { drawTextSprite(p.text, (W / 2 + sx + (px - cx) * s) * DPR, (H / 2 + sy + (py - cy) * s) * DPR, Math.round(fs * p.size) * s * DPR, 1.5 * DPR, a, false); continue; }
    ctx.globalAlpha = a; ctx.lineJoin = 'round'; ctx.lineWidth = 1.5 / s; ctx.strokeStyle = 'rgba(21,59,70,0.8)'; softShadow(true); ctx.strokeText(p.text, px, py); softShadow(false);
    ctx.fillStyle = UI_SNOW; ctx.fillText(p.text, px, py); ctx.globalAlpha = 1;
  }
  if (run && run.chain.pts > 0 && !r.crashed && !SKIP.has('ui')) {
    const m = biomeMult(); const txt = 'Chain ' + run.chain.pts + (m > 1 ? ' ' + multText(m) : '');
    const pulse = 1; // (round 24) no pulse
    ctx.font = `700 ${Math.round(fs * 0.85 * pulse)}px Rubik, 'Segoe UI', 'Helvetica Neue', Arial, system-ui, sans-serif`;
    const tx = inView(r.x, ctx.measureText(txt).width, cx, s); const ty = r.y - 165 / Math.max(0.8, s); // (round 17) above the popups, below the callout
    if (GPU.on) drawTextSprite(txt, (W / 2 + sx + (tx - cx) * s) * DPR, (H / 2 + sy + (ty - cy) * s) * DPR, Math.round(fs * 0.85 * pulse) * s * DPR, 1.5 * DPR, 1, false);
    else { ctx.lineJoin = 'round'; ctx.lineWidth = 1.5 / s; ctx.strokeStyle = 'rgba(21,59,70,0.8)'; softShadow(true); ctx.strokeText(txt, tx, ty); softShadow(false); ctx.fillStyle = UI_SNOW; ctx.fillText(txt, tx, ty); }
    ctx.fillStyle = UI_SCARF; ctx.fillRect(tx - 12 / s, ty + fs * 0.55, 24 / s, 2 / s); // the scarf hairline under the running chain
  }
  ctx.restore();
  // the trick callout, in screen space so it stays legible at any zoom. [M3b item 7] (the user: make the tricks more obvious in
  // the middle of the screen as soon as they are finished) centred, in the upper middle (its name's baseline at 33 % of the
  // height), 1.5x the old size (shrunk to fit a phone's width, never cut), a quick pop (1.25 -> 1 in 150 ms), the points
  // under it in the scarf colour with the scene's trick multiplier, held 1.4 s, then up and out. Kept clear of the HUD, the
  // scene banner, the level-up stamp (the stamp wins: the callout goes just under it) and the rider. On a GPU canvas the
  // two cached text sprites are only scaled and faded (never re-made per frame).
  if (run && run.callout && !demo && !SKIP.has('ui')) {
    const c = run.callout; const rm = reduceMotion.matches; const out = clamp((c.t - 1.4) / 0.4, 0, 1); const a = 1 - out;
    const font = (sz) => `700 ${sz}px Rubik, 'Segoe UI', 'Helvetica Neue', Arial, system-ui, sans-serif`;
    let size = clamp(Math.round(Math.min(W, H) * 0.075), 30, 52); const pTxt = '+' + fmt(c.pts) + (c.m > 1 ? ' ' + multText(c.m) : '');
    const room = W - 32;
    if (c.w == null || c.wAt !== size || c.wv !== TXT.ver) { // measured once a callout: a long combo name that does not fit goes on two lines (split at the ' + ' nearest its middle), then shrinks to fit
      ctx.font = font(size); c.wAt = size; c.wv = TXT.ver; c.lines = [c.text]; c.w = ctx.measureText(c.text).width;
      if (c.w > room) { const parts = c.text.split(' + '); if (parts.length > 1) { let best = null; for (let k = 1; k < parts.length; k++) { const L = [parts.slice(0, k).join(' + ') + ' +', parts.slice(k).join(' + ')]; const w2 = Math.max(...L.map((q) => ctx.measureText(q).width)); if (!best || w2 < best[1]) best = [L, w2]; } c.lines = best[0]; c.w = best[1]; } } }
    if (c.w > room) size = Math.max(14, Math.floor(size * room / c.w)); const tw = c.w * size / c.wAt; const ps = Math.round(size * 0.72); const nl = c.lines.length; const lh = size * 1.08; // (line height)
    let pop = rm ? 1 : 1 + 0.25 * Math.pow(1 - clamp(c.t / 0.15, 0, 1), 2); pop = Math.min(pop, Math.max(1, (W - 8) / Math.max(1, tw))); // (never wider than the screen while it pops)
    const up = size * 0.82 + (nl - 1) * lh; const down = size * 0.95 + ps * 0.3; // the block above and below the (last) name line's baseline
    const floor = (W < H || tw / 2 > W / 2 - HUDBOX.lW - 10 ? HUDBOX.lH + 8 : 12) + up; // the HUD
    let y = Math.max(H * 0.33, floor);
    if (App.bannerAt && performance.now() - App.bannerAt < 2700) y = Math.max(y, H * 0.37 + size); // under the scene banner while it shows (22-34 % of the height)
    const rTop = (r.y - cy) * s + H / 2 - 110 * s; const rX = (r.x - cx) * s + W / 2; // the rider on screen
    if (Math.abs(rX - W / 2) < tw / 2 + 60 && y + down > rTop - 12) y = Math.max(floor, rTop - 12 - down); // above the rider where there is room
    const L = App.lvStamp; if (L && performance.now() - L.at < 1250) y = Math.max(y, L.bottom + 6 + up); // the level-up stamp wins: just under it
    y -= out * 36; const x = W / 2;
    if (GPU.on) { for (let i = 0; i < nl; i++) drawTextSprite(c.lines[i], x * DPR, (y - (nl - 1 - i) * lh * pop) * DPR, size * DPR, 2 * DPR, a, true, pop); drawTextSprite(pTxt, x * DPR, (y + size * 0.95 * pop) * DPR, ps * DPR, 2 * DPR, a, true, pop, UI_SCARF); return; }
    ctx.save(); ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round'; ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(21,59,70,0.8)';
    ctx.translate(x, y); ctx.scale(pop, pop); ctx.font = font(size);
    for (let i = 0; i < nl; i++) { const ly = -(nl - 1 - i) * lh; softShadow(true); ctx.strokeText(c.lines[i], 0, ly); softShadow(false); ctx.fillStyle = UI_SNOW; ctx.fillText(c.lines[i], 0, ly); }
    ctx.font = font(ps); softShadow(true); ctx.strokeText(pTxt, 0, size * 0.95); softShadow(false); ctx.fillStyle = UI_SCARF; ctx.fillText(pTxt, 0, size * 0.95);
    ctx.restore();
  }
}
/* ---------------- weather and speed lines (screen space) ---------------- */
function drawWeather(dt, P, speed, biomeId) {
  if (GPU.on) { drawWeatherGpu(dt, P, speed, biomeId); return; }
  const sp = clamp((speed - 600) / 800 + (R && R.tuck && !R.crashed ? 0.3 : 0), 0, 1); /* the tuck shows as stronger speed lines */ const vx = -(120 + speed * 0.9) * (cam.s || 1);
  const kind = biomeId === 'caverns' ? 'sparkle' : biomeId === 'volcanic' ? 'ember' : 'snow';
  ctx.lineCap = 'round';
  // flakes in three depth buckets: one stroke each (same look, far fewer draw calls)
  const tw = kind === 'sparkle' ? 0.5 + 0.5 * Math.sin(performance.now() / 250) : 1;
  for (let b = 0; b < 3; b++) {
    const zc = 0.42 + b * 0.23; const a = (0.35 + zc * 0.5) * tw;
    ctx.strokeStyle = kind === 'ember' ? `rgba(255,${130 + (zc * 80 | 0)},90,${a})` : kind === 'sparkle' ? `rgba(190,250,255,${a})` : `rgba(255,255,255,${a * 0.9})`;
    ctx.lineWidth = (0.8 + zc * 1.5) * 1.4; ctx.beginPath();
    for (let i = b; i < flakes.length; i += 3) {
      const f = flakes[i]; f.ph += dt;
      const fvx = vx * f.z * 0.55 + Math.sin(f.ph * 0.8) * 10; const fvy = kind === 'ember' ? -20 - 30 * f.z : 18 + 40 * f.z;
      f.x += fvx * dt; f.y += fvy * dt;
      if (f.y > H + 4) { f.y = -4; f.x = Math.random() * W; } if (f.y < -6) { f.y = H + 4; f.x = Math.random() * W; }
      if (f.x < -40) { f.x += W + 80; f.y = Math.random() * H; } if (f.x > W + 40) f.x -= W + 80;
      const len = (0.003 + 0.03 * sp * sp) * f.z; ctx.moveTo(f.x, f.y); ctx.lineTo(f.x - fvx * len, f.y - fvy * len + 0.01);
    }
    ctx.stroke();
  }
  if (sp > 0.03) { // wind streaks: stronger and longer with speed
    ctx.strokeStyle = rgbStr(P.snowHi, 0.28 * sp); ctx.lineWidth = 1.2 + sp; ctx.beginPath();
    for (let i = 0; i < streaks.length; i++) {
      const s2 = streaks[i]; s2.x += vx * 2.4 * s2.z * dt; if (s2.x < -500) { s2.x = W + Math.random() * 300; s2.y = Math.random() * H; }
      const L = (90 + 380 * sp) * s2.l; ctx.moveTo(s2.x, s2.y); ctx.lineTo(s2.x + L, s2.y - L * 0.08);
    }
    ctx.stroke();
  }
}
const WEATHER_LINES = [];
function drawWeatherGpu(dt, P, speed, biomeId) {
  const sp = clamp((speed - 600) / 800 + (R && R.tuck && !R.crashed ? 0.3 : 0), 0, 1); /* the tuck shows as stronger speed lines */ const vx = -(120 + speed * 0.9) * (cam.s || 1);
  const kind = biomeId === 'caverns' ? 'sparkle' : biomeId === 'volcanic' ? 'ember' : 'snow';
  // flakes in three depth buckets (one colour and width each). (round 25) On a GPU canvas every flake and streak is its
  // own simple shape: a circle while it is a dot, a butt-capped line (lengthened by what the round caps added) once the
  // speed draws it out. One stroke of many scattered round-capped lines (drawWeather) costs a GPU canvas a mask the
  // size of the screen per bucket and frame
  ctx.lineCap = 'butt';
  const tw = kind === 'sparkle' ? 0.5 + 0.5 * Math.sin(performance.now() / 250) : 1; const lines = WEATHER_LINES; lines.length = 0;
  for (let b = 0; b < 3; b++) {
    const zc = 0.42 + b * 0.23; const a = (0.35 + zc * 0.5) * tw;
    const col = kind === 'ember' ? `rgba(255,${130 + (zc * 80 | 0)},90,${a})` : kind === 'sparkle' ? `rgba(190,250,255,${a})` : `rgba(255,255,255,${a * 0.9})`;
    const lw = (0.8 + zc * 1.5) * 1.4; ctx.fillStyle = col; const l0 = lines.length;
    for (let i = b; i < flakes.length; i += 3) {
      const f = flakes[i]; f.ph += dt;
      const fvx = vx * f.z * 0.55 + Math.sin(f.ph * 0.8) * 10; const fvy = kind === 'ember' ? -20 - 30 * f.z : 18 + 40 * f.z;
      f.x += fvx * dt; f.y += fvy * dt;
      if (f.y > H + 4) { f.y = -4; f.x = Math.random() * W; } if (f.y < -6) { f.y = H + 4; f.x = Math.random() * W; }
      if (f.x < -40) { f.x += W + 80; f.y = Math.random() * H; } if (f.x > W + 40) f.x -= W + 80;
      const len = (0.003 + 0.03 * sp * sp) * f.z; const dx = fvx * len; const dy = fvy * len; const L = Math.hypot(dx, dy);
      if (L < 1.5) { ctx.beginPath(); ctx.arc(f.x - dx / 2, f.y - dy / 2, lw / 2, 0, TAU); ctx.fill(); }
      else { const e = 0.39 * lw / L; lines.push(f.x + dx * e, f.y + dy * e, f.x - dx * (1 + e), f.y - dy * (1 + e)); }
    }
    lines.push(col, lw, l0, NaN); // the bucket's lines are drawn after all the dots: shapes of one kind in a row go to the graphics card as one batch
  }
  for (let j = lines.length - 4; j >= 0; ) { const col = lines[j]; const lw = lines[j + 1]; const l0 = lines[j + 2]; ctx.strokeStyle = col; ctx.lineWidth = lw; for (let i = l0; i < j; i += 4) { ctx.beginPath(); ctx.moveTo(lines[i], lines[i + 1]); ctx.lineTo(lines[i + 2], lines[i + 3]); ctx.stroke(); } j = l0 - 4; }
  if (sp > 0.03) { // wind streaks: stronger and longer with speed
    ctx.strokeStyle = rgbStr(P.snowHi, 0.28 * sp); ctx.lineWidth = 1.2 + sp; const e = 0.39 * (1.2 + sp);
    for (let i = 0; i < streaks.length; i++) {
      const s2 = streaks[i]; s2.x += vx * 2.4 * s2.z * dt; if (s2.x < -500) { s2.x = W + Math.random() * 300; s2.y = Math.random() * H; }
      const L = (90 + 380 * sp) * s2.l; ctx.beginPath(); ctx.moveTo(s2.x - e, s2.y + e * 0.08); ctx.lineTo(s2.x + L + e, s2.y - (L + e) * 0.08); ctx.stroke();
    }
  }
  ctx.lineCap = 'round'; // as the frame's last strokes always left it (the next frame's strokes that do not set a cap rely on it)
}
// debug.skip: comma-separated draw passes to leave out (frame-time profiling)
const SKIP = new Set(String(DBG.skip || '').split(',').filter(Boolean));
// debug.lowBackdrop: the backdrop renders into a buffer at 2/3 resolution and is scaled up in one draw (measured:
// no gain in software rendering, kept as an option for slow GPUs)
const Quality = { lowBD: !!DBG.lowBackdrop, bd: null, q: 0.67 };
function drawBackdropLow(t, dt) {
  const q = Quality.q; let b = Quality.bd; if (!b) b = Quality.bd = document.createElement('canvas');
  const bw = Math.ceil(W * DPR * q); const bh = Math.ceil(H * DPR * q); if (b.width !== bw || b.height !== bh) { b.width = bw; b.height = bh; }
  const dpr0 = DPR; canvas = b; ctx = b.getContext('2d'); DPR = dpr0 * q;
  try { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); drawBackdrop(t, dt); } finally { canvas = stage; ctx = stageCtx; DPR = dpr0; }
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingQuality = 'low'; ctx.drawImage(b, 0, 0, stage.width, stage.height); ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
const SNOWY_PATHS = new Set(['iceDeck', 'tube', 'wallFace', 'arch', 'rockbridge', 'aurora', 'roof', 'iceArch', 'inrun', 'shipDeck', 'glassRoof', 'aqueduct', 'walkway']); // spans that are snow (or light) underfoot: the ride sound, not the grind
function render(alpha, dt, t) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (SKIP.has('backdrop')) { ctx.fillStyle = '#88a'; ctx.fillRect(0, 0, W, H); } else if (Quality.lowBD) drawBackdropLow(t, dt); else drawBackdrop(t, dt);
  const P = Backdrop.P;
  if (!SKIP.has('world')) drawWorld(P, alpha, t);
  if (!SKIP.has('fg') && !(demo && App.screen === 'title')) drawForeground(t); // (round 24) the demo behind the title has no foreground layer: nothing crosses the wordmark
  const speed = R ? (R.att ? R.att.v : Math.hypot(R.vx, R.vy)) : 0;
  if (!SKIP.has('weather') && !HIDE.noGlow) drawWeather(dt, P, R && !R.crashed ? speed : 200, world.biomeAt(cam.trackX)); // ([M3b] not in the contrast checks' renders (HIDE.noGlow, debug only): the flakes fall in wall time from random places, so a flake on a hazard's edge moved audit rows by up to 3 delta E between runs of the same frozen frame)
  // the board's sound: snow while the board touches snow, the grind while on a rail-like path; silent in the air, in a
  // crash, paused, frozen (Tab) and on the title demo
  const live = !demo && App.screen === 'ride' && !App.paused && !App.frozen && !(Number(DBG.freezeAt) > 0 && run && run.t >= Number(DBG.freezeAt)) && R && !R.crashed;
  const snowy = R && (R.grounded || (R.att && (R.att.p.mode === 'loop' || SNOWY_PATHS.has(R.att.p.kind))));
  Sound.rideUpdate(live && snowy ? speed : 0, live && R.att && !snowy ? speed : 0, live && R.brakeOn ? clamp(R.brakeAmt || 0, 0, 1) : 0);
}
