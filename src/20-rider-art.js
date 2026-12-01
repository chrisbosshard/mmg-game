/* ======================================================================
 * Drawing: heads, riders, portraits
 * ==================================================================== */
const GLASS_INK = '#1c1a2a';
function hairPathCap(ctx, r, style) {
  // the hair "cap" over the top of a head facing right; origin = head centre
  ctx.beginPath();
  switch (style) {
    case 'quiff':
      ctx.moveTo(r * 0.92, -r * 0.3);
      ctx.quadraticCurveTo(r * 1.05, -r * 1.35, r * 0.35, -r * 1.32);
      ctx.quadraticCurveTo(-r * 0.6, -r * 1.35, -r * 1.05, -r * 0.4);
      ctx.lineTo(-r * 0.98, r * 0.35); ctx.lineTo(-r * 0.45, r * 0.2);
      ctx.quadraticCurveTo(-r * 0.3, -r * 0.3, r * 0.1, -r * 0.42);
      ctx.quadraticCurveTo(r * 0.55, -r * 0.55, r * 0.92, -r * 0.3);
      break;
    case 'swept': case 'slick':
      ctx.moveTo(r * 0.9, -r * 0.42);
      ctx.quadraticCurveTo(r * 0.7, -r * 1.25, -r * 0.1, -r * 1.18);
      ctx.quadraticCurveTo(-r * 1.15, -r * 1.05, -r * 1.12, -r * (style === 'slick' ? -0.1 : 0.2));
      ctx.lineTo(-r * (style === 'slick' ? 1.18 : 0.95), r * (style === 'slick' ? 0.75 : 0.4)); ctx.lineTo(-r * 0.45, r * 0.25);
      ctx.quadraticCurveTo(-r * 0.25, -r * 0.45, r * 0.25, -r * 0.6);
      ctx.quadraticCurveTo(r * 0.6, -r * 0.62, r * 0.9, -r * 0.42);
      break;
    case 'buzz':
      ctx.arc(0, 0, r * 1.02, Math.PI * 0.92, Math.PI * 1.93);
      ctx.quadraticCurveTo(r * 0.3, -r * 0.62, -r * 0.4, -r * 0.1);
      ctx.lineTo(-r * 0.5, r * 0.25); ctx.lineTo(-r * 1.0, r * 0.3);
      break;
    case 'long': case 'longwavy': case 'wavy': case 'mediumwavy': case 'sideswept': case 'ponytail':
      ctx.moveTo(r * 0.95, -r * 0.2);
      ctx.quadraticCurveTo(r * 1.0, -r * 1.2, 0, -r * 1.15);
      ctx.quadraticCurveTo(-r * 1.2, -r * 1.05, -r * 1.12, r * 0.2);
      ctx.lineTo(-r * 0.6, r * 0.5); ctx.lineTo(-r * 0.4, -r * 0.05);
      ctx.quadraticCurveTo(r * 0.2, -r * (style === 'sideswept' ? 0.2 : 0.45), r * 0.95, -r * 0.2);
      break;
    default: // short / sidepart / curlybun
      ctx.moveTo(r * 0.9, -r * 0.42);
      ctx.quadraticCurveTo(r * 0.85, -r * 1.18, 0, -r * 1.14);
      ctx.quadraticCurveTo(-r * 1.1, -r * 1.05, -r * 1.06, -r * 0.05);
      ctx.lineTo(-r * 0.98, r * 0.38); ctx.lineTo(-r * 0.48, r * 0.2);
      ctx.quadraticCurveTo(-r * 0.3, -r * 0.42, r * 0.2, -r * 0.55);
      ctx.quadraticCurveTo(r * 0.6, -r * 0.6, r * 0.9, -r * 0.42);
  }
  ctx.closePath();
}
function wavyEdge(ctx, x0, y0, x1, y1, n, amp) {
  for (let i = 1; i <= n; i++) {
    const t0 = (i - 0.5) / n; const t1 = i / n;
    const mx = lerp(x0, x1, t0); const my = lerp(y0, y1, t0);
    const nx = -(y1 - y0); const ny = x1 - x0; const len = Math.hypot(nx, ny) || 1;
    const s = (i % 2 ? 1 : -1) * amp;
    ctx.quadraticCurveTo(mx + nx / len * s, my + ny / len * s, lerp(x0, x1, t1), lerp(y0, y1, t1));
  }
}
function drawHead(ctx, L, r, opts) {
  opts = opts || {};
  const hairCol = L.hair; const st = L.hairStyle;
  const lw = (w) => Math.max(opts.minLine || 0, w);
  // back hair
  if (st === 'long' || st === 'longwavy' || st === 'wavy' || st === 'mediumwavy') {
    const len = st === 'wavy' ? 1.45 : st === 'mediumwavy' ? 1.1 : 2.2;
    ctx.beginPath();
    ctx.moveTo(r * 0.2, -r * 1.12);
    ctx.quadraticCurveTo(-r * 1.55, -r * 1.35, -r * 1.42, r * 0.2);
    if (st === 'long') ctx.lineTo(-r * 1.4, r * len); else { ctx.lineTo(-r * 1.44, r * 0.2); wavyEdge(ctx, -r * 1.44, r * 0.2, -r * 1.3, r * len, 4, r * 0.24); }
    ctx.quadraticCurveTo(-r * 0.6, r * (len + 0.2), r * 0.1, r * (len - 0.05));
    ctx.lineTo(r * 0.15, r * 0.2);
    ctx.closePath();
    if (L.hairTips && st === 'long') { const g = ctx.createLinearGradient(0, -r, 0, r * len); g.addColorStop(0, hairCol); g.addColorStop(0.55, hairCol); g.addColorStop(1, L.hairTips); ctx.fillStyle = g; } else ctx.fillStyle = hairCol;
    ctx.fill();
  } else if (st === 'ponytail') {
    ctx.beginPath(); ctx.moveTo(-r * 0.8, -r * 0.7);
    ctx.quadraticCurveTo(-r * 2.1, -r * 0.6, -r * 1.9, r * 1.1);
    ctx.quadraticCurveTo(-r * 1.55, r * 0.2, -r * 0.85, -r * 0.05); ctx.closePath();
    ctx.fillStyle = hairCol; ctx.fill();
    ctx.fillStyle = shade('#ff8a1f', -0.1); ctx.beginPath(); ctx.arc(-r * 0.98, -r * 0.42, r * 0.2, 0, TAU); ctx.fill();
  } else if (st === 'curlybun') {
    ctx.fillStyle = hairCol;
    ctx.beginPath(); ctx.arc(-r * 0.35, -r * 1.12, r * 0.5, 0, TAU); ctx.fill();
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; ctx.beginPath(); ctx.arc(-r * 0.35 + Math.cos(a) * r * 0.45, -r * 1.12 + Math.sin(a) * r * 0.45, r * 0.2, 0, TAU); ctx.fill(); }
  }
  // neck shadow + face
  ctx.fillStyle = L.skin;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  // nose
  ctx.beginPath(); ctx.arc(r * 0.96, r * 0.08, r * 0.17, 0, TAU); ctx.fill();
  // ear
  ctx.fillStyle = shade(L.skin, -0.12); ctx.beginPath(); ctx.ellipse(-r * 0.22, r * 0.12, r * 0.17, r * 0.24, 0, 0, TAU); ctx.fill();
  // beard (under hair cap, over face)
  if (L.beard) {
    const b = L.beard;
    ctx.fillStyle = L.beardColor;
    if (b === 'moustache') {
      ctx.beginPath();
      ctx.moveTo(r * 0.38, r * 0.42); ctx.quadraticCurveTo(r * 0.62, r * 0.18, r * 0.95, r * 0.32);
      ctx.quadraticCurveTo(r * 1.1, r * 0.42, r * 1.12, r * 0.6); ctx.quadraticCurveTo(r * 0.95, r * 0.44, r * 0.7, r * 0.42);
      ctx.quadraticCurveTo(r * 0.5, r * 0.48, r * 0.3, r * 0.7); ctx.quadraticCurveTo(r * 0.22, r * 0.5, r * 0.38, r * 0.42);
      ctx.fill();
    } else {
      ctx.save(); ctx.globalAlpha = b === 'stubble' ? 0.38 : 1;
      const depth = b === 'full' ? 1.32 : b === 'short' ? 1.14 : 1.04;
      ctx.beginPath();
      ctx.moveTo(-r * 0.25, -r * 0.05);
      ctx.quadraticCurveTo(-r * 0.3, r * depth, r * 0.55, r * depth);
      ctx.quadraticCurveTo(r * 1.0, r * (depth - 0.1), r * 1.02, r * 0.3);
      ctx.lineTo(r * 0.82, r * 0.28); ctx.quadraticCurveTo(r * 0.6, r * 0.2, r * 0.4, r * 0.36);
      ctx.quadraticCurveTo(r * 0.1, r * 0.4, -r * 0.02, r * 0.08); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
  // long styles: a lock over the ear, framing the face
  if (st === 'long' || st === 'longwavy' || st === 'wavy') {
    ctx.fillStyle = hairCol; ctx.beginPath(); ctx.moveTo(-r * 0.05, -r * 0.5);
    ctx.quadraticCurveTo(r * 0.12, r * 0.4, r * 0.0, r * (st === 'wavy' ? 1.15 : 1.5));
    ctx.lineTo(-r * 0.55, r * (st === 'wavy' ? 1.2 : 1.6)); ctx.quadraticCurveTo(-r * 0.6, r * 0.3, -r * 0.5, -r * 0.4); ctx.closePath(); ctx.fill();
  }
  // hair cap
  if (st !== 'bald') {
    ctx.fillStyle = hairCol; hairPathCap(ctx, r, st);
    if (st === 'buzz') { ctx.save(); ctx.globalAlpha = 0.8; ctx.fill(); ctx.restore(); } else ctx.fill();
    if (st === 'curlybun') { for (let i = 0; i < 6; i++) { const a = Math.PI * (1.05 + i * 0.17); ctx.beginPath(); ctx.arc(Math.cos(a) * r * 1.0, Math.sin(a) * r * 1.0, r * 0.2, 0, TAU); ctx.fill(); } }
    if (st === 'sidepart' && r > 12) { ctx.strokeStyle = shade(hairCol, 0.25); ctx.lineWidth = r * 0.05; ctx.beginPath(); ctx.moveTo(r * 0.15, -r * 0.55); ctx.lineTo(-r * 0.25, -r * 1.05); ctx.stroke(); }
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.ellipse(r * 0.05, -r * 0.62, r * 0.32, r * 0.14, -0.3, 0, TAU); ctx.fill();
  }
  // eyes
  const eyeY = -r * 0.05;
  ctx.fillStyle = '#231d2b';
  ctx.beginPath(); ctx.arc(r * 0.36, eyeY, r * 0.1, 0, TAU); ctx.arc(r * 0.76, eyeY, r * 0.09, 0, TAU); ctx.fill();
  // glasses
  if (L.glasses) {
    const g = L.glasses; const thin = g.startsWith('thin') || g === 'rimless';
    ctx.strokeStyle = g === 'rimless' ? 'rgba(235,240,255,0.95)' : GLASS_INK;
    ctx.lineWidth = lw(r * (thin ? 0.08 : 0.14));
    ctx.fillStyle = 'rgba(220,235,255,0.25)';
    const lens = (cx) => {
      ctx.beginPath();
      if (g === 'round' || g === 'thinround') ctx.arc(cx, eyeY, r * 0.24, 0, TAU);
      else if (ctx.roundRect) ctx.roundRect(cx - r * 0.25, eyeY - r * 0.17, r * 0.5, r * 0.34, r * 0.07);
      else ctx.rect(cx - r * 0.25, eyeY - r * 0.17, r * 0.5, r * 0.34);
      ctx.fill(); ctx.stroke();
    };
    lens(r * 0.3); lens(r * 0.82);
    ctx.beginPath(); ctx.moveTo(r * 0.05, eyeY); ctx.lineTo(-r * 0.22, eyeY - r * 0.02); ctx.stroke();
  }
  // mouth
  ctx.strokeStyle = '#6a2f2a'; ctx.lineWidth = lw(r * 0.08); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(r * 0.62, r * 0.38, r * 0.2, 0.25, Math.PI - 0.6); ctx.stroke();
}

// full rider in local space: feet on board at y=0, facing +x.
// pose: { crouch, tuck, t, arms, lean (torso forward and low), grab (front hand to the board), spread (grind: arms out) }
function drawRiderBody(ctx, L, pose) {
  const c = pose.crouch || 0; const tuck = pose.tuck || 0; const t = pose.t || 0;
  const lean = pose.lean || 0; const grab = pose.grab || 0; const spread = pose.spread || 0;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // board
  ctx.fillStyle = L.board;
  ctx.beginPath();
  ctx.moveTo(-26, -6); ctx.lineTo(26, -6); ctx.quadraticCurveTo(34, -6, 35, -11); ctx.quadraticCurveTo(33, -1, 26, 0);
  ctx.lineTo(-26, 0); ctx.quadraticCurveTo(-33, -1, -35, -11); ctx.quadraticCurveTo(-34, -6, -26, -6); ctx.fill();
  ctx.fillStyle = 'rgba(38,36,73,0.35)'; ctx.fillRect(-26, -2, 52, 2);
  const tk = Math.max(tuck, grab * 0.85);
  const hipY = -28 + c + tk * 6 + lean * 3; const hipX = -1 + tk * 2 - lean * 3;
  const kneeY = -16 + c * 0.55 + tk * 2;
  // legs
  ctx.strokeStyle = L.pants; ctx.lineWidth = 7.5;
  ctx.beginPath(); ctx.moveTo(-11, -6); ctx.lineTo(-4 - tk * 2 + lean * 2, kneeY - tk * 4); ctx.lineTo(hipX - 2, hipY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(11, -6); ctx.lineTo(10 + tk * 3 + lean * 4, kneeY - tk * 6); ctx.lineTo(hipX + 2, hipY); ctx.stroke();
  // boots
  ctx.fillStyle = '#1f1d38'; ctx.beginPath(); ctx.ellipse(-11, -6, 5.5, 3, 0, 0, TAU); ctx.ellipse(11, -6, 5.5, 3, 0, 0, TAU); ctx.fill();
  // torso
  const shX = 4 + tk * 4 + lean * 11; const shY = -46 + c * 1.05 + tk * 9 + lean * 7;
  ctx.strokeStyle = L.jacket; ctx.lineWidth = 14;
  ctx.beginPath(); ctx.moveTo(hipX, hipY - 2); ctx.lineTo(shX, shY); ctx.stroke();
  // arms
  const sway = Math.sin(t * 2.2) * 1.5; const ar = pose.arms == null ? 0 : pose.arms;
  ctx.lineWidth = 5.5;
  let bx = shX - 19 - ar * 2; let by = shY + 11 + sway - ar * 22; let ex = shX - 11; let ey = shY + 7 + sway - ar * 10;
  if (spread) { bx = lerp(bx, shX - 30, spread); by = lerp(by, shY - 4 + sway * 2, spread); ex = lerp(ex, shX - 16, spread); ey = lerp(ey, shY + 1, spread); }
  if (lean) { bx = lerp(bx, shX - 22, lean); by = lerp(by, shY + 14, lean); }
  ctx.beginPath(); ctx.moveTo(shX - 2, shY + 2); ctx.lineTo(ex, ey); ctx.lineTo(bx, by); ctx.stroke();
  let fx = shX + 20; let fy = shY + 13 - sway - ar * 22 + tuck * 10; let mx = shX + 12; let my = shY + 8 - sway - ar * 10;
  if (spread) { fx = lerp(fx, shX + 30, spread); fy = lerp(fy, shY - 6 - sway * 2, spread); mx = lerp(mx, shX + 16, spread); my = lerp(my, shY, spread); }
  if (grab) { fx = lerp(fx, 22, grab); fy = lerp(fy, -8, grab); mx = lerp(mx, (shX + 22) / 2 + 6, grab); my = lerp(my, (shY - 8) / 2 + 2, grab); }
  if (lean) { fx = lerp(fx, shX + 16, lean); fy = lerp(fy, shY + 16, lean); }
  ctx.beginPath(); ctx.moveTo(shX + 2, shY + 2); ctx.lineTo(mx, my); ctx.lineTo(fx, fy); ctx.stroke();
  ctx.fillStyle = shade(L.jacket, -0.35);
  ctx.beginPath(); ctx.arc(bx, by, 3.2, 0, TAU); ctx.arc(fx, fy, 3.2, 0, TAU); ctx.fill();
  // scarf wrap
  ctx.fillStyle = L.scarf; ctx.beginPath(); ctx.ellipse(shX + 1, shY - 2, 7.5, 4, -0.15, 0, TAU); ctx.fill();
  // head (big-ish head reads better at small size)
  ctx.save(); ctx.translate(shX + 3 + lean * 3, shY - 14 + lean * 3); ctx.rotate(-0.05 + tk * 0.2 + lean * 0.35); drawHead(ctx, L, 13.5, { minLine: 1.5 }); ctx.restore();
  return { neckX: shX - 1, neckY: shY - 2 };
}

function drawPortrait(ctx, L, size) {
  ctx.clearRect(0, 0, size, size);
  const s = size / 100;
  ctx.save(); ctx.scale(s, s);
  // shoulders
  ctx.fillStyle = L.jacket; ctx.beginPath(); ctx.moveTo(12, 100); ctx.quadraticCurveTo(14, 72, 50, 70); ctx.quadraticCurveTo(86, 72, 88, 100); ctx.closePath(); ctx.fill();
  ctx.fillStyle = shade(L.skin, -0.1); ctx.fillRect(43, 58, 14, 14);
  // scarf
  ctx.fillStyle = L.scarf; ctx.beginPath(); ctx.ellipse(50, 70, 20, 7, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(56, 72); ctx.lineTo(66, 96); ctx.lineTo(58, 98); ctx.lineTo(50, 74); ctx.fill();
  ctx.translate(49, 42); drawHead(ctx, L, 21, {});
  ctx.restore();
}

const portraitCache = new Map();
function portraitCanvas(rider, px) {
  const key = rider.id + '@' + px;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const c = document.createElement('canvas'); c.width = c.height = Math.round(px * dpr);
  const src = portraitCache.get(key);
  const ctx = c.getContext('2d');
  if (src) ctx.drawImage(src, 0, 0);
  else { drawPortrait(ctx, rider.look, c.width); const copy = document.createElement('canvas'); copy.width = copy.height = c.width; copy.getContext('2d').drawImage(c, 0, 0); portraitCache.set(key, copy); }
  c.setAttribute('aria-hidden', 'true');
  return c;
}
/* ---- drawn rider sprites (round 10) ----
 * The manifest (per rider and pose: opaque bbox and the board's underside: centre and angle) is fetched once at boot;
 * a rider's three poses only when the rider is chosen. Each pose is drawn from a canvas pre-scaled to the on-screen
 * size (re-made when the zoom changes by more than ~10 %), so a frame costs one drawImage per pose. */
const SPRITE_CFG = (CFG.riderSprites && typeof CFG.riderSprites === 'object') ? CFG.riderSprites : {};
const SPRITE_POSES = ['neutral', 'jump', 'race'];
const SPRITE_OPT = ['crash', 'grind', 'grab', 'crash-body', 'crash-board'];
const Sprites = {
  on: SPRITE_CFG.on !== false && typeof window !== 'undefined', man: null, sets: new Map(), stats: { loaded: 0, failed: 0, scaled: 0 },
  init() {
    if (!this.on || typeof fetch !== 'function') return;
    fetch(SPRITE_CFG.manifest || 'art/riders/manifest.json').then((r) => (r.ok ? r.json() : null)).then((m) => { this.man = m && m.riders ? m : null; if (!this.man) this.manFailed = true; if (this.man && this.pendingId) this.want(this.pendingId); }).catch(() => { this.man = null; this.manFailed = true; });
  },
  src(id, pose) { return (SPRITE_CFG.base || 'art/riders/') + id + '/' + pose + '.webp'; },
  has(id) { return !!(this.man && this.man.riders[id]); },
  want(id) { // load a rider's poses (on the rider-select confirm, and at the start of a ride)
    if (!this.on) return; if (!this.man) { this.pendingId = id; return; } if (!this.has(id) || this.sets.has(id)) return;
    const set = { ok: 0, failed: false, img: {}, cache: {}, loaded: {} }; this.sets.set(id, set);
    const load = (p, base) => { const im = new Image(); im.decoding = 'async'; im.onload = () => { set.loaded[p] = true; if (base) set.ok++; this.stats.loaded++; }; im.onerror = () => { if (base) set.failed = true; this.stats.failed++; }; im.src = this.src(id, p); set.img[p] = im; };
    SPRITE_POSES.forEach((p) => load(p, true));
    // optional poses the manifest lists (crash, grind, grab, crash-body, crash-board): fetched with the set, never waited
    // for: until one has loaded (or if it fails) the rider falls back to today's pose for that moment
    SPRITE_OPT.filter((p) => this.man.riders[id][p]).forEach((p) => load(p, false));
  },
  ready(id) { const s = this.sets.get(id); return !!(s && !s.failed && s.ok === SPRITE_POSES.length && this.man); },
  hasPose(id, pose) { const s = this.sets.get(id); return !!(s && s.loaded[pose]); },
  meta(id, pose) { return this.man.riders[id][pose]; },
  // the pose pre-scaled so 1 source px = k device px (bucketed in ~10 % steps)
  canvas(id, pose, k) {
    const s = this.sets.get(id); const b = Math.round(Math.log(k) / Math.log(1.1)); const key = pose + b; let c = s.cache[key]; if (c) return c;
    const kk = Math.pow(1.1, b); const im = s.img[pose]; c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.width * kk)); c.height = Math.max(1, Math.round(im.height * kk));
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height); c.kk = c.width / im.width; s.cache[key] = c; this.stats.scaled++;
    const keys = Object.keys(s.cache); if (keys.length > 9) delete s.cache[keys[0]];
    return c;
  },
  thumb(id) { return this.has(id) ? (SPRITE_CFG.base || 'art/riders/') + id + '/thumb.webp' : null; }
};
Sprites.init();
function riderSpriteLarge(rider) { // the neutral pose, large (rider confirmation)
  if (!rider || !Sprites.has(rider.id)) return null; const img = new Image(); img.alt = ''; img.decoding = 'async'; img.draggable = false; img.className = 'sprite';
  img.addEventListener('error', () => { if (img.parentNode) img.parentNode.replaceChild(riderPicture(rider, 360), img); }, { once: true }); img.src = Sprites.src(rider.id, 'neutral'); return img;
}
// a small full-body picture (the sprite's neutral thumb) where one fits better than the face photo; the photo otherwise
function riderThumb(rider, px) {
  const src = rider && Sprites.thumb(rider.id); if (!src) return riderPicture(rider, px);
  const img = new Image(); img.alt = ''; img.decoding = 'async'; img.draggable = false; img.className = 'thumb';
  img.addEventListener('error', () => { if (img.parentNode) img.parentNode.replaceChild(riderPicture(rider, px), img); }, { once: true });
  img.src = src; return img;
}
function riderPicture(rider, px) {
  if (!rider) { const d = el('div'); return d; }
  if (rider.photo) {
    const img = new Image(); img.alt = ''; img.decoding = 'async'; img.loading = 'lazy'; img.draggable = false;
    img.addEventListener('error', () => { if (img.parentNode) img.parentNode.replaceChild(portraitCanvas(rider, px), img); }, { once: true });
    img.src = rider.photo;
    return img;
  }
  return portraitCanvas(rider, px);
}
function heartPath(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.95);
  ctx.bezierCurveTo(x - s * 1.25, y + s * 0.15, x - s * 1.05, y - s * 0.95, x - s * 0.5, y - s * 0.95);
  ctx.bezierCurveTo(x - s * 0.15, y - s * 0.95, x, y - s * 0.65, x, y - s * 0.45);
  ctx.bezierCurveTo(x, y - s * 0.65, x + s * 0.15, y - s * 0.95, x + s * 0.5, y - s * 0.95);
  ctx.bezierCurveTo(x + s * 1.05, y - s * 0.95, x + s * 1.25, y + s * 0.15, x, y + s * 0.95);
  ctx.closePath();
}
