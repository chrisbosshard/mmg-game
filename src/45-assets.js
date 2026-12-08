/* ======================================================================
 * Art loader: biome images are fetched lazily shortly before the biome is
 * needed and pre-scaled (and haze-tinted) into offscreen canvases off the
 * frame path. Until an image is ready, or if it fails, the layer's
 * procedural painter is drawn instead.
 *
 * (round 26) Nothing is decoded on a frame. Every size of a picture is made
 * by createImageBitmap with the resize options: a bitmap (webp) is decoded
 * and scaled from its fetched file, a vector is rasterised from its loaded
 * image, both off the main thread; the scaled canvas then only takes the
 * finished bitmap. What the backdrop reads out of a picture (the coarse
 * alpha grid of a foreground piece, the lit windows of a town, the arch
 * openings of a landmark) is read from such small bitmaps on software
 * canvases, at load, before the picture counts as loaded: never from a
 * scaled GPU canvas (that read made the frame wait for the card to raster
 * everything queued for it: the 0.5 s stalls of round 25). Chromium makes
 * an empty bitmap of a vector that has no width and height of its own
 * (most of the delivered strips: a viewBox only), so such a file gets a
 * copy with its natural size written in (and stretched to fill it, as the
 * browser draws the unsized file) as the bitmaps' source; tests/backdrop.js
 * compares both ways pixel by pixel (__mmgDebug.artDiff).
 * debug.artBitmap false: the old way (also taken where createImageBitmap
 * is missing, refuses, or fails the check at boot, Art.selfCheck; there the
 * image is at least img.decode()d at load).
 * Each record counts its own changes (v): a cached world drawing is made
 * again only when a picture it uses has changed (wlDraw), not when any has.
 * ==================================================================== */
