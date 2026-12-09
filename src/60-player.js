/* ======================================================================
 * Rider: controls (tap = jump, hold in the air = backflip), physics, tricks, hazards, crashes,
 * autopilot (demo + debug) and the camera.
 * ==================================================================== */
// `canvas`/`ctx` point at the stage, except while the backdrop renders into its reduced-resolution buffer (see render)
const stage = $('stage'); let canvas = stage; let ctx = stage.getContext('2d'); const stageCtx = ctx;
let W = 0; let H = 0; let DPR = 1;
const App = {
  screen: 'title', prevScreen: 'title', riderIdx: 0, charityId: null, nick: cleanText(lsGet('mmgride.nick') || '', 24),
  paused: false, lastRun: null, startBiome: ''
};
// the start scene chosen on the menu (config chooseStartBiome); '' = the normal opening
const START_PICK = CFG.chooseStartBiome !== false;
if (START_PICK) { const sb = lsGet('mmgride.start') || ''; if (BIOME[sb]) App.startBiome = sb; }
// [M3-E] the scene the ride will start in: its art is asked for first, before anything of another scene (Art.prime)
const startScene = () => (BIOME[DBG.startBiome] ? DBG.startBiome : START_PICK && BIOME[App.startBiome] ? App.startBiome : BIOME_ORDER[0]);
Art.prime(startScene());
(function restoreLast() {
  try { const o = JSON.parse(lsGet('mmgride.last') || 'null'); if (o) { const i = ROSTER.findIndex((r) => r.id === o.rider); if (i >= 0) App.riderIdx = i; if (CHARITY_BY_ID[o.charity]) App.charityId = o.charity; } } catch (e) { /* ignore */ }
})();

let world = null; let R = null; let cam = null; let run = null; let demo = true;
const particles = []; const popups = [];
let shake = 0;
const Pilot = { down: false, brake: false, rot: 0, grab: false, plan: null, tapLeft: 0, holdUntil: null, target: null };
// human-like test bots: perception delay, limited look-ahead, timing jitter, occasional misjudgment
const HUMAN = {
  newcomer: { react: 0.40, jitter: 0.085, miss: 0.12, look: 1.05, tricks: 0, lines: 0.15 },
  skilled: { react: 0.22, jitter: 0.03, miss: 0.03, look: 1.5, tricks: 0.45, lines: 0.8 }
};
const humanProfile = () => (!demo && HUMAN[DBG.autopilot]) || null;
// debug.autopilot 'rails': only jumps onto rails, nothing else (tests: what a rail end does with no input)
const pilotOn = () => demo || DBG.autopilot === true || DBG.autopilot === 'safe' || DBG.autopilot === 'tapper' || DBG.autopilot === 'rails' || DBG.autopilot === 'braker' || DBG.autopilot === 'crawler' || !!HUMAN[DBG.autopilot];
const gauss = () => { let u = 0; let v = 0; while (u === 0) u = Math.random(); while (v === 0) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); };
const Ctl = { down: false, holdT: 0, origin: null, src: 'key', rot: 0 };
const UPGRADES = {
  magnet: { name: 'Magnet', dur: 8, col: '#ff6b6b', blurb: 'hearts fly to you' },
  shield: { name: 'Shield', dur: 6, col: '#7fd8ff', blurb: 'obstacles shatter, bad landings are saved (not holes)' }
};

function newRider(x, y, look) {
  const scarf = []; for (let i = 0; i < 13; i++) scarf.push({ x: x - i * 6, y: y - 50, px: x - i * 6, py: y - 50 });
  return {
    x, y, px: x, py: y, vx: PHYS.vStart, vy: 0, s: PHYS.vStart, preS: PHYS.vStart, ang: 0, pang: 0, angV: 0,
    grounded: true, att: null, crashed: false, crashT: 0, crashKind: '', rot: 0, airT: 0, coyote: 0, buffer: 0,
    squash: 0, squashV: 0, look, scarf, board: null, cx: 0, cy: 0, cvx: 0, cvy: 0, cang: 0, cav: 0, sprayT: 0,
    grabT: 0, airGrabs: 0, trail: [], up: null, overGap: null, hop: 0, inv: 0, iceG: null, y0: y, yTop: y, frame: null, frameT: -1
  };
}
function resetWorld(look, isDemo) {
  const menuPick = !isDemo && !BIOME[DBG.startBiome] && START_PICK && BIOME[App.startBiome];
  const demoFirst = startScene(); // [M3-E] the menus' (unseen) demo world is the scene the ride will start in, so its art is the art asked for first
  const first = isDemo ? demoFirst : BIOME[DBG.startBiome] ? DBG.startBiome : menuPick ? App.startBiome : BIOME_ORDER[0];
  world = new World(!isDemo && Number(DBG.seed) > 0 ? Number(DBG.seed) | 0 : (Math.random() * 1e9) | 0, 0, first, !!menuPick);
  world.gen(6500);
  R = newRider(0, world.ground(0), look);
  R.ang = Math.atan(world.slope(0));
  const keep = cam ? cam.spdF : 0;
  cam = { x: 0, y: 0, s: 1, px: 0, py: 0, ps: 1, ready: false, spdF: keep, sx: 0, trackX: 0 };
  Backdrop.reset(0, world.seed); // [M3b] the backdrop's layers start where the seed puts them, not where the menus left them
  particles.length = 0; popups.length = 0; demo = !!isDemo;
  run = {
    t: 0, startX: 0, maxX: 0, hearts: 0, heartPts: 0, tricks: 0, distPts: 0, lastM: 0, flipsTotal: 0, score: 0, metres: 0,
    recordBest: 0, recordName: '', celebrated: false, pbShown: false, myBest: 0, over: false,
    seg: world.segAt(0), biomesDone: 0, chain: { pts: 0, n: 0, items: [], g: 0, cats: new Set() }, chainShowT: 0, callout: null,
    lv: 1, gauge: 0, gaugeT: 0, // [M3-N] the hearts multiplier and its gauge
    flags: [], lastControlT: 0,
    stats: { biomes: [first], biomeT: { [first]: 0 }, connectors: [], loops: 0, banks: 0, banked: 0, chainsLost: 0, flagsPassed: 0, nearMisses: 0,
      flips: 0, grabs: 0, grabFlips: 0, grinds: 0, grindKinds: {}, iceBreaks: 0, iceRuns: 0, steamLifts: 0, kickers: 0, cliffDrops: 0, gapsCleared: {}, smashes: 0,
      upgrades: {}, effects: { magnet: 0, shield: 0 },
      unfair: [], boosts: 0, hazardsMet: 0, hazardsPassed: 0, bigAirs: 0, bestAir: 0, firstLoopT: null,
      hops: {}, hopsBest: {}, geysers: 0, geyserRise: 0, springRise: 0, geyserChain: 0, structs: {}, ropeSprings: 0, chalSeen: {},
      lvT: [0, 0, 0, 0, 0], lvMax: 1, heartsAt: [0, 0, 0, 0, 0] } // [M3-N] time and hearts per multiplier level
  };
  Ctl.down = false; Ctl.holdT = 0; Ctl.origin = null; Ctl.rot = 0; Pilot.rot = 0; Pilot.grab = false; Pilot.brake = false; Ctl.cancel = false; Ctl.brakeWas = false;
  Pilot.down = false; Pilot.plan = null; Pilot.tapLeft = 0; Pilot.holdUntil = null; Pilot.target = null;
}
const gNow = () => G0;
const BRAKE = { k: 0.6, rate: 3.2, refMin: 0.95 }; // (round 21) the brake: to 60 % of the cruise speed (taken as at least 95 % of the soft cap), ~95 % of the way in 1 s (e^-3.2)
const biomeMult = () => Math.min(4, 1 + 0.25 * (run ? run.biomesDone : 0));
const multText = (m) => '×' + (Math.round(m * 100) / 100);
const upKind = () => (R && R.up ? R.up.kind : null);

/* ---------------- combo chain ---------------- */
// [M3-N] addChain(pts, label, cat): cat names the kind of trick (one string or a list) for the hearts multiplier's gauge;
// items without one (Clean, Gap, Close call, Cliff drop, Thin ice, Smash, Deflect, Heart arc) score but never fill the gauge
function addChain(pts, label, cat) {
  if (demo || pts <= 0) return;
  const c = run.chain; c.pts += pts; c.n++; c.items.push(label); run.chainShowT = 0;
  if (cat) { c.g += pts; if (typeof cat === 'string') c.cats.add(cat); else for (const k of cat) c.cats.add(k); }
  Sound.chain(c.n);
}
function clearChain(c) { c.pts = 0; c.n = 0; c.items.length = 0; c.g = 0; c.cats.clear(); }
function bankChain(x, y) {
  const c = run.chain; if (demo || c.pts <= 0) { clearChain(c); return; }
  const m = biomeMult(); const got = Math.round(c.pts * m);
  run.tricks += got; run.stats.banks++; run.stats.banked += got;
  popup('+' + fmt(got) + (m > 1 ? '  (' + c.pts + ' ' + multText(m) + ')' : ''), x + 30, y + 46, '#ffcf5a', 1.0);
  if (c.g > 0) gaugeAdd(c.g * (1 + GAUGE.vary * (Math.min(GAUGE.varyMax, c.cats.size) - 1))); // [M3-N] the chain's trick points before the scene multiplier, more for more different tricks
  clearChain(c);
}
function loseChain(reason, x, y) {
  const c = run.chain; if (c.pts > 0 && !demo) { run.stats.chainsLost++; popup(reason + ': chain lost', x, y - 96, '#ff9fb5'); if (c.g > 0) gaugeLose(); }
  clearChain(c);
}
/* [M3-N] the hearts multiplier: levels x1..x5; a heart is worth SCORE.heart x the level when it is taken. The gauge of the
   level fills with the trick points of every chain landed clean (before the scene multiplier; a chain of different tricks
   fills more); full = the next level, each level needs more. On the snow with nothing going on it drains (faster at higher
   levels); empty = one level down, the gauge restarting part-filled (never straight to x1). A lost chain costs gauge, not
   a level. A plain jump fills nothing (Clean and Gap are not tricks). The scene multiplier for tricks is unchanged. */
// need: gauge points from x1 to x2, x2 to x3, ...; drain: points per second on the snow at x1..x5 (tuned with the bots, see the
// balance tables of round 27: a newcomer stays near x1, a rider with a trick every few seconds holds x2-x3, only the
// trickster autopilot reaches x5, for a small share of the time). config heartsGauge overrides (tests and tuning only)
const GAUGE = Object.assign({ max: 5, need: [120, 200, 300, 420], drain: [4, 18, 35, 55, 80], vary: 0.35, varyMax: 4, dropFill: 0.5, lose: 0.25, idle: 0.6 }, (CFG.heartsGauge && typeof CFG.heartsGauge === 'object') ? CFG.heartsGauge : {});
const gaugeSize = (lv) => GAUGE.need[Math.min(lv, GAUGE.max - 1) - 1];
function gaugeAdd(p) {
  if (demo || !run || !(p > 0)) return; const st = run.stats; st.gaugeIn = (st.gaugeIn || 0) + p;
  run.gauge += p; run.gaugeT = run.t; let up = false;
  while (run.lv < GAUGE.max && run.gauge >= gaugeSize(run.lv)) { run.gauge -= gaugeSize(run.lv); run.lv++; up = true; }
  if (run.lv >= GAUGE.max) run.gauge = Math.min(run.gauge, gaugeSize(run.lv));
  if (run.lv > st.lvMax) st.lvMax = run.lv;
  if (up) { st.lvUps = (st.lvUps || 0) + 1; hudLevelUp(run.lv); }
  gaugeHintOnce();
}
function gaugeLose() { if (!run) return; run.gauge = Math.max(0, run.gauge - gaugeSize(run.lv) * GAUGE.lose); }
// the drain: only on the snow (not in the air, on a rail or in the loop) and after a short grace since the last fill
function gaugeStep(r, dt) {
  run.stats.lvT[run.lv - 1] += dt;
  if (!r.grounded || r.att || r.crashed || run.t - (run.gaugeT || 0) < GAUGE.idle) return;
  if (run.gauge <= 0 && run.lv === 1) return;
  run.gauge -= GAUGE.drain[run.lv - 1] * dt;
  if (run.gauge < 0) { if (run.lv > 1) { run.lv--; run.gauge = gaugeSize(run.lv) * GAUGE.dropFill; run.stats.lvDowns = (run.stats.lvDowns || 0) + 1; } else run.gauge = 0; }
}
const gaugeFill = () => (run ? clamp(run.gauge / gaugeSize(run.lv), 0, 1) : 0);
// a trick callout (since M3b in the upper middle of the screen): "Big Air Double Backflip Grab", under it "+180"
function callout(text, pts) {
  if (demo) return;
  const m = biomeMult();
  run.callout = { text, pts: Math.round(pts * m), m, t: 0 }; // [M3b] m: the scene's trick multiplier, already in pts (shown after them)
  if (/^Pro /.test(text)) run.stats.pro = (run.stats.pro || 0) + 1; // a hard-form challenge paid out
}

/* ---------------- controls ----------------
 * main button (Space / pointer): hold on the ground = racing tuck, release = jump (a brief press is a jump; buffer and
 * coyote time apply). In the air: a held pointer backflips and a quick pointer tap grabs (one-handed play); a held
 * Space waits and turns into the tuck on landing. Arrows in the air rotate back (Left) / forward (Right); ArrowDown
 * in the air grabs. */
