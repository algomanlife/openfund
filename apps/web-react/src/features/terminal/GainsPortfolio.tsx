import { intlLocale } from '../../i18n/locales'
import { Curve, PnlCalendar } from "./Analytics";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useSession } from "../../session/useOpenfundSession";
import { useTerminal } from "./TerminalContext";
import { useResource, download, csvCell, route, routeQuery } from "./model";
import { Metric } from "./Metric";
import { arbiscanTx, feedSeverity, gainsFeedState, snapshotTime, type GainsResourceView } from "./gainsView";
import DirArrow from '../../ui/DirArrow'
// Native collateral can be fractional crypto; never round it to a false 0.00.
const nativeAmount = (value: unknown) =>
  value == null || !Number.isFinite(Number(value))
    ? "—"
    : Number(value).toLocaleString("en-US", { maximumFractionDigits: 10 });
/* counts are integers; an absent value stays "—" rather than 0 */
const count = (v: unknown) =>
  v == null || !Number.isFinite(Number(v)) ? "—" : String(Number(v));
/** Venue event code → words. An unknown code stays visible as it is. */
export function actionLabel(action: string, t: (fa: string, en: string) => string) {
  const [, change, how] = /^(TradeOpened|TradeClosed)(Market|Limit|Stop|TP|SL|LIQ)?$/.exec(action) || [];
  if (change) {
    if (how === "LIQ") return t("لیکویید شد", "Liquidated");
    const word = change === "TradeOpened" ? t("باز شد", "Opened") : t("بسته شد", "Closed"),
      reason = how === "Market" ? t("مارکت", "Market") : how === "Limit" ? t("لیمیت", "Limit") : how === "Stop" ? t("استاپ", "Stop")
        : how === "TP" ? t("حد سود", "Take profit") : how === "SL" ? t("حد ضرر", "Stop loss") : "";
    return reason ? `${word} · ${reason}` : word;
  }
  if (action === "PositionSizeIncrease") return t("افزایش حجم پوزیشن", "Position size increased");
  if (action === "PositionSizeDecrease") return t("کاهش حجم پوزیشن", "Position size reduced");
  return action;
}
export const sideLabel = (side: string, t: (fa: string, en: string) => string) =>
  side === "long" ? t("لانگ", "Long") : side === "short" ? t("شورت", "Short") : side;
/** Provider, network, read-only and freshness status for one Gains snapshot.
 * A snapshot kept after a failed refresh is labelled outdated with its time. */
export function GainsSourceBar({ resource }: { resource: GainsResourceView }) {
  const { locale, t } = useTerminal(),
    session = useSession(),
    state = gainsFeedState(session.status === "authenticated", resource),
    severity = feedSeverity(state),
    at = snapshotTime(resource.data);
  const label =
    state === "live" ? t("به‌روز", "Up to date")
    : state === "stale" ? t("دادهٔ منبع قدیمی است", "Source data is stale")
    : state === "inconsistent" ? t("زمان‌های منبع ناسازگار است", "Source timestamps are inconsistent")
    : state === "outdated" ? t("اتصال ناموفق؛ آخرین دادهٔ تأییدشده (قدیمی)", "Connection failed; showing last verified data (outdated)")
    : state === "unavailable" ? t("ارائه‌دهنده در دسترس نیست", "Provider unavailable")
    : state === "loading" ? t("در حال دریافت اطلاعات از Gains…", "Loading records from Gains…")
    : t("برای مشاهدهٔ حساب Gains وارد شوید.", "Sign in to view your Gains account.");
  return (
    <div className="of-source-bar" data-feed={state} data-severity={severity}>
      <span>{t("منبع", "Source")}: <bdi dir="ltr">Gains Network</bdi></span>
      <span>{t("شبکه", "Network")}: <bdi dir="ltr">Arbitrum One · 42161</bdi></span>
      <span className="uk-label of-readonly-badge">{t("فقط خواندنی", "Read-only")}</span>
      <span role={severity === "error" || state === "outdated" ? "alert" : "status"}>
        {label}
        {at && (
          <>
            {" · "}
            {t("آخرین دریافت", "Last fetched")}{" "}
            <time dateTime={at}>{new Date(at).toLocaleString(intlLocale(locale))}</time>
          </>
        )}
      </span>
    </div>
  );
}
/** Native Gains records retain their event/collateral semantics. We never
 * transform partial-close events into invented round trips or DAI balances. */
