/* ======================================================================
 * Config (treated as editable input: validated, never trusted blindly)
 * ==================================================================== */
const CFG = (window.GAME_CONFIG && typeof window.GAME_CONFIG === 'object') ? window.GAME_CONFIG : {};
const isStr = (v) => typeof v === 'string';
const COLOR_RE = /^#[0-9a-fA-F]{3,8}$|^rgba?\([\d\s.,%]+\)$/;
const color = (v, d) => (isStr(v) && COLOR_RE.test(v.trim()) ? v.trim() : d);
const PHOTO_RE = /^(?:https:\/\/|data:image\/(?:png|jpe?g|webp|gif);|(?:\.\/)?[A-Za-z0-9_\-./]+\.(?:png|jpe?g|webp|gif|avif)$)/i;
const HAIR_STYLES = ['short', 'swept', 'slick', 'quiff', 'sidepart', 'buzz', 'bald', 'long', 'longwavy', 'wavy', 'ponytail', 'curlybun', 'mediumwavy', 'sideswept'];
const GLASSES = ['round', 'rect', 'thinround', 'thinrect', 'rimless'];
const BEARDS = ['full', 'short', 'stubble', 'moustache'];

const CTRL_RE = new RegExp('[\\u0000-\\u001f\\u007f-\\u009f\\u200b-\\u200f\\u2028-\\u202e\\u2066-\\u2069\\ufeff]', 'g');
function cleanText(s, max) {
  if (!isStr(s)) return '';
  return s.replace(CTRL_RE, '').replace(/\s+/g, ' ').trim().slice(0, max);
}

const ROSTER = [];
(Array.isArray(CFG.roster) ? CFG.roster : []).forEach((r) => {
  if (!r || !isStr(r.id) || !r.id || ROSTER.some((x) => x.id === r.id)) return;
  const L = (r.look && typeof r.look === 'object') ? r.look : {};
  ROSTER.push({
    id: r.id.slice(0, 64),
    name: cleanText(r.name, 48) || r.id,
    role: cleanText(r.role, 60),
    photo: isStr(r.photo) && PHOTO_RE.test(r.photo) && !r.photo.includes('..') ? r.photo : null,
    look: {
      skin: color(L.skin, '#f2c9a8'),
      hair: color(L.hair, '#3b2a20'),
      hairTips: color(L.hairTips, null),
      hairStyle: HAIR_STYLES.includes(L.hairStyle) ? L.hairStyle : 'short',
      glasses: GLASSES.includes(L.glasses) ? L.glasses : null,
      beard: BEARDS.includes(L.beard) ? L.beard : null,
      beardColor: color(L.beardColor, color(L.hair, '#3b2a20')),
      jacket: color(L.jacket, '#2e3a6e'),
      pants: color(L.pants, '#262449'),
      board: color(L.board, '#ffcf5a'),
      scarf: color(L.scarf, '#ff8a1f')
    }
  });
});
if (!ROSTER.length) ROSTER.push({ id: 'rider', name: 'Rider', role: '', photo: null, look: { skin: '#f2c9a8', hair: '#3b2a20', hairTips: null, hairStyle: 'short', glasses: null, beard: null, beardColor: '#3b2a20', jacket: '#2e3a6e', pants: '#262449', board: '#ffcf5a', scarf: '#ff8a1f' } });
const RIDER_BY_ID = Object.create(null); ROSTER.forEach((r) => { RIDER_BY_ID[r.id] = r; });

const CHARITIES = [];
(Array.isArray(CFG.charities) ? CFG.charities : []).forEach((c) => {
  if (!c || !isStr(c.id) || !c.id || CHARITIES.some((x) => x.id === c.id)) return;
  const icons = ['mountain', 'leaves', 'heart']; // [M3-Q] the card's picture (art/ui/icon-*.svg); by position when not given
  CHARITIES.push({ id: c.id.slice(0, 64), name: cleanText(c.name, 60) || c.id, blurb: cleanText(c.blurb, 160), color: color(c.color, '#ff8a1f'), icon: icons.includes(c.icon) ? c.icon : icons[CHARITIES.length % 3] });
});
if (!CHARITIES.length) CHARITIES.push({ id: 'charity', name: 'Our charity', blurb: '', color: '#ff8a1f', icon: 'heart' });
const CHARITY_BY_ID = Object.create(null); CHARITIES.forEach((c) => { CHARITY_BY_ID[c.id] = c; });

