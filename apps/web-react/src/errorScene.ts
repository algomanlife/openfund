/* Error pages (404 and the other server-written error documents in
 * apps/backend/errors.js): runs the home gateway's live solar system
 * (features/home/solarScene.ts) behind the error copy, with the black hole
 * between the message and the suggested routes.
 *
 * Built as its own small entry (assets/error-scene.js) without React or the
 * application bundle. The page works without it: until this script runs, or
 * if it cannot load, the page shows the still frame of the same scene. Under
 * prefers-reduced-motion the scene draws one still frame. */

import { startSolarScene } from './features/home/solarScene'

const canvas = document.querySelector<HTMLCanvasElement>('canvas.scene-live')
if (canvas) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  /* the black hole sits midway between the message and the routes */
  const anchor = () => {
    const box = canvas.getBoundingClientRect()
    const copy = document.querySelector('main')?.getBoundingClientRect()
    const routes = document.querySelector('nav')?.getBoundingClientRect()
    if (!copy || !routes || !box.height) return null
    return { x: box.width / 2, y: (copy.bottom + routes.top) / 2 - box.top, room: Math.max(0, routes.top - copy.bottom) }
  }
  const start = () => startSolarScene(canvas, { still: reduced.matches, theme: 'dark', anchor, logoSrc: '/assets/mark-mint.svg' })
  let stop = start()
  reduced.addEventListener('change', () => { stop(); stop = start() })
  document.documentElement.classList.add('live')
}