export function GainsSummary({ source = false }: { source?: boolean }) {
  const { t } = useTerminal(),
    session = useSession(),
    data = useResource(
      "perpetual",
      session.status === "authenticated" ? "/gains" : null,
      0, true,
    );
  if (data.error && !data.data)
    return (
      <p role="alert">
        {t(
          "دریافت اطلاعات حساب ناموفق بود.",
          "Account information could not be retrieved.",
        )}
      </p>
    );
  return (
    <>
    {source && <GainsSourceBar resource={data} />}
    <div className="of-metrics">
      <Metric
        label={t("پوزیشن باز", "Open positions")}
        format={count}
        value={data.data?.positions.length}
      />
      <Metric
        label={t("سفارش باز", "Open orders")}
        format={count}
        value={data.data?.orders.length}
      />
      <Metric
        label={t("تعداد معاملات", "Total trades")}
        format={count}
        value={data.data?.stats?.totalTrades}
      />
      <Metric
        label={t("نرخ برد · ٪", "Win rate · %")}
        value={data.data?.stats?.winRate}
      />
    </div>
    </>
  );
}
export default function GainsPortfolio() {
  const { locale, t, context } = useTerminal(),
    [tab, setTab] = useState("positions"),
    [query, setQuery] = useState({ market: "", from: "", to: "" }),
    [cursor, setCursor] = useState(""),
    [cursors, setCursors] = useState<string[]>([]),
    [revision, setRevision] = useState(0);
  const params = new URLSearchParams(
      Object.entries({ ...query, cursor }).filter(([, v]) => v),
    ),
    data = useResource("perpetual", `/gains?${params}`, revision, true);
  const s = data.data,
    /* one filtered list for the table, the empty message and the export;
       the history arrives filtered by the server */
    needle = query.market.trim().toLowerCase(),
    rows =
      tab === "history" || tab === "performance"
        ? s?.history
        : (tab === "positions" ? s?.positions : s?.orders)?.filter(
            (r: any) => r.market.toLowerCase().includes(needle),
          );
  const change = (k: string, v: string) => {
    setQuery((x) => ({ ...x, [k]: v }));
    setCursor("");
    setCursors([]);
  };
  if (tab === "performance")
    return (
      <>
        <div className="of-panel-back">
          <button type="button" className="uk-button uk-button-default uk-button-small" onClick={() => setTab("history")}>
            {t("بازگشت به پورتفولیو", "Back to portfolio")}
          </button>
        </div>
        <GainsAnalytics />
      </>
    );
  const exportRows = () => {
    const keys =
      tab === "history"
        ? [
            "key",
            "date",
            "market",
            "action",
            "side",
            "price",
            "pnl",
            "currency",
            "tx",
          ]
        : [
            "id",
            ...(tab === "orders" ? ["orderType"] : []),
            "market",
            "side",
            "margin",
            "currency",
            "leverage",
            "entry",
            "sl",
            "tp",
          ];
    download(
      `perpetual-${tab}.csv`,
      "\uFEFF" +
        [keys, ...(rows || []).map((r: any) => keys.map((k) => r[k]))]
          .map((r) => r.map(csvCell).join(","))
          .join("\r\n"),
      "text/csv;charset=utf-8",
    );
  };
  return (
    <>
      <div className="of-account-bar">
        <bdi dir="ltr">{context?.wallet}</bdi>
        <span dir="ltr">Arbitrum One</span>
        <button className="uk-button uk-button-default" onClick={() => setRevision((x) => x + 1)}>
          {t("به‌روزرسانی", "Refresh")}
        </button>
        <Link to={route(locale, "perpetual", "journal")}>
          {t("ژورنال معاملات", "Trade Journal")}
        </Link>
      </div>
      <GainsSourceBar resource={data} />
      <GainsSummary />
      <div className="of-tabs" role="tablist" aria-label={t("رکوردهای حساب Gains", "Gains account records")}>
        {[
          ["positions", "پوزیشن‌ها", "Positions"],
          ["orders", "سفارش‌ها", "Orders"],
          ["history", "تاریخچه", "History"],
          ["performance", "عملکرد", "Performance"],
        ].map(([id, fa, en]) => (
          <button
            key={id}
            id={`gains-tab-${id}`}
            role="tab"
            aria-selected={tab === id}
            aria-controls="gains-records"
            onClick={() => setTab(id)}
          >
            {t(fa, en)}
          </button>
        ))}
      </div>
      <div className="of-filters">
        <label>
          {t("جست‌وجوی نماد", "Search symbol")}
          <input className="uk-input"
            value={query.market}
            onChange={(e) => change("market", e.target.value)}
          />
        </label>
        {tab === "history" && (
          <>
            <label>
              {t("از تاریخ · UTC", "From · UTC")}
              <input className="uk-input"
                type="date"
                value={query.from}
                onChange={(e) => change("from", e.target.value)}
              />
            </label>
            <label>
              {t("تا تاریخ · UTC", "To · UTC")}
              <input className="uk-input"
                type="date"
                value={query.to}
                onChange={(e) => change("to", e.target.value)}
              />
            </label>
          </>
        )}
        <button className="uk-button uk-button-default" disabled={!rows?.length} onClick={exportRows}>
          {t("خروجی CSV", "Export CSV")}
        </button>
      </div>
      {data.loading && (
        <p role="status">
          {t("در حال دریافت اطلاعات…", "Loading account records…")}
        </p>
      )}
      {data.error && (
        <p className="uk-alert uk-alert-danger of-error" role="alert">
          {t(
            "دریافت اطلاعات ناموفق بود. دوباره تلاش کنید.",
            "Account records could not be retrieved. Please retry.",
          )}
        </p>
      )}
      <div className="of-table-scroll" id="gains-records" role="tabpanel" aria-labelledby={`gains-tab-${tab}`}>
        <table className="uk-table uk-table-divider uk-table-small uk-table-hover">
          <thead>
            <tr>
              {(tab === "history"
                ? [
                    "زمان|Time",
                    "نماد|Symbol",
                    "رویداد|Event",
                    "جهت|Side",
                    "قیمت|Price",
                    "سود/زیان|PnL",
                    "ارز وثیقه|Collateral currency",
                    "تراکنش|Transaction",
                  ]
                : [
                    ...(tab === "orders" ? ["نوع سفارش|Order type"] : []),
                    "نماد|Symbol",
                    "جهت|Side",
                    "وثیقه|Collateral",
                    "ارز وثیقه|Collateral currency",
                    "اهرم|Leverage",
                    "نقطه ورود|Entry Price",
                    "حد ضرر|Stop loss",
                    "حد سود|Take profit",
                  ]
              ).map((x) => (
                <th key={x}>{t(...(x.split("|") as [string, string]))}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows
              ?.map((r: any) => (
                <tr key={r.id || r.key}>
                  {tab === "history" ? (
                    <>
                      <td>
                        {new Date(r.date).toLocaleString(
                          intlLocale(locale),
                        )}
                      </td>
                      <td>{r.market}</td>
                      <td>{actionLabel(r.action, t)}</td>
                      <td>{sideLabel(r.side, t)}</td>
                      <td dir="ltr">{nativeAmount(r.price)}</td>
                      <td dir="ltr">
                        {r.action.startsWith("TradeClosed")
                          ? nativeAmount(r.pnl)
                          : "—"}
                      </td>
                      <td>{r.currency || "—"}</td>
                      <td>
                        {arbiscanTx(r.tx) ? (
                          <a
                            href={arbiscanTx(r.tx)!}
                            target="_blank"
                            rel="noreferrer noopener"
                            dir="ltr"
                          >
                            {r.tx.slice(0, 10)}… <DirArrow kind="external" />
                          </a>
                        ) : "—"}
                        {r.tx && <Link
                          to={routeQuery(route(locale, "perpetual", "journal"), { transaction: r.tx })}
                        >
                          {t("یادداشت", "Journal")}
                        </Link>}
                      </td>
                    </>
                  ) : (
                    <>
                      {tab === "orders" && (
                        <td>
                          {r.orderType === "limit" ? t("لیمیت", "Limit")
                            : r.orderType === "stop" ? t("استاپ", "Stop")
                            : "—"}
                        </td>
                      )}
                      <td>{r.market}</td>
                      <td>{sideLabel(r.side, t)}</td>
                      <td dir="ltr">{nativeAmount(r.margin)}</td>
                      <td>{r.currency}</td>
                      <td>{r.leverage}×</td>
                      <td dir="ltr">{nativeAmount(r.entry)}</td>
                      <td dir="ltr">
                        {r.sl != null && Number(r.sl) ? nativeAmount(r.sl) : "—"}
                      </td>
                      <td dir="ltr">
                        {r.tp != null && Number(r.tp) ? nativeAmount(r.tp) : "—"}
                      </td>
                    </>
                  )}
                </tr>
              ))}
          </tbody>
        </table>
        {!data.loading && !data.error && !rows?.length && (
          <p className="of-empty">
            {t("رکوردی برای نمایش وجود ندارد.", "No records to display.")}
          </p>
        )}
      </div>
      {tab === "history" && (
        <div className="of-pagination">
          <button className="uk-button uk-button-default"
            disabled={!cursors.length}
            onClick={() => {
              setCursor(cursors.at(-1) || "");
              setCursors((x) => x.slice(0, -1));
            }}
          >
            {t("قبلی", "Previous")}
          </button>
          {s?.pagination.warning && <span role="status">{t("صفحه بعد در دسترس نیست", "Next page unavailable")}</span>}
          <span>{cursors.length + 1}</span>
          <button className="uk-button uk-button-default"
            disabled={!s?.pagination.hasMore || !/^\d+$/.test(String(s.pagination.nextCursor)) ||
              [cursor, ...cursors].includes(String(s.pagination.nextCursor))}
            onClick={() => {
              setCursors((x) => [...x, cursor]);
              setCursor(String(s.pagination.nextCursor));
            }}
          >
            {t("بعدی", "Next")}
          </button>
        </div>
      )}
    </>
  );
}

/** Per-collateral event analytics over the retrieved history page. */
function historyDay(value: unknown) {
  // Older servers can still send epoch milliseconds or offset timestamps.
  if (typeof value === "string" && /^\d{4}-\d\d-\d\d(?:T.*(?:Z|[+-]\d\d:\d\d))?$/.test(value)) {
    const date = new Date(value.slice(0, 10));
    if (!Number.isFinite(+date) || date.toISOString().slice(0, 10) !== value.slice(0, 10)) return null;
    value = Date.parse(value);
  }
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1e12 || value > 253402300799999) return null;
  return new Date(value).toISOString().slice(0, 10);
}

export function GainsAnalytics() {
  const { locale, t } = useTerminal(),
    [selectedDate, setSelectedDate] = useState(""),
    [currency, setCurrency] = useState(""),
    [revision, setRevision] = useState(0),
    data = useResource("perpetual", "/gains", revision),
    s = data.data;
  const closing = (s?.history || []).filter(
      (e: any) => e.action.startsWith("TradeClosed") && e.pnl !== null && Number.isFinite(e.pnl),
    ),
    /* open on the collateral of the newest closing event, not on the venue's first one */
    latest = closing
      .filter((e: any) => historyDay(e.date) && s.collaterals?.some((c: any) => c.symbol === e.currency))
      .reduce((a: any, e: any) => (!a || new Date(e.date) > new Date(a.date) ? e : a), null),
    selected = currency || latest?.currency || s?.collaterals?.[0]?.symbol,
    closed = closing.filter((e: any) => e.currency === selected);
  const days = new Map<string, { netPnl: number; trades: number }>();
  for (const e of closed) {
    const day = historyDay(e.date);
    if (!day) continue;
    const totals = days.get(day) ?? { netPnl: 0, trades: 0 };
    totals.netPnl += e.pnl;
    totals.trades++;
    days.set(day, totals);
  }
  let cumulative = 0;
  const points = [...days]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, { netPnl: pnl }]) => ({ t: date, cumNetPnl: (cumulative += pnl) }));
  return (
    <section className="uk-card uk-card-default uk-card-body of-panel">
      <h2>
        {t("عملکرد رویدادهای خروج اخیر", "Recent closing-event performance")}
      </h2>
      <div className="of-filters">
        <label>
          {t("ارز وثیقه", "Collateral currency")}
          <select className="uk-select"
            aria-label={t("ارز وثیقه", "Collateral currency")}
            value={selected || ""}
            onChange={(e) => setCurrency(e.target.value)}
          >
            {s?.collaterals?.map((c: any) => (
              <option key={c.index}>{c.symbol}</option>
            ))}
          </select>
        </label>
        <button className="uk-button uk-button-default" onClick={() => setRevision((x) => x + 1)}>
          {t("به‌روزرسانی", "Refresh")}
        </button>
      </div>
      <p>
        {t("آخرین رویدادهای بازیابی‌شده", "Most recently retrieved events")}:{" "}
        {s?.history?.length ?? "—"} · {selected}
      </p>
      <Curve points={points} unit={selected} format={nativeAmount} />
      <PnlCalendar
        days={[...days].map(([date, totals]) => ({ date, ...totals }))}
        onDate={setSelectedDate}
        countLabel={["رویداد خروج", "closing events"]}
        format={nativeAmount}
      />
      {selectedDate && (
        <button className="uk-button uk-button-default" onClick={() => setSelectedDate("")}>
          {t("همهٔ تاریخ‌ها", "All dates")} · {selectedDate}
        </button>
      )}
      {data.loading && (
        <p role="status">{t("در حال دریافت اطلاعات…", "Loading…")}</p>
      )}
      {data.error && (
        <p role="alert">
          {t(
            "دریافت اطلاعات ناموفق بود.",
            "Could not retrieve account records.",
          )}
        </p>
      )}
      {[...days]
        .filter(([date]) => !selectedDate || date === selectedDate)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, { netPnl: pnl }]) => (
          <p key={date}>
            <time>
              {new Date(date + "T00:00:00Z").toLocaleDateString(
                intlLocale(locale),
                { timeZone: "UTC" },
              )}
            </time>{" "}
            ·{" "}
            <bdi>
              {nativeAmount(pnl)} {selected}
            </bdi>
          </p>
        ))}
      {!days.size && !data.loading && !data.error && (
        <p>
          {t(
            "رویداد خروجی در این ارز یافت نشد.",
            "No closing events found for this currency.",
          )}
        </p>
      )}
    </section>
  );
}
