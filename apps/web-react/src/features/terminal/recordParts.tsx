import { useTerminal } from "./TerminalContext";

import { signed, toneOf } from "./dashboardParts";

/* Shared parts of the Portfolio and Journal records: one look for a side, a
   status and an amount wherever a trade is listed. */
export function SideTag({ side }: { side: unknown }) {
  const { t } = useTerminal(), short = String(side).toLowerCase() === "short";
  return <span className="of-record-side" data-side={short ? "short" : "long"}>{short ? t("شورت", "Short") : t("لانگ", "Long")}</span>;
}

/** Position and order states of the trading schema, in the reader's language. */
export function RecordStatus({ status }: { status: string }) {
  const { t } = useTerminal();
  const known: Record<string, [string, string]> = {
    open: [t("باز", "Open"), "live"], pending: [t("در انتظار", "Pending"), "live"],
    closed: [t("بسته", "Closed"), "done"], filled: [t("انجام‌شده", "Filled"), "done"], cancelled: [t("لغوشده", "Cancelled"), "done"],
    liquidated: [t("لیکوئیدشده", "Liquidated"), "bad"], rejected: [t("ردشده", "Rejected"), "bad"],
  };
  const [label, tone] = known[status] || [status, "done"];
  return <span className="of-record-status" data-tone={tone}><i aria-hidden="true" />{label}</span>;
}

export function orderType(type: string, t: (fa: string, en: string) => string) {
  return type === "market" ? t("مارکت", "Market") : type === "limit" ? t("لیمیت", "Limit") : type === "stop" ? t("استاپ", "Stop") : type;
}

/** One performance breakdown: a bar per group, sized by its net result. */
export function BucketBars({ title, rows, unit }: { title: string; rows: { key: string; trades: number; netPnl: number }[]; unit: string }) {
  const { t } = useTerminal(), max = Math.max(1, ...rows.map((b) => Math.abs(b.netPnl)));
  return <section className="uk-card uk-card-default uk-card-body of-panel of-bucket">
    <h3>{title} <small>{unit}</small></h3>
    {!rows.length && <p className="of-muted">{t("داده‌ای برای نمودار موجود نیست.", "No chart data available.")}</p>}
    <ul>{rows.map((b) => <li key={b.key} data-tone={toneOf(b.netPnl)}>
      <span><bdi>{b.key === "long" ? t("لانگ", "Long") : b.key === "short" ? t("شورت", "Short") : b.key}</bdi> <small>{b.trades} {t("معامله", "trades")}</small></span>
      <b dir="ltr">{b.netPnl == null ? "—" : signed(b.netPnl)}</b>
      <i aria-hidden="true"><em style={{ inlineSize: `${(Math.abs(b.netPnl) / max) * 100}%` }} /></i>
    </li>)}</ul>
  </section>;
}