const DON = (CFG.donation && typeof CFG.donation === 'object') ? CFG.donation : {};
const DONATION = {
  pot: (typeof DON.pot === 'number' && Number.isFinite(DON.pot) && DON.pot >= 0) ? DON.pot : null,
  split: (Array.isArray(DON.split) ? DON.split : [50, 30, 20]).map(Number).filter((n) => Number.isFinite(n) && n >= 0).slice(0, 10),
  currency: cleanText(DON.currency, 8) || 'CHF'
};
if (!DONATION.split.length) DONATION.split = [50, 30, 20];

const STR_DEFAULTS = {
  title: 'MMG Charity Ride', tagline: 'Ride for a good cause this Christmas.', play: 'Play', leaderboard: 'Leaderboard',
  chooseRider: 'Choose your rider', confirmRider: 'Continue', chooseCharity: 'Ride for a cause', // [M3-Q] the mockup's words
  nickLabel: 'Leaderboard name', nickPlaceholder: 'Your name', startRide: 'Start riding',
  howTo: 'Hold Space to race, let go to jump. ← brakes (and cancels the jump). In the air: ← → flip, ↓ grab. Tab freezes, Esc pauses.',
  howToTouch: 'Hold the screen to race, let go to jump. Hold the brake button (bottom left) to slow down; in the air it flips, a tap grabs.',
  rideAgain: 'Ride again', changeRider: 'Change rider', back: 'Back', sharedBoard: 'Shared board', localBoard: 'This device only',
  donationTitle: 'Donation split', donationRule: 'Each player counts once with their best run. The charities of the top 3 players share the pot.',
  newRecord: 'New record!', personalBest: 'Personal best', footer: '',
  howToTitle: 'How to play', gaugeHint: 'Tricks fill the gauge under the multiplier: the higher it goes, the more every heart is worth.', heartsLevel: 'Hearts ×{n}', lvStamp: 'Hearts', lvStampMax: 'Max' // [M3-Q] [M3-N] [M3b] the level-up stamp's ribbon
};
const S = Object.assign({}, STR_DEFAULTS);
if (CFG.strings && typeof CFG.strings === 'object') for (const k in STR_DEFAULTS) if (isStr(CFG.strings[k])) S[k] = cleanText(CFG.strings[k], 300);
const LB_URL = isStr(CFG.leaderboardUrl) ? CFG.leaderboardUrl.trim().replace(/\/+$/, '') : '';
// Debug / testing switches (all off by default, see config.js)
const DBG = (CFG.debug && typeof CFG.debug === 'object') ? CFG.debug : {};
// one control scheme: tap = jump, hold in the air = backflip, quick tap in the air = grab
// touch devices see the touch wording (no arrow keys there)
const TOUCH = (() => { try { return window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(pointer: fine)').matches; } catch (e) { return false; } })();
const howTo = () => (TOUCH ? S.howToTouch : S.howTo);

/* ======================================================================
 * Utilities
 * ==================================================================== */
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
const wrapAng = (a) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function hash(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
function hexRgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join(''); const n = parseInt(h.slice(0, 6), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
const rgbStr = (c, a) => (a == null ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`);
const mixRgb = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
function shade(hex, f) { const c = hexRgb(hex); return rgbStr(f < 0 ? c.map((v) => v * (1 + f)) : c.map((v) => v + (255 - v) * f)); }
const fmt = (n) => Math.round(n).toLocaleString('en-US').replace(/,/g, '\u2009');
const now = () => performance.now();
const reduceMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
function lsGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { window.localStorage.setItem(k, v); return true; } catch (e) { return false; } }
function withTimeout(p, ms) { return new Promise((res) => { let done = false; const t = setTimeout(() => { if (!done) { done = true; res(null); } }, ms); Promise.resolve(p).then((v) => { if (!done) { done = true; clearTimeout(t); res(v); } }, () => { if (!done) { done = true; clearTimeout(t); res(null); } }); }); }
const $ = (id) => document.getElementById(id);
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function uuid() {
  try { if (window.crypto && crypto.randomUUID) return crypto.randomUUID(); } catch (e) { /* fall through */ }
  const b = new Uint8Array(16); try { crypto.getRandomValues(b); } catch (e) { for (let i = 0; i < 16; i++) b[i] = (Math.random() * 256) | 0; }
  b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/* ======================================================================
 * Sound: tiny WebAudio blips, created on first user gesture
 * ==================================================================== */
const Sound = {
  ctx: null, master: null, muted: lsGet('mmgride.mute') === '1',
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { this.ctx = new AC(); this.master = this.ctx.createGain(); this.master.gain.value = 0.32; this.master.connect(this.ctx.destination); } catch (e) { this.ctx = null; }
  },
  tone(f0, f1, dur, type, vol, delay) {
    if (this.muted || !this.ctx) return;
    try {
      const t = this.ctx.currentTime + (delay || 0); const o = this.ctx.createOscillator(); const g = this.ctx.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.4, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.03);
    } catch (e) { /* ignore */ }
  },
  noise(dur, vol, freq) {
    if (this.muted || !this.ctx) return;
    try {
      const c = this.ctx; const n = Math.max(1, (c.sampleRate * dur) | 0); const buf = c.createBuffer(1, n, c.sampleRate); const d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      const src = c.createBufferSource(); src.buffer = buf; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 900; f.Q.value = 0.8;
      const g = c.createGain(); g.gain.value = vol || 0.3; src.connect(f); f.connect(g); g.connect(this.master); src.start();
    } catch (e) { /* ignore */ }
  },
  jump() { this.tone(320, 640, 0.13, 'triangle', 0.32); },
  heart() { this.tone(988, 1318, 0.08, 'sine', 0.22); this.tone(1318, 1760, 0.12, 'sine', 0.16, 0.05); },
  land() { this.noise(0.12, 0.28, 700); },
  flip(n) { for (let i = 0; i <= n; i++) this.tone(523 * Math.pow(1.26, i), 523 * Math.pow(1.26, i) * 1.02, 0.12, 'triangle', 0.22, i * 0.07); },
  crash() { this.noise(0.5, 0.55, 260); this.tone(220, 55, 0.45, 'sawtooth', 0.16); },
  record() { [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, f, 0.18, 'triangle', 0.24, i * 0.09)); },
  click() { this.tone(660, 700, 0.05, 'sine', 0.12); },
  chain(n) { const f = 440 * Math.pow(2, Math.min(n, 14) / 12); this.tone(f, f * 1.06, 0.07, 'triangle', 0.13); },
  // [M3b] a hearts level up: three quick rising notes, a whole tone higher for each level (x2 starts on C5, x5 on G#5)
  levelUp(lv) { const f = 523 * Math.pow(2, (Math.max(2, Math.min(5, lv)) - 2) * 2 / 12); [1, 1.26, 1.5].forEach((k, i) => this.tone(f * k, f * k * 1.03, i === 2 ? 0.2 : 0.09, 'triangle', 0.2, i * 0.07)); },
  whoosh() { if (this.muted || !this.ctx) return; try { const c = this.ctx; const n = (c.sampleRate * 0.9) | 0; const buf = c.createBuffer(1, n, c.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n); const src = c.createBufferSource(); src.buffer = buf; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(300, c.currentTime); f.frequency.exponentialRampToValueAtTime(2200, c.currentTime + 0.45); f.frequency.exponentialRampToValueAtTime(400, c.currentTime + 0.9); const g = c.createGain(); g.gain.value = 0.35; src.connect(f); f.connect(g); g.connect(this.master); src.start(); } catch (e) { /* ignore */ } },
  stage() { [659, 880, 1175].forEach((f, i) => this.tone(f, f, 0.35, 'sine', 0.18, i * 0.12)); [988, 1318].forEach((f, i) => this.tone(f, f, 0.5, 'triangle', 0.08, 0.36 + i * 0.12)); },
  bounce() { this.tone(180, 520, 0.18, 'sine', 0.3); },
  pickup() { [784, 988, 1318].forEach((f, i) => this.tone(f, f * 1.01, 0.1, 'square', 0.06, i * 0.06)); },
  shield() { this.tone(1200, 300, 0.4, 'sawtooth', 0.12); this.noise(0.25, 0.25, 2400); },
  thud() { this.noise(0.08, 0.2, 300); },
  rumble() { this.noise(1.2, 0.35, 120); this.tone(70, 50, 1.0, 'sawtooth', 0.12); },
  flag() { this.tone(880, 1320, 0.12, 'triangle', 0.14); },
  grab() { this.tone(700, 980, 0.09, 'square', 0.07); },
  crack() { this.noise(0.18, 0.3, 3200); this.tone(900, 300, 0.12, 'square', 0.05); },
  steam() { this.noise(0.6, 0.3, 1800); },
  smash() { this.noise(0.22, 0.45, 500); this.tone(160, 60, 0.2, 'square', 0.1); },
  upgrade() { [523, 784, 1046, 1568].forEach((f, i) => this.tone(f, f * 1.01, 0.12, 'triangle', 0.14, i * 0.06)); },
  upgradeEnd() { this.tone(660, 330, 0.25, 'sine', 0.1); },
  // (round 17) two continuous channels instead of the old speed-only wind: the board on the snow (only while the board
  // touches snow: grounded, in the loop, on a snowy span) and the grind (only while on a rail, bench, deck, cable or rope).
  // Both follow their target with a 20 ms time constant (95 % in ~60 ms, no click); the air, a crash, a pause and the
  // review freeze are silent. `levels` mirrors what the engine commands (the debug hook and the tests read it)
  ride: null, levels: { ride: 0, grind: 0, rideT: 0, grindT: 0, brake: 0, brakeT: 0, t: 0 }, // (round 21) a third channel: the brake's scrape
  channel(freq, q, type) {
    const c = this.ctx; const n = c.sampleRate * 2; const buf = c.createBuffer(1, n, c.sampleRate); const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = c.createBiquadFilter(); f.type = type || 'bandpass'; f.Q.value = q; f.frequency.value = freq;
    const g = c.createGain(); g.gain.value = 0; src.connect(f); f.connect(g); g.connect(this.master); src.start();
    return { f, g };
  },
  rideUpdate(rideSpeed, grindSpeed, brakeAmt) {
    const L = this.levels; const now = performance.now() / 1000; const dt = L.t ? Math.min(0.25, now - L.t) : 0; L.t = now;
    const k = 1 - Math.exp(-dt / 0.02);
    L.rideT = this.muted ? 0 : clamp((rideSpeed - 280) / 900, 0, 1) ** 2 * 0.16;
    L.grindT = this.muted ? 0 : (grindSpeed > 0 ? 0.05 + 0.05 * clamp(grindSpeed / 1500, 0, 1) : 0);
    L.brakeT = this.muted ? 0 : clamp(brakeAmt || 0, 0, 1) * 0.12; L.brake += (L.brakeT - L.brake) * k; if (L.brake < 1e-4) L.brake = L.brakeT ? L.brake : 0;
    L.ride += (L.rideT - L.ride) * k; L.grind += (L.grindT - L.grind) * k; if (L.ride < 1e-4) L.ride = L.rideT ? L.ride : 0; if (L.grind < 1e-4) L.grind = L.grindT ? L.grind : 0;
    if (!this.ctx) return;
    try {
      if (!this.ride) { this.ride = this.channel(400, 0.7); this.grindCh = this.channel(2600, 4); this.brakeCh = this.channel(1800, 1.2); }
      const t = this.ctx.currentTime;
      this.ride.g.gain.setTargetAtTime(L.rideT, t, 0.02); this.ride.f.frequency.setTargetAtTime(260 + rideSpeed * 1.5, t, 0.05);
      this.brakeCh.g.gain.setTargetAtTime(L.brakeT, t, 0.03); this.brakeCh.f.frequency.setTargetAtTime(1400 + rideSpeed * 0.5, t, 0.05);
      this.grindCh.g.gain.setTargetAtTime(L.grindT, t, 0.02); this.grindCh.f.frequency.setTargetAtTime(2200 + grindSpeed * 0.6, t, 0.05);
    } catch (e) { /* ignore */ }
  },
  setMuted(m) { this.muted = m; lsSet('mmgride.mute', m ? '1' : '0'); }
};
