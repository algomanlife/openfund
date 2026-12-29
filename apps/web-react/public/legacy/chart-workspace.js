/* ============================================================
   Openfund — per-wallet chart workspace sync (terminal iframe)

   The signed-in wallet's chart workspace lives in the Openfund backend
   (GET/PUT /chart/workspaces/:workspace[/:scope], session-owned — the
   server never trusts an address from the browser). This module:

   - fixes the chart identity for this terminal document from the React
     shell (window.parent.__ofChartIdentity → the session user id, or
     null for a guest). The shell remounts the terminal iframe whenever the
     identity changes (login, logout, wallet switch), so one document only
     ever shows ONE identity's workspace;
   - namespaces the local cache per identity and product, like the server
     (`key@<userId>` for Prop, `key@<userId>.<workspace>` for the others), so
     wallet B never reads wallet A's cached drawings and one product's
     drawings and revisions never reach another product's workspace; guests
     keep the original keys;
   - hydrates that cache from the server BEFORE the chart mounts (`ready`),
     so the default chart initialization can never overwrite a restored
     workspace with a late response;
   - saves debounced snapshots per scope ('*' = settings: Vela workspace
     state, renderer config, tool defaults; '<symbol>' = that market's
     drawings) with optimistic revisions: a stale tab gets 409 and adopts
     the newer server copy instead of overwriting it;
   - keeps working offline / while the database is unavailable: the local
     cache is written first, failed saves are retried, and a scope the
     server has not accepted yet is remembered, so a reload sends it again
     instead of replacing it with the older server copy.
   Only chart state passes through here — never keys, signatures or session
   material. Live position overlays are excluded by the callers.
   ============================================================ */
