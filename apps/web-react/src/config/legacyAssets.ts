/** Versioned URLs for unhashed files (public/legacy/*, the Vela bundle).
 *  These files keep a stable name, so an edge or browser cache can hold an
 *  older copy after a deploy, independently per domain (openfund.cloud and
 *  openfi.cloud are separate cache origins). Cloudflare's 4-hour Browser
 *  Cache TTL also rewrote the origin's plain `no-cache` to `max-age=14400`
 *  (seen 2026-12-09: the owner kept the previous timeframe menu and terminal
 *  header for hours after v0.11.0). The build commit in the query string
 *  gives every release its own URL. */
const version = () => encodeURIComponent(__OPENFUND_BUILD__.commit.slice(0, 12))

/** `legacy/x.js` -> `legacy/x.js?v=<build>`, relative: for documents with
 *  their own <base> (the terminal and Open Chart frames) */
export function versioned(file: string): string {
  return `${file}?v=${version()}`
}

export function legacyStylesheet(file: string): string {
  return `${import.meta.env.BASE_URL}${versioned(file)}`
}

/** a legacy script or stylesheet URL for the main document */
export const legacyAsset = legacyStylesheet
