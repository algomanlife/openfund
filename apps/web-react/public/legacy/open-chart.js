/* ============================================================
   Open Chart — the Openfund chart as its own product (/:locale/openchart)

   The same Vela workspace as the terminal chart (vela-bridge.js, Open
   Oracle data, Openfund indicators), plus symbol tabs: each tab is one
   market with its own Vela state (timeframe, style, indicators, drawings).

   Saving (legacy/chart-workspace.js, workspace 'openchart'):
   - a signed-in wallet saves the tab list ('doc:tabs') and each tab's
     state ('doc:tab-<n>') to its Openfund account;
   - a guest's tabs live in memory for this visit only. When the guest
     signs in, the page remounts this document with the wallet identity and
     the guest's tabs are adopted if the account has none yet.
   No keys, signatures or session material pass through here.
   ============================================================ */
(function (global) {
  'use strict';
  const W = global.OpenfundChartWorkspace;
  const C = global.OpenfundCharts;
  const boot = global.__ofOpenChartBoot || { labels: {} };
  const L = Object.assign({
    tabs: 'Chart tabs', add: 'New tab', close: 'Close tab',
    guest: 'Not saved. Connect your wallet to save tabs, indicators and drawings.', guestShort: 'Not saved',
    hydrating: 'Loading your charts…', saving: 'Saving…', synced: 'Saved to your wallet', offline: 'Offline: changes will be saved when the connection returns.',
    limit: 'Up to 12 tabs',
  }, boot.labels);
  const MAX_TABS = 12;
  const DEFAULT_TAB = { symbol: 'BTC/USD', timeframe: '60' };
  const SYMBOL_RE = /^[A-Za-z0-9._:/-]{1,40}$/;
  const TF_RE = /^(?:1|5|15|30|60|240|D)$/;
  const TF_LABEL = { '1': '1m', '5': '5m', '15': '15m', '30': '30m', '60': '1h', '240': '4h', D: '1D' };
  const parentWin = (() => { try { return global.parent !== global ? global.parent : null; } catch (e) { return null; } })();

  const strip = document.getElementById('oc-tabs');
  const addBtn = document.getElementById('oc-add');
  const statusEl = document.getElementById('oc-status');
  const host = document.getElementById('oc-chart');

  const bare = s => String(s || '').replace(/^(?:gains|openoracle):/, '');
  /** a valid tab list, or null */
  function sanitize(doc) {
    if (!doc || !Array.isArray(doc.tabs)) return null;
    const seen = new Set();
    const tabs = doc.tabs.filter(t => t && Number.isInteger(t.id) && t.id >= 1 && t.id <= MAX_TABS && !seen.has(t.id) && seen.add(t.id))
      .map(t => ({ id: t.id, symbol: SYMBOL_RE.test(bare(t.symbol)) ? bare(t.symbol) : DEFAULT_TAB.symbol, timeframe: TF_RE.test(String(t.timeframe)) ? String(t.timeframe) : DEFAULT_TAB.timeframe }))
      .slice(0, MAX_TABS);
    if (!tabs.length) return null;
    return { tabs, active: tabs.some(t => t.id === doc.active) ? doc.active : tabs[0].id };
  }

  let model = { tabs: [{ id: 1, ...DEFAULT_TAB }], active: 1 };
  let controller = null;
  let mountedId = null;

  const tabState = id => { const d = W.getDoc('tab-' + id); return d && typeof d.state === 'string' ? d.state : null; };
  /* the guest snapshot the parent page keeps across the sign-in remount */
  function rememberGuest() {
    if (W.identity || !parentWin) return;
    try {
      const states = {};
      model.tabs.forEach(t => { const s = tabState(t.id); if (s) states[t.id] = s; });
      parentWin.__ofOpenChartGuest = { tabs: JSON.parse(JSON.stringify(model)), states };
    } catch (e) { /* cross-origin parent: nothing to carry */ }
  }
  function saveTabs() { W.saveDoc('tabs', model); rememberGuest(); }

  function label(tab) { return tab.symbol + ' · ' + (TF_LABEL[tab.timeframe] || tab.timeframe); }

  function renderTabs() {
    strip.replaceChildren();
    model.tabs.forEach((tab, index) => {
      const item = document.createElement('div');
      item.className = 'oc-tab' + (tab.id === model.active ? ' is-active' : '');
      const select = document.createElement('button');
      select.type = 'button';
      select.className = 'oc-tab-main';
      select.setAttribute('role', 'tab');
      select.setAttribute('aria-selected', String(tab.id === model.active));
      select.tabIndex = tab.id === model.active ? 0 : -1;
      select.dataset.tab = String(tab.id);
      select.dir = 'ltr';
      select.textContent = label(tab);
      select.onclick = () => activate(tab.id);
      select.onauxclick = e => { if (e.button === 1) { e.preventDefault(); close(tab.id); } };
      select.onkeydown = e => {
        const dir = document.documentElement.dir === 'rtl' ? -1 : 1;
        const step = e.key === 'ArrowRight' ? dir : e.key === 'ArrowLeft' ? -dir : 0;
        if (step) {
          e.preventDefault();
          const next = model.tabs[(index + step + model.tabs.length) % model.tabs.length];
          activate(next.id);
          strip.querySelector('[data-tab="' + next.id + '"]')?.focus();
        } else if ((e.key === 'Delete' || e.key === 'Backspace') && model.tabs.length > 1) { e.preventDefault(); close(tab.id); }
      };
      item.append(select);
      if (model.tabs.length > 1) {
        const x = document.createElement('button');
        x.type = 'button';
        x.className = 'oc-tab-close';
        x.setAttribute('aria-label', L.close + ': ' + tab.symbol);
        x.title = L.close;
        x.textContent = '×';
        x.onclick = e => { e.stopPropagation(); close(tab.id); };
        item.append(x);
      }
      strip.append(item);
    });
    const full = model.tabs.length >= MAX_TABS;
    addBtn.disabled = full;
    addBtn.title = full ? L.limit : L.add;
  }

  function mount(tab) {
    if (controller) { try { controller.destroy(); } catch (e) {} controller = null; }
    host.replaceChildren();
    const cell = document.createElement('div');
    cell.className = 'oc-chart-cell';
    host.append(cell);
    mountedId = tab.id;
    const id = tab.id;
    controller = C.mount(cell, {
      symbol: tab.symbol,
      timeframe: tab.timeframe,
      /* one Vela state per tab, drawings included (no live positions here) */
      storage: {
        get: () => tabState(id),
        set: (_key, value) => { if (mountedId === id) { W.saveDoc('tab-' + id, { state: String(value) }); rememberGuest(); } },
      },
      topbar: {
        left: ['symbol', 'timeframes', 'style', 'indicators', 'undo-redo'],
        right: ['actions', 'alerts', 'panels', 'screenshot', 'fullscreen'],
      },
    });
    try {
      controller.on('market:changed', next => {
        const t = model.tabs.find(x => x.id === id);
        if (!t || mountedId !== id) return;
        const symbol = bare(next && next.symbol), timeframe = String(next && next.timeframe);
        if (SYMBOL_RE.test(symbol)) t.symbol = symbol;
        if (TF_RE.test(timeframe)) t.timeframe = timeframe;
        saveTabs();
        renderTabs();
      });
    } catch (e) { /* the label refreshes on the next tab switch */ }
  }

  function activate(id) {
    const tab = model.tabs.find(t => t.id === id);
    if (!tab) return;
    const changed = model.active !== id;
    model.active = id;
    if (changed) saveTabs();
    renderTabs();
    if (mountedId !== id) mount(tab);
  }

  function add() {
    if (model.tabs.length >= MAX_TABS) return;
    let id = 1;
    while (model.tabs.some(t => t.id === id)) id++;
    const current = model.tabs.find(t => t.id === model.active) || DEFAULT_TAB;
    /* a reused slot starts clean */
    W.saveDoc('tab-' + id, { state: null });
    model.tabs.push({ id, symbol: current.symbol, timeframe: current.timeframe });
    activate(id);
    strip.querySelector('[data-tab="' + id + '"]')?.focus();
  }

  function close(id) {
    if (model.tabs.length <= 1) return;
    const index = model.tabs.findIndex(t => t.id === id);
    if (index < 0) return;
    model.tabs.splice(index, 1);
    W.saveDoc('tab-' + id, { state: null });
    if (model.active === id) {
      const next = model.tabs[Math.min(index, model.tabs.length - 1)];
      model.active = next.id;
      saveTabs();
      renderTabs();
      mount(next);
    } else { saveTabs(); renderTabs(); }
  }

  function renderStatus() {
    const s = W.identity ? W.status : 'guest';
    statusEl.dataset.status = s;
    const full = L[s] || L.synced;
    /* phones: a short note; the full sentence stays in the tooltip */
    const narrow = global.matchMedia && global.matchMedia('(max-width: 600px)').matches;
    statusEl.textContent = narrow && s === 'guest' && L.guestShort ? L.guestShort : full;
    statusEl.title = full;
  }

  /* theme follows the page (same message as the terminal) */
  global.addEventListener('message', e => {
    if (e.origin !== global.location.origin || !e.data || e.data.type !== 'openfund-display') return;
    const theme = e.data.theme === 'light' ? 'light' : 'dark';
    document.documentElement.dataset.theme = theme;
    try { controller && controller.setTheme(theme); } catch (err) {}
  });
  global.addEventListener('of-chart-workspace-status', renderStatus);
  /* another tab or device saved this account's tab list first */
  global.addEventListener('of-chart-workspace-remote', e => {
    if (!e.detail || e.detail.scope !== 'doc:tabs') return;
    const next = sanitize(W.getDoc('tabs'));
    if (!next) return;
    model = next;
    renderTabs();
    const tab = model.tabs.find(t => t.id === model.active);
    if (tab && mountedId !== tab.id) mount(tab);
  });

  if (global.matchMedia) global.matchMedia('(max-width: 600px)').addEventListener('change', renderStatus);
  addBtn.setAttribute('aria-label', L.add);
  addBtn.onclick = add;
  strip.setAttribute('aria-label', L.tabs);
  renderStatus();

  W.ready.then(() => {
    const saved = sanitize(W.getDoc('tabs'));
    let guest = null;
    try { guest = parentWin && parentWin.__ofOpenChartGuest; } catch (e) {}
    if (saved) model = saved;
    else if (W.identity && guest && sanitize(guest.tabs)) {
      /* first sign-in: the account has no Open Chart tabs yet, keep the guest's */
      model = sanitize(guest.tabs);
      model.tabs.forEach(t => { const s = guest.states && guest.states[t.id]; if (typeof s === 'string') W.saveDoc('tab-' + t.id, { state: s }); });
      saveTabs();
    }
    if (W.identity && parentWin) { try { delete parentWin.__ofOpenChartGuest; } catch (e) {} }
    renderStatus();
    renderTabs();
    mount(model.tabs.find(t => t.id === model.active) || model.tabs[0]);
  });

  global.__openChart = { get model() { return JSON.parse(JSON.stringify(model)); }, add, close, activate };
})(window);