function controlStep(r, dt) {
  // (round 22) one rule for players and autopilots: the main button held = race, released = jump (Version 23); the brake
  // held = slow down on the snow; a brake pressed during a hold ends the race and cancels that hold's jump
  const bot = pilotOn() && !r.crashed; const air = !r.grounded && !r.att && !r.crashed;
  const want = bot ? Pilot.down : Input.consume(); const brake = bot ? !!Pilot.brake : Input.lHeld;
  const bEdge = brake && !Ctl.brakeWas; Ctl.brakeWas = brake;
  const pressed = want && !Ctl.down; const released = !want && Ctl.down; Ctl.down = want;
  if (pressed) { Ctl.holdT = 0; Ctl.cancel = false; Ctl.src = bot ? 'key' : Input.src; Ctl.origin = (r.grounded || r.att) ? 'ground' : 'air'; onPress(r); }
  else if (want) Ctl.holdT += dt;
  if (want && bEdge && (r.grounded || r.att) && !(r.att && r.att.p.mode === 'loop')) Ctl.cancel = true; // the brake ends the race: no jump on this release
  if (released) { if (!Ctl.cancel) onRelease(r); Ctl.cancel = false; }
  if (bot) Ctl.rot = Pilot.rot;
  else { // a rotation only from a press made in the air (ArrowLeft / A / the brake button back, ArrowRight / D forwards)
    if (!air) { Ctl.armL = false; Ctl.armR = false; Ctl.lE = Input.lEdge; Ctl.rE = Input.rEdge; Ctl.tapL = 0; Ctl.tapR = 0; }
    else {
      if (Input.lEdge !== Ctl.lE) { Ctl.lE = Input.lEdge; Ctl.armL = true; Ctl.tapL = 2; }
      if (Input.rEdge !== Ctl.rE) { Ctl.rE = Input.rEdge; Ctl.armR = true; Ctl.tapR = 2; }
      if (!Input.lHeld && !(Ctl.tapL > 0)) Ctl.armL = false; if (!Input.rHeld && !(Ctl.tapR > 0)) Ctl.armR = false;
    }
    const rl = (Ctl.armL && Input.lHeld) || Ctl.tapL > 0; const rr = (Ctl.armR && Input.rHeld) || Ctl.tapR > 0; if (Ctl.tapL > 0) Ctl.tapL--; if (Ctl.tapR > 0) Ctl.tapR--;
    Ctl.rot = (rr ? 1 : 0) - (rl ? 1 : 0);
  }
  const g = bot ? (Pilot.grab ? (Pilot.grab = false, 1) : 0) : Input.grabs; if (!bot) Input.grabs = 0;
  if (g && !r.grounded && !r.att && !r.crashed) grab(r);
  // brake: only on the snow (not in the air, on a rail, a cable, a structure's line or in the loop); it wins over the race
  r.brakeOn = brake && !r.crashed && r.grounded && !r.att;
  r.tuck = want && !Ctl.cancel && !r.brakeOn && !r.crashed && (r.grounded || (r.att && r.att.p.mode !== 'loop'));
}
function onPress(r) { // a press: the hold starts (the race); (round 26) in the loop a press does nothing, there is no tap at its top any more
  if (r.crashed) return; run.lastControlT = run.t;
}
function onRelease(r) { // the release: the jump (Version 23)
  if (r.crashed || (r.att && r.att.p.mode === 'loop')) return;
  if (r.grounded || r.att || r.coyote > 0) { if (!r.grounded && !r.att) r.s = Math.hypot(r.vx, r.vy); jump(r, PHYS.jumpV); return; }
  // in the air: a brief press is remembered for a moment (a jump right on landing; not ArrowRight / D, a front flip there);
  // a quick touch or click made in the air is a grab
  if (Ctl.holdT < 0.25 && !(Ctl.src === 'keyR' && Ctl.origin === 'air')) r.buffer = PHYS.buffer;
  if (Ctl.src === 'ptr' && Ctl.origin === 'air' && Ctl.holdT < PHYS.tapT && r.rot < 0.8 && r.rotF < 0.8) grab(r);
}
function grab(r) {
  r.grabT = 0.5; r.airGrabs++; if (!demo) Sound.grab();
}
// a jump released in a marked take-off zone flies close to the arc the zone shows: the ramp evens out the speed
// (a tuck arc still needs the tuck: a slower rider is not helped up to it)
function zoneSpeed(x, sp) {
  const hs = world.hints;
  for (let i = 0; i < hs.length; i++) {
    const h = hs[i]; if (h.type !== 'launch' || !h.sp || x < h.x - h.sp * 0.08 || x > h.lipX + 8) continue;
    if ((h.tuck && sp < h.sp * 0.96) || Math.abs(sp - h.sp) > h.sp * 0.4) return sp;
    return h.sp + (sp - h.sp) * 0.15;
  }
  return sp;
}
function padAt(x) { const P = world.pads; for (let i = 0; i < P.length; i++) if (x >= P[i].x0 && x <= P[i].x1) return P[i]; return null; }
function upVec(a) { return [Math.sin(a), -Math.cos(a)]; }
function jump(r, jv) {
  let th; let sp;
  let spring = false; let pad = null; let sprHard = false;
  if (r.att) { r.att.p.at(r.att.s, TMP); th = TMP.a; sp = r.att.v; spring = !!r.att.p.spring && r.att.s > r.att.p.len * 0.6; sprHard = !!r.att.p.hard; if (spring) jv *= ROPE_SPRING; endAttach(r, 'jump'); } // the rope bridge's far end springs a jump up
  else if (r.grounded) { th = Math.atan(world.slope(r.x)); sp = zoneSpeed(r.x, r.s); pad = padAt(r.x); if (pad) jv *= pad.mul; } // a spring pad: the jump is stronger
  else if (r.lipTh != null && r.coyote > 0) { th = r.lipTh; sp = zoneSpeed(r.x - 6, r.lipS); } // coyote jump just off a lip: as if released on it
  else { th = Math.atan2(r.vy, r.vx) * 0.5; sp = Math.hypot(r.vx, r.vy); }
  const [ux, uy] = upVec(th); jv *= jumpScale(sp); // faster riders jump higher: the arc keeps its shape
  if (DBG.judgeLog) console.log('jump', JSON.stringify({ x: Math.round(r.x), s: Math.round(r.s), sp: Math.round(sp), g: r.grounded, c: r.coyote > 0 }));
  // wide, not high: a jump rises ~1.4 rider heights on its own; off a kicker lip the ramp adds to it, up to ~4
  r.vx = sp * Math.cos(th) + ux * jv * 0.6; r.vy = Math.max(-world.vyCap(r.x), sp * Math.sin(th) + uy * jv); // (round 20: the huge ramp's lip throws higher)
  r.preS = sp; r.lipTh = null; r.grounded = false; r.att = null; r.buffer = 0; r.coyote = 0; r.airT = 0; r.rot = 0; r.rotF = 0; r.y -= 1; r.y0 = r.y; r.yTop = r.y; r.jumped = true;
  r.squash = -0.18; r.squashV = 0; if (!demo) Sound.jump();
  if (pad && run) { run.stats.padJumps = (run.stats.padJumps || 0) + 1; const nm = pad.theme === 'crystal' ? 'Crystal spring' : 'Sandstone spring'; addChain(SCORE.pad, nm, 'spring'); callout(nm, SCORE.pad); }
  if (spring && run) { const hv = sprHard ? 2 : 1; r.springAir = true; run.stats.ropeSprings++; addChain(SCORE.spring * hv, hv > 1 ? 'Pro rope spring' : 'Rope spring', 'spring'); callout(hv > 1 ? 'Pro rope spring' : 'Rope spring', SCORE.spring * hv); }
  for (let i = 0; i < 6 + jv / 100; i++) spawn(r.x, r.y, (Math.random() - 0.5) * 160, -Math.random() * 120, 0.5, 2 + Math.random() * 2, 'snow');
}

