/* Open Chart desktop (Electron main process).

   One window that shows the Open Chart page of the Openfund site, the same
   page as the web version (no sign-up; connecting a wallet saves the user's
   tabs, timeframes, layouts, indicators and drawings to their account, as on
   the web). Wallets connect through WalletConnect (QR code or the desktop
   wallet); browser-extension wallets are not available inside Electron.

   Security: the page runs sandboxed with context isolation and no Node
   access or preload; navigation is limited by policy.cjs; device
   permissions are refused; no credential is stored by this process (the
   site's own session cookie lives in the app's browser session). */
'use strict';

const { app, BrowserWindow, Menu, shell, session, net } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const policy = require('./policy.cjs');

const ORIGIN = policy.siteOrigin(process.env.OPEN_CHART_URL);
const STATE_FILE = () => path.join(app.getPath('userData'), 'window-state.json');

function readState() {
  try {
    const s = JSON.parse(fs.readFileSync(STATE_FILE(), 'utf8'));
    return s && typeof s === 'object' ? s : {};
  } catch { return {}; }
}
function writeState(patch) {
  try { fs.writeFileSync(STATE_FILE(), JSON.stringify({ ...readState(), ...patch })); } catch { /* not critical */ }
}

const OFFLINE = locale => {
  const fa = locale === 'fa', ar = locale === 'ar';
  const text = fa ? ['اتصال برقرار نیست', 'وقتی اینترنت برگردد، اوپن چارت دوباره باز می‌شود.']
    : ar ? ['لا يوجد اتصال', 'سيُعاد فتح Open Chart عند عودة الاتصال.']
    : ['No connection', 'Open Chart reopens when the connection returns.'];
  return 'data:text/html;charset=utf-8,' + encodeURIComponent(`<!doctype html><html dir="${fa || ar ? 'rtl' : 'ltr'}"><meta name="color-scheme" content="dark"><body style="margin:0;display:grid;place-items:center;height:100vh;background:#060808;color:#e6efe9;font:15px system-ui,sans-serif;text-align:center"><div><h1 style="font-size:20px;margin:0 0 8px">${text[0]}</h1><p style="margin:0;color:#93a69b">${text[1]}</p></div></body></html>`);
};

let win = null;
let retry = null;

function createWindow() {
  const state = readState();
  const locale = policy.LOCALES.includes(state.locale) ? state.locale : policy.localeFor(app.getLocale());
  win = new BrowserWindow({
    width: state.width || 1440, height: state.height || 900, x: state.x, y: state.y,
    minWidth: 800, minHeight: 560,
    title: 'Open Chart', backgroundColor: '#060808', show: false,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, webviewTag: false, spellcheck: false },
  });
  if (state.maximized) win.maximize();
  win.once('ready-to-show', () => win.show());

  const wc = win.webContents;
  /* the web page can tell the desktop app apart (for future desktop-only features) */
  wc.setUserAgent(`${wc.getUserAgent()} OpenChartDesktop/${app.getVersion()}`);
  wc.setWindowOpenHandler(({ url }) => {
    if (policy.route(ORIGIN, url) !== 'deny') {
      if (policy.route(ORIGIN, url) === 'app') wc.loadURL(url);
      else shell.openExternal(url);
    }
    return { action: 'deny' };
  });
  const guard = (event, url) => {
    if (url.startsWith('data:text/html')) return;
    const where = policy.route(ORIGIN, url);
    if (where === 'app') return;
    event.preventDefault();
    if (where === 'external') shell.openExternal(url);
  };
  wc.on('will-navigate', guard);
  wc.on('will-redirect', guard);
  wc.on('did-navigate', (_e, url) => { const l = policy.openChartLocale(ORIGIN, url); if (l) writeState({ locale: l }); });
  wc.on('did-navigate-in-page', (_e, url) => { const l = policy.openChartLocale(ORIGIN, url); if (l) writeState({ locale: l }); });
  wc.on('did-fail-load', (_e, code, _desc, url, isMainFrame) => {
    if (!isMainFrame || code === -3 /* aborted */) return;
    wc.loadURL(OFFLINE(readState().locale || locale));
    clearInterval(retry);
    retry = setInterval(() => {
      if (!net.isOnline()) return;
      clearInterval(retry); retry = null;
      wc.loadURL(policy.openChartLocale(ORIGIN, url) ? url : policy.appUrl(ORIGIN, readState().locale || locale));
    }, 5000);
  });

  const save = () => {
    if (!win || win.isDestroyed()) return;
    const maximized = win.isMaximized();
    writeState(maximized ? { maximized } : { maximized, ...win.getBounds() });
  };
  win.on('resize', save); win.on('move', save); win.on('close', save);
  win.on('closed', () => { win = null; clearInterval(retry); });

  wc.loadURL(policy.appUrl(ORIGIN, locale));
}

function buildMenu() {
  const mac = process.platform === 'darwin';
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(mac ? [{ role: 'appMenu' }] : []),
    { role: 'editMenu' },
    { label: 'View', submenu: [{ role: 'reload' }, { role: 'togglefullscreen' }, { type: 'separator' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }] },
    { role: 'windowMenu' },
    { role: 'help', submenu: [{ label: 'Openfund', click: () => shell.openExternal(`${ORIGIN}/en/home`) }] },
  ]));
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.on('web-contents-created', (_e, contents) => {
    contents.on('will-attach-webview', event => event.preventDefault());
  });
  app.whenReady().then(() => {
    session.defaultSession.setPermissionRequestHandler((_wc, permission, done) => done(policy.allowPermission(permission)));
    session.defaultSession.setPermissionCheckHandler((_wc, permission) => policy.allowPermission(permission));
    buildMenu();
    createWindow();
    app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
  });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
