/* Open Chart desktop: navigation and permission policy (pure, unit-tested).

   The app window shows the Open Chart page of the Openfund site
   (<origin>/<locale>/openchart), the same page as the web version, so the
   desktop app always matches the web. Only Open Chart pages of that one
   origin open in the window; any other https page (the rest of the site,
   wallet or explorer links) opens in the system browser; every other scheme
   is refused. The page gets no Node access and no device permissions. */
'use strict';

const LOCALES = ['en', 'es', 'fr', 'de', 'ru', 'zh-CN', 'ar', 'fa'];
const DEFAULT_ORIGIN = 'https://openfi.cloud';
const LOOPBACK = ['localhost', '127.0.0.1', '[::1]'];

/** the site origin the app shows: HTTPS, or HTTP on loopback for development */
function siteOrigin(value) {
  const u = new URL(value || DEFAULT_ORIGIN);
  if (u.username || u.password || u.search || u.hash || (u.pathname !== '/' && u.pathname !== '')
    || !(u.protocol === 'https:' || (u.protocol === 'http:' && LOOPBACK.includes(u.hostname))))
    throw new Error('Use an HTTPS site origin (HTTP is allowed only on loopback).');
  return u.origin;
}

/** the site locale for an OS locale ('fa-IR' → fa, 'zh-Hans-CN' → zh-CN, else en) */
function localeFor(osLocale) {
  const tag = String(osLocale || '').trim();
  if (LOCALES.includes(tag)) return tag;
  const lower = tag.toLowerCase();
  if (lower.startsWith('zh')) return 'zh-CN';
  const base = lower.split(/[-_]/)[0];
  return LOCALES.includes(base) ? base : 'en';
}

const appUrl = (origin, locale) => `${origin}/${LOCALES.includes(locale) ? locale : 'en'}/openchart`;

/** the locale of an Open Chart page of this origin, or null for any other URL */
function openChartLocale(origin, url) {
  let u;
  try { u = new URL(url); } catch { return null; }
  if (u.origin !== origin) return null;
  const m = /^\/([A-Za-z-]+)\/openchart\/?$/.exec(u.pathname);
  return m && LOCALES.includes(m[1]) ? m[1] : null;
}

/** what to do with a navigation or a new window: stay in the app, hand the
    link to the system browser, or refuse it */
function route(origin, url) {
  if (openChartLocale(origin, url)) return 'app';
  let u;
  try { u = new URL(url); } catch { return 'deny'; }
  if (u.username || u.password) return 'deny';
  if (u.protocol === 'https:') return 'external';
  /* WalletConnect pairing links open the user's desktop wallet */
  if (u.protocol === 'wc:') return 'external';
  return 'deny';
}

/* the page needs none of the device permissions; only writing to the
   clipboard (copy an address or a symbol) is allowed */
const ALLOWED_PERMISSIONS = new Set(['clipboard-sanitized-write']);
const allowPermission = permission => ALLOWED_PERMISSIONS.has(permission);

module.exports = { LOCALES, DEFAULT_ORIGIN, siteOrigin, localeFor, appUrl, openChartLocale, route, allowPermission };
