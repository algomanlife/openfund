import { intlLocale, type AppLocale } from '../../i18n/locales'
import { planDisplayName } from '../../data/planNames'
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { backendUrl, useSession } from "../../session/useOpenfundSession";
import { useTerminal } from "./TerminalContext";
import { api, money, route } from "./model";
import DirArrow from '../../ui/DirArrow'
import { anchorMenu, detailsPopover, registerPopover } from "./popovers";
export function useAccounts() {
  const session = useSession(),
    [state, setState] = useState<{
      key: string;
      accounts: any[];
      error: string;
    }>({ key: "", accounts: [], error: "" });
  const key = `${session.user?.id}:${session.status}`;
  useEffect(() => {
    if (session.status !== "authenticated") return;
    const ctrl = new AbortController();
    let busy = false,
      last = 0;
    const load = async () => {
      if (busy || Date.now() - last < 1000) return;
      busy = true;
      last = Date.now();
      try {
        const r = await fetch(backendUrl() + "/accounts", {
          credentials: "include",
          signal: ctrl.signal,
        });
        if (!r.ok) throw Object.assign(Error("Account directory unavailable"), { status: r.status });
        const d = await r.json();
        if (!ctrl.signal.aborted)
          setState({ key, accounts: d.accounts, error: "" });
      } catch (e) {
        if (!ctrl.signal.aborted)
          /* one failed refresh must not hide the accounts: keep the last list of
             the same person, unless the server says the session is over */
          setState((prev) => ({ key, accounts: prev.key === key && (e as { status?: number }).status !== 401 ? prev.accounts : [], error: (e as Error).message }));
      } finally {
        busy = false;
      }
    };
    void load();
    const timer = setInterval(load, 15000);
    addEventListener("of-trading-update", load);
    addEventListener("of-accounts-reload", load);
    return () => {
      ctrl.abort();
      clearInterval(timer);
      removeEventListener("of-trading-update", load);
      removeEventListener("of-accounts-reload", load);
    };
  }, [key]);
  const visible = state.key === key ? state : { accounts: [], error: "" };
  /* Perpetual is inactive: its read-only Gains account view stays in the
     code but is never listed to the person. */
  return { ...visible, reload: () => dispatchEvent(new Event("of-accounts-reload")), loaded: state.key === key, accounts: visible.accounts.filter(account => account.product === "prop") };
}
export function AccountPicker() {
  const { locale, product, context, t } = useTerminal(),
    { accounts } = useAccounts(),
    navigate = useNavigate(),
    [params] = useSearchParams();
  /* the open Journal section stays open when the account changes */
  const section = params.get("section"),
    keep = section ? `&section=${encodeURIComponent(section)}` : "";
  return (
    <label className="of-records-account">
      <span>{t("حساب", "Account")}</span>
      <select className="uk-select"
        aria-label="Journal account"
        value={
          params.get("view") === "all"
            ? "__all__"
            : context?.accountRef || ""
        }
        onChange={(e) => {
          const a = accounts.find((a) => a.id === e.target.value);
          if (e.target.value === "__all__")
            navigate(`/${locale}/${product}/journal?view=all${keep}`);
          else if (a)
            navigate(
              `/${locale}/${a.product}/journal?account=${encodeURIComponent(a.id)}${keep}`,
            );
        }}
      >
        <option value="__all__">
          {t("همهٔ حساب‌ها · تفکیک‌شده", "All accounts · grouped")}
        </option>
        {accounts.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name} · {a.id.slice(0, 8)}
          </option>
        ))}
      </select>
    </label>
  );
}
/* account status in the reader's language, with a tone for the badge */
export function statusLabel(status: string, t: (fa: string, en: string) => string) {
  switch (status) {
    case "active": return t("فعال", "Active");
    case "started": return t("در حال ارزیابی", "In evaluation");
    case "created": return t("در انتظار شروع", "Not started");
    case "passed": return t("قبول‌شده", "Passed");
    case "failed": return t("ناموفق", "Failed");
    case "expired": return t("منقضی", "Expired");
    case "cancelled": return t("لغوشده", "Cancelled");
    case "suspended": return t("معلق", "Suspended");
    case "closed": return t("بسته", "Closed");
    case "liquidating": return t("در حال تسویه", "Liquidating");
    case "permanently_disabled": return t("غیرفعال دائمی", "Permanently disabled");
    case "read_only": return t("فقط خواندنی", "Read-only");
    default: return status.replaceAll("_", " ");
  }
}
/** why an account cannot trade, in the reader's language */
export function unavailableText(account: any, t: (fa: string, en: string) => string) {
  switch (account.unavailableCode) {
    case "challenge_not_started": return t("چالش آماده است. برای شروع ارزیابی آن را شروع کنید.", "Your challenge is ready. Start it to begin the evaluation.");
    case "challenge_closed": return `${statusLabel(account.status, t)} · ${t("معامله بسته است و تاریخچه در دسترس می‌ماند.", "Trading is closed; the history stays available.")}`;
    default: return "";
  }
}
export function statusTone(status: string) {
  return ["active", "started", "passed"].includes(status) ? "pos" : ["failed", "permanently_disabled", "liquidating", "expired"].includes(status) ? "neg" : "flat";
}
export function AccountCards({ compact = false, selectedId }: { compact?: boolean; selectedId?: string } = {}) {
  const { locale, t } = useTerminal(),
    { accounts, error } = useAccounts(),
    [params] = useSearchParams(), rail = useRef<HTMLDivElement>(null);
  /* on a phone the rail is one swipeable row: bring the selected account in */
  useEffect(() => {
    const row = rail.current, card = row?.querySelector<HTMLElement>(".selected");
    if (!compact || !row || !card || row.scrollWidth <= row.clientWidth) return;
    row.scrollLeft += card.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth - card.clientWidth) / 2;
  }, [compact, selectedId, accounts.length]);
  return (
    <section aria-label="Unified accounts" className={compact ? "of-account-directory compact" : "of-account-directory"}>
      <div className="of-account-bar">
        <h2>{t("همهٔ حساب‌ها", "All trading accounts")}</h2>
        <span>
          {accounts.length} {t("حساب", "accounts")}
        </span>
      </div>
      {error && <p role="alert">{t("دریافت فهرست حساب‌ها ناموفق بود. دوباره تلاش می‌شود.", "The account list could not be loaded. It is tried again automatically.")}</p>}
      <div className="of-account-cards" ref={rail}>
        {accounts.map((a) => (
          <Link
            data-account-id={a.id}
            className={`uk-card uk-card-default uk-card-body uk-card-hover of-panel of-account-card ${(selectedId || params.get("account")) === a.id ? "selected" : ""}`}
            key={a.id}
            aria-current={compact && (selectedId || params.get("account")) === a.id ? "true" : undefined}
            to={`/${locale}/${a.product}/dashboard?account=${encodeURIComponent(a.id)}`}
          >
            <div className="of-account-card-heading">
              <AccountGlyph account={a} />
              <h3 title={a.name}>{compact ? accountTitle(a, locale, t) : accountName(a.name, locale === "fa")}</h3>
              <span className="uk-label of-tag of-account-status" data-tone={statusTone(a.status)}><i aria-hidden="true" />{statusLabel(a.status, t)}</span>
            </div>
            {compact ? <AccountRailFigures account={a} /> : <>
            <bdi className="of-account-id" title={a.id}>{a.id.length > 14 ? `${a.id.slice(0, 8)}…${a.id.slice(-4)}` : a.id}</bdi>
            <div className="of-account-hero">
              <span>{t("موجودی", "Balance")}</span>
              <b dir="ltr">{a.balance == null ? "—" : money(a.balance)} <small>{a.balance == null ? "" : a.currency || ""}</small></b>
              {a.netPnl != null && <em dir="ltr" data-tone={Number(a.netPnl) > 0 ? "pos" : Number(a.netPnl) < 0 ? "neg" : "flat"}>
                {Number(a.netPnl) > 0 ? "+" : ""}{money(a.netPnl)}{a.profitPct != null ? ` · ${Number(a.profitPct) > 0 ? "+" : ""}${money(a.profitPct)}%` : ""}
              </em>}
            </div>
            <p>
              {a.type === "free_trial"
                ? t(
                    "۱۰۰٬۰۰۰ دلار مجازی · حساب شبیه‌سازی‌شده",
                    "100,000 virtual USD · simulated account",
                  )
                : a.freeTrial
                  ? t("تست رایگان ۱۴ روزه · رکورد چالش", "14-day Free Trial · challenge record")
                : a.type === "perpetual"
                  ? "Gains Network · Arbitrum"
                  : t("رکورد چالش", "Challenge record")}
            </p>
            <dl>
              {[
                ["Equity", a.equity],
                ["Open positions", a.openPositions],
                ["Starting size", a.startingBalance],
              ].map(([label, value]) => (
                <div key={String(label)}>
                  <dt>
                    {t(
                      (
                        {
                          Equity: "ارزش حساب",
                          "Open positions": "پوزیشن باز",
                          "Starting size": "سرمایهٔ اولیه",
                        } as any
                      )[label as string],
                      String(label),
                    )}
                  </dt>
                  <dd dir="ltr">
                    {value == null
                      ? "—"
                      : label === "Open positions"
                        ? String(value)
                        : money(value)}{" "}
                    {["Equity", "Starting size"].includes(String(label)) && value != null
                      ? a.currency || ""
                      : ""}
                  </dd>
                </div>
              ))}
            </dl>
            {a.lastActivity && (
              <small>
                {t("آخرین فعالیت", "Last activity")}:{" "}
                {new Date(a.lastActivity).toLocaleString(
                  intlLocale(locale),
                )}
              </small>
            )}
            <AccountInsight account={a} />
            {unavailableText(a, t) && (
              <p className="of-muted">{unavailableText(a, t)}</p>
            )}
            <span className="of-card-action">
              {t("مشاهدهٔ حساب", "View account")} <DirArrow kind="external" />
            </span>
            </>}
          </Link>
        ))}
      </div>
    </section>
  );
}
/* the dashboard rail lists an account in two lines (its value and the change
   since the start, both from equity); its full record is the
   dashboard itself (and the Accounts section of the Journal) */
