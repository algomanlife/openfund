/* Small pieces every Trade Radar view shares. */
import { useState } from 'react'
import { useTerminal } from '../terminal/TerminalContext'
import { useNow, shortWallet } from './radarData'

export function Freshness({ state, fetchedAt, updated, stale, error }: { state?: string; fetchedAt: number; updated?: number | null; stale?: boolean; error?: boolean }) {
  const { t } = useTerminal(), now = useNow()
  const age = Math.max(0, Math.round((now - (updated || fetchedAt)) / 1000))
  /* no answer yet is "connecting", never "live" */
  const kind = (error && !fetchedAt) || state === 'unavailable' ? 'down' : error || stale ? 'stale' : !fetchedAt || state === 'connecting' || state === 'reconnecting' || state === 'idle' ? 'connecting' : 'live'
  const label = kind === 'down' ? t('داده در دسترس نیست', 'Data unavailable') : kind === 'stale' ? t('دادهٔ قدیمی', 'Stale data') : kind === 'connecting' ? t('در حال اتصال…', 'Connecting…') : t('زنده', 'Live')
  return <span className="of-radar-fresh" data-kind={kind} role="status">
    <i aria-hidden="true" />{label}{fetchedAt > 0 && <span className="of-radar-age"> · <bdi dir="ltr">{age < 60 ? `${age}s` : `${Math.round(age / 60)}m`}</bdi></span>}
  </span>
}

export function Empty({ loading, error, children }: { loading: boolean; error: boolean; children?: React.ReactNode }) {
  const { t } = useTerminal()
  if (loading) return <p className="of-radar-empty" role="status">{t('در حال دریافت…', 'Loading…')}</p>
  if (error) return <p className="of-radar-empty is-error" role="alert">{t('داده اکنون در دسترس نیست. چند لحظه بعد دوباره تلاش می‌شود.', 'Data is unavailable right now. Retrying shortly.')}</p>
  return <p className="of-radar-empty">{children ?? t('موردی با این فیلترها نیست.', 'Nothing matches these filters.')}</p>
}

export function WalletButton({ wallet, name, onWallet }: { wallet: string; name?: string; onWallet: (w: string) => void }) {
  const { t } = useTerminal(), [copied, setCopied] = useState(false)
  const copy = async () => {
    try { await navigator.clipboard.writeText(wallet); setCopied(true); window.setTimeout(() => setCopied(false), 1500) } catch { /* clipboard unavailable */ }
  }
  return <span className="of-radar-wallet-cell">
    <button type="button" className="uk-button uk-button-text of-radar-walletbtn" onClick={() => onWallet(wallet)} title={wallet}><bdi dir="ltr">{name || shortWallet(wallet)}</bdi></button>
    <button type="button" className="uk-icon-button of-radar-copy" onClick={() => void copy()} aria-label={copied ? t('کپی شد', 'Copied') : t('کپی نشانی', 'Copy address')} title={wallet}>{copied ? '✓' : '⧉'}</button>
  </span>
}
