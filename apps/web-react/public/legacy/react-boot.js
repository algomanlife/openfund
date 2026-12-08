/* ============================================================
   Openfund terminal iframe boot (external, CSP-safe).
   Loaded from the React terminal's srcDoc workspace. All dynamic
   data (locale, product, CMS translations) arrives through a
   non-executable JSON island (#of-boot-data) — never an inline
   script, so the strict `script-src 'self'` Content-Security-Policy
   applies end-to-end.
   ============================================================ */
(function (global) {
  'use strict';
  var data = {};
  try {
    var island = document.getElementById('of-boot-data');
    if (island) data = JSON.parse(island.textContent || '{}');
  } catch (e) { /* data stays empty; the terminal renders with defaults */ }
  global.ofLang = ['fa', 'en', 'ar', 'ru', 'zh-CN', 'es', 'fr', 'de'].indexOf(data.locale) >= 0 ? data.locale : 'en';
  global.ofCmsTerminal = data.translations || {};
  global.__ofTerminalConfig = { product: data.product === 'perpetual' ? 'perpetual' : 'prop', syntheticMarketData: false };
  /* market logo of a Vela ticker for the chart legend (gains-adapter.js
     resolveSymbolIcon), the same table and rules as Open Chart
     (open-chart-boot.js): coin logos, brand marks and, for currency pairs,
     the base flag with the quote flag in the fragment (vela-bridge.js). */
  var logos = data.logos && typeof data.logos === 'object' ? data.logos : {};
  var logoTable = function (name) { return logos[name] && typeof logos[name] === 'object' ? logos[name] : {}; };
  var safeLogo = function (p) { return typeof p === 'string' && /^[a-z0-9/_.-]+\.svg$/i.test(p) ? p : null; };
  global.__ofSymbolLogo = function (ticker) {
    var parts = String(ticker || '').replace(/^(?:gains|openoracle):/, '').split('/');
    var base = (parts[0] || '').replace(/_\d+$/, '').toUpperCase(), quote = (parts[1] || '').toUpperCase();
    var flags = logoTable('flags');
    var a = safeLogo(flags[base]), b = safeLogo(flags[quote]);
    if (a && b) return 'assets/symbols/' + a + '#pair=' + b;
    var file = safeLogo(logoTable('crypto')[base]) || safeLogo(logoTable('brands')[base]);
    return file ? 'assets/symbols/' + file : undefined;
  };

  /* fallback adapter when no account data is available (guest / error) */
  var unavailableAccountAdapter = {
    readOnly: true, canTrade: false, serverMode: true, status: 'loading',
    state: { positions: [], orders: [], history: [], fills: [], funding: [], notifications: [] },
    getAccount: function () { return null; },
    validate: function () { var x = global.OpenfundTerminalLocales; return [global.ofLang === 'fa' ? 'حساب در دسترس نیست.' : (x && x.L[global.ofLang] && x.L[global.ofLang]['Account unavailable.']) || 'Account unavailable.']; },
    liqPrice: function () { return null; },
    subscribe: function () { return function () {}; },
    checkTriggers: function () {},
    loadDemoScenario: function () {},
  };
  var useServerTrading = global.__ofTerminalConfig.product === 'prop';
  Object.defineProperty(global, '__ofProductAdapter', {
    get: function () {
      return (useServerTrading && global.parent.__ofServerTP) || global.parent.__ofReadOnlyProductAdapter || unavailableAccountAdapter;
    },
  });
  Object.defineProperty(global, '__ofServerTP', {
    get: function () { return useServerTrading ? global.parent.__ofServerTP : undefined; },
  });

  /* display updates from the React shell: theme + locale stay in sync
     with the outer document without reloading the workspace.
     NOTE: this document is about:srcdoc — location.origin serializes as
     the string "null" — so origin equality against the parent URL can
     never hold here. The authoritative same-origin guarantee is
     e.source === parent (an srcdoc document inherits the parent's
     origin), and the shell only posts with targetOrigin = its own
     origin, which a cross-origin document could not match. */
  global.addEventListener('message', function (e) {
    if (!e.data || e.data.type !== 'openfund-display' || e.source !== global.parent) return;
    if (e.data.theme === 'light' || e.data.theme === 'dark') {
      if (global.__openfundApplyTheme) global.__openfundApplyTheme(e.data.theme);
      else document.documentElement.dataset.theme = e.data.theme;
    }
    if (global.ofLang !== e.data.locale && global.__ofSetLang) global.__ofSetLang(e.data.locale);
  });
  /* layout from the React shell: 'chart' (full chart + Quick Trade) or 'trade'.
     Same document, same chart instance and market stream — only panels toggle. */
  global.addEventListener('message', function (e) {
    if (!e.data || e.data.type !== 'openfund-layout' || e.source !== global.parent) return;
    document.body.dataset.layout = e.data.layout === 'chart' ? 'chart' : 'trade';
    global.requestAnimationFrame(function () { global.dispatchEvent(new global.Event('resize')); });
  });
  var retry = document.getElementById('account-retry');
  if (retry) retry.onclick = function () { global.parent.dispatchEvent(new global.parent.Event('of-refresh-trading')); };
})(window);
