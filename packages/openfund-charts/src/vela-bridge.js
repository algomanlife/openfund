/* ============================================================
   Openfund Charts — Vela WORKSPACE bridge
   Mounts the full LuxAlgo Vela workspace (topbar with symbol /
   timeframe / style / indicators, drawing toolbar, status line,
   bottom bar, symbol search, keyboard map) as the terminal chart,
   powered by the Open Oracle provider (catalog, candles and prices from /api/oracle).

   Bundle: apps/web-react/public/assets/vela-workspace.global.min.js
           (esbuild IIFE of the vendored @luxalgo/vela 0.10.19 workspace)
   Contract (packages/openfund-charts):
     OpenfundCharts.mount(container, opts) → controller
     opts: symbol, timeframe, storageKey; storage ({get,set}) and topbar
           replace the terminal's per-wallet storage and toolbar (Open Chart)
     controller.setSymbol(symbol)      in-place market switch
     controller.setTimeframe(tf)
     controller.setTheme('dark'|'light')
     controller.setLocale()             chart UI is always English (LTR)
     controller.resize()
     controller.chart                   → active Vela chart
     controller.workspace               → VelaWorkspace instance
     controller.destroy()
   ============================================================ */
(function(global){
'use strict';
const G = global.OpenfundGains;
if (!G) throw new Error('OpenfundGains adapter required before vela-bridge');
const WLib = global.VelaWorkspace;
if (!WLib || !WLib.VelaWorkspace) throw new Error('Vela workspace bundle not loaded (assets/vela-workspace.global.min.js)');

/* Gains-supported timeframes only (1w verified unsupported) */
const TIMEFRAMES = ['1', '5', '15', '30', '60', '240', 'D'];
const canonicalTimeframe = tf => ({'1m':'1','5m':'5','15m':'15','30m':'30','1h':'60','4h':'240','1d':'D'}[tf] || tf);

/* Openfund brand themes (Vela full theme objects — 7 required fields) */
const THEMES = {
  dark: {
    background: '#060808', textColor: '#A9B3A9', gridColor: '#FFFFFF0A',
    borderColor: '#FFFFFF18', upColor: '#82E7BD', downColor: '#E89483',
    fontFamily: "Ubuntu, 'Dastkhat', system-ui, sans-serif"
  },
  light: {
    background: '#FFFFFF', textColor: '#3F4C44', gridColor: '#0A120D12',
    borderColor: '#0A120D22', upColor: '#12965D', downColor: '#C0453E',
    fontFamily: "Ubuntu, 'Dastkhat', system-ui, sans-serif"
  },
  /* dark palettes chosen in the terminal's Settings → Appearance */
  black: {
    background: '#000000', textColor: '#A9B3A9', gridColor: '#FFFFFF08',
    borderColor: '#FFFFFF16', upColor: '#82E7BD', downColor: '#E89483',
    fontFamily: "Ubuntu, 'Dastkhat', system-ui, sans-serif"
  },
  retro: {
    background: '#120B26', textColor: '#C9B8F0', gridColor: '#C26BFF12',
    borderColor: '#C26BFF2E', upColor: '#3DF2D0', downColor: '#FF5C8A',
    fontFamily: "Ubuntu, 'Dastkhat', system-ui, sans-serif"
  },
  terminal: {
    background: '#020D07', textColor: '#7FCB9E', gridColor: '#33FF990D',
    borderColor: '#33FF9926', upColor: '#33FF99', downColor: '#FF6B6B',
    fontFamily: "Ubuntu, 'Dastkhat', system-ui, sans-serif"
  },
  /* blue / orange instead of green / red */
  cvd: {
    background: '#060808', textColor: '#A9B3A9', gridColor: '#FFFFFF0A',
    borderColor: '#FFFFFF18', upColor: '#4C9AFF', downColor: '#FF9F1C',
    fontFamily: "Ubuntu, 'Dastkhat', system-ui, sans-serif"
  }
};

/* Vela's own default palette (the bundle's dark / light themes), for hosts
   that ask for it with opts.palette: 'vela' — Open Chart keeps the Openfund
   theme for its app bar only and the chart, toolbars and panels in Vela's
   colours (owner request 2026-12-07). */
const VELA_THEMES = {
  dark: {
    background: '#151619', textColor: '#B2B5BE', gridColor: '#20222C',
    borderColor: '#2A2B30', upColor: '#089981', downColor: '#F23645',
    fontFamily: "Ubuntu, 'Dastkhat', system-ui, sans-serif"
  },
  light: {
    background: '#FFFFFF', textColor: '#1E293B', gridColor: '#CCCCCC',
    borderColor: '#D4DAE3', upColor: '#089981', downColor: '#F23645',
    fontFamily: "Ubuntu, 'Dastkhat', system-ui, sans-serif"
  }
};

/* Retired indicator inputs (the removed Open Algo dashboard) are stripped
   from saved workspaces before Vela restores them; unparseable or current
   documents are returned unchanged. */
function migrateStored(raw){
  if (typeof raw !== 'string' || typeof WLib.migrateWorkspaceState !== 'function') return raw;
  try {
    const result = WLib.migrateWorkspaceState(JSON.parse(raw));
    return result.changed ? JSON.stringify(result.state) : raw;
  } catch(e){ return raw; }
}

function mount(container, opts){
  opts = opts || {};
  const el = typeof container === 'string' ? document.querySelector(container) : container;
  if (!el) throw new Error('Vela mount: container not found');
  const engines = [];
  const palettes = opts.palette === 'vela' ? VELA_THEMES : THEMES;

  let footprintInstalled = false;
  /* Footprint (order flow, chart-only): registered before the workspace
     mounts, and only when the server's FOOTPRINT_ENABLED flag is on. Off, nothing is
     registered, fetched or painted; a failure here never blocks the Gains chart. */
  try {
    const rc = global.__OPENFUND_RUNTIME_CONFIG__ || (global.parent !== global ? global.parent.__OPENFUND_RUNTIME_CONFIG__ : null);
    if (rc && rc.footprint === true && typeof WLib.installFootprint === 'function') { WLib.installFootprint({ apiBase: '' }); footprintInstalled = true; }
  } catch (e) { console.warn('[footprint] not installed', e); }

  /* Openfund hosts its own market selector — Vela's symbol chip is omitted.
     Timeframe / style / indicators / undo-redo stay (left side),
     alerts / panels / screenshot on the right. */
  /* The chart legend names the data provider after the symbol ("· OPENORACLE ·").
     Openfund shows the Open Oracle mark there instead: a green "O" badge. The
     legend rewrites its text on every symbol/timeframe change, so an observer
     re-applies the badge. */
  const PROVIDER_TEXT = /^·\s*(?:OPENORACLE|GAINS)\s+/;
  const brandLegend = () => {
    for (const meta of el.querySelectorAll('.vela-sl-meta')) {
      if (meta.querySelector('.of-oracle-badge') || !PROVIDER_TEXT.test(meta.textContent || '')) continue;
      const rest = (meta.textContent || '').replace(PROVIDER_TEXT, '');
      const badge = document.createElement('span');
      badge.className = 'of-oracle-badge';
      badge.textContent = 'O';
      badge.title = 'Open Oracle';
      badge.setAttribute('aria-label', 'Open Oracle');
      meta.replaceChildren(badge, document.createTextNode(' ' + rest));
    }
  };
  /* The Openfund chart mark (#chart-brand) lives inside the chart's own mount, which
     publishes the price-pane insets (--vela-toolbar-gutter, --vela-price-pane-bottom):
     it then sits at the plot's bottom-left corner at every size, mobile included. */
  const placeBrand = () => {
    /* kept across re-mounts: a destroyed workspace takes its mount (and the mark) away */
    const brand = document.getElementById('chart-brand') || global.__ofChartBrand;
    global.__ofChartBrand = brand;
    /* Vela's NOTICE: a visible attribution, the name with a link, on every screen
       with a chart. It replaces the built-in mark (switched off below). */
    if (brand && !brand.querySelector('.vela-credit')) {
      const credit = document.createElement('a');
      credit.className = 'vela-credit';
      credit.href = 'https://velacharts.dev'; credit.target = '_blank'; credit.rel = 'noopener noreferrer';
      credit.textContent = 'Charts by Vela';
      (brand.querySelector('.brand-rest') || brand.lastChild).after(credit);
    }
    const host = el.querySelector('.vela-watermark')?.parentElement;
    if (!brand || !host || brand.parentElement === host) return;
    brand.classList.add('in-plot');
    if (footprintInstalled) brand.classList.add('above-footprint');
    host.append(brand);
  };
  /* a currency pair's legend logo (open-chart-boot.js __ofSymbolLogo:
     "…/eu.svg#pair=flags/us.svg"): base flag in front of the quote flag */
  const pairAvatars = () => {
    for (const img of el.querySelectorAll('.vela-sl-avatar > img[src*="#pair="]')) {
      const avatar = img.parentElement;
      if (avatar.classList.contains('of-pair')) continue;
      const quote = /#pair=([a-z0-9/_.-]+\.svg)$/i.exec(img.getAttribute('src') || '');
      if (!quote) continue;
      const back = document.createElement('img');
      back.alt = ''; back.src = 'assets/symbols/' + quote[1];
      avatar.classList.add('of-pair');
      avatar.prepend(back);
    }
  };
  new MutationObserver(() => { brandLegend(); pairAvatars(); placeBrand(); }).observe(el, { subtree: true, childList: true, characterData: true });

  const ws = new WLib.VelaWorkspace(el, {
    /* Vela's own UI is English-only and LTR in every Openfund locale
       (docs/integrations/VELA.md): the host locale is never forwarded */
    locale: 'en',
    /* Openfund names its own data service, never a venue, in the chart */
    messages: { 'footprint.source': 'Footprint · Open Oracle' },
    /* single-chart mode, except where the host asks for Vela's multi-chart
       layouts and sync (Open Chart) */
    /* (a host layout starts on one chart; the user's choice is restored from its state) */
    layout: opts.layout ? '1' : false,
    symbol: 'openoracle:' + String(opts.symbol || 'BTC/USD').replace(/^(?:gains|openoracle):/, ''),
    timeframe: canonicalTimeframe(opts.timeframe || '1'),
    /* the chart legend shows the provider id: Open Oracle serves catalog, candles and prices */
    providers: { openoracle: () => G.createVelaProvider() },
    /* the host may offer more (Open Chart); each entry must resolve in
       gains-adapter.js resolution() */
    timeframes: Array.isArray(opts.timeframes) && opts.timeframes.length ? opts.timeframes : TIMEFRAMES,
    live: true,
    theme: palettes[document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'],
    engines: { pine: () => { const engine = WLib.createPineEngine(); engines.push(engine); return engine; } },
    indicators: WLib.indicators,
    persist: true,
    /* A host with its own documents (Open Chart: one Vela state per symbol
       tab, drawings included) passes opts.storage; the terminal uses the
       per-wallet workspace below. */
    storage: opts.storage || {
      /* Per-wallet workspace (legacy/chart-workspace.js): the local cache is
       namespaced by the signed-in identity and mirrored to the backend;
       guests keep the original browser-only key. The terminal mounts the
       chart only after OpenfundChartWorkspace.ready, so get() is synchronous. */
      get(){
        const k = opts.storageKey || ('of-chart-v2-' + (global.__ofTerminalConfig?.product || 'classic'));
        const W = global.OpenfundChartWorkspace;
        let raw;
        try { raw = W ? W.getLocal(k) : localStorage.getItem(k); } catch(e){ return null; }
        return migrateStored(raw);
      },
      set(_key, value){
        try {
          const state = JSON.parse(value);
          // Position overlays belong to the account bridge, never chart persistence.
          state.charts?.forEach(chart => { delete chart.drawings; });
          const k = opts.storageKey || ('of-chart-v2-' + (global.__ofTerminalConfig?.product || 'classic'));
          const W = global.OpenfundChartWorkspace;
          if (W) { W.setLocal(k, JSON.stringify(state)); W.saveSettings(); }
          else localStorage.setItem(k, JSON.stringify(state));
        } catch(e){}
      }
    },
    topbar: opts.topbar || {
      left: ['timeframes', 'style', 'indicators', 'undo-redo'],
      right: ['actions', 'alerts', 'panels', 'screenshot']
    }
  });
  /* The built-in V attribution mark is replaced by Openfund branding; the
     upstream NOTICE is honoured with the visible "Charts by Vela" link beside
     the chart mark (.vela-credit, placeBrand above). */
  const attributionOff = () => {
    try { ws.chart && ws.chart.renderer.set('attribution', false); return true; } catch(e){ return false; }
  };
  if (!attributionOff()){
    /* the chart may not exist yet — retry until the first cell paints */
    const iv = setInterval(() => { if (attributionOff()) clearInterval(iv); }, 400);
    setTimeout(() => clearInterval(iv), 20000);
  }

  const ro = new ResizeObserver(() => { try { ws.chart && ws.chart.resize(); } catch(e){} });
  ro.observe(el);

  const controller = {
    workspace: ws,
    /* debug/testing handle */
    __set: (k, v) => { try { return ws.chart.renderer.set(k, v); } catch(e){ return 'ERR:' + e.message; } },
    get chart(){ return ws.chart; },
    setSymbol(symbol){ return ws.chart.setMarket({ symbol: 'openoracle:' + String(symbol).replace(/^(?:gains|openoracle):/, '') }); },
    setTimeframe(tf){ return ws.chart.setMarket({ timeframe: canonicalTimeframe(tf) }); },
    setMarket(next){
      return ws.chart.setMarket({ ...next,
        ...(next.symbol ? { symbol: 'openoracle:' + next.symbol.replace(/^(?:gains|openoracle):/, '') } : {}),
        ...(next.timeframe ? { timeframe: canonicalTimeframe(next.timeframe) } : {})
      });
    },
    setTheme(theme){
      const palette = palettes[theme] || palettes[theme === 'light' ? 'light' : 'dark'];
      ws.setTheme(palette);
      // Persisted chart cosmetics can pin the previous plot palette even when
      // workspace chrome follows setTheme. The application owns these colors.
      ws.chart?.renderer.applyConfig({
        layout: { background: palette.background, textColor: palette.textColor, fontFamily: palette.fontFamily },
        grid: { vertLines: { color: palette.gridColor }, horzLines: { color: palette.gridColor } },
        crosshair: { color: palette.textColor, labelBackground: palette.textColor },
        panes: { separatorColor: palette.borderColor },
      });
      return ws;
    },
    /* kept for API compatibility: the chart UI stays English whatever is asked */
    setLocale(){ try { return ws.setLocale('en'); } catch(e){} },
    resize(){ try { return ws.chart && ws.chart.resize(); } catch(e){} },
    on(event, handler){ return ws.chart.on(event, handler); },
    destroy(){
      ro.disconnect();
      try { ws.destroy(); } catch(e){}
      engines.forEach(engine => engine.terminate());
    }
  };
  Promise.resolve(ws.chart?.ready()).then(() => controller.setTheme(document.documentElement.dataset.theme)).catch(() => {});
  global.__openfundChart = controller;   /* debug handle */
  return controller;
}

global.OpenfundCharts = { mount, migrateStored, THEMES, VELA_THEMES, TIMEFRAMES };
})(window);
