import { useEffect, useRef, useState } from 'react'
import { readDoc, writeDoc, type ChartFrame, type PanelLabels } from './shared'

/* Pine Editor: write a Pine Script indicator, add it to the active tab's
   chart (the chart's Pine engine, legacy/open-chart.js runScript) and read
   the compile and run messages in Logs. Scripts are saved to the connected
   wallet (document 'scripts'); without a wallet the draft lasts for the
   visit. A script on the chart is part of that tab's saved chart state. */

type Script = { id: string; name: string; source: string; updatedAt: number }
type Log = { at: number; kind: 'info' | 'ok' | 'error'; text: string }
const MAX_SCRIPTS = 40, MAX_DOC_BYTES = 190_000, MAX_SOURCE = 40_000
const DRAFT_KEY = 'oc-pine-draft'

const template = (name: string) => `//@version=6
indicator("${name.replace(/["\\]/g, '')}", overlay=true)
length = input.int(20, "Length", minval=1)
basis = ta.sma(close, length)
plot(basis, "SMA", color=color.new(color.teal, 0), linewidth=2)
`
const newId = () => Math.random().toString(36).slice(2, 10)
function sanitize(value: unknown): Script[] {
  const list = (value as { list?: unknown } | null)?.list
  if (!Array.isArray(list)) return []
  return list.filter(s => s && typeof s.id === 'string' && typeof s.source === 'string').slice(0, MAX_SCRIPTS)
    .map(s => ({ id: String(s.id).slice(0, 24), name: String(s.name || 'Script').slice(0, 60), source: String(s.source).slice(0, MAX_SOURCE), updatedAt: Number(s.updatedAt) || 0 }))
}
function loadDraft(fallbackName: string): Script {
  try { const d = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || 'null'); if (d && typeof d.source === 'string') return { id: String(d.id || newId()), name: String(d.name || fallbackName), source: d.source, updatedAt: 0 } } catch { /* none */ }
  return { id: newId(), name: fallbackName, source: template(fallbackName), updatedAt: 0 }
}

