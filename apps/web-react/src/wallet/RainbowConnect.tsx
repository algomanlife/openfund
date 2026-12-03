import { currentLocale, dirOf, pick } from '../i18n/locales'
import { useEffect, useState, useRef } from 'react'
import { ConnectButton, RainbowKitProvider, darkTheme, lightTheme, type Locale as RainbowLocale } from '@rainbow-me/rainbowkit'
import '@rainbow-me/rainbowkit/styles.css'   /* REQUIRED: without it the modal renders unstyled (position:static at the end of <body>, breaking the page layout) */
import { useAccount, useBalance, useDisconnect, useSwitchChain } from 'wagmi'
import { walletConnectEnabled } from './config'
import { formatUnits } from 'viem'
import { useSession } from '../session/useOpenfundSession'
import { ProfilePanel } from '../session/ProfilePanel'
import { useProductNetwork } from './productNetwork'
import { WalletPicker } from './WalletPicker'
import { classifyWalletError, isNeutral, walletErrorMessage, type ClassifiedWalletError, type WalletStage } from './errors'

/* RainbowKit ships ar/ru/zh-CN; Persian is translated by the DOM pass below. */
const RAINBOW_LOCALE: Record<string, RainbowLocale> = { fa: 'en-US', en: 'en-US', ar: 'ar-AR', ru: 'ru-RU', 'zh-CN': 'zh-CN', es: 'es-419', fr: 'fr-FR', de: 'de-DE' }
import '../session/session.css'
import { anchorMenu, closeOthers, registerPopover, type Popover } from '../features/terminal/popovers'

/* RainbowKit theme follows the app theme (html[data-theme=light]) with the
   Openfund mint accent. The provider wraps ONLY this button — its data-rk
   wrapper must never enclose the app (locale.js skips [data-rk] subtrees). */
/* The modal is portalled to <body>, outside the page's font rules: it gets the
   site's faces through the theme (Ubuntu for every language, Dastkhat first
   for Persian), never RainbowKit's system/rounded stack. */
const RK_FONT: Record<string, string> = {
  fa: "'Dastkhat', 'Ubuntu', system-ui, sans-serif",
}
const RK_FONT_DEFAULT = "'Ubuntu', 'Dastkhat', system-ui, sans-serif"
function rkTheme(mode: 'dark' | 'light', locale: string) {
  const base = mode === 'dark'
    ? darkTheme({ accentColor: '#82e7bd', accentColorForeground: '#08130d' })
    : lightTheme({ accentColor: '#12965D', accentColorForeground: '#ffffff' })
  return { ...base, fonts: { ...base.fonts, body: RK_FONT[locale] ?? RK_FONT_DEFAULT } }
}

function useAppTheme(): 'dark' | 'light' {
  const [theme, setTheme] = useState<'dark' | 'light'>(() =>
    document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark'
  )
  useEffect(() => {
    const el = document.documentElement
    const obs = new MutationObserver(() =>
      setTheme(el.getAttribute('data-theme') === 'light' ? 'light' : 'dark')
    )
    obs.observe(el, { attributes: true, attributeFilter: ['data-theme'] })
    return () => obs.disconnect()
  }, [])
  return theme
}

/**
 * Bilingual (fa/en) custom connect button — landing button system style.
 * Connection only: disconnect / account switch / network status. No txs.
 * The RainbowKit modal itself stays in English (fa is not a built-in
 * RainbowKit locale) — trigger and account surfaces are fully translated.
 */
