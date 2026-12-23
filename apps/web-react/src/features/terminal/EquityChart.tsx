import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { useTerminal } from "./TerminalContext";
import { money } from "./model";
import { shortDate, shortTime } from "./dashboardParts";

type Point = { t: number; v: number };
const HEIGHT = 250, PAD = { top: 14, right: 14, bottom: 26, left: 64 };
const read = (rows: any[] | undefined): Point[] => (rows || [])
  .map(row => ({ t: new Date(row.t).getTime(), v: Number(row.cumNetPnl) }))
  .filter(point => Number.isFinite(point.t) && Number.isFinite(point.v))
  .sort((a, b) => a.t - b.t);
/* the last known value at a time; a balance only changes at a ledger event */
const at = (points: Point[], time: number) => { let found: Point | undefined; for (const point of points) { if (point.t > time) break; found = point; } return found; };
/* equity is sampled every minute: keep each bucket's low and high, in order,
   so a long record stays quick to draw without hiding a spike */
function thin(points: Point[], buckets = 300): Point[] {
  if (points.length <= buckets * 2) return points;
  const size = points.length / buckets, out: Point[] = [];
  for (let i = 0; i < buckets; i++) {
    const part = points.slice(Math.floor(i * size), Math.floor((i + 1) * size));
    const low = part.reduce((a, b) => b.v < a.v ? b : a), high = part.reduce((a, b) => b.v > a.v ? b : a);
    out.push(...(low === high ? [low] : [low, high].sort((a, b) => a.t - b.t)));
  }
  if (out[out.length - 1] !== points[points.length - 1]) out.push(points[points.length - 1]);
  return out;
}
function ticks(lo: number, hi: number) {
  const raw = (hi - lo) / 4, power = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].find(n => n * power >= raw)! * power;
  const out: number[] = []; for (let n = Math.ceil(lo / step) * step; n <= hi; n += step) out.push(n); return out;
}

/** The account's recorded balance (ledger) and equity samples on one axis.
 *  Nothing is interpolated: the balance is a step line between ledger rows. */
