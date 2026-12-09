import { intlLocale } from '../../i18n/locales'
import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { backendUrl, useSession } from "../../session/useOpenfundSession";
import { useTerminal } from "./TerminalContext";
import { money, route } from "./model";
import DirArrow from '../../ui/DirArrow'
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
        if (!r.ok) throw Error("Account directory unavailable");
        const d = await r.json();
        if (!ctrl.signal.aborted)
          setState({ key, accounts: d.accounts, error: "" });
      } catch (e) {
        if (!ctrl.signal.aborted)
          setState({ key, accounts: [], error: (e as Error).message });
      } finally {
        busy = false;
      }
    };
    void load();
    const timer = setInterval(load, 15000);
    addEventListener("of-trading-update", load);
    return () => {
      ctrl.abort();
      clearInterval(timer);
      removeEventListener("of-trading-update", load);
    };
  }, [key]);
  const visible = state.key === key ? state : { accounts: [], error: "" };
  /* Perpetual is inactive: its read-only Gains account view stays in the
     code but is never listed to the person. */
  return { ...visible, loaded: state.key === key, accounts: visible.accounts.filter(account => account.product === "prop") };
}
export function AccountPicker() {
  const { locale, product, context, t } = useTerminal(),
    { accounts } = useAccounts(),
    navigate = useNavigate();
  return (
    <label>
      {t("حساب", "Account")}{" "}
      <select className="uk-select"
        aria-label="Journal account"
        value={
          new URLSearchParams(location.search).get("view") === "all"
            ? "__all__"
            : context?.accountRef || ""
        }
        onChange={(e) => {
          const a = accounts.find((a) => a.id === e.target.value);
          if (e.target.value === "__all__")
            navigate(`/${locale}/${product}/journal?view=all`);
          else if (a)
            navigate(
              `/${locale}/${a.product}/journal?account=${encodeURIComponent(a.id)}`,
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
function statusLabel(status: string, t: (fa: string, en: string) => string) {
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
function statusTone(status: string) {
  return ["active", "started", "passed"].includes(status) ? "pos" : ["failed", "permanently_disabled", "liquidating", "expired"].includes(status) ? "neg" : "flat";
}
export function AccountCards({ compact = false, selectedId }: { compact?: boolean; selectedId?: string } = {}) {
  const { locale, t } = useTerminal(),
    { accounts, error } = useAccounts(),
    [params] = useSearchParams();
  return (
    <section aria-label="Unified accounts" className={compact ? "of-account-directory compact" : "of-account-directory"}>
      <div className="of-account-bar">
        <h2>{t("همهٔ حساب‌ها", "All trading accounts")}</h2>
        <span>
          {accounts.length} {t("حساب", "accounts")}
        </span>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="of-account-cards">
        {accounts.map((a) => (
          <Link
            data-account-id={a.id}
            className={`uk-card uk-card-default uk-card-body uk-card-hover of-panel of-account-card ${(selectedId || params.get("account")) === a.id ? "selected" : ""}`}
            key={a.id}
            to={`/${locale}/${a.product}/dashboard?account=${encodeURIComponent(a.id)}`}
          >
            <div className="of-account-card-heading">
              <span className="of-account-glyph" data-kind={a.type === "free_trial" || a.freeTrial ? "trial" : "challenge"} aria-hidden="true">
                <svg viewBox="0 0 16 16"><path d={a.type === "free_trial" || a.freeTrial
                  ? "M2 6h12v8H2zM1.5 6h13M8 6v8M8 6C6 2.5 3.5 3.5 5 5.5M8 6c2-3.5 4.5-2.5 3-.5"
                  : "M5 2.5h6v4a3 3 0 0 1-6 0zM5 3.5H2.5c0 2 1 3 2.6 3.2M11 3.5h2.5c0 2-1 3-2.6 3.2M8 9.5v2.5M5.5 13.5h5"} /></svg>
              </span>
              <h3>{a.name}</h3>
              <span className="uk-label of-tag of-account-status" data-tone={statusTone(a.status)}><i aria-hidden="true" />{statusLabel(a.status, t)}</span>
            </div>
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
            {a.unavailableReason && (
              <p className="of-muted">{a.unavailableReason}</p>
            )}
            <span className="of-card-action">
              {t("مشاهدهٔ حساب", "View account")} <DirArrow kind="external" />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
export function AccountLinks() {
  const { locale, product, t } = useTerminal();
  return (
    <nav className="of-tabs" aria-label="Account detail navigation">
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
        <Link key={id} to={route(locale, product, id)}>
          {t(fa, en)}
        </Link>
      ))}
    </nav>
  );
}
