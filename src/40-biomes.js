/* ======================================================================
 * Biomes: palettes sampled from the client's concept art (art/reference/),
 * names, connectors, the art manifest from config.js and the shuffle bag.
 * Painters live in 70-backdrop.js, patterns (gameplay) in 55-patterns.js.
 * ==================================================================== */
const PAL_KEYS = ['skyTop', 'skyMid', 'skyBot', 'sun', 'glow', 'far', 'farSnow', 'mid', 'near', 'dark', 'water', 'floor', 'snowTop', 'snowHi', 'body', 'deep', 'haze', 'fog', 'accent'];
const PAL_SCALARS = ['sunX', 'sunY', 'sunR', 'stars', 'aurora'];
const BIOME_DEFS = [
  { id: 'zurich', name: 'Zurich Lakeside', ref: '01-zurich-lakeside-blue-hour',
    pal: { skyTop: '#9295c8', skyMid: '#bba9cc', skyBot: '#e7b8c2', sunKind: 'glow', sun: '#ffd9c8', glow: '#f2bcc4', sunX: 0.66, sunY: 0.44, sunR: 0.05, stars: 0.2, aurora: 0,
      far: '#beb0d2', farSnow: '#f6dde4', mid: '#9d96c2', near: '#8782ae', dark: '#5f5c8b', water: '#8d91bc', floor: '#878bb6', snowTop: '#ebe7f6', snowHi: '#ffffff', body: '#525786', deep: '#363a5c', haze: '#c6b6d8', fog: '#dacbe4', accent: '#ffc46e' } },
  { id: 'alps', name: 'High Alps', ref: '02-high-alps-above-the-clouds',
    pal: { skyTop: '#8fb3d8', skyMid: '#b3cbe1', skyBot: '#f1e5d6', sunKind: 'sun', sun: '#fff7e6', glow: '#ffe0ae', sunX: 0.86, sunY: 0.25, sunR: 0.026, stars: 0, aurora: 0,
      far: '#c6d4e6', farSnow: '#fbf5ee', mid: '#aec2da', near: '#93aac6', dark: '#56677f', water: '#e2e6ee', floor: '#adc1d6', snowTop: '#f5f6f9', snowHi: '#fffaf0', body: '#9cb0c9', deep: '#3e4b5e', haze: '#e1e6ee', fog: '#f3f3f6', accent: '#ffd890' } },
  { id: 'caverns', name: 'Crystal Caverns', ref: '03-crystal-caverns',
    pal: { skyTop: '#13223d', skyMid: '#23477a', skyBot: '#4a8cc0', sunKind: 'glow', sun: '#d8fbff', glow: '#8ff0ff', sunX: 0.92, sunY: 0.52, sunR: 0.06, stars: 0, aurora: 0,
      far: '#3b77ac', farSnow: '#7fe6f2', mid: '#58a4d1', near: '#6dc4e3', dark: '#1d3659', water: '#7cb9dc', floor: '#6ba7d0', snowTop: '#dcf0fa', snowHi: '#ffffff', body: '#5b91bc', deep: '#1f395c', haze: '#7bbfe0', fog: '#a9e4f4', accent: '#5ff0f5' } },
  { id: 'oslo', name: 'Oslo Harbour', ref: '04-oslo-frozen-harbour',
    pal: { skyTop: '#6893a5', skyMid: '#8cafb7', skyBot: '#aabcbd', sunKind: 'sun', sun: '#fbe4b6', glow: '#f2d0a0', sunX: 0.26, sunY: 0.33, sunR: 0.04, stars: 0, aurora: 0,
      far: '#94b1b7', farSnow: '#bccdcd', mid: '#7b9fa7', near: '#5f8691', dark: '#3f5d69', water: '#84a8af', floor: '#7fa3ab', snowTop: '#dfe8e8', snowHi: '#ffffff', body: '#436070', deep: '#2c4451', haze: '#a0bdc0', fog: '#c2d4d4', accent: '#ffcf86' } },
  { id: 'tundra', name: 'Aurora Tundra', ref: '05-aurora-tundra',
    pal: { skyTop: '#2b2f55', skyMid: '#3b3e69', skyBot: '#5e6091', sunKind: 'moon', sun: '#f6efd2', glow: '#c8c4f0', sunX: 0.78, sunY: 0.15, sunR: 0.026, stars: 1, aurora: 1,
      far: '#6f6ca0', farSnow: '#aba9d7', mid: '#5e5e90', near: '#505485', dark: '#2d3256', water: '#7476a7', floor: '#7274a5', snowTop: '#babde1', snowHi: '#eceaff', body: '#585e8e', deep: '#2d3256', haze: '#6f6e9f', fog: '#8e8dbc', accent: '#8ff0c0' } },
  { id: 'birch', name: 'Silver Birch Forest', ref: '06-silver-birch-forest',
    pal: { skyTop: '#e1ded4', skyMid: '#e8e4da', skyBot: '#dddccf', sunKind: 'sun', sun: '#fbf3de', glow: '#f2e8cc', sunX: 0.68, sunY: 0.16, sunR: 0.03, stars: 0, aurora: 0,
      far: '#d4d6c9', farSnow: '#e7e5db', mid: '#c4cab9', near: '#b3baa8', dark: '#474744', water: '#b4bcac', floor: '#d0d2c6', snowTop: '#f4f2ee', snowHi: '#ffffff', body: '#cac9c5', deep: '#8d8d89', haze: '#e5e2d9', fog: '#efede7', accent: '#e8a040' } },
  { id: 'vienna', name: 'Vienna Gardens', ref: '07-vienna-imperial-winter-morning',
    pal: { skyTop: '#e4adb4', skyMid: '#f5c3ba', skyBot: '#fdd2bf', sunKind: 'sun', sun: '#fff1cc', glow: '#ffd8b0', sunX: 0.77, sunY: 0.23, sunR: 0.032, stars: 0, aurora: 0,
      far: '#d9a5a5', farSnow: '#eabdb9', mid: '#ca9698', near: '#b38082', dark: '#5a2633', water: '#e9c4c0', floor: '#e6c0bc', snowTop: '#fde5d8', snowHi: '#fff7f0', body: '#c4938f', deep: '#5a2633', haze: '#f4cbc0', fog: '#fbdcd3', accent: '#ffd08a' } },
  { id: 'gorge', name: 'Red Rock Gorge', ref: '08-red-rock-gorge',
    pal: { skyTop: '#e8aa9f', skyMid: '#f2b3a5', skyBot: '#fdc3a8', sunKind: 'sun', sun: '#fff3dc', glow: '#ffd6b6', sunX: 0.77, sunY: 0.22, sunR: 0.022, stars: 0, aurora: 0,
      far: '#eba797', farSnow: '#f6c3b3', mid: '#e0907f', near: '#cf7262', dark: '#733945', water: '#f0a191', floor: '#e3988a', snowTop: '#f8d4c4', snowHi: '#fff1e8', body: '#c8705f', deep: '#6a3441', haze: '#f3a99b', fog: '#f8c9b9', accent: '#ffd8a0' } },
  { id: 'barcelona', name: 'Barcelona', ref: '09-barcelona-mediterranean-snowfall',
    pal: { skyTop: '#f1a395', skyMid: '#fbae92', skyBot: '#fdcd9d', sunKind: 'sun', sun: '#fff4d4', glow: '#ffe0b0', sunX: 0.77, sunY: 0.37, sunR: 0.03, stars: 0, aurora: 0,
      far: '#9fb1a3', farSnow: '#bac4b3', mid: '#d6ab9d', near: '#c49589', dark: '#4f434f', water: '#bad0c7', floor: '#dab9a9', snowTop: '#f7e3d8', snowHi: '#fff7f1', body: '#a88893', deep: '#4f434f', haze: '#f6c5ae', fog: '#fbddcb', accent: '#e8b04a' } },
  { id: 'volcanic', name: 'Volcanic Coast', ref: '10-volcanic-coast',
    pal: { skyTop: '#422a3f', skyMid: '#583549', skyBot: '#8e4b55', sunKind: 'glow', sun: '#ff9b72', glow: '#d65a4a', sunX: 0.56, sunY: 0.43, sunR: 0.05, stars: 0.5, aurora: 0,
      far: '#7d5363', farSnow: '#d3b9b9', mid: '#5d4353', near: '#4b3847', dark: '#26202a', water: '#4f3e4f', floor: '#4c3b4b', snowTop: '#d7c0be', snowHi: '#f4e7e5', body: '#5e4550', deep: '#201e26', haze: '#6d4858', fog: '#8b6171', accent: '#ff7a3a' } }
];
const BIOME_IDS = BIOME_DEFS.map((b) => b.id);
const BIOME = Object.create(null);
BIOME_DEFS.forEach((b, i) => {
  b.index = i;
  const p = {};
  PAL_KEYS.forEach((k) => { p[k] = hexRgb(b.pal[k]); });
  PAL_SCALARS.forEach((k) => { p[k] = b.pal[k] || 0; });
  p.sunKind = b.pal.sunKind; b.P = p;
  BIOME[b.id] = b;
});
// interpolated palette (colour arrays and scalars); sun kinds are drawn separately with weights
function mixPalette(A, B, f) {
  if (f <= 0) return A; if (f >= 1) return B;
  const P = {}; PAL_KEYS.forEach((k) => { P[k] = mixRgb(A[k], B[k], f); }); PAL_SCALARS.forEach((k) => { P[k] = lerp(A[k], B[k], f); });
  P.sunKind = f < 0.5 ? A.sunKind : B.sunKind; return P;
}

