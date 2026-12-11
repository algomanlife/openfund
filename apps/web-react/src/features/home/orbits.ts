/* The planets of the gateway scene, from their real orbital elements
 * (J2000 mean elements: eccentricity, inclination, ascending node,
 * longitude of perihelion, mean longitude and sidereal period). Each orbit
 * is solved with Kepler's equation, so the planets stand where they really
 * are on the day of the visit and then move at their true relative pace
 * (one Earth year passes every YEAR_SECONDS).
 *
 * Only two things are scaled for the screen, as in any orrery: distances
 * are compressed (DISPLAY radii instead of AU) and sizes are the square root
 * of the real ratios (Jupiter and Saturn a little smaller still, so their
 * neighbours keep clear of them). */

/** seconds of animation per Earth year */
export const YEAR_SECONDS = 40
const DEG = Math.PI / 180
const J2000 = Date.UTC(2000, 0, 1, 12)

export interface Orbit {
  name: string
  display: number     // semi-major axis on the disc (disc radius 1)
  au: number          // real semi-major axis
  e: number; i: number; node: number; peri: number; L0: number  // degrees
  period: number      // sidereal period, years
  size: number        // radius, fraction of the disc radius
}

const EARTH = .0125
/* sizes: the square root of the real radius ratio to Earth */
const size = (ratio: number) => EARTH * Math.sqrt(ratio)

export const ORBITS: Orbit[] = [
  { name: 'Mercury', display: .19, au: .387, e: .2056, i: 7.005, node: 48.33, peri: 77.46, L0: 252.25, period: .2408, size: size(.383) },
  { name: 'Venus', display: .245, au: .723, e: .0068, i: 3.39, node: 76.68, peri: 131.6, L0: 181.98, period: .6152, size: size(.949) },
  { name: 'Earth', display: .305, au: 1, e: .0167, i: 0, node: -11.26, peri: 102.94, L0: 100.46, period: 1, size: EARTH },
  { name: 'Mars', display: .365, au: 1.524, e: .0934, i: 1.85, node: 49.56, peri: 336.04, L0: 355.45, period: 1.881, size: size(.532) },
  { name: 'Jupiter', display: .55, au: 5.203, e: .0484, i: 1.3, node: 100.46, peri: 14.33, L0: 34.4, period: 11.86, size: size(11.21) * .92 },
  { name: 'Saturn', display: .69, au: 9.537, e: .0539, i: 2.49, node: 113.67, peri: 92.43, L0: 49.94, period: 29.46, size: size(9.45) * .88 },
  { name: 'Uranus', display: .83, au: 19.19, e: .0473, i: .77, node: 74.0, peri: 170.96, L0: 313.23, period: 84.01, size: size(4.01) * .9 },
  { name: 'Neptune', display: .955, au: 30.07, e: .0086, i: 1.77, node: 131.78, peri: 44.97, L0: 304.88, period: 164.8, size: size(3.88) * .9 },
]

/** years since J2000 for a timestamp */
export const yearsSinceJ2000 = (ms: number) => (ms - J2000) / (365.25 * 86400e3)

/** solve Kepler's equation M = E - e sin E (Newton) */
export function eccentricAnomaly(M: number, e: number) {
  M = Math.atan2(Math.sin(M), Math.cos(M))
  let E = e < .8 ? M : Math.PI
  for (let k = 0; k < 8; k++) {
    const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E))
    E -= d
    if (Math.abs(d) < 1e-9) break
  }
  return E
}

/** a planet's place at a time (years since J2000): distance from the sun
 *  on the disc, heliocentric ecliptic longitude (rad, increasing along the
 *  orbit) and height above the ecliptic (disc radii) */
export function planetPolar(p: Orbit, years: number) {
  const M = (p.L0 - p.peri) * DEG + 2 * Math.PI * years / p.period
  const E = eccentricAnomaly(M, p.e)
  const nu = 2 * Math.atan2(Math.sqrt(1 + p.e) * Math.sin(E / 2), Math.sqrt(1 - p.e) * Math.cos(E / 2))
  const r = p.display * (1 - p.e * Math.cos(E))
  const w = (p.peri - p.node) * DEG, O = p.node * DEG, inc = p.i * DEG
  const u = w + nu
  const x = r * (Math.cos(O) * Math.cos(u) - Math.sin(O) * Math.sin(u) * Math.cos(inc))
  const y = r * (Math.sin(O) * Math.cos(u) + Math.cos(O) * Math.sin(u) * Math.cos(inc))
  return { r: Math.hypot(x, y), a: Math.atan2(y, x), z: r * Math.sin(u) * Math.sin(inc) }
}

const LOG_AU = ORBITS.map(p => Math.log(p.au))
const DISPLAY = ORBITS.map(p => p.display)

/** the real distance (AU) of a point on the disc, log-linear between orbits */
export function auAt(r: number) {
  if (r <= DISPLAY[0]) return ORBITS[0].au * Math.max(r, .02) / DISPLAY[0]
  for (let i = 0; i < 7; i++) {
    if (r <= DISPLAY[i + 1]) return Math.exp(LOG_AU[i] + (LOG_AU[i + 1] - LOG_AU[i]) * (r - DISPLAY[i]) / (DISPLAY[i + 1] - DISPLAY[i]))
  }
  return Math.exp(LOG_AU[7] + (r - DISPLAY[7]) / (DISPLAY[7] - DISPLAY[6]) * (LOG_AU[7] - LOG_AU[6]))
}

/** Kepler's third law: angular speed (rad per animation second) at a disc radius */
export const keplerRate = (r: number) => 2 * Math.PI / (Math.pow(auAt(r), 1.5) * YEAR_SECONDS)