function AccountRailFigures({ account: a }: { account: any }) {
  return (
    <div className="of-account-rail-figures">
      <bdi dir="ltr">{(a.equity ?? a.balance) == null ? "—" : `${money(a.equity ?? a.balance)} ${a.currency || ""}`}</bdi>
      {a.profitPct != null && <bdi dir="ltr" data-tone={Number(a.profitPct) > 0 ? "pos" : Number(a.profitPct) < 0 ? "neg" : "flat"}>
        {Number(a.profitPct) > 0 ? "+" : ""}{money(a.profitPct)}%
      </bdi>}
    </div>
  );
}
export function AccountLinks() {
  const { locale, product, t } = useTerminal();
  return (
    <nav className="of-tabs of-tabs-line" aria-label="Account detail navigation">
      {[
        ["dashboard", "خلاصه", "Overview"],
        ["trade", "ترمینال", "Trading Terminal"],
        [
          "portfolio",
          "پوزیشن‌ها، سفارش‌ها و تاریخچه",
          "Positions, Orders & History",
        ],
        ["journal", "ژورنال و تحلیل", "Journal & Analytics"],
      ].map(([id, fa, en]) => (
        <Link key={id} to={route(locale, product, id)} aria-current={id === "dashboard" ? "page" : undefined}>
          {t(fa, en)}
        </Link>
      ))}
    </nav>
  );
}

