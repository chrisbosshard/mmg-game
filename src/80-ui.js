/* ======================================================================
 * Run lifecycle, HUD
 * ==================================================================== */
const hud = $('hud');
const hudUp = $('hudUp'); const hudUpIcon = $('hudUpIcon'); const hudUpName = $('hudUpName'); const hudUpBar = $('hudUpBar');
const hudScore = $('hudScore'); const hudHeartsN = $('hudHeartsN'); const hudHearts = $('hudHearts'); const hudRec = $('hudRec'); const hudHint = $('hudHint'); const hudStage = $('hudStage');
// [M3-Q] [M3-N] the plaques: BEST, the hearts multiplier and its gauge. Every HUD write happens only when its value changes (the
// gauge in 1/80 steps, as a transform): no per-frame DOM work
const hudBest = $('hudBest'); const hudBestPlq = $('hudBestPlq'); const hudMult = $('hudMult'); const hudMultN = $('hudMultN'); const hudGauge = $('hudGauge'); const lvStampEl = $('lvStamp');
const HUD_NEW = () => ({ score: -1, hearts: -1, stage: '', best: -1, beaten: null, lv: -1, g: -1 });
let hudLast = HUD_NEW();
function currentRider() { return ROSTER[App.riderIdx] || ROSTER[0]; }
function buildFlags() {
  const out = []; const me = Board.myKey(App.nick); const rec = Board.record();
  Board.entries.slice(0, 10).forEach((e, i) => {
    if (!(e.dist > 0)) return;
    const isMe = e.id === me; const name = Board.displayName(e);
    out.push({ x: e.dist * PX_PER_M, name, label: isMe ? 'Your best' : name.length > 14 ? name.slice(0, 13) + '…' : name, record: rec && e.id === rec.id && i === 0, me: isMe, passed: false, pic: flagImage(RIDER_BY_ID[e.rider]) });
  });
  return out.sort((a, b) => a.x - b.x);
}
function startRun() {
  const rider = currentRider(); Sprites.want(rider.id);
  resetWorld(rider.look, false);
  const rec = Board.record();
  run.recordBest = rec ? rec.best : 0; run.recordName = rec ? Board.displayName(rec) : '';
  run.myBest = Board.myBest(App.nick);
  run.flags = buildFlags().filter((f) => f.x > run.startX + 200);
  App.paused = false; App.frozen = false; Input.clear(); touchButtons(false); Ctl.down = false; Ctl.origin = null;
  hudLast = HUD_NEW(); lvStampClear(); run.gaugeHinted = false;
  renderHudRecord(false);
  hudHint.textContent = howTo(); hudHint.style.opacity = '1'; hudUpgrade(false);
  clearTimeout(hintT); hintT = setTimeout(() => { if (hudHint) hudHint.style.opacity = '0'; }, 5000);
  show('ride'); measureHud();
  if (run.seg.id !== 'zurich') banner(BIOME[run.seg.id].name, 'Tricks ' + multText(biomeMult()));
}
/* rival flags: where the top 10 players' best runs ended */
function checkFlags(r) {
  for (let i = 0; i < run.flags.length; i++) {
    const f = run.flags[i]; if (f.passed || r.x < f.x) continue;
    f.passed = true; run.stats.flagsPassed++;
    if (f.me) { toast('Past your best distance!'); continue; }
    if (f.record) {
      if (run.score > run.recordBest) { if (!run.celebrated) checkRecord(true); else toast('Passed ' + f.name + '!'); }
      else toast('Further than ' + f.name + '!');
    } else toast('Passed ' + f.name + '!');
    Sound.flag();
  }
}
function renderHudRecord(beaten) {
  hudRec.textContent = '';
  hudRec.classList.toggle('beaten', !!beaten);
  if (beaten) { hudRec.append('Ahead of the record! '); const b = el('b', null, fmt(run.recordBest)); hudRec.append(b); return; }
  if (run.recordBest > 0) { hudRec.append('Record '); hudRec.append(el('b', null, fmt(run.recordBest))); hudRec.append(' · ' + run.recordName); }
  else hudRec.append('No record yet: set it!');
}
function updateHud() {
  { const bh = $('bannerHost'); if (bh && bh.firstChild && R && cam) { const ry = H / 2 + (R.y - cam.y) * cam.s; const dim = ry < H * 0.5 || !!(world && world.paths.some((q) => q.mode === 'loop' && R.x > q.entryX - 900 && R.x < q.xe + q.drift + q.R + 300)); if (bh.dataset.dim !== String(dim)) { bh.dataset.dim = String(dim); bh.style.opacity = dim ? '0.25' : '1'; bh.style.transition = 'opacity 0.15s'; } } } // (round 17) the scene banner never sits over the rider
  if (run.score !== hudLast.score) { hudScore.textContent = fmt(run.score); hudLast.score = run.score; }
  { const best = Math.max(run.myBest || 0, run.score); if (best !== hudLast.best) { hudBest.textContent = fmt(best); hudLast.best = best; } // [M3-Q] BEST: your best so far, or this run once it is past it
    const beaten = run.myBest > 0 && run.score > run.myBest; if (beaten !== hudLast.beaten) { hudBestPlq.classList.toggle('beaten', beaten); hudLast.beaten = beaten; } }
  if (run.lv !== hudLast.lv) { hudMultN.textContent = '×' + run.lv; hudMult.dataset.lv = String(run.lv); hudMult.setAttribute('aria-label', 'Hearts multiplier ×' + run.lv); hudLast.lv = run.lv; } // [M3-N]
  { const g = Math.round(gaugeFill() * 80); if (g !== hudLast.g) { hudGauge.style.transform = 'scaleX(' + (g / 80).toFixed(4) + ')'; hudLast.g = g; } }
  const hv = run.hearts; if (hv !== hudLast.hearts) { hudHeartsN.textContent = String(run.hearts); hudLast.hearts = hv; }
  const st = BIOME[run.seg.id].name + ' · Tricks ' + multText(biomeMult());
  if (st !== hudLast.stage && hudStage) { hudStage.textContent = st; hudLast.stage = st; }
}
// [M3-Q] (round 27) the HUD's tone switching (round 24/25: snow or ink type by the scene's colour) is gone: the plaques bring
// their own ground, legible on every scene
// the HUD groups' size, for the canvas popups and callouts to keep clear of (measured here, never per frame)
function measureHud() {
  requestAnimationFrame(() => { try { const l = hud.querySelector('.hud-l').getBoundingClientRect(); const r = hud.querySelector('.hud-r').getBoundingClientRect(); if (l.width > 0) { HUDBOX.lW = Math.round(l.right); HUDBOX.lH = Math.round(Math.max(l.bottom, 40) + 30); /* room for the power-up row */ HUDBOX.rW = Math.round(W - r.left); HUDBOX.rH = Math.round(r.bottom); } } catch (e) { /* keep the defaults */ } });
}
// [M3-N] a level up; a level down is quiet. [M3b item 6] (the user: make it more obvious that the multiplier has risen) a big
// stamp in the middle ("x3" on the coral plaque, "Hearts" under it; "Max" at x5), the HUD badge pulses and glows once and a
// few hearts burst from it, a short rising sound. A newer level up replaces the stamp. Under reduced motion: a fade only,
// no pop, no burst. App.lvStamp tells the trick callout where the stamp is while it shows (the callout sits under it)
let lvT = 0;
const LV_HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 21s-7.5-4.6-9.6-9.3C.9 8.2 3 4.5 6.6 4.5c2.1 0 3.6 1.2 4.4 2.6.8-1.4 2.3-2.6 4.4-2.6 3.6 0 5.7 3.7 4.2 7.2C19.5 16.4 12 21 12 21z"/></svg>';
function lvStampClear() { clearTimeout(lvT); lvStampEl.hidden = true; lvStampEl.textContent = ''; App.lvStamp = null; }
function hudLevelUp(lv) {
  if (demo) return; if (window.__mmgToasts) window.__mmgToasts.push('level: ' + lv);
  const max = lv >= GAUGE.max; const pw = clamp(H * 0.17, 128, 176); const hh = pw * 96 / 134 + 24; // the stamp's size (as the CSS sets it)
  const top = Math.round(W < H ? Math.max(H * 0.16, HUDBOX.lH + 10) : Math.max(H * 0.13, 64)); // below the HUD on a phone, in the upper middle on a wide screen
  lvStampEl.style.setProperty('--lvy', top + 'px'); lvStampEl.textContent = ''; // (re-made: the animation starts over, never two at once)
  const inner = el('div', 'in'); const plq = el('div', 'lvp'); plq.append(el('span', 'n', '×' + lv)); inner.append(plq, el('span', 'tag', max ? S.lvStampMax : S.lvStamp)); lvStampEl.append(inner); lvStampEl.hidden = false;
  App.lvStamp = { at: performance.now(), bottom: top + hh * 1.0, lv };
  clearTimeout(lvT); lvT = setTimeout(lvStampClear, 1250);
  // the HUD badge: one pulse with a glow, hearts bursting from it (Web Animations: nothing re-laid out)
  const mxp = hudMult.querySelector('.mxp'); const rm = reduceMotion.matches;
  if (mxp && mxp.animate) try { mxp.animate(rm ? [{ filter: 'none' }, { filter: 'drop-shadow(0 0 10px rgba(255, 214, 150, 0.95))' }, { filter: 'none' }] : [{ transform: 'scale(1)', filter: 'none' }, { transform: 'scale(1.28)', filter: 'drop-shadow(0 0 12px rgba(255, 214, 150, 0.95))', offset: 0.3 }, { transform: 'scale(1)', filter: 'none' }], { duration: 650, easing: 'ease-out' }); } catch (e) { /* ignore */ }
  if (!rm && hudMult.animate) for (let i = 0; i < 6; i++) {
    const h = el('span', 'lvheart'); h.innerHTML = LV_HEART; hudMult.append(h); const an = -Math.PI * (0.1 + 0.8 * i / 5) /* fanned out downwards, onto the scene */ + (Math.random() - 0.5) * 0.3; const d = 34 + Math.random() * 18;
    try { const A = h.animate([{ transform: 'translate(0, 0) scale(0.5)', opacity: 1 }, { transform: `translate(${(Math.cos(an) * d).toFixed(1)}px, ${(-Math.sin(an) * d * 0.8 + 6).toFixed(1)}px) scale(1)`, opacity: 0 }], { duration: 650 + i * 30, easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)' }); A.onfinish = () => h.remove(); } catch (e) { h.remove(); }
  }
  Sound.levelUp(lv);
}
// [M3-N] the first time the gauge moves in a run, during the first three runs on this device: one line on what it does
function gaugeHintOnce() {
  if (demo || !run || run.gaugeHinted || hintBusy()) return; run.gaugeHinted = true; // never over another hint (a hazard's first-meeting hint matters more): tried again at the next gauge move
  const n = Number(lsGet('mmgride.gaugeHints')) || 0; if (n >= 3) return; lsSet('mmgride.gaugeHints', String(n + 1)); showHint(S.gaugeHint, 'gauge');
}
// the active upgrade: icon, name and a draining timer bar
function hudUpgrade(fresh) {
  const u = R && R.up;
  if (!u || demo) { if (!hudUp.hidden) hudUp.hidden = true; hudUp.dataset.kind = ''; return; }
  if (fresh || hudUp.dataset.kind !== u.kind) {
    hudUp.hidden = false; hudUp.dataset.kind = u.kind; hudUpName.textContent = UPGRADES[u.kind].name;
    const d = Math.min(2, window.devicePixelRatio || 1); hudUpIcon.width = hudUpIcon.height = Math.round(36 * d);
    const g = hudUpIcon.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, 36, 36); drawUpgradeIcon(g, u.kind, 18, 18, 16, 0);
    hudUp.style.setProperty('--c', UPGRADES[u.kind].col);
  }
  const q = Math.round(clamp(u.t / u.dur, 0, 1) * 100); if (q !== hudUpQ || fresh) { hudUpQ = q; hudUpBar.style.transform = 'scaleX(' + (q / 100).toFixed(2) + ')'; } // [M3-Q] written only when it changes (1/100 steps)
}
let hudUpQ = -1;
let hintT = 0;
function showHint(txt, tag) { hudHint.textContent = txt; hudHint.style.opacity = '1'; clearTimeout(hintT); hintT = setTimeout(() => { hudHint.style.opacity = '0'; }, txt.length > 70 ? 4200 : 2600); if (window.__mmgToasts) window.__mmgToasts.push((tag ? 'hint(' + tag + '): ' : 'hint: ') + txt); } // [M3-N] tag: the gauge hint is logged apart from the control and hazard hints
const hintBusy = () => hudHint.style.opacity === '1' && hudHint.textContent !== ''; // [M3-N] a hint is on screen now
let pulseT = 0;
function heartPulse() { hudHearts.classList.add('pulse'); clearTimeout(pulseT); pulseT = setTimeout(() => hudHearts.classList.remove('pulse'), 140); }
function checkRecord(force) {
  if (!run.celebrated && run.recordBest > 0 && run.score > run.recordBest) {
    run.celebrated = true; renderHudRecord(true); Sound.record();
    banner(S.newRecord, 'You passed ' + run.recordName);
    for (let i = 0; i < 40; i++) spawn(R.x + (Math.random() - 0.5) * 200, R.y - 120 - Math.random() * 100, (Math.random() - 0.5) * 500 + R.vx, -Math.random() * 400, 1.2, 3 + Math.random() * 3, 'spark');
  } else if (!force && !run.pbShown && run.myBest > 0 && run.score > run.myBest && !(run.recordBest > 0 && run.score > run.recordBest)) {
    run.pbShown = true; toast(S.personalBest + '!');
  }
}
function banner(a, b) {
  const host = $('bannerHost'); host.textContent = ''; App.bannerAt = performance.now(); // callouts keep below it while it shows
  const d = el('div', 'banner' + (a === S.newRecord ? ' rec' : '')); d.append(el('div', 'b1 plq', a)); if (b) d.append(el('div', 'b2 tag', b)); host.append(d); // [M3-Q] on plaques
  setTimeout(() => { if (d.parentNode) d.remove(); }, 2700);
}
let toastT = 0;
function toast(msg) {
  if (demo) return;
  const host = $('toastHost'); host.textContent = ''; const d = el('div', 'toast tag', msg); host.append(d); /* [M3-Q] a snow tag */
  clearTimeout(toastT); toastT = setTimeout(() => { host.textContent = ''; }, 2400);
  if (window.__mmgToasts) window.__mmgToasts.push(msg);
}
async function finishRun() {
  const rider = currentRider();
  const r = { score: run.score, hearts: run.hearts, heartPts: run.heartPts, rider: rider.id, charity: App.charityId, nick: App.nick || 'Someone', metres: run.metres, dist: Math.floor(run.maxX / PX_PER_M), flips: run.flipsTotal, kind: R.crashKind, biome: BIOME[run.seg.id].name, biomes: run.biomesDone + 1,
    distPts: run.distPts, tricks: run.tricks, lvMax: run.stats.lvMax }; // [M3-N] the breakdown on the end sheet; heartPts also goes to the board
  const prevRecord = run.recordBest;
  App.lastRun = r;
  renderOver(r, null, prevRecord);
  show('over');
  const res = await Board.submit(r);
  if (App.lastRun === r) renderOver(r, res, prevRecord);
}

/* ======================================================================
 * Screens
 * ==================================================================== */
const screens = {}; document.querySelectorAll('.screen').forEach((s) => { screens[s.dataset.screen] = s; });
function snapshotHot() {
  try {
    const hot = window.claude && window.claude.hot;
    if (hot && typeof hot.snapshot === 'function') hot.snapshot({ screen: App.screen === 'ride' || App.screen === 'pause' || App.screen === 'over' ? 'charity' : App.screen, rider: currentRider().id, charity: App.charityId });
  } catch (e) { /* ignore */ }
}
// [M3-E] the title and the two screens just before a ride (rider choice, charity) run the start scene's demo world unseen under
// their still picture, as every menu did before Version 33: the backdrop strips, props, obstacles and hearts it meets are then made before
// the ride, which opens on its scenery without a stall at its first hazards (tools/ridestart.js, tools/startfps*.js)
const DEMO_BEHIND = { title: true, roster: true, charity: true };
function show(name) {
  const from = App.screen;
  if (name !== 'pause') App.prevScreen = from === 'pause' ? App.prevScreen : from;
  App.screen = name;
  Object.keys(screens).forEach((k) => { screens[k].hidden = k !== name; });
  hud.hidden = !(name === 'ride' || name === 'pause');
  if (name === 'ride' || name === 'pause') { if (name === 'ride') { App.paused = false; demo = false; } }
  else if (!(name === 'over') && (!R || !demo)) { resetWorld(currentRider().look, true); }
  if (name === 'board' || name === 'over') Board.startPolling(); else Board.stopPolling();
  if (name === 'title') renderTitle();
  if (name === 'roster') renderRosterSel(true);
  if (name === 'charity') renderCharity();
  if (name === 'board') renderBoard();
  if (name === 'howto') renderHowto();
  preloadNext(name);
  const focusMap = { title: 'btnPlay', roster: null, charity: null, over: 'btnAgain', board: 'boardBack', pause: 'btnResume', howto: 'btnHowtoPlay' };
  requestAnimationFrame(() => {
    let f = focusMap[name] ? $(focusMap[name]) : null;
    if (name === 'roster') f = gridEl.children[App.riderIdx];
    if (name === 'charity') f = charEl.querySelector('[aria-checked="true"]') || charEl.firstElementChild;
    if (name === 'ride') { if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); }
    else if (f) try { f.focus({ preventScroll: name !== 'roster' }); } catch (e) { f.focus(); }
  });
  snapshotHot();
}

/* [M3-Q] the menus stand on the pack's still pictures (CSS backgrounds of the screens): the next screen's picture is asked for
   while this one shows, so it is there when the button is pressed (each picture once: the browser cache does the rest) */
