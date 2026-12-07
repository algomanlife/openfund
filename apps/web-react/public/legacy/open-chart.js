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
   window.__openChart (add, close, move, activate, setSymbol, runScript, removeScript).
   No keys, signatures or session material pass through here.
   ============================================================ */
(function (global) {
  'use strict';
  const W = global.OpenfundChartWorkspace;
  const C = global.OpenfundCharts;
  const MAX_TABS = 12;
  const DEFAULT_TAB = { symbol: 'BTC/USD', timeframe: '60' };
  const SYMBOL_RE = /^[A-Za-z0-9._:/-]{1,40}$/;
  /* Open Chart's timeframe menu, as a grid (owner reference 2026-12-07):
     minutes 1m 5m 15m 30m · hours 1h 2h 4h · days and up 1D 1W 1M. Any
     typed minute / hour / day count is accepted too (gains-adapter.js
     resolution()): Enter charts it for this visit, Shift+Enter charts it
     and pins it to this wallet's menu. */
  const TIMEFRAMES = ['1', '5', '15', '30', '60', '120', '240', 'D', 'W', 'M'];
  const TF_RE = /^(?:\d{1,5}[mhHdD]?|[DWM]|1[WM])$/;
  const MAX_CUSTOM_TF = 20;
  /** duration in minutes of a menu timeframe ('45', '2D', 'W', 'M') */
  const tfMinutes = tf => {
    const s = String(tf);
    if (s === 'W' || s === '1W') return 10080;
    if (s === 'M' || s === '1M') return 43200;
    const m = /^(\d*)([dD])$/.exec(s);
    if (m) return (Number(m[1]) || 1) * 1440;
    const h = /^(\d+)[hH]$/.exec(s);
    return h ? Number(h[1]) * 60 : Number(s);
  };
  /** a typed timeframe ("22m", "22", "3h", "2D", "1W", "1M") as a menu value, or null.
     Lower-case m is minutes; M, W, D as in the menu. Up to 30 days (gains-adapter.js). */
  function parseTyped(text) {
    const m = /^(\d{1,4})?\s*([mhdwHDWM]?)$/.exec(String(text || '').trim());
    if (!m || (!m[1] && !m[2])) return null;
    const n = m[1] ? Number(m[1]) : 1;
    if (!n) return null;
    const u = m[2];
    if (u === 'W' || u === 'w') return n === 1 ? 'W' : null;
    if (u === 'M') return n === 1 ? 'M' : null;
    const minutes = u === 'h' || u === 'H' ? n * 60 : u === 'd' || u === 'D' ? n * 1440 : n;
    if (minutes > 30 * 1440) return null;
    if (minutes % 1440 === 0) return minutes === 1440 ? 'D' : minutes / 1440 + 'D';
    return String(minutes);
  }
  /* the menu: the presets plus this wallet's own timeframes ('doc:timeframes';
     memory only for a guest). One array, updated in place, so an added
     timeframe shows in the open chart's menu at once. */
  const tfList = TIMEFRAMES.slice();
  /* typed with Enter (not pinned): in the menu for this visit only */
  const visitTimeframes = new Set();
  function customTimeframes() {
    const d = W.getDoc('timeframes');
    return d && Array.isArray(d.list) ? d.list.filter(tf => typeof tf === 'string' && TF_RE.test(tf) && parseTyped(tf) === tf).slice(0, MAX_CUSTOM_TF) : [];
  }
  function rebuildTimeframes() {
    const all = [...new Set([...TIMEFRAMES, ...customTimeframes(), ...visitTimeframes])].sort((a, b) => tfMinutes(a) - tfMinutes(b));
    tfList.splice(0, tfList.length, ...all);
  }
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
      if (typeof notify === 'function') notify({ tabs: JSON.parse(JSON.stringify(model.tabs)), active: model.active, max: MAX_TABS, status: W.identity ? W.status : 'guest', thumbs: { ...thumbs } });
    } catch (e) { /* cross-origin parent: nothing to draw */ }
  }

  /* hover previews of the other tabs: a small snapshot of each tab's chart,
     taken when the user leaves it (memory only, this visit) */
  const thumbs = {};
  function snapshotTab() {
    if (!controller || mountedId == null) return;
    try {
      const r = controller.chart && controller.chart.renderer;
      const src = r && typeof r.screenshotCanvas === 'function' ? r.screenshotCanvas() : null;
      if (!src || !src.width || !src.height) return;
      const w = 280, h = Math.round(w * Math.min(src.height / src.width, 0.6));
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      c.getContext('2d').drawImage(src, 0, 0, w, h);
      thumbs[mountedId] = { src: c.toDataURL('image/jpeg', 0.78), at: Date.now() };
    } catch (e) { /* no preview for this tab */ }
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
      timeframes: tfList,
      /* Vela's own colours for the chart and its toolbars (the page's app bar keeps the Openfund theme) */
      palette: 'vela',
      /* Vela's multi-chart layouts (up to 4 × 4) with symbol, interval,
         crosshair, time and style sync; saved in the tab's state */
      layout: true,
      /* the symbol chip is the page's own search (SymbolPicker.tsx) */
      topbar: {
        left: ['timeframes', 'layout', 'style', 'indicators', 'undo-redo'],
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
    if (mountedId !== id) snapshotTab();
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

  /* the user dragged a tab to another place in the bar (saved with the tab list) */
  function move(id, toIndex) {
    const from = model.tabs.findIndex(t => t.id === id);
    const to = Math.max(0, Math.min(model.tabs.length - 1, Number(toIndex) | 0));
    if (from < 0 || from === to) return;
    const [tab] = model.tabs.splice(from, 1);
    model.tabs.splice(to, 0, tab);
    saveTabs();
    renderTabs();
  }

  function close(id) {
    if (model.tabs.length <= 1) return;
    const index = model.tabs.findIndex(t => t.id === id);
    if (index < 0) return;
    model.tabs.splice(index, 1);
    delete thumbs[id];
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

  /* The timeframe menu (Vela's dropdown) gets a typed entry at the top
     ("22m", "3h", "2D") and section titles: minutes, hours, days and up.
     A typed timeframe opens on the active tab and joins this wallet's menu.
     The chart UI stays English like the rest of Vela (docs/integrations/VELA.md). */
  function useTyped(text, pin) {
    const tf = parseTyped(text);
    if (!tf) return false;
    if (pin && !TIMEFRAMES.includes(tf) && !customTimeframes().includes(tf)) {
      const list = customTimeframes().filter(x => x !== tf);
      list.unshift(tf);
      W.saveDoc('timeframes', { list: list.slice(0, MAX_CUSTOM_TF) });
      visitTimeframes.delete(tf);
      rebuildTimeframes();
    } else if (!tfList.includes(tf)) {
      visitTimeframes.add(tf);
      rebuildTimeframes();
    }
    try { controller && controller.setTimeframe(tf); } catch (e) { return false; }
    return true;
  }
  const SECTION = tf => { const m = tfMinutes(tf); return m < 60 ? 'Minutes' : m < 1440 ? 'Hours' : 'Days and up'; };
  /* the menu's own labels: 1D, 1W, 1M as in the reference */
  const GRID_LABEL = { D: '1D', W: '1W', M: '1M' };
  function decorateTimeframeMenu(list) {
    const items = [...list.querySelectorAll(':scope > .vela-menu-item')];
    if (!items.length || !items.every(li => tfList.includes(li.dataset.veiId))) return;
    /* already decorated for these rows (this observer sees its own changes too) */
    const sig = items.map(li => li.dataset.veiId).join(',');
    if (list.dataset.ocTf === sig && list.querySelector(':scope > .oc-tf-entry') && list.querySelector(':scope > .oc-tf-section') && list.lastElementChild?.classList.contains('oc-tf-keys')) return;
    list.dataset.ocTf = sig;
    list.classList.add('oc-tf-grid');
    items.forEach(li => {
      const label = li.querySelector('.vela-menu-label');
      const want = GRID_LABEL[li.dataset.veiId] || (/^(\d+)D$/.test(li.dataset.veiId) ? li.dataset.veiId : null);
      if (label && want && label.textContent !== want) label.textContent = want;
    });
    if (!list.querySelector(':scope > .oc-tf-entry')) {
      const row = document.createElement('li');
      row.className = 'oc-tf-entry';
      row.setAttribute('role', 'none');
      const input = document.createElement('input');
      input.type = 'text'; input.inputMode = 'text'; input.maxLength = 6; input.spellcheck = false; input.autocomplete = 'off';
      input.placeholder = 'Type any timeframe: 22m, 3h, 2D';
      input.setAttribute('aria-label', 'Custom timeframe');
      const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      icon.setAttribute('viewBox', '0 0 16 16'); icon.setAttribute('aria-hidden', 'true'); icon.setAttribute('class', 'oc-tf-clock');
      icon.innerHTML = '<circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M8 4.6V8l2.3 1.5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>';
      const stop = e => e.stopPropagation();
      input.addEventListener('pointerdown', stop);
      input.addEventListener('click', stop);
      input.addEventListener('input', () => { input.classList.toggle('is-bad', !!input.value.trim() && !parseTyped(input.value)); });
      input.addEventListener('keydown', e => {
        if (e.key === 'Escape') return;
        e.stopPropagation();
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          /* ↑↓ move into the grid */
          e.preventDefault();
          const target = list.querySelector(':scope > .vela-menu-item[data-checked]') || list.querySelector(':scope > .vela-menu-item');
          list.focus();
          if (target) target.dispatchEvent(new PointerEvent('pointermove', { bubbles: true }));
          return;
        }
        if (e.key !== 'Enter') return;
        e.preventDefault();
        const typed = input.value, pin = e.shiftKey;
        if (!parseTyped(typed)) { input.classList.add('is-bad'); return; }
        /* close the menu first: Vela drops a market change made while its
           timeframe menu is still open */
        input.value = '';
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        list.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        setTimeout(() => useTyped(typed, pin), 0);
      });
      row.append(icon, input);
      list.prepend(row);
    }
    if (!list.querySelector(':scope > .oc-tf-keys')) {
      const keys = document.createElement('li');
      keys.className = 'oc-tf-keys';
      keys.setAttribute('role', 'presentation');
      /* key glyphs as icons (no arrow characters in copy: test/dir-arrow.test.mjs) */
      const ENTER = '<path d="M12.5 3.5v4.5a1.5 1.5 0 0 1-1.5 1.5H4M6.5 7 4 9.5 6.5 12"/>';
      const SHIFT = '<path d="M8 2.5 3 8h2.8v5h4.4V8H13z"/>';
      const UPDOWN = '<path d="M5.5 6.5 8 4l2.5 2.5M5.5 9.5 8 12l2.5-2.5"/>';
      const glyph = path => '<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">' + path + '</svg>';
      keys.innerHTML = '<span><kbd aria-label="Enter">' + glyph(ENTER) + '</kbd> chart it</span>'
        + '<span><kbd aria-label="Shift Enter">' + glyph(SHIFT) + glyph(ENTER) + '</kbd> chart and pin</span>'
        + '<span><kbd aria-label="Up and down">' + glyph(UPDOWN) + '</kbd> move</span>';
      list.append(keys);
    } else if (list.lastElementChild && !list.lastElementChild.classList.contains('oc-tf-keys')) list.append(list.querySelector(':scope > .oc-tf-keys'));
    list.querySelectorAll(':scope > .vela-menu-sep, :scope > .oc-tf-section').forEach(el => el.remove());
    /* the timeframe button shows an up caret while its menu is open (CSS) */
    let last = null;
    items.forEach(li => {
      const name = SECTION(li.dataset.veiId);
      if (name === last) return;
      last = name;
      const title = document.createElement('li');
      title.className = 'oc-tf-section';
      title.setAttribute('role', 'presentation');
      title.textContent = name;
      li.before(title);
    });
  }
  new MutationObserver(records => {
    const lists = new Set();
    records.forEach(r => { const el = r.target.nodeType === 1 ? r.target : r.target.parentElement; const list = el && el.closest && el.closest('ul.vela-menu'); if (list) lists.add(list); });
    lists.forEach(list => { if (!list.hidden) decorateTimeframeMenu(list); });
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden'] });

  /* theme follows the page (same message as the terminal) */
  global.addEventListener('message', e => {
    /* a srcdoc document's location.origin is "null": compare with its inherited
       origin (self.origin), or every theme message was dropped (2026-12-07) */
    if (e.origin !== global.origin || !e.data || e.data.type !== 'openfund-display') return;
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
    if (tab && mountedId !== tab.id) { snapshotTab(); mount(tab); }
  });

  renderStatus();

  W.ready.then(() => {
    rebuildTimeframes();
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

  /* Pine editor (OpenChartWorkspace): run a user script on the active tab's
     chart as indicator `id` (a re-run replaces it), or take it off again.
     The tab's Vela state keeps it like any other indicator. */
  async function runScript(id, source, title){
    const chart = controller && controller.chart;
    if (!chart || typeof chart.runIndicator !== 'function') return { ok: false, error: 'chart_not_ready' };
    try { const old = chart.indicators().find(h => h.id === id); if (old) old.remove(); } catch (e) {}
    const opts = { id, language: 'pine' };
    if (title) opts.title = String(title).slice(0, 60);
    const r = await chart.runIndicator(String(source), opts);
    return { ok: !!r.ok, error: r.error ? String(r.error.message || r.error) : null, title: r.handle ? r.handle.title : null };
  }
  function removeScript(id){
    try { const h = controller && controller.chart && controller.chart.indicators().find(x => x.id === id); if (h) { h.remove(); return true; } } catch (e) {}
    return false;
  }

  global.__openChart = { get model() { return JSON.parse(JSON.stringify(model)); }, add, open, close, move, activate, setSymbol, runScript, removeScript, refresh: renderTabs };
})(window);