const TRIAL_GLYPH = "M2 6h12v8H2zM1.5 6h13M8 6v8M8 6C6 2.5 3.5 3.5 5 5.5M8 6c2-3.5 4.5-2.5 3-.5";
const CHALLENGE_GLYPH = "M5 2.5h6v4a3 3 0 0 1-6 0zM5 3.5H2.5c0 2 1 3 2.6 3.2M11 3.5h2.5c0 2-1 3-2.6 3.2M8 9.5v2.5M5.5 13.5h5";
export function AccountGlyph({ account }: { account: any }) {
  const trial = account?.type === "free_trial" || account?.freeTrial;
  return (
    <span className="of-account-glyph" data-kind={trial ? "trial" : "challenge"} aria-hidden="true">
      <svg viewBox="0 0 16 16"><path d={trial ? TRIAL_GLYPH : CHALLENGE_GLYPH} /></svg>
    </span>
  );
}
const balanceText = (a: any) => a?.balance == null ? "—" : `${money(a.balance)} ${a.currency || ""}`.trim();
/* plan names are stored as "fa — en"; the switch shows the reader's half */
export const accountName = (name: string, persian: boolean) => {
  const parts = String(name || "").split(" — ").map(part => part.trim());
  return parts.length === 2 && parts[0] && parts[1] ? parts[persian ? 0 : 1] : name;
};
/** the account's name in the reader's own language, in every locale */
export const accountTitle = (account: any, locale: AppLocale, t: (fa: string, en: string) => string) =>
  account?.freeTrial || account?.type === "free_trial" ? t("تست رایگان", "Free Trial") : planDisplayName(locale, account?.name);
export const shortId = (id: string) => id.length > 14 ? `${id.slice(0, 8)}…${id.slice(-4)}` : id;

/* The header's active-account switch (owner report on 0.14.0: the native
   select cut the name off and showed only a bare id). A <details> menu shares
   placement and outside-click / Escape dismissal with "More". Choosing an
   account only changes the ?account= query, as the select did. */