const MENU_BG = { title: 'gameplay', howto: 'gameplay', roster: 'rider', charity: 'charity', board: 'charity' };
const MENU_NEXT = { title: ['rider'], howto: ['rider'], roster: ['charity'], charity: [], board: ['rider'], over: ['rider', 'charity'] };
const bgAsked = new Set();
function preloadNext(name) {
  for (const k of MENU_NEXT[name] || []) { if (bgAsked.has(k)) continue; bgAsked.add(k); const im = new Image(); im.decoding = 'async'; im.src = 'art/ui/scene-' + k + '.webp'; }
}
const isMenu = (n) => n in MENU_BG;
/* title */
function renderTitle() {
  const logo = $('ttl'); logo.textContent = '';
  // (round 24) the wordmark: a leading all-caps word ("MMG") as a small mark over the name; [M3-Q] the name on the snow plaque
  const parts = S.title.split(' '); const mark = parts.length > 1 && /^[A-Z0-9&]{2,5}$/.test(parts[0]) ? parts[0] : '';
  if (mark) { logo.append(el('span', 'wm-mark', mark)); logo.append(el('span', 'sr', ' ')); }
  logo.append(el('span', 'plq wm-name', mark ? parts.slice(1).join(' ') : S.title));
  $('ttlKicker').textContent = S.footer || S.tagline; $('ttlKicker').hidden = !(S.footer || S.tagline); // the Christmas line under the plaque
  $('ttlTag').textContent = S.tagline; /* shown on the charity screen as its intro line */ $('btnPlay').textContent = S.play; $('btnBoard').textContent = S.leaderboard; $('ttlFoot').textContent = S.footer; $('btnHowto').textContent = S.howToTitle;
  const rl = $('ttlRecord'); rl.textContent = '';
  const rec = Board.record();
  if (rec) { rl.append('Record to beat: '); rl.append(el('b', null, fmt(rec.best))); rl.append(' by ' + Board.displayName(rec)); }
}

/* roster */
const gridEl = $('grid');
function buildGrid() {
  gridEl.textContent = '';
  ROSTER.forEach((r, i) => {
    const b = el('button', 'tile'); b.type = 'button'; b.setAttribute('role', 'option'); b.dataset.i = String(i);
    b.setAttribute('aria-label', r.name + (r.role ? ', ' + r.role : ''));
    const ph = el('div', 'ph'); ph.append(riderPicture(r, 96)); b.append(ph);
    b.append(el('div', 'nm', r.name)); b.append(el('div', 'rl', r.role));
    b.addEventListener('click', () => { if (App.riderIdx === i && b.getAttribute('aria-selected') === 'true' && lastTileTap.i === i && now() - lastTileTap.t < 4000) { confirmRider(); return; } lastTileTap = { i, t: now() }; App.riderIdx = i; renderRosterSel(false); Sound.click(); });
    b.addEventListener('dblclick', () => confirmRider());
    gridEl.append(b);
  });
}
let lastTileTap = { i: -1, t: 0 };
function renderRosterSel(scroll) {
  $('rosterH').textContent = S.chooseRider;
  const r = currentRider();
  Array.from(gridEl.children).forEach((b, i) => { const on = i === App.riderIdx; b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; });
  const pv = $('pvPhoto'); pv.textContent = ''; pv.append(riderSpriteLarge(r) || riderPicture(r, 360)); Sprites.want(r.id); // the full-body sprite on the confirmation
  $('pvName').textContent = r.name; $('pvRole').textContent = r.role;
  $('btnRider').textContent = S.confirmRider.replace('{name}', r.name.split(' ').filter((p) => !/^(dr|prof)\.?$/i.test(p))[0] || r.name);
  placeRiderButton();
  if (scroll) { const t = gridEl.children[App.riderIdx]; if (t && t.scrollIntoView) t.scrollIntoView({ block: 'nearest' }); }
  snapshotHot();
}
function gridCols() {
  const kids = gridEl.children; if (!kids.length) return 1; const top = kids[0].offsetTop; let n = 0;
  for (let i = 0; i < kids.length; i++) { if (kids[i].offsetTop !== top) break; n++; } return Math.max(1, n);
}
gridEl.addEventListener('keydown', (e) => {
  const n = ROSTER.length; let i = App.riderIdx; const c = gridCols();
  if (e.key === 'ArrowRight') i = Math.min(n - 1, i + 1); else if (e.key === 'ArrowLeft') i = Math.max(0, i - 1);
  else if (e.key === 'ArrowDown') i = Math.min(n - 1, i + c); else if (e.key === 'ArrowUp') i = Math.max(0, i - c);
  else if (e.key === 'Home') i = 0; else if (e.key === 'End') i = n - 1;
  else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); confirmRider(); return; }
  else return;
  e.preventDefault(); if (i !== App.riderIdx) { App.riderIdx = i; renderRosterSel(true); gridEl.children[i].focus(); Sound.click(); }
});
function confirmRider() { Sprites.want(currentRider().id); lsSet('mmgride.last', JSON.stringify({ rider: currentRider().id, charity: App.charityId })); show('charity'); }
$('btnRider').addEventListener('click', confirmRider);

/* [M3-Q] one CONTINUE button: in the stage on a wide screen, under the tray on a phone held upright (moved, not copied, so
   its id, focus order and tests stay the same) */
const phoneMQ = window.matchMedia ? window.matchMedia('(orientation: portrait) and (max-width: 720px)') : null;
function placeRiderButton() {
  const b = $('btnRider'); const host = phoneMQ && phoneMQ.matches ? document.querySelector('#scr-roster .bottombar') : document.querySelector('#scr-roster .rs-go');
  if (host && b.parentNode !== host) host.append(b);
}
if (phoneMQ) { const f = () => placeRiderButton(); if (phoneMQ.addEventListener) phoneMQ.addEventListener('change', f); else if (phoneMQ.addListener) phoneMQ.addListener(f); }
// [M3-Q] the role line on the nameplate: config showRoleLine (shown by default)
if (CFG.showRoleLine === false) document.documentElement.dataset.role = 'off';

/* charity */
const charEl = $('charities');
function renderCharity() {
  $('charH').textContent = S.chooseCharity; $('ttlTag').textContent = S.tagline; $('nickLabel').textContent = S.nickLabel; $('btnStart').textContent = S.startRide; $('howto').textContent = howTo();
  const nick = $('nick'); nick.placeholder = S.nickPlaceholder; if (document.activeElement !== nick) nick.value = App.nick;
  $('nickNote').textContent = Board.mode === 'shared' ? 'Shown when your claude.ai name isn’t available. Remembered on this device.' : 'Remembered on this device. You can change it any time.';
  charEl.textContent = '';
  if (!App.charityId) App.charityId = null;
  CHARITIES.forEach((c) => {
    const b = el('button', 'charity'); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', App.charityId === c.id ? 'true' : 'false');
    b.tabIndex = (App.charityId ? App.charityId === c.id : c === CHARITIES[0]) ? 0 : -1;
    b.style.setProperty('--c', c.color);
    const ic = el('span', 'ci'); ic.setAttribute('aria-hidden', 'true'); ic.style.backgroundImage = 'url(art/ui/icon-' + c.icon + '.svg)'; b.append(ic); // [M3-Q] the card's picture
    b.append(el('span', 'cn', c.name)); if (c.blurb) b.append(el('span', 'cb', c.blurb));
    b.addEventListener('click', () => { App.charityId = c.id; Sound.click(); renderCharity(); const n = charEl.children[CHARITIES.indexOf(c)]; if (n) n.focus(); snapshotHot(); });
    charEl.append(b);
  });
  $('btnStart').disabled = !App.charityId;
  { const ch = CHARITY_BY_ID[App.charityId]; $('charBlurb').textContent = ch ? ch.blurb : S.tagline; } // [M3-Q] the chosen charity's line under the cards (the tagline before a choice)
}
charEl.addEventListener('keydown', (e) => {
  const dirs = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }; if (!(e.key in dirs)) return;
  e.preventDefault(); let i = CHARITIES.findIndex((c) => c.id === App.charityId); if (i < 0) i = 0; else i = (i + dirs[e.key] + CHARITIES.length) % CHARITIES.length;
  App.charityId = CHARITIES[i].id; renderCharity(); charEl.children[i].focus(); snapshotHot();
});
$('nick').addEventListener('input', (e) => { App.nick = cleanText(e.target.value, 24); lsSet('mmgride.nick', App.nick); });
$('nick').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); beginFromCharity(); } });
function beginFromCharity() {
  if (!App.charityId) { toast('Pick a charity first'); return; }
  App.nick = cleanText($('nick').value, 24); lsSet('mmgride.nick', App.nick);
  if (!App.nick) { toast('Type a name for the leaderboard'); $('nick').focus(); return; }
  lsSet('mmgride.last', JSON.stringify({ rider: currentRider().id, charity: App.charityId }));
  startRun();
}
$('btnStart').addEventListener('click', beginFromCharity);

/* start scene (config chooseStartBiome): the same picker on the charity screen and on the game-over card */
(function startScenePicker() {
  const rows = Array.from(document.querySelectorAll('.startrow'));
  if (!START_PICK) { rows.forEach((r) => { r.hidden = true; }); return; }
  const sels = rows.map((r) => r.querySelector('select'));
  sels.forEach((sel) => {
    sel.append(new Option('Normal start (' + BIOME[BIOME_ORDER[0]].name + ')', ''));
    BIOME_IDS.forEach((id) => sel.append(new Option(BIOME[id].name, id)));
    sel.value = App.startBiome;
    sel.addEventListener('change', () => { App.startBiome = BIOME[sel.value] ? sel.value : ''; lsSet('mmgride.start', App.startBiome); sels.forEach((o) => { o.value = App.startBiome; }); Art.prime(startScene()); if (demo && DEMO_BEHIND[App.screen]) resetWorld(currentRider().look, true); }); // [M3-E] the chosen scene's art first
    sel.addEventListener('keydown', (e) => e.stopPropagation()); // arrow keys and Space belong to the list here
  });
})();

/* game over */
const CRASH_TITLES = { rock: 'Rocked', land: 'Wipeout', ice: 'The snow bridge gave way', thinice: 'The snow bridge gave way', branch: 'Branch', icicles: 'Icicles' }; // (round 24) without the exclamation marks
['crevasse', 'canyon', 'lava', 'stream', 'floe', 'jetty', 'deck', 'quay', 'steps', 'harbour', 'inlet'].forEach((k) => { CRASH_TITLES[k] = 'Into the gorge'; });
function renderOver(r, res, prevRecord) {
  const rider = RIDER_BY_ID[r.rider] || currentRider(); const ch = CHARITY_BY_ID[r.charity];
  const av = $('overAvatar'); av.textContent = ''; av.append(riderThumb(rider, 56)); // the full-body thumb where there is one
  $('overH').textContent = CRASH_TITLES[r.kind] || 'Wipeout';
  $('overSub').textContent = rider.name + (ch ? ' · riding for ' + ch.name : '');
  $('overScore').textContent = fmt(r.score);
  const st = $('overStats'); st.textContent = '';
  // [M3-Q] [M3-N] the score breakdown: distance, hearts (with the highest multiplier reached), tricks; each with its points
  const hp = r.heartPts != null ? r.heartPts : r.hearts * SCORE.heart; const tp = r.tricks != null ? r.tricks : Math.max(0, r.score - hp - (r.distPts || r.metres));
  const row = (k, sub, v, lv) => { const s = el('div', 'stat'); const dt = el('dt', null, k); if (sub) dt.append(el('small', null, sub)); s.append(dt); const dd = el('dd', null, v); if (lv) dd.append(lv); s.append(dd); st.append(s); };
  row('Distance', fmt(r.metres) + ' m', fmt(r.distPts != null ? r.distPts : r.metres));
  row('Hearts', r.hearts + (r.hearts === 1 ? ' heart' : ' hearts'), fmt(hp), r.lvMax > 1 ? el('span', 'lvtag', 'best ×' + r.lvMax) : null);
  row('Tricks', r.flips + (r.flips === 1 ? ' flip' : ' flips'), fmt(tp));
  { const rc = $('overReached'); rc.textContent = ''; rc.append('Reached '); rc.append(el('b', null, r.biome)); if (r.biomes > 1) rc.append(' · ' + r.biomes + ' places'); }
  const bd = $('overBadges'); bd.textContent = ''; const note = $('overNote'); note.textContent = '';
  if (!res) { note.textContent = 'Saving…'; }
  else {
    const prevBest = res.prevBest || 0;
    if (r.score > 0 && r.score > prevRecord) bd.append(el('span', 'badge rec', 'New overall record'));
    else if (r.score > prevBest && prevBest > 0) bd.append(el('span', 'badge pb', 'New personal best'));
    else if (prevBest === 0 && r.score > 0) bd.append(el('span', 'badge', 'First run on the board'));
    else bd.append(el('span', 'chip', 'Your best: ' + fmt(prevBest)));
    const key = Board.myKey(r.nick); const best = Math.max(r.score, prevBest);
    const rk = Board.rankOf(best, key); bd.append(el('span', 'chip', 'Rank #' + rk.rank + ' of ' + rk.total));
    note.textContent = res.note || (Board.mode === 'local' ? 'Saved on this device only.' : '');
  }
  $('btnAgain').textContent = S.rideAgain; $('btnChange').textContent = S.changeRider; $('btnOverBoard').textContent = S.leaderboard;
  renderDonate($('overDonate'), r.charity);
}
// [M3-Q] the donation split as it stands (small bars with the charities' pictures), on the end sheet
function renderDonate(host, mine) {
  host.textContent = ''; if (!Board.entries.length) return; const { per } = Board.split();
  host.append(el('div', 'dl', S.donationTitle));
  CHARITIES.forEach((c) => { const pct = per[c.id] || 0; const d = el('div', 'dbar'); const ic = el('span', 'ic'); ic.style.backgroundImage = 'url(art/ui/icon-' + c.icon + '.svg)'; d.append(ic);
    d.append(el('span', 'nm', c.name + (c.id === mine ? ' (yours)' : ''))); d.append(el('span', 'pc', pct + ' %')); d.append(el('span', null)); const tr = el('span', 'tr'); const f = el('i'); f.style.width = clamp(pct, 0, 100) + '%'; tr.append(f); d.append(tr); host.append(d); });
}
$('btnAgain').addEventListener('click', () => startRun());
$('btnChange').addEventListener('click', () => show('roster'));
$('btnOverBoard').addEventListener('click', () => show('board'));

