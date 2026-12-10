import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import InformationShell, { useInformationLocale } from '../information/InformationShell'
import { number, tx } from '../information/content'
import { useReveal } from '../company/reveal'
import { applicationCopy as copy } from './content'
import { applicationReleases, type Platform } from './releases'
import builds from './builds.json'
import { useSpotlight } from '../../styles/useSpotlight'
import './applications.css'
import DirArrow from '../../ui/DirArrow'

const shot = (name: string) => `${import.meta.env.BASE_URL}assets/apps/open-trade/${name}.webp`
/* the real app's title bar (product name and version are identifiers, not copy) */
/* the captures on this page were taken from Open Trade 0.0.2 beta. The
   frames are labelled "Captured from 0.0.2" so they are never read as the
   current release (genuine 0.0.4 captures need a desktop build at the tag) */
const WINDOW_TITLE = builds.product
function CapturedFrom() {
  const locale = useInformationLocale()
  return <b className="of-seq-captured">{tx(locale, copy.capturedFrom)}</b>
}
/** platform + architecture/format name on each download button (identifiers, not copy) */
const variantName = (r: { platform: Platform; architecture: string; format: string }) =>
  r.platform === 'macos' ? `macOS (${r.architecture === 'arm64' ? 'Apple Silicon' : 'Intel'})`
    : r.platform === 'windows' ? `Windows (${r.architecture})` : `Linux (${r.format === 'deb' ? '.deb' : r.format})`

type Detected = { platform?: Platform; arch?: 'arm64' | 'x64' }
/** Visitor's OS (from the user agent) and, where Chromium exposes it
 *  reliably, the CPU architecture. Anything uncertain stays undefined. */
function useDetectedSystem(): Detected {
  const [system, setSystem] = useState<Detected>({})
  useEffect(() => {
    const nav = navigator as Navigator & { userAgentData?: { platform?: string; getHighEntropyValues?: (h: string[]) => Promise<{ architecture?: string; bitness?: string }> } }
    const hint = (nav.userAgentData?.platform || navigator.userAgent || '').toLowerCase()
    const touchMac = /mac/.test(hint) && navigator.maxTouchPoints > 1 /* iPad reports a Mac user agent */
    const platform: Platform | undefined = /android|iphone|ipad/.test(hint) || touchMac ? undefined
      : /mac/.test(hint) ? 'macos' : /win/.test(hint) ? 'windows' : /linux/.test(hint) ? 'linux' : undefined
    setSystem({ platform })
    nav.userAgentData?.getHighEntropyValues?.(['architecture', 'bitness']).then(v => {
      const arch = v.architecture === 'arm' ? 'arm64' : v.architecture === 'x86' && v.bitness === '64' ? 'x64' : undefined
      if (arch) setSystem({ platform, arch })
    }).catch(() => {})
  }, [])
  return system
}

function CopyHash({ value, label, done }: { value: string; label: string; done: string }) {
  const [copied, setCopied] = useState(false)
  return <button type="button" className="uk-button uk-button-default uk-button-small of-app-copy" onClick={async () => {
    try { await navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1800) } catch { /* the hash stays selectable */ }
  }}>{copied ? done : label}<span className="sr-only" aria-live="polite">{copied ? done : ''}</span></button>
}
const PLATFORM_NAME: Record<Platform, string> = { macos: 'macOS', windows: 'Windows', linux: 'Linux' }
/** seconds each frame of a sequence stays on screen (the step chip's progress bar runs for this long) */
const STEP_SECONDS = 3.6
/** after a click on a step chip, auto-advance waits this long before resuming */
const RESUME_AFTER_MS = 9000

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
const finePointer = () => typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches

/** true while the element is on screen and the tab is visible */
function useLive<T extends HTMLElement>(): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T>(null)
  const [live, setLive] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let onScreen = false
    const sync = () => setLive(onScreen && !document.hidden)
    const io = new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; sync() }, { rootMargin: '60px' })
    io.observe(el)
    document.addEventListener('visibilitychange', sync)
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', sync) }
  }, [])
  return [ref, live]
}