export function HeaderAccountSwitch({ accounts, selectedRef, signedIn, hrefFor, allHref, t, locale }: {
  accounts: any[];
  selectedRef?: string;
  signedIn: boolean;
  hrefFor: (id: string) => string;
  allHref: string;
  t: (fa: string, en: string) => string;
  locale: string;
}) {
  const persian = locale === "fa";
  const menu = useRef<HTMLDetailsElement>(null);
  const selected = accounts.find(a => a.id === selectedRef);
  const ready = signedIn && accounts.length > 0;
  useEffect(() => {
    const details = menu.current;
    if (!details) return;
    const place = () => {
      const list = details.querySelector<HTMLElement>(".of-account-switch-list");
      const trigger = details.querySelector("summary");
      if (!details.open || !list || !trigger) return;
      anchorMenu(trigger, list, getComputedStyle(details).direction === "rtl", 4);
    };
    const onToggle = () => { place(); requestAnimationFrame(place); };
    details.addEventListener("toggle", onToggle);
    window.addEventListener("resize", place);
    const release = registerPopover(detailsPopover(details));
    return () => { details.removeEventListener("toggle", onToggle); window.removeEventListener("resize", place); release(); };
  }, [ready]);
  const label = t("حساب فعال", "Active account");
  if (!ready)
    return (
      <div className="of-header-account" data-ready="false">
        <span className="of-account-switch-trigger" aria-disabled="true" title={label}>
          <span className="of-account-switch-name">{t("بدون حساب", "No account")}</span>
        </span>
      </div>
    );
  return (
    <details className="of-header-account" data-ready="true" ref={menu} onKeyDown={event => {
      if (event.key === "Escape") { event.currentTarget.open = false; event.currentTarget.querySelector("summary")?.focus(); }
    }}>
      <summary className="of-account-switch-trigger" aria-label={`${label}: ${selected ? accountName(selected.name, persian) : t("انتخاب نشده", "none selected")}`}>
        <AccountGlyph account={selected} />
        <span className="of-account-switch-text">
          <span className="of-account-switch-name">{selected ? accountName(selected.name, persian) : t("انتخاب حساب", "Choose account")}</span>
          {selected && <span className="of-account-switch-balance">
            {selected.balance == null ? statusLabel(selected.status, t) : <bdi dir="ltr">{balanceText(selected)}</bdi>}
          </span>}
        </span>
        <svg className="of-more-chevron" viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </summary>
      <div className="of-account-switch-list" role="menu" aria-label={label}>
        <div className="of-account-switch-head">{t("حساب‌های شما", "Your accounts")} <span>{accounts.length}</span></div>
        {accounts.map(a => (
          <Link key={a.id} role="menuitemradio" aria-checked={a.id === selectedRef} data-switch-account={a.id}
            className={a.id === selectedRef ? "of-account-switch-item selected" : "of-account-switch-item"}
            to={hrefFor(a.id)} onClick={() => { if (menu.current) menu.current.open = false; }}>
            <AccountGlyph account={a} />
            <span className="of-account-switch-text">
              <span className="of-account-switch-name" title={a.name}>{accountName(a.name, persian)}</span>
              <bdi className="of-account-switch-id" dir="ltr" title={a.id}>{shortId(a.id)}</bdi>
            </span>
            <span className="of-account-switch-side">
              {a.balance != null && <span className="of-account-switch-balance"><bdi dir="ltr">{balanceText(a)}</bdi></span>}
              <span className="uk-label of-tag of-account-status" data-tone={statusTone(a.status)}><i aria-hidden="true" />{statusLabel(a.status, t)}</span>
            </span>
          </Link>
        ))}
        <Link className="of-account-switch-all" to={allHref} onClick={() => { if (menu.current) menu.current.open = false; }}>
          {t("مدیریت همهٔ حساب‌ها", "Manage all accounts")}
        </Link>
      </div>
    </details>
  );
}

/* ---- account insight (owner request 2026-12-11) --------------------------
   The full account cards (the Accounts section) add the account's own
   record: its balance line from the ledger, trades, win rate, the deepest
   realized drawdown, trading days and, for a challenge, its stage and the
   days left. Every figure comes from the account's /overview; nothing is
   estimated, and a figure the record does not have yet shows a dash. */