/* leaderboard */
let boardBackTo = 'title';
function renderBoard() {
  $('boardH').textContent = S.leaderboard; $('btnBoardPlay').textContent = S.play; $('splitH').textContent = S.donationTitle;
  const live = Board.mode !== 'local' && !(Board.mode === 'rest' && !Board.restOnline);
  const chip = $('boardMode'); chip.textContent = live ? S.sharedBoard + ' · live' : S.localBoard; chip.className = 'chip' + (live ? ' live' : '');
  $('boardNote').textContent = Board.note;
  const list = $('boardList'); list.textContent = '';
  const me = Board.myKey(App.nick);
  if (!Board.entries.length) { list.append(el('li', 'empty', 'No runs yet. Be the first on the board!')); }
  Board.entries.forEach((e, i) => {
    const li = el('li', 'lrow' + (e.id === me ? ' me' : ''));
    li.append(el('span', 'rk', String(i + 1)));
    const av = el('span', 'avatar'); const rider = RIDER_BY_ID[e.rider]; if (rider) av.append(riderPicture(rider, 40)); li.append(av);
    const who = el('div', 'who'); who.append(el('div', 'pn', Board.displayName(e)));
    const ch = CHARITY_BY_ID[e.charity]; const meta = el('div', 'meta');
    const dot = el('i'); if (ch) dot.style.setProperty('--c', ch.color); meta.append(dot);
    meta.append((rider ? rider.name : 'Unknown rider') + ' · ' + (ch ? ch.name : 'No charity')); who.append(meta); li.append(who);
    li.append(el('span', 'sc', fmt(e.best)));
    list.append(li);
  });
  // donation split
  const sp = $('split'); sp.textContent = '';
  sp.append(el('p', 'rule', S.donationRule));
  const { per, open, podium } = Board.split();
  const money = (pct) => { if (DONATION.pot == null) return ''; try { return ' · ' + new Intl.NumberFormat('de-CH', { style: 'currency', currency: DONATION.currency, maximumFractionDigits: 0 }).format(DONATION.pot * pct / 100); } catch (e) { return ' · ' + DONATION.currency + ' ' + fmt(DONATION.pot * pct / 100); } };
  CHARITIES.forEach((c) => {
    const pct = per[c.id] || 0; const row = el('div', 'sbar'); row.style.setProperty('--c', c.color);
    const top = el('div', 'top'); const nm = el('span', null); const ic = el('i'); ic.style.backgroundImage = 'url(art/ui/icon-' + c.icon + '.svg)'; nm.append(ic); nm.append(c.name); top.append(nm); /* [M3-Q] with the card's picture */ top.append(el('span', null, pct + ' %' + money(pct))); row.append(top);
    const tr = el('div', 'track'); const fill = el('div', 'fill'); fill.style.width = clamp(pct, 0, 100) + '%'; tr.append(fill); row.append(tr); sp.append(row);
  });
  if (open > 0) { const row = el('div', 'sbar'); const top = el('div', 'top'); top.append(el('span', null, 'Not yet assigned')); top.append(el('span', null, open + ' %' + money(open))); row.append(top); sp.append(row); }
  const pod = el('ol', 'podium');
  podium.forEach(({ e, pct }, i) => { const li = el('li'); li.append((i + 1) + '. '); li.append(el('b', null, Board.displayName(e))); const ch = CHARITY_BY_ID[e.charity]; li.append(' → ' + (ch ? ch.name : 'no charity') + ' (' + pct + ' %)'); pod.append(li); });
  if (podium.length) sp.append(pod);
}
function openBoard(from) { boardBackTo = from; show('board'); }
$('btnBoard').addEventListener('click', () => openBoard('title'));
$('btnOverBoard').addEventListener('click', () => { boardBackTo = 'over'; });
$('boardBack').addEventListener('click', () => show(boardBackTo === 'over' && App.lastRun ? 'over' : 'title'));
$('btnBoardPlay').addEventListener('click', () => show('roster'));
$('btnPlay').addEventListener('click', () => show('roster'));
$('btnHowto').addEventListener('click', () => show('howto'));
$('btnHowtoPlay').addEventListener('click', () => show('roster'));
/* [M3-Q] how to play: the controls (keyboard or touch, as this device has), the hearts multiplier, the power-ups */
function renderHowto() {
  $('howtoH').textContent = S.howToTitle; $('btnHowtoPlay').textContent = S.play;
  const g = $('howtoGrid'); g.textContent = '';
  const ico = (d) => '<svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
  const cards = TOUCH ? [
    ['Race and jump', ico('<path d="M5 24 L27 14"/><path d="M9 12 l4 -5 l4 5"/>'), 'Hold the screen to race. Let go to jump: the longer the race, the bigger the jump.'],
    ['Brake', ico('<path d="M19 8 L11 16 L19 24"/><path d="M23 8 v16"/>'), 'Hold the brake button (bottom left) to slow down. It also cancels a jump you were holding for.'],
    ['Flips and grabs', ico('<path d="M8 18 a8 8 0 1 1 8 8"/><path d="M5 15 l3 3 l3 -3"/>'), 'In the air: hold the brake button to backflip, tap it to grab. Land with the board flat on the snow.']
  ] : [
    ['Race and jump', ico('<path d="M5 24 L27 14"/><path d="M9 12 l4 -5 l4 5"/>'), 'Hold <kbd>Space</kbd> (or <kbd>↑</kbd> <kbd>W</kbd>) to race. Let go to jump: the longer the race, the bigger the jump.'],
    ['Brake', ico('<path d="M19 8 L11 16 L19 24"/><path d="M23 8 v16"/>'), 'Hold <kbd>←</kbd> to slow down. It also cancels a jump you were holding for.'],
    ['Flips and grabs', ico('<path d="M8 18 a8 8 0 1 1 8 8"/><path d="M5 15 l3 3 l3 -3"/>'), 'In the air: <kbd>←</kbd> backflip, <kbd>→</kbd> front flip, <kbd>↓</kbd> grab. Land with the board flat on the snow.']
  ];
  cards.push(['Hearts multiplier', ico('<path d="M16 26 s-9 -5.5 -11 -11 C3.5 10.5 6 6.5 10 6.5 c2.6 0 4.6 1.5 6 3.4 c1.4 -1.9 3.4 -3.4 6 -3.4 c4 0 6.5 4 5 8.5 C25 20.5 16 26 16 26z"/>'), 'Tricks fill the gauge under the ×. Full: every heart is worth more, up to ×5. Keep tricking or it drains on the snow.']);
  cards.push(['Shield and magnet', ico('<path d="M16 4 c5 1.5 9 1.5 10 2 c0 9 -3 16 -10 21 c-7 -5 -10 -12 -10 -21 c1 -0.5 5 -0.5 10 -2z"/>'), 'The shield shatters an obstacle (not a hole). The magnet pulls hearts to you.']);
  cards.push(['Ride for a cause', ico('<path d="M4 26 L13 10 L18 18 L21 14 L28 26z"/>'), TOUCH ? 'Pause with the button top right. Your best run counts for your charity on the board.' : '<kbd>Esc</kbd> pauses, <kbd>Tab</kbd> freezes the picture. Your best run counts for your charity on the board.']);
  for (const [h, icon, txt] of cards) { const c = el('div', 'card'); const hh = el('h3'); hh.innerHTML = icon; hh.append(h); c.append(hh); const p = el('p'); p.innerHTML = txt; c.append(p); g.append(c); } // (fixed text of this file only)
}
document.querySelectorAll('[data-back]').forEach((b) => b.addEventListener('click', () => show(b.dataset.back)));
Board.onChange(() => {
  if (App.screen === 'board') renderBoard();
  if (App.screen === 'title') renderTitle();
  if (App.screen === 'charity') $('nickNote').textContent = Board.mode === 'shared' ? 'Shown when your claude.ai name isn’t available. Remembered on this device.' : 'Remembered on this device. You can change it any time.';
});

/* pause / mute */
function pause() { if (App.screen !== 'ride') return; App.frozen = false; App.paused = true; Input.clear(); touchButtons(false); Ctl.down = false; Ctl.origin = null; renderHelp(); show('pause'); }
function resume() { App.paused = false; App.screen = 'ride'; screens.pause.hidden = true; hud.hidden = false; lastFrame = now(); acc = 0; if (document.activeElement) document.activeElement.blur(); }
$('btnPause').addEventListener('click', (e) => { e.stopPropagation(); pause(); });
$('btnResume').addEventListener('click', resume);
$('btnQuit').addEventListener('click', () => { App.paused = false; show('title'); });
const muteBtn = $('btnMute');
function renderMute() {
  muteBtn.setAttribute('aria-pressed', Sound.muted ? 'true' : 'false'); muteBtn.setAttribute('aria-label', Sound.muted ? 'Unmute sound' : 'Mute sound');
  muteBtn.innerHTML = Sound.muted
    ? '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>'
    : '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.5a8 8 0 0 1 0 11"/></svg>';
}
muteBtn.addEventListener('click', (e) => { e.stopPropagation(); Sound.setMuted(!Sound.muted); renderMute(); muteBtn.blur(); });
renderMute();
document.addEventListener('visibilitychange', () => { if (document.hidden && App.screen === 'ride') pause(); });

/* ======================================================================
 * Input
 * ==================================================================== */
const REVIEW_FREEZE = CFG.reviewFreeze !== false;
function toggleFreeze() {
  if (App.screen !== 'ride' || App.paused) return;
  App.frozen = !App.frozen; heldKeys.clear(); Input.clear(); touchButtons(false);
  if (!App.frozen) { lastFrame = now(); acc = 0; }
}
const canRide = () => App.screen === 'ride' && !App.paused && !App.frozen;
window.addEventListener('pointerdown', () => Sound.unlock(), true);
window.addEventListener('keydown', () => Sound.unlock(), true);
// (round 22) the main button: a left click or a touch anywhere on the screen (the brake button is its own element): held =
// race, released = jump; Space, W / ArrowUp and ArrowRight / D the same; the brake: the button bottom left (touch) or
// ArrowLeft / A
function press(src) { if (!canRide()) return; if (!Input.held) Input.push(true, src); Input.held = true; }
function releaseCheck() { const h = Input.pointers.size > 0 || Input.keys > 0; if (Input.held && !h) Input.push(false); Input.held = h; }
canvas.addEventListener('pointerdown', (e) => {
  if (App.screen !== 'ride') return; e.preventDefault();
  if (e.pointerType === 'touch' || e.pointerType === 'pen') showTouchpad(); else if (e.button !== 0) return;
  if (!canRide()) return; Input.pointers.add(e.pointerId); try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ } press('ptr');
});
const endPointer = (e) => { if (!Input.pointers.has(e.pointerId)) return; Input.pointers.delete(e.pointerId); releaseCheck(); };
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(ev, endPointer);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
// the brake button (bottom left on touch; a backflip in the air), held while a finger is on it
function showTouchpad() { const tp = $('touchpad'); if (tp && tp.hidden) { tp.hidden = false; $('hud').classList.add('touch'); } }
function touchButtons(on) { const b = $('tbBrake'); if (b && !on) b.classList.remove('on'); }
{ const b = $('tbBrake');
  if (b) { const set = (pid, on) => { if (on && !canRide()) return; Input.setL('p' + pid, on); b.classList.toggle('on', Input.lHeld); };
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ } set(e.pointerId, true); });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, (e) => set(e.pointerId, false));
    b.addEventListener('contextmenu', (e) => e.preventDefault()); } }
if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) showTouchpad();
const heldKeys = new Set();
window.addEventListener('keydown', (e) => {
  if (App.screen === 'ride') {
    // review freeze (config.reviewFreeze): Tab stops the picture exactly as it is, with no menu or overlay, and resumes it
    if (REVIEW_FREEZE && e.key === 'Tab') { e.preventDefault(); if (!e.repeat) toggleFreeze(); return; }
    if (App.frozen) { e.preventDefault(); return; }
    // (round 22) Space / W / ArrowUp / ArrowRight / D: the main button (hold = race, release = jump; ArrowRight / D pressed
    // in the air: front flip); ArrowLeft / A held: brake (in the air: backflip); ArrowDown / S in the air: grab
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const right = k === 'ArrowRight' || k === 'd';
    if (e.code === 'Space' || k === ' ' || k === 'w' || k === 'ArrowUp' || right) { e.preventDefault(); if (!e.repeat && !heldKeys.has(e.code)) { heldKeys.add(e.code); Input.keys = heldKeys.size; if (right) Input.setR(e.code, true); press(right ? 'keyR' : 'key'); } return; }
    if (k === 'ArrowLeft' || k === 'a') { e.preventDefault(); if (!e.repeat) Input.setL(e.code, true); return; }
    if (k === 'ArrowDown' || k === 's') { e.preventDefault(); if (!e.repeat) Input.grabs++; return; }
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { e.preventDefault(); pause(); }
    return;
  }
  if (App.screen === 'pause' && (e.key === 'Escape' || e.key === 'p' || e.key === 'P')) { e.preventDefault(); resume(); return; }
  if (e.key === 'Escape') {
    const back = { roster: 'title', charity: 'roster', howto: 'title', board: boardBackTo === 'over' && App.lastRun ? 'over' : 'title' }[App.screen];
    if (back && !(e.target && e.target.tagName === 'INPUT' && e.target.value)) { e.preventDefault(); show(back); }
  }
});
window.addEventListener('keyup', (e) => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (k === 'ArrowLeft' || k === 'a') Input.setL(e.code, false); if (k === 'ArrowRight' || k === 'd') Input.setR(e.code, false); if (heldKeys.delete(e.code)) { Input.keys = heldKeys.size; releaseCheck(); } });
window.addEventListener('blur', () => { heldKeys.clear(); Input.clear(); touchButtons(false); });

/* the one-line controls help (title screen, pause menu, charity screen, canvas label) */
function renderHelp() {
  document.querySelectorAll('.scheme-help').forEach((h) => { h.textContent = howTo(); });
  const hw = $('howto'); if (hw) hw.textContent = howTo();
  canvas.setAttribute('aria-label', 'Snowboard slope. ' + howTo());
}

/* ======================================================================
 * Main loop
 * ==================================================================== */
let lastFrame = now(); let acc = 0; let clock = 0;
let sheetDt = 0;
function frame() {
  requestAnimationFrame(frame);
  const tNow = now(); let dt = (tNow - lastFrame) / 1000; lastFrame = tNow; const rawMs = dt * 1000; if (dt > 0.25) dt = 0.25; if (dt < 0) dt = 0;
  if (App.screen === 'inspect') { clock += dt; inspFrame(dt); return; } // [M3b-K] inspect mode: its own view, nothing is stepped
  const still = App.screen === 'ride' && App.frozen; if (still) dt = 0; // review freeze: nothing moves, not even the snowfall
  clock += dt;
  const frozen = Number(DBG.freezeAt) > 0 && run && !demo && run.t >= Number(DBG.freezeAt); // test-only: stop the simulation for matched screenshots
  const running = !frozen && !still && App.screen !== 'pause' && !(App.screen === 'ride' && App.paused) && !(isMenu(App.screen) && DBG.menuDemo !== true && !DEMO_BEHIND[App.screen]); // [M3-Q] the demo is not run behind the still menus (but see DEMO_BEHIND)
  const lock = Number(DBG.lockstep) > 0 && run && !demo ? Math.min(16, Math.round(Number(DBG.lockstep))) : 0; // [M2-D] test-only: exactly this many fixed steps per drawn frame (game time between two frames fixed, whatever the machine's frame rate; tests/camera.js reads the camera once a frame)
  if (running && lock) { for (let i = 0; i < lock; i++) { if (Number(DBG.freezeAt) > 0 && run.t >= Number(DBG.freezeAt)) break; step(STEP); } acc = 0; } else
  if (running) { acc += dt * (Number(DBG.timeScale) > 0 ? clamp(Number(DBG.timeScale), 0.25, 8) : 1); let n = 0; while (acc >= STEP && n < 200) { if (Number(DBG.freezeAt) > 0 && run && !demo && run.t >= Number(DBG.freezeAt)) { acc = 0; break; } step(STEP); acc -= STEP; n++; } if (n >= 200) acc = 0; }
  shake = Math.max(0, shake - dt * 30);
  // [M3-Q] the menus (title, how to play, rider choice, charity, leaderboard) stand on still pictures. Behind how to play and the
  // leaderboard nothing runs; behind the title, rider choice and charity the demo runs unseen (DEMO_BEHIND), drawn 10 times
  // a second. debug.menuDemo: true brings the old demo back on every menu
  sheetDt += dt;
  if (isMenu(App.screen) && DBG.menuDemo !== true && !DEMO_BEHIND[App.screen]) return; // [M3-E] how to play, leaderboard: nothing behind
  if (isMenu(App.screen) && sheetDt < 0.095) return;
  render(running ? acc / STEP : 1, isMenu(App.screen) ? sheetDt : dt, clock); sheetDt = 0;
  if (App.screen === 'ride') { updateHud(); hudUpgrade(false); if (running && !demo && !document.hidden) adaptTick(rawMs); }
}

