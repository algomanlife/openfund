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
  global.__ofOpenChartBoot = {
    locale: typeof data.locale === 'string' ? data.locale : 'en',
    labels: data.labels && typeof data.labels === 'object' ? data.labels : {},
  };
})(window);