/* ---------------- physics step ---------------- */
// a jump still counts just after leaving a lip (a short grace)
const coyoteT = () => PHYS.coyote;
function vMinNow() { return vMinAt(R.x) + Math.min(30, run.t * 0.3); }
function step(dt) {
  const r = R; const w = world;
  r.px = r.x; r.py = r.y; r.pang = r.ang;
  run.t += dt;
  if (pilotOn() && !r.crashed) pilotStep(r, w, dt);
  controlStep(r, dt);
  r.inv = Math.max(0, r.inv - dt); r.grabT = Math.max(0, r.grabT - dt);
  if (r.up) { r.up.t -= dt; if (r.up.t <= 0) { r.up = null; if (!demo) Sound.upgradeEnd(); } }

  if (r.crashed) { crashStep(r, dt); updateScarf(r, dt); updateCamera(dt); updateParticles(dt); return; }

  r.buffer = Math.max(0, r.buffer - dt);
  if (r.att) attStep(r, dt);
  else if (r.grounded) groundStep(r, dt);
  else airStep(r, dt, Ctl.down);

  if (!r.crashed) hazards(r, w, dt);
  if (!demo) gaugeStep(r, dt); // [M3-N]
  collect(r, w); gatesStep(r, w); offSlope(r, w, dt);
  if (r.x > run.maxX) run.maxX = r.x;
  // biome tracking
  const seg = w.segAt(r.x);
  if (seg !== run.seg) enterBiome(seg);
  // distance scoring
  const m = Math.max(0, Math.floor((run.maxX - run.startX) / PX_PER_M));
  if (m > run.lastM) { run.distPts += m - run.lastM; run.lastM = m; }
  run.metres = m;
  run.score = run.distPts + run.heartPts + run.tricks;
  if (!demo) { checkRecord(); checkFlags(r); }
  fairness(r, w);
  // juice
  r.squashV += (-r.squash * 260 - r.squashV * 18) * dt; r.squash += r.squashV * dt;
  if ((r.grounded || r.att) && !r.crashed) {
    const sp = r.att ? r.att.v : r.s; r.sprayT += dt * (sp / 360);
    while (r.sprayT > 0.03) {
      r.sprayT -= 0.03; const a = r.ang; const ux = Math.sin(a); const uy = -Math.cos(a); const k = sp / 600;
      spawn(r.x - Math.cos(a) * 26 + ux * 2, r.y - Math.sin(a) * 26 + uy * 2, -Math.cos(a) * 80 * k - 40 * Math.cos(a) + ux * 70 * k + Math.random() * 40, -Math.sin(a) * 60 + uy * (60 + Math.random() * 140 * k), 0.45 + 0.2 * k, 1.5 + Math.random() * 2.5 * k, r.att && r.att.p.mode !== 'loop' ? 'spark' : 'snow');
    }
  }
  // board trail while tricking
  if (!r.grounded && !r.att && (Math.abs(r.angV) > 2 || r.grabT > 0) && ((run.t * 120) | 0) % 3 === 0) {
    const ca = Math.cos(r.ang); const sa = Math.sin(r.ang);
    r.trail.push({ x1: r.x - ca * 30, y1: r.y - sa * 30, x2: r.x + ca * 30, y2: r.y + sa * 30, life: 0.35 });
  }
  for (let i = r.trail.length - 1; i >= 0; i--) { r.trail[i].life -= dt; if (r.trail[i].life <= 0) r.trail.splice(i, 1); }
  if (r.trail.length > 40) r.trail.splice(0, r.trail.length - 40);
  run.chainShowT += dt; if (run.callout) { run.callout.t += dt; if (run.callout.t > 1.85) run.callout = null; } // [M3b] held 1.4 s, then up and out in 0.4 s
  updateScarf(r, dt); updateCamera(dt); updateParticles(dt);
  if (r.x > w.last().x - 5000) w.gen(r.x + 6500);
  if ((run.t * 120 | 0) % 240 === 0) w.prune(r.x - 2200);
}
function enterBiome(seg) {
  const prev = run.seg; run.seg = seg;
  if (seg.x0 > prev.x0) {
    run.biomesDone++;
    const st = run.stats; st.biomes.push(seg.id); if (st.biomeT[seg.id] == null) st.biomeT[seg.id] = Math.round(run.t * 10) / 10;
    const con = world.cons.find((c) => Math.abs(c.x - seg.x0) < 1); if (con) st.connectors.push(con.type + ':' + con.from + '>' + con.to);
  }
  if (demo) return;
  banner(BIOME[seg.id].name, 'Tricks ' + multText(biomeMult()));
  Sound.stage();
}
function groundStep(r, dt) {
  const w = world; r.lastGX = r.x; // (round 19) where the rider last touched the snow: a ramp flight is measured from it
  if (r.buffer > 0) { jump(r, PHYS.jumpV); return; }
  const m = w.slope(r.x); const th = Math.atan(m); const g = gNow();
  // the racing tuck: a little more push, less drag and up to +12 % over the soft cap while held (decays after release)
  const cap = softCapAt(r.x) * (r.tuck ? PHYS.tuckCap : 1);
  let a = g * Math.sin(th) * PHYS.slopeK - PHYS.kDrag * (r.tuck ? 0.75 : 1) * r.s * r.s - (r.s > cap ? (r.s - cap) * PHYS.capPull : 0);
  if (r.tuck && r.s < cap) a += PHYS.tuckAcc;
  const vm = vMinNow(); if (r.s < vm && !r.brakeOn && !r.recoverTo) a += (vm - r.s) * 1.6;
  // (round 21) the brake: the rider carves across the slope and slows to BRAKE.k of the cruise speed (the speed held before
  // braking, within the floor and the soft cap) in about 1 s, and stays there while held; let go, the speed comes back to
  // that cruise speed in about 1 s. A speed strip still wins (it brings a braking rider up to speed before a hole)
  if (r.cruise == null) r.cruise = r.s;
  if (r.brakeOn) { if (r.brakeRef == null) r.brakeRef = clamp(Math.max(r.cruise, softCapAt(r.x) * BRAKE.refMin), vm, softCapAt(r.x)); const tgt = r.brakeRef * BRAKE.k; r.brakeAmt = clamp((r.s - tgt) / Math.max(1, r.brakeRef - tgt), 0.25, 1); r.s += (tgt - r.s) * Math.min(1, dt * BRAKE.rate); r.recoverTo = r.brakeRef; r.recoverT = 0; a = 0; }
  else { r.brakeRef = null; r.brakeAmt = 0; if (r.recoverTo) { r.recoverT += dt; if (r.s < r.recoverTo - 4 && r.recoverT < 1.6) { r.s += (r.recoverTo - r.s) * Math.min(1, dt * BRAKE.rate); if (a < 0) a = 0; } else r.recoverTo = null; } }
  r.s = clamp(r.s + a * dt, 120, Math.min(PHYS.vMax - 40, softCapAt(r.x) * PHYS.tuckCap + 60)); // the level is spaced for at most this (ctx().v)
  if (!r.brakeOn && !r.recoverTo) r.cruise += (r.s - r.cruise) * Math.min(1, dt * 2);
  if (r.brakeOn && !demo && Math.random() < 0.8) { const ca = Math.cos(th); const sa = Math.sin(th); spawn(r.x + ca * 26, r.y - 2 + sa * 26, 120 + Math.random() * 220 + r.s * 0.15, -120 - Math.random() * 220, 0.5, 2 + Math.random() * 3.5, 'snow'); } // the spray off the board's edge
  for (let i = 0; i < w.boosts.length; i++) { const b = w.boosts[i]; if (r.x >= b.x0 && r.x <= b.x1) { if (!b.hit) { b.hit = true; run.stats.boosts++; } r.s = b.exact ? b.v : Math.max(r.s, b.v); if (Math.random() < 0.5) spawn(r.x - 20, r.y - 4, -200, -60 - Math.random() * 60, 0.4, 2.5, 'spark'); } }
  const vx = r.s * Math.cos(th); const vy = r.s * Math.sin(th);
  const nx = r.x + vx * dt;
  for (let i = 0; i < w.paths.length; i++) { const p = w.paths[i]; if (p.mode === 'loop' && !p.used && r.x <= p.entryX && nx > p.entryX) { attach(r, p, 0, r.s); return; } }
  const gy = w.ground(nx);
  if (!Number.isFinite(gy)) { takeoff(r, vx, vy, nx, r.y + vy * dt); return; }
  const yb = r.y + vy * dt + 0.5 * g * dt * dt;
  // the board holds the snow over gentle convex breaks (at these speeds any bump would otherwise throw the rider just
  // before a hazard); lips, kickers and step-downs end the ground and still launch
  if (gy > yb + 1.6) { takeoff(r, vx, vy, nx, r.y + vy * dt); return; }
  r.x = nx; r.y = gy; r.vx = vx; r.vy = vy;
  const target = Math.atan(w.slope(nx)); r.ang += wrapAng(target - r.ang) * Math.min(1, dt * 30);
  r.coyote = coyoteT();
}
function takeoff(r, vx, vy, x, y) {
  if (run && world.slope(r.x) < -0.25) run.stats.kickers++;
  // no free launches: leaving the snow without a jump (a lip, a kicker, an edge) keeps the speed but never goes upwards
  r.lipTh = Math.atan2(vy, vx); r.lipS = Math.hypot(vx, vy); // for a jump released within the coyote time
  if (vy < 0) { const sp = Math.hypot(vx, vy); vy = 0; vx = sp; }
  r.preS = Math.hypot(vx, vy); r.grounded = false; r.vx = vx; r.vy = vy; r.x = x; r.y = y; r.airT = 0; r.rot = 0; r.rotF = 0; r.coyote = coyoteT(); r.y0 = y; r.yTop = y; r.jumped = false;
}
function airStep(r, dt, holding) {
  const w = world; const g = gNow();
  r.coyote = Math.max(0, r.coyote - dt);
  if (r.buffer > 0 && r.coyote > 0) { r.s = Math.hypot(r.vx, r.vy); jump(r, PHYS.jumpV); return; }
  r.airT += dt; if (r.airT < dt * 1.5) r.glide = !!(w.ramps && w.ramps.some((q) => q.glide && Math.abs((r.lastGX || 0) - q.lipX) < 160)); // (round 23) a big-jump flight glides
  const ox = r.x; const oy = r.y;
  if (r.glide) r.vy = glideVy(r.vy, dt); else r.vy += g * dt; r.x += r.vx * dt; r.y += r.vy * dt;
  // rotation: ArrowLeft / a held pointer = backwards (backflip), ArrowRight = forwards (frontflip), eased in and out
  const want = Ctl.rot || (holding && Ctl.src === 'ptr' && Ctl.origin === 'air' && Ctl.holdT > PHYS.spinDelay ? -1 : 0); // (round 22: a touch or click held in the air spins backwards again, as in Version 23)
  const spinOK = want !== 0;
  if (want < 0) r.angV = Math.max(-PHYS.spinMax, r.angV - PHYS.spinAcc * dt);
  else if (want > 0) r.angV = Math.min(PHYS.spinMax, r.angV + PHYS.spinAcc * dt);
  else r.angV *= Math.exp(-14 * dt);
  r.ang += r.angV * dt; if (r.angV < 0) r.rot += -r.angV * dt; else r.rotF += r.angV * dt;
  if (r.y < r.yTop) r.yTop = r.y;
  { const c = w.ry(r.x) - r.y; if (r.airT < 0.02) r.clr = 0; if (c > r.clr) r.clr = c; } // height above the slope below
  if (!r.jumped && run) { run.stats.freeRise = Math.max(run.stats.freeRise || 0, Math.round(r.y0 - r.yTop)); run.stats.freeAir = Math.max(run.stats.freeAir || 0, Math.round(r.airT * 100) / 100); }
  if (!spinOK) { // settle towards the slope below (steep landings after big air included); not while flipping
    const gyA = w.ground(r.x);
    const target = Number.isFinite(gyA) ? Math.atan(w.slope(r.x)) : Math.atan2(r.vy, r.vx) * 0.5;
    const diff = wrapAng(target - r.ang);
    // (after a finished flip too: a rotation that ends roughly upright settles onto a steep big-air landing)
    const spun = Math.max(r.rot, r.rotF);
    if ((Math.abs(diff) < (spun > 0.5 ? 1.7 : 0.95) || spun < 0.5) && Math.abs(r.angV) < 2) r.ang += clamp(diff, -2.1 * dt, 2.1 * dt);
  }
  const gap = w.inGap(r.x); if (gap) r.overGap = gap;
  for (let i = 0; i < w.paths.length; i++) {
    const p = w.paths[i];
    if (p.mode === 'loop') { if (!p.used && ox <= p.entryX && r.x > p.entryX && Math.abs(r.y - p.ye) < 40) { attach(r, p, 0, Math.hypot(r.vx, r.vy)); return; } continue; }
    if (r.vy <= 0 || r.x < p.bx0 + p.ox || r.x > p.bx1 + p.ox) continue;
    const y0 = p.yAtX(clamp(ox, p.bx0 + p.ox, p.bx1 + p.ox)); const y1 = p.yAtX(r.x);
    if (!(oy <= y0 + 4 && r.y >= y1)) continue;
    const s = p.sAtX(r.x); p.at(s, TMP);
    if (Math.abs(wrapAng(r.ang - TMP.a)) < 1.0) { catchPath(r, p, s); return; }
  }
  const gy = w.ground(r.x);
  if (Number.isFinite(gy)) {
    if (r.y >= gy) {
      const from = r.overGap;
      if (from && from.kind !== 'kick' && r.y > gy + PHYS.wallTol && ox <= from.x1 + 2) { r.y = gy; crash(r, from.kind === 'thinice' ? 'ice' : from.kind); return; } // hit the far wall
      land(r, gy);
    }
  } else if (gap && r.y > Math.max(gap.lipY, gap.landY) + gap.depth) crash(r, gap.kind === 'thinice' ? 'ice' : gap.kind);
}
function landingTricks(r, diff) {
  const back = Math.floor((r.rot + PHYS.landTol) / TAU); const front = Math.floor((r.rotF + PHYS.landTol) / TAU); const flips = back + front; const grabs = r.airGrabs;
  // [r35] one readable name for the whole air, as a rider would call it: "Big Air Double Backflip Grab", "Triple Backflip",
  // "Huge Air", "Double Grab" (it was the parts with their numbers: "Big air 1.2 s ↑2× + Backflip")
  let pts = 0; const times = (n) => (n <= 1 ? '' : (['', '', 'Double ', 'Triple ', 'Quad '][n] || n + '× '));
  if (grabs > 0) { pts += SCORE.grab * grabs; run.stats.grabs += grabs; }
  const flipNames = [];
  for (const [n, nm] of [[back, 'Backflip'], [front, 'Frontflip']]) {
    if (n <= 0) continue; pts += SCORE.flip * n * (n + 1) / 2; flipNames.push(times(n) + nm);
  }
  if (flips > 0) { run.flipsTotal += flips; run.stats.flips += flips; run.stats.frontflips = (run.stats.frontflips || 0) + front; if (!demo) Sound.flip(flips); }
  if (grabs > 0 && flips > 0) { pts += SCORE.grabFlip; run.stats.grabFlips++; }
  // big air: air time and height (above the take-off point) score, shown first in the callout
  const ht = Math.max(0, (r.y0 != null ? r.y0 : r.y) - (r.yTop != null ? r.yTop : r.y));
  if (r.airT >= 1.0) {
    const ap = Math.round(SCORE.airPerS * r.airT + SCORE.airPer100 * ht / 100); pts += ap;
    run.stats.bigAirs++; run.stats.bestAir = Math.max(run.stats.bestAir, Math.round(r.airT * 10) / 10);
  }
  if (pts > 0) {
    const air = r.airT >= 3 ? 'Monster Air' : r.airT >= 2 ? 'Huge Air' : r.airT >= 1 ? 'Big Air' : '';
    const grabName = grabs <= 0 ? '' : flipNames.length ? (grabs > 1 ? grabs + ' Grabs' : 'Grab') : times(grabs) + 'Grab';
    const name = [air, flipNames.join(' + '), grabName].filter(Boolean).join(' ');
    const cats = []; if (grabs > 0) cats.push('grab'); if (back > 0) cats.push('backflip'); if (front > 0) cats.push('frontflip'); if (r.airT >= 1.0) cats.push('air'); addChain(pts, name, cats); callout(name, pts); } // [M3-N] the kinds for the gauge
  if (Math.abs(diff) < PHYS.perfectTol && r.airT > 0.45) addChain(SCORE.perfect, 'Clean');
  r.airGrabs = 0;
  return flips;
}
function land(r, gy) {
  const w = world; const th = Math.atan(w.slope(r.x)); let diff = wrapAng(r.ang - th);
  if (Math.abs(diff) > PHYS.landTol) {
    if (upKind() !== 'shield') { r.y = gy; crash(r, 'land'); return; }
    // [r35] the shield also saves a trick landed off its feet: the rider is set upright, as a sloppy landing (the chain is
    // lost, flips that were completed still count); it keeps the shield for the rest of its time, as obstacles do
    diff = Math.sign(diff) * PHYS.landTol; run.stats.effects.shieldSaves = (run.stats.effects.shieldSaves || 0) + 1; run.stats.effects.shield++;
    if (!demo) { Sound.smash(); popup('Saved!', r.x, r.y - 70, '#7fd8ff'); shake = Math.max(shake, 3); }
  }
  const flips = landingTricks(r, diff);
  if (r.overGap && r.overGap.kind !== 'kick') { addChain(SCORE.gap, 'Gap'); const k = r.overGap.kind; run.stats.gapsCleared[k] = (run.stats.gapsCleared[k] || 0) + 1; }
  r.overGap = null;
  if (r.geyser) { r.geyser = false; run.stats.geyserRise = Math.max(run.stats.geyserRise, Math.round(r.y0 - r.yTop)); }
  rampLanding(r); // (round 19) the Alps huge ramp: landing past its line
  if (r.skiFrom) { const st = r.skiFrom; r.skiFrom = null; if (r.x >= st.k) { const b = SCORE.struct * (st.hard ? 2 : 1); const nm = (st.hard ? 'Pro ski jump' : 'Ski jump') + ' past K ' + Math.round((r.x - st.line[st.line.length - 1].x) / PX_PER_M) + ' m'; run.stats.structs.skiJump = (run.stats.structs.skiJump || 0) + 1; addChain(b, nm, 'struct'); callout(nm, b); } }
  if (r.springAir) { r.springAir = false; run.stats.springRise = Math.max(run.stats.springRise || 0, Math.round(r.y0 - r.yTop)); }
  const along = r.vx * Math.cos(th) + r.vy * Math.sin(th);
  const clean = Math.abs(diff) <= PHYS.sloppyTol; // a clean landing pushes you on
  r.s = clamp(Math.max(along, r.preS * 0.9) + flips * PHYS.flipBoost + (clean ? PHYS.landBoost * Math.min(1, 0.4 + r.airT) : 0), 150, Math.min(PHYS.vMax - 40, softCapAt(r.x) * PHYS.tuckCap + 40));
  if (clean && r.airT > 0.5 && !demo) for (let i = 0; i < 8; i++) spawn(r.x - 20, gy - 4, -260 - Math.random() * 200, -60 - Math.random() * 100, 0.4, 2.5, 'snow');
  const impact = clamp((r.vy * Math.cos(th) - r.vx * Math.sin(th)) / 900, 0, 1);
  r.squash = 0.12 + impact * 0.3; r.squashV = 0;
  r.glide = false; r.y = gy; r.grounded = true; r.ang = th; r.angV = 0; r.rot = 0; r.rotF = 0; r.airT = 0; r.grabT = 0; r.hopFrom = null; r.hopK = 0; // touching the snow ends a hop chain
  if (Math.abs(diff) > PHYS.sloppyTol) loseChain('Sloppy landing', r.x, r.y); else bankChain(r.x, r.y);
  if (!demo) Sound.land();
  for (let i = 0; i < 10 + impact * 14; i++) spawn(r.x + (Math.random() - 0.5) * 40, gy, (Math.random() - 0.5) * 300 + r.vx * 0.2, -Math.random() * 220, 0.6, 2 + Math.random() * 3, 'snow');
  controlRegained(r);
}
function attach(r, p, s, v) {
  if (p.mode !== 'loop' && !p.bounce) v = Math.max(v, vMinAt(r.x) * 0.95); // (round 21) a braked rider takes a rail or a deck at no less than the speed it was built for
  r.att = { p, s, v, dist: 0, t0: run ? run.t : 0 }; p.used = true;
  r.grounded = false; r.angV = 0; r.coyote = 0;
  if (p.mode === 'loop') { if (run.stats.firstLoopT == null) run.stats.firstLoopT = Math.round(run.t * 10) / 10; if (!demo) Sound.whoosh(); }
}
const PATH_NAMES = { grGirder: 'Girder grind', grRope: 'Rope grind', grBalcony: 'Balcony grind', /* [M2-A] the grind hazards' tops */ deck: 'Deck grind', liftCable: 'Cable ride', roof: 'Rooftop ride', iceArch: 'Ice arch ride', inrun: 'In-run', shipDeck: 'Deck ride', walkway: 'Walkway ride', glassRoof: 'Glass roof ride', aqueduct: 'Aqueduct ride', track: 'Track grind', pipe: 'Pipe grind', iceDeck: 'Ice bridge ride', tube: 'Tube ride', wallFace: 'Wall ride', rope: 'Rope bridge', slopeRail: 'Rail grind', bench: 'Bench grind', railing: 'Rail grind', balustrade: 'Balustrade grind', mosaic: 'Mosaic grind', gunwale: 'Deck grind', log: 'Log ride', arch: 'Arch ride', rockbridge: 'Rock bridge', aurora: 'Aurora ride' };
function catchPath(r, p, s) {
  if (p.bounce) { bounceOff(r, p); return; } // (round 19) an awning throws the rider on
  landingTricks(r, 0);
  const sp = Math.max(Math.hypot(r.vx, r.vy) * 0.85, 320);
  r.overGap = null; r.skiFrom = null; attach(r, p, s, sp); r.rot = 0; r.rotF = 0; r.airT = 0; r.squash = 0.15; r.grabT = 0;
  hopCaught(r, p);
  if (!demo) Sound.land();
}
// (round 19) a bounce: the rider is thrown up and on at a set speed (so the next one in the row is reached), a chain like a hop
function bounceOff(r, p) {
  landingTricks(r, 0); const B = p.bounce; r.vy = -B.vy; r.vx = p.next ? clamp((p.next.x - r.x) / p.next.t, B.vx * 0.75, B.vx * 1.25) : clamp(r.vx, B.vx * 0.92, B.vx * 1.08); /* aimed at the next one's middle */ r.y = p.yAtX(r.x) - 2; r.airT = 0; r.rot = 0; r.rotF = 0; r.y0 = r.y; r.yTop = r.y; r.jumped = true; r.squash = 0.2;
  p.flexT = run ? run.t : 0; p.flexX = r.x; hopCaught(r, p); r.hopFrom = p.hop ? { g: p.hop.g, i: p.hop.i, jumped: true, k: r.hopK || 1 } : null; run.stats.bounces = (run.stats.bounces || 0) + 1;
  if (p.structEnd) { const E = p.structEnd; const b = SCORE.struct * (E.hard ? 2 : 1); run.stats.structs[E.id] = (run.stats.structs[E.id] || 0) + 1; addChain(b, E.name, 'struct'); callout(E.name, b); }
  if (!demo) { Sound.land(); for (let i = 0; i < 12; i++) spawn(r.x + (Math.random() - 0.5) * 50, r.y + 4, (Math.random() - 0.5) * 220, -Math.random() * 180, 0.6, 2 + Math.random() * 3, 'snow'); }
}
function attStep(r, dt) {
  const A = r.att; const p = A.p; const g = gNow();
  if (p.boost && A.v < p.boost) A.v = Math.min(p.boost, A.v + 1400 * dt); // (round 19) the ice tube's speed strip
  if (p.st && p.st.collapse && p.st.cx != null && p.st.cx > r.x - 6) { endAttach(r, 'end'); return; } // (round 19) the bridge fell away under the rider
  if (r.buffer > 0 && p.mode !== 'loop') { jump(r, PHYS.jumpV); return; }
  p.at(A.s, TMP);
  if (p.mode === 'loop') A.v = Math.max(PHYS.loopFloor, A.v + PHYS.loopG * g * TMP.ty * dt);
  else A.v = clamp(A.v + (g * TMP.ty * 0.5 - PHYS.kDrag * A.v * A.v) * dt, 300, Math.min(PHYS.vMax - 40, softCapAt(r.x) * PHYS.tuckCap + 40)); // rails obey the slope speed cap
  const ds = A.v * dt; A.s += ds; A.dist += ds;
  if (A.s >= p.len) { endAttach(r, 'end'); return; }
  p.at(A.s, TMP);
  r.x = TMP.x; r.y = TMP.y; r.ang = TMP.a;
  if (p.kind === 'rope') { const want = ROPE_DIP * Math.sin(Math.PI * A.s / p.len) * Math.min(1, A.dist / 160); p.dip += (want - p.dip) * Math.min(1, dt * 12); p.dipX = r.x; p.dipT = run.t; r.y += p.dip; } // the planks give under the rider
  r.vx = A.v * TMP.tx; r.vy = A.v * TMP.ty; r.s = A.v;
}
function endAttach(r, how) {
  const A = r.att; const p = A.p; r.att = null;
  if (p.mode === 'loop') {
    if (how === 'end') {
      addChain(SCORE.loop, 'Giant loop', 'loop'); run.stats.loops++; callout('Giant loop', SCORE.loop);
      r.grounded = true; r.s = A.v; r.y = world.ground(r.x) || r.y; r.ang = Math.atan(world.slope(r.x)); r.rot = 0; r.rotF = 0; r.airT = 0;
      bankChain(r.x, r.y); controlRegained(r);
    }
    return;
  }
  const m = Math.floor(A.dist / PX_PER_M);
  const pts = SCORE.grindBase + m * SCORE.grindPerM;
  addChain(pts, PATH_NAMES[p.kind] || 'Grind', 'grind'); run.stats.grinds++; run.stats.grindKinds[p.kind] = (run.stats.grindKinds[p.kind] || 0) + 1;
  callout(PATH_NAMES[p.kind] || 'Grind', pts);
  r.hopFrom = p.hop ? { g: p.hop.g, i: p.hop.i, jumped: how === 'jump', k: r.hopK || 1 } : null; // a hop chain goes on only by a jump off this one
  if (p.ledge && A.s >= p.len - 40 && A.dist > 120) { /* the high line ridden to its end (each piece of the broken hard one) */ const b = SCORE.ledge * (p.hard ? 2 : 1); run.stats.ledges = (run.stats.ledges || 0) + 1; addChain(b, p.hard ? 'Pro high line' : 'High line', 'struct'); callout(p.hard ? 'Pro high line' : 'High line', b + pts); }
  if (p.st) { if (r.lastSt === p.st) r.lastStN++; else { r.lastSt = p.st; r.lastStN = 1; } } // (round 19) pieces of one structure ridden in a row
  if (p.structEnd && A.s >= p.len - 40 && (p.st && p.st.kind === 'houses' ? r.lastStN >= 3 || A.dist > 60 : A.dist > 200)) { const E = p.structEnd; const b = SCORE.struct * (E.hard ? 2 : 1); run.stats.structs[E.id] = (run.stats.structs[E.id] || 0) + 1; addChain(b, E.name, 'struct'); callout(E.name, b + pts); } // (round 18) a structure ridden to its end
  if (p.ski) r.skiFrom = p.ski.st; // the ski jump's in-run: where the rider comes down is measured against the K-line
  if (how === 'end') {
    p.at(Math.min(A.s, p.len), TMP);
    r.vx = A.v * TMP.tx; r.vy = Math.max(0, A.v * TMP.ty); r.preS = A.v; // the end of a rail is a drop, never a launch
    if (p.spring) r.vy = -ROPE_POP; // the rope bridge flicks the rider off its far end (a small pop; a jump there is the spring launch)
    r.grounded = false; r.airT = 0; r.rot = 0; r.rotF = 0; r.coyote = coyoteT(); r.y0 = r.y; r.yTop = r.y; r.jumped = false;
  }
}
/* ---------------- hazards and signature mechanics ---------------- */
function smash(r, o, x, y) {
  o.smashed = true; run.stats.smashes++; run.stats.effects.shield++; addChain(SCORE.smash, 'Smash');
  if (!demo) { Sound.smash(); popup('Smash!', x, y - 50, '#ffb340'); shake = Math.max(shake, 5); }
  for (let i = 0; i < 26; i++) spawn(x, y, (Math.random() - 0.3) * 520, -Math.random() * 420, 0.8, 2 + Math.random() * 4, 'chunk');
}
const NATURAL_KINDS = new Set(['rock', 'boulder', 'lavarock', 'stump', 'iceblock', 'crystal']);
function obsHit(k, gy, px, py, pad) {
  if (NATURAL_KINDS.has(k.kind)) { // into the obstacle's own frame: rotated to the slope, sunk into the snow
    const th = -Math.atan(world.slope(k.x)); const dx = px - k.x; const dy = py - (gy + 9); const c = Math.cos(th); const sn = Math.sin(th);
    px = k.x + dx * c - dy * sn; py = gy + 9 + dx * sn + dy * c - 9;
  }
  const rx = k.w * 0.5 * PHYS.hitW; const top = gy - k.h * PHYS.hitH; // fair hitboxes: a share of the drawn size (PHYS.hitH / hitW)
  if (py < top - pad || py > gy + 6) return false;
  if (k.shape === 'rect') return Math.abs(px - k.x) < rx * (k.hitW || 0.95) + pad;
  if (k.shape === 'cone') { const f = (py - top) / (k.h * PHYS.hitH); return Math.abs(px - k.x) < rx * clamp(f, 0.15, 1) + pad; }
  if (k.shape === 'dome') { const dx = (px - k.x) / (rx * (k.hitW || 1) + pad); const dy = (gy - py) / (k.h * PHYS.hitH + pad); return dx * dx + dy * dy < 1; }
  const hh = k.h * PHYS.hitH; const cy = gy - hh * 0.5; const dx = (px - k.x) / (rx + pad); const dy = (py - cy) / (hh * 0.5 + pad); return dx * dx + dy * dy < 1;
}
function hazards(r, w, dt) {
  hz2Step(r, w, dt); // (round 19) the rolling ones move whether or not the rider is invulnerable
  if (r.inv > 0 || (r.att && r.att.p.mode === 'loop')) return;
  const shield = upKind() === 'shield'; // the shield: obstacles shatter on it (holes still need a jump)
  if (hz2Hit(r, w, shield)) return;
  const bx = r.x + Math.sin(r.ang) * 26; const by = r.y - Math.cos(r.ang) * 26;
  for (let i = 0; i < w.obs.length; i++) {
    const k = w.obs[i]; if (k.smashed || Math.abs(k.x - r.x) > 160) continue;
    const gy = w.ry(k.x); const cy = gy - k.h * 0.45; const rx = k.w * 0.5;
    const hit = (px, py, pad) => obsHit(k, gy, px, py, pad);
    if (!r.att && (hit(bx, by, 10) || hit(r.x, r.y - 4, 2))) { if (shield) { smash(r, k, k.x, cy); continue; } crash(r, k.kind); return; }
    if (!k.passed && r.x > k.x + rx) { k.passed = true; if (!r.grounded && r.y > gy - k.h - 70) { addChain(SCORE.nearMiss, 'Close call'); run.stats.nearMisses++; if (!demo) popup('Close call!', r.x, r.y - 60, '#bfe3ff'); } }
  }
  if (!r.grounded && !r.att) for (let i = 0; i < w.decor.length; i++) { const d = w.decor[i]; if (d.kind === 'cliffEdge' && !d.counted && r.x > d.x + 60 && r.x < d.x + 500) { d.counted = true; run.stats.cliffDrops++; addChain(SCORE.gap, 'Cliff drop'); } }
  // thin ice: breaks if you stay on it too long (too slow)
  const g = r.grounded ? w.gapAt(r.x) : null;
  if (g && g.kind === 'thinice' && g.covered) {
    g.t += dt; r.iceG = g;
    if (g.t > g.len / g.vNeed) { g.covered = false; g.broken = true; g.breakX = r.x; run.stats.iceBreaks++; if (!demo) { Sound.crack(); popup('Crack!', r.x, r.y - 60, '#cfe4ff'); } }
  } else if (r.iceG && r.x > r.iceG.x1 && r.iceG.covered) { run.stats.iceRuns++; addChain(SCORE.iceRun, 'Thin ice'); r.iceG = null; }
  // geysers on a rhythm: an eruption throws you sky-high (the plume catches a rider over the crater up to its top)
  for (let i = 0; i < w.vents.length; i++) {
    const v = w.vents[i]; if (Math.abs(r.x - v.x) > 55) continue;
    const ph = (run.t + v.phase) % v.period; const on = ph < v.on;
    if (on && !v.lifted && r.y > w.ry(v.x) - GEYSER.h && !r.att) {
      v.lifted = true; if (r.grounded) takeoff(r, r.vx, r.vy, r.x, r.y - 2); r.y0 = r.y; r.yTop = r.y; r.jumped = true; r.geyser = true; // the geyser's lift, not a free launch
      r.vy = Math.min(r.vy, -GEYSER.vy); r.vx = Math.max(r.vx, 420); r.airT = 0; r.coyote = 0; run.stats.steamLifts++; run.stats.geysers++;
      const k = run.t - (run.geyserT == null ? -9 : run.geyserT) < 3.4 ? (run.geyserK || 1) + 1 : 1; run.geyserK = k; run.geyserT = run.t; run.stats.geyserChain = Math.max(run.stats.geyserChain, k);
      const pts = SCORE.steam * k * (v.hard ? 2 : 1); const nm = (v.hard ? 'Pro geyser' : 'Geyser') + (k > 1 ? ' \u00d7' + k : v.hard ? '' : ' launch'); addChain(pts, nm, 'geyser'); callout(nm, pts);
      if (!demo) { Sound.steam(); shake = Math.max(shake, 4); }
      for (let q = 0; q < 16; q++) spawn(v.x + (Math.random() - 0.5) * 30, r.y, (Math.random() - 0.5) * 160, -300 - Math.random() * 400, 0.7, 3 + Math.random() * 3, 'snow');
    }
  }
}
// (round 18) time off the slope on a structure: on one of its pieces (or flying between or off them) three or more rider
// heights over the ground; the longest stretch per run is kept (stats.offSlope, s), and per structure (stats.offSlopeBy)
function offSlope(r, w, dt) {
  structStep(r, w, dt);
  if (r.crashed) return; const p = r.att ? r.att.p : null; if (p && p.st) r.offSt = p.st; else if (r.grounded || (p && !p.st)) r.offSt = null;
  const st = r.offSt; if (!st || w.ry(r.x) - r.y < 210) { r.offT = 0; return; }
  r.offT = (r.offT || 0) + dt; const S = run.stats; S.offSlope = Math.max(S.offSlope || 0, +r.offT.toFixed(2)); const B = S.offSlopeBy || (S.offSlopeBy = {}); B[st.id] = Math.max(B[st.id] || 0, +r.offT.toFixed(2));
}
// speed gates: passing a gate at or above its speed lights it; a run of lit gates scores more each, all of them a bonus
function gatesStep(r, w) {
  if (r.crashed) return; const G = w.gates;
  for (let i = 0; i < G.length; i++) {
    const q = G[i]; if (q.passed || r.x < q.x) continue; q.passed = true; const v = r.att ? r.att.v : r.grounded ? r.s : r.vx;
    if (v < q.need) { r.gateK = 0; q.missed = true; continue; }
    q.lit = true; const k = q.i === 0 || r.gateG !== q.g ? 1 : (r.gateK || 0) + 1; r.gateK = k; r.gateG = q.g; const st = run.stats; st.gates = (st.gates || 0) + 1; st.gatesBest = Math.max(st.gatesBest || 0, k);
    const nm = { aurora: 'Aurora gate', slalom: 'Slalom gate', garden: 'Garden gate' }[q.theme] || 'Gate'; const all = k === q.n; const pts = (SCORE.gate * k + (all ? SCORE.gatesAll : 0)) * (q.hard ? 2 : 1);
    const label = (q.hard ? 'Pro ' + nm.toLowerCase() : nm) + (all ? 's: all ' + q.n : ' \u00d7' + k); if (all) st.gatesAll = (st.gatesAll || 0) + 1;
    addChain(pts, label, 'gate'); callout(label, pts); if (!demo) Sound.chain(3 + k);
  }
}
// a hop chain (bench row, boats, the double flight): catching the next rideable of the group after a jump off the one
// before scores more each time; the whole row in one go adds a bonus
function hopCaught(r, p) {
  const h = p.hop; if (!h) { r.hopK = 0; return; }
  const f = r.hopFrom; r.hopFrom = null;
  if (f && f.g === h.g && h.i === f.i) { r.hopK = f.k; return; } // (round 19) the next house of the same stretch: the chain goes on
  if (f && f.g === h.g && f.jumped && h.i === f.i + 1) {
    const k = f.k + 1; r.hopK = k; const st = run.stats; st.hops[h.id] = (st.hops[h.id] || 0) + 1; st.hopsBest[h.id] = Math.max(st.hopsBest[h.id] || 0, k);
    const pts = (SCORE.hop * k + (h.i === h.n - 1 ? SCORE.hopAll : 0)) * (h.hard ? 2 : 1); /* the hard form pays double */ const name = h.name + ' \u00d7' + k + (h.i === h.n - 1 ? ' complete' : '');
    addChain(pts, name, 'hop'); callout(name, pts); if (!demo) Sound.chain(3 + k); // (round 17) the callout says it; no popup on the rider as well
  } else r.hopK = 1;
}
function collect(r, w) {
  const hx = r.x + Math.sin(r.ang) * 24; const hy = r.y - Math.cos(r.ang) * 24;
  const mag = upKind() === 'magnet';
  for (let i = 0; i < w.hearts.length; i++) {
    const h = w.hearts[i]; if (h.taken) continue;
    if (h.pull) { const dx = hx - h.px; const dy = hy - h.py; const dd = Math.hypot(dx, dy) || 1; const sp = 1500 * STEP; h.px += dx / dd * Math.min(sp, dd); h.py += dy / dd * Math.min(sp, dd); if (dd < 30) takeHeart(h, h.px, h.py); continue; }
    w.heartPos(h, TMP2);
    if (!h.counted && TMP2.x < r.x - 60) countHeart(h, TMP2, r, w);
    if (Math.abs(TMP2.x - hx) > (mag ? 340 : 50)) continue;
    const d = Math.hypot(TMP2.x - hx, TMP2.y - hy);
    if (d < 38) takeHeart(h, TMP2.x, TMP2.y);
    else if (mag && d < 320) { h.pull = true; h.px = TMP2.x; h.py = TMP2.y; run.stats.effects.magnet++; }
  }
  for (let i = 0; i < w.items.length; i++) {
    const it = w.items[i]; if (it.taken || Math.abs(it.x - hx) > 60) continue;
    if (Math.hypot(it.x - hx, it.y - hy) < 52) {
      it.taken = true; if (demo) continue;
      const U = UPGRADES[it.kind]; r.up = { kind: it.kind, t: U.dur, dur: U.dur };
      run.stats.upgrades[it.kind] = (run.stats.upgrades[it.kind] || 0) + 1;
      toast(U.name + ': ' + U.blurb); Sound.upgrade(); hudUpgrade(true);
      for (let k = 0; k < 20; k++) spawn(it.x, it.y, (Math.random() - 0.5) * 320, (Math.random() - 0.7) * 320, 0.8, 3, 'spark');
    }
  }
}
// the share of hearts that need a jump (arcs, rails, high arcs); every heart is counted once, taken or passed
function countHeart(h, pos, r, w) {
  if (demo || !run) return; h.counted = true; run.stats.heartsPassed = (run.stats.heartsPassed || 0) + 1;
  if (h.arc) { run.stats.arcPassed = (run.stats.arcPassed || 0) + 1; const SG = run.arcSeen || (run.arcSeen = {}); if (!SG[h.g]) { SG[h.g] = 1; run.stats.arcsSeen = (run.stats.arcsSeen || 0) + 1; } }
  const need = h.kind === 'path' || h.arc || (h.kind === 'abs' ? pos.y < w.ry(pos.x) - 75 : h.lift > 75); if (need) run.stats.heartsNeedJump = (run.stats.heartsNeedJump || 0) + 1;
}
function takeHeart(h, x, y) {
  if (!h.counted) countHeart(h, { x, y }, R, world);
  h.taken = true; if (demo) return;
  run.hearts++; run.heartPts += SCORE.heart * run.lv; run.stats.heartsAt[run.lv - 1]++; // [M3-N] worth the multiplier's level
  if (h.arc) { // a fully collected arc: a small bonus and a short callout
    const A = run.arcs || (run.arcs = {}); A[h.g] = (A[h.g] || 0) + 1; if (DBG.judgeLog) console.log('heart', JSON.stringify({ g: h.g, i: world.hearts.filter((q) => q.g === h.g).indexOf(h), x: Math.round(x), y: Math.round(y), rx: Math.round(R.x), ry: Math.round(R.y), gy: Math.round(world.ry(R.x)), air: !R.grounded, jumped: R.jumped })); run.stats.arcHearts = (run.stats.arcHearts || 0) + 1;
    if (A[h.g] === world.arcSize[h.g]) { run.stats.arcsFull = (run.stats.arcsFull || 0) + 1; addChain(SCORE.arc, 'Heart arc'); callout('Heart arc', SCORE.arc); }
  }
  Sound.heart(); heartPulse();
  for (let j = 0; j < 8; j++) spawn(x, y, (Math.random() - 0.5) * 220 + R.vx * 0.3, (Math.random() - 0.8) * 200, 0.5, 2.5, 'spark');
}
const OPEN_FALLS = ['canyon', 'crevasse', 'lava', 'stream', 'inlet', 'harbour', 'floe', 'jetty', 'deck', 'quay', 'steps', 'ice'];
function crash(r, kind) {
  if (r.crashed) return;
  if (run) { const o = world.obs.filter((q) => Math.abs(q.x - r.x) < 200).sort((a, b) => Math.abs(a.x - r.x) - Math.abs(b.x - r.x))[0]; run.stats.crashInfo = { kind, t: +run.t.toFixed(2), x: Math.round(r.x), grounded: r.grounded, airT: +r.airT.toFixed(2), vx: Math.round(r.vx), vy: Math.round(r.vy), v: Math.round(r.s), sinceControl: +(run.t - run.lastControlT).toFixed(2), jumped: !!r.jumped, obs: o ? { dx: Math.round(o.x - r.x), h: Math.round(o.h), w: Math.round(o.w) } : null, pat: world.patX.filter((q) => q[0] <= r.x).slice(-3).map((q) => q[1]).join(' > ') }; } // (round 18) what happened, for the batch report
  loseChain('Crash', r.x, r.y); if (run) run.callout = null; // [r35] no trick name over the wipeout
  r.crashed = true; r.crashT = 0; r.crashKind = kind; r.att = null; r.skiFrom = null;
  r.cx = r.x; r.cy = r.y - 16; r.cvx = Math.max(r.vx * 0.6, 120); r.cvy = Math.min(r.vy, 0) - (OPEN_FALLS.includes(kind) ? 0 : 320); r.cang = r.ang; r.cav = -8 - Math.random() * 5;
  r.board = { x: r.x, y: r.y, vx: r.vx * 0.9 + 80, vy: -480, a: r.ang, av: 11 };
  if (!demo) { Sound.crash(); if (!reduceMotion.matches) shake = 14; }
  for (let i = 0; i < 44; i++) spawn(r.x, r.y - 10, (Math.random() - 0.5) * 520 + r.vx * 0.3, -Math.random() * 380, 1.0, 2 + Math.random() * 5, 'snow');
}
function crashStep(r, dt) {
  const w = world; r.crashT += dt; const g = gNow();
  r.cvy += g * dt; r.cx += r.cvx * dt; r.cy += r.cvy * dt; r.cang += r.cav * dt;
  const gy = w.ground(r.cx);
  if (Number.isFinite(gy) && r.cy > gy - 12 && r.cy < gy + 40) {
    r.cy = gy - 12;
    if (r.cvy > 120) { for (let i = 0; i < 10; i++) spawn(r.cx, gy, (Math.random() - 0.5) * 260, -Math.random() * 200, 0.6, 2 + Math.random() * 3, 'snow'); if (!demo) Sound.thud(); }
    r.cvy *= -0.35; r.cvx *= 0.8; if (Math.abs(r.cvy) < 60) r.cvy = 0;
    r.cav = -r.cvx / 14;
    if (Math.abs(r.cvx) < 30) { const th = Math.atan(w.slope(r.cx)); r.cang += wrapAng(th - Math.PI / 2 - r.cang) * Math.min(1, dt * 5); }
  }
  const b = r.board; b.vy += g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.av * dt;
  const by = w.ground(b.x); if (Number.isFinite(by) && b.y > by - 3 && b.y < by + 40) { b.y = by - 3; b.vy *= -0.3; b.vx *= 0.7; b.av *= 0.5; }
  r.x = r.cx; r.y = r.cy + 12; r.ang = r.cang;
  if (demo) { if (r.crashT > 1.6) resetWorld(R.look, true); return; }
  if (r.crashT > 1.35 && !run.over) { run.over = true; finishRun(); }
}
/* ---------------- first meeting with each hazard kind: a one-line hint (remembered per browser) ---------------- */
const GORGE_KINDS = ['crevasse', 'canyon', 'lava', 'stream', 'floe', 'jetty', 'deck', 'quay', 'steps', 'harbour', 'inlet'];
const HAZ_NAMES = { giantX: 'giant roller', giantC: 'giant roller', girder: 'girder', liftrope: 'lift rope', stalactite: 'icicles', mooringline: 'mooring line', icelintel: 'ice arch', lowbranch: 'branch', pergola: 'pergola', overhang: 'overhang', balcony: 'balcony', snowball: 'snowball', iceball: 'ice ball', barrel: 'barrel', rollinglog: 'rolling log', boulderRoll: 'boulder', lavabomb: 'lava bomb', jet: 'fountain jet', lavaspurt: 'lava spurt', bollard: 'bollard', rock: 'rock', boulder: 'boulder', lavarock: 'lava rock', stump: 'stump', iceblock: 'ice block', crystal: 'crystal', mooring: 'mooring post', planter: 'planter', statue: 'statue', fountain: 'fountain', topiary: 'hedge', branch: 'branch', icicles: 'icicles', crevasse: 'crevasse', canyon: 'canyon', lava: 'glowing crack', stream: 'stream', floe: 'gap between the floes', jetty: 'gap in the jetty', deck: 'gap to the boat', quay: 'gap in the quay', steps: 'steps' };
let seenKinds = null;
function firstMeetHint(h) {
  if (demo || !h.ref) return;
  if (!seenKinds) { try { seenKinds = JSON.parse(lsGet('mmgride.hazardsSeen') || '{}') || {}; } catch (e) { seenKinds = {}; } }
  const kind = h.ref.kind; const key = kind; if (seenKinds[key]) return;
  seenKinds[key] = 1; lsSet('mmgride.hazardsSeen', JSON.stringify(seenKinds));
  const n = HAZ_NAMES[kind] || kind;
  const txt = HZ2[kind] ? HZ2[kind].hint : kind === 'thinice' ? 'Snow bridge: jump across it, don\u2019t linger' : (TOUCH ? 'Tap to jump the ' : 'Press Space to jump the ') + n;
  run.stats.hints = (run.stats.hints || 0) + 1; showHint(txt);
}
// the first time a browser meets a scene's challenge: its one-line hint
function challengeHint(q) {
  if (demo || !run || !q.text) return; run.stats.chalSeen[q.id] = (run.stats.chalSeen[q.id] || 0) + 1;
  if (!seenKinds) { try { seenKinds = JSON.parse(lsGet('mmgride.hazardsSeen') || '{}') || {}; } catch (e) { seenKinds = {}; } }
  const key = 'ch:' + q.id; if (seenKinds[key]) return; seenKinds[key] = 1; lsSet('mmgride.hazardsSeen', JSON.stringify(seenKinds));
  run.stats.hints = (run.stats.hints || 0) + 1; showHint(q.text);
}
/* ---------------- fairness monitor (design check, logged in stats) ---------------- */
// how long before a hazard the input happens (a tap): obstacles ~0.28 s before the front edge, gorges at the lip
function actLead(h, v) {
  if (h.act === 'speed') return -1;
  if (h.type === 'obs') return v * 0.28;
  if (h.type === 'over') return 0; // (round 19) under an overhead piece: the rider must be down (not in the air) when he reaches it
  if (h.type === 'gap') return v * 0.06;
  return -1;
}
function unfair(h, why, lead) {
  const u = run.stats.unfair; if (u.length < 50) u.push({ pat: h.pat, type: h.type, why, lead: Math.round(lead * 100) / 100, x: Math.round(h.x), v: Math.round(R.s) });
}
function fairness(r, w) {
  if (r.crashed) return;
  if (w.tips.length) { const rv = cam.x + W / 2 / cam.s; for (let i = 0; i < w.tips.length; i++) { const q = w.tips[i]; if (q.shown || q.x > rv + 40) continue; q.shown = true; challengeHint(q); } }
  const v = Math.max(300, r.att ? r.att.v : r.grounded ? r.s : r.vx); // time to reach a hazard: horizontal speed in the air
  const right = cam.x + W / 2 / cam.s;
  for (let i = 0; i < w.hz.length; i++) { const h = w.hz[i]; if (h.x1 >= r.x) break; if (!h.passedR) { h.passedR = true; run.stats.hazardsPassed++; run.lastHzT = run.t; } }
  for (let i = 0; i < w.hz.length; i++) {
    const h = w.hz[i]; if (h.seen || h.x1 < r.x) continue;
    if ((h.roll && !h.roll.smashed ? Math.min(h.x, h.roll.x - h.roll.r) : h.x) - 20 > right) break; // (round 26: a rolling thing counts as met when the thing itself rolls into view)
    h.seen = true; run.stats.hazardsMet++; { const mb = run.stats.metBy || (run.stats.metBy = {}); const k = h.ref && h.ref.kind ? h.ref.kind : h.type === 'gap' ? 'gap:' + (h.pat || '').split('.').pop() : h.type; mb[k] = (mb[k] || 0) + 1; } firstMeetHint(h); // (round 23) what each run met, by kind
    if (h.paired) continue;
    const al = actLead(h, v); if (al < 0) continue;
    const lead = (h.x - al - r.x) / v;
    if (lead < 0.45) unfair(h, 'visible late', lead);
  }
}
function controlRegained(r) {
  run.lastControlT = run.t;
  const v = Math.max(300, r.s); const w = world;
  for (let i = 0; i < w.hz.length; i++) {
    const h = w.hz[i]; if (h.x1 < r.x || h.landChecked || h.paired) continue;
    if (h.x - r.x > v * 2) break;
    const al = actLead(h, v); if (al < 0) continue;
    const lead = (h.x - al - r.x) / v; h.landChecked = true;
    if (lead < 0.3) unfair(h, 'landing too close', lead);
    break;
  }
}