const PIECE_ID = new WeakMap(); let pieceN = 0; const pieceId = (o) => { let n = PIECE_ID.get(o); if (!n) PIECE_ID.set(o, n = ++pieceN); return n; }; // [M3b] tests count distinct pieces
// debug/test hook (read-only view of the run)
Object.defineProperty(window, '__mmgDebug', { value: Object.freeze({
  state: () => ({
    screen: App.screen, x: R && R.x, y: R && R.y, grounded: R && R.grounded, att: R && R.att ? R.att.p.kind : null, attTop: !!(R && R.att && R.att.p.topS && Math.abs(R.att.s - R.att.p.topS) < 90), airT: R && R.airT,
    brake: !!(R && R.brakeOn), cruise: R && R.cruise != null ? Math.round(R.cruise) : null, brakeRef: R && R.brakeRef != null ? Math.round(R.brakeRef) : null, tuck: !!(R && R.tuck), jumped: !!(R && R.jumped), rotF: R && R.rotF, vy: R && Math.round(R.vy), y0: R && R.y0, yTop: R && R.yTop, clr: R && Math.round(R.clr || 0),
    attKink: !!(R && R.att && R.att.p.endJump), attFor: R && R.att && run ? run.t - R.att.t0 : 0, onBoost: !!(R && world && world.boosts.some((q) => R.x >= q.x0 && R.x <= q.x1 && !q.loop)), arcTally: run && run.arcSeen && world ? Object.keys(run.arcSeen).map((g) => { const h = world.hints.find((q) => q.type === 'launch' && q.g === +g); return [(run.arcs && run.arcs[g]) || 0, world.arcSize[g] || 0, +g, h ? (h.tuck ? 't' : h.x < h.lipX ? 'e' : 'l') : '?', h ? Math.round(h.sp) : 0]; }) : [], loopIn: R && world ? (world.paths.filter((q) => q.mode === 'loop' && q.entryX > R.x).map((q) => Math.round(q.entryX - R.x))[0] ?? null) : null,
    crashed: R && R.crashed, kind: R && R.crashKind, grabT: R && R.grabT, rot: R && R.rot,
    speed: R && Math.round(R.att ? R.att.v : Math.hypot(R.vx, R.vy)), score: run && run.score, metres: run && run.metres, distPts: run && run.distPts, tricks: run && run.tricks, heartPts: run && run.heartPts, hearts: run && run.hearts,
    t: run && run.t, demo, seed: world && world.seed, /* [M3b] */ mode: Board.mode, entries: Board.entries.length, biome: run && run.seg.id, biomeName: run && BIOME[run.seg.id].name, mult: run && biomeMult(), biomesDone: run && run.biomesDone,
    up: R && R.up ? { kind: R.up.kind, t: R.up.t } : null, chain: run && run.chain.pts, callout: run && run.callout ? run.callout.text + ' +' + run.callout.pts : null,
    camS: cam && cam.s, zr: Backdrop.zr, blend: Backdrop.blend ? { A: Backdrop.blend.A, B: Backdrop.blend.B, f: Backdrop.blend.f, con: Backdrop.blend.con && Backdrop.blend.con.type } : null,
    loopsBuilt: world && world.loopsBuilt, pats: world && world.patLog.slice(-60), art: Object.assign({}, Art.stats), standIns: Backdrop.standIns, artWaits: Backdrop.artWaits, /* [M3-E] */ images: Backdrop.drawnImages, litRenders: Backdrop.litRenders || 0,
    stats: run && JSON.parse(JSON.stringify(run.stats)), flags: run && run.flags.length,
    stF: R && world ? (world.structs.filter((q) => R.x > q.x0 - 300 && R.x < q.x1 + 400).map((q) => +((R.x - q.line[0].x) / (q.xEnd - q.line[0].x)).toFixed(3))[0] ?? null) : null, stOn: !!(R && R.att && R.att.p.st), ramp: R && world ? (world.ramps.filter((q) => R.x > q.x0 - 200 && R.x < q.x1).map((q) => Math.round(R.x - q.lipX))[0] ?? null) : null, hz2: R && world ? (world.haz2.filter((q) => (q.fam === 'roll' ? q.x : q.x0 != null ? q.x1 : q.x) > R.x - 40).map((q) => ({ k: q.kind, d: Math.round((q.fam === 'roll' ? q.x : q.x0 != null ? q.x0 : q.x) - R.x), rel: !!q.rel }))[0] || null) : null
  }),
  // (round 18) the structure in view: where its attachment points are on screen (CSS px) for the shots' 3x crops
  structScreen: () => { const q = world.structs.find((s) => R.x > s.x0 - 600 && R.x < s.x1 + 400); if (!q) return null; const S = (x, y, k) => ({ k, x: Math.round(W / 2 + (x - cam.x) * cam.s), y: Math.round(H / 2 + (y - cam.y) * cam.s) }); const L = q.line; const out = [S(L[0].x, L[0].y, 'start'), S(q.xEnd, L[L.length - 1].y, 'end')];
    for (const s of q.sup) { out.push(S(s.x, s.top, 'top')); out.push(S(s.x, s.foot - 12, 'foot')); } for (const b of q.breaks) { out.push(S(b[0], lineAt(L, b[0]), 'break')); out.push(S(b[1], lineAt(L, b[1]), 'break')); }
    for (const x of q.aj || []) out.push(S(x, lineAt(L, x) + 20, 'join')); /* (round 19) the art's section joins */ if (q.up) { out.push(S(q.up.x, q.up.y - 104, 'bullwheel')); out.push(S(q.down.x, q.down.y - 104, 'bullwheel')); } return { kind: q.kind, id: q.id, hard: q.hard, dpr: DPR, s: cam.s, pts: out.filter((p) => p.x > -40 && p.x < W + 40 && p.y > -40 && p.y < H + 40) }; },
  ramps: () => (world ? world.ramps.map((q) => ({ lipX: Math.round(q.lipX), lipY: Math.round(q.lipY), xJ: Math.round((q.xJ || 0) - q.lipX), xR: Math.round((q.xR || 0) - q.lipX), airJ: q.airJ, airR: q.airR, apex: q.apexY != null ? Math.round(q.lipY - q.apexY) : null })) : []), // (round 20)
  // (round 21) the contrast of a hazard kind against what is behind it, in this frame: the frame rendered with and without the
  // kind's core; the pixels that change clearly (sum of RGB changes over 90) are its solid silhouette; along its edge, the colour
  // difference (CIE76 delta E) between the hazard and what is behind it at the same pixel. Returns the median and the 20th percentile over the edge, and the size
  contrast: (kind) => {
    const cw = canvas.width; const ch = canvas.height; const g = canvas.getContext('2d'); const t = run ? run.t : 0;
    HIDE.noGlow = true; render(1, 0, t); const A = g.getImageData(0, 0, cw, ch).data.slice(); HIDE.kind = kind; render(1, 0, t); const B = g.getImageData(0, 0, cw, ch).data; HIDE.kind = null; HIDE.noGlow = false; render(1, 0, t);
    const n = cw * ch; const m = new Uint8Array(n); let px = 0; for (let i = 0; i < n; i++) { const o = i * 4; if (Math.abs(A[o] - B[o]) + Math.abs(A[o + 1] - B[o + 1]) + Math.abs(A[o + 2] - B[o + 2]) > 90) { m[i] = 1; px++; } } // the solid silhouette (a soft glow round it is left out)
    const lab = (o, S) => { const f = (c) => { c /= 255; return c > 0.04045 ? Math.pow((c + 0.055) / 1.055, 2.4) : c / 12.92; }; const r = f(S[o]); const gg = f(S[o + 1]); const b = f(S[o + 2]);
      let X = (r * 0.4124 + gg * 0.3576 + b * 0.1805) / 0.95047; let Y = r * 0.2126 + gg * 0.7152 + b * 0.0722; let Z = (r * 0.0193 + gg * 0.1192 + b * 0.9505) / 1.08883; const q = (v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116); X = q(X); Y = q(Y); Z = q(Z); return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)]; };
    // (round 22) only the outer silhouette counts: places inside it where the hazard's colour happens to match what is behind
    // (holes in the mask) are not edges; the outside is what can be reached from the frame's border without crossing the mask
    const out = new Uint8Array(n); const st = []; for (let x = 0; x < cw; x++) { st.push(x, (ch - 1) * cw + x); } for (let y = 0; y < ch; y++) { st.push(y * cw, y * cw + cw - 1); }
    while (st.length) { const i = st.pop(); if (out[i] || m[i]) continue; out[i] = 1; const x = i % cw; if (x > 0) st.push(i - 1); if (x < cw - 1) st.push(i + 1); if (i >= cw) st.push(i - cw); if (i < n - cw) st.push(i + cw); }
    const d = []; const side = [[], [], [], []]; let x0 = cw; let x1 = 0; let y0 = ch; let y1 = 0;
    for (let y = 1; y < ch - 1; y++) for (let x = 1; x < cw - 1; x++) { const i = y * cw + x; if (!m[i]) continue; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      const nb = [i - 1, i + 1, i - cw, i + cw]; for (let q = 0; q < 4; q++) if (out[nb[q]]) { const ii = 2 * i - nb[q]; const a = lab((m[ii] ? ii : i) * 4, A); const b = lab(i * 4, B); /* (round 22) the hazard's colour one pixel in from its edge (past the anti-aliased fringe) against the background at the edge */ const e = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); d.push(e); side[q].push(e); break; } } // the hazard's edge against what is behind it there
    d.sort((p, q2) => p - q2); const at = (f) => (d.length ? +d[Math.min(d.length - 1, Math.floor(d.length * f))].toFixed(1) : 0);
    const sm = (a) => { a.sort((p, q2) => p - q2); return a.length ? [+a[a.length >> 1].toFixed(1), a.length] : null; };
    const lrt = side[0].concat(side[1], side[2]).sort((p, q2) => p - q2); const medLRT = lrt.length ? +lrt[lrt.length >> 1].toFixed(1) : 0; // (round 22) without the bottom edge: a ground hazard's foot in the snow is not an edge against the backdrop
    return { kind, edge: d.length, px, med: at(0.5), medLRT, p20: at(0.2), box: px ? [x0, y0, x1, y1] : null, sides: { left: sm(side[0]), right: sm(side[1]), top: sm(side[2]), bottom: sm(side[3]) } };
  },
  contrastImgs: (kind) => { const t = run ? run.t : 0; HIDE.noGlow = true; render(1, 0, t); const a = canvas.toDataURL(); HIDE.kind = kind; render(1, 0, t); const b2 = canvas.toDataURL(); HIDE.kind = null; HIDE.noGlow = false; render(1, 0, t); return [a, b2]; }, // (round 22, tests) the two renders the contrast check compares
  rollScan: (o) => rollScan(o || {}),
  // [M3-N] (tests) the hearts multiplier: its state, and its rules driven directly (fill, a chain banked or lost, the drain on
  // the snow for s seconds, a heart taken, the score set to see the HUD keep its layout)
  gaugeLab: (op, a, b) => {
    if (!run) return null; const fakeR = { grounded: true, att: null, crashed: false };
    if (op === 'add') gaugeAdd(a);
    else if (op === 'lose') gaugeLose();
    else if (op === 'chain') { for (const [pts, label, cat] of a) addChain(pts, label, cat || undefined); if (b === 'lost') loseChain('Test', 0, 0); else bankChain(0, 0); }
    else if (op === 'drain') { const n = Math.round(a * 120); for (let i = 0; i < n; i++) { run.t += STEP; gaugeStep(fakeR, STEP); } }
    else if (op === 'heart') { for (let i = 0; i < (a || 1); i++) takeHeart({ counted: true }, 0, 0); }
    else if (op === 'score') { run.score = a; }
    else if (op === 'callout') { callout(a, b); } // [M3b] (pictures and tests) a trick callout as a finished trick shows it
    else if (op === 'set') { run.lv = a; run.gauge = b || 0; }
    return { lv: run.lv, gauge: +run.gauge.toFixed(3), size: gaugeSize(run.lv), fill: +gaugeFill().toFixed(4), heartPts: run.heartPts, hearts: run.hearts, lvMax: run.stats.lvMax, heartsAt: run.stats.heartsAt.slice(), need: GAUGE.need.slice(), drain: GAUGE.drain.slice(), demo, chain: run.chain.pts };
  },
  // (round 26, tests) every rolling thing of the world as it is now, and the view's left and right edge in world px
  rolls: () => (world ? { roll: { view: ROLL.view, behind: ROLL.behind }, view: [cam.x - W / 2 / cam.s, cam.x + W / 2 / cam.s], rx: R ? R.x : 0, zoom: cam.s / baseScale(), list: world.haz2.filter((o) => o.fam === 'roll').map((o) => ({ k: o.kind, x: o.x, x0: o.x0, meet: o.meet, r: o.r, D: o.D, share: o.k, rel: !!o.rel, passed: !!o.passed, gone: !!o.gone, smashed: !!o.smashed, vx: o.vx || 0, rot: o.rot || 0 })) } : null),
  giantTrial: (p) => giantTrial(p || {}),
  bigJumpTrials: () => ['no input', 'jump at the lip', 'race the in-run, jump at the lip', 'brake the in-run, no jump'].map((plan) => { // (round 23, tests) the big jumps, by scripted inputs
    resetWorld(currentRider().look, false); Input.clear(); Ctl.down = false; let st = null; let held = false; let tapped = false; let air0 = null; let vAt = null;
    for (let i = 0; i < 120 * 60; i++) {
      if (!st) st = world.ramps[0] || null;
      if (st) { const onIn = R.x > st.top.x && R.x < st.lipX - 20; const d = R.x - st.lipX;
        if (plan.startsWith('race') && onIn && !held) { Input.push(true, 'key'); held = true; }
        if (plan.startsWith('race') && held && d >= -20 && R.grounded) { Input.push(false, 'key'); held = false; tapped = true; }
        if (plan === 'jump at the lip' && !tapped && d >= -20 && R.grounded) { Input.tap('key'); tapped = true; }
        Input.setL('bj', plan.startsWith('brake') && onIn); }
      step(STEP); if (R.crashed) return { plan, crashed: true, kind: R.crashKind };
      if (st && !R.grounded && !R.att && R.x > st.lipX - 30 && air0 == null) air0 = run.t;
      if (st && air0 != null && (R.grounded || R.att)) { const th = Math.atan(world.slope(R.x)); for (let k = 0; k < 90 && !R.crashed; k++) step(STEP); return { plan, crashed: R.crashed, kind: R.crashKind, air: +(run.t - air0 - 90 / 120).toFixed(2), dx: Math.round(R.x - st.lipX), deg: Math.round(th * 180 / Math.PI), pdeg: vAt != null ? vAt : null }; }
      if (air0 != null) vAt = Math.round(Math.atan2(R.vy, R.vx) * 180 / Math.PI);
    }
    return { plan, crashed: true, kind: 'timeout' }; }),
  holdJump: (T, t0) => { // (round 22, tests) ride on with no input for t0 s, hold the main button for T s, let go: the jump it gives
    resetWorld(currentRider().look, false); Input.clear(); Ctl.down = false; let i = 0; while (run.t < (t0 || 3) && i++ < 120 * 60) step(STEP);
    const v0 = R.s; Input.push(true, 'key'); const tEnd = run.t + T; i = 0; let tuck = false; while (run.t < tEnd && i++ < 120 * 30) { step(STEP); if (R.tuck) tuck = true; if (R.crashed || !R.grounded) break; }
    const vRel = R.s; const ground = R.grounded; Input.push(false, 'key'); step(STEP); step(STEP); const ta = run.t; i = 0; while (!R.grounded && !R.att && !R.crashed && i++ < 120 * 10) step(STEP);
    const shape = (v) => { const m = 0.2; const th = Math.atan(m); const jv = PHYS.jumpV * jumpScale(v); let vx = v * Math.cos(th) + Math.sin(th) * jv * 0.6; let vy = Math.max(-PHYS.vyMax, v * Math.sin(th) - Math.cos(th) * jv); let x = 0; let y = -1; let t = 0; let top = 0; while (t < 5) { vy += G0 / 120; x += vx / 120; y += vy / 120; t += 1 / 120; top = Math.max(top, m * x - y); if (vy > 0 && y >= m * x) break; } return { h: Math.round(top), air: +t.toFixed(3) }; }; // (the same jump on a plain 0.2 slope: height above it and air time)
    return { v0: Math.round(v0), vRel: Math.round(vRel), held: T, tuck, groundedAtRelease: ground, air: +(run.t - ta + 2 / 120).toFixed(3), clr: Math.round(R.clr || 0), crashed: R.crashed, onSlope: shape(vRel), cap: Math.round(softCapAt(R.x)) }; },
  giants: () => (world ? world.haz2.filter((o) => o.giant).map((o) => ({ kind: o.kind, fam: o.fam, st: o.st, x: Math.round(o.x), xs: o.xs, xe: o.xe && Math.round(o.xe), trigX: o.trigX && Math.round(o.trigX), t: +(o.t || 0).toFixed(3), z: o.z, gone: !!o.gone, smashed: !!o.smashed, easy: o.easy, vb: o.vb && Math.round(o.vb), dx: R ? Math.round(o.x - R.x) : null })) : []), // (round 22)
  stepSync: (n, fn) => { const out = []; for (let i = 0; i < n; i++) { step(STEP); if (fn) { const q = (0, eval)('(' + fn + ')')(R, world, { Pilot, run, cam }); if (q) out.push(q); } if (R.crashed) break; } return { t: run.t, crashed: R.crashed, kind: R.crashKind, x: R.x, s: R.s, out }; }, // (round 22, tests) step the simulation synchronously // (round 22, tests) scripted brake-then-jump trials against the first rolling hazard
  hz2Info: () => (world ? world.haz2.filter((o) => (o.x1 || o.x) > R.x - 200).slice(0, 4).map((o) => ({ kind: o.kind, art: !!o.art, span: o.x1 != null ? Math.round(o.x1 - o.x0) : null, sec: o.n ? Math.round((o.x1 - o.x0) / o.n) : null, n: o.n || null, r: o.r || null, hh: o.hh || null, ww: o.ww || null, under: o.under ? Math.round(world.ry(o.level ? o.x0 : o.x) - o.under(o.level ? o.x0 : o.x)) : null })) : []), obstArtDrawn: () => Art.stats.obstArt || 0, // (round 21)
  giveUp: (kind) => { if (R && UPGRADES[kind]) { R.up = { kind, t: UPGRADES[kind].dur, dur: UPGRADES[kind].dur }; hudUpgrade(true); } return R && R.up ? R.up.kind : null; }, // [r35] (tests) an upgrade as if picked up
  setBrake: (on) => { Pilot.brake = !!on; }, // (round 21, tests) the autopilot brakes while set
  patX: () => (world ? world.patX.slice() : []),
  // (round 26) every post of the big jumps (banner gates, poles, masts, flags, boards) and of the speed gates: where its foot
  // is drawn and where the snow line is at its own x (world px), and both on screen (tests/visual.js: no post stands on air)
  posts: () => { if (!world || !cam) return []; const w = world; const out = []; const S = (x, y) => [Math.round((W / 2 + (x - cam.x) * cam.s) * 10) / 10, Math.round((H / 2 + (y - cam.y) * cam.s) * 10) / 10];
    const add = (kind, x, top, foot) => { const gy = w.ry(x); const [sx, sFoot] = S(x, foot); out.push({ kind, x: Math.round(x), top: Math.round(top), foot: Math.round(foot), gy: Math.round(gy), sx, sFoot, sGy: S(x, gy)[1], sTop: S(x, top)[1] }); };
    for (const st of w.ramps) for (const p of rampPosts(st)) { add(st.id + ':' + p.kind, p.x, p.top, p.gy + POST_FOOT); if (p.gate) add(st.id + ':' + p.kind, p.xr, p.top, p.gr + POST_FOOT); }
    for (const q of w.gates) if (q.theme === 'aurora' || q.theme === 'slalom') { const ph = (q.theme === 'aurora' ? 70 : 130) * 0.78; const gy = w.ry(q.x + 54); add('gate:' + q.theme, q.x + 54, gy - ph + 12, gy + 12); }
    return out; },
  // (round 26) what stands near the rider, in world px, and the camera (the picture tools crop around a piece)
  near: (a, b) => { if (!world || !R || !cam) return null; const w = world; const x0 = R.x + (a == null ? -600 : a); const x1 = R.x + (b == null ? 2600 : b); const In = (p, q) => (q == null ? p : q) > x0 && p < x1; const g = (x) => Math.round(w.ry(x));
    return { rx: R.x, ry: R.y, cam: { x: cam.x, y: cam.y, s: cam.s, W, H },
      decor: w.decor.filter((d) => In(d.x, d.x1)).map((d) => ({ k: d.kind, x: Math.round(d.x), x1: d.x1 != null ? Math.round(d.x1) : null, gy: g(d.x), y: d.y != null ? Math.round(d.y) : null, style: d.style || d.theme || null, seed: d.seed != null ? +d.seed.toFixed(3) : null, clear: !w.obs.some((o) => Math.abs(o.x - d.x) < 520) })),
      obs: w.obs.filter((o) => In(o.x)).map((o) => ({ k: o.kind, x: Math.round(o.x), gy: g(o.x), w: o.w, h: o.h })),
      structs: w.structs.filter((q) => In(q.x0, q.x1)).map((q) => ({ k: q.kind, id: q.id, hard: !!q.hard, x0: Math.round(q.x0), x1: Math.round(q.x1), xa: Math.round(q.line[0].x), ya: Math.round(q.line[0].y), xEnd: Math.round(q.xEnd), lipX: q.lipX != null ? Math.round(q.lipX) : null, lipY: q.lipY != null ? Math.round(q.lipY) : null, topX: q.top ? Math.round(q.top.x) : null })),
      ramps: w.ramps.filter((q) => In(q.x0, q.x1)).map((q) => ({ id: q.id, style: q.style, hard: !!q.hard, x0: Math.round(q.x0), x1: Math.round(q.x1), topX: Math.round(q.top.x), topY: Math.round(q.top.y), lipX: Math.round(q.lipX), lipY: Math.round(q.lipY), kX: Math.round(q.kX), air: q.air })),
      gates: w.gates.filter((q) => In(q.x)).map((q) => ({ x: Math.round(q.x), gy: g(q.x), theme: q.theme || null })),
      haz2: w.haz2.filter((o) => In(o.x0 != null ? Math.min(o.x0, o.x) : o.x, o.x1 != null ? Math.max(o.x1, o.x) : o.x)).map((o) => ({ k: o.kind, fam: o.fam, x: Math.round(o.x), x0: o.x0 != null ? Math.round(o.x0) : null, x1: o.x1 != null ? Math.round(o.x1) : null, gy: g(o.x), r: o.r || null, rel: !!o.rel, gone: !!o.gone, smashed: !!o.smashed, passed: !!o.passed, meet: o.meet != null ? Math.round(o.meet) : null, vx: Math.round(o.vx || 0) })),
      paths: w.paths.filter((p) => In(p.bx0 + p.ox, p.bx1 + p.ox)).map((p) => ({ k: p.kind, x0: Math.round(p.bx0 + p.ox), x1: Math.round(p.bx1 + p.ox) })),
      cons: w.cons.filter((q) => In(q.x0, q.x1)).map((q) => ({ x: Math.round(q.x), type: q.type, from: q.from, to: q.to })),
      boosts: w.boosts.filter((q) => In(q.x0, q.x1)).map((q) => ({ x0: Math.round(q.x0), x1: Math.round(q.x1) })) }; },
  // [M2-O] the warning signs the last frame drew (world x, y of the foot, size in screen px, at rest or pulsing), and the
  // check against the hazard records the bots and the fairness monitor steer by (world.hz): every run-ending piece whose
  // marked spot is in view has a sign, no sign belongs to anything else, none sits on a heart, none is larger than allowed
  warns: () => WARN.list.map((q) => Object.assign({}, q)),
  warnCheck: () => { if (!world || !R || !cam) return null; const w = world; const s = cam.s; const vx0 = cam.x - W / 2 / s + 30; const vx1 = cam.x + W / 2 / s - 30; const L = WARN.list; const used = new Set(); const T = { x: 0, y: 0 };
    const out = { on: WARN.on, n: L.length, want: 0, rest: L.filter((g) => g.rest).length, zoom: s / baseScale(), missing: [], extra: [], onHeart: [], big: [], kinds: {}, ids: [] }; // [M3b] ids: the pieces wanting a sign this frame (one number per piece, the same in every frame)
    const take = (o, ax, must) => { const pid = pieceId(o); const i = L.findIndex((g, j) => !used.has(j) && g.kind === o.kind && (g.pid ? g.pid === pid : Math.abs(g.x - ax) < 40)); /* [r35] the sign stands on the piece's base: matched by the piece */ if (i >= 0) { used.add(i); out.kinds[o.kind] = (out.kinds[o.kind] || 0) + 1; } if (must) { out.want++; out.ids.push(pieceId(o)); if (i < 0) out.missing.push({ kind: o.kind, x: Math.round(ax), dx: Math.round(ax - R.x) }); } };
    const seen = new Set();
    for (const q of w.hz) { if (q.type !== 'obs' && q.type !== 'over') continue; const o = q.ref; if (!o || seen.has(o) || o.smashed || o.gone) continue; seen.add(o); let ax;
      if (o.giant) { if (o.st === 'wait' || R.x > o.x + o.r) continue; ax = o.x; } else if (o.fam === 'over') { if (R.x > o.x1) continue; ax = o.x0 + 14; } else if (o.fam === 'grind') { if (R.x > o.x0 + 20) continue; ax = o.x0 - 14; }
      else if (o.fam === 'roll') { if (!o.rel || o.passed) continue; ax = o.x; } else if (o.fam === 'timed') { if (R.x > o.x + o.ww) continue; ax = o.x; } else { if (R.x > o.x + o.w * 0.5) continue; ax = o.x; }
      take(o, ax, ax > vx0 && ax < vx1); }
    for (const o of w.haz2) if (o.giant && o.fam === 'chase' && o.st === 'roll' && !o.smashed) take(o, o.x, false); // (a chasing giant has no hazard record: its sign is allowed, not demanded)
    L.forEach((g, j) => { if (!used.has(j)) out.extra.push({ kind: g.kind, x: Math.round(g.x) }); const ws = g.size / s; if (g.size > Math.max(WARN.min, Math.min(WARN.max, WARN.head * s)) * 1.02 + 0.5) out.big.push({ kind: g.kind, size: +g.size.toFixed(1) });
      for (const h of w.hearts) { if (h.taken) continue; w.heartPos(h, T); if (Math.abs(T.x - g.x) < ws / 2 + 8 && T.y > g.y - ws - 8 && T.y < g.y + 8) { out.onHeart.push({ kind: g.kind, x: Math.round(g.x) }); break; } } });
    return out; },
  // [M2-O] the contrast of the warning signs in this frame: rendered with and without them (no halo); over the sign's red body
  // (the pixels that changed and are red), the colour difference (CIE76 delta E) to what is behind it at the same pixel; and
  // the sign's red against the scene's snow colours
  warnContrast: () => { const cw = canvas.width; const ch = canvas.height; const g = canvas.getContext('2d'); const t = run ? run.t : 0;
    HIDE.noGlow = true; render(1, 0, t); const A = g.getImageData(0, 0, cw, ch).data.slice(); const signs = WARN.list.length; const rest = WARN.list.filter((q) => q.rest).length; WARN.off = true; render(1, 0, t); const B = g.getImageData(0, 0, cw, ch).data; WARN.off = false; HIDE.noGlow = false; render(1, 0, t);
    const lab = (r0, g0, b0) => { const f = (c) => { c /= 255; return c > 0.04045 ? Math.pow((c + 0.055) / 1.055, 2.4) : c / 12.92; }; const r = f(r0); const gg = f(g0); const b = f(b0);
      let X = (r * 0.4124 + gg * 0.3576 + b * 0.1805) / 0.95047; let Y = r * 0.2126 + gg * 0.7152 + b * 0.0722; let Z = (r * 0.0193 + gg * 0.1192 + b * 0.9505) / 1.08883; const q = (v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116); X = q(X); Y = q(Y); Z = q(Z); return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)]; };
    const dE = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); const d = []; let px = 0; let white = 0; const n = cw * ch;
    for (let i = 0; i < n; i++) { const o = i * 4; if (Math.abs(A[o] - B[o]) + Math.abs(A[o + 1] - B[o + 1]) + Math.abs(A[o + 2] - B[o + 2]) <= 60) continue; px++;
      if (A[o] > 200 && A[o + 1] > 200 && A[o + 2] > 200) white++; if (A[o] > 170 && A[o + 1] < 120 && A[o + 2] < 100) d.push(dE(lab(A[o], A[o + 1], A[o + 2]), lab(B[o], B[o + 1], B[o + 2]))); }
    d.sort((p, q) => p - q); const at = (f) => (d.length ? +d[Math.min(d.length - 1, Math.floor(d.length * f))].toFixed(1) : 0); const P = Backdrop.P; const red = lab(232, 69, 44);
    return { signs, rest, px, red: d.length, white, med: at(0.5), p20: at(0.2), min: at(0), snowTop: P && P.snowTop ? +dE(red, lab(P.snowTop[0], P.snowTop[1], P.snowTop[2])).toFixed(1) : null, snowHi: P && P.snowHi ? +dE(red, lab(P.snowHi[0], P.snowHi[1], P.snowHi[2])).toFixed(1) : null }; },
  // (round 19) the camera and the rider this frame, for tests/camera.js
  cam: () => (R && cam && run ? { dbgF: cam.dbgF, vy: cam.vy, refV: cam.refV, gy: world ? world.ground(R.x) : null, lpx: R.lp ? R.lp.x : null, lpy: R.lp ? R.lp.y : null, dbg: cam.dbg, sr: cam.sr, dir: cam.dir, t: run.t, s: cam.s, x: cam.x, y: cam.y, W, H, rx: R.x, ry: R.y, g: R.grounded, att: !!R.att, st: !!(R.att && R.att.p.st) || !!(world && world.structs.some((q) => R.x > q.x0 && R.x < q.xEnd + 60)), loop: !!(R.att && R.att.p.mode === 'loop'), loopNear: !!cam.loopNear, chase: (cam.chaseK || 0) > 0.01, lp: !!cam.landPan, big: !!cam.big, air: R.airT, cr: R.crashed, scr: run && App.screen === 'ride' } : null),
  profile: (x0, x1, step) => { const out = []; for (let x = x0; x <= x1; x += step || 20) out.push([Math.round(x), +world.ry(x).toFixed(1), +world.slope(x).toFixed(3), world.gapAt(x) ? world.gapAt(x).kind : '']); return { out, pts: world.pts.filter((p) => p.x >= x0 - 400 && p.x <= x1 + 200).map((p) => [Math.round(p.x), Math.round(p.y), p.m == null ? null : +p.m.toFixed(3), p.fixed]) }; },
  baseScale: () => baseScale(),
  inspect: () => inspectState(), // [M3b-K] the inspect mode's state (src/85-inspect.js)
  fgTreeOnScreen: () => Backdrop.treeN === Backdrop.frameN && Backdrop.treeX > W * 0.2 && Backdrop.treeX < W * 0.75,
  // level-design check without riding: generate a world and list its features (x positions)
  genWorld: (seed, toX, biome) => {
    const w = new World(seed || 7, 0, biome || 'zurich'); w.gen(toX || 200000); const slopeMax = (x0, x1) => { let m = 0; for (let x = x0; x <= x1; x += 8) m = Math.max(m, Math.abs(w.slope(x))); return +m.toFixed(3); };
    return { rideLift: w.paths.filter((p) => p.mode === 'ride' && p.lift != null && p.kind !== 'slopeRail').map((p) => [Math.round(p.bx0), p.kind, slopeMax(p.bx0, p.bx1), Math.round(metresAt(p.bx0))]), /* [M3b] what visual.js checks as furniture, with the steepest snow under it */ haz2: w.haz2.map((o) => [Math.round(o.x0 != null ? o.x0 : o.x), o.kind, o.easy ? 'easy' : '']), pats: w.patX, hz: w.hz.map((h) => [Math.round(h.x), h.type, h.pat]), kicks: w.gaps.filter((g) => g.kind === 'kick').map((g) => Math.round(g.x0)), rails: w.paths.map((p) => [Math.round(p.bx0), Math.round(p.bx1), p.kind]), vents: w.vents.map((v) => Math.round(v.x)), cons: w.cons.map((c) => [Math.round(c.x0), Math.round(c.x1)]), bigs: w.bigs || 0, chal: w.chal.slice(), hz2: (w.hz2Log || []).map((q) => [Math.round(metresAt(q[0])), q[1]]), hzM: w.hz.map((h) => Math.round(metresAt(h.x))), items: w.items.map((q) => Math.round(q.x)), bigX: (w.bigLog || []).slice() };
  },
  // heart arcs: a jump released at each take-off zone at its design speed, hearts within reach on the way
  arcCheck: (seed, toX, biome) => {
    const w = new World(seed || 7, 0, biome || 'zurich'); w.gen(toX || 60000); const out = [];
    w.hints.filter((h) => h.type === 'launch' && h.g).forEach((h) => {
      const hs = w.hearts.filter((q) => q.g === h.g); let best = 0; let bx = 0;
      for (let k = 0; k <= 14; k++) {
        const xr = h.lipX - 4 - k * 8; const th = Math.atan(w.slope(xr)); const jvH = PHYS.jumpV * jumpScale(h.sp); let vx = h.sp * Math.cos(th) + Math.sin(th) * jvH * 0.6; let vy = Math.max(-PHYS.vyMax, h.sp * Math.sin(th) - Math.cos(th) * jvH);
        let x = xr; let y = w.ry(xr) - 1; const hit = new Set();
        for (let t = 0; t < 2.6; t += 1 / 120) { vy += G0 / 120; x += vx / 120; y += vy / 120; hs.forEach((q, i) => { if (Math.hypot(q.x - x, q.absY - (y - 24)) < 38) hit.add(i); }); if (y > w.ground(x)) break; }
        if (hit.size > best) { best = hit.size; bx = xr - h.lipX; }
      }
      out.push([h.g, best, hs.length, bx, h.tuck ? 't' : (h.x < h.lipX ? 'e' : 'l'), Math.round(h.sp)]);
    });
    return out;
  },
  // screen x of the current biome's landmark (the nearest 'once' layer, or the one at depth d)
  landmarkX: (d) => { const rs = Backdrop.rt.filter((q) => q.b === world.biomeAt(cam.trackX) && q.L.mode === 'once' && !q.fg && (d == null || Math.abs(q.L.depth - d) < 1e-6)).sort((a, b) => b.L.depth - a.L.depth); return rs[0] ? onceX(rs[0]) : null; },
  landmarkDepth: () => { const rs = Backdrop.rt.filter((q) => q.b === world.biomeAt(cam.trackX) && q.L.mode === 'once' && !q.fg).sort((a, b) => b.L.depth - a.L.depth); return rs[0] ? rs[0].L.depth : 0; },
  // the next drop's lip on screen (CSS px), for the round-10 crops
  groundScreen: (xs) => xs.map((X) => { const wx = cam.x + (X - W / 2) / cam.s; return H / 2 + (world.ry(wx) - cam.y) * cam.s; }), // screen y of the ride line at screen xs
  // the biome's 'once' landmarks over a whole visit: largest on-screen overlap (px) and whether each is ever fully in view
  landmarkCheck: (b) => { const seg = world.segs.find((q) => q.id === b) || { id: b, x0: 0, x1: 30000, xGenEnd: BIOME_SECONDS * speedLevel(0) * 0.95 }; const rs = Backdrop.rt.filter((q) => q.b === b && q.L.mode === 'once' && !q.fg); const B = Backdrop;
    const wOf = (q) => { const rec = Art.rec(q.L.srcs[0]); const h = q.L.height * B.V; return rec ? h * rec.img.naturalWidth / rec.img.naturalHeight : h; };
    let worst = 0; const seen = rs.map(() => false); const end = seg.xGenEnd || seg.x1;
    for (let T = Math.max(seg.x0, 0); T <= end; T += 100) { const xs = rs.map((q) => { const sc = 1; const x = onceXAt(q, seg, T); const w = wOf(q) * sc; return [x - w / 2, x + w / 2]; });
      xs.forEach((a, i) => { const c = (a[0] + a[1]) / 2; if ((a[0] >= 0 && a[1] <= W) || (c > W * 0.3 && c < W * 0.7)) seen[i] = true; }); /* fully in view, or centred (a landmark wider than a phone screen) */ for (let i = 0; i < xs.length; i++) for (let j = i + 1; j < xs.length; j++) { const o = Math.min(xs[i][1], xs[j][1]) - Math.max(xs[i][0], xs[j][0]); const vis = Math.max(xs[i][0], xs[j][0]) < W && Math.min(xs[i][1], xs[j][1]) > 0; if (vis) worst = Math.max(worst, o); } }
    return { worst: Math.round(worst), seen, layers: rs.map((q) => q.L.src) }; },
  adaptForce: (k) => { Adapt.on = false; Adapt.k = k; resize(); }, // test-only: a fixed resolution step
  // (round 26) the art loader's records (tests/backdrop.js): which way the sizes are made, and whether any scaled drawing came out empty
  artState: () => ({ bmp: Art.bmp, recent: Art.recent.slice(), list: Array.from(Art.imgs).map(([src, r]) => { let blank = 0; let n = 0;
    for (const cv of r.scaled.values()) { n++; try { const c = document.createElement('canvas'); c.width = 16; c.height = 16; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(cv, 0, 0, 16, 16); const d = g.getImageData(0, 0, 16, 16).data; let a = 0; for (let i = 3; i < d.length; i += 4) a += d[i]; if (!a) blank++; } catch (e) { blank++; } }
    return { src, ok: r.ok, failed: r.failed, v: r.v, scaled: n, pending: r.pending.size, blank, grid: !!(r.grid && r.grid.a), warm: r.warm ? r.warm.length : null, want: r.want, svg: r.svg, blob: !!r.blob, noBmp: !!r.noBmp }; }) }),
  // the same picture made both ways at height h: the file drawn directly (the old way) against the bitmap the loader makes -> mean and edge differences
  artDiff: (src, h) => new Promise((done) => { const rec = Art.imgs.get(src); if (!rec || !rec.ok) return done(null); const im = new Image(); im.onerror = () => done(null);
    im.onload = () => { const w = Math.max(1, Math.round(rec.img.naturalWidth * h / rec.img.naturalHeight)); const same = im.naturalWidth === rec.img.naturalWidth && im.naturalHeight === rec.img.naturalHeight;
      const px = (pic) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(pic, 0, 0, w, h); return g.getImageData(0, 0, w, h).data; };
      const edge = (d) => { let l = 0; let r = 0; for (let y = 0; y < h; y++) { l += d[(y * w) * 4 + 3]; r += d[(y * w + w - 1) * 4 + 3]; } return [Math.round(l / h), Math.round(r / h)]; };
      const a = px(im); const p = Art.bitmap(rec, w, h, 'high'); if (!p) return done({ bmp: false, same });
      p.then((b) => { const d = px(b); b.close(); let sum = 0; for (let i = 0; i < d.length; i++) sum += Math.abs(d[i] - a[i]); done({ bmp: true, same, w, h, mean: sum / d.length, edgeFile: edge(a), edgeBitmap: edge(d) }); }, () => done({ bmp: false, same })); };
    im.src = src.split('#')[0]; }),
  gpu: () => ({ on: GPU.on, tileScale: TT.ts, tiles: TT.tiles.size, tileRenders: TT.renders, layerOwners: WL.owners.size, layerRenders: WL.renders, textSprites: TXT.m.size, mem: gpuMem() }), // (round 25) the GPU drawing path's caches (tests/gpuperf.js)
  adapt: () => ({ on: Adapt.on, k: Adapt.k, done: Adapt.done, log: Adapt.log, dpr: DPR, w: stage.width, h: stage.height }), // the adaptive resolution's state
  popupScreen: (text, sx, sy, size) => { popups.push({ text, x: cam.x + (sx - W / 2) / cam.s, y: cam.y + (sy - H / 2) / cam.s, t: 0, col: '#fff', size: size || 1 }); }, // a popup at a screen position (CSS px), for the HUD-overlap check
  riderScreen: () => (R && cam ? { x: W / 2 + (R.x - cam.x) * cam.s, y: H / 2 + (R.y - 30 - cam.y) * cam.s, s: cam.s } : null), // the rider on screen (CSS px), for the challenge crops
  ventPre: () => world.vents.some((v) => { const X = W / 2 + (v.x - cam.x) * cam.s; const ph = (run.t + v.phase) % v.period; return X > W * 0.45 && X < W * 0.75 && ph > v.period - GEYSER.tell * 0.5; }), // a geyser in view near the end of its tell
  ventScreen: () => { const v = world.vents.filter((q) => q.x > R.x - 50).sort((p2, q) => p2.x - q.x)[0]; return v ? { x: W / 2 + (v.x - cam.x) * cam.s, y: H / 2 + (world.ry(v.x) - 60 - cam.y) * cam.s } : null; }, // the next geyser on screen (the tell crop)
  obsScreen: () => { const o = world.obs.filter((q) => q.x > R.x).sort((p2, q) => p2.x - q.x)[0]; return o ? { x: W / 2 + (o.x - 60 - cam.x) * cam.s, y: H / 2 + (world.ry(o.x) - 40 - cam.y) * cam.s } : null; }, // the next hazard on screen (crops)
  sound: () => ({ ride: +Sound.levels.ride.toFixed(4), grind: +Sound.levels.grind.toFixed(4), rideT: +Sound.levels.rideT.toFixed(4), grindT: +Sound.levels.grindT.toFixed(4), brake: +Sound.levels.brake.toFixed(4), ctx: Sound.ctx ? Sound.ctx.state : 'none', muted: Sound.muted }), // what the sound engine commands
  padSim: () => { const w = new World(5, 0, DBG.startBiome || 'caverns'); w.gen(40000); const q = w.pads[0]; if (!q) return null; const L = w.paths.find((p) => p.kind === 'ledge' && p.bx0 > q.x1); const out = [];
    for (let xr = q.x0; xr <= q.x1; xr += 40) { for (const sp of [900, 1100, 1300]) { const th = Math.atan(w.slope(xr)); const jv = PHYS.jumpV * jumpScale(sp) * q.mul; let vx = sp * Math.cos(th) + Math.sin(th) * jv * 0.6; let vy = Math.max(-PHYS.vyMax, sp * Math.sin(th) - Math.cos(th) * jv); let x = xr; let y = w.ry(xr) - 1; let res = 'ground';
      for (let i = 0; i < 360; i++) { const oy = y; const ox = x; vy += G0 / 120; x += vx / 120; y += vy / 120; if (vy > 0 && x >= L.bx0 && x <= L.bx1) { const ly = L.yAtX(x); if (oy <= ly + 4 && y >= ly) { res = 'ledge@' + Math.round(x - L.bx0); break; } } if (y >= w.ry(x)) break; }
      out.push([Math.round(xr - q.x0), sp, res]); } }
    return { pad: [Math.round(q.x0), Math.round(q.x1)], ledge: L && [Math.round(L.bx0), Math.round(L.bx1), Math.round(L.pts[0].y)], gyPad: Math.round(w.ry(q.x1)), out }; },
  // (round 17) layout audit of a generated world: every rule of tests/audit.js, as a list of violations
  layoutAudit: (seed, toX, biome) => layoutAudit(seed, toX, biome),
  // (round 19) reference pictures: the next object of a kind ahead of the rider (a new hazard, a structure or set piece, the
  // ramp): its box in world px, the camera set to frame it (the run is frozen first), its box on screen, the colours its
  // drawing uses (recorded through a context that logs fill and stroke styles)
  refFrame: (type, key, margin) => { const o = refObj(type, key); if (!o) return null; const b = refBox(type, o); const m = margin || 0.06; const s = Math.min(W * (1 - 2 * m) / (b[2] - b[0]), H * (1 - 2 * m) / (b[3] - b[1]));
    cam.s = cam.ps = s; cam.x = cam.px = (b[0] + b[2]) / 2; cam.y = cam.py = (b[1] + b[3]) / 2; const S = (x, y) => [W / 2 + (x - cam.x) * s, H / 2 + (y - cam.y) * s]; const a = S(b[0], b[1]); const c2 = S(b[2], b[3]);
    return { world: b.map(Math.round), screen: [a[0], a[1], c2[0], c2[1]].map(Math.round), s, colors: refColors(type, o) }; },
  // (round 18) landings from every launch lip and rail end (rolled off or jumped, at the typical and the fast design
  // speed): the reaction time left before the next hazard's input point, as the fairness monitor measures it
  landingScan: (seed, toX, biome) => { const w = new World(seed || 1, 0, biome || 'zurich'); w.gen(toX || 120000); const out = []; const HZ = w.hz;
    const check = (x, y, th, kind, pat) => { const c = w.ctx(x); for (const v of [Math.max(c.vLow, softCapAt(x) * BRAKE.refMin * BRAKE.k), c.vr, c.v]) /* (round 21) the brake floor too (lips and rails are taken at no less than the floor) */ for (const jv of [0, PHYS.jumpV * jumpScale(v)]) { const vx = v * Math.cos(th) + Math.sin(th) * jv * 0.6; const vy = jv ? Math.max(-w.vyCap(x), v * Math.sin(th) - Math.cos(th) * jv) : Math.max(0, v * Math.sin(th)); fly(x, y, vx, vy, kind, pat, v, !!jv); } };
    const fly = (x, y, vx, vy, kind, pat, v, jump) => { const f = w.flight(x, y - 1, vx, vy); if (f.open) return; const h = HZ.find((q) => q.x1 > f.x); if (!h) return; const al = h.type === 'obs' ? vx * 0.28 : vx * 0.06; const lead = (h.x - al - f.x) / vx; out.push({ lead: +lead.toFixed(3), kind, x: Math.round(x), land: Math.round(f.x), hz: h.type + ':' + (h.ref && h.ref.kind), pat, v: Math.round(v), jump }); };
    for (const g of w.gaps) if (g.kind === 'kick') check(g.x0, g.lipY, Math.atan(w.slope(g.x0 - 2)), 'lip', (w.patX.filter((q) => q[0] <= g.x0).pop() || [])[1]);
    for (const p of w.paths) { if (p.mode === 'loop' || p.st) continue; const e = p.pts[p.pts.length - 1]; const e0 = p.pts[Math.max(0, p.pts.length - 3)]; check(e.x, e.y, Math.atan2(e.y - e0.y, e.x - e0.x), 'rail end ' + p.kind, (w.patX.filter((q) => q[0] <= e.x).pop() || [])[1]); }
    for (const st of w.structs) { if (st.kind === 'bounce') { const q = st.pads[st.pads.length - 1]; for (const k of [0.92, 1.08]) fly(q.cx + q.wd / 2, q.y - 2, BOUNCE.vx * k, -BOUNCE.vy, 'structure end ' + st.id, st.id, BOUNCE.vx * k, true); continue; } /* (round 19) a bounce row's exit is the last pad's throw */ const e = st.line[st.line.length - 1]; const e0 = st.line[st.line.length - 3]; check(e.x, e.y, Math.atan2(e.y - e0.y, e.x - e0.x), 'structure end ' + st.id, st.id); }
    out.sort((a, b) => a.lead - b.lead); return { n: out.length, worst: out.slice(0, 12) }; },
  structDbg: (seed, biome, X) => { const w = new World(seed, 0, biome); w.gen(X + 8000); const st = w.structs.find((q) => X >= q.x0 - 100 && X <= q.x1 + 100); if (!st) return null; return { id: st.id, hard: st.hard, x0: Math.round(st.x0), xa: Math.round(st.line[0].x), lip: Math.round(st.lip ? st.lip.x : 0), xEnd: Math.round(st.xEnd), breaks: st.breaks.map((b) => b.map(Math.round)), houses: st.houses && st.houses.map((h) => [Math.round(h.x0), Math.round(h.x1), Math.round(h.ridge)]), near: st.line.filter((q) => Math.abs(q.x - X) < 60).map((q) => [Math.round(q.x), Math.round(q.y), Math.round(w.ry(q.x))]) }; }, // (round 18) a structure's numbers near x
  fgCover: () => { const o = { cover: FGC.cover, faded: FGC.faded, calls: FGC.calls || 0, action: (Backdrop.action || []).map((q) => q.map(Math.round)) }; FGC.cover = 0; FGC.faded = 0; FGC.calls = 0; return o; }, // foreground over the action since the last call (frames)
  ventOn: () => world.vents.some((v) => { const X = W / 2 + (v.x - cam.x) * cam.s; return X > W * 0.35 && X < W * 0.8 && (run.t + v.phase) % v.period < v.on; }), // a steaming vent in view
  gapScreen: () => { const g = world.gaps.filter((q) => q.kind !== 'kick' && q.x1 > R.x - 100).sort((a, b) => a.x0 - b.x0)[0]; if (!g) return null; return { x: W / 2 + (g.x0 - cam.x) * cam.s, x1: W / 2 + (g.x1 - cam.x) * cam.s, y: H / 2 + (Math.min(g.lipY, g.landY) - cam.y) * cam.s, drop: 0, dpr: DPR }; }, // a hole's two lips on screen (the shots' crops)
  kickScreen: () => { const g = world.gaps.filter((q) => q.kind === 'kick' && q.x1 > R.x - 300).sort((a, b) => Math.abs(a.x0 - R.x - 300) - Math.abs(b.x0 - R.x - 300))[0]; if (!g) return null; return { x: W / 2 + (g.x0 - cam.x) * cam.s, y: H / 2 + (g.lipY - cam.y) * cam.s, drop: (g.landY - g.lipY) * cam.s, dpr: DPR }; },
  // release windows for a plain (untucked) jump over every common hazard: per biome and kind, at the untucked speed floor
  // and cap, on flat / the slopes the patterns use. Returns rows { biome, kind, slope, v, window (s), clear (rider
  // heights at the window centre) }; gaps: the margin past the far lip for a jump from 0.30 s before the lip.
  jumpTable: (o) => jumpTable(o || {}),
  stab: (clear) => { const o = { vanished: Stab.vanished.slice(), drawn: Stab.drawn, quayChecks: Stab.quayChecks, quayShort: Stab.quayShort.slice(), renders: Stab.renders.slice(), quayY: Stab.quayY }; if (clear) { Stab.vanished.length = 0; Stab.quayShort.length = 0; Stab.renders.length = 0; } return o; },
  // the sprite's board underside ends in world coordinates vs the ride line (grounded rider): error in px and the slope
  spriteAnchor: () => { const id = currentRider().id; if (!R || !Sprites.ready(id) || !R.grounded) return null; if (Math.abs(world.slope(R.x - 40) - world.slope(R.x + 40)) > 0.02 || world.gapAt(R.x - 50) || world.gapAt(R.x + 50) || world.inGap(R.x + 40) || world.inGap(R.x - 40)) return null; /* a straight stretch */ const n = Sprites.meta(id, 'neutral'); const k = SPRITE_H / (n.bbox[3] - n.bbox[1]); const half = (n.board.x1 - n.board.x0) * k / 2;
    const A = R.sA != null ? R.sA : R.ang; const c = Math.cos(A); const sn = Math.sin(A); const e = [-half, half].map((d) => { const x = R.x + d * c; const y = R.y + d * sn; return Math.abs(y - world.ry(x)); }); return { err: +Math.max(...e).toFixed(2), slope: +world.slope(R.x).toFixed(3), angDeg: +(R.ang * 180 / Math.PI).toFixed(1) }; },
  spriteFor: (id) => ({ id, has: Sprites.has(id) }),
  sprite: () => { const id = currentRider().id; return { id, has: Sprites.has(id), ready: Sprites.ready(id), pose: Sprites.lastPose || null, drawn: Sprites.drawn || 0, boardDrawn: Sprites.drawnBoard || 0, opt: ['crash', 'grind', 'grab', 'crash-body', 'crash-board'].filter((p) => Sprites.hasPose(id, p)), stats: Sprites.stats, angle: R ? +(((R.sA != null ? R.sA : R.ang)) * 180 / Math.PI).toFixed(2) : 0 }; /* the board angle as drawn */ },
  backdrop: () => Backdrop.debug(),
  logBackdrop: (on) => { Backdrop.log = on ? [] : null; },
  backdropLog: () => { const L = Backdrop.log; if (L) Backdrop.log = []; return L; }, // drains the per-frame log
  // layout audit: standing decor sits behind the snow edge, rideables and man-made hazards stand on level ground
  audit: () => {
    if (!world) return null; const w = world; const slopeOver = (x0, x1) => { let m = 0; for (let x = x0; x <= x1; x += 8) m = Math.max(m, Math.abs(w.slope(x))); return m; };
    return {
      decor: w.decor.filter((d) => STANDING_DECOR.has(d.kind)).map((d) => ({ kind: d.kind, x: Math.round(d.x), sink: decorPlane(d).sink, scale: decorPlane(d).scale, haze: decorPlane(d).haze, inGap: !!w.gapAt(d.x) })),
      natural: w.obs.filter((o) => NATURAL.has(o.kind)).map((o) => ({ kind: o.kind, slope: +w.slope(o.x).toFixed(3), sink: NATURAL_SINK, drawnBeforeTerrain: true })),
      riderH: riderDrawnH(), props: Object.assign({}, BIOME.zurich.props), fgLayers: Backdrop.rt.filter((r) => r.fg && r.b === world.biomeAt(cam.trackX)).length,
      rails: w.paths.filter((p) => p.mode === 'ride' && p.lift != null && p.kind !== 'slopeRail').map((p) => ({ kind: p.kind, x: Math.round(p.bx0), maxSlope: +slopeOver(p.bx0, p.bx1).toFixed(3) })),
      manmade: w.obs.filter((o) => MANMADE.has(o.kind)).map((o) => ({ kind: o.kind, x: Math.round(o.x), maxSlope: +slopeOver(o.x - o.w / 2, o.x + o.w / 2).toFixed(3) })),
      hazards: w.obs.map((o) => ({ kind: o.kind, h: o.h, w: o.w, visible: Math.round(o.h - (NATURAL.has(o.kind) ? NATURAL_SINK : 0)), onGround: Number.isFinite(w.ground(o.x - o.w * 0.3)) && Number.isFinite(w.ground(o.x + o.w * 0.3)) })), overheads: w.overs.length, cliffs: w.decor.filter((d) => d.kind === 'cliffEdge').map((d) => [Math.round(d.x), !!d.counted])
    };
  },
  ahead: () => world ? { obs: world.obs.filter((o) => o.x > R.x).slice(0, 4).map((o) => [o.kind, Math.round(o.x - R.x)]), overs: world.overs.filter((o) => o.x1 > R.x).slice(0, 3).map((o) => [o.kind, Math.round(o.x0 - R.x)]), gaps: world.gaps.filter((g) => g.x1 > R.x && g.kind !== 'kick').slice(0, 3).map((g) => [g.kind, Math.round(g.x0 - R.x)]), kicks: world.gaps.filter((g) => g.x1 > R.x - 600 && g.kind === 'kick').slice(0, 2).map((g) => Math.round(g.x0 - R.x)), pat: (world.patX.filter((q) => q[0] < R.x).pop() || [])[1], slope: +world.slope(R.x).toFixed(2), decor: world.decor.filter((d) => d.x > R.x - 200 && d.x < R.x + 900).map((d) => d.kind).slice(0, 8), terrace: world.decor.some((d) => d.kind === 'terrace' && R.x > d.x && R.x < d.x1), items: world.items.filter((o) => o.x > R.x && !o.taken).slice(0, 3).map((o) => [o.kind, Math.round(o.x - R.x)]) } : null
}) });

