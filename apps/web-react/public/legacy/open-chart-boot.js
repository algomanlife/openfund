/* ============================================================
   Open Chart iframe boot (external, CSP-safe).
   Runs before chart-workspace.js: it names the chart workspace
   ('openchart') and reads the page's localized labels from the
   non-executable JSON island #oc-boot-data.
   ============================================================ */
(function (global) {
  'use strict';
  var data = {};
  try {
    var island = document.getElementById('oc-boot-data');
    if (island) data = JSON.parse(island.textContent || '{}');
  } catch (e) { /* defaults below */ }
  global.__ofTerminalConfig = { product: 'openchart', syntheticMarketData: false };
  /* market logo of a Vela ticker ("BTC/USD", "EUR/USD", "AAPL/USD") for the
     chart legend (gains-adapter.js resolveSymbolIcon): coin logos, brand
     marks and, for currency pairs, the base flag with the quote flag carried
     in the fragment (vela-bridge.js draws the pair). Relative to <base>. */
  var logos = data.logos && typeof data.logos === 'object' ? data.logos : {};
  var table = function (name) { return logos[name] && typeof logos[name] === 'object' ? logos[name] : {}; };
  var safePath = function (p) { return typeof p === 'string' && /^[a-z0-9/_.-]+\.svg$/i.test(p) ? p : null; };
  global.__ofSymbolLogo = function (ticker) {
    var parts = String(ticker || '').replace(/^(?:gains|openoracle):/, '').split('/');
    var base = (parts[0] || '').replace(/_\d+$/, '').toUpperCase(), quote = (parts[1] || '').toUpperCase();
    var flags = table('flags');
    var a = safePath(flags[base]), b = safePath(flags[quote]);
    if (a && b) return 'assets/symbols/' + a + '#pair=' + b;
    var file = safePath(table('crypto')[base]) || safePath(table('brands')[base]);
    return file ? 'assets/symbols/' + file : undefined;
  };
  global.__ofOpenChartBoot = {
    locale: typeof data.locale === 'string' ? data.locale : 'en',
    labels: data.labels && typeof data.labels === 'object' ? data.labels : {},
  };
})(window);