export function useAccountOverview(account: any, refreshMs = 0, revision = "") {
  const { product } = useTerminal();
  const [state, setState] = useState<{ id: string; data: any; failed: boolean }>({ id: "", data: null, failed: false });
  const id = account?.id, scoped = account?.product === "prop" && !!(account?.type === "free_trial" || account?.tradingAccountId);
  useEffect(() => {
    if (!id || !scoped) return;
    const ctrl = new AbortController();
    /* a failed refresh keeps the last record of the same account */
    const load = () => api(product, "/overview", { signal: ctrl.signal }, id)
      .then(data => { if (!ctrl.signal.aborted) setState({ id, data, failed: false }); })
      .catch(() => { if (!ctrl.signal.aborted) setState(prev => ({ id, data: prev.id === id ? prev.data : null, failed: true })); });
    void load();
    const timer = refreshMs ? setInterval(load, refreshMs) : undefined;
    return () => { ctrl.abort(); clearInterval(timer); };
  }, [product, id, scoped, refreshMs, revision]);
  return state.id === id ? state : { id, data: null, failed: false };
}

function Sparkline({ points, start }: { points: number[]; start: number | null }) {
  const W = 240, H = 56, pad = 4;
  /* one point (the opening balance) or none draws the flat starting line */
  const values = points.length > 1 ? points : points.length === 1 ? [start ?? points[0], points[0]] : start != null ? [start, start] : [];
  if (values.length < 2) return <div className="of-account-spark is-empty" aria-hidden="true" />;
  const all = start != null ? [...values, start] : values;
  /* a flat record sits mid-height, not on the floor */
  const flat = Math.max(...all) === Math.min(...all), pad2 = Math.abs(all[0]) * .01 || 1;
  const lo = Math.min(...all) - (flat ? pad2 : 0), hi = Math.max(...all) + (flat ? pad2 : 0), span = hi - lo;
  const x = (i: number) => pad + (i / (values.length - 1)) * (W - pad * 2);
  const y = (v: number) => H - pad - ((v - lo) / span) * (H - pad * 2);
  const line = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  const last = values[values.length - 1], tone = start == null || last >= start ? "pos" : "neg";
  return (
    <svg className="of-account-spark" data-tone={tone} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
      {start != null && <line x1={pad} x2={W - pad} y1={y(start)} y2={y(start)} className="of-account-spark-base" />}
      <path d={`${line} L${x(values.length - 1).toFixed(1)} ${H} L${x(0).toFixed(1)} ${H} Z`} className="of-account-spark-fill" />
      <path d={line} className="of-account-spark-line" pathLength={1} />
    </svg>
  );
}

function AccountInsight({ account }: { account: any }) {
  const { t, locale } = useTerminal();
  const { data, failed } = useAccountOverview(account);
  const start = account.startingBalance != null ? Number(account.startingBalance) : data?.account?.initialBalance ?? null;
  const points = (data?.balanceCurve || []).map((p: any) => Number(p.cumNetPnl)).filter(Number.isFinite);
  const m = data?.metrics, dd = data?.drawdown;
  const daysLeft = account.expiresAt ? Math.max(0, Math.ceil((new Date(account.expiresAt).getTime() - Date.now()) / 86400000)) : null;
  const num = (v: unknown, digits = 0) => v == null || !Number.isFinite(Number(v)) ? "—" : new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: digits }).format(Number(v));
  const pct = (v: unknown) => v == null || !Number.isFinite(Number(v)) ? "—" : `${num(Number(v) * 100, 1)}%`;
  const facts: [string, string][] = [
    [t("معاملات", "Trades"), num(m?.trades ?? data?.account?.totalTrades)],
    [t("نرخ برد", "Win rate"), m?.trades ? pct(m?.winRate) : "—"],
    [t("بیشترین افت", "Max drawdown"), dd?.maxDrawdownPct != null ? pct(dd.maxDrawdownPct) : "—"],
    [t("روزهای معاملاتی", "Trading days"), data ? num((data.daily || []).length) : "—"],
  ];
  if (account.type === "challenge" && account.phases) facts.push([t("مرحله", "Stage"), `${num(account.stage || 1)} / ${num(account.phases)}`]);
  if (daysLeft != null) facts.push([t("روزهای باقی‌مانده", "Days left"), num(daysLeft)]);
  return (
    <div className="of-account-insight" aria-busy={!data && !failed}>
      <div className="of-account-chart">
        <span>{t("مسیر موجودی", "Balance path")}</span>
        <Sparkline points={points} start={start} />
        {data && points.length < 2 && <small>{t("هنوز معامله‌ای بسته نشده است.", "No closed trade yet.")}</small>}
      </div>
      <ul className="of-account-facts">
        {facts.map(([label, value]) => <li key={label}><span>{label}</span><b><bdi dir="ltr">{value}</bdi></b></li>)}
      </ul>
    </div>
  );
}
