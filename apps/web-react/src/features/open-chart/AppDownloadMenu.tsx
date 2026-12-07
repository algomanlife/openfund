import { useEffect, useId, useRef, useState } from 'react'
import { APP_PLATFORMS, PLATFORM_NAMES, appReleases, detectPlatform, variantLabel, type AppPlatform } from './appDownloads'

/* "Download app" in the web version's app bar: the Open Chart app for the
   visitor's system first, then the other systems. iOS is coming soon; a
   system without a published installer says so instead of linking. */

const GLYPH: Record<AppPlatform, string> = {
  macos: 'M5 5h14v10H5zM3 18h18l-1.5 2h-15z',
  windows: 'M3 5h18v14H3zM3 9h18M12 9v10',
  linux: 'M3 5h18v14H3zM7 10l3 2-3 2M12 15h5',
  android: 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM11 18h2',
  ios: 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM11 18h2',
}

export type DownloadLabels = { button: string; title: string; yourSystem: string; soon: string; notYet: string; unsigned: string }

export default function AppDownloadMenu({ L }: { L: DownloadLabels }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const id = useId()
  const mine = detectPlatform()
  const order = [...APP_PLATFORMS].sort((a, b) => Number(b === mine) - Number(a === mine))

  useEffect(() => {
    if (!open) return
    const outside = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); box.current?.querySelector<HTMLElement>('.oc-dl-toggle')?.focus() } }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', key) }
  }, [open])

  return <div ref={box} className="oc-dl">
    <button type="button" className="oc-bar-btn oc-dl-toggle" aria-label={L.button} title={L.button} aria-expanded={open} aria-controls={id} onClick={() => setOpen(v => !v)}>
      <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M8 2.5v7.5M4.8 7 8 10.2 11.2 7M3 12.8h10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
      <span className="oc-dl-label">{L.button}</span>
    </button>
    {open && <div id={id} className="oc-dl-menu" role="region" aria-label={L.title}>
      <p className="oc-dl-title">{L.title}</p>
      <ul>
        {order.map(platform => {
          const files = appReleases.filter(r => r.platform === platform)
          return <li key={platform} className={`oc-dl-row${platform === mine ? ' is-mine' : ''}`}>
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d={GLYPH[platform]} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /></svg>
            <div className="oc-dl-name">
              <b dir="ltr">{PLATFORM_NAMES[platform]}</b>
              {platform === mine && <small>{L.yourSystem}</small>}
            </div>
            <div className="oc-dl-files">
              {platform === 'ios' ? <span className="oc-dl-soon">{L.soon}</span>
                : files.length ? files.map(r => <a key={r.file} className="oc-dl-file" href={r.downloadUrl} rel="noopener" title={r.signed ? r.file : `${r.file} · ${L.unsigned}`} dir="ltr">
                  {variantLabel(r)} <small>v{r.version}</small></a>)
                  : <span className="oc-dl-soon">{L.notYet}</span>}
            </div>
          </li>
        })}
      </ul>
    </div>}
  </div>
}
