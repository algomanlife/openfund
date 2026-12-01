import { _electron as electron } from "playwright";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { recordedMarketServer } from './fixtures/market-server.mjs';
await mkdir("artifacts", { recursive: true });
const started = Date.now();
const userData = await mkdtemp(path.join(tmpdir(), "open-trade-test-"));
const fixture = !process.env.TEST_BACKEND_URL && process.env.OPEN_TRADE_LIVE_DATA !== '1'
  ? await recordedMarketServer() : null;
console.log('Native chart data:', fixture ? 'recorded Gains fixture, read-only loopback; no live-provider acceptance' : 'explicit external/test backend');
const app = await electron.launch({
  args: [".", `--user-data-dir=${userData}`],
  env: {
    ...process.env,
    OPEN_TRADE_BACKEND:
      fixture?.origin || process.env.OPEN_TRADE_BACKEND || "https://openfi.cloud",
  },
}).catch(async error => { await fixture?.close(); throw error; });
const page = await app.firstWindow();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") console.log("renderer:", m.text().slice(0, 400));
});
try {
  await page
    .getByRole("button", { name: "Explore charts", exact: true })
    .waitFor();
  if (fixture) {
    // The existing recording contains BTC/USD minute bars, not four markets
    // or hourly history. Configure the test's real persisted workspace to
    // match that recording; never relabel its symbol or invent timestamps.
    await page.evaluate(() => {
      const value = JSON.stringify({ layout: 1, charts: Array.from({ length: 4 }, () => ({ symbol: "BTC/USD", timeframe: "1" })) });
      localStorage.setItem("ot-workspace-prop", value);
      localStorage.setItem("ot-workspace-perpetual", value);
    });
    await page.reload();
    await page.getByRole("button", { name: "Explore charts", exact: true }).waitFor();
  }
  /* The welcome DOM can be ready before the hidden BrowserWindow is shown.
     Capture only after the application's own show event and two paint frames. */
  await app.evaluate(async ({ BrowserWindow }) => {
    const window = BrowserWindow.getAllWindows()[0];
    if (!window) throw new Error("Desktop window was not created");
    if (window.isVisible()) return;
    await new Promise((resolve, reject) => {
      const shown = () => { clearTimeout(timer); resolve(); };
      const timer = setTimeout(() => {
        window.off("show", shown);
        reject(new Error("Desktop window did not become visible within 15 seconds"));
      }, 15_000);
      window.once("show", shown);
    });
  });
  await page.evaluate(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const startupMs = Date.now() - started;
  await page.screenshot({ path: "artifacts/startup.png" });
  assert.equal(await page.evaluate(() => typeof window.require), "undefined");
  const prefs = await app.evaluate(({ BrowserWindow }) => {
    const p =
      BrowserWindow.getAllWindows()[0].webContents.getLastWebPreferences();
    return {
      sandbox: p.sandbox,
      nodeIntegration: p.nodeIntegration,
      contextIsolation: p.contextIsolation,
    };
  });
  assert.deepEqual(prefs, {
    sandbox: true,
    nodeIntegration: false,
    contextIsolation: true,
  });
  /* one authoritative version: package.json = app.getVersion() = window title = renderer */
  const { version } = JSON.parse(await (await import("node:fs/promises")).readFile("package.json", "utf8"));
  assert.equal(await app.evaluate(({ app }) => app.getVersion()), version);
  assert.equal(await page.evaluate(() => window.desktop.config().then((c) => c.version)), version);
  assert.ok((await page.locator(".window-title").textContent()).includes(version));
  /* unauthorized IPC: unknown channels and unlisted operations are refused */
  assert.equal(await page.evaluate(() => typeof window.desktop.invoke), "undefined");
  await assert.rejects(page.evaluate(() => window.desktop.request({ method: "POST", path: "/internal/inject-price" })));
  await assert.rejects(page.evaluate(() => window.desktop.external("https://evil.example")));
  await page
    .getByRole("button", { name: "Explore charts", exact: true })
    .click();
  await page.waitForFunction(
    () =>
      Number(
        document.querySelector(".chart-cell")?.getAttribute("data-loaded-bars"),
      ) > 100,
    null,
    { timeout: 45000 },
  );
  await page.waitForTimeout(350);
  assert.ok((await page.locator(".titlebar").boundingBox()).height <= 40);
  assert.ok((await page.locator(".positions").boundingBox()).height <= 36);
  await page.screenshot({ path: "artifacts/chart.png" });
  await page
    .getByRole("button", { name: "2 chart layout", exact: true })
    .click();
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll(".chart-cell")].length === 2 &&
      [...document.querySelectorAll(".chart-cell")].every(
        (c) => Number(c.getAttribute("data-loaded-bars")) > 100,
      ),
    null,
    { timeout: 45000 },
  );
  await page.screenshot({ path: "artifacts/two-charts.png" });
  await page
    .getByRole("button", { name: "4 chart layout", exact: true })
    .click();
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll(".chart-cell")].length === 4 &&
      [...document.querySelectorAll(".chart-cell")].every(
        (c) => Number(c.getAttribute("data-loaded-bars")) > 100,
      ),
    null,
    { timeout: 45000 },
  );
  await page.screenshot({ path: "artifacts/four-charts.png" });
  await page.getByRole("button", { name: "3 chart layout", exact: true }).click();
  await page.locator(".layout-3").waitFor();
  assert.equal(await page.locator(".layout-3 .chart-cell").count(), 3);
  await page.screenshot({ path: "artifacts/three-charts.png" });
  await page.getByRole("button", { name: "Capture chart" }).click();
  const capture = page.getByRole("dialog", { name: "Chart capture preview" });
  await capture.getByRole("img").waitFor();
  assert.ok((await capture.getByRole("img").getAttribute("src")).startsWith("data:image/png;"));
  await capture.getByRole("button", { name: "Close", exact: true }).click();
  await page
    .getByRole("button", { name: "1 chart layout", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Toggle watchlist", exact: true })
    .click();
  await page.screenshot({ path: "artifacts/watchlist-ticket.png" });
  await page
    .getByRole("button", { name: "Settings", exact: true })
    .first()
    .click();
  await page.screenshot({ path: "artifacts/settings-glass.png" });
  await page.getByRole("dialog").getByLabel("Appearance").selectOption("light");
  await page.screenshot({ path: "artifacts/settings-light.png" });
  await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0].setSize(1000, 720),
  );
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    true,
  );
  await page.getByRole("dialog").getByLabel("Appearance").selectOption("dark");
  /* Five locales: direction, font and translated chrome, then back to English */
  for (const [locale, dir, settings] of [["fa", "rtl", "تنظیمات"], ["ar", "rtl", null], ["ru", "ltr", null], ["zh-CN", "ltr", null], ["en", "ltr", "Settings"]]) {
    await page.getByRole("dialog").locator("select").first().selectOption(locale);
    await page.waitForFunction(([l, d]) => document.documentElement.lang === l && document.documentElement.dir === d, [locale, dir]);
    if (settings) assert.equal(await page.getByRole("dialog").locator("h2").first().textContent(), settings);
    await page.screenshot({ path: `artifacts/settings-${locale}.png` });
  }
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Close", exact: true })
    .click();
  if (process.env.TEST_BACKEND_URL) {
    await page.reload();
    await page
      .getByRole("button", { name: "Explore charts", exact: true })
      .waitFor();
    await (
      await import("./account-acceptance.mjs")
    ).accountAcceptance(page, process.env.TEST_BACKEND_URL);
  }
  await page.screenshot({ path: "artifacts/resized.png" });
  await page.getByRole('button', {name:'Toggle positions',exact:true}).click();
  assert.ok((await page.locator('.positions').boundingBox()).height > 100);
  await page.getByRole('button', {name:'Toggle positions',exact:true}).click();
  await page.getByRole('button', {name:'Dock / float order ticket',exact:true}).click();
  assert.equal(await page.locator('.ticket.docked').count(),1);
  await page.getByRole('button', {name:'Dock / float order ticket',exact:true}).click();
  await page.keyboard.press('Alt+t');
  assert.equal(await page.locator('.ticket').count(),0);
  await page.keyboard.press('Alt+t');
  assert.equal(await page.locator('.ticket.floating').count(),1);
  await page.locator('.workspace-bar').click({button:'right'});
  await page.getByRole('menu').waitFor();await page.keyboard.press('Escape');
  assert.equal(await page.getByRole('menu').count(),0);
  const metrics = await app.evaluate(({ app }) =>
    app
      .getAppMetrics()
      .map((p) => ({
        type: p.type,
        cpu: p.cpu.percentCPUUsage,
        memory: p.memory.workingSetSize,
      })),
  );
  await writeFile(
    "artifacts/measurements.json",
    JSON.stringify({ startupMs, metrics, errors, marketData: fixture ? "recorded-read-only-fixture" : "explicit-external-backend" }, null, 2),
  );
  assert.deepEqual(errors, []);
  if (fixture) assert.ok(fixture.reads.includes("/api/oracle/markets/BTC-USD/candles"), "native renderer must actually load the recorded bars through the public bridge");
  console.log(JSON.stringify({ startupMs, metrics, errors }));
} finally {
  try { await app.close(); } finally { await fixture?.close(); }
}