function start(data) {
  data = (data && typeof data === 'object') ? data : {};
  buildGrid();
  if (isStr(data.rider)) { const i = ROSTER.findIndex((r) => r.id === data.rider); if (i >= 0) App.riderIdx = i; }
  if (isStr(data.charity) && CHARITY_BY_ID[data.charity]) App.charityId = data.charity;
  Backdrop.init();
  renderHelp();
  resize();
  const onResize = () => { resize(); if (App.screen === 'ride' || App.screen === 'pause') measureHud(); }; // [M3-Q] the HUD boxes follow the size
  if (typeof ResizeObserver === 'function') new ResizeObserver(onResize).observe(canvas); else window.addEventListener('resize', onResize);
  resetWorld(currentRider().look, true);
  Board.init();
  const target = ['title', 'roster', 'charity', 'board'].includes(data.screen) ? data.screen : 'title';
  show(target);
  requestAnimationFrame(frame);
}
let started = false;
const boot = (d) => { if (started) return; started = true; start(d); };
try {
  const hot = window.claude && window.claude.hot;
  if (hot && typeof hot.ready === 'function') hot.ready(boot); else boot(hot && hot.data ? hot.data : {});
} catch (e) { console.error('boot failed', e); boot({}); } // (round 17) log it: a silent failure here left the ride frozen

