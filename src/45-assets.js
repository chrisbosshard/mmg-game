/* ======================================================================
 * Art loader: biome images are fetched lazily shortly before the biome is
 * needed and pre-scaled (and haze-tinted) into offscreen canvases off the
 * frame path. Until an image is ready, or if it fails, the layer's
 * procedural painter is drawn instead.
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
const Art = {
  // hazard drawings of every biome are small sheets: fetched at boot, so their widths (hitboxes) are known when a world is built
  preloadProps() { BIOME_DEFS.forEach((b) => { for (const k in b.props) [].concat(b.props[k]).forEach((x) => this.load(x)); }); },
  imgs: new Map(), // src -> { img, ok, failed, scaled: Map(key -> canvas), pending: Set, warm }
  stats: { requested: 0, loaded: 0, failed: 0, scaled: 0, drawn: 0 },
  requestBiome(id) {
    const b = BIOME[id]; if (!b) return;
    b.layers.forEach((L) => { L.srcs.forEach((x) => this.load(x)); });
    b.foreground.forEach((L) => { L.srcs.forEach((x) => this.load(x, true)); }); // foreground SVGs: traced outlines smoothed
    for (const k in b.props) [].concat(b.props[k]).forEach((x) => this.load(x));
  },
  load(src, smooth) {
    if (!src || this.imgs.has(src)) return;
    const rec = { img: new Image(), ok: false, failed: false, scaled: new Map(), pending: new Set(), warm: null, svg: /\.svg(#|$)/i.test(src) };
    this.imgs.set(src, rec); this.stats.requested++;
    rec.img.decoding = 'async';
    rec.img.onload = () => { rec.ok = rec.img.naturalWidth > 0; if (rec.ok) this.stats.loaded++; else { rec.failed = true; this.stats.failed++; } };
    rec.img.onerror = () => { rec.failed = true; this.stats.failed++; };
    const hash = src.indexOf('#');
    if (hash > 0) { // one group of an SVG sheet, cropped to its outline
      if (typeof fetch !== 'function' || typeof URL.createObjectURL !== 'function') { rec.failed = true; this.stats.failed++; return; }
      fetch(src.slice(0, hash)).then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); })
        .then((t) => { const g = svgGroup(t, src.slice(hash + 1)); if (!g) throw new Error('no group'); rec.aspect = g.aspect; rec.vb = g.vb; rec.img.src = URL.createObjectURL(new Blob([g.svg], { type: 'image/svg+xml' })); })
        .catch(() => { rec.failed = true; this.stats.failed++; });
    } else if (smooth && rec.svg && typeof fetch === 'function' && typeof URL.createObjectURL === 'function') {
      fetch(src).then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); })
        .then((t) => { rec.img.src = URL.createObjectURL(new Blob([smoothSvgPaths(t)], { type: 'image/svg+xml' })); })
        .catch(() => { rec.img.src = src; });
    } else rec.img.src = src;
  },
  rec(src) { const r = src ? this.imgs.get(src) : null; return r && r.ok ? r : null; },
  // canvas of the image scaled to height h (device px), optionally tinted towards rgb `tint` by `ta`; null while not ready
  // stand: while a new size is being rasterised, return the latest canvas of another size (the caller draws it at its own size)
  get(src, h, tint, ta, stand, fade, fogCol, fog, fogFloor) { // fade: fraction of the height that fades out towards the bottom (mist at a trunk's foot); fog: mist of colour fogCol rising from the foot (baked in, so it costs nothing per frame)
    const rec = this.rec(src); if (!rec) return null;
    h = rec.svg ? Math.max(2, Math.round(h)) : Math.max(4, Math.round(h / 4) * 4); // vectors: rasterised at the exact device size; bitmaps: bucketed
    const key = h + '|' + (ta > 0 ? tint.map((v) => v | 0).join(',') + '@' + ta.toFixed(2) : '') + (fade > 0 ? '~' + fade : '') + (fog > 0 ? '^' + fogCol.map((v) => v | 0).join(',') + '@' + fog.toFixed(2) + (fogFloor ? 'f' : '') : '');
    const c = rec.scaled.get(key); if (c) return c;
    if (!rec.pending.has(key)) {
      rec.pending.add(key);
      const job = () => {
        try {
          const w = Math.max(1, Math.round(rec.img.naturalWidth * h / rec.img.naturalHeight));
          const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
          const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(rec.img, 0, 0, w, h);
          if (ta > 0) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = rgbStr(tint, ta); g.fillRect(0, 0, w, h); }
          if (fog > 0) { g.globalCompositeOperation = 'source-atop'; const gr = g.createLinearGradient(0, h * 0.15, 0, h); gr.addColorStop(0, rgbStr(fogCol, 0)); gr.addColorStop(0.47, rgbStr(fogCol, fog * 0.35)); gr.addColorStop(0.79, rgbStr(fogCol, fog)); gr.addColorStop(1, rgbStr(fogCol, fogFloor ? 1 : fog + (1 - fog) * 0.82)); g.fillStyle = gr; g.fillRect(0, h * 0.15, w, h * 0.85); }
          if (fade > 0) { g.globalCompositeOperation = 'destination-out'; const gr = g.createLinearGradient(0, h * (1 - fade), 0, h); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,1)'); g.fillStyle = gr; g.fillRect(0, h * (1 - fade), w, h * fade); }
          if (rec.scaled.size > 5) rec.scaled.delete(rec.scaled.keys().next().value);
          rec.scaled.set(key, cv); this.stats.scaled++; (this.stats.bySrc = this.stats.bySrc || {})[src] = (this.stats.bySrc[src] || 0) + 1;
        } catch (e) { rec.failed = true; rec.ok = false; }
        rec.pending.delete(key);
      };
      if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(job, { timeout: 250 }); else setTimeout(job, 0);
    }
    if (stand) { const tk = key.slice(key.indexOf('|')); let best = null; for (const [k2, cv] of rec.scaled) if (k2.endsWith(tk)) best = cv; return best; }
    return null;
  },
  // columns of lit (warm) windows, as fractions of the image width, for lake reflections
  warm(src) {
    const rec = this.rec(src); if (!rec) return null; if (rec.warm) return rec.warm;
    rec.warm = [];
    try {
      const w = Math.min(600, rec.img.naturalWidth); const h = Math.max(1, Math.round(rec.img.naturalHeight * w / rec.img.naturalWidth));
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(rec.img, 0, 0, w, h);
      const d = g.getImageData(0, 0, w, h).data; const col = new Float32Array(w);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (d[i + 3] > 200 && d[i] > 200 && d[i + 1] > 150 && d[i + 2] < 150 && d[i] - d[i + 2] > 80) col[x]++; }
      const pts = []; const cs = 14; // warm cells for bloom: { fx, fy, s }
      for (let cy = 0; cy < h; cy += cs) for (let cx = 0; cx < w; cx += cs) { let n = 0; for (let y = cy; y < Math.min(h, cy + cs); y++) for (let x = cx; x < Math.min(w, cx + cs); x++) { const i = (y * w + x) * 4; if (d[i + 3] > 200 && d[i] > 200 && d[i + 1] > 150 && d[i + 2] < 150 && d[i] - d[i + 2] > 80) n++; } if (n >= 6) pts.push({ fx: (cx + cs / 2) / w, fy: (cy + cs / 2) / h, s: Math.min(1, n / (cs * cs * 0.3)) }); }
      pts.sort((p1, p2) => p2.s - p1.s); rec.glow = pts.slice(0, 36);
      let x = 0; while (x < w) { if (col[x] > 0) { let x1 = x; let s = 0; while (x1 < w && col[x1] > 0) { s += col[x1]; x1++; } rec.warm.push({ f: (x + x1) / 2 / w, s: Math.min(1, s / (h * 0.15)) }); x = x1; } else x++; }
    } catch (e) { rec.warm = []; }
    return rec.warm;
  },
  glowPts(src) { const rec = this.rec(src); if (!rec) return null; if (!rec.warm) this.warm(src); return rec.glow || []; },
  aspect(src) { const r = src ? this.imgs.get(src) : null; return r ? (r.aspect || (r.ok ? r.img.naturalWidth / r.img.naturalHeight : 0)) : 0; },
  failed(src) { const rec = src ? this.imgs.get(src) : null; return !!(rec && rec.failed); }
};

if (typeof window !== 'undefined') setTimeout(() => Art.preloadProps(), 0);
