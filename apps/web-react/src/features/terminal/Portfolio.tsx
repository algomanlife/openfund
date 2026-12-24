import { intlLocale } from '../../i18n/locales'
import { Curve, PnlCalendar } from "./Analytics";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { accountName, shortId } from "./Accounts";
import { useSession } from "../../session/useOpenfundSession";
import { AccessGate } from "./TerminalShell";
import { useTerminal } from "./TerminalContext";
import { api, csvCell, download, money, price, profitFactor, route, routeQuery, useResource } from "./model";
import { Metric } from "./Metric";
import GainsPortfolio from "./GainsPortfolio";
import DirArrow from '../../ui/DirArrow'
export default function ProductPortfolio() {
  const { product, locale, context, t, message, accounts } = useTerminal(),
    session = useSession(),
    [tab, setTab] = useState("positions"),
    [filter, setFilter] = useState({
      market: "",
      side: "",
      status: "",
      sort: "closed_desc",
      from: "",
      to: "",
    }),
    [page, setPage] = useState(0),
    [revision, setRevision] = useState(0),
    [detail, setDetail] = useState<any>(null),
    [draft, setDraft] = useState({ notes: "", tags: "" }),
    [actionError, setActionError] = useState(""),
    [busy, setBusy] = useState(false);
  const unit=context?.state?.account?.currency || 'USD';
  const signed = session.status === "authenticated",
    query = new URLSearchParams(
      Object.entries(filter).filter(([, v]) => v),
    ).toString(),
    q = `?${query}&limit=20&offset=${page * 20}`;
  const overview = useResource(
      product,
      signed && product === "prop"
        ? `/overview?${query}`
        : null,
      revision,
      true,
    ),
    history = useResource(
      product,
      signed && product === "prop" ? `/trades${q}` : null,
      revision,
    ),
    orders = useResource(
      product,
      signed && tab === "orders"
        ? `/orders?market=${encodeURIComponent(filter.market)}&from=${filter.from}&to=${filter.to}&limit=20&offset=${page * 20}`
        : null,
      revision,
    ),
    buckets = useResource(
      product,
      signed && product === "prop"
        ? `/buckets?${query}`
        : null,
      revision,
    );
  const change = (k: string, v: string) => {
    setFilter((x) => ({ ...x, [k]: v }));
    setPage(0);
    setDetail(null);
  };
  const where = useLocation(), go = useNavigate();
  const listed = (accounts || []).filter((a: any) => a.product === product);
  /* the scoped account is listed even before the directory answers */
  const choices = context?.accountRef && !listed.some((a: any) => a.id === context.accountRef)
    ? [...listed, { id: context.accountRef, name: context.accounts?.[0]?.type === "free_demo" ? t("حساب تمرینی", "Practice account") : context.accountRef }]
    : listed;
  if (!signed) return <AccessGate />;
  if (product === "perpetual") return <GainsPortfolio />;
  const data = overview.data,
    a = data?.account,
    m = data?.metrics,
    rows = history.data?.trades || [],
    total = tab === "orders" ? orders.data?.total : history.data?.total;
  const error = overview.error || history.error || orders.error || actionError;
  const open = async (id: string) => {
    setActionError("");
    try {
      const d = await api(product, `/trades/${id}`);
      setDetail(d);
      setDraft({ notes: d.note.notes, tags: d.note.tags.join(", ") });
    } catch (e) {
      setActionError((e as Error).message);
    }
  };
  /* these filters apply to every figure on the page, but their fields are only
     on some tabs: an active one is always visible and removable */
  const chips = [
    ["market", filter.market],
    ["side", filter.side === "long" ? t("لانگ", "Long") : filter.side === "short" ? t("شورت", "Short") : ""],
    ["status", filter.status === "open" ? t("پوزیشن‌های باز", "Open positions") : filter.status === "closed" ? t("پوزیشن‌های بسته", "Closed positions") : filter.status ? t("پوزیشن‌های لیکوئیدشده", "Liquidated positions") : ""],
    ["from", filter.from && `${t("از تاریخ · UTC", "From · UTC")} ${filter.from}`],
    ["to", filter.to && `${t("تا تاریخ · UTC", "To · UTC")} ${filter.to}`],
  ].filter(([, label]) => label);
  const exportCsv = async () => {
    setBusy(true);
    setActionError("");
    try {
      const all: any[] = [];
      let offset = 0,
        total = 0;
      do {
        const result = await api(
          product,
          `/trades?${query}&limit=100&offset=${offset}`,
        );
        all.push(...result.trades);
        total = result.total;
        offset += 100;
      } while (offset < total);
      const cols = [
        "ofPositionId",
        "symbol",
        "direction",
        "openedAt",
        "closedAt",
        "ofEntryPrice",
        "ofExitPrice",
        "netPnl",
        "fees",
        "ofStatus",
      ];
      download(
        `${product}-trades.csv`,
        "\uFEFF" +
          [cols, ...all.map((row) => cols.map((k) => row[k]))]
            .map((r) => r.map(csvCell).join(","))
            .join("\r\n"),
        "text/csv;charset=utf-8",
      );
    } catch (e) {
      setActionError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <div className="of-account-bar">
        <label>
          {t("حساب", "Account")}{" "}
          {/* every account of this product, by name; choosing one moves the
              whole terminal to it (?account=), as the header switch does */}
          <select className="uk-select"
            aria-label={t("انتخاب حساب", "Account selection")}
            value={context?.accountRef || ""}
            onChange={(event) => {
              const query = new URLSearchParams(where.search);
              query.set("account", event.target.value);
              query.delete("trade"); query.delete("transaction");
              setPage(0); setDetail(null);
              go(where.pathname + "?" + query);
            }}
          >
            {!context?.accountRef && <option value="">{t("انتخاب حساب", "Choose account")}</option>}
            {choices.map((a: any) => (
              <option key={a.id} value={a.id}>
                {accountName(a.name, locale === "fa")} · {shortId(a.id)}
              </option>
            ))}
          </select>
        </label>
        <button className="uk-button uk-button-default" onClick={() => setRevision((x) => x + 1)}>
          {t("به‌روزرسانی", "Refresh")}
        </button>
        <Link to={route(locale, product, "journal")}>
          {t("ژورنال معاملات", "Trade Journal")} <DirArrow kind="external" />
        </Link>
      </div>
      {error && (
        <p role="alert" className="uk-alert uk-alert-danger of-error">
          {t(
            "عملیات ناموفق بود؛ دوباره تلاش کنید.",
            "Request failed; please retry.",
          )}
        </p>
      )}
      {overview.loading && (
        <p role="status">{t("در حال بارگذاری…", "Loading…")}</p>
      )}
      {chips.length > 0 && (
        <div className="of-actions" role="group" aria-label={t("فیلترها", "Filters")}>
          {t("فیلترها", "Filters")}:{" "}
          {chips.map(([key, label]) => (
            <button key={key} type="button" className="uk-button uk-button-default" data-filter={key}
              aria-label={`${t("حذف فیلتر", "Remove filter")}: ${label}`} onClick={() => change(key, "")}>
              <bdi>{label}</bdi> ×
            </button>
          ))}
        </div>
      )}
      <div className="of-metrics">
        <Metric
          label={t('موجودی حساب', 'Account balance') + " · " + unit}
          value={a?.balance}
        />
        <Metric
          label={t('سود تحقق\u200cیافتهٔ حساب', 'Account realized PnL') + " · " + unit}
          value={a?.realizedPnl}
        />
        <Metric
          label={t('سود باز', 'Unrealized PnL') + " · " + unit}
          value={a?.unrealizedPnl}
        />
        <Metric
          label={t('مارجین مصرفی', 'Used margin') + " · " + unit}
          value={a?.usedMargin}
        />
      </div>
      <div className="of-tabs" role="tablist">
        {[
          ["positions", "پوزیشن‌ها", "Positions"],
          ["orders", "سفارش‌ها", "Orders"],
          ["performance", "عملکرد", "Performance"],
          ["calendar", "تقویم", "Calendar"],
        ].map(([id, fa, en]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => {
              setTab(id);
              setPage(0);
            }}
          >
            {t(fa, en)}
          </button>
        ))}
      </div>
      <div className="of-filters">
        <label>
          {t("از تاریخ · UTC", "From · UTC")}
          <input className="uk-input"
            type="date"
            value={filter.from}
            onChange={(e) => change("from", e.target.value)}
          />
        </label>
        <label>
          {t("تا تاریخ · UTC", "To · UTC")}
          <input className="uk-input"
            type="date"
            value={filter.to}
            onChange={(e) => change("to", e.target.value)}
          />
        </label>
        {["positions", "orders"].includes(tab) && (
          <label>
            {t("جست‌وجوی نماد", "Search symbol")}
            <input className="uk-input"
              type="search"
              value={filter.market}
              onChange={(e) => change("market", e.target.value)}
            />
          </label>
        )}
        {tab === "positions" && (
          <>
            <select className="uk-select"
              aria-label={t("جهت", "Direction")}
              value={filter.side}
              onChange={(e) => change("side", e.target.value)}
            >
              <option value="">{t("همهٔ جهت‌ها", "All directions")}</option>
              <option value="long">{t("لانگ", "Long")}</option>
              <option value="short">{t("شورت", "Short")}</option>
            </select>
            <select className="uk-select"
              aria-label={t("وضعیت", "Status")}
              value={filter.status}
              onChange={(e) => change("status", e.target.value)}
            >
              <option value="">{t("همهٔ وضعیت‌ها", "All statuses")}</option>
              <option value="open">{t("پوزیشن‌های باز", "Open positions")}</option>
              <option value="closed">{t("پوزیشن‌های بسته", "Closed positions")}</option>
              <option value="liquidated">{t("پوزیشن‌های لیکوئیدشده", "Liquidated positions")}</option>
            </select>
            <select className="uk-select"
              aria-label={t("مرتب‌سازی", "Sort")}
              value={filter.sort}
              onChange={(e) => change("sort", e.target.value)}
            >
              {[
                ["closed_desc", "جدیدترین", "Latest"],
                ["opened_asc", "قدیمی‌ترین", "Oldest"],
                ["pnl_desc", "بیشترین سود", "Highest PnL"],
                ["pnl_asc", "کمترین سود", "Lowest PnL"],
              ].map(([id, fa, en]) => (
                <option key={id} value={id}>
                  {t(fa, en)}
                </option>
              ))}
            </select>
            <button className="uk-button uk-button-default" disabled={busy} onClick={exportCsv}>
              {t("خروجی CSV", "Export CSV")}
            </button>
          </>
        )}
      </div>
      {tab === "positions" && (
        <div className="of-table-scroll">
          <table className="uk-table uk-table-divider uk-table-small uk-table-hover">
            <thead>
              <tr>
                {[
                  "نماد|Symbol",
                  "جهت|Side",
                  "باز شدن|Opened",
                  "بسته شدن|Closed",
                  "نقطه ورود|Entry Price",
                  "قیمت خروج|Exit",
                  "اهرم|Leverage",
                  `سود تحقق‌یافته · ${unit}|Realized PnL · ${unit}`,
                  `کارمزد · ${unit}|Fees · ${unit}`,
                  "وضعیت|Status",
                  "جزئیات|Details",
                ].map((s) => (
                  <th key={s}>{t(...(s.split("|") as [string, string]))}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r: any) => (
                <tr key={r.ofPositionId}>
                  <td>
                    <bdi>{r.symbol}</bdi>
                  </td>
                  <td>{r.direction}</td>
                  <td>
                    <time>
                      {new Date(r.openedAt).toLocaleString(
                        intlLocale(locale),
                      )}
                    </time>
                  </td>
                  <td>
                    {r.closedAt
                      ? new Date(r.closedAt).toLocaleString(
                          intlLocale(locale),
                        )
                      : "—"}
                  </td>
                  <td dir="ltr">{price(r.ofEntryPrice)}</td>
                  <td dir="ltr">{price(r.ofExitPrice)}</td>
                  <td>{r.ofLeverage}×</td>
                  <td dir="ltr">
                    {r.status === "open" ? "—" : money(r.netPnl)}
                  </td>
                  <td dir="ltr">{money(r.fees)}</td>
                  <td>{r.ofStatus}</td>
                  <td>
                    <button className="uk-button uk-button-default" onClick={() => open(r.ofPositionId)}>
                      {t("جزئیات و یادداشت", "Details & notes")}
                    </button>
                    <Link
                      to={routeQuery(route(locale, product, "journal"), { trade: r.ofPositionId })}
                    >
                      {t("ژورنال", "Journal")}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && !history.loading && (
            <p className="of-empty">
              {message("emptyTrades") ||
                t("معامله‌ای یافت نشد.", "No trades found.")}
            </p>
          )}
        </div>
      )}
      {tab === "orders" && (
        <div className="of-table-scroll">
          <table className="uk-table uk-table-divider uk-table-small uk-table-hover">
            <thead>
              <tr>
                {[
                  "نماد|Symbol",
                  "نوع|Type",
                  "جهت|Side",
                  "وضعیت|Status",
                  `مارجین · ${unit}|Margin · ${unit}`,
                  "اهرم|Leverage",
                  "زمان|Time",
                  "دلیل رد|Rejection reason",
                ].map((s) => (
                  <th key={s}>{t(...(s.split("|") as [string, string]))}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {orders.data?.orders.map((o: any) => (
                <tr key={o.id}>
                  <td>{o.market}</td>
                  <td>{o.order_type}</td>
                  <td>{o.side}</td>
                  <td>{o.status}</td>
                  <td dir="ltr">{money(o.margin)}</td>
                  <td>{o.leverage}×</td>
                  <td>
                    {new Date(o.created_at).toLocaleString(
                      intlLocale(locale),
                    )}
                  </td>
                  <td>{o.reject_reason || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {orders.data?.total === 0 && (
            <p className="of-empty">
              {t("سفارشی یافت نشد.", "No orders found.")}
            </p>
          )}
        </div>
      )}
      {["positions", "orders"].includes(tab) && (
        <div className="of-pagination">
          <button className="uk-button uk-button-default" disabled={page === 0} onClick={() => setPage((x) => x - 1)}>
            {t("قبلی", "Previous")}
          </button>
          <span>
            {page + 1} / {Math.max(1, Math.ceil((total || 0) / 20))} ·{" "}
            {total ?? "—"}
          </span>
          <button className="uk-button uk-button-default"
            disabled={(page + 1) * 20 >= (total || 0)}
            onClick={() => setPage((x) => x + 1)}
          >
            {t("بعدی", "Next")}
          </button>
        </div>
      )}
      {tab === "performance" && (
        <>
          <div className="of-metrics">
            <Metric
              label={t('سود دوره', 'Period PnL') + " · " + unit}
              value={m?.netPnl}
            />
            <Metric
              label={t("نرخ برد · ٪", "Win rate · %")}
              value={m?.winRate == null ? null : m.winRate * 100}
            />
            <Metric
              label={t("فاکتور سود", "Profit factor")}
              value={m}
              format={(v) => profitFactor(v as any)}
            />
            <Metric
              label={t('افت سرمایه', 'Drawdown') + " · " + unit}
              value={data?.drawdown?.maxDrawdown}
            />
          </div>
          <section className="uk-card uk-card-default uk-card-body of-panel">
            <h2>{t("امتیاز مزیت معاملاتی", "Edge Score")} <bdi>v{data?.edgeScore?.version || 2}</bdi></h2>
            <b dir="ltr">{money(data?.edgeScore?.score)} / 100</b>
            <div className="of-score-components">
              {Object.entries(data?.edgeScore?.components || {}).map(
                ([key, value]) => (
                  <div key={key}>
                    <span>{key}</span>
                    <meter
                      min={0}
                      max={100}
                      value={Number(value)}
                      aria-label={key}
                    />
                    <b>{money(value)}</b>
                  </div>
                ),
              )}
            </div>
          </section>
          <section className="uk-card uk-card-default uk-card-body of-panel">
            <h2>
              {t('منحنی سود تحقق\u200cیافته', 'Realized PnL curve') + " · " + unit}
            </h2>
            <p>{message("realizedCurve")}</p>
            <Curve points={data?.equityCurve || []} />
          </section>
          <div className="of-grid">
            {[
              "bySymbol",
              "byDirection",
              "byAssetClass",
              "byHour",
              "byWeekday",
              "byDuration",
              "byTag",
            ].map((k) => (
              <section className="uk-card uk-card-default uk-card-body of-panel" key={k}>
                <h3>
                  {k === "bySymbol"
                    ? t("نماد", "Symbol")
                    : k === "byDirection"
                      ? t("جهت", "Direction")
                      : k === "byAssetClass"
                        ? t("نوع دارایی", "Asset class")
                        : k === "byHour"
                          ? t("ساعت · UTC", "Hour · UTC")
                          : k === "byWeekday"
                            ? t("روز هفته · UTC", "Weekday · UTC")
                            : k === "byDuration"
                              ? t("مدت معامله", "Trade duration")
                              : t("تگ", "Tag")}
                </h3>
                {buckets.data?.[k].map((b: any) => (
                  <p key={b.key}>
                    <bdi>{b.key}</bdi> · {b.trades} ·{" "}
                    <bdi>{money(b.netPnl)} {unit}</bdi>
                  </p>
                ))}
              </section>
            ))}
          </div>
        </>
      )}
      {tab === "calendar" && (
        <PnlCalendar
          days={data?.daily || []}
          onDate={(date) => {
            setFilter((x) => ({ ...x, from: date, to: date }));
            setPage(0);
            setTab("positions");
          }}
        />
      )}
      {detail && (
        <div
          className="of-modal-backdrop"
          onKeyDown={(e) => {
            if (e.key === "Escape") setDetail(null);
            if (e.key === "Tab") {
              const focusable = Array.from(
                e.currentTarget.querySelectorAll<HTMLElement>(
                  "button,input,textarea,a[href]",
                ),
              ).filter((el) => !el.hasAttribute("disabled"));
              const first = focusable[0],
                last = focusable.at(-1);
              if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last?.focus();
              } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first?.focus();
              }
            }
          }}
        >
          <section
            className="of-modal"
            role="dialog"
            aria-modal="true"
            aria-label={t("جزئیات معامله", "Trade details")}
          >
            <button className="uk-button uk-button-default"
              aria-label={t("بستن", "Close")}
              autoFocus
              onClick={() => setDetail(null)}
            >
              {t("بستن", "Close")} ×
            </button>
            <h2>{detail.trade.symbol}</h2>
            <p dir="ltr">{detail.trade.ofPositionId}</p>
            <p>
              {t('سود تحقق\u200cیافته', 'Realized PnL') + " · " + unit}:{" "}
              <bdi>
                {detail.trade.status === "open"
                  ? "—"
                  : money(detail.trade.netPnl)}
              </bdi>
            </p>
            <p>
              {t("سفارش", "Order")}: <bdi>{detail.order?.id}</bdi> ·{" "}
              {detail.order?.type}
            </p>
            <div className="of-table-scroll">
              <table className="uk-table uk-table-divider uk-table-small uk-table-hover">
                <thead>
                  <tr>
                    <th>{t("رویداد", "Event")}</th>
                    <th>{unit}</th>
                    <th>{t("موجودی پس از رویداد", "Balance after")}</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.ledger.map((l: any, i: number) => (
                    <tr key={i}>
                      <td>{l.event}</td>
                      <td dir="ltr">{money(l.amount)}</td>
                      <td dir="ltr">{money(l.balanceAfter)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <label>
              {t("یادداشت خصوصی", "Private note")}
              <textarea className="uk-textarea"
                aria-label={t("یادداشت خصوصی", "Private note")}
                maxLength={4000}
                value={draft.notes}
                onChange={(e) =>
                  setDraft((x) => ({ ...x, notes: e.target.value }))
                }
              />
            </label>
            <label>
              {t("تگ‌ها با کاما", "Tags, comma separated")}
              <input className="uk-input"
                aria-label={t("تگ‌ها با کاما", "Tags, comma separated")}
                value={draft.tags}
                onChange={(e) =>
                  setDraft((x) => ({ ...x, tags: e.target.value }))
                }
              />
            </label>
            <button className="uk-button uk-button-default"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await api(product, "/notes", {
                    method: "PUT",
                    body: JSON.stringify({
                      tradeKey: detail.trade.key,
                      notes: draft.notes,
                      tags: draft.tags
                        .split(",")
                        .map((t) => t.trim())
                        .filter(Boolean),
                    }),
                  });
                  setDetail(null);
                } catch (e) {
                  setActionError((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              {t("ذخیرهٔ یادداشت", "Save note")}
            </button>
            {actionError && (
              <p role="alert">
                {t(
                  "ذخیره ناموفق بود. دوباره تلاش کنید.",
                  "Could not save. Please retry.",
                )}
              </p>
            )}
          </section>
        </div>
      )}
    </>
  );
}
