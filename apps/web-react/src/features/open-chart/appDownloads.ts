import manifest from './app-releases.json'

/* Open Chart app installers offered by the web version's "Download app" menu
   (owner request 2026-12-07): macOS, Windows, Linux and Android; iOS is
   coming soon. Download buttons come only from reviewed entries of
   app-releases.json that point at an Openfund GitHub release asset; a
   platform without one is shown as not published yet, never as a guessed
   link. */

export type AppPlatform = 'macos' | 'windows' | 'linux' | 'android' | 'ios'
export const APP_PLATFORMS: readonly AppPlatform[] = ['macos', 'windows', 'linux', 'android', 'ios']
export interface AppRelease {
  platform: AppPlatform; version: string; architecture: 'arm64' | 'x64' | 'universal'
  format: string; bytes: number; tag: string; file: string; sha256: string; downloadUrl: string; signed: boolean
}

const FORMATS: Record<AppPlatform, string[]> = { macos: ['dmg'], windows: ['exe', 'msi'], linux: ['AppImage', 'deb'], android: ['apk'], ios: [] }

export function validatedAppRelease(value: unknown): AppRelease | null {
  const r = value as AppRelease
  if (!r || !APP_PLATFORMS.includes(r.platform) || !['arm64', 'x64', 'universal'].includes(r.architecture)) return null
  if (!FORMATS[r.platform].includes(r.format) || !/^[\w.-]+$/.test(r.file) || !r.file.endsWith(`.${r.format}`)) return null
  if (!/^\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(r.version) || !/^[a-f0-9]{64}$/.test(r.sha256) || !Number.isSafeInteger(r.bytes) || r.bytes <= 0) return null
  if (!/^open-chart-v[\w.-]+$/.test(r.tag) || r.downloadUrl !== `https://github.com/algomanlife/openfund/releases/download/${r.tag}/${r.file}`) return null
  return { ...r, signed: r.signed === true }
}

export const appReleases: AppRelease[] = (manifest.releases as unknown[]).map(validatedAppRelease).filter((r): r is AppRelease => r !== null)

/** the visitor's system, from the user agent (Apple Silicon is not told apart from Intel by the UA) */
export function detectPlatform(ua = typeof navigator === 'undefined' ? '' : navigator.userAgent): AppPlatform | null {
  const s = ua.toLowerCase()
  if (/android/.test(s)) return 'android'
  if (/iphone|ipad|ipod/.test(s)) return 'ios'
  if (/mac os x|macintosh/.test(s)) return typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1 ? 'ios' : 'macos'
  if (/windows/.test(s)) return 'windows'
  if (/linux|x11|cros/.test(s)) return 'linux'
  return null
}

/** true inside the Open Chart app (Electron sets "OpenChartDesktop/<version>"; a mobile app sets "OpenChartApp/<version>") */
export const inOpenChartApp = (ua = typeof navigator === 'undefined' ? '' : navigator.userAgent) => /\bOpenChart(?:Desktop|App)\//.test(ua)

export const PLATFORM_NAMES: Record<AppPlatform, string> = { macos: 'macOS', windows: 'Windows', linux: 'Linux', android: 'Android', ios: 'iOS' }
export const variantLabel = (r: AppRelease) =>
  r.platform === 'macos' ? (r.architecture === 'arm64' ? 'Apple Silicon' : r.architecture === 'x64' ? 'Intel' : 'Universal')
    : r.platform === 'linux' ? (r.format === 'deb' ? '.deb' : 'AppImage') : r.format.toUpperCase()