export function RainbowConnect() {
  const { address, chain, chainId, isConnecting } = useAccount()
  const targetChain = useProductNetwork()
  const { switchChainAsync, isPending: switching } = useSwitchChain()
  const { disconnect } = useDisconnect()
  const [pickerOpen, setPickerOpen] = useState(false)
  const [walletNotice, setWalletNotice] = useState<(ClassifiedWalletError & { stage: WalletStage }) | null>(null)
  const { data: balance } = useBalance({ address, chainId })
  const theme = useAppTheme()
  /* re-render when the app language flips (legacy locale.js dispatches 'of-language') */
  const [, setLangTick] = useState(0)
  useEffect(() => {
    const h = () => setLangTick(t => t + 1)
    addEventListener('of-language', h)
    return () => removeEventListener('of-language', h)
  }, [])
  const locale = currentLocale(), isFa = locale === 'fa'
  const t = (fa: string, en: string) => pick(locale, fa, en)
  const connectLabel = isConnecting ? (t('در حال اتصال…', 'Connecting…')) : t('اتصال کیف پول', 'Connect Wallet')

  /* ---- Persian UI inside the RainbowKit modal (no built-in fa locale) ----
     RainbowKit 2 only ships fixed locale strings, so we translate the modal
     DOM with the same tree-walk technique the site uses (locale.js). The
     observer runs only while the app language is fa; wallet brand names
     (MetaMask, Rabby…) are never touched. */
  useEffect(() => {
    if (!isFa) return
    const RK_FA: Record<string, string> = {
      'Connect a Wallet': 'اتصال کیف پول',
      'Installed': 'نصب‌شده',
      'Popular': 'محبوب',
      'More': 'بیشتر',
      'Detected': 'کشف‌شده',
      'What is a Wallet?': 'کیف پول چیست؟',
      'A Home for your Digital Assets': 'خانه‌ای برای دارایی‌های دیجیتالت',
      'Wallets are used to send, receive, store, and display digital assets like Ethereum and NFTs.':
        'کیف پول‌ها برای ارسال، دریافت، نگهداری و نمایش دارایی‌های دیجیتال مثل اتریوم و NFT استفاده می‌شوند.',
      'A New Way to Log In': 'روشی تازه برای ورود',
      'Instead of creating new accounts and passwords on every website, just connect your wallet.':
        'به‌جای ساختن حساب و رمز عبور در هر سایت، فقط کیف پولت را وصل کن.',
      'Get a Wallet': 'یک کیف پول تهیه کن',
      'Learn More': 'بیشتر بدانید',
      'Use the WalletConnect app on your phone to scan': 'با اپ WalletConnect روی گوشی‌ات اسکن کن',
      'Scan with your phone': 'با گوشی‌ات اسکن کن',
      'Copied': 'کپی شد',
      'Copy': 'کپی',
      'Cancel': 'انصراف',
      'Back': 'بازگشت',
      'Continue': 'ادامه',
      'Close': 'بستن',
      'Try Again': 'تلاش دوباره',
      'Retry': 'تلاش دوباره',
      'Disconnect': 'قطع اتصال',
      'Connected': 'متصل',
      'Connecting': 'در حال اتصال…',
      'Reject': 'رد کردن',
      'Approve': 'تأیید',
      'Switch Networks': 'تغییر شبکه',
      'Wrong Network': 'شبکه اشتباه',
      'Wallet not found': 'کیف پول پیدا نشد',
      'Download': 'دانلود',
      'Open': 'باز کردن',
      'Never disclose this secret phrase. Anyone with this phrase can take your wallet forever.': '',
    }
    const originals = new WeakSet<Node>()
    const apply = (root: ParentNode) => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      let n: Node | null
      while ((n = walker.nextNode())) {
        const src = n.nodeValue?.trim() ?? ''
        if (!src) continue
        const fa = RK_FA[src]
        if (fa !== undefined && !originals.has(n)) {
          originals.add(n)
          n.nodeValue = fa
        }
      }
      // rtl for the modal
      root.querySelectorAll('[role="dialog"]').forEach((d: Element) => {
        if (!(d as HTMLElement).dataset.ofRkDir) {
          ;(d as HTMLElement).dataset.ofRkDir = '1'
          d.setAttribute('dir', 'rtl')
        }
      })
    }
    const mo = new MutationObserver(muts => {
      for (const m of muts) {
        for (const node of m.addedNodes) {
          if (node instanceof HTMLElement) {
            if (node.hasAttribute('data-rk')) apply(node)
            node.querySelectorAll('[data-rk]').forEach(apply)
          }
        }
        if (m.type === 'characterData' || (m.target instanceof HTMLElement && (m.target as HTMLElement).closest('[data-rk]'))) {
          const element = m.target instanceof HTMLElement ? m.target : m.target.parentElement
          const rkRoot = element?.closest('[data-rk]')
          if (rkRoot) apply(rkRoot)
        }
      }
    })
    mo.observe(document.body, { childList: true, subtree: true, characterData: true })
    // also translate any modal that is already open right now
    document.querySelectorAll('body > div [data-rk], body > [data-rk]').forEach(apply)
    return () => mo.disconnect()
  }, [isFa])

  const fmtAddr = (a?: string) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : '')
  const fmtBal = () => {
    if (!balance) return ''
    const v = Number(formatUnits(balance.value, balance.decimals))
    return `${v.toFixed(3)} ${balance.symbol}`
  }
  const correctNetwork = chain?.id === targetChain.id
  const openWalletConnect = useRef<(() => void) | undefined>(undefined)
  const switchNetwork = async () => {
    setWalletNotice(null)
    try { await switchChainAsync({ chainId: targetChain.id }) }
    catch (error) { setWalletNotice({ stage: 'network', ...classifyWalletError(error) }) }
  }

  /* Openfund wallet identity (SIWE): connect ≠ login — the user signs once
     per session; then the profile panel shows their account + challenges */
  const session = useSession()
  const [profileOpen, setProfileOpen] = useState(false)
  const accountMenu = useRef<HTMLDetailsElement>(null)
  /* outside click / Escape / one-open-at-a-time come from the shared popover
     registry, which also sees clicks inside the terminal workspace iframe */
  const accountPopover = useRef<Popover>({
    contains: target => !!target && !!accountMenu.current?.contains(target),
    isOpen: () => !!accountMenu.current?.open,
    close: restoreFocus => {
      const menu = accountMenu.current
      if (!menu) return
      const focusInside = menu.contains(document.activeElement)
      menu.open = false
      if (restoreFocus && focusInside) menu.querySelector('summary')?.focus()
    },
  })
  useEffect(() => registerPopover(accountPopover.current), [])
  useEffect(() => {
    const close = () => { if (accountMenu.current) accountMenu.current.open = false }
    close()
    addEventListener('hashchange', close)
    return () => { removeEventListener('hashchange', close) }
  }, [session.status])

  return (
    <RainbowKitProvider
      theme={rkTheme(theme, locale)}
      appInfo={{ appName: 'Openfund', learnMoreUrl: 'https://gains.trade' }}
      locale={RAINBOW_LOCALE[locale]}
    >
      <ConnectButton.Custom>
      {({ account, chain: rkChain, openAccountModal, openConnectModal, mounted }) => {
        const connected = mounted && account && rkChain
        /* expose the modal opener so legacy-markup triggers (e.g. the landing
           "ورود با کیف پول وب۳" card) can open the real RainbowKit modal */
        /* never auto-select a wallet: the person chooses one explicitly */
        const connectWallet = () => { setWalletNotice(null); session.clearError(); setPickerOpen(true) }
        openWalletConnect.current = openConnectModal
        ;(window as any).__ofOpenConnect = !connected ? connectWallet : session.status === 'authenticated' ? () => setProfileOpen(true) : () => void session.signIn()
        return (
          <div
            aria-hidden={!mounted}
            className='rk-wrap'
            style={{ display: 'flex', flexWrap: 'nowrap', maxWidth: '100%', gap: 8, alignItems: 'center', direction: 'ltr' }}
          >
            {!connected ? (
              <button aria-label={connectLabel} onClick={() => void connectWallet()} disabled={isConnecting} type='button' className='rk-chip rk-chip-connect'>
                <svg viewBox='0 0 16 16' width='13' height='13' fill='none' aria-hidden='true'>
                  <path d='M2 4.5A2.5 2.5 0 0 1 4.5 2H12a1 1 0 0 1 1 1v1.5M2 4.5V12a2 2 0 0 0 2 2h9.5a.5.5 0 0 0 .5-.5v-7a.5.5 0 0 0-.5-.5H4.5A2.5 2.5 0 0 1 2 4.5Z' stroke='currentColor' strokeWidth='1.3' />
                  <circle cx='11.5' cy='10' r='1' fill='currentColor' />
                </svg>
                <span className='rk-connect-label'>{connectLabel}</span>
              </button>
            ) : (
              <details ref={accountMenu} className="rk-account-menu" onToggle={event => {
                const menu = event.currentTarget
                if (!menu.open) return
                closeOthers(accountPopover.current)
                /* anchored in viewport coordinates: never clipped by the panel it sits in */
                const list = menu.querySelector<HTMLElement>('.rk-account-controls'), trigger = menu.querySelector('summary')
                if (list && trigger) anchorMenu(trigger, list, dirOf(locale) === 'rtl', 8)
              }} onClick={event => {
                if ((event.target as Element).closest('button')) event.currentTarget.open = false
              }} onKeyDown={event => {
                if (event.key === 'Escape') {
                  event.currentTarget.open = false
                  event.currentTarget.querySelector('summary')?.focus()
                }
              }}>
                <summary className="rk-chip rk-account-summary" title={address} aria-label={t('منوی کیف پول', 'Wallet menu')}>
                  <i className={correctNetwork ? 'rk-dot rk-dot-live' : 'rk-dot rk-dot-info'} aria-hidden="true" />
                  <span dir="ltr" className="rk-chip-addr">{fmtAddr(address)}</span>
                  <svg className="rk-chevron" viewBox="0 0 10 6" width="10" height="6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </summary>
                <div className="rk-account-controls" dir={dirOf(locale)} lang={locale}>
                  {/* Wallet information: address (opens the account modal), balance, network */}
                  <div className="rk-menu-section" role="group" aria-label={t('اطلاعات کیف پول', 'Wallet information')}>
                    <span className="rk-menu-heading">{t('اطلاعات کیف پول', 'Wallet information')}</span>
                    <button onClick={openAccountModal} type='button' className='rk-chip rk-menu-address' title={t('کیف پول و شبکه', 'Wallet & network')}>
                      <i className={correctNetwork ? 'rk-dot rk-dot-live' : 'rk-dot rk-dot-info'} aria-hidden="true" />
                      <bdi dir='ltr' className='rk-menu-addr'>{fmtAddr(address)}</bdi>
                    </button>
                    <div className="rk-menu-row">
                      <span>{t('موجودی', 'Balance')}</span>
                      <bdi dir='ltr' className='rk-chip-bal'>{balance ? fmtBal() : '—'}</bdi>
                    </div>
                    <div className="rk-menu-row">
                      <span>{t('شبکه', 'Network')}</span>
                      <bdi dir='ltr' className="rk-network-status">{chain?.name || (t('شبکه ناشناخته', 'Unknown network'))}</bdi>
                    </div>
                    {!correctNetwork && <button type="button" className="rk-chip" data-switch-network disabled={switching} onClick={() => void switchNetwork()}>
                      {switching ? t('در انتظار تأیید شبکه…', 'Confirm the network in your wallet…') : <>{t('تغییر شبکه به ', 'Switch network to ')}<bdi dir="ltr">{targetChain.name}</bdi></>}
                    </button>}
                  </div>
                  {/* Actions: Openfund sign-in / account, then disconnect */}
                  <div className="rk-menu-section" role="group" aria-label={t('عملیات', 'Actions')}>
                    <span className="rk-menu-heading">{t('عملیات', 'Actions')}</span>
                    {session.status === 'authenticated' ? (
                      <button onClick={() => setProfileOpen(true)} type='button' className='rk-chip rk-chip-action' title={t('حساب اوپن‌فاند', 'Openfund account')}>
                        <i className='rk-dot rk-dot-live' aria-hidden="true" />
                        {t('حساب من', 'Account')}
                      </button>
                    ) : session.status === 'signing' ? (
                      <button type='button' className='rk-chip rk-chip-action' disabled>
                        {t('در حال امضا…', 'Signing…')}
                      </button>
                    ) : session.status === 'suspended' ? (
                      <span className='rk-chip rk-chip-suspended'>
                        {t('حساب معلق', 'Suspended')}
                      </span>
                    ) : (
                      <button onClick={() => void session.signIn()} type='button' className='rk-chip rk-chip-action'>
                        {t('ورود به اوپن‌فاند', 'Sign in')}
                      </button>
                    )}
                    <button type="button" className="rk-chip rk-chip-disconnect" data-wallet-disconnect onClick={() => { setWalletNotice(null); session.clearError(); disconnect() }}>{t('قطع اتصال کیف پول', 'Disconnect wallet')}</button>
                  </div>
                </div>
              </details>
            )}
          </div>
        )
      }}
      </ConnectButton.Custom>
      {[walletNotice, session.error].filter(Boolean).slice(0, 1).map(notice => (
        <span key="notice" role={isNeutral(notice!.kind) ? 'status' : 'alert'} data-wallet-notice={notice!.kind} className={isNeutral(notice!.kind) ? 'of-session-error of-session-neutral' : 'of-session-error'}>
          {walletErrorMessage(locale, notice!.stage, notice!)}
          <button type="button" className="of-session-dismiss" aria-label={t('بستن', 'Close')} onClick={() => { setWalletNotice(null); session.clearError() }}>×</button>
        </span>
      ))}
      {pickerOpen && <WalletPicker
        locale={locale}
        walletConnect={walletConnectEnabled}
        onClose={() => setPickerOpen(false)}
        onConnected={() => setPickerOpen(false)}
        onWalletConnect={() => { setPickerOpen(false); openWalletConnect.current?.() }}
      />}
      {profileOpen && session.user && (
        <ProfilePanel
          user={session.user}
          challenges={session.challenges}
          onLogout={() => { setProfileOpen(false); void session.logout() }}
          onClose={() => setProfileOpen(false)}
          updateProfile={session.updateProfile}
          reload={session.reload}
        />
      )}
    </RainbowKitProvider>
  )
}
