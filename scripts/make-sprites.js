#!/usr/bin/env node
/* Rider sprites: rasterises the traced SVG sources in assets-src/riders/<name>/{01-neutral,02-jump,03-race}.svg
 * (about 500 KB and 5,000 paths each, too heavy to ship or to draw per frame) into WebP sprites the game loads:
 *   art/riders/<roster id>/neutral.webp, jump.webp, race.webp   (512 x 512); crash.webp and grind.webp when the optional
 *   04-crash.svg / 05-grind.svg sources exist
 *   art/riders/<roster id>/thumb.webp                            (160 x 160, the neutral pose)
 *   (ONLY=<source folder> remakes a single rider and keeps the rest of the manifest)
 *   art/riders/manifest.json   per rider and pose: the opaque bounding box and the board's underside
 *                              (centre point and angle, fitted to the lowest opaque pixel of each column)
 * Needs Playwright with Chromium (a dev tool, not part of the Vercel build): run it locally after the sources
 * change and commit the output.   node scripts/make-sprites.js
 */
const fs = require('fs'); const path = require('path');
const ROOT = path.resolve(__dirname, '..'); const SRC = path.join(ROOT, 'assets-src', 'riders'); const OUT = path.join(ROOT, 'art', 'riders');
const ID_FIX = { 'pascal-banninger': 'pascal-baenninger', 'silvan-kuhne': 'silvan-kuehne' }; // source folder -> roster id
const POSES = { '01-neutral.svg': 'neutral', '02-jump.svg': 'jump', '03-race.svg': 'race', '04-crash.svg': 'crash', '05-grind.svg': 'grind', '06-grab.svg': 'grab', '07-crash-no-board.svg': 'crash-body', '08-crash-board.svg': 'crash-board' };
const OPTIONAL = new Set(['crash', 'grind', 'grab', 'crash-body', 'crash-board']); // a rider without them falls back (jump / neutral)
// anchors: the board's underside (fitted line) for poses with a board on the feet; the body centre for crash and
// crash-body (the tumble turns about the body); the board's own centre and long axis for crash-board
const CENTRED = new Set(['crash', 'crash-body']);
const SIZE = 512; const THUMB = 160; const QUALITY = 0.9;
(async () => {
  const { chromium } = require('playwright'); const b = await chromium.launch(); const page = await b.newPage();
  const roster = JSON.parse(fs.readFileSync(path.join(ROOT, 'roster-source.json'), 'utf8')).map((r) => r.id);
  // ONLY=<source folder> remakes one rider and keeps the others' manifest entries
  const only = process.env.ONLY; const old = only && fs.existsSync(path.join(OUT, 'manifest.json')) ? JSON.parse(fs.readFileSync(path.join(OUT, 'manifest.json'), 'utf8')).riders : {};
  const manifest = Object.assign({}, old); const dirs = fs.readdirSync(SRC).filter((d) => fs.statSync(path.join(SRC, d)).isDirectory() && (!only || d === only)).sort();
  for (const d of dirs) {
    const id = ID_FIX[d] || d; if (!roster.includes(id)) { console.warn('no roster entry for', d); continue; }
    fs.mkdirSync(path.join(OUT, id), { recursive: true }); manifest[id] = {};
    for (const [file, pose] of Object.entries(POSES)) {
      const f = path.join(SRC, d, file); if (!fs.existsSync(f)) { if (!OPTIONAL.has(pose)) console.warn('missing', f); continue; }
      const svg = 'data:image/svg+xml;base64,' + fs.readFileSync(f).toString('base64');
      // crash-body (07) keeps a sliver of the board: cleared with the help of 04, the same figure with the board (see below)
      const f4 = path.join(SRC, d, '04-crash.svg'); const f8 = path.join(SRC, d, '08-crash-board.svg'); const b64 = (f) => 'data:image/svg+xml;base64,' + fs.readFileSync(f).toString('base64');
      const mask = pose === 'crash-body' && fs.existsSync(f4) ? [b64(f4), fs.existsSync(f8) ? b64(f8) : null] : null;
      const r = await page.evaluate(async ([src, S, T, q, wantThumb, maskSrc, kind]) => {
        const img = new Image(); img.src = src; await img.decode();
        const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.drawImage(img, 0, 0, S, S);
        let cleared = 0;
        if (maskSrc) { // crash-body (07) keeps the board's top face under the boots. 04 (crash) is the same figure with the board, and 08
          // the board alone, both in the same place: where 04 is opaque and 07 empty, or 08 is opaque, is board. From there the board
          // is grown into 07, pixel by pixel while the colour changes little and stays near the board's colour where it started (at
          // most 16 px), and never through the boots' near-black soles; the grown pixels are cleared
          const L = async (src) => { const i = new Image(); i.src = src; await i.decode(); const k = document.createElement('canvas'); k.width = k.height = S; k.getContext('2d').drawImage(i, 0, 0, S, S); return k.getContext('2d').getImageData(0, 0, S, S).data; };
          const m4 = await L(maskSrc[0]); const m8 = maskSrc[1] ? await L(maskSrc[1]) : null; const id2 = g.getImageData(0, 0, S, S); const dd = id2.data;
          const dist = new Int16Array(S * S).fill(-1); const root = new Int32Array(S * S); let queue = []; // root: the seed a pixel grew from
          const lum = (q) => (dd[q * 4] + dd[q * 4 + 1] + dd[q * 4 + 2]) / 3;
          const deckOf = (m, p) => { const r = m[p * 4], gg = m[p * 4 + 1], bl = m[p * 4 + 2]; return (r + gg + bl) / 3 >= 90 || Math.max(r, gg, bl) - Math.min(r, gg, bl) >= 30; }; // the deck, not the dark bindings or edges
          // the deck's main colours: 3-means over 08's solid pixels; clusters with at least 20% of them (a binding plate is smaller)
          const sol = []; if (m8) for (let p = 0; p < S * S; p += 3) if (m8[p * 4 + 3] > 200) sol.push([m8[p * 4], m8[p * 4 + 1], m8[p * 4 + 2]]);
          sol.sort((u, v) => u[0] + u[1] + u[2] - v[0] - v[1] - v[2]); let cen = sol.length ? [sol[(sol.length * 0.17) | 0], sol[(sol.length * 0.5) | 0], sol[(sol.length * 0.83) | 0]].map((c) => c.slice()) : []; let share = [];
          const d3 = (u, v) => Math.abs(u[0] - v[0]) + Math.abs(u[1] - v[1]) + Math.abs(u[2] - v[2]);
          for (let it = 0; it < 8 && sol.length; it++) { const acc = cen.map(() => [0, 0, 0, 0]); for (const c of sol) { let k = 0; for (let j = 1; j < cen.length; j++) if (d3(c, cen[j]) < d3(c, cen[k])) k = j; acc[k][0] += c[0]; acc[k][1] += c[1]; acc[k][2] += c[2]; acc[k][3]++; }
            cen = acc.map((a, j) => (a[3] ? [a[0] / a[3], a[1] / a[3], a[2] / a[3]] : cen[j])); share = acc.map((a) => a[3] / sol.length); }
          const main = cen.filter((c, j) => share[j] >= 0.2);
          const deck8 = (p) => deckOf(m8, p) && (!main.length || main.some((c) => d3([m8[p * 4], m8[p * 4 + 1], m8[p * 4 + 2]], c) < 70));
          // seeds: board where 07 is empty; and 07's pixels on 08's board that have 08's colour (a boot over the board does not)
          for (let p = 0; p < S * S; p++) { const on4 = m4[p * 4 + 3] > 200, on8 = m8 && m8[p * 4 + 3] > 200, empty = dd[p * 4 + 3] < 20;
            if ((on4 || on8) && empty) { if (on8 ? deck8(p) : deckOf(m4, p) && (!main.length || main.some((c) => d3([m4[p * 4], m4[p * 4 + 1], m4[p * 4 + 2]], c) < 70))) { dist[p] = 0; root[p] = p; queue.push(p); } }
            else if (on8 && lum(p) >= 36 && deck8(p) && Math.abs(dd[p * 4] - m8[p * 4]) + Math.abs(dd[p * 4 + 1] - m8[p * 4 + 1]) + Math.abs(dd[p * 4 + 2] - m8[p * 4 + 2]) < 45) { dist[p] = 0; root[p] = p; queue.push(p); } }
          while (queue.length) { const next = []; for (const p of queue) { if (dist[p] >= 16) continue; const x = p % S, y = (p / S) | 0; const own = dd[p * 4 + 3] > 20 ? p : -1;
            for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const xx = x + u, yy = y + v; if (xx < 0 || yy < 0 || xx >= S || yy >= S) continue; const q = yy * S + xx;
              if (dist[q] >= 0 || dd[q * 4 + 3] < 20 || lum(q) < 36) continue;
              const c = own >= 0 ? [dd[own * 4], dd[own * 4 + 1], dd[own * 4 + 2]] : m8 && m8[p * 4 + 3] > 120 ? [m8[p * 4], m8[p * 4 + 1], m8[p * 4 + 2]] : [m4[p * 4], m4[p * 4 + 1], m4[p * 4 + 2]];
              const r0 = root[p]; const rc = m8 && m8[r0 * 4 + 3] > 120 ? [m8[r0 * 4], m8[r0 * 4 + 1], m8[r0 * 4 + 2]] : [m4[r0 * 4], m4[r0 * 4 + 1], m4[r0 * 4 + 2]]; // the board's colour where it started
              if (Math.abs(dd[q * 4] - c[0]) + Math.abs(dd[q * 4 + 1] - c[1]) + Math.abs(dd[q * 4 + 2] - c[2]) < 40 && Math.abs(dd[q * 4] - rc[0]) + Math.abs(dd[q * 4 + 1] - rc[1]) + Math.abs(dd[q * 4 + 2] - rc[2]) < 60) { dist[q] = dist[p] + 1; root[q] = r0; next.push(q); } } } queue = next; }
          for (let p = 0; p < S * S; p++) if (dist[p] > 0 || (dist[p] === 0 && dd[p * 4 + 3] >= 20)) { dd[p * 4 + 3] = 0; cleared++; }
          // a faint fringe left next to the board (no solid neighbour within 2 px, a board pixel within 2 px) goes too
          for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const p = y * S + x; if (!dd[p * 4 + 3] || dd[p * 4 + 3] > 200) continue; let solid = false, board = false;
            for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { const yy = y + v, xx = x + u; if (yy >= 0 && yy < S && xx >= 0 && xx < S) { const q = yy * S + xx; if (dd[q * 4 + 3] > 200) solid = true; if (dist[q] >= 0) board = true; } }
            if (board && !solid) { dd[p * 4 + 3] = 0; cleared++; } }
          g.putImageData(id2, 0, 0);
        }
        const d = g.getImageData(0, 0, S, S).data; let x0 = S, y0 = S, x1 = -1, y1 = -1; const low = new Array(S).fill(-1);
        if (kind === 'axis') { // the loose board: centre and long axis of its opaque pixels (principal component)
          let n = 0, sx = 0, sy = 0; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (d[(y * S + x) * 4 + 3] > 40) { n++; sx += x; sy += y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
          const mx = sx / n; const my = sy / n; let cxx = 0, cyy = 0, cxy = 0; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (d[(y * S + x) * 4 + 3] > 40) { cxx += (x - mx) ** 2; cyy += (y - my) ** 2; cxy += (x - mx) * (y - my); }
          const ang = 0.5 * Math.atan2(2 * cxy, cxx - cyy);
          return { webp: c.toDataURL('image/webp', q), thumb: null, bbox: [x0, y0, x1, y1], axis: { cx: Math.round(mx), cy: Math.round(my), angle: +(ang * 180 / Math.PI).toFixed(1) }, cleared };
        }
        for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (d[(y * S + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; low[x] = y; }
        // the board's underside: a line through the lowest opaque pixel of each column, hands and loose pixels rejected
        let pts = []; for (let x = Math.round(x0 + (x1 - x0) * 0.12); x <= x1 - (x1 - x0) * 0.12; x++) if (low[x] >= 0) pts.push([x, low[x]]);
        let m = 0, k = 0; for (let it = 0; it < 6; it++) {
          const n = pts.length; const sx = pts.reduce((a, p) => a + p[0], 0); const sy = pts.reduce((a, p) => a + p[1], 0); const sxx = pts.reduce((a, p) => a + p[0] * p[0], 0); const sxy = pts.reduce((a, p) => a + p[0] * p[1], 0);
          m = (n * sxy - sx * sy) / (n * sxx - sx * sx); k = (sy - m * sx) / n; const keep = pts.filter((p) => Math.abs(p[1] - (m * p[0] + k)) < (it < 2 ? 40 : 10)); if (keep.length < 40) break; pts = keep;
        }
        if (!pts.length) pts = [[x0, y1], [x1, y1]]; if (!Number.isFinite(m)) { m = 0; k = y1; } // (a crash pose may have no board line)
        const bx0 = pts[0][0]; const bx1 = pts[pts.length - 1][0]; const cx = (bx0 + bx1) / 2;
        const t = document.createElement('canvas'); t.width = t.height = T; t.getContext('2d').drawImage(c, 0, 0, T, T);
        return { cleared, webp: c.toDataURL('image/webp', q), thumb: wantThumb ? t.toDataURL('image/webp', q) : null, bbox: [x0, y0, x1, y1], board: { cx: Math.round(cx), cy: Math.round(m * cx + k), angle: +(Math.atan(m) * 180 / Math.PI).toFixed(1), x0: bx0, x1: bx1 } };
      }, [svg, SIZE, THUMB, QUALITY, pose === 'neutral', mask, pose === 'crash-board' ? 'axis' : 'line']);
      fs.writeFileSync(path.join(OUT, id, pose + '.webp'), Buffer.from(r.webp.split(',')[1], 'base64'));
      if (r.thumb) fs.writeFileSync(path.join(OUT, id, 'thumb.webp'), Buffer.from(r.thumb.split(',')[1], 'base64'));
      // crash: anchored at the body centre (no board line to fit); the others at the board's underside
      manifest[id][pose] = CENTRED.has(pose) ? { bbox: r.bbox, center: { cx: Math.round((r.bbox[0] + r.bbox[2]) / 2), cy: Math.round((r.bbox[1] + r.bbox[3]) / 2) } } : pose === 'crash-board' ? { bbox: r.bbox, axis: r.axis } : { bbox: r.bbox, board: r.board };
      if (pose === 'crash-body') console.log('  ', id, 'crash-body: cleared', r.cleared, 'board-sliver pixels');
    }
    console.log(id, JSON.stringify(manifest[id]));
  }
  // keep the pose scales measured by scripts/pose-scale.py (re-run it when the art of a pose changes)
  const prev = fs.existsSync(path.join(OUT, 'manifest.json')) ? JSON.parse(fs.readFileSync(path.join(OUT, 'manifest.json'), 'utf8')).riders || {} : {};
  for (const id in manifest) for (const pose in manifest[id]) { const sc = prev[id] && prev[id][pose] && prev[id][pose].scale; if (sc && !manifest[id][pose].scale) manifest[id][pose].scale = sc; }
  fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify({ size: SIZE, thumb: THUMB, riders: manifest }, null, 1));
  const missing = roster.filter((id) => !manifest[id]); console.log('riders with sprites:', Object.keys(manifest).length, 'of', roster.length, '| without:', missing.join(', ') || 'none');
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