(function (global) {
  'use strict';
  const parentWin = (() => { try { return global.parent && global.parent !== global ? global.parent : null; } catch (e) { return null; } })();
  const ident = (() => { try { return parentWin && parentWin.__ofChartIdentity; } catch (e) { return null; } })() || {};
  const identity = typeof ident.user === 'string' && /^[A-Za-z0-9-]{1,64}$/.test(ident.user) ? ident.user : null;
  const product = (global.__ofTerminalConfig && global.__ofTerminalConfig.product) || 'prop';
  const workspace = /^[a-z0-9_-]{1,32}$/.test(product) ? product : 'prop';
  const backend = (() => { try { return String((parentWin && parentWin.__ofBackendUrl) || '').replace(/\/$/, ''); } catch (e) { return ''; } })();
  const SCOPE_RE = /^[A-Za-z0-9._:/-]{1,64}$/;
  const DEBOUNCE_MS = 1200, RETRY_MS = 15000, HYDRATE_TIMEOUT_MS = 4000;
  const SETTINGS_KEYS = { workspace: 'of-chart-v2-' + product, config: 'of-vela-config', tools: 'of-vela-tools', trading: 'of-chart-trading' };
  const drawingsKey = sym => 'of-vela-drawings-' + sym;
  /* named documents (Open Chart: the tab list and each tab's Vela state) are
     scopes 'doc:<name>'. They are saved only for a signed-in wallet; a guest
     keeps them in memory for this page, so nothing outlives the visit. */
  const DOC_SCOPE_RE = /^doc:[A-Za-z0-9._-]{1,48}$/;
  const docKey = name => 'of-chart-doc-' + name;
  const guestDocs = new Map();

  /* Prop keeps the keys that existed before the cache was separated per product */
  const nsKey = k => !identity ? k : k + '@' + identity + (workspace === 'prop' ? '' : '.' + workspace);
  const rawGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const rawSet = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* storage full / private mode */ } };
  const getLocal = k => rawGet(nsKey(k));
  const setLocal = (k, v) => rawSet(nsKey(k), v);
  const parse = s => { try { return s == null ? null : JSON.parse(s); } catch (e) { return null; } };

  /* last server revision per scope (cached so a reload without network
     still sends the right base revision when it comes back) */
  /* per product. The old shared key is not read: its numbers can belong to
     another product, and without a number the server copy wins */
  const REV_KEY = 'of-chart-revisions';
  const revisions = new Map(Object.entries(parse(getLocal(REV_KEY)) || {}));
  const saveRevs = () => setLocal(REV_KEY, JSON.stringify(Object.fromEntries(revisions)));
  const pending = new Map(), timers = new Map(), lastSent = new Map();
  /* scopes edited here and not yet accepted by the server. Stored (read and
     written each time: other tabs share it), because `pending` ends with the page */
  const UNSENT_KEY = 'of-chart-unsent-' + workspace;
  const unsentScopes = () => { const v = parse(getLocal(UNSENT_KEY)); return new Set(Array.isArray(v) ? v.filter(s => typeof s === 'string') : []); };
  function setUnsent(scope, on) {
    const set = unsentScopes();
    if (set.has(scope) === on) return;
    if (on) set.add(scope); else set.delete(scope);
    setLocal(UNSENT_KEY, set.size ? JSON.stringify([...set]) : null);
  }
  const queue = (scope, data) => { pending.set(scope, data); setUnsent(scope, true); };
  /* once: unsent drawings from before the split move to this product's own
     keys. They are sent only where the server has no copy of that symbol. */
  if (identity && workspace !== 'prop') {
    const before = k => k + '@' + identity, unsent = parse(rawGet(before(UNSENT_KEY)));
    if (Array.isArray(unsent)) {
      const scopes = unsent.filter(s => typeof s === 'string' && s !== '*');
      for (const s of scopes) {
        const k = DOC_SCOPE_RE.test(s) ? docKey(s.slice(4)) : drawingsKey(s);
        if (getLocal(k) == null) setLocal(k, rawGet(before(k)));
      }
      if (scopes.length) setLocal(UNSENT_KEY, JSON.stringify([...new Set([...unsentScopes(), ...scopes])]));
      rawSet(before(UNSENT_KEY), null);
    }
  }
  let status = identity ? 'hydrating' : 'guest';

  const emit = (name, detail) => { try { global.dispatchEvent(new CustomEvent(name, { detail })); } catch (e) {} };
  const setStatus = next => { if (status !== next) { status = next; emit('of-chart-workspace-status', { status }); } };
  const api = (path, init) => fetch(backend + '/chart/workspaces/' + workspace + path, {
    credentials: 'include', cache: 'no-store', ...init,
    headers: { 'Content-Type': 'application/json', ...(identity ? { 'X-Openfund-Chart-User': identity } : {}), ...(init && init.headers) },
  });

  function settingsDoc() {
    /* trading: Chart Settings → Trading display preferences (BUY/SELL markers, position labels) */
    return { workspace: getLocal(SETTINGS_KEYS.workspace), config: parse(getLocal(SETTINGS_KEYS.config)), tools: parse(getLocal(SETTINGS_KEYS.tools)), trading: parse(getLocal(SETTINGS_KEYS.trading)) };
  }
  const drawingsDoc = doc => ({ drawings: doc.drawings, ...(doc.version != null ? { version: doc.version } : {}) });
  /* what this identity's local cache holds for a scope, in the shape it is sent */
  function localData(scope) {
    if (scope === '*') { const d = settingsDoc(); return d.workspace == null && d.config == null && d.tools == null && d.trading == null ? null : d; }
    if (DOC_SCOPE_RE.test(scope)) return parse(getLocal(docKey(scope.slice(4))));
    const doc = SCOPE_RE.test(scope) ? parse(getLocal(drawingsKey(scope))) : null;
    return doc && Array.isArray(doc.drawings) ? drawingsDoc(doc) : null;
  }
  /* edits of an earlier visit that never reached the server: send them again */
  function resendUnsent() {
    for (const scope of unsentScopes()) {
      if (!pending.has(scope)) {
        const data = localData(scope);
        if (!data) { setUnsent(scope, false); continue; }
        pending.set(scope, data);
      }
      schedule(scope);
    }
  }
  /* write one server entry into this identity's local cache */
  function adopt(entry) {
    if (!entry || !entry.data) return;
    if (entry.scope === '*') {
      const d = entry.data;
      if (typeof d.workspace === 'string') setLocal(SETTINGS_KEYS.workspace, d.workspace);
      if (d.config && typeof d.config === 'object') setLocal(SETTINGS_KEYS.config, JSON.stringify(d.config));
      if (d.tools && typeof d.tools === 'object') setLocal(SETTINGS_KEYS.tools, JSON.stringify(d.tools));
      if (d.trading && typeof d.trading === 'object') setLocal(SETTINGS_KEYS.trading, JSON.stringify(d.trading));
    } else if (DOC_SCOPE_RE.test(entry.scope)) {
      setLocal(docKey(entry.scope.slice(4)), JSON.stringify(entry.data));
    } else if (SCOPE_RE.test(entry.scope) && Array.isArray(entry.data.drawings)) {
      setLocal(drawingsKey(entry.scope), JSON.stringify(entry.data));
    }
    if (Number.isInteger(entry.revision)) { revisions.set(entry.scope, entry.revision); saveRevs(); }
    lastSent.set(entry.scope, JSON.stringify(entry.data));
    if (!pending.has(entry.scope)) setUnsent(entry.scope, false);
  }

  /* one-time continuity for drawings saved before per-wallet storage
     existed (shared, un-namespaced keys): only the FIRST wallet that signs
     in on this browser with an empty server workspace adopts them; every
     later wallet starts clean. */
  const LEGACY_FLAG = 'of-chart-legacy-adopted';
  function adoptLegacyOnce() {
    if (rawGet(LEGACY_FLAG)) return;
    rawSet(LEGACY_FLAG, '1');
    try {
      /* the keys are listed first: the loop writes to the same storage */
      const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i));
      for (const k of keys) {
        if (!k || k.includes('@')) continue;
        const isDrawings = k.startsWith('of-vela-drawings-');
        if (!isDrawings && !Object.values(SETTINGS_KEYS).includes(k)) continue;
        if (getLocal(k) == null) setLocal(k, rawGet(k));
        if (isDrawings) { const sym = k.slice('of-vela-drawings-'.length); if (SCOPE_RE.test(sym)) saveSymbol(sym, parse(rawGet(k))); }
      }
      saveSettings();
    } catch (e) {}
  }

  const ready = !identity ? Promise.resolve('guest') : (async () => {
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = setTimeout(() => ctl && ctl.abort(), HYDRATE_TIMEOUT_MS);
    try {
      const res = await api('', { method: 'GET', signal: ctl ? ctl.signal : undefined });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const body = await res.json();
      const entries = Array.isArray(body && body.entries) ? body.entries : [];
      /* the server copy wins, except where this browser holds unsent edits
         made on top of that same revision */
      const unsent = unsentScopes();
      entries.forEach(entry => {
        if (entry && unsent.has(entry.scope) && entry.revision === revisions.get(entry.scope) && localData(entry.scope)) return;
        adopt(entry);
      });
      const localEmpty = getLocal(SETTINGS_KEYS.workspace) == null;
      if (!entries.length && localEmpty) adoptLegacyOnce();
      status = 'synced';
    } catch (e) {
      /* offline / backend or database unavailable: keep this wallet's last
         local cache; saves queue and retry */
      status = 'offline';
    } finally { clearTimeout(timer); }
    const hydrated = status;
    resendUnsent();
    return hydrated;
  })();

  function schedule(scope) {
    if (status === 'synced') setStatus('saving');
    clearTimeout(timers.get(scope));
    timers.set(scope, setTimeout(() => { void flush(scope); }, DEBOUNCE_MS));
  }
  function saveSymbol(sym, doc) {
    if (!identity || !SCOPE_RE.test(String(sym || '')) || !doc || !Array.isArray(doc.drawings)) return;
    queue(sym, drawingsDoc(doc));
    schedule(sym);
  }
  function saveSettings() {
    if (!identity) return;
    const d = settingsDoc();
    if (d.workspace == null && d.config == null && d.tools == null && d.trading == null) return;
    queue('*', d);
    schedule('*');
  }
  /* one request per scope at a time: a second edit waits for the first
     save's revision instead of racing it into a self-inflicted 409 */
  const inflight = new Map();
  function flush(scope, opts) {
    const prev = inflight.get(scope);
    if (prev) return prev.then(() => flush(scope, opts));
    const run = flushNow(scope, opts).finally(() => {
      if (inflight.get(scope) === run) inflight.delete(scope);
      /* nothing left to send (unchanged, adopted or refused): no longer saving */
      if (status === 'saving' && !pending.size && !inflight.size) setStatus('synced');
    });
    inflight.set(scope, run);
    return run;
  }
  async function flushNow(scope, { keepalive = false } = {}) {
    const data = pending.get(scope);
    if (!data) return;
    const json = JSON.stringify(data);
    if (lastSent.get(scope) === json) { pending.delete(scope); setUnsent(scope, false); return; }
    pending.delete(scope);
    try {
      await ready;
      const res = await api('/' + encodeURIComponent(scope), { method: 'PUT', keepalive,
        body: JSON.stringify({ data, schemaVersion: 1, baseRevision: revisions.get(scope) || 0 }) });
      if (res.ok) {
        const out = await res.json();
        revisions.set(scope, out.revision); saveRevs(); lastSent.set(scope, json); setStatus('synced');
        if (!pending.has(scope)) setUnsent(scope, false);
        return;
      }
      if (res.status === 409 && (await res.clone().json().catch(() => ({}))).error === 'identity_mismatch') return;
      if (res.status === 409) {
        /* another tab/device saved first: never overwrite it — adopt the
           newer server copy and let the terminal re-apply it */
        const body = await res.json().catch(() => null);
        if (body && body.current) { adopt(body.current); emit('of-chart-workspace-remote', { scope }); }
        else { revisions.delete(scope); saveRevs(); pending.set(scope, data); schedule(scope); }
        return;
      }
      /* not retryable: signed out, suspended, invalid, too large, or the
         session now belongs to another wallet (identity_mismatch) */
      if (res.status === 401 || res.status === 403 || res.status === 400 || res.status === 413) return;
      throw new Error('HTTP ' + res.status);
    } catch (e) {
      setStatus('offline');
      if (!pending.has(scope)) pending.set(scope, data);
      clearTimeout(timers.get(scope));
      timers.set(scope, setTimeout(() => { void flush(scope); }, RETRY_MS));
    }
  }
  function getDoc(name) {
    if (!DOC_SCOPE_RE.test('doc:' + name)) return null;
    if (!identity) return guestDocs.has(name) ? parse(guestDocs.get(name)) : null;
    return parse(getLocal(docKey(name)));
  }
  function saveDoc(name, data) {
    if (!DOC_SCOPE_RE.test('doc:' + name) || !data || typeof data !== 'object' || Array.isArray(data)) return false;
    const json = JSON.stringify(data);
    if (!identity) { guestDocs.set(name, json); return true; }
    setLocal(docKey(name), json);
    queue('doc:' + name, data);
    schedule('doc:' + name);
    return true;
  }
  const flushAll = opts => Promise.all([...pending.keys()].map(s => flush(s, opts)));
  global.addEventListener('online', () => { void flushAll(); });
  global.addEventListener('pagehide', () => { [...timers.values()].forEach(clearTimeout); void flushAll({ keepalive: true }); });

  global.OpenfundChartWorkspace = {
    identity, workspace, ready,
    get status() { return status; },
    key: nsKey, getLocal, setLocal,
    saveSymbol, saveSettings, flushAll, getDoc, saveDoc,
  };
})(window);