/** Pointer tilt (fine pointers only) and scroll parallax written as CSS
 *  variables on the element: one rAF per event, only while on screen. */
function useTilt<T extends HTMLElement>(live: boolean, ref: React.RefObject<T | null>) {
  useEffect(() => {
    const el = ref.current
    if (!el || !live || reducedMotion()) return
    let frame = 0, px = 0, py = 0
    const write = () => {
      frame = 0
      const r = el.getBoundingClientRect()
      const progress = Math.max(-1, Math.min(1, (r.top + r.height / 2 - innerHeight / 2) / innerHeight))
      el.style.setProperty('--px', px.toFixed(3)); el.style.setProperty('--py', py.toFixed(3)); el.style.setProperty('--sp', progress.toFixed(3))
    }
    const queue = () => { if (!frame) frame = requestAnimationFrame(write) }
    const move = (e: PointerEvent) => {
      if (!finePointer()) return
      const r = el.getBoundingClientRect()
      px = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2)); py = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2))
      queue()
    }
    const leave = () => { px = 0; py = 0; queue() }
    addEventListener('pointermove', move, { passive: true }); addEventListener('scroll', queue, { passive: true }); el.addEventListener('pointerleave', leave)
    queue()
    return () => { removeEventListener('pointermove', move); removeEventListener('scroll', queue); el.removeEventListener('pointerleave', leave); cancelAnimationFrame(frame) }
  }, [live, ref])
}

/** Desktop window chrome around a real capture. */
function AppWindow({ src, alt = '', className = '', eager = false }: { src: string; alt?: string; className?: string; eager?: boolean }) {
  return <div className={`of-seq-window ${className}`}>
    <div className="of-seq-bar"><i aria-hidden="true" /><i aria-hidden="true" /><i aria-hidden="true" /><span aria-hidden="true">{WINDOW_TITLE}</span><CapturedFrom /></div>
    <img src={src} alt={alt} width={1440} height={960} loading={eager ? 'eager' : 'lazy'} decoding="async" />
  </div>
}

type Reveal = 'fade' | 'split' | 'side' | 'quad'
interface Frame { src: string; caption: string; reveal?: Reveal }

/** A sequence of real captures. Steps are tabs: the active one shows a
 *  progress bar for STEP_SECONDS, then the next frame is revealed (a clip-path
 *  wipe that follows how the layout splits, or a cross-fade). Clicking or
 *  arrow-keying a step shows that frame and holds auto-advance briefly. Runs
 *  only while on screen and the tab is visible; reduced motion shows the
 *  chosen frame without auto-advance or transitions. */