/* ---------------- autopilot (demo + debug) ---------------- */
function predictLanding(r) {
  let x = r.x; let y = r.y; let vx = r.vx; let vy = r.vy; const dt = 1 / 60;
  for (let t = 0; t < 3.5; t += dt) {
    const oy = y; vy += G0 * dt; x += vx * dt; y += vy * dt; const gy = world.ground(x); if (Number.isFinite(gy) && y >= gy) return t;
    for (let i = 0; i < world.paths.length; i++) { const p = world.paths[i]; if (p.mode === 'loop' || vy <= 0) continue; const py = p.yAtX(x); if (Number.isFinite(py) && oy <= py && y >= py) return t; }
  }
  return null;
}
// simulate a jump from the current spot with jump speed jv; returns { path, x } where it comes down
function simJump(r, jv) {
  let th; let sp;
  if (r.att) { r.att.p.at(r.att.s, TMP); th = TMP.a; sp = r.att.v; } else { th = Math.atan(world.slope(r.x)); sp = zoneSpeed(r.x, r.s); const pd = padAt(r.x); if (pd) jv *= pd.mul; }
  jv *= jumpScale(sp); let vx = sp * Math.cos(th) + Math.sin(th) * jv * 0.6; let vy = Math.max(-world.vyCap(r.x), sp * Math.sin(th) - Math.cos(th) * jv); let x = r.x; let y = r.y - 1; const dt = 1 / 60;
  for (let t = 0; t < 3; t += dt) {
    const ox = x; const oy = y; vy += G0 * dt; x += vx * dt; y += vy * dt;
    if (vy > 0) for (let i = 0; i < world.paths.length; i++) { const p = world.paths[i]; if (p.mode === 'loop' || (r.att && r.att.p === p) || x < p.bx0 + p.ox || x > p.bx1 + p.ox) continue; const y0 = p.yAtX(clamp(ox, p.bx0 + p.ox, p.bx1 + p.ox)); const y1 = p.yAtX(x); if (oy <= y0 + 4 && y >= y1) return { path: p, x, t }; }
    const gy = world.ground(x); if (Number.isFinite(gy) && y >= gy) return { path: null, x, t };
  }
  return { path: null, x, t: 3 };
}
function perceive(h, r, v, HP) {
  if (!h.hb && h.x - r.x < HP.look * v && h.x - 20 < cam.x + W / 2 / cam.s) { const miss = Math.random() < HP.miss * (h.ref && HZ2[h.ref.kind] ? 2 : 1); /* (round 19) the new kinds (moving, timed, overhead) are misread twice as often */ h.hb = { t: run.t, jit: gauss() * HP.jitter, jit2: gauss() * HP.jitter, miss, mo: miss ? (Math.random() < 0.5 ? -1 : 1) * (0.2 + Math.random() * 0.15) : 0 }; run.stats.humanMisses = (run.stats.humanMisses || 0) + (miss ? 1 : 0); }
}
// judging an arc: try release points before the lip (at the speed the rider will have there, tucked) and take the
// one whose jump passes through most of the arc's hearts
function judgeArc(r, hint, v, maxK) {
  const w = world; const hearts = w.hearts.filter((h) => h.g === hint.g && !h.taken); if (!hearts.length) return hint.x - v * 0.02 - 4;
  const pos = hearts.map((h) => w.heartPos(h, { x: 0, y: 0 })).map((q) => ({ x: q.x, y: q.y }));
  let best = hint.x - v * 0.02 - 4; let bestN = -1; const ns = [];
  for (let k = 0; k <= (maxK == null ? 20 : maxK); k++) {
    const xr = (hint.lipX || hint.x) - 4 - k * v * 0.005; if (xr < r.x + 20) break;
    const sp = zoneSpeed(xr, w.rideSpeed(r.x, r.grounded ? r.s : v, xr, !!hint.tuck));
    const th = Math.atan(w.slope(xr)); const jvS = PHYS.jumpV * jumpScale(sp); let vx = sp * Math.cos(th) + Math.sin(th) * jvS * 0.6; let vy = Math.max(-w.vyCap(xr), sp * Math.sin(th) - Math.cos(th) * jvS);
    let x = xr; let y = w.ry(xr) - 1; let n = 0; const hit = new Set();
    for (let t = 0; t < 2.6; t += 1 / 120) { vy += G0 / 120; x += vx / 120; y += vy / 120; pos.forEach((q, i) => { if (!hit.has(i) && Math.abs(q.x - x) < 36 && Math.abs(q.y - (y - 24)) < 36 && Math.hypot(q.x - x, q.y - (y - 24)) < 36) { hit.add(i); n++; } }); const gy = w.ground(x); if (Number.isFinite(gy) && y >= gy) break; }
    ns.push({ n, xr, sp });
  }
  // the release with most hearts, preferring one whose neighbours (a little early or late) still do well
  ns.forEach((q, i) => { const sc = q.n * 2 + (ns[i - 1] ? ns[i - 1].n : 0) + (ns[i + 1] ? ns[i + 1].n : q.n); if (sc > bestN) { bestN = sc; best = q.xr; judgeArc.sp = q.sp; judgeArc.n = q.n; } });
  if (DBG.judgeLog) console.log('judge', JSON.stringify({ g: hint.g, n: judgeArc.n, of: pos.length, v: Math.round(v), rx: Math.round(r.x), best: Math.round(best), lip: Math.round(hint.lipX || hint.x), tuck: !!hint.tuck, sp: Math.round(judgeArc.sp), hs: Math.round(hint.sp), hx: Math.round(hint.x) }));
  return best;
}
// the autopilot plays like a keyboard player: hold Space (tuck) on the approach, release where the jump should
// happen; arrows for flips; ArrowDown for grabs. Human-like profiles add reaction time and jitter to the release.
function pilotStep(r, w, dt) {
  const HP = humanProfile(); const flipsOn = !demo && (DBG.autopilot === true || (HP && HP.tricks > 0));
  const v = Math.max(300, r.att ? r.att.v : r.grounded ? r.s : Math.hypot(r.vx, r.vy));
  const P = Pilot;
  if (r.att && r.att.p.mode === 'loop' && (P.target || P.tapLeft > 0)) { P.target = null; P.tapLeft = 0; P.down = false; } // (round 26: nothing to tap in the loop; the bot lets go) (round 23) a hold or tap carried into the loop let go of first, so the apex tap is a fresh press (it was missed when a hold ran on through the ring)
  if (P.tapLeft > 0) { P.tapLeft--; P.down = P.tapLeft > 0; return; }
  const tap = (n) => { P.down = true; P.tapLeft = n || 2; P.target = null; };
  // 'tapper': plays like the safe bot but never holds Space (no tuck): every jump is a brief tap released where the hold would be
  // (round 21) 'braker': the safe bot that brakes before every hazard and hole (within 1.4 s ahead); 'crawler': brakes all the
  // time, never races, jumps with taps only (the slowest way through a run)
  if (DBG.autopilot === 'crawler') P.brake = !giantChaseOn(w, r); // (round 22: not while a giant roller chases it)
  else if (DBG.autopilot === 'braker') { let near = false; for (let i = 0; i < w.hz.length; i++) { const h = w.hz[i]; if (h.x1 < r.x) continue; if (h.x - r.x > v * 1.4) break; near = true; break; } const nb = near && !giantChaseOn(w, r); P.brake = P.down && !P.brake ? false : nb; } // (round 22: never a fresh brake during a hold: it would cancel the jump)
  if (r.grounded && !r.att) { const gp = giantPilot(r, w, v, HP); P.giantLast = gp; if (gp === 'jump') { P.brake = false; tap(1); return; } if (gp === 'race') { P.brake = false; P.down = true; P.target = null; return; } } // (round 22) the giant rollers come first
  const hold = (at, h) => { if (DBG.autopilot === 'tapper' || DBG.autopilot === 'crawler') { P.down = false; P.target = { tapAt: at }; return; } P.down = true; P.target = { at, h }; }; // press now (tuck), release at x = at
  if (P.target && P.down) { // releasing a held jump
    const T = P.target;
    if (r.x >= T.at || (!r.grounded && !r.att && r.coyote <= 0)) { P.down = false; P.target = null; }
    else if (T.arc && T.at - r.x > v * 0.04 && ((run.t * 120) | 0) % 4 === 0) T.at = judgeArc(r, T.arc, v); // re-judge on the way
    return;
  }
  if (P.target && P.target.tapAt != null) { // a plain tap at a judged spot (no tuck: the arc wants the normal speed)
    const T = P.target;
    if (!r.grounded && !r.att) { if (r.coyote <= 0) P.target = null; else { P.target = null; tap(1); return; } }
    else if (r.x >= T.tapAt - v / 120) { P.target = null; tap(1); return; }
    else { if (T.hint && T.tapAt - r.x > v * 0.04 && ((run.t * 120) | 0) % 4 === 0) T.tapAt = Math.max(T.min || -Infinity, judgeArc(r, T.hint, v, T.maxK)); return; } // re-judge on the way
  }
  if (r.att) {
    P.rot = 0; const A = r.att; const p = A.p;
    if (p.mode === 'loop') { P.down = false; return; }
    P.down = false;
    const xe = p.bx1 + p.ox;
    if (DBG.autopilot === 'rails') return;
    const eh = p.endHaz; // the rail ends at a gorge: jump off the end
    if (eh && !(HP && (perceive(eh, r, v, HP), !eh.hb || run.t < eh.hb.t + HP.react))) {
      const off2 = HP && eh.hb ? (eh.hb.jit2 + eh.hb.mo) * v : 0;
      if (xe - r.x < v * 0.4) hold(xe - v * 0.05 - 6 + off2, eh);
      return;
    }
    if (p.endJump && xe - r.x < v * 0.4) { if (HP && p.humanTry == null) p.humanTry = Math.random() < HP.lines; if (!HP || p.humanTry) hold(xe - v * 0.03 - 4); } // the kink: jump off it
    return;
  }
  if (!r.grounded) {
    P.down = false;
    if (DBG.autopilot === 'rails') { P.rot = 0; return; }
    // a late press just after rolling off a lip still jumps (coyote time)
    const gp = w.gapAt(r.x);
    if (r.coyote > 0 && r.airT < 0.08 && gp && gp.kind !== 'kick' && gp.hz && (!HP || (gp.hz.hb && gp.hz.hb.jit + gp.hz.hb.mo > -0.1))) { tap(1); return; }
    if (!flipsOn) { P.rot = 0; return; }
    if (!P.plan && r.airT > 0.04) {
      // flips must end in time to settle onto the landing slope: keep ~0.3 s for that
      const T = predictLanding(r); let n = T && T > 0.7 ? Math.floor((T - 0.16 - (T > 1.1 ? 0.3 : 0)) * PHYS.spinMax / TAU) : 0;
      if (T) { const lx = r.x + r.vx * T; const nh = w.hz.find((q) => q.x > lx - 40 && q.x1 > r.x); if (nh && nh.x - lx < v * 0.8) n = 0; } // keep it simple before a hazard
      if (HP && Math.random() > HP.tricks) n = 0;
      P.plan = { n: Math.min(n, HP ? 1 : 2), dir: Math.random() < 0.35 ? 1 : -1, grab: T > 0.55 && n === 0 && Math.random() < (HP ? HP.tricks : 0.7), grabbed: false };
    }
    const pl = P.plan; if (!pl) { P.rot = 0; return; }
    if (pl.grab && !pl.grabbed && r.airT > 0.1) { pl.grabbed = true; P.grab = true; }
    if (pl.n > 0 && ((run.t * 120) | 0) % 6 === 0) { // re-plan: stop spinning if the ground comes up sooner than planned
      const done = pl.dir < 0 ? r.rot : r.rotF;
      const T2 = predictLanding(r); if (T2 != null && T2 < (pl.n * TAU - done) / PHYS.spinMax + 0.3) pl.n = Math.floor(done / TAU + 0.3);
    }
    const done = pl.dir < 0 ? r.rot : r.rotF;
    P.rot = pl.n > 0 && done < pl.n * TAU - 0.6 ? pl.dir : 0;
    return;
  }
  P.plan = null; P.rot = 0;
  // grounded: next hazard or line ahead
  const shield = upKind() === 'shield'; // with the shield, ride straight through obstacles
  let h = null; for (let i = 0; i < w.hz.length; i++) { const q = w.hz[i]; if (q.giant) continue; /* (handled above) */ if (q.x1 + 10 > r.x && !(q.type === 'obs' && (q.ref.smashed || q.ref.passed || shield))) { h = q; break; } }
  let off = 0; // human bots: a hazard exists for them only after it is in view and the reaction time has passed
  // (round 19) an overhead piece ahead: no jump that would still be in the air under it (the next ground hazard, if it comes
  // first, is jumped as usual: its landing zone ends before the overhead piece); debug.wrongHaz / a human bot's misjudgment:
  // a jump right under it
  const ho = h && h.type === 'over' ? h : null;
  if (ho) { if (HP) { perceive(ho, r, v, HP); } const dxo = ho.x - r.x; if (!ho.hb2 && HP && ho.hb) { ho.hb2 = true; if (!ho.hb.miss && run.t - (run.lastHzT || -9) < 1.2 && Math.random() < HP.miss) ho.hb.miss = true; } // a human who has just handled another hazard misreads an overhead one twice as often
    if (DBG.wrongHaz || (HP && ho.hb && ho.hb.miss && run.t > ho.hb.t + HP.react)) { if (dxo < v * 0.3 && dxo > 0) { tap(1); return; } } if (dxo < v * 1.35) { P.down = false; P.target = null; return; } h = null; for (let i = 0; i < w.hz.length; i++) { const q = w.hz[i]; if (q !== ho && q.x1 + 10 > r.x && q.x < ho.x) { h = q; break; } } }
  if (h && DBG.wrongHaz && h.ref && HZ2[h.ref.kind] && h.type === 'obs') h = null; // debug: does not jump a rolling or timed one
  if (HP && h) { perceive(h, r, v, HP); if (!h.hb || run.t < h.hb.t + HP.react) h = null; else off = h.hb.jit + h.hb.mo; }
  let dx = h ? h.x - r.x - off * v : Infinity;
  if (h && h.roll) { const o = h.roll; const vb = o.rel ? o.vb : 0; dx = ((o.x - o.r) - r.x) * v / Math.max(80, v - vb) - off * v; } // a rolling one: the distance to where they meet, in the rider's terms
  let hint = null; for (let i = 0; i < w.hints.length; i++) { const q = w.hints[i]; if (q.x1 > r.x && q.x > r.x - 20 && !q.done) { hint = q; break; } }
  if (HP && hint) { if (hint.humanTry == null) hint.humanTry = Math.random() < HP.lines; if (!hint.humanTry) hint = null; }
  if (hint && h && hint.x > h.x - 60 && hint.type === 'rail') hint = null;
  const railLine = !!(hint && h && hint.type === 'rail' && hint.p && hint.p.endHaz === h && hint.x - r.x > -10);
  if (railLine) h = null; // grind the rail, the jump comes at its end
  if (hint && hint.type === 'item' && hint.item.taken) { hint.done = true; hint = null; }
  if (hint && hint.p && hint.p.st && DBG.noStruct) hint = null; // (debug) a bot that misses every structure's entry
  P.down = false;
  const lead = v * 0.3; // hold (tuck) for ~0.3 s before the release
  if (DBG.autopilot === 'rails') { h = null; if (hint && hint.type !== 'rail') hint = null; }
  if (h && dx < v * 1.6) {
    if (h.type === 'obs' && dx < v * 0.3 + 8 + lead) hold(r.x + dx - v * 0.3 - 8, h); // h.x is the front edge
    else if (h.type === 'gap' && h.act !== 'speed' && dx < v * 0.05 + 6 + lead) {
      // a gap with a heart arc over it: a plain tap at the judged spot (never more than a few px early)
      const ah = !HP && w.hints.find((q) => q.type === 'launch' && q.g && Math.abs(q.lipX - h.x) < 40 && !q.done);
      if (ah) { ah.done = true; const mn = r.x + dx - v * 0.06 - 8; P.target = { tapAt: Math.max(mn, judgeArc(r, ah, v, 4)), hint: ah, maxK: 4, min: mn }; } else hold(r.x + dx - v * 0.05 - 6, h);
    }
    else if (h.act === 'speed' && dx < -60 && dx > -260) tap(); // ride onto the snow bridge, then jump across the rest
    return;
  }
  if (hint) {
    const hx = hint.x - r.x;
    // a launch: hold (tuck) on the run-up, longer for an arc that wants the tucked speed, release at the take-off
    if (hint.type === 'tuck' && hx < 6 && r.x < hint.x1 - 20) { hint.done = true; hold(hint.x1); return; } // a speed-gate lane: tuck all the way, release at the kicker's lip
    if ((hint.type === 'launch' || (hint.type === 'item' && (hint.act === 'full' || hint.act === 'jump'))) && hx < v * 0.03 + 6 + (hint.tuck ? v * 1.4 : lead) && hx > -10) { hint.done = true; if (hint.g && !hint.tuck) { P.target = { tapAt: judgeArc(r, hint, v), hint }; } else { hold(hint.g ? judgeArc(r, hint, v) : hint.x - v * 0.02 - 4); if (hint.g) P.target.arc = hint; } }
    else if ((hint.type === 'rail' || (hint.type === 'item' && hint.act === 'rail')) && hx < v * 1.2) {
      const p = hint.p || (w.hints.find((q) => q.type === 'rail' && q.x === hint.x) || {}).p;
      if (p) { const sj = simJump(r, PHYS.jumpV); if (sj.path === p && sj.x > p.bx0 + 15 && sj.x < p.bx1 - 40) { hint.done = true; tap(1); } }
      if (hx < -10) hint.done = true;
    }
  }
}

