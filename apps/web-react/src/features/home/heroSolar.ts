/* Challenges hero (owner request 2026-12-11): a calm view of the home
 * gateway's solar system behind the hero copy. The same scene as the home
 * page, dimmed and masked: the middle of the hero, where the headline and
 * the actions are, stays quiet, and the planets show around the edges. The
 * black hole sits low, under the actions, small. It runs in the dark theme
 * only: the light theme keeps its exact white page canvas (test-ui-polish).
 * It draws one still frame under prefers-reduced-motion, and pauses when the
 * hero is off screen. */
import { startSolarScene } from './solarScene'
import './heroSolar.css'

export function mountHeroSolar(hero: HTMLElement): () => void {
  const canvas = document.createElement('canvas')
  canvas.className = 'hero-solar'
  canvas.setAttribute('aria-hidden', 'true')
  hero.prepend(canvas)
  const html = document.documentElement
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const theme = () => html.getAttribute('data-theme') === 'light' ? 'light' as const : 'dark' as const
  /* the hole sits under the hero actions, with little room: it stays small */
  const anchor = () => {
    const box = canvas.getBoundingClientRect()
    const below = (hero.querySelector('.public-community-slot:not(:empty)') || hero.querySelector('.hero-micro') || hero.querySelector('.hero-actions'))?.getBoundingClientRect()
    if (!box.height || !below) return null
    return { x: box.width / 2, y: Math.min(box.height - 60, below.bottom - box.top + 80), room: 110 }
  }
  const logoSrc = `${import.meta.env.BASE_URL}assets/mark-mint.svg`
  let current = theme(), visible = true, stop: () => void = () => {}
  const start = () => {
    stop(); stop = () => {}
    canvas.hidden = current === 'light'
    if (current === 'light') return
    stop = startSolarScene(canvas, { still: reduced.matches || !visible, theme: current, anchor, logoSrc, startAt: 40 })
  }
  start()
  const restart = () => { current = theme(); start() }
  const themeWatch = new MutationObserver(() => { if (theme() !== current) restart() })
  themeWatch.observe(html, { attributes: true, attributeFilter: ['data-theme'] })
  reduced.addEventListener('change', restart)
  const seen = new IntersectionObserver(([entry]) => { if (entry.isIntersecting !== visible) { visible = entry.isIntersecting; start() } })
  seen.observe(hero)
  requestAnimationFrame(() => canvas.classList.add('is-on'))
  return () => { themeWatch.disconnect(); seen.disconnect(); reduced.removeEventListener('change', restart); stop(); canvas.remove() }
}