function Sequence({ id, frames, label }: { id: string; frames: Frame[]; label: string }) {
  const [root, live] = useLive<HTMLElement>()
  const [active, setActive] = useState(0)
  const [previous, setPrevious] = useState<number | null>(null)
  const [heldUntil, setHeldUntil] = useState(0)
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const go = (next: number) => { setActive(current => { if (current !== next) setPrevious(current); return next }) }
  const running = live && !reducedMotion() && Date.now() >= heldUntil
  useEffect(() => {
    if (!running) {
      if (!heldUntil || Date.now() >= heldUntil) return
      const wait = setTimeout(() => setHeldUntil(0), heldUntil - Date.now())
      return () => clearTimeout(wait)
    }
    const timer = setTimeout(() => go((active + 1) % frames.length), STEP_SECONDS * 1000)
    return () => clearTimeout(timer)
  }, [running, active, frames.length, heldUntil])
  const choose = (i: number) => { go(i); setHeldUntil(Date.now() + RESUME_AFTER_MS) }
  const keys = (e: React.KeyboardEvent, i: number) => {
    const dir = getComputedStyle(e.currentTarget).direction === 'rtl' ? -1 : 1
    const step = e.key === 'ArrowRight' ? dir : e.key === 'ArrowLeft' ? -dir : 0
    const next = step ? (i + step + frames.length) % frames.length : e.key === 'Home' ? 0 : e.key === 'End' ? frames.length - 1 : -1
    if (next < 0) return
    e.preventDefault(); choose(next); tabs.current[next]?.focus()
  }
  /* wrapping back to the first frame always cross-fades */
  const reveal = (i: number) => (i === active && previous !== null && !(i === 0 && previous === frames.length - 1) ? frames[i].reveal || 'fade' : 'fade')
  return <figure ref={root} className={`of-seq${running ? ' is-running' : ''}`} style={{ ['--frames' as string]: frames.length, ['--step' as string]: `${STEP_SECONDS}s` }}>
    <div className="of-seq-window">
      <div className="of-seq-bar"><i aria-hidden="true" /><i aria-hidden="true" /><i aria-hidden="true" /><span aria-hidden="true">{WINDOW_TITLE}</span><CapturedFrom /></div>
      <div className="of-seq-stage" role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${active}`}>
        {frames.map((f, i) => <img key={f.src + i} src={f.src} alt={i === active ? f.caption : ''} aria-hidden={i !== active}
          className={i === active ? 'is-active' : i === previous ? 'is-previous' : ''} data-reveal={reveal(i)}
          onAnimationEnd={i === active ? () => setPrevious(null) : undefined}
          loading="lazy" decoding="async" width={1440} height={960} />)}
      </div>
    </div>
    <figcaption>
      <div className="of-tabs of-tabs-small of-seq-steps" role="tablist" aria-label={label}>
        {frames.map((f, i) => <button key={f.caption} ref={el => { tabs.current[i] = el }} type="button" role="tab" id={`${id}-tab-${i}`}
          aria-selected={i === active} aria-controls={`${id}-panel`} tabIndex={i === active ? 0 : -1}
          onClick={() => choose(i)} onKeyDown={e => keys(e, i)}>
          <span>{f.caption}</span><i className="of-seq-progress" aria-hidden="true" key={i === active ? `on-${active}-${running}` : 'off'} />
        </button>)}
      </div>
    </figcaption>
  </figure>
}

/** Hero: the real desktop window floating with a gentle perspective tilt,
 *  pointer and scroll parallax, a mint under-glow and a faint floor reflection. */
function HeroWindow() {
  const [ref, live] = useLive<HTMLDivElement>()
  useTilt(live, ref)
  return <div ref={ref} className="of-apps-hero-stage" aria-hidden="true">
    <div className="of-apps-hero-float">
      <AppWindow src={shot('four-charts')} className="of-apps-hero-window" eager />
      <div className="of-apps-hero-reflection"><img src={shot('four-charts')} alt="" width={1440} height={960} loading="lazy" decoding="async" /></div>
    </div>
    <div className="of-apps-hero-underglow" />
  </div>
}

/** Depth scene: one primary window and two smaller secondary windows at
 *  different depths, all real captures, moving with the pointer. */
function DepthScene() {
  const [ref, live] = useLive<HTMLDivElement>()
  useTilt(live, ref)
  return <div ref={ref} className="of-apps-depth" aria-hidden="true">
    <AppWindow src={shot('startup')} className="of-depth-back" />
    <AppWindow src={shot('three-charts')} className="of-depth-main" />
    <AppWindow src={shot('settings-glass')} className="of-depth-front" />
  </div>
}

/** Web Terminal card preview: a real capture slowly panned inside a browser frame. */
function WebPreview({ locale }: { locale: string }) {
  const [ref, live] = useLive<HTMLDivElement>()
  const capture = `${import.meta.env.BASE_URL}assets/campaign/terminal-${locale === 'fa' ? 'fa' : 'en'}.jpg`
  return <div ref={ref} className={`of-apps-webpreview${live ? ' is-running' : ''}`}>
    <div className="of-apps-webframe" aria-hidden="true">
      <div className="of-apps-webbar"><i /><i /><i /><span dir="ltr">/prop/trade</span></div>
      <div className="of-apps-webshot"><img src={capture} alt="" width={1440} height={823} loading="lazy" decoding="async" /><span className="of-apps-webscan" /></div>
    </div>
  </div>
}

function SpotCard({ children, detected = false, id }: { children: React.ReactNode; detected?: boolean; id?: string }) {
  const ref = useSpotlight<HTMLElement>()
  return <article ref={ref} id={id} className={`uk-card uk-card-default uk-card-hover uk-card-body of-app-card ds-spotlight${detected ? ' is-detected' : ''}`}>{children}</article>
}

/** Original line glyphs (no vendor logos): a laptop with a rounded screen,
 *  a desktop monitor with a window on it, and a monitor with a shell prompt. */
function PlatformIcon({ platform }: { platform: Platform }) {
  return <svg className="of-app-glyph" width="40" height="40" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {platform === 'macos' ? <><rect x="7" y="8" width="26" height="18" rx="3" /><path d="M3 30h34l-2 3H5z" /><path d="M17 17.5h6" /><circle cx="20" cy="12" r=".6" fill="currentColor" /></>
      : platform === 'windows' ? <><rect x="4" y="6" width="32" height="22" rx="2" /><path d="M14 34h12M20 28v6" /><rect x="10" y="11" width="14" height="10" rx="1" /><path d="M10 14h14M27 13h4M27 17h4" /></>
      : <><rect x="4" y="6" width="32" height="22" rx="2" /><path d="M14 34h12M20 28v6" /><path d="m11 13 5 4-5 4M19 21h8" /></>}
  </svg>
}

/** A small check that draws itself once when the card scrolls into view. */
function HashCheck({ label }: { label: string }) {
  return <span className="of-app-hashcheck"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" /><path d="m4.8 8.2 2.1 2.1 4.3-4.6" /></svg>{label}</span>
}

type FeatureKey = 'fCharts' | 'fWatch' | 'fTicket' | 'fPositions' | 'fKeys' | 'fAccounts'
/** Line icons for the feature cards; each has one looping detail (.ot-fx) that
 *  moves only while the card is on screen and motion is allowed. */
function FeatureIcon({ name }: { name: FeatureKey }) {
  return <span className={`ot-ficon is-${name}`} aria-hidden="true"><svg viewBox="0 0 48 48" width="48" height="48">
    {name === 'fCharts' ? <><rect x="5" y="8" width="38" height="30" rx="4" /><path className="ot-fx ot-split-v" d="M24 8v30" /><path className="ot-fx ot-split-h" d="M5 23h38" /><path d="m9 19 4-4 3 2 4-5" /><path d="m28 34 4-5 3 2 5-6" /></>
      : name === 'fWatch' ? <><rect x="8" y="6" width="32" height="36" rx="4" /><path d="M14 15h12M14 24h12M14 33h12" /><rect className="ot-fx ot-rowpick" x="11" y="11" width="26" height="8" rx="2" /><path d="M31 15h3M31 24h3M31 33h3" /></>
      : name === 'fTicket' ? <><rect x="4" y="10" width="40" height="30" rx="4" /><path d="m9 32 7-8 5 4 8-10" /><g className="ot-fx ot-float"><rect x="25" y="24" width="15" height="11" rx="2" /><path d="M28 29h4M35 29h2" /></g></>
      : name === 'fPositions' ? <><rect x="4" y="8" width="40" height="32" rx="4" /><path d="m9 24 6-6 5 4 7-8" /><g className="ot-fx ot-strip"><path d="M4 31h40" /><path d="M9 35h10M24 35h6M35 35h4" /></g></>
      : name === 'fKeys' ? <><rect x="4" y="14" width="40" height="22" rx="4" /><rect className="ot-fx ot-key k1" x="9" y="19" width="8" height="6" rx="1.5" /><rect className="ot-fx ot-key k2" x="20" y="19" width="8" height="6" rx="1.5" /><rect className="ot-fx ot-key k3" x="31" y="19" width="8" height="6" rx="1.5" /><path d="M13 30h22" /></>
      : <><circle cx="17" cy="20" r="6" /><path d="M7 38c1-6 5-9 10-9s9 3 10 9" /><rect x="28" y="12" width="15" height="12" rx="3" /><path d="M33 18h5" /><path className="ot-fx ot-link" d="M24 24c3 2 4 4 4 7" /></>}
  </svg></span>
}

/** The step marks of the install guide: download, verify, open. */
function StepIcon({ step }: { step: 0 | 1 | 2 }) {
  return <svg className="ot-step-icon" viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
    {step === 0 ? <><path className="ot-fx ot-drop" d="M16 5v14m0 0-5-5m5 5 5-5" /><path d="M6 24h20" /></>
      : step === 1 ? <><path d="M16 4 6 8v7c0 6 4 11 10 13 6-2 10-7 10-13V8z" /><path className="ot-fx ot-tick" d="m11 16 4 4 6-7" /></>
      : <><rect x="5" y="7" width="22" height="18" rx="3" /><path d="M5 12h22" /><path className="ot-fx ot-cursor" d="m14 16 6 3-3 1-1 3z" /></>}
  </svg>
}

export default function Applications() {
  const locale = useInformationLocale()
  const { hash } = useLocation()
  const c = (key: keyof typeof copy) => tx(locale, copy[key])
  const system = useDetectedSystem()
  const r1 = useReveal<HTMLElement>(), r2 = useReveal<HTMLElement>(), r3 = useReveal<HTMLElement>(), r4 = useReveal<HTMLElement>(), r5 = useReveal<HTMLElement>(), r6 = useReveal<HTMLElement>()
  /* Hash navigation can arrive before the gated route mounts. Wait until
     the shell's scroll reset and router restoration finish, then jump to
     the rendered card. A same-page platform link must also rerun this effect.
     Initial anchor positioning is immediate, as with a native document jump;
     a long smooth scroll must not race later layout and restoration work. */
  useEffect(() => {
    let id: string
    try { id = decodeURIComponent(hash.slice(1)) } catch { return }
    if (!id) return
    const frame = requestAnimationFrame(() => {
      document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: 'instant' })
    })
    return () => cancelAnimationFrame(frame)
  }, [hash, locale])
  const rows: [keyof typeof copy, keyof typeof copy, keyof typeof copy][] = [
    ['rowBest', 'webBest', 'deskBest'], ['rowCharts', 'webCharts', 'deskCharts'], ['rowOrders', 'webOrders', 'deskOrders'],
    ['rowAccount', 'webAccount', 'deskAccount'], ['rowAnalytics', 'webAnalytics', 'deskAnalytics'], ['rowInstall', 'webInstall', 'deskInstall'], ['rowStatus', 'webStatus', 'deskStatus'],
  ]
  /* the hero's one-click download: the detected system's installer (its
     architecture when known, Apple Silicon otherwise, the AppImage on Linux) */
  const forSystem = system.platform ? applicationReleases.filter(r => r.platform === system.platform) : []
  const heroRelease = forSystem.find(r => system.platform === 'linux' ? r.format === 'AppImage' : r.architecture === (system.arch || 'arm64')) || forSystem[0]
  const latest = applicationReleases[0]
  const platforms = (['macos', 'windows', 'linux'] as const).filter(p => applicationReleases.some(r => r.platform === p))
  const facts: [keyof typeof copy, string][] = latest ? [
    ['otFactVersion', `${latest.version} ${latest.channel}`], ['otFactPlatforms', number(platforms.length, locale)],
    ['otFactFiles', number(applicationReleases.length, locale)], ['otFactDate', new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(latest.releasedAt))],
  ] : []
  const features: FeatureKey[] = ['fCharts', 'fWatch', 'fTicket', 'fPositions', 'fKeys', 'fAccounts']
  return <InformationShell page="apps" description={c('otIntro')}>
    <section id="top" className="of-apps-hero ot-hero">
      <div className="of-apps-glow" aria-hidden="true" />
      <div className="container of-apps-hero-inner">
        <div className="ot-appicon" aria-hidden="true"><img src={`${import.meta.env.BASE_URL}assets/products/open-trade.svg`} alt="" width="96" height="96" /></div>
        <div className="eyebrow">OPENFUND · {c('eyebrow')}</div>
        <h1><span dir="ltr">{builds.product}</span><em>{c('otTagline')}</em></h1>
        <p className="hero-intro">{c('otIntro')}</p>
        <div className="of-apps-ctas ot-ctas">
          {heroRelease
            ? <a className="uk-button uk-button-primary button ot-download-main" href={heroRelease.downloadUrl} download>
                <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true"><path d="M8 2v8m0 0-3-3m3 3 3-3M3 13h10" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
                <span>{c('downloadFor').replace('${platform}', variantName(heroRelease))}<small dir="ltr">{`v${heroRelease.version} · .${heroRelease.format} · ${(heroRelease.bytes / 1048576).toFixed(0)} MB`}</small></span>
              </a>
            : <a className="uk-button uk-button-primary button ot-download-main" href="#desktop-builds">{c('otChoose')}</a>}
          <Link className="uk-button uk-button-default button ghost" to={`/${locale}/prop/trade`}>{c('open')} <DirArrow kind="external" /></Link>
        </div>
        {heroRelease && <p className="ot-also">{c('otAlso')}{' '}{platforms.filter(p => p !== system.platform).map((p, i) => <span key={p}>{i ? ' · ' : ''}<a href={`#download-${p}`} dir="ltr">{PLATFORM_NAME[p]}</a></span>)}</p>}
        <p className="uk-text-meta ot-unsigned-short">{c('otUnsignedShort')}</p>
        <HeroWindow />
      </div>
    </section>

    <div className="container of-apps-body">
      {facts.length > 0 && <ul className="ot-facts" aria-label={builds.product}>{facts.map(([key, value]) => <li key={key} className="uk-card uk-card-default uk-card-body"><b><bdi dir={key === 'otFactVersion' ? 'ltr' : undefined}>{value}</bdi></b><span>{c(key)}</span></li>)}</ul>}

      <section ref={r1} className="ot-features of-reveal" aria-labelledby="features-title">
        <div className="ot-head"><span className="uk-label of-app-tag">{c('desktopTag')}</span><h2 id="features-title">{c('otFeaturesTitle')}</h2><p>{c('otFeaturesIntro')}</p></div>
        <div className="ot-feature-grid">{features.map(key => <article key={key} className="uk-card uk-card-default uk-card-hover uk-card-body ot-feature">
          <FeatureIcon name={key} /><h3>{c(key)}</h3><p>{c(`${key}Body` as keyof typeof copy)}</p>
          {key === 'fKeys' && <span className="ot-keycaps" dir="ltr" aria-hidden="true"><kbd>Alt</kbd>+<kbd>W</kbd><kbd>T</kbd><kbd>P</kbd></span>}
        </article>)}</div>
      </section>

      <section ref={r2} className="of-apps-product is-desktop of-reveal" aria-labelledby="desktop-title">
        <div className="of-apps-copy">
          <h2 id="desktop-title">{c('otActionTitle')}</h2>
          <p className="uk-text-meta of-apps-note">{c('captured')}</p>
        </div>
        <div className="of-apps-sequences">
          <div><h3>{c('motion1')}</h3><p>{c('motion1Body')}</p>
            <Sequence id="seq-layout" label={c('motion1')} frames={[{ src: shot('chart'), caption: c('frameLayout1') }, { src: shot('two-charts'), caption: c('frameLayout2'), reveal: 'split' }, { src: shot('three-charts'), caption: c('frameLayout3'), reveal: 'side' }, { src: shot('four-charts'), caption: c('frameLayout4'), reveal: 'quad' }]} /></div>
          <div><h3>{c('motion2')}</h3><p>{c('motion2Body')}</p>
            <Sequence id="seq-focus" label={c('motion2')} frames={[{ src: shot('watchlist-ticket'), caption: c('frameWatch') }, { src: shot('chart'), caption: c('frameChart') }, { src: shot('settings-glass'), caption: c('frameSettings') }]} /></div>
        </div>
        <DepthScene />
      </section>

      <section ref={r3} id="desktop-builds" className="of-apps-downloads of-reveal" aria-labelledby="builds-title">
        <div className="ot-head"><h2 id="builds-title">{c('otDownloadTitle')}</h2><p>{c('builtBody')}</p></div>
        <div className="of-app-grid">{(['macos', 'windows', 'linux'] as const).map(platform => {
          const published = applicationReleases.filter(r => r.platform === platform)
          const built = builds.files.filter(f => f.platform === platform)
          const detected = system.platform === platform
          /* recommended file: the detected architecture, or the AppImage on Linux */
          const recommended = (r: (typeof published)[number]) => platform === 'linux' ? r.format === 'AppImage' : !detected || !system.arch || r.architecture === system.arch
          /* id: the Resources menu's platform badges link here (#download-macos, -windows, -linux) */
          return <SpotCard key={platform} id={`download-${platform}`} detected={detected}>
            <div className="of-app-card-head"><PlatformIcon platform={platform} /><h3 dir="ltr">{PLATFORM_NAME[platform]}</h3>{detected && <span className="of-app-detected">{c('yourSystem')}</span>}</div>
            {published.length ? <>
              <span className="uk-label of-app-status">{c(published[0].channel === 'beta' ? 'beta' : 'available')}{' · '}<bdi dir="ltr">{published[0].version}</bdi></span>
              {published.map(r => <div key={`${r.version}-${r.architecture}-${r.format}`} className={`of-app-release${detected && system.arch === r.architecture && platform !== 'linux' ? ' is-match' : ''}`}>
                <a className={`uk-button button of-app-download${recommended(r) ? ' uk-button-primary' : ' uk-button-default ghost'}`} href={r.downloadUrl} download>
                  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M8 2v8m0 0-3-3m3 3 3-3M3 13h10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  {c('downloadFor').replace('${platform}', variantName(r))}
                </a>
                <details className="of-app-details">
                  <summary>{c('details')}</summary>
                  <dl>{([['version', `${r.version} ${r.channel}`], ['architecture', r.architecture], ['format', `.${r.format}`], ['size', `${(r.bytes / 1048576).toFixed(1)} MB`], ['date', r.releasedAt.slice(0, 10)]] as const).map(([key, value]) => <div key={key}><dt>{c(key)}</dt><dd><bdi dir="ltr">{value}</bdi></dd></div>)}</dl>
                  <HashCheck label={c('hashRecorded')} />
                  <code dir="ltr" className="of-app-sha">{r.sha256}</code>
                  <CopyHash value={r.sha256} label={c('copyHash')} done={c('copied')} />
                  <code dir="ltr" className="of-app-file">{r.file}</code>
                </details>
              </div>)}
              <p className="uk-text-meta of-apps-note of-app-unsigned">{c(platform === 'macos' ? 'macUnsigned' : platform === 'windows' ? 'winUnsigned' : 'linuxUnsigned')}</p>
              <p className="of-app-links"><a href={published[0].guideUrl}>{c('install')}</a> · <a href={published[0].notesUrl}>{c('notes')}</a></p>
            </> : built.length ? <>
              <span className="uk-label of-app-status is-pending">{c('awaiting')}</span>
              <ul className="of-app-files">{built.map(f => <li key={f.file}>
                <dl>
                  <div><dt>{c('version')}</dt><dd><bdi dir="ltr">{builds.version} {builds.channel}</bdi></dd></div>
                  <div><dt>{c('architecture')}</dt><dd><bdi dir="ltr">{f.architecture}</bdi></dd></div>
                  <div><dt>{c('format')}</dt><dd><bdi dir="ltr">.{f.format}</bdi></dd></div>
                  <div><dt>{c('size')}</dt><dd><bdi dir="ltr">{`${(f.bytes / 1048576).toFixed(1)} MB`}</bdi></dd></div>
                </dl>
                {f.sha256 && <HashCheck label={c('hashRecorded')} />}
                <code dir="ltr" className="of-app-sha" title="SHA-256">{`SHA-256 ${f.sha256}`}</code>
                <code dir="ltr">{f.file}</code>
              </li>)}</ul>
              <p className="uk-text-meta of-apps-note">{c('unsignedNote')}</p>
              <a className="text-link" href={builds.ciRun} rel="noopener noreferrer" target="_blank">{c('ciRecord')} <DirArrow kind="external" /></a>
            </> : <><span className="uk-label of-app-status muted">{c('unavailable')}</span><p>{c('noInstaller')}</p></>}
          </SpotCard>
        })}</div>
      </section>

      <section ref={r4} className="ot-install of-reveal" aria-labelledby="install-title">
        <div className="ot-head"><h2 id="install-title">{c('otInstallTitle')}</h2></div>
        <ol className="ot-steps">{([['iDownload', 'iDownloadBody'], ['iVerify', 'iVerifyBody'], ['iOpen', 'iOpenBody']] as const).map(([title, body], i) => <li key={title} className="uk-card uk-card-default uk-card-body">
          <span className="ot-step-num" aria-hidden="true">{number(i + 1, locale)}</span><StepIcon step={i as 0 | 1 | 2} /><h3>{c(title)}</h3><p>{c(body)}</p>
        </li>)}</ol>
      </section>

      <section ref={r5} className="of-apps-product ot-web of-reveal" aria-labelledby="web-app-title">
        <div className="of-apps-copy">
          <span className="uk-label of-app-tag">{c('webTag')}</span>
          <h2 id="web-app-title">{c('otWebTitle')}</h2>
          <p>{c('webLead')}</p>
          <Link className="uk-button uk-button-default button ghost" to={`/${locale}/prop/trade`}>{c('open')} <DirArrow kind="external" /></Link>
        </div>
        <div className="of-apps-webcol">
          <WebPreview locale={locale} />
          <p className="uk-text-meta of-apps-note">{c('webCaptured')}</p>
        </div>
      </section>

      <section ref={r6} className="of-apps-compare of-reveal" aria-labelledby="compare-title">
        <h2 id="compare-title">{c('compare')}</h2><p>{c('compareIntro')}</p>
        <div className="of-apps-table" role="region" tabIndex={0} aria-labelledby="compare-title"><table className="uk-table uk-table-divider uk-table-small">
          <thead><tr><th scope="col"><span className="sr-only">{c('rowBest')}</span></th><th scope="col">{c('web')}</th><th scope="col">{c('desktopName')}</th></tr></thead>
          <tbody>{rows.map(([row, web, desk]) => <tr key={row}><th scope="row">{c(row)}</th><td>{c(web)}</td><td>{c(desk)}</td></tr>)}</tbody>
        </table></div>
      </section>

      <section className="of-app-faq"><h2>{c('faq')}</h2>{([['faq1', 'answer1'], ['faq2', 'answer2'], ['faq3', 'answer3']] as const).map(([question, answer]) => <details key={question}><summary>{c(question)}</summary><p>{c(answer)}</p></details>)}<Link className="text-link" to={`/${locale}/contact`}>{c('support')} <DirArrow kind="external" /></Link></section>
    </div>
  </InformationShell>
}
