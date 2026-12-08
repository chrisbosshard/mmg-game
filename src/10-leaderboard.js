/* ======================================================================
 * Leaderboard: REST (config URL) > Artifact db/user > localStorage
 * ==================================================================== */
const MAX_SCORE = 5000000;
const MAX_DIST = 1000000;
const clampInt = (v, a, b) => { v = Number(v); return Number.isFinite(v) ? Math.floor(clamp(v, a, b)) : a; };
function sanitizeEntry(id, d) {
  if (!d || typeof d !== 'object' || !isStr(id) || !id || id.length > 200) return null;
  const best = Number(d.best);
  if (!Number.isFinite(best) || best <= 0 || best > MAX_SCORE) return null;
  return {
    id, best: Math.floor(clamp(best, 0, MAX_SCORE)),
    rider: isStr(d.rider) && RIDER_BY_ID[d.rider] ? d.rider : null,
    charity: isStr(d.charity) && CHARITY_BY_ID[d.charity] ? d.charity : null,
    nick: cleanText(d.nick, 24), hearts: clampInt(d.hearts, 0, 100000), at: clampInt(d.at, 0, 4102444800000),
    dist: Number.isInteger(Number(d.dist)) && Number(d.dist) > 0 && Number(d.dist) <= MAX_DIST ? Number(d.dist) : 0,
    heartPts: d.heartPts != null && Number.isFinite(Number(d.heartPts)) ? clampInt(d.heartPts, 0, clampInt(d.hearts, 0, 100000) * 25) : null // [M3-N] 5-25 per heart (Version 33); null before
  };
}
const byBest = (a, b) => (b.best - a.best) || (a.at - b.at);

