import { currentLocale, pick } from '../i18n/locales'
import { useEffect, useRef } from 'react'
import { useSession, backendUrl } from '../session/useOpenfundSession'

/**
 * Server trading bridge — connects the legacy terminal to the Openfund
 * backend when the user is authenticated.
 *
 * Exposes `window.__ofServerTP`, an adapter with the SAME surface the
 * terminal uses for its client-side demo provider (`tp`):
 *   state {positions, orders, history, fills, funding, notifications}
 *   getAccount() / validate(req) / liqPrice() / submitAsync(req) /
 *   closePosition(id) / cancelOrder(id) / modifyRisk(id, sl, tp)
 *
 * terminal.js swaps to this provider on the `of-trading-ready` event and
 * re-renders on `of-trading-update`. Unauthenticated visitors keep the
 * clearly-labelled client-side demo engine.
 */
const BACKEND = backendUrl()
/* the order's size as the engine accepts it: collateral (margin), an exact
   base-asset quantity, or lots (ADR 0064) */
function orderSize(req: { sizeMode?: string; quantity?: string | null; lots?: string | null; collateral: number }) {
  if (req.sizeMode === 'lots' && req.lots) return { size_mode: 'lots', lots: req.lots }
  if (req.sizeMode === 'quantity' && req.quantity) return { size_mode: 'quantity', quantity: req.quantity }
  return { margin: req.collateral }
}
  ;(window as any).__ofBackendUrl = BACKEND

// A lost response can outlive a bridge remount. Persist only the request key in this tab.
const pendingCloses = new Map<string, string>()