/* ---- release-window analysis (debug) ---- */
const HAZ_DEFS = { // the O(...) and G(...) hazard sizes of src/55-patterns.js: [kind, h0, h1, w0, w1] / [kind, {gap opts}]
  zurich: [['bollard', 62, 66, 0, 0], ['rock', 72, 80, 74, 90], ['quay', { w0: 200, w1: 270 }]],
  alps: [['rock', 72, 80, 74, 92], ['crevasse', { w0: 190, w1: 270 }], ['rockPair', 72, 80]],
  caverns: [['crystal', 74, 82, 58, 70], ['crevasse', { w0: 190, w1: 260 }]],
  oslo: [['mooring', 60, 64, 40, 48], ['floe', { w0: 200, w1: 260, lipSlope: 0, rise: 8 }], ['jetty', { w0: 240, w1: 320, lipSlope: 0 }]],
  tundra: [['iceblock', 72, 80, 64, 78], ['crevasse', { w0: 190, w1: 260 }]],
  birch: [['stump', 70, 78, 58, 70], ['stream', { w0: 220, w1: 290 }]],
  vienna: [['topiary', 64, 70, 44, 52], ['fountain', 60, 64, 104, 120], ['statue', 72, 78, 40, 48], ['steps', { w0: 200, w1: 270, lipSlope: 0 }]],
  gorge: [['boulder', 72, 80, 74, 92], ['canyon', { w0: 300, w1: 380 }], ['boulderPair', 72, 82]],
  barcelona: [['planter', 60, 64, 62, 76], ['steps', { w0: 210, w1: 280, lipSlope: 0 }]],
  volcanic: [['lavarock', 72, 80, 72, 88], ['lava', { w0: 170, w1: 240 }]]
};
function plainJumpOver(ks, m, v, d, jv) { // take-off d px before x = 0 on a slope m; ks: obstacles placed in a slope frame
  jv *= jumpScale(v); const th = Math.atan(m); let vx = v * Math.cos(th) + Math.sin(th) * jv * 0.6; let vy = Math.max(-PHYS.vyMax, v * Math.sin(th) - Math.cos(th) * jv);
  let x = -d; let y = m * x - 1; let clr = Infinity; const dt = 1 / 120;
  for (let i = 0; i < 400; i++) {
    vy += G0 * dt; x += vx * dt; y += vy * dt; const gyHere = m * x;
    for (const k of ks) {
      const gy = m * k.x; const bx = x + Math.sin(th) * 26; const by = y - Math.cos(th) * 26;
      if (obsHit(k, gy, bx, by, 10) || obsHit(k, gy, x, y - 4, 2)) return { ok: false };
      if (Math.abs(x - k.x) < k.w * 0.5 * (k.hitW || 1) * PHYS.hitW) clr = Math.min(clr, (gy - k.h * PHYS.hitH + (NATURAL_KINDS.has(k.kind) ? 9 : 0)) - y);
    }
    if (vy > 0 && y >= gyHere) { const last = ks[ks.length - 1]; return { ok: x > last.x + last.w * 0.5, clr, land: x }; }
  }
  return { ok: false };
}
function jumpTable(o) {
  const jv = o.jv || PHYS.jumpV; const rows = []; const saved = world; const RH = 70; const savedHit = [PHYS.hitH, PHYS.hitW]; if (o.hitH) PHYS.hitH = o.hitH; if (o.hitW) PHYS.hitW = o.hitW;
  const S0 = speedLevel(0); const SL = SPEED_TABLE[SPEED_TABLE.length - 1][1];
  const speeds = [['floor', S0 * 0.74], ['cap', S0], ['late floor', SL * 0.74], ['late cap', SL], ['brake', S0 * BRAKE.refMin * BRAKE.k], ['late brake', SL * BRAKE.refMin * BRAKE.k]]; // (round 21) the brake floor: 60 % of the cruise speed, at least 95 % of the soft cap
  try {
    for (const b in HAZ_DEFS) {
      for (const def of HAZ_DEFS[b]) {
        const kind = def[0];
        if (typeof def[1] === 'object') { // a gap: widest it can be, at the speed floor where it is built
          const g = def[1]; const lip = g.lipSlope != null ? g.lipSlope : 0.06; const rise = o.oldGaps ? (g.rise != null ? g.rise : 10) : Math.max(GAP_RISE, g.rise != null ? g.rise : 10);
          for (const [sn, v] of speeds) {
            if (sn.includes('cap') || sn.includes('brake')) continue; /* (a braking rider is brought back to the floor by the strip before every hole: the floor rows cover it) */ const vLow = v * 0.95; const late = sn.startsWith('late') ? 1 : 0; const dd = late ? 1.9 : 0;
            const reach = jumpReach(vLow, lip, jv, -rise + PHYS.wallTol - 8) - lerp(35, 8, clamp(dd - 1, 0, 1)); const roll = jumpReach(Math.min(PHYS.vMax - 40, S0 * PHYS.tuckCap + 60), lip, 0, -rise + PHYS.wallTol) + 40;
            const wid = o.oldGaps ? clamp(g.w1 * (1 + 0.2 * dd + 1.4 * late), Math.min(roll, reach), reach) : gapWidth(g.w1 * (1 + 0.2 * dd + 1.4 * late), vLow, Math.min(PHYS.vMax - 40, (late ? SL : S0) * PHYS.tuckCap + 60), lip, rise);
            const rollF = jumpReach(Math.min(PHYS.vMax - 40, (late ? SL : S0) * PHYS.tuckCap + 60), lip, 0, -rise + PHYS.wallTol); // a roll-off at the fastest speed: must fall short
            const L = jumpReach(v, lip, jv, -rise); // a plain jump from the lip at the floor speed
            const margin = L - v * 0.3 - wid; // released 0.30 s before the lip
            rows.push({ biome: b, kind, type: 'gap', speed: sn, v: Math.round(v), width: Math.round(wid), marginPastLip: Math.round(margin), rollShort: Math.round(wid - rollF), ok: margin >= RH && wid > rollF });
          }
          continue;
        }
        const pair = kind.endsWith('Pair'); const k0 = pair ? kind.replace('Pair', '') : kind; const man = MANMADE.has(k0);
        const slopes = man ? [0, 0.06] : pair ? [0.16] : [0.13, 0.21];
        for (const [sn, v] of speeds) {
          if (pair && !sn.startsWith('late')) continue; // pairs only come late
          const dd = sn.startsWith('late') ? 1.9 : 0.2;
          const cap = o.cap || HAZ_CAP; const h = pair ? def[2] : Math.min(man ? cap.manmade : cap.natural, def[2] * (1 + 0.2 * dd) * 1.1); const wv = pair ? 72 : (def[4] || 0) * (1 + 0.1 * dd);
          let worst = null;
          for (const seed of [0.1, 0.5, 0.9]) { // each drawing variant
            const fake = { cur: { id: b }, rng: () => seed, obs: [], hazard: () => ({}) };
            const k = World.prototype.obstacle.call(fake, 0, k0, h, wv); const ks = [k];
            if (pair) { const k2 = World.prototype.obstacle.call(fake, 140, k0, h * 0.9, wv); ks.push(k2); }
            for (const m of slopes) {
              world = { slope: () => m, ry: (x) => m * x };
              let first = null; let lastOk = null; const step = 2; const res = [];
              for (let d = 0; d <= v * 1.1; d += step * Math.max(1, v / 900)) { const r2 = plainJumpOver(ks, m, v, d, jv); res.push([d, r2]); if (r2.ok) { if (first == null) first = d; lastOk = d; } }
              let win = 0; let clr = 0; let tap3 = false;
              if (first != null) {
                win = (lastOk - first) / v; const mid = (first + lastOk) / 2; const rm = res.reduce((a, q) => (Math.abs(q[0] - mid) < Math.abs(a[0] - mid) ? q : a)); clr = rm[1].ok ? rm[1].clr / RH : 0;
                tap3 = [-0.12, 0, 0.12].every((dt) => plainJumpOver(ks, m, v, mid + dt * v, jv).ok); // the untucked tapper: centre and +-0.12 s
              }
              const row = { biome: b, kind, type: 'obs', speed: sn, v: Math.round(v), slope: m, h: Math.round(h), hitTop: Math.round(h * PHYS.hitH - (NATURAL_KINDS.has(k0) ? 9 : 0)), hitW: Math.round(k.w * (k.hitW || 1) * PHYS.hitW), window: +win.toFixed(3), clear: +clr.toFixed(2), tap3, ok: win >= 0.3 && clr >= 0.4 && tap3 };
              if (!worst || row.window < worst.window || (row.window === worst.window && row.clear < worst.clear)) worst = row;
            }
          }
          rows.push(worst);
        }
      }
    }
    // (round 19) the new kinds. Rolling and timed ones: a plain jump over them (a rolling one at the closing speed, its speed
    // ~40 % of the rider's); overhead ones: a riding rider's head clears the underside, and a jump under them hits
    rows.push(...giantRows()); // (round 22) the giant rollers
    for (const kind in HZ2) {
      const d = HZ2[kind]; if (d.giant) continue; if (d.fam === 'over') { for (const m of [0, 0.22]) { const head = 58 / Math.sqrt(1 + m * m); const margin = OVER_H - head; const apex = PHYS.jumpV * PHYS.jumpV / (2 * G0) + head; rows.push({ biome: '*', kind, type: 'over', slope: m, headroom: Math.round(margin), jumpHead: Math.round(apex), ok: margin >= 30 && apex > OVER_H + 20 }); } continue; }
      // [M2-A] a grind piece: its front face is jumped like an obstacle (the rows below, type 'grind': a rect of the face's height and
      // width); here the top itself: no higher than the face the bots and the monitor work with, no higher than a bench (66 px), and
      // under the apex of a plain jump at the slowest speed a rider can have (the brake floor) with 0.4 rider heights to spare
      if (d.fam === 'grind') { const G = GRIND[kind]; const vs = Math.min(...speeds.map((q) => q[1])); const apex = Math.pow(jv * jumpScale(vs), 2) / (2 * G0); rows.push({ biome: '*', kind, type: 'grindTop', top: G.top, face: d.hh, v: Math.round(vs), apex: Math.round(apex), ok: G.top <= d.hh && d.hh <= 66 && apex >= G.top + 0.4 * RH }); }
      const h = d.fam === 'roll' ? d.r * 2 : d.hh; const wv = d.fam === 'roll' ? d.r * 2 : d.ww; const fake = { kind: 'k', x: 0, h, w: wv, shape: d.fam === 'roll' ? 'ellipse' : 'rect', hitW: 0.95 };
      for (const [sn, v0] of speeds) for (const m of [0.13, 0.22]) {
        const v = d.fam === 'roll' ? v0 * (1 - ROLL.k) : v0; let first = null; let lastOk = null; const res = [];
        for (let dd = 0; dd <= v * 1.1; dd += 2 * Math.max(1, v / 900)) { world = { slope: () => m, ry: (x) => m * x }; const r2 = plainJumpOver([fake], m, v, dd, jv); res.push([dd, r2]); if (r2.ok) { if (first == null) first = dd; lastOk = dd; } }
        let win = 0; let clr = 0; if (first != null) { win = (lastOk - first) / v; const mid = (first + lastOk) / 2; const rm = res.reduce((a, q) => (Math.abs(q[0] - mid) < Math.abs(a[0] - mid) ? q : a)); clr = rm[1].ok ? rm[1].clr / RH : 0; }
        rows.push({ biome: '*', kind, type: d.fam, speed: sn, v: Math.round(v0), slope: m, h, window: +win.toFixed(3), clear: +clr.toFixed(2), ok: win >= 0.3 && clr >= 0.4 });
      }
    }
  } finally { world = saved; PHYS.hitH = savedHit[0]; PHYS.hitW = savedHit[1]; }
  return rows;
}