// traced SVG outlines (absolute M/L polylines with 1-unit steps) show stair steps when drawn large, as the
// Zurich foreground tree does at full screen height: two passes of corner cutting (Chaikin) smooth them
function smoothSvgPaths(txt) {
  return txt.replace(/ d="(M[^"]*)"/g, (m0, d) => {
    if (/[^MLZ0-9.\s,-]/.test(d)) return m0; // only plain polylines; curves are left alone
    return ' d="' + d.split(/(?=M)/).map((sp) => {
      const nums = (sp.match(/-?\d*\.?\d+/g) || []).map(Number); const closed = /Z/.test(sp);
      let pts = []; for (let i = 0; i + 1 < nums.length; i += 2) pts.push([nums[i], nums[i + 1]]);
      if (pts.length < 4) return sp;
      for (let it = 0; it < 2; it++) {
        const n = pts.length; const q = [];
        for (let i = 0; i < (closed ? n : n - 1); i++) { const a = pts[i]; const b = pts[(i + 1) % n]; q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); }
        if (!closed) { q.unshift(pts[0]); q.push(pts[n - 1]); }
        pts = q;
      }
      return 'M' + pts.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L') + (closed ? ' Z' : '');
    }).join(' ') + '"';
  });
}
// the points of an SVG path (absolute coordinates; H/V and relative commands resolved, curve control points included)
function pathPoints(d, out) {
  const tok = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g) || []; let i = 0; let cmd = 'M'; let x = 0; let y = 0; let sx = 0; let sy = 0;
  const num = () => Number(tok[i++]); const isNum = () => i < tok.length && !/^[a-zA-Z]$/.test(tok[i]);
  const pt = (px, py) => { out.push(px, py); };
  while (i < tok.length) {
    if (/^[a-zA-Z]$/.test(tok[i])) cmd = tok[i++];
    const rel = cmd === cmd.toLowerCase(); const C = cmd.toUpperCase();
    if (C === 'Z') { x = sx; y = sy; continue; }
    if (!isNum()) continue;
    if (C === 'H') { x = rel ? x + num() : num(); pt(x, y); } else if (C === 'V') { y = rel ? y + num() : num(); pt(x, y); }
    else if (C === 'A') { num(); num(); num(); num(); num(); const nx = num(); const ny = num(); x = rel ? x + nx : nx; y = rel ? y + ny : ny; pt(x, y); }
    else {
      const n = C === 'C' ? 3 : C === 'Q' || C === 'S' ? 2 : 1; let lx = x; let ly = y;
      for (let k = 0; k < n; k++) { const a1 = num(); const b1 = num(); lx = rel ? x + a1 : a1; ly = rel ? y + b1 : b1; pt(lx, ly); }
      x = lx; y = ly; if (C === 'M') { sx = x; sy = y; cmd = rel ? 'l' : 'L'; }
    }
  }
}
// cut <g id="..."> out of an SVG sheet into its own document, viewBox cropped to the group's points
function svgGroup(txt, id) {
  const m = txt.match(new RegExp('<g[^>]*id="' + id + '"[^>]*>[\\s\\S]*?</g>')); if (!m) return null;
  const nums = []; // x, y pairs of every point (polygon points, and path coordinates with H/V/relative commands resolved)
  m[0].replace(/points="([^"]*)"/g, (a, v) => { (v.match(/-?\d*\.?\d+(?:e-?\d+)?/g) || []).forEach((n) => nums.push(Number(n))); return a; });
  m[0].replace(/\sd="([^"]*)"/g, (a, v) => { pathPoints(v, nums); return a; });
  let x0 = Infinity; let x1 = -Infinity; let y0 = Infinity; let y1 = -Infinity;
  for (let i = 0; i + 1 < nums.length; i += 2) { x0 = Math.min(x0, nums[i]); x1 = Math.max(x1, nums[i]); y0 = Math.min(y0, nums[i + 1]); y1 = Math.max(y1, nums[i + 1]); }
  // rects, circles and ellipses count too (a basin drawn as a rect must not be cropped away)
  const at = (tag, k) => { const m2 = tag.match(new RegExp('\\s' + k + '="(-?[\\d.]+)"')); return m2 ? Number(m2[1]) : null; };
  (m[0].match(/<(rect|circle|ellipse)\b[^>]*>/g) || []).forEach((tag) => {
    let a0; let a1; let b0; let b1;
    if (tag.startsWith('<rect')) { a0 = at(tag, 'x') || 0; b0 = at(tag, 'y') || 0; a1 = a0 + (at(tag, 'width') || 0); b1 = b0 + (at(tag, 'height') || 0); }
    else { const cx = at(tag, 'cx') || 0; const cy = at(tag, 'cy') || 0; const rx = at(tag, 'r') != null ? at(tag, 'r') : at(tag, 'rx') || 0; const ry = at(tag, 'r') != null ? at(tag, 'r') : at(tag, 'ry') || 0; a0 = cx - rx; a1 = cx + rx; b0 = cy - ry; b1 = cy + ry; }
    x0 = Math.min(x0, a0); x1 = Math.max(x1, a1); y0 = Math.min(y0, b0); y1 = Math.max(y1, b1);
  });
  if (!(x1 > x0 && y1 > y0)) return null;
  const vb = [x0 - 1, y0 - 1, x1 - x0 + 2, y1 - y0 + 1];
  // sized in source units, so groups of one sheet keep their relative sizes and layer gaps are in source units
  return { vb, aspect: vb[2] / vb[3], svg: '<svg xmlns="http://www.w3.org/2000/svg" width="' + vb[2] + '" height="' + vb[3] + '" viewBox="' + vb.join(' ') + '">' + m[0] + '</svg>' };
}
// pixels of a w x h region of a bitmap, read on a small software canvas
function bmpPixels(bmp, w, h, sx, sy) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, sx || 0, sy || 0, w, h, 0, 0, w, h); return g.getImageData(0, 0, w, h).data; }
// transparent runs along the bottom edge of a w x h bitmap (rows h-3 and h-1), as fractions of its width: a landmark's arch openings
function bottomRuns(bmp, w, h) {
  const rows = Math.min(3, h); const d = bmpPixels(bmp, w, rows, 0, h - rows); const runs = []; let s = -1;
  for (let x = 0; x <= w; x++) { const open = x < w && d[x * 4 + 3] < 40 && d[(w * (rows - 1) + x) * 4 + 3] < 40; if (open && s < 0) s = x; if (!open && s >= 0) { if (x - s > w * 0.01) runs.push([s / w, x / w]); s = -1; } }
  return runs;
}
const svgHasSize = (t) => { const m = t.match(/<svg\b[^>]*>/); return !!m && /\swidth="[\d.]+(px)?"/.test(m[0]) && /\sheight="[\d.]+(px)?"/.test(m[0]); };
// (preserveAspectRatio none: the drawing fills its natural size exactly, as it does when the unsized file is drawn directly.
// Without it the whole-pixel natural size letterboxes the viewBox: transparent margins, seams between the strips of a plane)
const svgSized = (t, w, h) => t.replace(/<svg\b([^>]*)>/, (m, a) => '<svg' + a.replace(/\s(width|height|preserveAspectRatio)="[^"]*"/g, '') + ' width="' + w + '" height="' + h + '" preserveAspectRatio="none">');
const Art = {
  bmp: typeof createImageBitmap === 'function' && DBG.artBitmap !== false, // (round 26) sizes made off the main thread
  // does this browser's createImageBitmap really scale a vector to the asked size? If not: the old way from here on
  selfCheck() {
    if (!this.bmp) return; const bad = () => { this.bmp = false; };
    try {
      const im = new Image(); im.onerror = bad;
      im.onload = () => { try { createImageBitmap(im, { resizeWidth: 6, resizeHeight: 6 }).then((b) => { const fits = b.width === 6 && b.height === 6; const d = fits ? bmpPixels(b, 6, 6) : null; b.close(); if (!fits || d[87] < 200 || d[84] < 200) bad(); }, bad); } catch (e) { bad(); } };
      im.src = URL.createObjectURL(new Blob(['<svg xmlns="http://www.w3.org/2000/svg" width="3" height="3" viewBox="0 0 3 3"><rect width="3" height="3" fill="#f00"/></svg>'], { type: 'image/svg+xml' }));
    } catch (e) { bad(); }
  },
  track: null, // while a world drawing is recorded (wlDraw): the sources it asks about
  recent: [], // the scenes asked for last (the current one and the next): the backdrop scales their strips ahead of time
  // hazard drawings of every biome are small sheets: fetched at boot, so their widths (hitboxes) are known when a world is built
  // [M3-E] (after the start scene's art: see prime)
  preloadProps() { if (this.held(() => this.preloadProps())) return; BIOME_DEFS.forEach((b) => { for (const k in b.props) [].concat(b.props[k]).forEach((x) => this.load(x)); }); },
  /* [M3-E] the start scene first: prime(id) asks for that scene's files (layers, foreground, hazard drawings) at once; every
     other request (the next scene, the other scenes' hazard drawings) waits until each of them has loaded or failed, then
     goes out in the order it was made. A later prime (the start region changed on the menu) takes over at once. A file that
     never answers holds the rest for at most GATE_MS. Each file is asked for once (sheets of groups included: see sheet). */
  primary: null, gateSrcs: null, waiting: [], gateT: 0,
  prime(id) {
    if (!BIOME[id] || this.primary === id) return; this.primary = id; const b = BIOME[id]; const srcs = new Set();
    b.layers.forEach((L) => L.srcs.forEach((x) => x && srcs.add(x))); b.foreground.forEach((L) => L.srcs.forEach((x) => x && srcs.add(x))); for (const k in b.props) [].concat(b.props[k]).forEach((x) => x && srcs.add(x));
    this.gateSrcs = srcs; this.stats.primed = id; this.doRequest(id);
    clearTimeout(this.gateT); this.gateT = setTimeout(() => this.open(true), Art.GATE_MS); this.check();
  },
  held(fn) { if (!this.gateSrcs) return false; this.waiting.push(fn); return true; },
  check() { if (!this.gateSrcs) return; for (const x of this.gateSrcs) { const r = this.imgs.get(x); if (!r || !(r.ok || r.failed)) return; } this.open(false); },
  open(timedOut) {
    if (!this.gateSrcs) return; this.gateSrcs = null; clearTimeout(this.gateT); if (timedOut) this.stats.gateTimeout = true; this.stats.gateOpenAt = Math.round(performance.now());
    const q = this.waiting; this.waiting = []; for (const fn of q) fn();
  },
  sheets: new Map(), // [M3-E] an SVG sheet's text, fetched once for all of its groups
  sheet(url) { let p = this.sheets.get(url); if (!p) { p = fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); }); this.sheets.set(url, p); } return p; },
  imgs: new Map(), // src -> { img, ok, failed, scaled: Map(key -> canvas), pending: Set, warm, blob (bitmaps: the fetched file), want, grid, v (counts its changes) }
  stats: { requested: 0, loaded: 0, failed: 0, scaled: 0, drawn: 0 },
  requestBiome(id) {
    if (id !== this.primary && this.held(() => this.requestBiome(id))) return; // [M3-E] after the start scene's files
    this.doRequest(id);
  },
  doRequest(id) {
    const b = BIOME[id]; if (!b) return;
    this.recent = this.recent.filter((q) => q !== id); this.recent.push(id); if (this.recent.length > 2) this.recent.shift();
    b.layers.forEach((L) => { L.srcs.forEach((x) => this.load(x, false, { warm: !!(L.reflect || L.glow), open: L.mode === 'once' })); });
    b.foreground.forEach((L) => { L.srcs.forEach((x) => this.load(x, true, { grid: true })); }); // foreground SVGs: traced outlines smoothed
    for (const k in b.props) [].concat(b.props[k]).forEach((x) => this.load(x));
  },
  // want: what the backdrop reads out of this picture ({ grid, warm, open }): made at load, off the frame
  load(src, smooth, want) {
    if (!src) return; const have = this.imgs.get(src); if (have) { if (want) for (const k in want) if (want[k]) have.want[k] = true; return; }
    const rec = { img: new Image(), ok: false, failed: false, scaled: new Map(), pending: new Set(), warm: null, svg: /\.svg(#|$)/i.test(src), want: Object.assign({}, want), v: 0, blob: null, grid: null };
    this.imgs.set(src, rec); this.stats.requested++;
    rec.img.decoding = 'async';
    const fail = () => { if (!rec.failed) { rec.failed = true; this.stats.failed++; rec.v++; } this.check(); };
    const ready = () => { rec.ok = true; this.stats.loaded++; rec.v++; this.check(); };
    const prep = () => {
      let p;
      try { p = this.bmp ? Promise.all([rec.want.grid ? this.mkGrid(rec) : null, rec.want.warm ? this.mkWarm(rec) : null]) : typeof rec.img.decode === 'function' ? rec.img.decode() : Promise.resolve(); } catch (e) { p = Promise.resolve(); }
      p.then(ready, ready);
    };
    rec.img.onload = () => {
      if (!(rec.img.naturalWidth > 0)) { fail(); return; }
      const t = rec.txt; rec.txt = null;
      if (t && this.bmp) { // a vector without a size of its own: the copy with its natural size written in is what the bitmaps are made of
        const u0 = rec.img.src; const pic = new Image(); pic.decoding = 'async'; pic.onerror = () => { rec.noBmp = true; prep(); };
        pic.onload = () => { // the same natural size (it should be): the copy takes the first image's place, which is let go
          if (pic.naturalWidth === rec.img.naturalWidth && pic.naturalHeight === rec.img.naturalHeight) { rec.img = pic; try { URL.revokeObjectURL(u0); } catch (e) { /* nothing held */ } } else rec.pic = pic;
          prep();
        };
        pic.src = URL.createObjectURL(new Blob([svgSized(t, rec.img.naturalWidth, rec.img.naturalHeight)], { type: 'image/svg+xml' }));
      } else prep();
    };
    rec.img.onerror = fail;
    const hash = src.indexOf('#'); const canFetch = typeof fetch === 'function' && typeof URL.createObjectURL === 'function';
    if (hash > 0) { // one group of an SVG sheet, cropped to its outline
      if (!canFetch) { fail(); return; }
      this.sheet(src.slice(0, hash))
        .then((t) => { const g = svgGroup(t, src.slice(hash + 1)); if (!g) throw new Error('no group'); rec.aspect = g.aspect; rec.vb = g.vb; rec.v++; rec.img.src = URL.createObjectURL(new Blob([g.svg], { type: 'image/svg+xml' })); })
        .catch(fail);
    } else if (rec.svg && canFetch && (smooth || this.bmp)) { // (round 26: every vector is fetched as text, to see whether it has a size of its own)
      fetch(src).then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); })
        .then((t) => { if (smooth) t = smoothSvgPaths(t); if (!svgHasSize(t)) rec.txt = t; rec.img.src = URL.createObjectURL(new Blob([t], { type: 'image/svg+xml' })); })
        .catch(() => { rec.noBmp = true; rec.img.src = src; });
    } else if (!rec.svg && this.bmp && canFetch) { // a bitmap: its file is kept, every size is decoded and scaled from it off the main thread
      fetch(src).then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); })
        .then((bl) => { rec.blob = bl; rec.img.src = URL.createObjectURL(bl); })
        .catch(() => { rec.img.src = src; });
    } else rec.img.src = src;
  },
  // the picture at w x h as a bitmap, made off the main thread (a promise); null where the browser cannot
  bitmap(rec, w, h, q) {
    if (!this.bmp || rec.noBmp) return null;
    try { return createImageBitmap(rec.blob || rec.pic || rec.img, { resizeWidth: w, resizeHeight: h, resizeQuality: q || 'low' }).then((b) => { if (b.width !== w || b.height !== h) { b.close(); throw new Error('size'); } return b; }); } catch (e) { return null; }
  },
  // coarse alpha grid (24 x 24) of a foreground piece: which parts of it are solid (fgSolid)
  mkGrid(rec) {
    if (rec.gridP) return rec.gridP; const n = 24; const p = this.bitmap(rec, n, n);
    if (!p) rec.grid = { n, m: n, a: null }; /* (fgSolid then reads the scaled canvas, the old way) */
    rec.gridP = !p ? Promise.resolve() : p.then((b) => { const d = bmpPixels(b, n, n); b.close(); const a = new Uint8Array(n * n); for (let i = 0; i < n * n; i++) a[i] = d[i * 4 + 3]; rec.grid = { n, m: n, a }; }).catch(() => { rec.grid = { n, m: n, a: null }; });
    return rec.gridP;
  },
  grid(src) { const rec = this.rec(src); if (!rec) return null; if (!rec.grid && this.bmp) this.mkGrid(rec); return rec.grid; },
  ver(src) { const r = src ? this.imgs.get(src) : null; return r ? r.v : 0; },
  rec(src) { if (this.track && src) this.track.add(src); const r = src ? this.imgs.get(src) : null; return r && r.ok ? r : null; },
  // canvas of the image scaled to height h (device px), optionally tinted towards rgb `tint` by `ta`; null while not ready
  // stand: while a new size is being rasterised, return the latest canvas of another size (the caller draws it at its own size)
  get(src, h, tint, ta, stand, fade, fogCol, fog, fogFloor) { // fade: fraction of the height that fades out towards the bottom (mist at a trunk's foot); fog: mist of colour fogCol rising from the foot (baked in, so it costs nothing per frame)
    const rec = this.rec(src); if (!rec) return null;
    h = rec.svg ? Math.max(2, Math.round(h)) : Math.max(4, Math.round(h / 4) * 4); // vectors: rasterised at the exact device size; bitmaps: bucketed
    const key = h + '|' + (ta > 0 ? tint.map((v) => v | 0).join(',') + '@' + ta.toFixed(2) : '') + (fade > 0 ? '~' + fade : '') + (fog > 0 ? '^' + fogCol.map((v) => v | 0).join(',') + '@' + fog.toFixed(2) + (fogFloor ? 'f' : '') : '');
    const c = rec.scaled.get(key); if (c) return c;
    if (!rec.pending.has(key)) {
      rec.pending.add(key);
      // pic: the bitmap at w x h (decoded / rasterised and scaled off the main thread), or the image itself where the browser cannot
      const paint = (pic, w, isBmp) => {
        try {
          const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
          const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(pic, 0, 0, w, h);
          if (isBmp && rec.want.open) cv._open = bottomRuns(pic, w, h); /* a landmark's arch openings (heroOpenings), read from the bitmap */
          if (ta > 0) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = rgbStr(tint, ta); g.fillRect(0, 0, w, h); }
          if (fog > 0) { g.globalCompositeOperation = 'source-atop'; const gr = g.createLinearGradient(0, h * 0.15, 0, h); gr.addColorStop(0, rgbStr(fogCol, 0)); gr.addColorStop(0.47, rgbStr(fogCol, fog * 0.35)); gr.addColorStop(0.79, rgbStr(fogCol, fog)); gr.addColorStop(1, rgbStr(fogCol, fogFloor ? 1 : fog + (1 - fog) * 0.82)); g.fillStyle = gr; g.fillRect(0, h * 0.15, w, h * 0.85); }
          if (fade > 0) { g.globalCompositeOperation = 'destination-out'; const gr = g.createLinearGradient(0, h * (1 - fade), 0, h); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,1)'); g.fillStyle = gr; g.fillRect(0, h * (1 - fade), w, h * fade); }
          if (rec.scaled.size > 5) rec.scaled.delete(rec.scaled.keys().next().value);
          rec.scaled.set(key, cv); this.stats.scaled++; rec.v++; (this.stats.bySrc = this.stats.bySrc || {})[src] = (this.stats.bySrc[src] || 0) + 1;
        } catch (e) { rec.failed = true; rec.ok = false; rec.v++; }
        rec.pending.delete(key);
      };
      const job = () => {
        const w = Math.max(1, Math.round(rec.img.naturalWidth * h / rec.img.naturalHeight));
        const p = this.bitmap(rec, w, h, 'high');
        if (p) p.then((b) => { paint(b, w, true); b.close(); }, () => paint(rec.img, w, false)); else paint(rec.img, w, false);
      };
      if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(job, { timeout: 250 }); else setTimeout(job, 0);
    }
    if (stand) { const tk = key.slice(key.indexOf('|')); let best = null; for (const [k2, cv] of rec.scaled) if (k2.endsWith(tk)) best = cv; return best; }
    return null;
  },
  // columns of lit (warm) windows, as fractions of the image width, for lake reflections
  // (round 26) made at load for the strips that glow or reflect (mkWarm), from a 600 px bitmap; null until it is there
  warm(src) {
    const rec = this.rec(src); if (!rec) return null; if (rec.warm) return rec.warm;
    if (this.bmp) { this.mkWarm(rec); return null; }
    this.warmSync(rec); return rec.warm;
  },
  mkWarm(rec) {
    if (rec.warmP) return rec.warmP;
    const w = Math.min(600, rec.img.naturalWidth); const h = Math.max(1, Math.round(rec.img.naturalHeight * w / rec.img.naturalWidth)); const p = this.bitmap(rec, w, h);
    rec.warmP = !p ? Promise.resolve().then(() => this.warmSync(rec)) : p.then((b) => { const d = bmpPixels(b, w, h); b.close(); this.warmScan(rec, d, w, h); }).catch(() => this.warmSync(rec));
    return rec.warmP;
  },
  warmSync(rec) { // the old way: the image drawn into a software canvas (decodes it here and now)
    try {
      const w = Math.min(600, rec.img.naturalWidth); const h = Math.max(1, Math.round(rec.img.naturalHeight * w / rec.img.naturalWidth));
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(rec.img, 0, 0, w, h);
      this.warmScan(rec, g.getImageData(0, 0, w, h).data, w, h);
    } catch (e) { rec.warm = []; rec.glow = []; }
  },
  warmScan(rec, d, w, h) {
    const warm = [];
    try {
      const col = new Float32Array(w);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (d[i + 3] > 200 && d[i] > 200 && d[i + 1] > 150 && d[i + 2] < 150 && d[i] - d[i + 2] > 80) col[x]++; }
      const pts = []; const cs = 14; // warm cells for bloom: { fx, fy, s }
      for (let cy = 0; cy < h; cy += cs) for (let cx = 0; cx < w; cx += cs) { let n = 0; for (let y = cy; y < Math.min(h, cy + cs); y++) for (let x = cx; x < Math.min(w, cx + cs); x++) { const i = (y * w + x) * 4; if (d[i + 3] > 200 && d[i] > 200 && d[i + 1] > 150 && d[i + 2] < 150 && d[i] - d[i + 2] > 80) n++; } if (n >= 6) pts.push({ fx: (cx + cs / 2) / w, fy: (cy + cs / 2) / h, s: Math.min(1, n / (cs * cs * 0.3)) }); }
      pts.sort((p1, p2) => p2.s - p1.s); rec.glow = pts.slice(0, 36);
      let x = 0; while (x < w) { if (col[x] > 0) { let x1 = x; let s = 0; while (x1 < w && col[x1] > 0) { s += col[x1]; x1++; } warm.push({ f: (x + x1) / 2 / w, s: Math.min(1, s / (h * 0.15)) }); x = x1; } else x++; }
    } catch (e) { warm.length = 0; }
    rec.warm = warm; if (!rec.glow) rec.glow = [];
  },
  glowPts(src) { const rec = this.rec(src); if (!rec) return null; if (!rec.warm) this.warm(src); return rec.glow || []; },
  aspect(src) { if (this.track && src) this.track.add(src); const r = src ? this.imgs.get(src) : null; return r ? (r.aspect || (r.ok ? r.img.naturalWidth / r.img.naturalHeight : 0)) : 0; },
  failed(src) { if (this.track && src) this.track.add(src); const rec = src ? this.imgs.get(src) : null; return !!(rec && rec.failed); }
};

Art.GATE_MS = 10000;
if (typeof window !== 'undefined') { Art.selfCheck(); setTimeout(() => Art.preloadProps(), 0); }