/* ---------------- scarf (verlet rope) ---------------- */
function neckWorld(r) {
  const c = (r.crashed ? 6 : 0) + r.squash * 20; const lx = 3; const ly = -48 + c - 2;
  const ang = r.ang; const ca = Math.cos(ang); const sa = Math.sin(ang);
  return { x: r.x + lx * ca - ly * sa, y: r.y + lx * sa + ly * ca };
}
function updateScarf(r, dt) {
  const P = r.scarf; const n = neckWorld(r);
  P[0].x = n.x; P[0].y = n.y; P[0].px = n.x; P[0].py = n.y;
  const t = run ? run.t : 0;
  for (let i = 1; i < P.length; i++) {
    const p = P[i]; const vx = (p.x - p.px) * 0.94; const vy = (p.y - p.py) * 0.94;
    p.px = p.x; p.py = p.y;
    p.x += vx; p.y += vy + 180 * dt * dt;
    p.y += Math.sin(t * 13 - i * 0.9) * 0.35 * (i / P.length) * clamp(Math.hypot(r.vx, r.vy) / 500, 0.3, 1.8);
  }
  for (let it = 0; it < 4; it++) {
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1]; const b = P[i]; const dx = b.x - a.x; const dy = b.y - a.y; const d = Math.hypot(dx, dy) || 1; const diff = (d - 6.5) / d;
      if (i === 1) { b.x -= dx * diff; b.y -= dy * diff; } else { a.x += dx * diff * 0.5; a.y += dy * diff * 0.5; b.x -= dx * diff * 0.5; b.y -= dy * diff * 0.5; }
    }
  }
}

