import { normalizeLocale } from '../../i18n/locales'
const currentUiLocale = () => normalizeLocale((window as any).ofUiLang ?? (window as any).ofLang, 'fa')
import { useEffect, useState } from 'react'
import { apiFetch } from '../../session/useOpenfundSession'
import { planAvailability } from './availability'
import { availabilityNote, reviewLabel } from './availabilityCopy'
import { pickRecord } from '../../i18n/locales'
import { arrowSvg } from '../../ui/arrows'
import '../../ui/dir-arrow.css'

/**
 * Bridge between the legacy landing runtime (challenges page) and the
 * dedicated checkout page (/:locale/checkout).
 *
 * The legacy page's own summary dialog (#selection-dialog, the
 * "start challenge" review) is retained. When its review button is clicked,
 * the customer is taken to the checkout review page with the
 * builder's current selection (active preset + #account-value). Availability
 * presentation is refreshed from the public backend catalog.
 *
 * Also exposes window.__ofOpenCheckout(slug, size) for programmatic use and
 * presents selected-plan availability from the current backend catalog.
 * Navigation creates no order; checkout and the backend enforce eligibility.
 */
interface CheckoutRequest { planSlug: string, accountSize: number }

export function CheckoutHost() {
  const [checkout, setCheckout] = useState<CheckoutRequest | null>(null)
  const [catalog, setCatalog] = useState<unknown>(undefined)

  /* Public authoritative catalog only: never infer sales readiness from CMS. */
  useEffect(() => {
    let active = true, sequence = 0
    const refresh = async () => {
      const attempt = ++sequence
      try {
        const response = await apiFetch('/purchases/plans', { cache: 'no-store' })
        if (active && attempt === sequence) setCatalog(response.ok ? response.data : null)
      } catch { if (active && attempt === sequence) setCatalog(null) }
    }
    void refresh()
    const timer = setInterval(() => { if (!document.hidden) void refresh() }, 60000)
    const focus = () => { void refresh() }
    addEventListener('focus', focus)
    return () => { active = false; sequence++; clearInterval(timer); removeEventListener('focus', focus) }
  }, [])

  /* programmatic entry point */
  useEffect(() => {
    const w = window as any
    w.__ofOpenCheckout = (planSlug: string, accountSize: number) => {
      if (typeof planSlug === 'string' && Number.isFinite(Number(accountSize))) setCheckout({ planSlug, accountSize: Number(accountSize) })
    }
    return () => { if (w.__ofOpenCheckout) delete w.__ofOpenCheckout }
  }, [])

  /* Keep the selected plan's actual state visible as the builder changes. */
  useEffect(() => {
    const relabel = () => {
      const root = document.getElementById('builder')
      if (!root?.isConnected) return
      const locale = currentUiLocale()
      const slug = document.querySelector<HTMLElement>('.account-presets [data-preset].active')?.dataset.preset || ''
      const state = planAvailability(catalog, slug)
      const message = pickRecord(locale, availabilityNote[state])
      for (const selector of ['#selection-dialog .dialog-note', '.sample-note', '#challenge-order p:last-child']) {
        const node = document.querySelector<HTMLElement>(selector)
        if (!node) continue
        if (node.textContent !== message) node.textContent = message
        node.dataset.availability = state
      }
      const done = document.getElementById('dialog-done')
      const label = pickRecord(locale, reviewLabel)
      if (done && done.textContent?.trim() !== label) {
        done.textContent = label
        done.insertAdjacentHTML('beforeend', ` ${arrowSvg('forward')}`)
      }
    }
    relabel()
    const observer = new MutationObserver(relabel)
    for (const selector of ['#builder', '#selection-dialog']) {
      const root = document.querySelector(selector)
      if (root) observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] })
    }
    addEventListener('of-language', relabel)
    return () => { observer.disconnect(); removeEventListener('of-language', relabel) }
  }, [catalog])

  /* intercept the legacy dialog confirm button */
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null
      if (target?.id !== 'dialog-done') return
      if (!document.getElementById('builder')?.isConnected) return
      const presetBtn = document.querySelector('.account-presets [data-preset].active') as HTMLElement | null
      const planSlug = presetBtn?.dataset.preset
      const sizeText = document.getElementById('account-value')?.textContent || ''
      const accountSize = Number(sizeText.replace(/[^0-9]/g, ''))
      if (planSlug && accountSize > 0) setCheckout({ planSlug, accountSize })
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [])

  /* one checkout implementation: the dedicated page. A full document
     navigation, because leaving the legacy landing runtime reloads anyway. */
  useEffect(() => {
    if (!checkout) return
    location.assign(`/${currentUiLocale()}/checkout?plan=${encodeURIComponent(checkout.planSlug)}&size=${checkout.accountSize}`)
  }, [checkout])
  return null
}