const Board = {
  mode: 'local', // 'local' | 'rest' | 'shared'
  entries: [], names: Object.create(null), note: '', readOnly: false,
  myId: null, pendingRun: null, listeners: new Set(),
  db: null, user: null, unsub: null, retries: 0,
  restPublicId: lsGet('mmgride.rest.pubid') || null, restBest: Number(lsGet('mmgride.rest.best')) || 0, restOnline: false, pollTimer: 0,
  sharedBest: 0,
  onChange(f) { this.listeners.add(f); },
  emit() { this.listeners.forEach((f) => { try { f(); } catch (e) { console.error(e); } }); },

  /* ---- local ---- */
  localLoad() {
    let arr = [];
    try { const o = JSON.parse(lsGet('mmgride.board.v1') || 'null'); if (o && Array.isArray(o.entries)) arr = o.entries; } catch (e) { arr = []; }
    const out = []; const seen = new Set();
    arr.slice(0, 500).forEach((d) => { if (!d || !isStr(d.id) || !d.id.startsWith('local:') || seen.has(d.id)) return; const e = sanitizeEntry(d.id, d); if (e) { seen.add(e.id); out.push(e); } });
    return out.sort(byBest);
  },
  localSave(list) { lsSet('mmgride.board.v1', JSON.stringify({ v: 1, entries: list.slice(0, 300) })); },
  localKey(nick) { return 'local:' + (cleanText(nick, 24).toLowerCase() || 'someone'); },
  localSubmit(run) {
    const list = this.localLoad(); const id = this.localKey(run.nick); const cur = list.find((e) => e.id === id);
    if (cur && cur.best >= run.score) return { prevBest: cur.best };
    const e = { id, best: run.score, rider: run.rider, charity: run.charity, nick: run.nick, hearts: run.hearts, heartPts: run.heartPts, at: Date.now(), dist: run.dist };
    const next = list.filter((x) => x.id !== id); next.push(e); next.sort(byBest); this.localSave(next);
    return { prevBest: cur ? cur.best : 0 };
  },

  /* ---- shared queries ---- */
  myKey(nick) {
    if (this.mode === 'shared') return this.myId;
    if (this.mode === 'rest') return this.restPublicId;
    return this.localKey(nick);
  },
  myBest(nick) {
    const k = this.myKey(nick); const e = k ? this.entries.find((x) => x.id === k) : null;
    let b = e ? e.best : 0;
    if (this.mode === 'rest') b = Math.max(b, this.restBest);
    if (this.mode === 'shared') b = Math.max(b, this.sharedBest);
    return b;
  },
  record() { return this.entries.length ? this.entries[0] : null; },
  displayName(e) {
    if (!e) return '';
    if (this.mode === 'shared') return (this.names[e.id] || e.nick || 'Someone');
    return e.nick || 'Someone';
  },
  label() { return this.mode === 'local' ? S.localBoard : S.sharedBoard; },

  /* ---- startup ---- */
  init() {
    this.entries = this.localLoad();
    // REST first when configured, except inside an Artifact viewer (window.claude), where the
    // relative URL does not exist; there the db backend is used, then localStorage.
    if (LB_URL && !(window.claude && typeof window.claude.use === 'function')) { this.mode = 'rest'; this.restFirst = true; this.restRefresh(); return; }
    this.initArtifact();
  },

  /* ---- REST ---- */
  playerId() {
    let id = lsGet('mmgride.pid');
    if (!id || !/^[0-9a-f-]{36}$/.test(id)) { id = uuid(); lsSet('mmgride.pid', id); }
    return id;
  },
  async fetchJson(path, opts) {
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const t = setTimeout(() => { try { ctl && ctl.abort(); } catch (e) { /* ignore */ } }, 8000);
    try {
      const res = await fetch(LB_URL + path, Object.assign({ signal: ctl ? ctl.signal : undefined, credentials: 'omit', cache: 'no-store', headers: { 'Content-Type': 'application/json' } }, opts || {}));
      if (!res.ok) { const er = new Error('HTTP ' + res.status); er.status = res.status; throw er; }
      const txt = await res.text(); if (txt.length > 200000) throw new Error('too large');
      try { return JSON.parse(txt); } catch (e) { const er = new Error('not json'); er.status = 404; throw er; }
    } finally { clearTimeout(t); }
  },
  restOffline() {
    this.restOnline = false; this.note = 'Leaderboard offline: showing this device only.';
    this.entries = this.localLoad(); this.mode = 'rest'; this.emit();
  },
  async restRefresh() {
    try {
      const o = await this.fetchJson('/scores?limit=100');
      const rows = o && Array.isArray(o.scores) ? o.scores : null; if (!rows) throw new Error('bad shape');
      const out = []; const seen = new Set();
      rows.slice(0, 100).forEach((r) => { if (!r || !isStr(r.id) || seen.has(r.id)) return; const e = sanitizeEntry(r.id, r); if (e) { seen.add(e.id); out.push(e); } });
      this.entries = out.sort(byBest); this.restOnline = true; this.note = ''; this.restFirst = false;
      const mine = this.restPublicId && out.find((e) => e.id === this.restPublicId);
      if (mine && mine.best > this.restBest) { this.restBest = mine.best; lsSet('mmgride.rest.best', String(mine.best)); }
      this.emit();
      if (this.pendingRun) { const p = this.pendingRun; this.pendingRun = null; this.submit(p); }
    } catch (e) {
      // No backend at this URL at all (404 / HTML page): fall through quietly to db, then local.
      if (this.restFirst && e && (e.status === 404 || e.status === 405)) { this.restFirst = false; this.mode = 'local'; this.entries = this.localLoad(); this.initArtifact(); return; }
      this.restOffline();
    }
    this.restFirst = false;
  },
  startPolling() { this.stopPolling(); if (this.mode !== 'rest') return; this.restRefresh(); this.pollTimer = setInterval(() => this.restRefresh(), 20000); },
  stopPolling() { if (this.pollTimer) clearInterval(this.pollTimer); this.pollTimer = 0; },
  async restSubmit(run) {
    const prevBest = this.restBest;
    if (run.score <= prevBest) return { prevBest };
    try {
      const o = await this.fetchJson('/scores', { method: 'POST', body: JSON.stringify({ playerId: this.playerId(), nick: run.nick, rider: run.rider, charity: run.charity, score: run.score, hearts: run.hearts, heartPts: run.heartPts, dist: run.dist }) }); // [M3-N] heartPts
      if (!o || o.ok !== true) throw new Error('rejected');
      if (isStr(o.id) && o.id.length <= 200) { this.restPublicId = o.id; lsSet('mmgride.rest.pubid', o.id); }
      const best = clampInt(o.best, 0, MAX_SCORE); this.restBest = Math.max(best, run.score); lsSet('mmgride.rest.best', String(this.restBest));
      await this.restRefresh();
      return { prevBest, saved: true };
    } catch (e) {
      this.pendingRun = run; this.restOffline();
      return { prevBest, saved: false, note: 'Leaderboard offline: saved on this device and will retry.' };
    }
  },

  /* ---- Artifact db/user ---- */
  async initArtifact() {
    const c = window.claude;
    if (!c || typeof c.use !== 'function') { this.mode = 'local'; this.emit(); return; }
    let db = null; let user = null;
    try { [db, user] = await Promise.all([withTimeout(c.use('db'), 11000), withTimeout(c.use('user'), 11000)]); } catch (e) { db = null; user = null; }
    if (!db || !user || typeof db.collection !== 'function') { this.mode = 'local'; this.emit(); return; }
    let id = null; let canWrite = null;
    try { id = await withTimeout(user.id(), 8000); } catch (e) { id = null; }
    try { canWrite = await withTimeout(user.can('data.write'), 5000); } catch (e) { canWrite = null; }
    this.db = db; this.user = user; this.mode = 'shared';
    this.myId = (isStr(id) && /^[A-Za-z0-9_\-.~:@+]{1,200}$/.test(id) && id !== '.' && id !== '..') ? id : null;
    this.readOnly = !this.myId || canWrite === false;
    this.entries = []; this.note = 'Loading shared board…'; this.emit();
    if (this.myId) {
      try { const s = await withTimeout(db.collection('scores').doc(this.myId).get(), 9000); if (s && s.exists) { const e = sanitizeEntry(this.myId, s.data()); if (e) this.sharedBest = e.best; } } catch (e) { /* ignore */ }
    }
    this.subscribe();
    if (this.pendingRun) { const p = this.pendingRun; this.pendingRun = null; this.submit(p); }
  },
  subscribe() {
    let loaded = false;
    const timer = setTimeout(() => { if (!loaded) { this.note = this.entries.length ? 'The shared board may be out of date.' : 'The shared board can’t be reached yet.'; this.emit(); } }, 10000);
    try {
      this.unsub = this.db.collection('scores').orderBy('best', 'desc').limit(100).onSnapshot((snap) => {
        const out = [];
        (snap && Array.isArray(snap.docs) ? snap.docs : []).forEach((d) => { let body = null; try { body = d.data(); } catch (e) { body = null; } const e = sanitizeEntry(d.id, body); if (e) out.push(e); });
        this.entries = out.sort(byBest);
        const mine = this.myId && out.find((e) => e.id === this.myId); if (mine) this.sharedBest = Math.max(this.sharedBest, mine.best);
        if (snap && snap.metadata && !snap.metadata.fromCache) { loaded = true; clearTimeout(timer); this.note = this.readOnly ? 'You can view the board, but your runs can’t be saved here.' : ''; }
        this.refreshNames(); this.emit();
      }, (err) => {
        loaded = true; clearTimeout(timer);
        const code = err && err.code;
        if ((code === 'unavailable' || !code) && this.retries < 3) { this.retries++; this.note = 'Reconnecting to the shared board…'; setTimeout(() => this.subscribe(), 4000 * this.retries); }
        else if (code === 'revoked') { this.readOnly = true; this.note = 'The shared board is no longer available in this view.'; }
        else this.note = 'The shared board is unavailable right now.';
        this.emit();
      });
    } catch (e) { clearTimeout(timer); this.note = 'The shared board is unavailable right now.'; this.emit(); }
  },
  async refreshNames() {
    if (!this.user || !this.entries.length) return;
    try {
      const ids = this.entries.map((e) => e.id);
      const ps = await this.user.profiles(ids);
      const names = Object.create(null);
      ids.forEach((id) => { const p = ps && ps[id]; names[id] = p && isStr(p.name) ? cleanText(p.name, 48) : ''; });
      this.names = names; this.emit();
    } catch (e) { /* names stay as nicks */ }
  },
  async sharedSubmit(run) {
    const prevBest = this.sharedBest;
    if (this.readOnly || !this.myId) return { prevBest, saved: false, note: 'Saved on this device only: this board is view-only for you.' };
    if (run.score <= prevBest) return { prevBest };
    const body = { best: run.score, rider: run.rider, charity: run.charity, nick: cleanText(run.nick, 24), hearts: run.hearts, heartPts: run.heartPts, dist: run.dist, at: Date.now() }; // [M3-N] heartPts
    const ref = this.db.collection('scores').doc(this.myId);
    for (let attempt = 0; attempt < 2; attempt++) {
      try { await ref.set(body); this.sharedBest = run.score; return { prevBest, saved: true }; }
      catch (e) {
        const code = e && e.code;
        if (code === 'unavailable' && attempt === 0) { await new Promise((r) => setTimeout(r, 600 + Math.random() * 900)); continue; }
        if (code === 'invalid_argument' || code === 'not_granted' || code === 'revoked') this.readOnly = true;
        return { prevBest, saved: false, note: code === 'quota_exceeded' ? 'The shared board is full: your run was saved on this device.' : 'Couldn’t save to the shared board: saved on this device.' };
      }
    }
    return { prevBest, saved: false };
  },

  /* ---- submit a finished run; returns outcome for the game-over card ---- */
  async submit(run) {
    const local = this.localSubmit(run);
    if (this.mode === 'rest') return this.restSubmit(run);
    if (this.mode === 'shared') return this.sharedSubmit(run);
    this.entries = this.localLoad(); this.emit();
    if (window.claude && typeof window.claude.use === 'function' && !this.db) this.pendingRun = run;
    return Object.assign({ saved: true }, local);
  },
  rankOf(score, myKey) {
    let rank = 1; let total = 0; let counted = false;
    this.entries.forEach((e) => { total++; if (e.id === myKey) { counted = true; return; } if (e.best > score) rank++; });
    if (!counted) total++;
    return { rank, total };
  },
  split() {
    const top = this.entries.slice(0, DONATION.split.length);
    const per = Object.create(null); CHARITIES.forEach((c) => { per[c.id] = 0; });
    let open = 0; const podium = [];
    DONATION.split.forEach((pct, i) => {
      const e = top[i];
      if (e && e.charity && per[e.charity] != null) { per[e.charity] += pct; podium.push({ e, pct }); } else { open += pct; if (e) podium.push({ e, pct }); }
    });
    return { per, open, podium };
  }
};