/* ---------------- camera: pulls back and looks further ahead with speed ---------------- */
// the rider (~70 world px tall) is ~7 % of the view height in landscape and ~4.8 % in portrait, on any window size
function baseScale() { return H > W ? Math.max(0.3, H / 1590) : Math.max(0.3, H / 1000); } // (round 23: the phone view ~9 % wider (a landing 0.5 s ahead fits), the rider still >= 4.5 % of the view height)
// (round 19) the camera: an ordinary jump never zooms (the camera pans); zoom follows only the speed (slowly) and big
// features: big airs and launches, structures and set pieces, the loop. A big feature's zoom-out starts on its approach
// (world.camF: lip, landing, top and bottom of its flight, registered at generation), eases, holds until 0.8 s after the
// landing, and does not zoom in between features less than 4 s apart ([M2-D]: see CAMZ). The scale moves at most 10 %/s out and 6 %/s in ([M2-D]: 14 and 16 %/s), its
// rate itself eased (no step), slowing ahead of the target (no overshoot), and never reverses twice within 2.5 s.
const CAM = { out: 0.14, in: Number(DBG.camIn) > 0 ? Number(DBG.camIn) : 0.16 /* [M2-D] were 0.10 and 0.06: a pull-back is over sooner, the view is back from a feature promptly */, acc: 0.22, hold: 0.8, gap: 4, flip: 3.0, appr: 2.4, sx: [0.22, 0.38], sxHard: [0.2, 0.42], airMin: 0.16, airMinP: 0.08, wxAir: 6 }; // (round 22) sx: the rider's band across the width (outside the loop) // (flip: 2.5 s plus a margin)
// [M2-D] (round 26, the client: "it almost instantly zooms out really far; stay closer, and only zoom out when really fast")
// The view stays at its base zoom and pulls back only for what it must show:
// - speed: a ground obstacle and its warning sign come into view at least CAMZ.lead s before the rider reaches them
//   (0.9 s; a phone 0.65 s, CAMZ.leadP: a phone cannot have a close view and 0.9 s at once, see the round notes). The
//   view's reach ahead of the rider is (1 - his place across the width) x W / scale. A phone first moves the rider left
//   (CAMZ.sxP: from 25 % to 14 % of the width), then both zoom to reach / (lead x speed + edge), never further out than
//   min / minP x base. The speed used follows a rising speed quickly (up), a falling one slowly (down), held in the
//   air; the speed's zoom moves only when the rule's value leaves a narrow window around it (`dead`: no breathing
//   with every bump), except at the base zoom, which is always reached.
// - a big air (world.camF): only as far as its landing needs to be in view CAMZ.land s before touchdown (camFall),
//   starting only as early as that pull-back takes (camAppr); a drop off a path's end the same. A structure or set
//   piece: its fit, never below feat x base (featP on a phone). The loop and the big ski hill (deep) take what they need.
// - the way back in (CAM.in) goes on through ordinary jumps (an ordinary jump never pulls back); it waits `after` s
//   after a big feature (whose own frame already lasts CAM.hold s past the landing); in any other flight it goes only
//   as far as that flight's own landing needs; and if the next big air's frame starts within gap2 s it only goes as
//   far as that one will need (a structure within gap s holds it).
// - at: the rider's place down the view in a tall fall (measured, 41-43 %); fall: there the pan may accelerate at
//   fall x gravity (at the closer zoom gravity on screen is more than CAMY.a); pause: how fast a pull-back under way
//   stops when an ordinary jump begins.
const CAMZ = { lead: Number(DBG.camLead) > 0 ? Number(DBG.camLead) : 0.9, leadP: Number(DBG.camLeadP) > 0 ? Number(DBG.camLeadP) : 0.65, edge: 24, edgeP: DBG.camEdge != null ? Number(DBG.camEdge) : 8, after: DBG.camAfter != null ? Number(DBG.camAfter) : 0.3, up: 3, down: 0.5, min: 0.62, minP: Number(DBG.camMinP) > 0 ? Number(DBG.camMinP) : 0.6,
  sxP: [0.25, DBG.camSxP != null ? Number(DBG.camSxP) : 0.14], feat: 0.9, featP: 0.86, deep: 0.62, gap: 1.2, land: 0.5, at: Number(DBG.camAt) > 0 ? Number(DBG.camAt) : 0.42, pause: 0.8, fall: 1.25, fallAir: 0.95 /* [M2-D] the tall-fall limit only in a flight of at least this long (an ordinary jump is shorter: tests/camera.js) */, dead: [DBG.camDead != null ? Number(DBG.camDead) : 0.05, DBG.camDead2 != null ? Number(DBG.camDead2) : 0.02], gap2: DBG.camGap2 != null ? Number(DBG.camGap2) : 2.6 };
