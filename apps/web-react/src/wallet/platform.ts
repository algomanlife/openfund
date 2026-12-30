/* RainbowKit's only use of `ua-parser-js` is the operating system name, to
   pick a desktop wallet's download. Version 2 of that package is AGPL and
   version 1 calls macOS "Mac OS", which RainbowKit does not know, so
   vite.config.ts resolves the import to this file (docs/legal/LICENSING.md). */
const SYSTEMS: [RegExp, string][] = [
  [/iPhone|iPad|iPod/, 'iOS'],
  [/Android/, 'Android'],
  [/Windows/, 'Windows'],
  [/CrOS/, 'Chrome OS'],
  [/Macintosh|Mac OS X/, 'macOS'],
  [/Linux|X11/, 'Linux'],
]

export function UAParser(agent = typeof navigator === 'undefined' ? '' : navigator.userAgent) {
  return { os: { name: SYSTEMS.find(([pattern]) => pattern.test(agent))?.[1] } }
}