export default function PinePanel({ L, chart, saveable }: { L: PanelLabels; chart: ChartFrame; saveable: boolean }) {
  const [scripts, setScripts] = useState<Script[]>(() => sanitize(readDoc(chart(), 'scripts')))
  const [draft, setDraft] = useState<Script>(() => loadDraft(L.defaultScript))
  const [dirty, setDirty] = useState(false)
  const [logs, setLogs] = useState<Log[]>([])
  const [busy, setBusy] = useState(false)
  const gutter = useRef<HTMLDivElement>(null)
  const logEnd = useRef<HTMLLIElement>(null)

  useEffect(() => {
    const doc = chart()
    let live = true
    void doc?.OpenfundChartWorkspace?.ready.then(() => { if (live) setScripts(sanitize(readDoc(doc, 'scripts'))) })
    return () => { live = false }
  }, [chart, saveable])
  useEffect(() => { try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft)) } catch { /* private mode */ } }, [draft])
  useEffect(() => { logEnd.current?.scrollIntoView({ block: 'nearest' }) }, [logs])

  const log = (kind: Log['kind'], text: string) => setLogs(l => [...l.slice(-60), { at: Date.now(), kind, text }])
  const edit = (patch: Partial<Script>) => { setDraft(d => ({ ...d, ...patch })); setDirty(true) }

  const run = async () => {
    const api = chart()?.__openChart
    if (!api?.runScript) { log('error', L.chartNotReady); return }
    setBusy(true); log('info', L.compiling)
    try {
      const r = await api.runScript('pine-' + draft.id, draft.source, draft.name)
      if (r.ok) log('ok', `${L.added}: ${draft.name}`)
      else log('error', r.error === 'chart_not_ready' ? L.chartNotReady : `${L.error}: ${r.error}`)
    } finally { setBusy(false) }
  }
  const unrun = () => { if (chart()?.__openChart?.removeScript('pine-' + draft.id)) log('info', `${L.removed}: ${draft.name}`) }
  const persist = (list: Script[]) => {
    if (JSON.stringify({ list }).length > MAX_DOC_BYTES) { log('error', L.tooLarge); return false }
    if (!writeDoc(chart(), 'scripts', { list })) { log('error', L.saveNeedsWallet); return false }
    setScripts(list); return true
  }
  const save = () => {
    if (!saveable) { log('error', L.saveNeedsWallet); return }
    const next = { ...draft, name: draft.name.trim() || L.defaultScript, updatedAt: Date.now() }
    const list = [next, ...scripts.filter(s => s.id !== next.id)].slice(0, MAX_SCRIPTS)
    if (persist(list)) { setDraft(next); setDirty(false); log('ok', `${L.saved}: ${next.name}`) }
  }
  const remove = () => {
    if (!scripts.some(s => s.id === draft.id)) return
    if (persist(scripts.filter(s => s.id !== draft.id))) { setDirty(true); log('info', `${L.deleteScript}: ${draft.name}`) }
  }
  const openScript = (id: string) => {
    if (id === '__new') { const name = L.defaultScript; setDraft({ id: newId(), name, source: template(name), updatedAt: 0 }); setDirty(false); return }
    const s = scripts.find(x => x.id === id)
    if (s) { setDraft(s); setDirty(false) }
  }
  const onKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); void run(); return }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); return }
    if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault()
      const t = e.currentTarget, a = t.selectionStart, b = t.selectionEnd
      const source = draft.source.slice(0, a) + '    ' + draft.source.slice(b)
      edit({ source })
      requestAnimationFrame(() => { t.selectionStart = t.selectionEnd = a + 4 })
    }
  }
  const lines = draft.source.split('\n').length
  const known = scripts.some(s => s.id === draft.id)

  return <div className="oc-pine">
    <div className="oc-panel-tools">
      <select className="oc-select" aria-label={L.myScripts} value={known ? draft.id : ''} onChange={e => openScript(e.target.value)}>
        {!known && <option value="" disabled>{L.myScripts}{scripts.length ? '' : ` — ${L.noScripts}`}</option>}
        {scripts.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        <option value="__new">+ {L.newScript}</option>
      </select>
      <span className="oc-pine-version" dir="ltr">Pine v6</span>
    </div>
    <div className="oc-pine-bar">
      <input className="oc-input" aria-label={L.scriptName} value={draft.name} maxLength={60} dir="auto" onChange={e => edit({ name: e.target.value })} />
      <button type="button" className="oc-btn" onClick={save} disabled={!saveable || (!dirty && known)} title={saveable ? `${L.save} (Ctrl+S)` : L.saveNeedsWallet}>{L.save}</button>
      <button type="button" className="oc-btn is-primary" onClick={() => void run()} disabled={busy} title={`${L.run} (Ctrl+Enter)`}>
        <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M3 2l7 4-7 4z" fill="currentColor" /></svg>{L.run}
      </button>
    </div>
    {!saveable && <p className="oc-panel-note">{L.saveNeedsWallet}</p>}
    <div className="oc-code" dir="ltr">
      <div ref={gutter} className="oc-code-gutter" aria-hidden="true">{Array.from({ length: lines }, (_, i) => <span key={i}>{i + 1}</span>)}</div>
      <textarea spellCheck={false} autoCapitalize="off" autoComplete="off" aria-label={L.pine} value={draft.source} maxLength={MAX_SOURCE}
        onChange={e => edit({ source: e.target.value })} onKeyDown={onKey}
        onScroll={e => { if (gutter.current) gutter.current.scrollTop = e.currentTarget.scrollTop }} />
    </div>
    <div className="oc-pine-actions">
      <button type="button" className="oc-btn" onClick={unrun}>{L.removeFromChart}</button>
      {known && <button type="button" className="oc-btn is-danger" onClick={remove}>{L.deleteScript}</button>}
    </div>
    <div className="oc-logs">
      <div className="oc-logs-head"><b>{L.logs}</b>{logs.length > 0 && <button type="button" className="oc-link" onClick={() => setLogs([])}>{L.clearLogs}</button>}</div>
      <ol role="log" aria-live="polite">
        {logs.map((l, i) => <li key={i} className={`is-${l.kind}`}><time dir="ltr">{new Date(l.at).toLocaleTimeString('en-GB')}</time><span dir="auto">{l.text}</span></li>)}
        <li ref={logEnd} aria-hidden="true" className="oc-logs-end" />
      </ol>
    </div>
  </div>
}