/* ---- connectors: how two biomes join ---- */
const CONNECTOR_NAMES = { ridge: 'ridge crest and fog bank', cave: 'cave mouth', trees: 'forest edge', shore: 'shoreline' };
function connectorType(a, b) {
  if (a === 'caverns' || b === 'caverns') return 'cave';
  if (b === 'birch' || a === 'birch') return 'trees';
  if (b === 'oslo' || b === 'volcanic') return 'shore';
  return 'ridge';
}

/* ---- art manifest (config.js: biomes.<id>.art) ---- */
// 'file.svg#group' takes one <g id="group"> out of an SVG sheet (cropped to its own outline)
const ART_SRC_RE = /^(?:https:\/\/|(?:\.\/)?[A-Za-z0-9_\-./]+\.(?:png|webp|avif|svg)$|(?:\.\/)?[A-Za-z0-9_\-./]+\.svg#[A-Za-z0-9_-]+$)/i;
const okSrc = (v) => isStr(v) && ART_SRC_RE.test(v) && !v.includes('..');
const num = (v, d, a, b) => { v = Number(v); return Number.isFinite(v) ? clamp(v, a, b) : d; };
// a layer may carry overrides for the 'flat' (vector) variant: { ..., flat: { src: [...], light: true } }
function sanitizeLayer(L, fg, variant) {
  if (!L || typeof L !== 'object') return null;
  if (variant === 'flat' && L.flat && typeof L.flat === 'object') L = Object.assign({}, L, L.flat);
  const srcs = (Array.isArray(L.src) ? L.src : [L.src]).filter(okSrc).slice(0, 4);
  const painter = isStr(L.painter) ? L.painter : '';
  if (!srcs.length && !painter) return null;
  const gap = Array.isArray(L.gap) ? [num(L.gap[0], 0, -4000, 4000), num(L.gap[1], 0, -4000, 4000)] : [0, 0];
  if (gap[1] < gap[0]) gap.reverse();
  return {
    src: srcs[0] || '', srcs, painter, mode: L.mode === 'once' ? 'once' : 'tile', gap,
    depth: fg ? num(L.depth, 1.4, 1.01, 3) : num(L.depth, 0.1, 0.001, 0.99),
    bottom: num(L.bottom, fg ? 1 : 0.62, 0, 1.2), height: num(L.height, 0.2, 0.01, 2),
    at: num(L.at, 0.35, 0, 1), haze: num(L.haze, 0, 0, 1), fog: num(L.fog, 0, 0, 1), fogFloor: L.fogFloor === true, fogFloorH: num(L.fogFloorH, 0, 0, 20), sunGlow: num(L.sunGlow, 0, 0, 1), shade: num(L.shade, 0, 0, 1), fadeBase: num(L.fadeBase, 0, 0, 0.6), weight: num(L.weight, 0, 0, 1),
    mirror: L.mirror === true, seamless: L.seamless === true /* [M2-H] was dropped here, so the mirrored city rows never took the edge-to-edge path: a 2 px line of mist at every join */, butt: L.butt === true, around: !fg && L.around === true, reflect: L.reflect === true, glow: L.glow === true, light: L.light === true, pair: L.pair === true,
    screenHeight: L.heightOf === 'screen', hang: !fg && L.hang === true, quay: fg ? 0 : num(L.quay, 0, 0, 0.05), top: num(L.top, 0, -0.5, 0.5)
  };
}
const ART_CFG = (CFG.biomes && typeof CFG.biomes === 'object') ? CFG.biomes : {};
BIOME_DEFS.forEach((b) => {
  const a = ART_CFG[b.id] && ART_CFG[b.id].art && typeof ART_CFG[b.id].art === 'object' ? ART_CFG[b.id].art : {};
  const variant = a.variant === 'painted' ? 'painted' : 'flat'; b.variant = variant;
  b.layers = (Array.isArray(a.layers) ? a.layers : []).map((L) => sanitizeLayer(L, false, variant)).filter(Boolean).slice(0, 12);
  b.foreground = (Array.isArray(a.foreground) ? a.foreground : []).map((L) => sanitizeLayer(L, true, variant)).filter(Boolean).slice(0, 6);
  if (!b.layers.length) b.layers = [sanitizeLayer({ painter: 'generic.range', depth: 0.03, bottom: 0.56, height: 0.25 }), sanitizeLayer({ painter: 'generic.hills', depth: 0.14, bottom: 0.64, height: 0.14 })];
  b.layers.sort((x, y) => x.depth - y.depth);
  // foreground pieces share one depth and one slot grid, so they never overlap each other
  b.foreground.forEach((L) => { L.depth = 1.45; L.weight = L.weight || (L.screenHeight ? 0.3 : 1); });
  b.props = {};
  const props = Object.assign({}, a.props && typeof a.props === 'object' ? a.props : {}, variant === 'flat' && a.flatProps && typeof a.flatProps === 'object' ? a.flatProps : {});
  // a prop is one image or a list of variants (chosen per object by its seed)
  for (const k in props) { const v = Array.isArray(props[k]) ? props[k].filter(okSrc).slice(0, 6) : okSrc(props[k]) ? props[k] : null; if (v && (!Array.isArray(v) || v.length)) b.props[k] = v; }
});

/* ---- order: a fixed opening sequence (config `biomeOrder`, default Zurich then High Alps), then a shuffle bag of
 *      the others; later cycles: all ten before a repeat, never the same biome twice in a row.
 *      debug.startBiome replaces the opening with that one biome ---- */
const BIOME_ORDER = (() => {
  const o = Array.isArray(CFG.biomeOrder) ? CFG.biomeOrder.filter((id, i, a) => BIOME[id] && a.indexOf(id) === i) : ['zurich', 'alps'];
  return o.length ? o : ['zurich'];
})();
function BiomeBag(rng, first, keepOrder) { // keepOrder: a start chosen on the menu keeps the rest of the opening sequence after it
  this.rng = rng; this.bag = []; this.last = null;
  this.open = BIOME[first] && first !== BIOME_ORDER[0] ? [first].concat(keepOrder ? BIOME_ORDER.slice(1).filter((id) => id !== first) : []) : BIOME_ORDER.slice();
  this.bag = BIOME_IDS.filter((id) => !this.open.includes(id)); this.shuffle();
}
BiomeBag.prototype.next = function () {
  if (this.open.length) { const f = this.open.shift(); this.last = f; return f; }
  if (!this.bag.length) { this.bag = BIOME_IDS.slice(); this.shuffle(); if (this.bag[0] === this.last) { const j = 1 + ((this.rng() * (this.bag.length - 1)) | 0); [this.bag[0], this.bag[j]] = [this.bag[j], this.bag[0]]; } }
  const id = this.bag.shift(); this.last = id; return id;
};
BiomeBag.prototype.peek = function () { return this.open.length ? this.open[0] : this.bag.length ? this.bag[0] : null; };
BiomeBag.prototype.shuffle = function () { const a = this.bag; for (let i = a.length - 1; i > 0; i--) { const j = (this.rng() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } };
