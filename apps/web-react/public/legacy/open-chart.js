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
   The tab bar and the symbol search are drawn by the page around this
   document (OpenChartWorkspace.tsx): this script owns the tab model and
   reports it through parent.__ofOpenChartHost; the page calls back through
   window.__openChart (add, close, activate, setSymbol).
   No keys, signatures or session material pass through here.
   ============================================================ */
(function (global) {
  'use strict';
  const W = global.OpenfundChartWorkspace;
  const C = global.OpenfundCharts;
  const MAX_TABS = 12;
  const DEFAULT_TAB = { symbol: 'BTC/USD', timeframe: '60' };
  const SYMBOL_RE = /^[A-Za-z0-9._:/-]{1,40}$/;
  const TF_RE = /^(?:1|5|15|30|60|240|D)$/;
  const parentWin = (() => { try { return global.parent !== global ? global.parent : null; } catch (e) { return null; } })();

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

  /* the page draws the tabs and the save status from this snapshot */
  function renderTabs() {
    if (!parentWin) return;
    try {
      const notify = parentWin.__ofOpenChartHost;
      if (typeof notify === 'function') notify({ tabs: JSON.parse(JSON.stringify(model.tabs)), active: model.active, max: MAX_TABS, status: W.identity ? W.status : 'guest' });
    } catch (e) { /* cross-origin parent: nothing to draw */ }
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
      /* the symbol chip is the page's own search (SymbolPicker.tsx) */
      topbar: {
        left: ['timeframes', 'style', 'indicators', 'undo-redo'],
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

  function add(symbol) {
    if (model.tabs.length >= MAX_TABS) return;
    let id = 1;
    while (model.tabs.some(t => t.id === id)) id++;
    const current = model.tabs.find(t => t.id === model.active) || DEFAULT_TAB;
    /* a reused slot starts clean */
    W.saveDoc('tab-' + id, { state: null });
    const wanted = bare(symbol);
    model.tabs.push({ id, symbol: SYMBOL_RE.test(wanted) ? wanted : current.symbol, timeframe: current.timeframe });
    activate(id);
  }

  /* open a market from another page (Radar, Heatmap, Markets): its tab if
     one is open, else a new tab, else the active tab when all are in use */
  function open(symbol) {
    const wanted = bare(symbol);
    if (!SYMBOL_RE.test(wanted)) return;
    const tab = model.tabs.find(t => t.symbol === wanted);
    if (tab) activate(tab.id);
    else if (model.tabs.length < MAX_TABS) add(wanted);
    else setSymbol(wanted);
  }

  /* the symbol search picked a market for the active tab */
  function setSymbol(symbol) {
    const next = bare(symbol);
    const tab = model.tabs.find(t => t.id === model.active);
    if (!tab || !SYMBOL_RE.test(next) || tab.symbol === next) return;
    tab.symbol = next;
    saveTabs();
    renderTabs();
    try { controller && controller.setSymbol(next); } catch (e) { mount(tab); }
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

  const renderStatus = renderTabs;

  /* Vela's own symbol search (the mobile bar's symbol button, typing on
     the chart) gives way to the page's search, so there is one picker. */
  function openHostPicker(query) {
    try { if (parentWin && typeof parentWin.__ofOpenChartPicker === 'function') parentWin.__ofOpenChartPicker(typeof query === 'string' ? query : ''); } catch (e) {}
  }
  document.addEventListener('click', e => {
    const t = e.target;
    if (t && t.closest && t.closest('.vela-mb-symbol')) { e.preventDefault(); e.stopImmediatePropagation(); openHostPicker(); }
  }, true);
  new MutationObserver(() => {
    const row = document.querySelector('.vela-sp-searchrow');
    const dialog = row && row.closest('.vela-dialog');
    if (!dialog || dialog.hidden) return;
    const typed = (dialog.querySelector('input') || {}).value || '';
    dialog.querySelector('.vela-dialog-close')?.click();
    openHostPicker(typed);
  }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] });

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
    /* the one-shot handshake of the Radar, Heatmap and Markets links */
    let wanted = null;
    try { wanted = sessionStorage.getItem('of-terminal-symbol'); if (wanted) sessionStorage.removeItem('of-terminal-symbol'); } catch (e) {}
    if (wanted) open(wanted);
  });

  global.__openChart = { get model() { return JSON.parse(JSON.stringify(model)); }, add, open, close, activate, setSymbol, refresh: renderTabs };
})(window);