export function EquityChart({ balance, equity, start, floor, target, unit }: {
  balance?: any[]; equity?: any[]; start: number | null; floor?: number | null; target?: number | null; unit: string;
}) {
  const { t, locale } = useTerminal();
  const box = useRef<HTMLDivElement>(null), [width, setWidth] = useState(640);
  const [hover, setHover] = useState<number | null>(null), [limits, setLimits] = useState(false);
  useEffect(() => {
    if (!box.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(260, Math.round(entry.contentRect.width))));
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);
  const { balances, equities, times } = useMemo(() => {
    const balances = read(balance), samples = thin(read(equity)), equities = samples.length > 1 ? samples : [];
    return { balances, equities, times: [...new Set([...balances, ...equities].map(point => point.t))].sort((a, b) => a - b) };
  }, [balance, equity]);
  const drawable = times.length > 1;
  const lines = [
    ...(start != null ? [{ key: "start", v: start, label: t("سرمایهٔ اولیه", "Starting size") }] : []),
    ...(limits && floor != null ? [{ key: "floor", v: floor, label: t("حد ضرر کل", "Maximum loss") }] : []),
    ...(limits && target != null ? [{ key: "target", v: target, label: t("هدف سود", "Profit target") }] : []),
  ];
  const values = [...balances, ...equities].map(point => point.v).concat(lines.map(line => line.v));
  let lo = Math.min(...values), hi = Math.max(...values);
  const margin = hi > lo ? (hi - lo) * .1 : Math.abs(hi) * .01 || 1;
  lo -= margin; hi += margin;
  const from = times[0], to = times[times.length - 1], right = width - PAD.right, bottom = HEIGHT - PAD.bottom;
  const x = (time: number) => PAD.left + (time - from) / (to - from || 1) * (right - PAD.left);
  const y = (value: number) => bottom - (value - lo) / (hi - lo) * (bottom - PAD.top);
  const step = (points: Point[]) => points.map((p, i) => i ? `H${x(p.t).toFixed(1)}V${y(p.v).toFixed(1)}` : `M${x(p.t).toFixed(1)} ${y(p.v).toFixed(1)}`).join("") + (points.length ? `H${right}` : "");
  const line = (points: Point[]) => points.map((p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(1)} ${y(p.v).toFixed(1)}`).join("");
  const move = (event: PointerEvent<SVGSVGElement>) => {
    const px = event.clientX - event.currentTarget.getBoundingClientRect().left;
    let best = 0; times.forEach((time, i) => { if (Math.abs(x(time) - px) < Math.abs(x(times[best]) - px)) best = i; }); setHover(best);
  };
  const keys = (event: KeyboardEvent) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    setHover(now => Math.min(times.length - 1, Math.max(0, (now ?? times.length - 1) + (event.key === "ArrowRight" ? 1 : -1))));
  };
  const active = drawable && hover != null && times[hover] != null ? times[hover] : null;
  const shown = active == null ? [] : [
    { key: "balance", label: t("موجودی", "Balance"), point: at(balances, active) },
    { key: "equity", label: t("ارزش حساب", "Equity"), point: at(equities, active) },
  ].filter(row => row.point);
  const sameDay = drawable && to - from < 172800000, count = width < 480 ? 3 : 5;
  return <div className="of-dash-chart">
    <div className="of-dash-chart-head">
      <ul className="of-dash-legend">
        <li data-series="balance">{t("موجودی", "Balance")}</li>
        {equities.length > 0 && <li data-series="equity">{t("ارزش حساب", "Equity")}</li>}
      </ul>
      {(floor != null || target != null) && drawable && <button type="button" className="uk-button uk-button-default uk-button-small" aria-pressed={limits} onClick={() => setLimits(!limits)}>{limits ? t("پنهان کردن حدها", "Hide limits") : t("نمایش حدها", "Show limits")}</button>}
    </div>
    <div className="of-dash-plot" ref={box} dir="ltr">
      {drawable ? <>
        <svg width={width} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`} role="img" tabIndex={0} aria-label={`${t("مسیر موجودی", "Balance path")} · ${money(balances[balances.length - 1]?.v)} ${unit}`}
          onPointerMove={move} onPointerDown={move} onPointerLeave={() => setHover(null)} onKeyDown={keys} onBlur={() => setHover(null)}>
          {ticks(lo, hi).map(n => <g key={n}><line className="of-dash-grid-line" x1={PAD.left} x2={right} y1={y(n)} y2={y(n)} /><text x={PAD.left - 8} y={y(n) + 4} textAnchor="end">{n.toLocaleString("en-US", { maximumFractionDigits: 2 })}</text></g>)}
          {Array.from({ length: count }, (_, i) => from + (to - from) * i / (count - 1)).map((time, i) => <text key={i} x={x(time)} y={HEIGHT - 6} textAnchor={i === 0 ? "start" : i === count - 1 ? "end" : "middle"}>
            {new Date(time).toLocaleString("en-GB", sameDay ? { hour: "2-digit", minute: "2-digit" } : { month: "short", day: "numeric" })}</text>)}
          {lines.map(item => <g key={item.key} data-line={item.key}><line className="of-dash-ref-line" x1={PAD.left} x2={right} y1={y(item.v)} y2={y(item.v)} />
            <text x={right} y={y(item.v) + (item.key === "target" ? 14 : -6)} textAnchor="end">{item.label}</text></g>)}
          <path className="of-dash-line" data-series="balance" d={step(balances)} />
          {equities.length > 0 && <path className="of-dash-line" data-series="equity" d={line(equities)} />}
          {active != null && <line className="of-dash-cross" x1={x(active)} x2={x(active)} y1={PAD.top} y2={bottom} />}
          {shown.map(row => <circle key={row.key} className="of-dash-dot" data-series={row.key} cx={x(active!)} cy={y(row.point!.v)} r="4.5" />)}
        </svg>
        {active != null && <div className="of-dash-tip" role="status" style={{ insetInlineStart: Math.min(Math.max(x(active) + (x(active) > width / 2 ? -190 : 14), 0), width - 176) }}>
          <span>{shortTime(active, locale)}</span>
          {shown.map(row => <div key={row.key} data-series={row.key}><span>{row.label}</span><b>{money(row.point!.v)}</b></div>)}
        </div>}
      </> : <p className="of-dash-empty" dir="auto">{t("هنوز معامله‌ای بسته نشده است.", "No closed trade yet.")}</p>}
    </div>
    {drawable && <details className="of-dash-data"><summary>{t("نمایش جدول داده", "Show data table")}</summary>
      <div className="of-dash-scroll" tabIndex={0} role="region" aria-label={t("مسیر موجودی", "Balance path")}><table className="uk-table uk-table-divider uk-table-small">
        <thead><tr><th>{t("زمان", "Time")}</th><th>{t("موجودی", "Balance")}</th></tr></thead>
        <tbody>{balances.slice(-50).reverse().map((p, i) => <tr key={i}><td><bdi>{shortDate(p.t, locale)}</bdi></td><td><bdi dir="ltr">{money(p.v)} {unit}</bdi></td></tr>)}</tbody></table></div>
    </details>}
  </div>;
}

/** Chart plus the account's own closed-trade record, all from /overview. */
export function PerformanceSection({ overview, failed, start, floor, target, unit }: { overview: any; failed: boolean; start: number | null; floor?: number | null; target?: number | null; unit: string }) {
  const { t } = useTerminal();
  const m = overview?.metrics, traded = m?.closedTrades > 0;
  const pct = (v: unknown) => v == null ? "—" : `${(Number(v) * 100).toFixed(1)}%`;
  const facts: [string, string][] = [
    [t("معاملات بسته", "Closed trades"), overview ? String(m?.closedTrades ?? 0) : "—"],
    [t("نرخ برد", "Win rate"), traded ? pct(m.winRate) : "—"],
    [t("ضریب سود", "Profit factor"), !traded ? "—" : m.profitFactorIsInfinite ? "∞" : money(m.profitFactor)],
    [t("میانگین سود", "Average win"), traded ? money(m.avgWin) : "—"],
    [t("میانگین زیان", "Average loss"), traded ? money(m.avgLoss) : "—"],
    [t("بیشترین افت", "Max drawdown"), traded ? pct(overview.drawdown?.maxDrawdownPct) : "—"],
  ];
  return <section className="uk-card uk-card-default uk-card-body of-panel of-dash-performance" aria-busy={!overview && !failed}>
    <header className="of-dash-title"><h2>{t("عملکرد", "Performance")}</h2></header>
    {failed && !overview ? <p role="alert" className="uk-alert uk-alert-danger of-error">{t("دریافت خلاصه ناموفق بود.", "Summary unavailable.")}</p>
      : !overview ? <div className="of-dashboard-skeleton" />
      : <EquityChart balance={overview.balanceCurve} equity={overview.observedEquityCurve} start={start} floor={floor} target={target} unit={unit} />}
    <dl className="of-dash-facts">{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd><bdi dir="ltr">{value}</bdi></dd></div>)}</dl>
  </section>;
}