// (round 20) where the rider comes down: the snow, or a rideable (a rail, a bench, a structure's deck) the flight meets
// from above, as the catch does (the camera's landing reference; the ground alone sent the view down past a rail)
function camLanding(r, w, x0, y0, vx0, vy0, skip) {
  let x = x0 != null ? x0 : r.x; let y = y0 != null ? y0 : r.y; let vx = vx0 != null ? vx0 : r.vx; let vy = vy0 != null ? vy0 : r.vy; const dt = 1 / 60;
  const cand = []; for (let i = 0; i < w.paths.length; i++) { const p = w.paths[i]; if (p === skip || p.mode === 'loop' || p.bx1 + p.ox < x || p.bx0 + p.ox > x + 4500) continue; cand.push(p); }
  const gl = !!(r.glide && x0 == null); for (let t = 0; t < (gl ? 6 : 3); t += dt) {
    const oy = y; if (gl) vy = glideVy(vy, dt); else vy += G0 * dt; x += vx * dt; y += vy * dt;
    if (vy > 0) for (let i = 0; i < cand.length; i++) { const py = cand[i].yAtX(x); if (Number.isFinite(py) && oy <= py + 2 && y >= py) return { x, y: py, t, p: cand[i] }; }
    const gy = w.ground(x); if (Number.isFinite(gy) && y >= gy) return { x, y: gy, t };
  }
  return { x, y, t: 3, open: true };
}
// [M2-D] the scale at which the landing of a flight that falls D px from its top is in view CAMZ.land s before touchdown:
// the rider comes down at sqrt(2 G D), so that long before it he is still h above the landing; in a fall the pan has him
// at about CAMZ.at of the view height (measured: 41-43 %), the landing must be inside the bottom edge.
function camFall(D) { const d = Math.max(60, D); const h = Math.min(d, Math.sqrt(2 * G0 * d) * CAMZ.land - 0.5 * G0 * CAMZ.land * CAMZ.land); return H * (0.98 - CAMZ.at) / (h + 35); }
// [M2-D] how long before its lip a big air's frame starts: as long as its pull-back takes at the zoom-out rate, less the
// first 0.6 s of the flight (0.4 s at least; the big ski hill keeps CAM.appr). Was CAM.appr = 2.4 s for every big air.
function camAppr(f) { if (f.deep) return CAM.appr; if (f.ap == null || f.apH !== H) { const z = clamp(camFall((f.bot - f.top) * 0.92) / baseScale(), CAMZ.min, 1); f.ap = clamp(Math.log(1 / z) / CAM.out - 0.2, 0.4, CAM.appr); f.apH = H; } return f.ap; }
function camFeature(w, gx, v) {
  for (let i = 0; i < w.camF.length; i++) { const f = w.camF[i]; if (gx > f.xl - v * camAppr(f) && gx < f.xb + v * CAM.hold) return f; } // [M2-D] an ordinary big air's frame starts CAMZ.appr s ahead (was CAM.appr = 2.4 s for all)
  return null;
}
function updateCamera(dt) {
  const r = R; const w = world;
  cam.px = cam.x; cam.py = cam.y; cam.ps = cam.s;
  const spd = r.att ? r.att.v : Math.hypot(r.vx, r.vy); const v = Math.max(500, r.att ? r.att.v : r.grounded ? r.s : r.vx);
  const portrait = H > W; const base = baseScale();
  // [M2-D] the speed the zoom answers to: quickly up, slowly down, held in the air (a jump never zooms)
  if (r.grounded || r.att || cam.vZ == null) { const z0 = cam.vZ == null ? spd : cam.vZ; cam.vZ = z0 + (spd - z0) * Math.min(1, dt * (spd > z0 ? CAMZ.up : CAMZ.down)); }
  const zMin = base * (portrait ? CAMZ.minP : CAMZ.min); const need = (portrait ? CAMZ.leadP : CAMZ.lead) * cam.vZ + (portrait ? CAMZ.edgeP : CAMZ.edge); // the reach ahead of the rider the rule asks for at this speed
  // a phone first gains reach by moving the rider left (from 25 % of the width to CAMZ.sxP[1]), then by zooming
  const sxT = portrait ? clamp(1 - need * base / W, CAMZ.sxP[1], CAMZ.sxP[0]) : 0.3 - 0.03 * cam.spdF; cam.sxP = cam.sxP == null ? sxT : cam.sxP + (sxT - cam.sxP) * Math.min(1, dt * 1.5);
  let ts = clamp((1 - sxT) * W / need, zMin, base); // the scale that shows a point `lead` s ahead (was: 1 - 0.1 / 0.3 x a speed factor from 800 px/s on)
  // no breathing with the speed: the speed's zoom moves only when the rule's value leaves a narrow window around it
  // (CAMZ.dead: at most 2 % closer than the rule asks, at most 5 % further out)
  cam.zV = cam.zV == null || ts >= base - 1e-6 ? ts : clamp(cam.zV, ts * (1 - CAMZ.dead[0]), ts * (1 + CAMZ.dead[1])); ts = clamp(cam.zV, zMin, base); // (at the base zoom the window is closed: the view comes all the way back)
  let why = ts < base - 1e-6 ? 'speed' : 'base'; const tsV = ts;
  if (!r.crashed) cam.spdF = clamp((base - ts) / Math.max(1e-6, base - zMin), 0, 1); // (how far the speed has pulled the view back, 0..1: the rider's place across the width follows it)
  if (r.grounded || r.att || !cam.vS) cam.vS = (cam.vS || spd) + (spd - (cam.vS || spd)) * Math.min(1, dt * 0.5); // (round 20) the speed, followed slowly and held in the air
  const riderSX0 = portrait ? cam.sxP : 0.3 - 0.03 * cam.spdF; /* (the phone: a little further left) */ const riderSY = portrait ? 0.62 : 0.64; // (round 22) the rider at ~30 % of the width (27 % at speed) on desktop and phone: the look-ahead comes from that fixed place and the speed's pull-back, not from pushing the rider to the edge
  const chaseOn = !r.crashed && typeof giantChaseOn === 'function' && giantChaseOn(w, r); cam.chaseK = clamp((cam.chaseK || 0) + (chaseOn ? 1 : -1) * dt / 0.8, 0, 1); // (round 23) a chasing giant: the rider eases to ~47 % of the width (and back) so the ball rolls into view behind
  const sx0 = portrait ? Math.min(CAM.sx[0], cam.sxP - 0.01) : CAM.sx[0]; /* [M2-D] the phone's band follows its rider shift */ const SX = cam.chaseK > 0 ? [lerp(sx0, 0.4, cam.chaseK), lerp(CAM.sx[1], 0.52, cam.chaseK)] : portrait ? [sx0, CAM.sx[1]] : CAM.sx;
  const riderSX = lerp(riderSX0, 0.47, cam.chaseK || 0);
  const gx = r.crashed ? r.cx : r.x;
  cam.sx += (gx - cam.sx) * Math.min(1, dt * 6);
  if (!cam.ready) cam.sx = gx;
  if (cam.sx > cam.trackX) cam.trackX = cam.sx;
  let tx; let ty; let big = false;
  let loop = r.att && r.att.p.mode === 'loop' ? r.att.p : null;
  if (!loop) for (let i = 0; i < w.paths.length; i++) { const p = w.paths[i]; if (p.mode === 'loop' && gx > p.entryX - 1700 && gx < p.xe + p.drift + p.R + 250) { loop = p; break; } }
  let stF = null; if (!loop && !r.crashed) for (let i = 0; i < w.structs.length; i++) { const q = w.structs[i]; if (gx > q.x0 - v * 2 && gx < q.xEnd + v * CAM.hold) { stF = q; break; } }
  const look = 0; // (round 22: no extra push; the zoom-out with speed shows more ahead)
  // the ordinary frame: the rider low in the view, the slope ahead; in the air it pans (never zooms)
  let groundHere = w.ground(gx); if (!Number.isFinite(groundHere)) { const g = w.gapAt(gx); groundHere = g ? Math.max(g.lipY, g.landY) : r.y + 200; }
  const ahead = w.ry(gx + 520) - w.ry(gx);
  if (loop && !r.crashed) {
    const span = 2 * loop.R + 320; const wide = loop.drift + 2 * loop.R + (portrait ? 200 : 560); big = true;
    ts = Math.min(ts, H * (portrait ? 0.55 : 0.82) / span, W * 0.95 / wide, H * 0.17 / loop.R); why = 'loop'; // (round 20: the rider-anchored frame keeps the rider inside 30-68 % all round the loop)
    const near = Math.min(clamp((gx - (loop.entryX - 1700)) / 900, 0, 1), clamp((loop.xe + loop.drift + loop.R + 250 - gx) / 1300, 0, 1)); cam.loopK = near; // (round 22: and back out over its last 1300 px, no snap)
    tx = lerp(gx + (0.5 - riderSX) * W / cam.s, loop.xe + loop.drift / 2 + 40, near); ty = lerp(r.y + (0.5 - riderSY) * H / cam.s, loop.ye - loop.R + 20, near);
  } else if (stF) { // a structure or set piece: from its top to the ground under it, around the rider and what is ahead
    const xa = gx - (portrait ? 160 : 320); const xb = gx + (portrait ? 620 : 1300); let top = r.y - 130; let bot = r.y + 50; big = true;
    for (let x = Math.max(xa, stF.x0); x <= Math.min(xb, stF.x1); x += 80) { const y = structTop(stF, x); if (y < top) top = y; const gy = w.ry(x) + 20; if (gy > bot) bot = gy; }
    ts = Math.max(Math.min(ts, base * (portrait ? CAMZ.featP : CAMZ.feat)), Math.min(ts, H * 0.84 / (bot - top + 120))); if (ts < tsV - 1e-6) why = 'struct:' + stF.id; // [M2-D] a modest pull-back at most (was: down to 0.6 / 0.5 x base); the frame pans with the rider
    tx = gx + (0.5 - riderSX) * W / cam.s + clamp(r.vx * 0.2, 0, 400) * 0; ty = (top + bot) / 2 + 10;
  } else {
    const F = r.crashed ? null : camFeature(w, gx, v);
    if (F) { // a big air or launch: frame its whole flight, from the approach on
      big = true; const x0 = Math.min(gx, F.xl) - 200; const x1 = Math.max(gx + 300, F.xb + (portrait ? 200 : 420)); const y0 = Math.min(r.y, F.top) - 140; const y1 = Math.max(r.y, F.bot) + 110;
      // [M2-D] what the flight needs, the same from the approach to the landing (was: everything from the rider on the
      // approach to past the landing, which no flight ever fitted: every big air went to the limit 2.4 s ahead). Now:
      // the landing in view CAMZ.land s before touchdown, see camFall. Flights under ~600 px of fall keep the view.
      const fit = F.deep ? Math.min(portrait ? Infinity : W * 0.95 / (x1 - x0), H * 0.86 / (y1 - y0)) : camFall((F.bot - F.top) * 0.92); // (0.92: the registered frame is the fast rider's, with a full jump)
      ts = Math.max(Math.min(ts, F.deep ? base * CAMZ.deep : zMin), Math.min(ts, fit)); if (ts < tsV - 1e-6) why = 'air:' + F.kind + ' L' + Math.round((F.xb - F.xl) / 200) * 200 + ' D' + Math.round((F.bot - F.top) / 100) * 100;
      ty = (y0 + y1) / 2;
    } else {
      const baseY = !r.crashed ? Math.min(r.y, groundHere) * 0.55 + groundHere * 0.45 : r.y;
      ty = baseY + (0.5 - riderSY) * H / cam.s + ahead * (portrait ? 0.3 : 0.55);
      if (r.crashed && OPEN_FALLS.includes(r.crashKind)) ty = Math.min(ty, cam.y + 4);
    }
    tx = gx + (0.5 - riderSX) * W / cam.s + look;
  }
  cam.landPan = false; cam.loopNear = !!loop; if (!loop) cam.loopK = 0; if (!loop) tx = clamp(tx, gx + (0.5 - SX[1]) * W / cam.s, gx + (0.5 - SX[0]) * W / cam.s);
  let landPanX = false; // in the air (not in the loop): the horizontal look-ahead takes in where the rider comes down
  if (!r.grounded && !r.att && !r.crashed && !loop) {
    if (!r.lp || run.t - r.lp.t > 0.1) { const fl = camLanding(r, w); r.lp = { x: fl.x, y: fl.y, t: run.t, m: fl.p ? ((fl.p.yAtX(fl.x + 6) || fl.y) - (fl.p.yAtX(fl.x - 6) || fl.y)) / 12 : null }; }
    const airMin = portrait ? CAM.airMinP : CAM.airMin; const tx2 = r.lp.x - (portrait ? 0.45 : 0.42) * W / cam.s; if (tx2 > tx) { tx = Math.min(tx2, gx + (0.5 - Math.min(SX[0], airMin)) * W / cam.s); landPanX = true; cam.landPan = true; } // (round 23: in the air the landing wins over the riding band: the rider may go as far left as CAM.airMin / airMinP so the landing is in view in time)
  } else r.lp = null;
  // riding a path towards its end (a structure, a rail): the horizontal look-ahead takes in where a roll-off would come down
  let pathEnd = null;
  if (r.att && !loop && !r.crashed && r.att.p.mode !== 'loop') { const p = r.att.p; const n = p.pts.length; const e = p.pts[n - 1]; const ex = e.x + p.ox; const vv = r.att.v || v;
    if (ex - r.x < vv * 1.2 && ex > r.x) { const th = p.ang[n - 1]; if (!r.lpe || r.lpe.p !== p || run.t - r.lpe.t > 0.1) r.lpe = { p, t: run.t, fl: camLanding(r, w, ex + 2, e.y - 1, vv * Math.cos(th), Math.max(0, vv * Math.sin(th)), p) }; const fl = r.lpe.fl; if (!fl.open) { pathEnd = { x: ex, y: e.y, ly: fl.y }; if (ex - r.x < vv * 0.7) { const tx3 = fl.x - (portrait ? 0.45 : 0.42) * W / cam.s; if (tx3 > tx) { tx = Math.min(tx3, gx + (0.5 - (portrait ? CAM.airMinP : CAM.airMin)) * W / cam.s); landPanX = true; cam.landPan = true; } } } } }
  if (pathEnd && !loop) { const fitP = Math.max(zMin, camFall(pathEnd.ly - pathEnd.y + 40)); if (fitP < ts) { ts = fitP; why = 'pathEnd'; } } // [M2-D] a drop off a path's end: as far as its landing needs
  // within one feature the target only tightens (no zoom-in mid-flight as the frame's left edge moves on with the rider)
  const featObj = loop || stF || (big ? camFeature(w, gx, v) : null);
  if (featObj && cam.featObj === featObj) { if (cam.featTs < ts) { ts = cam.featTs; why = cam.featWhy || why; } } cam.featObj = featObj; cam.featTs = ts; cam.featWhy = why;
  // hold: no zoom-in until 0.8 s after a big feature, nor when the next one is under 4 s ahead
  if (big) cam.bigT = run ? run.t : 0; cam.big = big || ts === cam.s;
  // [M2-D] the way back in: not within CAM.hold s of a big feature; if the next big air's frame starts within CAMZ.gap2 s,
  // only as far as that one will need (was: no zoom-in at all with any feature within 4 s; a zoom-in just before the
  // next pull-back is the pumping to avoid, a feature that needs no pull-back holds nothing); a structure within CAMZ.gap s holds it
  if (!big && ts > cam.s) { const now = run ? run.t : 0; const nxt = w.camF.find((q) => q.xl - v * camAppr(q) > gx); const nst = w.structs.find((q) => q.x0 - v * 2 > gx);
    if (now - (cam.bigT || -9) < CAMZ.after) { ts = cam.s; why = 'hold:after'; } else if (nst && nst.x0 - v * 2 - gx < v * CAMZ.gap) { ts = cam.s; why = 'hold:struct'; }
    else if (nxt && nxt.xl - v * camAppr(nxt) - gx < v * CAMZ.gap2) { const zn = nxt.deep ? base * CAMZ.deep : Math.max(zMin, camFall((nxt.bot - nxt.top) * 0.92)); if (zn < ts) { ts = Math.max(cam.s, zn); why = 'hold:next'; } } }
  // [M2-D] in the air. In a big air's frame: no zoom-in in the air or within CAMZ.after s of its landing (round 20: a
  // flight running into the next feature's tighter frame zoomed in mid-air). In any other flight the way back to the base
  // zoom goes on, but only as far as this flight's own landing needs (camFall of its fall so far: an ordinary jump needs
  // nothing). (was: no zoom-in in any air or within 0.8 s of any landing; a rider who hops every second or two never
  // got the view back)
  { const now2 = run ? run.t : 0; const inAir = !r.grounded && !r.att && !r.crashed; if (!inAir) cam.airD = 0; else if (r.lp) cam.airD = Math.max(cam.airD || 0, r.lp.y - r.y);
    if (inAir && big) cam.airT2 = now2;
    if (ts > cam.s && cam.ready && (cam.airT2 === now2 || now2 - (cam.airT2 || -9) < CAMZ.after)) { ts = cam.s; why = 'hold:air'; }
    else if (inAir && ts > cam.s && cam.ready) { const cap = camFall(cam.airD || 0); if (cap < ts) { ts = Math.max(cam.s, cap); why = 'hold:air'; } } }
  if (!cam.ready) { cam.x = tx; cam.y = ty; cam.s = ts; cam.px = tx; cam.py = ty; cam.ps = ts; cam.sr = 0; cam.ready = true; return; }
  // the scale's rate: proportional to the remaining change, capped (out 10 %/s, in 6 %/s) and by the stopping distance,
  // eased (rate of change of the rate limited); a reversal within 2.5 s of the last one waits
  const err = Math.log(ts / cam.s); let want = clamp(err * 1.6, -CAM.out, CAM.in); const stop = Math.sqrt(2 * CAM.acc * Math.abs(err)); want = Math.sign(want) * Math.min(Math.abs(want), stop);
  const now = run ? run.t : 0; const dirW = want > 0.004 ? 1 : want < -0.004 ? -1 : 0;
  if (dirW && cam.dir && dirW !== cam.dir && now - (cam.flipT || -9) < CAM.flip) want = 0;
  if (!big && !r.grounded && !r.att && !r.crashed) want = Math.max(0, want); // an ordinary jump never pulls back: a zoom-out under way eases to a pause until the landing ([M2-D] the way back in goes on)
  cam.dbg = { ts, why: ts > cam.s * 1.002 && why.slice(0, 4) !== 'hold' ? 'back:' + why : why, tx: Math.round(tx), ty: Math.round(ty), want: +want.toFixed(4), big, lpX: landPanX, att: r.att ? r.att.p.kind : '' }; // (round 20) for tests/camera.js failure dumps
  { const acc = !big && !r.grounded && !r.att && !r.crashed ? CAMZ.pause : CAM.acc; cam.sr = (cam.sr || 0) + clamp(want - cam.sr, -acc * dt, acc * dt); } // [M2-D] an ordinary jump stops a zoom under way faster (the zoom-in is quicker now: under 2 % of scale during the jump as before)
  const d = cam.sr > 0.004 ? 1 : cam.sr < -0.004 ? -1 : 0; if (d && d !== cam.dir) { if (cam.dir) cam.flipT = now; cam.dir = d; }
  cam.s *= Math.exp(cam.sr * dt);
  camFollow(r, w, dt, tx, gx, v, loop, pathEnd, portrait);
}
// (round 20) the camera's position. The rider is the anchor: on the ground the rider's middle sits at CAMY.ground of the
// view height; in the air the reference runs on a straight line from the take-off to the predicted landing (an ordinary
// hop on a slope keeps the frame moving on steadily, the rider hops inside it); approaching a take-off with a real drop
// (a lip, a gap, a path's end) the reference eases down beforehand. The reference is held so the rider stays inside
// CAMY.lo..CAMY.hi. The camera follows the reference through a critically damped spring, its speed relative to the
// reference at most CAMY.v view heights per second and its acceleration at most CAMY.a per second squared; the band is a
// hard limit only as a last resort. Horizontally a critically damped spring follows the look-ahead target. No rate switches.
// the snow's height for the camera: averaged around x over +-0.6 s of travel, triangular weights (the frame bends early and
// gently through a chute's end or a crest), up to xMax (the next take-off), as the rider's middle
function groundRef(w, x, v, xMax) { const span = Math.max(240, v * 0.6); let sum = 0; let n = 0; for (let k2 = -6; k2 <= 6; k2++) { const xx = x + span * k2 / 6; if (xx > xMax) break; const yy = w.ground(xx); if (Number.isFinite(yy)) { const wt = 7 - Math.abs(k2); sum += yy * wt; n += wt; } } return n ? sum / n - 35 : null; }
const CAMY = { ground: 0.62, lo: 0.3, hi: 0.68, softLo: 0.36, softHi: 0.6, pre: 0.45, w: 4.2, v: 0.45, a: 1.2, wx: 3.4, ant: 1.0, rk: 10 };
// [M3b] rk: how fast the reference's velocity follows the reference (1/s; it was a fixed 10). debug camY overrides CAMY (tests
// and tuning only: DBGX='{"camY":{"rk":30}}' node tests/camera.js is the variant of the M3b hand-back)
if (DBG.camY && typeof DBG.camY === 'object') Object.assign(CAMY, DBG.camY);
function camFollow(r, w, dt, tx, gx, v, loop, pathEnd, portrait) {
  const sH = H / cam.s; const mid = r.y - 35; const air = !r.grounded && !r.att && !r.crashed;
  let ref; let antS = 0;
  if (r.crashed) ref = OPEN_FALLS.includes(r.crashKind) ? Math.min(mid, cam.refY != null ? cam.refY + 2 : mid) : mid;
  else if (loop) { const near = cam.loopK != null ? cam.loopK : clamp((gx - (loop.entryX - 1700)) / 900, 0, 1); ref = lerp(mid, loop.ye - loop.R + 20 + (CAMY.ground - 0.49) * sH, near); } // the loop: its centre a little above the middle of the view
  else if (air) {
    // a Hermite curve from the take-off (the reference's height and slope there) to the landing (its height, the ground's
    // slope): no step in the reference's velocity when the rider leaves the snow or comes back down
    if (cam.air0 == null) cam.air0 = { x: r.x, y: cam.refY != null ? cam.refY : mid, m: clamp((cam.refV || 0) / Math.max(300, Math.abs(r.vx)), -3, 3), fromGround: !!cam.wasGround };
    const lp = r.lp; if (lp && lp.x > cam.air0.x + 20) { const L = lp.x - cam.air0.x; const u = clamp((r.x - cam.air0.x) / L, 0, 1); const y1 = lp.m != null ? lp.y - 35 : (groundRef(w, lp.x, Math.abs(r.vx), Infinity) ?? lp.y - 35); const m1 = clamp(lp.m != null ? lp.m : w.slope(lp.x), -3, 3); const u2 = u * u; const u3 = u2 * u;
      ref = (2 * u3 - 3 * u2 + 1) * cam.air0.y + (u3 - 2 * u2 + u) * L * cam.air0.m + (-2 * u3 + 3 * u2) * y1 + (u3 - u2) * L * m1;
      const tl = (lp.x - r.x) / Math.max(300, Math.abs(r.vx)); cam.tlAir = tl; if (tl < 0.9) ref = Math.max(ref, y1 - (0.88 - CAMY.ground) * sH); } else ref = cam.refY != null ? cam.refY : mid; // (in the last 0.9 s at least far enough down to have the landing at 88 % of the view)
    // from the snow back onto the snow: simply the smoothed snow under the rider, as on the ground (a hop keeps the frame on
    // its track, a drop ahead bends it early, the landing is seamless); a gap wider than the window keeps the curve
    if (cam.air0.fromGround && !(lp && lp.m != null)) { const g2 = groundRef(w, r.x, Math.abs(r.vx), Infinity); if (g2 != null) ref = g2; }
  } else {
    cam.air0 = null; ref = mid;
    // anticipation: a take-off ahead with a real drop under its flight, within CAMY.ant s: ease the reference down so that by
    // the take-off most of the shift is done (the rider moves up in the view, at most to CAMY.pre)
    let tk = null; if (pathEnd) tk = { x: pathEnd.x, drop: pathEnd.ly - pathEnd.y };
    if (false) for (let i = 0; i < w.gaps.length; i++) { /* (gaps: the ground reference's window sees them coming) */ const g = w.gaps[i]; if (g.x0 > gx && g.x0 - gx < v * CAMY.ant) { if (w.slope(g.x0 - 4) < -0.1) break; /* an up-kicker: the rider rises first, no pre-shift */ if (g.camDrop == null) { const ly = g.lipY != null ? g.lipY : w.ry(g.x0 - 2); const lv = w.launchV(g.x0 - 2, v, 0); const fl = w.flight(g.x0, ly - 1, lv.vx, lv.vy, 3); g.camDrop = fl.open ? 0 : fl.y - ly; } tk = { x: g.x0, drop: g.camDrop }; break; } }
    if (r.grounded) { // the snow under the rider, averaged over +-0.3 s of travel up to the next take-off (known terrain: a kicker or a bump is smoothed out before the rider is on it)
      const g2 = groundRef(w, gx, v, tk ? tk.x - 4 : Infinity); if (g2 != null) { const kk = clamp(((run ? run.t : 0) - (cam.landT || -9)) / 0.3, 0, 1); ref = g2 - Math.max(0, g2 - mid) * kk; } } // (on a crest the rider, not the lower average: blended in over 0.3 s after a landing)
    if (tk && tk.drop > 0.12 * sH) { const tau = (tk.x - gx) / Math.max(400, v); const k = 1 - clamp(tau / CAMY.ant, 0, 1); const e = k * k * (3 - 2 * k); antS = e * Math.min(tk.drop * 0.5, (CAMY.ground - CAMY.pre) * sH); ref += antS; }
  }
  // the band, softly: the reference never asks for the rider outside softLo..softHi
  const sLo = CAMY.softLo;
  if (!r.crashed) { ref = clamp(ref, mid - (CAMY.softHi - CAMY.ground) * sH, mid + (CAMY.ground - sLo) * sH);
    if (air) { let midP = mid + r.vy * 0.2 + 0.5 * G0 * 0.04; if (r.lp) midP = Math.min(midP, r.lp.y - 35); ref = clamp(ref, midP - (CAMY.softHi - CAMY.ground) * sH, midP + (CAMY.ground - sLo) * sH); } } // (in the air also where the rider will be 0.2 s on)
  // the reference's own velocity (the spring follows its motion and corrects towards it within the limits)
  if (!cam.wasGround && r.grounded && !r.att) cam.landT = run ? run.t : 0; cam.wasGround = r.grounded && !r.att; const refV0 = cam.refY != null && dt > 0 ? (ref - cam.refY) / dt : 0; cam.refY = ref;
  // the reference's velocity, smoothed and its change limited (the camera never copies a step in it)
  const longAir = air && r.lp && ((cam.dbg && cam.dbg.big) || (cam.air0 && !cam.air0.fromGround) || r.airT + Math.max(0, r.lp.x - r.x) / Math.max(300, Math.abs(r.vx)) >= CAMZ.fallAir); // [M2-D] (verification) not in an ordinary jump off the snow: a hop down a 0.4-view-high drop (0.66-0.74 s in the air) made the camera travel 6 % of the view (Version 31: 4 %); a big air's frame, a flight off a path and any flight of CAMZ.fallAir s or more keep it
  const aK = longAir && r.lp.y - r.y > 0.3 * sH ? Math.max(1, CAMZ.fall * G0 / (CAMY.a * sH)) : 1; /* [M2-D] in a tall fall (the landing over 30 % of the view height below the rider) the limit is at least CAMZ.fall x gravity: at the closer zoom a falling rider outran the camera (1.2 view heights/s2 is under gravity on screen from 0.63 x base on) */ const aRef = CAMY.a * sH * aK; const refV = cam.refV == null ? refV0 : cam.refV + clamp((refV0 - cam.refV) * Math.min(1, dt * CAMY.rk), -aRef * dt, aRef * dt); cam.refV = refV; cam.dbgF = { ref: Math.round(ref), mid: Math.round(mid), ant: Math.round(antS) };
  const target = ref - (CAMY.ground - 0.5) * sH; // the camera centre that puts the rider's middle at CAMY.ground of the view
  if (cam.vy == null || !cam.ready2) { cam.y = target; cam.vy = refV; cam.vx = 0; cam.ready2 = true; }
  { // vertical: relative state e (camera minus target) and its rate; critically damped, limited in view heights
    const e = cam.y - target; const er = cam.erV != null ? cam.erV : cam.vy - refV; let acc = -CAMY.w * CAMY.w * e - 2 * CAMY.w * er; // (the camera's own motion relative to the reference, carried from step to step: its rate of change is the relative acceleration)
    const aMax = CAMY.a * sH * aK; acc = clamp(acc, -aMax, aMax); let er2 = er + acc * dt; const vMax = CAMY.v * sH; er2 = clamp(er2, -vMax, vMax); cam.erV = er2;
    cam.vy = refV + er2; cam.y += cam.vy * dt;
  }
  { // horizontal: the camera's offset ahead of the rider follows the look-ahead offset through a critically damped spring
    const want = tx - gx; if (cam.ox == null) cam.ox = cam.x - gx; const ex = cam.ox - want; const wx = cam.landPan ? CAM.wxAir : CAMY.wx; const axx = -wx * wx * ex - 2 * wx * (cam.vx || 0); /* (round 23: a landing pan follows faster) */ cam.vx = (cam.vx || 0) + axx * dt; cam.ox += cam.vx * dt; cam.x = gx + cam.ox; }
  // hard limits (last resort): the rider's middle between 30 % and 68 % of the view height, horizontally 8-70 %
  if (!r.crashed) {
    const ry = (mid - cam.y) * cam.s + H / 2; const top = H * CAMY.lo; const bot = H * CAMY.hi;
    if (ry < top) cam.y = mid - (top - H / 2) / cam.s; else if (ry > bot) cam.y = mid - (bot - H / 2) / cam.s;
    const lk = loop ? (cam.loopK || 0) : 0; const airNow = (!r.grounded && !r.att) || cam.landPan; const hard0 = portrait ? Math.min(CAM.sxHard[0], (cam.sxP == null ? 0.25 : cam.sxP) - 0.02) : CAM.sxHard[0]; /* [M2-D] a phone's hard left limit follows its rider shift */ const hlAir = Math.min(hard0, (portrait ? CAM.airMinP : CAM.airMin) - 0.02); cam.hl0 = airNow ? hlAir : Math.min(hard0, (cam.hl0 == null ? hard0 : cam.hl0) + 0.25 * dt); /* after a landing pan the left limit eases back (0.25 widths/s): it stepped, and the rider jumped up to 8 % of the width in one frame */ const hl = lerp(lerp(cam.hl0, 0.36, cam.chaseK || 0), 0.08, lk); const hr = lerp(lerp(CAM.sxHard[1], 0.56, cam.chaseK || 0), 0.7, lk); const rx = (gx - cam.x) * cam.s + W / 2; if (rx < W * hl) cam.x = gx - (W * hl - W / 2) / cam.s; else if (rx > W * hr) cam.x = gx - (W * hr - W / 2) / cam.s; cam.ox = cam.x - gx; // (round 22) outside the loop: the rider between 20 % and 42 % of the width at the very most
  }
}
/* ---------------- particles / popups ---------------- */
function spawn(x, y, vx, vy, life, size, kind) { if (particles.length > 500) particles.shift(); particles.push({ x, y, vx, vy, life, max: life, size, kind }); }
function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]; p.life -= dt; if (p.life <= 0) { particles.splice(i, 1); continue; }
    p.vy += (p.kind === 'spark' ? 600 : 500) * dt; p.vx *= 1 - 1.8 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
  }
  for (let i = popups.length - 1; i >= 0; i--) { const p = popups[i]; p.t += dt; if (p.t > 1.3) popups.splice(i, 1); }
}
function popup(text, x, y, col, size) { if (popups.length > 8) popups.shift(); if (R && Math.abs(x - R.x) < 200) y = Math.min(y, R.y - 96); popups.push({ text, x, y, t: 0, col, size: size || 1 }); } // (round 17) never on the rider