// (round 22) scripted human inputs against the first rolling hazard of a fixed world (debug seed + patterns): the brake is
// pressed at a chosen time and held (or only tapped) until a jump at a chosen time; the run is stepped synchronously with
// the real simulation. For each brake start the jump times that clear it are counted (a trial passes when the rider gets
// past the roller and rides on for a second without crashing, or the roller breaks up first).
function rollScan(opt) {
  const look = currentRider().look; const pick = opt.kind ? (q) => q.kind === opt.kind : (q) => q.fam === 'roll';
  const trial = (brakeAt, brakeEnd, jumpAt) => {
    resetWorld(look, false); Input.clear(); Ctl.down = false; let jumped = false; const o0 = world.haz2.find(pick); let o = o0; let passT = null; let rel = null; let meetT = null; let vAt = null;
    for (let i = 0; i < 120 * 40; i++) {
      if (!o) { o = world.haz2.find(pick); }
      const t = run.t; const bk = brakeAt != null && t >= brakeAt && t < brakeEnd && !(jumpAt != null && t >= jumpAt); Input.setL('scan', bk);
      if (jumpAt != null && !jumped && t >= jumpAt) { Input.tap('key'); jumped = true; }
      step(STEP);
      if (o && o.rel && rel == null) rel = run.t;
      if (o && meetT == null && !o.gone && R.x + 30 >= o.x - o.r) { meetT = run.t; vAt = R.s; }
      if (R.crashed) return { ok: false, crash: R.crashKind, t: +run.t.toFixed(2), rel, meetT, vAt };
      if (o && passT == null && (o.gone || R.x > o.x + o.r + 40)) passT = run.t;
      if (passT != null && run.t > passT + 1.0) return { ok: true, gone: !!(o && o.gone && R.x < o.x), rel, meetT, vAt };
    }
    return { ok: false, crash: 'timeout', rel, meetT };
  };
  const base = trial(null, 0, null); // no input: where it is released and met
  const out = { base, rows: [] }; if (base.rel == null || base.meetT == null) return out;
  const t0 = Math.max(base.rel - (opt.before != null ? opt.before : 1.0), base.meetT - (opt.span != null ? opt.span : 2.6)); const t1 = base.meetT - 0.1; /* (round 26: it rolls from far out of sight; the scan starts when it is about to come into view) */ const tap = opt.tap || 0;
  for (let tb = t0; tb <= t1 + 1e-6; tb += opt.bStep || 0.1) {
    const be = tap ? tb + tap : 1e9; const ok = []; let first = null; let last = null; let best = 0; let runL = 0; let n = 0;
    for (let tj = tb + 0.05; tj <= base.meetT + (opt.jEnd || 3); tj += opt.jStep || 0.02) { const r2 = trial(tb, be, tj); n++; if (r2.ok) { ok.push(+tj.toFixed(2)); if (first == null) first = tj; last = tj; runL += opt.jStep || 0.02; best = Math.max(best, runL); } else runL = 0; }
    out.rows.push({ brakeAt: +(tb - base.meetT).toFixed(2), trials: n, clearing: ok.length, window: +best.toFixed(2), first: first == null ? null : +(first - base.meetT).toFixed(2), last: last == null ? null : +(last - base.meetT).toFixed(2) });
  }
  return out;
}
// (round 22, tests) scripted human inputs against the first giant roller of a fixed world: times are seconds after its tell
// (a crossing's rumble, a chase's break-away); brake / race are held over [from, to); a jump is pressed at jumpAt, or when the
// rider is jumpGap px ahead of a chasing ball's front (jumpGap) / jumpDx px before a crossing one's centre (jumpDx).
// Returns how it ended: 'ok' (past it, or it is gone, and a second more without a crash) or the crash kind.
function giantTrial(plan) {
  resetWorld(currentRider().look, false); Input.clear(); Ctl.down = false; let o = null; let t0 = null; let jumped = false; let past = null; let racing = false;
  for (let i = 0; i < 120 * 60; i++) {
    if (!o) o = world.haz2.find((q) => q.giant && (!plan.kind || q.kind === plan.kind)) || null;
    if (o && t0 == null && o.st !== 'wait') t0 = run.t;
    const te = t0 == null ? -1e9 : run.t - t0; const inn = (q) => q && te >= q[0] && te < q[1];
    Input.setL('trial', inn(plan.brake)); const raceNow = inn(plan.race) && !jumped; if (raceNow && !racing) { Input.push(true, 'key'); racing = true; } else if (!raceNow && racing) { Input.push(false, 'key'); racing = false; } // (the race: the main button held; its end is a release, a jump)
    if (!jumped && o && t0 != null) {
      const g = o.fam === 'chase' ? R.x - (o.x + o.r * GIANT.hitK) : o.x - R.x;
      if ((plan.jumpAt != null && te >= plan.jumpAt) || (plan.jumpGap != null && o.fam === 'chase' && g <= plan.jumpGap) || (plan.jumpDx != null && o.fam === 'cross' && g <= plan.jumpDx)) { if (racing) { Input.push(false, 'key'); racing = false; } else Input.tap('key'); jumped = true; }
    }
    step(STEP);
    if (R.crashed) return { end: R.crashKind, te: +te.toFixed(2), x: Math.round(R.x), jumped };
    if (o && past == null && t0 != null && (o.gone || (o.fam === 'cross' ? R.x > o.x + o.r + 40 : R.x > o.xe + 40))) past = run.t;
    if (past != null && run.t > past + 1) return { end: 'ok', te: +te.toFixed(2), jumped, vAt: Math.round(R.s) };
  }
  return { end: 'timeout' };
}
function refObj(type, key) { const w = world; if (type === 'haz2') return w.haz2.filter((q) => q.kind === key).sort((a, b) => a.x - b.x)[0] || null; if (type === 'ramp') return w.ramps[0] || null; return w.structs.find((q) => q.id === key) || null; }
function refBox(type, o) { const w = world;
  if (type === 'haz2') { // (round 21) the hazard with its surroundings (they reach out ~220 px)
    if (o.fam === 'over') { const gy = Math.min(w.ry(o.x0 - 150), w.ry(o.x1 + 150), w.ry(o.x)); const gb = Math.max(w.ry(o.x0 - 150), w.ry(o.x1 + 230)); const top = o.look === 'stalactite' ? gy - 620 : o.look === 'branch' ? gy - 520 : o.look === 'balcony' ? gy - OVER_H - 360 : o.look === 'overhang' ? gy - OVER_H - 300 : o.rope ? gy - 320 : gy - OVER_H - (o.th || 30) - 60; return [o.x0 - (o.look === 'pergola' ? 170 : 110), top, o.x1 + (o.look === 'balcony' || o.look === 'overhang' ? 240 : o.look === 'pergola' || o.rope ? 180 : 110), gb + 16]; }
    if (o.fam === 'grind') { const gy = Math.min(w.ry(o.x0 - 200), w.ry(o.x)); return [o.x0 - 200, gy - 260, o.x1 + 200, w.ry(o.x1 + 200) + 18]; } // [M2-A] the whole piece: front face, top, far end
    if (o.fam === 'roll') { const gy = w.ry(o.x); return [o.x - 200, gy - 180, o.x + o.r + 80, w.ry(o.x + o.r + 80) + 22]; } // (round 26: round the thing itself; it has no heap)
    const gy = w.ry(o.x); return [o.x - 180, gy - (o.look === 'jet' ? 200 : o.hh + 60), o.x + 180, w.ry(o.x + 180) + 16]; }
  if (type === 'ramp') { const x1 = o.lipX + 700; return [o.top.x - 160, Math.min(o.top.y, o.lipY) - 230, x1, w.ry(x1) + 20]; }
  let top = Infinity; let bot = -Infinity; for (let x = o.x0; x <= o.x1; x += 40) { top = Math.min(top, structTop(o, x)); bot = Math.max(bot, w.ry(x) + 20); } return [o.x0, top - 20, o.x1, bot]; }
