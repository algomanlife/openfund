/* ============================================================
   Timeframe menu (shared by Open Chart and the terminal chart)

   Vela's timeframe dropdown becomes a grid as in the owner's reference
   (2026-12-07): a typed entry at the top ("22m", "3h", "2D"), section titles
   (minutes, hours, days and up) and a key legend. Any typed minute / hour /
   day count up to 30 days is accepted (gains-adapter.js resolution()):
   Enter charts it for this visit, Shift+Enter charts it and pins it.

   OpenfundTimeframes.install({ list, apply }) decorates every timeframe menu
   of this document:
   - list: the array passed to Vela as `timeframes` (updated in place by the
     caller, so an added timeframe shows in the open menu at once);
   - apply(value, pin): charts a typed value (already parsed); the menu is
     closed before it runs, since Vela drops a timeframe change made while
     its menu is still open.
   The chart UI stays English like the rest of Vela (docs/integrations/VELA.md).
   ============================================================ */
(function (global) {
  'use strict';
  const PRESETS = ['1', '5', '15', '30', '60', '120', '240', 'D', 'W', 'M'];
  const TF_RE = /^(?:\d{1,5}[mhHdD]?|[DWM]|1[WM])$/;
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
     Lower-case m is minutes; M, W, D as in the menu. Up to 30 days. */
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
  const sortTimeframes = list => [...new Set(list)].sort((a, b) => tfMinutes(a) - tfMinutes(b));
  const SECTION = tf => { const m = tfMinutes(tf); return m < 60 ? 'Minutes' : m < 1440 ? 'Hours' : 'Days and up'; };
  /* the menu's own labels: 1D, 1W, 1M as in the reference */
  const GRID_LABEL = { D: '1D', W: '1W', M: '1M' };

  /* the trigger that owns a Vela menu list (zag menu: aria-controls / id) */
  function menuTrigger(list) {
    return (list.id && document.querySelector('[aria-controls="' + CSS.escape(list.id) + '"]'))
      || document.getElementById('vela-topbar-tf');
  }
  /* Vela marks a closed menu with [hidden] and data-state="closed"; a stylesheet
     can still display it, so the state decides, not the computed display. */
  function menuOpen(list) {
    return list.isConnected && !list.hidden && list.getAttribute('data-state') !== 'closed' && getComputedStyle(list).display !== 'none';
  }
  /* A synthetic Escape is not always honoured (Vela 0.10.x kept the menu open
     and the typed value was lost, owner report 2026-12-08): fall back to the
     menu's own trigger, and apply only once the menu is closed. */
  function closeThenApply(list, apply) {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    list.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    let tries = 0, clicked = false;
    const step = () => {
      if (!menuOpen(list)) { apply(); return; }
      if (!clicked && tries >= 2) { clicked = true; menuTrigger(list)?.click(); }
      if (++tries > 30) { apply(); return; }
      setTimeout(step, 16);
    };
    setTimeout(step, 0);
  }

  /* Vela closes its menus on Escape and on clicks in the plot, but not when
     another toolbar control is pressed: with the timeframe (or chart style)
     menu open, "Indicators" opened its dialog under the still-open menu, the
     next press on the timeframe button closed instead of opening it, and
     Escape went to the dialog first (owner report on 0.13.0: "the timeframe
     menu does not close or does not work"). Any press outside an open menu
     and its own trigger now closes that menu first. */
  function closeMenu(list) {
    list.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    /* Vela closes the menu itself on presses it already handles (the plot):
       look again after this press has run and use the trigger only if the
       menu is still open, or the trigger would open it again */
    setTimeout(() => {
      if (!menuOpen(list)) return;
      /* the timeframe grid may fall back to the topbar button; any other
         menu only to the trigger that names it */
      const trigger = list.classList.contains('oc-tf-grid') ? menuTrigger(list)
        : list.id && document.querySelector('[aria-controls="' + CSS.escape(list.id) + '"]');
      trigger?.click();
    }, 60);
  }
  let dismissInstalled = false;
  function installDismiss() {
    if (dismissInstalled) return;
    dismissInstalled = true;
    document.addEventListener('pointerdown', e => {
      const target = e.target instanceof Node ? e.target : null;
      document.querySelectorAll('ul.vela-menu').forEach(list => {
        if (!menuOpen(list) || (target && list.contains(target))) return;
        const trigger = list.id && document.querySelector('[aria-controls="' + CSS.escape(list.id) + '"]');
        if (trigger && target && trigger.contains(target)) return;
        closeMenu(list);
      });
    }, true);
  }

  function install({ list: tfList, apply }) {
    installDismiss();
    function decorate(list) {
      const items = [...list.querySelectorAll(':scope > .vela-menu-item')];
      if (!items.length || !items.every(li => tfList.includes(li.dataset.veiId))) return;
      /* already decorated for these rows (the observer sees its own changes too) */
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
            /* up and down move into the grid */
            e.preventDefault();
            const target = list.querySelector(':scope > .vela-menu-item[data-checked]') || list.querySelector(':scope > .vela-menu-item');
            list.focus();
            if (target) target.dispatchEvent(new PointerEvent('pointermove', { bubbles: true }));
            return;
          }
          if (e.key !== 'Enter') return;
          e.preventDefault();
          const tf = parseTyped(input.value), pin = e.shiftKey;
          if (!tf) { input.classList.add('is-bad'); return; }
          input.value = '';
          input.blur();
          closeThenApply(list, () => apply(tf, pin));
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
      lists.forEach(list => { if (!list.hidden) decorate(list); });
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden'] });
  }

  global.OpenfundTimeframes = { PRESETS, TF_RE, tfMinutes, parseTyped, sortTimeframes, install };
})(window);