export function TradingBridge({ pricing, accountId }: { pricing?: Record<string,number>; accountId?: string } = {}) {
  const pricingRef = useRef(pricing)
  pricingRef.current = pricing
  const session = useSession()

  useEffect(() => {
    if (session.status !== 'authenticated' || !session.user) return

    const closeScope = [session.user.id, accountId]
    let es = null
    let stopped = false
    let connection = 'loading'
    let reconnect: ReturnType<typeof setTimeout> | undefined
    const requests = new Set<AbortController>()
    const changed = () => window.dispatchEvent(new CustomEvent('of-trading-update'))
    const n = (v: unknown) => v == null ? null : Number(v)
    let state = { account: null, positions: [], orders: [], history: [] }
    /* ADR 0063: every challenge trade event is recorded on Arbitrum Sepolia.
       The public /chain/challenges/:id/records list gives each position's
       open and close transaction; the rows link to it on Arbiscan. */
    type ChainTx = { status: string; txUrl: string | null }
    let chain = new Map<string, { open?: ChainTx; close?: ChainTx }>()
    let chainFor = '', chainAt = 0, chainBusy = false
    const challengeId = () => (state.account as any)?.risk?.challenge_id as string | undefined
    async function refreshChain() {
      const id = challengeId()
      if (!id) { if (chain.size) { chain = new Map(); changed() } chainFor = ''; return }
      /* a trade the list does not know yet is fetched sooner (its record is queued with the trade) */
      const recent = (at: unknown) => Date.now() - new Date(at as string).getTime() < 600_000
      const waiting = (tx?: ChainTx) => !tx || (!tx.txUrl && tx.status !== 'failed')
      const unknown = (state.positions as any[]).some(p => recent(p.opened_at) && waiting(chain.get(p.id)?.open ?? chain.get(p.parent_position_id)?.open))
        || (state.history as any[]).some(h => recent(h.closed_at) && waiting(chain.get(h.id)?.close))
      const wait = unknown ? 4000 : 15000
      if (chainBusy || (id === chainFor && Date.now() - chainAt < wait)) return
      chainBusy = true; chainAt = Date.now()
      const controller = new AbortController()
      requests.add(controller)
      try {
        const res = await fetch(`${BACKEND}/chain/challenges/${encodeURIComponent(id)}/records`, { signal: controller.signal })
        if (stopped || !res.ok) return
        const body = await res.json()
        const next = new Map<string, { open?: ChainTx; close?: ChainTx }>()
        /* newest first: the first record of each slot is the latest */
        for (const r of Array.isArray(body?.records) ? body.records : []) {
          if (r?.kind !== 'trade' || !r.positionId) continue
          const slot = r.action === 'open' ? 'open' : r.action === 'close' || r.action === 'partial_close' ? 'close' : null
          if (!slot) continue
          const entry = next.get(r.positionId) ?? {}
          if (!entry[slot]) entry[slot] = { status: String(r.status), txUrl: typeof r.txUrl === 'string' && /^https:\/\//.test(r.txUrl) ? r.txUrl : null }
          next.set(r.positionId, entry)
        }
        chain = next; chainFor = id
        changed()
      } catch { /* the chain list is optional; rows keep their other actions */ } finally { chainBusy = false; requests.delete(controller) }
    }
    const chainOf = (id: string | null | undefined, slot: 'open' | 'close') => {
      if (!challengeId()) return { chainState: null, chainUrl: null }
      const tx = id ? chain.get(id)?.[slot] : undefined
      /* until the list has loaded the row waits; once loaded, a position with
         no record (an older or untracked trade) shows no chain button */
      if (!tx) return { chainState: chainFor === challengeId() ? null : 'pending', chainUrl: null }
      return { chainState: tx.txUrl ? 'confirmed' : tx.status === 'failed' ? 'failed' : 'pending', chainUrl: tx.txUrl }
    }
    const L = (fa: string, en: string) => pick(currentLocale(), fa, en)
    const scopedPath = (path: string) => path + (accountId ? `${path.includes('?') ? '&' : '?'}account=${encodeURIComponent(accountId)}` : '')

    const fmtAcct = (a: any) => a && {
      balance: n(a.balance), equity: n(a.equity), available: n(a.free_margin),
      marginUsed: Number(a.used_margin), upnl: n(a.unrealized_pnl),
      realized: Number(a.realized_pnl),
      /* challenge plan leverage limit (stricter limits always win) */
      fpTerms: a.risk_policy?.fp_terms ?? null,
      planLeverage: a.risk_policy?.challenge_rules ? n(a.risk_policy.plan_leverage) : null,
      positionCount: state.positions.length, orderCount: state.orders.length
    }

    /* server refusals of an order, for the preview and the submit */
    const reasons: Record<string, string> = {
      insufficient_margin: L('مارجین کافی نیست.', 'Insufficient margin.'),
      leverage_exceeded: L('اهرم بیشتر از سقف بازار است.', 'Leverage exceeds the market limit.'),
      market_closed: L('این بازار بسته است.', 'This market is closed.'),
      stale_price: L('قیمت به‌روز نیست — دوباره تلاش کن.', 'Stale price — try again.'),
      unknown_market: L('بازار نامعتبر است.', 'Unknown market.'),
      sl_above_mark: L('استاپ‌لاس باید زیر قیمت مارک باشد.', 'Stop loss must be below the mark price.'),
      sl_below_mark: L('استاپ‌لاس باید بالای قیمت مارک باشد.', 'Stop loss must be above the mark price.'),
      tp_below_mark: L('تیک‌پرافیت باید بالای قیمت مارک باشد.', 'Take profit must be above the mark price.'),
      tp_above_mark: L('تیک‌پرافیت باید زیر قیمت مارک باشد.', 'Take profit must be below the mark price.'),
      margin_too_small: L('کولترال کمتر از حداقل است.', 'Collateral below the minimum.'),
      target_above_mark: L('قیمت تریگر این سفارش باید برابر یا کمتر از قیمت مارک باشد.', 'The trigger price of this order must be at or below the mark price.'),
      target_below_mark: L('قیمت تریگر این سفارش باید برابر یا بیشتر از قیمت مارک باشد.', 'The trigger price of this order must be at or above the mark price.'),
      target_price_required: L('قیمت تریگر لازم است.', 'Trigger price required.'),
      lots_unavailable: L('برای این بازار لاتیج تعریف نشده است.', 'No lot is defined for this market.'),
      below_lot_min: L('لاتیج کمتر از حداقل است.', 'Lotage below the minimum.'),
      off_lot_step: L('لاتیج باید مضربی از گام لات باشد.', 'Lotage must be a multiple of the lot step.'),
      invalid_lots: L('لاتیج نامعتبر است.', 'Enter a valid lotage.'),
      quantity_precision: L('اندازهٔ نماد بیش از دقت مجاز رقم اعشار دارد.', 'The quantity has more decimals than this market allows.'),
      invalid_order_size: L('اندازهٔ سفارش نامعتبر است.', 'Invalid order size.'),
      instrument_minimum_size: L('اندازهٔ سفارش کمتر از حداقل این بازار است.', 'The order is below this market\'s minimum size.'),
      funded_agreement_required: L('پیش از اولین معامله در حساب فاندشده، توافق‌نامهٔ معامله‌گر فاندشده را از پنل حساب کاربری با کیف پولت امضا کن.', 'Before the first trade on a funded account, sign the funded-trader agreement with your wallet in your account panel.')
    }

    /* ---------- adapter for terminal.js ---------- */
    const provider = {
      serverMode: true,
      product: 'prop',
      accountId,
      get canTrade() { return !stopped && connection === 'ready' && state.account?.status === 'active' && state.account?.valuation_status === 'fresh' },
      feeRate(market: string) { return pricingRef.current?.[market] ?? null },
      get status() { return connection !== 'ready' ? connection : state.account?.valuation_status === 'stale' ? 'stale' : state.account ? 'ready' : 'loading' },
      get state() {
        return {
          positions: state.positions.map(p => ({
            id: p.id, market: p.market, side: p.side,
            /* the original fill a partial-close remainder belongs to (chart markers) */
            rootId: p.parent_position_id || p.id,
            size: Number(p.quantity), entry: Number(p.entry_price), leverage: p.leverage,
            margin: Number(p.margin), currency: state.account?.currency || 'USD', sl: p.sl_price != null ? Number(p.sl_price) : null,
            tp: p.tp_price != null ? Number(p.tp_price) : null,
            liq: n(p.liquidation_price),
            srvPnl: n(p.unrealized_pnl), srvRoi: n(p.roi_pct),
            /* server-authoritative live values for the details dialog */
            srvMark: p.mark_price != null ? Number(p.mark_price) : null,
            realized: p.status !== 'open' ? Number(p.realized_pnl) : null,
            openedAt: new Date(p.opened_at).getTime(), feePaid: Number(p.open_fee),
            /* a partial-close remainder keeps the original fill's open record */
            ...(chain.get(p.id)?.open || !p.parent_position_id ? chainOf(p.id, 'open') : chainOf(p.parent_position_id, 'open'))
          })),
          orders: state.orders.map(o => ({
            id: o.id, market: o.market, side: o.side, type: o.order_type,
            /* the quantity the server sized the order at (tiered margin); older orders have none */
            size: Number(o.request_meta?.size?.quantity) || Number(o.margin) * o.leverage / Number(o.target_price),
            trigger: Number(o.target_price), createdAt: new Date(o.created_at).getTime(),
            margin: Number(o.margin), leverage: o.leverage,
            sl: o.sl_price != null ? Number(o.sl_price) : null, tp: o.tp_price != null ? Number(o.tp_price) : null
          })),
          history: state.history.map(h => ({
            id: h.id, market: h.market, side: h.side,
            rootId: h.parent_position_id || h.id,
            size: Number(h.quantity), price: Number(h.exit_price),
            time: new Date(h.closed_at).getTime(),
            type: h.exit_reason === 'sl' ? 'stop-loss'
              : h.exit_reason === 'tp' ? 'take-profit'
              : h.exit_reason === 'liquidation' ? 'liquidation' : 'market-close',
            result: Number(h.realized_pnl) >= 0 ? 'closed-profit' : 'closed-loss',
            /* recorded server values for the share card (display only) */
            entry: n(h.entry_price), leverage: h.leverage ?? null, margin: n(h.margin),
            realized: n(h.realized_pnl), roi: n(h.roi_pct),
            openedAt: h.opened_at ? new Date(h.opened_at).getTime() : null,
            currency: state.account?.currency || 'USD',
            ...chainOf(h.id, 'close')
          })),
          fills: [], funding: [], notifications: []
        }
      },
      getAccount: () => fmtAcct(state.account),
      subscribe() { return () => {} },
      /* terminal.js row actions (SL/TP dialog, details) look positions up by id */
      getPosition(id: string) { return this.state.positions.find(p => p.id === id) },
      checkTriggers() { /* server engine monitors triggers browser-independently */ },
      loadDemoScenario() { /* disabled in server mode — persistent real account */ },
      liqPrice() { return null /* exact liquidation comes from the backend position snapshot */ },
      validate(req: any) {
        const errs: string[] = []
        if(state.account?.status === "permanently_disabled")return [L("این حساب برای همیشه غیرفعال شده است.","This Free Trial is permanently disabled.")]
        if (!provider.canTrade) return [L('دادهٔ حساب یا قیمت به‌روز نیست. دوباره تلاش کن.', 'Account data or prices are stale. Retry.')]
        const a = fmtAcct(state.account)
        if (!a) return [L('حساب معاملاتی در دسترس نیست — دوباره وارد شو.', 'Trading account unavailable — sign in again.')]
        if (!(req.collateral > 0)) errs.push(L('کولترال باید بزرگ‌تر از صفر باشد.', 'Collateral must be positive.'))
        if (req.collateral > a.available) errs.push(L('کولترال از موجودی قابل استفاده بیشتر است.', 'Collateral exceeds available balance.'))
        if (req.type !== 'market' && !(req.price > 0)) errs.push(L('قیمت تریگر نامعتبر است.', 'Invalid trigger price.'))
        return errs
      },
      async previewAsync(req: any) {
        const res=await postRaw('/trading/preview',{market:req.market,side:req.side,order_type:req.type,...orderSize(req),leverage:req.leverage,target_price:req.type==='market'?null:req.price,sl:req.sl??null,tp:req.tp??null});
        const data=await res.json(); if(!res.ok)throw new Error(reasons[data.error] || data.error || 'Preview unavailable');return data
      },
      async submitAsync(req: any) {
        if (stopped || !provider.canTrade) return { ok:false, errors:provider.validate(req) }
        const key = req.clientId ||= crypto.randomUUID()
        const res = await postRaw('/trading/order', {
            market: req.market, side: req.side, order_type: req.type,
            ...orderSize(req), leverage: req.leverage,
            target_price: req.type === 'market' ? null : req.price,
            sl: req.sl ?? null, tp: req.tp ?? null
          }, key)
        const data = await res.json().catch(() => null)
        if (res.ok && (data.ok || data.duplicate)) {
          await refresh()
          return { ok: true, kind: data.pending ? 'order' : 'position' }
        }
        /* a recorded rejection is final: the next confirmation is a new order. Any
           other failure keeps the key, so an unconfirmed order is never sent twice. */
        if (data?.order?.status === 'rejected') delete req.clientId
        return { ok: false, errors: [reasons[data?.error] || data?.error || L('خطای سرور.', 'Server error.')] }
      },
      async closePosition(id: string, fraction = 1) {
        const intent = 'of-close:' + JSON.stringify([...closeScope, id, Number(fraction)])
        let key = pendingCloses.get(intent)
        if (!key) {
          try { key = window.sessionStorage.getItem(intent) ?? undefined } catch { /* storage unavailable */ }
          key ??= crypto.randomUUID()
          pendingCloses.set(intent, key)
          try { window.sessionStorage.setItem(intent, key) } catch { /* in-memory fallback */ }
        }
        const res = await postRaw(`/trading/positions/${id}/close`, { fraction }, key)
        // Timeouts, rate limits and server errors do not resolve the original intent.
        if ((res.ok || [400, 404, 409, 422].includes(res.status)) && pendingCloses.get(intent) === key) {
          pendingCloses.delete(intent)
          try { window.sessionStorage.removeItem(intent) } catch { /* storage unavailable */ }
        }
        if (!res.ok) {
          const data = await res.json().catch(() => null)
          throw new Error(data?.error || `HTTP ${res.status}`)
        }
        await refresh()
      },
      async cancelOrder(id: string) { await post(`/trading/orders/${id}/cancel`, {}); await refresh() },
      async modifyRisk(id: string, sl: number | null, tp: number | null) {
        const res = await postRaw(`/trading/positions/${id}/protection`, { sl, tp })
        const data = await res.json().catch(() => null)
        if (res.ok) { await refresh(); return { ok: true } }
        const map: Record<string, string> = {
          sl_above_mark: L('استاپ‌لاس باید زیر قیمت مارک باشد.', 'SL must be below the mark.'),
          sl_below_mark: L('استاپ‌لاس باید بالای قیمت مارک باشد.', 'SL must be above the mark.'),
          tp_below_mark: L('تیک‌پرافیت باید بالای قیمت مارک باشد.', 'TP must be above the mark.'),
          tp_above_mark: L('تیک‌پرافیت باید زیر قیمت مارک باشد.', 'TP must be below the mark.')
        }
        return { ok: false, errors: [map[data?.error] || data?.error] }
      }
    }

    const post = async (path: string, body: any, key?: string) => { const res = await postRaw(path, body, key); if (!res.ok) { const data = await res.json().catch(() => null); throw new Error(data?.error || `HTTP ${res.status}`) } }
    const postRaw = (path: string, body: any, key?: string) => {
      if (stopped) throw new Error('Account context changed. Review the order again.')
      return fetch(BACKEND + scopedPath(path), {
        method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json', ...(key ? {'Idempotency-Key':key} : {}) }, body: JSON.stringify({ ...body, product:'prop', ...(accountId ? {accountId} : {}) })
      })
    }

    async function refresh() {
      const controller = new AbortController()
      requests.add(controller)
      try {
        const res = await fetch(BACKEND + scopedPath('/trading/state'), { credentials: 'include', signal:controller.signal })
        if (stopped) return
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const nextState = await res.json()
        if (stopped) return
        if (nextState.as_of < (state as any).as_of) return
        state = nextState
        connection = 'ready'
        ;(window as any).__ofServerTP = provider
        window.dispatchEvent(new CustomEvent('of-trading-update'))
        void refreshChain()
      } catch { if (!stopped) { connection = 'disconnected'; changed() } } finally { requests.delete(controller) }
    }

    /* SSE stream: server pushes account/positions changes */
    function connect() {
      if (stopped) return
      try {
        es = new EventSource(BACKEND + scopedPath('/trading/stream'), { withCredentials: true } as any)
        es.onmessage = (ev) => {
          if (stopped) return
          try { const next = JSON.parse(ev.data); if (next.as_of < (state as any).as_of) return; state = next; connection = 'ready' } catch { return }
          void refreshChain()
          ;(window as any).__ofServerTP = provider
          window.dispatchEvent(new CustomEvent('of-trading-update'))
        }
        es.onerror = () => { es?.close(); es = null; connection = 'disconnected'; changed(); reconnect = setTimeout(connect, 3000) }
      } catch { connection = 'disconnected'; changed(); reconnect = setTimeout(connect, 5000) }
    }

    ;(window as any).__ofServerTP = provider
    refresh()                       /* first state load before the swap */
      .then(() => { if (!stopped) window.dispatchEvent(new CustomEvent('of-trading-ready')) })
    connect()
    const onRefresh = () => void refresh()
    addEventListener('of-refresh-trading', onRefresh)
    /* records confirm a few seconds after the trade: poll while a challenge is active */
    const chainTimer = setInterval(() => { if (!document.hidden) void refreshChain() }, 15000)
    return () => {
      clearInterval(chainTimer)
      removeEventListener('of-refresh-trading', onRefresh)
      stopped = true
      clearTimeout(reconnect)
      requests.forEach(c => c.abort())
      es?.close()
      delete (window as any).__ofServerTP
      window.dispatchEvent(new CustomEvent('of-trading-off'))
    }
  }, [session.status, session.user?.id, accountId])

  return null
}