function refColors(type, o) { // draws the object once on a scratch canvas through a context that records every fill and stroke style
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64; const real = cv.getContext('2d'); const seen = new Set(); const hex = (v) => { if (typeof v !== 'string') return null; const m = v.match(/rgba?\(([^)]+)\)/); if (m) { const p = m[1].split(',').map(Number); return '#' + p.slice(0, 3).map((q) => Math.round(q).toString(16).padStart(2, '0')).join(''); } return v.startsWith('#') ? v.slice(0, 7).toLowerCase() : null; };
  const proxy = new Proxy(real, { set(t, k, v) { if (k === 'fillStyle' || k === 'strokeStyle') { const h = hex(v); if (h) seen.add(h); } t[k] = v; return true; }, get(t, k) { const v = t[k]; return typeof v === 'function' ? v.bind(t) : v; } });
  const saved = ctx; ctx = proxy; const P = Backdrop.P; try { if (type === 'haz2') drawHz2(o, P, 1); else if (type === 'ramp') drawRamp(o, P, 1); else drawStruct(o, P, 1); } catch (e) { /* only the colours matter */ } ctx = saved; return [...seen];
}
/* ---- (round 17) layout audit: what a generated world would draw, checked against the readability rules ---- */
const FURNITURE = new Set(['bench', 'railing', 'balustrade', 'mosaic', 'gunwale', 'deck', 'column', 'log']); // rideables with a body down to the snow
function layoutAudit(seed, toX, biome) {
  const w = new World(seed || 1, 0, biome || 'zurich'); w.gen(toX || 120000); const bad = []; const add = (rule, x, what) => { if (bad.length < 60) bad.push({ rule, x: Math.round(x), what, biome: w.biomeAt(x), pat: (w.patX.filter((q) => q[0] <= x).pop() || [])[1] }); };
  const holes = w.gaps.filter((g) => g.kind !== 'kick'); const kicks = w.gaps.filter((g) => g.kind === 'kick');
  const inHole = (x, pad) => holes.find((g) => x > g.x0 - pad && x < g.x1 + pad && !(g.span));
  const spans = w.decor.filter((d) => ['terrace', 'stairs', 'harbourIce', 'basaltFloor', 'opera'].includes(d.kind));
  const standing = w.decor.filter((d) => DECOR_HALF[d.kind] != null);
  const obsVisible = (d) => !(['bush', 'stones', 'urn', 'cairn', 'marker'].includes(d.kind) && w.obs.some((o) => Math.abs(o.x - d.x) < 520)) && !(d.kind === 'topiaryTall' && w.obs.some((o) => Math.abs(o.x - d.x) < 200)) && !(['crystalTree'].includes(d.kind) && w.obs.some((o) => Math.abs(o.x - d.x) < 300)) && !(d.kind === 'spire' && w.obs.some((o) => Math.abs(o.x - d.x) < 260)) && !(d.kind === 'mast' && (w.obs.some((o) => Math.abs(o.x - d.x) < 240) || w.gapAt(d.x))); // what the renderer leaves out anyway
  const rideLift = (p, x) => { const y = p.yAtX(x); return Number.isFinite(y) ? w.ry(x) - y : 0; };
  // decoration
  for (const d of standing) {
    if (!obsVisible(d)) continue; const hw = DECOR_HALF[d.kind];
    if (inHole(d.x, hw)) add('decor in or over a hole', d.x, d.kind); else if (inHole(d.x, hw + 90)) add('decor on a lip', d.x, d.kind);
    const k = kicks.find((g) => Math.abs(d.x - g.x0) < hw + 30); if (k) add('decor on a lip', d.x, d.kind);
    const o = w.obs.find((q) => Math.abs(q.x - d.x) < q.w / 2 + hw + 10); if (o) add('decor overlaps a hazard', d.x, d.kind + '/' + o.kind);
    if (['pillar', 'logStump'].includes(d.kind)) continue; // challenge structures: checked with their rideables
    const p = w.paths.find((q) => q.mode !== 'loop' && d.x > q.bx0 + q.ox - hw - 20 && d.x < q.bx1 + q.ox + hw + 20 && rideLift(q, clamp(d.x, q.bx0, q.bx1)) < 330); if (p) add('decor overlaps a rideable', d.x, d.kind + '/' + p.kind);
    const sp = spans.find((q) => d.x > q.x - hw && d.x < q.x1 + hw && !(d.kind === 'lamp' && q.kind === 'terrace')); if (sp) add('decor on a structure', d.x, d.kind + '/' + sp.kind);
    if (w.gates.some((q) => Math.abs(q.x - d.x) < hw + 70) || w.pads.some((q) => d.x > q.x0 - hw && d.x < q.x1 + hw) || w.vents.some((v) => Math.abs(v.x - d.x) < hw + 50)) add('decor overlaps a challenge piece', d.x, d.kind);
    const other = standing.find((e) => e !== d && ['pillar', 'logStump'].includes(e.kind) && Math.abs(e.x - d.x) < hw + DECOR_HALF[e.kind] + 10); if (other) add('decor overlaps a structure post', d.x, d.kind + '/' + other.kind);
  }
  // hazards
  for (const o of w.obs) {
    if (inHole(o.x, o.w / 2 + 60)) add('hazard at a hole', o.x, o.kind);
    if (kicks.some((g) => o.x + o.w / 2 > g.x0 - 30 && o.x - o.w / 2 < g.x1 + 30)) add('hazard on a lip', o.x, o.kind);
    const p = w.paths.find((q) => q.mode !== 'loop' && o.x + o.w / 2 > q.bx0 + q.ox - 20 && o.x - o.w / 2 < q.bx1 + q.ox + 20 && rideLift(q, clamp(o.x, q.bx0, q.bx1)) < o.h + 120); if (p) add('hazard under or in a rideable', o.x, o.kind + '/' + p.kind);
    if (w.pads.some((q) => o.x > q.x0 - 60 && o.x < q.x1 + 60) || w.gates.some((q) => Math.abs(q.x - o.x) < 90) || w.vents.some((v) => Math.abs(v.x - o.x) < 90)) add('hazard on a challenge piece', o.x, o.kind);
  }
  // rideables: never through the terrain, never over a hole unless a bridge, never through each other
  for (const p of w.paths) {
    if (p.mode === 'loop') continue; const n = p.pts.length;
    for (let i = 0; i < n; i += 2) { const q = p.pts[i]; const g = w.ry(q.x); const endTol = (i < 3 || i > n - 4) ? 7 : 0; if (q.y > g - 2 + endTol && !w.gapAt(q.x)) { add('rideable below the snow', q.x, p.kind); break; } }
    if (!p.gap && p.kind !== 'ledge' && !p.st) { const g = holes.find((h) => p.bx1 > h.x0 && p.bx0 < h.x1); if (g) add('rideable over a hole', p.bx0, p.kind + '/' + g.kind); }
    if (FURNITURE.has(p.kind) && kicks.some((g) => p.bx1 > g.x0 - 10 && p.bx0 < g.x1 + 10)) add('rideable over a drop', p.bx0, p.kind);
    for (const q of w.paths) { if (q === p || q.mode === 'loop' || q.bx0 < p.bx0) continue; if (q.bx0 > p.bx1 - 4) continue; const x = (Math.max(p.bx0, q.bx0) + Math.min(p.bx1, q.bx1)) / 2; const d = Math.abs(p.yAtX(x) - q.yAtX(x)); if (d < 90) add('rideables cross', x, p.kind + '/' + q.kind); }
  }
  // hearts and items: never below the snow, inside a hazard or inside a piece of furniture
  const T = { x: 0, y: 0 };
  for (const h of w.hearts) {
    w.heartPos(h, T); if (w.gapAt(T.x)) continue; const g = w.ry(T.x);
    if (T.y > g - 14) add('heart in the snow', T.x, h.kind);
    if (w.obs.some((o) => Math.abs(o.x - T.x) < o.w * 0.5 && T.y > w.ry(o.x) - o.h - 4)) add('heart inside a hazard', T.x, h.kind);
    const fp = w.paths.find((q) => FURNITURE.has(q.kind) && T.x > q.bx0 && T.x < q.bx1 && T.y > q.yAtX(T.x) + 6 && T.y < g); if (fp) add('heart inside furniture', T.x, fp.kind);
  }
  // (round 18) structures: lines held at both ends, supports standing on the terrain, nothing inside the terrain or inside
  // another object, and the slope under them clear for a rider who missed the entry
  for (const st of w.structs) {
    const L = st.line; const n = L.length; const held = st.held || [[L[0].x, L[n - 1].x]]; const sup = st.sup; const onT = (s) => Math.abs(s.foot - 12 - w.ry(s.x)) < 3 && !(w.gapAt(s.x) && w.gapAt(s.x).kind !== 'kick') && s.top < s.foot - 20;
    for (const s of sup) if (!onT(s)) add('structure support not standing on the terrain', s.x, st.id);
    for (const [a, b] of held) { const grounded = w.ry(a) - lineAt(L, a) < 70 || w.ry(b) - lineAt(L, b) < 70 || (st.up && a <= st.up.x + 1); if (!grounded && !sup.some((s) => s.x > a - 40 && s.x < b + 40 && onT(s))) add('structure part not held up', a, st.id); }
    for (const p of st.pieces) for (const e of [p.pts[0], p.pts[p.pts.length - 1]]) {
      const ground = w.ry(e.x) - e.y < 70 || (st.up && (Math.abs(e.x - st.up.x) < 120 || Math.abs(e.x - st.down.x) < 300)); const takeoff = st.takeoff && Math.abs(st.takeoff.x - e.x) < 2; const inHeld = held.some(([a, b]) => e.x >= a - 6 && e.x <= b + 6);
      const atSup = sup.some((s) => Math.abs(s.x - e.x) <= s.w / 2 + 34) || (st.kind === 'lift' && sup.some((s) => Math.abs(s.x - e.x) <= 100));
      const needSup = st.kind === 'walkway' || st.kind === 'aqueduct' || st.kind === 'lift' || st.kind === 'arch' || st.kind === 'trestle' || st.kind === 'pipeline';
      if (!(ground || takeoff || (inHeld && (!needSup || atSup)))) add('structure line ends in mid-air', e.x, st.id + '/' + p.kind);
    }
    for (let i = 0; i < n; i += 3) { const q = L[i]; if (q.y > w.ry(q.x) - 6 && i < n - 4) { add('structure inside the terrain', q.x, st.id); break; } }
    if (st.kind === 'lift') for (const s of sup) if (Math.abs(lineAt(L, s.x) - s.top) > 4) add('lift cable off a tower head', s.x, st.id);
    const xa = st.x0; const xb = st.clearX || st.x1;
    for (const h of w.hz) if (h.x1 > xa && h.x < xb) add('hazard under a structure', h.x, st.id + '/' + h.type);
    for (const g of holes) if (g.x1 > st.x0 && g.x0 < st.x1) add('hole under a structure', g.x0, st.id + '/' + g.kind);
    for (const d of standing) if (obsVisible(d) && d.x > st.x0 - DECOR_HALF[d.kind] && d.x < st.x1 + DECOR_HALF[d.kind]) add('decor inside a structure', d.x, st.id + '/' + d.kind);
    if (w.vents.some((v) => v.x > st.x0 && v.x < st.x1) || w.pads.some((q) => q.x1 > st.x0 && q.x0 < st.x1) || w.gates.some((q) => q.x > st.x0 && q.x < st.x1)) add('challenge piece inside a structure', st.x0, st.id);
    for (const p of w.paths) if (!p.st && p.mode !== 'loop' && p.bx1 > st.x0 && p.bx0 < st.x1) add('rideable inside a structure', p.bx0, st.id + '/' + p.kind);
    if (st.kind !== 'lift') for (const it of w.items) if (it.x > L[0].x && it.x < L[n - 1].x && it.y > lineAt(L, it.x) + 8 && it.y < w.ry(it.x) - 8) add('item inside a structure', it.x, st.id);
  }
  // (round 19) the delivered art's ride edge (a house's ridge, the ship's deck, the glass house's roof edge and dome) within 3 px
  // of the ride line along the whole structure, as the art is laid out (level houses; ship sections along the deck's chords;
  // glass sections sheared between the line's ends, the dome by the art's arc)
  for (const st of w.structs) {
    const L = st.line; const off = (x, y) => { if (Math.abs(y - lineAt(L, x)) > 3) { add('art ride edge off the ride line', x, st.id); return true; } return false; };
    if (st.kind === 'houses') for (const h of st.houses) { let bad2 = false; for (let x = h.x0 + 12; x < Math.min(h.x1, st.xEnd) - 12 && !bad2; x += 10) if (!st.breaks.some((b) => x > b[0] && x < b[1])) { if (x > h.x0 + 330) { add('ride line with no art house under it', x, st.id); bad2 = true; } else bad2 = off(x, h.ridge); } } // (an art house is at most 330 px wide)
    if (st.kind === 'glass' && st.glass) for (const g of st.glass) for (const q of g.secs) { const x1 = q.x + q.uw * g.k; const y0 = lineAt(L, q.x); const y1 = lineAt(L, x1); let bad2 = false; for (let x = q.x + 5; x < x1 - 5 && !bad2; x += 10) bad2 = off(x, y0 + (y1 - y0) * (x - q.x) / (x1 - q.x) + (q.dome ? (glassDomeY(940 + (x - q.x) / g.k) - 220) * g.k : 0)); }
    if (st.kind === 'ship') for (const [pa, pb] of st.parts) { const len = pb - pa; const k = Math.min(150, 60 + len * 0.06) / 190; const T = len / k; const n = Math.max(0, Math.floor((T - 810) / 500)); const part = Math.max(0, T - 810 - 500 * n); const secs = [400].concat(Array(n).fill(500), part > 1 ? [part] : [], [410]); let x = pa; let bad2 = false;
      for (const u of secs) { const x1 = Math.min(pb, x + u * k); const y0 = lineAt(L, x); const y1 = lineAt(L, x1); for (let xx = x + 5; xx < x1 - 5 && !bad2; xx += 10) bad2 = off(xx, y0 + (y1 - y0) * (xx - x) / (x1 - x)); x = x1; } }
  }
  // (round 19) the new hazard kinds: attached by construction (posts, trunks, the cave roof, piles, basins, cracks); never in
  // or over a hole or on a lip, nothing else inside their span, a rolling one's whole run clear (no hole, hazard, rideable)
  for (const o of w.haz2) {
    const a = o.fam === 'roll' ? o.x0 - 100 : o.fam === 'over' || o.fam === 'grind' ? o.x0 : o.giant ? o.x0 - (o.fam === 'cross' ? 60 : 0) : o.x - o.ww; const b = o.fam === 'roll' ? o.meet + 300 : o.fam === 'over' || o.fam === 'grind' ? o.x1 : o.giant ? o.x1 + 60 : o.x + o.ww; // ([M2-A] a grind piece: its span)
    if (w.gaps.some((g) => g.x1 > a - 40 && g.x0 < b + 40)) add('new hazard at a hole or lip', a, o.kind);
    if (w.obs.some((q) => q.x + q.w / 2 > a - 30 && q.x - q.w / 2 < b + 30)) add('new hazard with another inside it', a, o.kind);
    const at = (q) => (q.fam === 'roll' ? q.meet : q.fam === 'chase' ? q.xs : q.x); if (w.haz2.some((q) => q !== o && at(q) > a - 30 && at(q) < b + 30)) add('new hazards overlapping', a, o.kind);
    if (w.paths.some((p) => p !== o.path /* [M2-A] a grind piece's own top */ && p.mode !== 'loop' && p.bx1 > a && p.bx0 < b)) add('new hazard under or on a rideable', a, o.kind);
    if (w.structs.some((st) => st.x1 > a && st.x0 < b)) add('new hazard inside a structure', a, o.kind);
    if (o.fam === 'over' && w.hearts.some((h) => { w.heartPos(h, T); return T.x > o.x0 - 20 && T.x < o.x1 + 20 && T.y < o.under(T.x) + 30; })) add('heart up under an overhead hazard', o.x, o.kind);
  }
  for (const it of w.items) { const g = w.ry(it.x); if (!w.gapAt(it.x) && it.y > g - 20) add('item in the snow', it.x, it.kind); if (w.obs.some((o) => Math.abs(o.x - it.x) < o.w * 0.5 + 20 && it.y > w.ry(o.x) - o.h - 20)) add('item inside a hazard', it.x, it.kind); const fp = w.paths.find((q) => FURNITURE.has(q.kind) && it.x > q.bx0 - 20 && it.x < q.bx1 + 20 && it.y > q.yAtX(clamp(it.x, q.bx0, q.bx1)) - 10 && it.y < g); if (fp) add('item inside furniture', it.x, fp.kind); }
  return { n: { decor: standing.length, obs: w.obs.length, paths: w.paths.length, hearts: w.hearts.length, items: w.items.length, cons: w.cons.length, structs: w.structs.length, haz2: w.haz2.length }, bad };
}
// (round 24) the canvas popups and callouts: ask for their font early so the first popup does not draw in the fallback ([M3-Q] Rubik)
try { if (document.fonts && document.fonts.load) { document.fonts.load("700 20px Rubik"); document.fonts.load("500 20px Rubik"); } } catch (e) { /* fall back cleanly */ }
