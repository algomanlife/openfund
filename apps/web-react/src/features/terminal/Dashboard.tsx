import { useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { JournalAnalytics } from "./JournalAnalytics";
import { AccountCards, accountTitle, statusLabel, useAccountOverview, useAccounts } from "./Accounts";
import { AccountHero, KpiRow, OpenPositions } from "./dashboardParts";
import { PerformanceSection } from "./EquityChart";
import { ChallengePanel } from "./ChallengePanel";
import { TrialActivation } from "./TrialActivation";
import { ChainRecords } from "./ChainRecords";
import { useSession } from "../../session/useOpenfundSession";
import { AccessGate } from "./TerminalShell";
import { useTerminal } from "./TerminalContext";
import { GainsSummary } from "./GainsPortfolio";
import { money } from "./model";
import DirArrow from '../../ui/DirArrow'
import "./dashboard.css";
import { Metric } from "./Metric";
export { Metric };
export function ProductDashboard() {
  const { product, locale, context, t, message } = useTerminal(), session = useSession();
  const [params, setParams] = useSearchParams(), directory = useAccounts();
  const selected = directory.accounts.find(account => account.id === (params.get("account") || context?.accountRef));
  const overview = useAccountOverview(selected?.type === "free_trial" ? selected : null, 30000);
  /* a trader with a running account lands on it: the first running Prop
     account is opened instead of an empty "choose an account" message */
  const firstRunning = directory.accounts.find(account => account.product === "prop" && !account.readOnly);
  useEffect(() => {
    if (product !== "prop" || !directory.loaded || directory.error || selected || !firstRunning || params.get("plan") || params.get("order")) return;
    const next = new URLSearchParams(params); next.set("account", firstRunning.id); setParams(next, { replace: true });
  }, [product, directory.loaded, directory.error, selected, firstRunning, params, setParams]);
  if (session.status !== "authenticated") return <AccessGate />;
  /* ADR 0062: no account is created at sign-in. A Prop trader without a
     running account (no Free Trial, no challenge in progress) is offered the
     Free Trial and the challenge checkout here. */
  /* until the account list answers, show its place instead of the account
     dashboard: a trader with no account saw the empty dashboard for a few
     seconds before the Free Trial and checkout offer replaced it */
  if (product === "prop" && !directory.loaded && !directory.error)
    return <div className="of-dashboard-workspace" aria-busy="true">
      <aside className="of-dashboard-accounts"><div className="of-dashboard-skeleton" /></aside>
      <div className="of-dashboard-content"><p role="status" className="uk-card uk-card-default uk-card-body of-panel of-dashboard-loading">
        <span className="uk-spinner" aria-hidden="true" />{t("در حال دریافت حساب‌ها…", "Loading your accounts…")}</p></div>
    </div>;
  const propAccounts = directory.accounts.filter(account => account.product === "prop");
  const running = propAccounts.some(account => !account.readOnly);
  /* the first list failed: the account type is unknown, so no dashboard is chosen */
  if (product === "prop" && directory.error && !propAccounts.length && !selected)
    return <div className="of-dashboard-workspace"><div className="of-dashboard-content">
      <div role="alert" className="uk-card uk-card-default uk-card-body of-panel">
        <p>{t("سرور اوپن‌فاند در دسترس نیست. اتصالت را بررسی کن و دوباره تلاش کن.", "The Openfund server is unreachable. Check your connection and try again.")}</p>
        <button type="button" className="uk-button uk-button-default" onClick={directory.reload}>{t("دوباره تلاش کن", "Try again")}</button>
      </div></div></div>;
  if (product === "prop" && directory.loaded && !selected) {
    return <div className="of-dashboard-workspace">
      {propAccounts.length > 0 && <aside className="of-dashboard-accounts"><AccountCards compact /><BuyChallengeCard /></aside>}
      <div className="of-dashboard-content">{running
        ? <p role="status" className="uk-card uk-card-default uk-card-body of-panel">{t("در حال دریافت حساب…", "Loading account…")}</p>
        : <TrialActivation />}</div>
    </div>;
  }
  const unit = context?.state?.account?.currency || selected?.currency || "USD";
  const a = overview.data?.account;
  return <div className="of-dashboard-workspace">
    <aside className="of-dashboard-accounts"><AccountCards compact selectedId={selected?.id} />{product === "prop" && <BuyChallengeCard />}</aside>
    <div className="of-dashboard-content">
      {selected?.type === "challenge" ? <>
        <ChallengePanel challengeId={selected.id} account={selected} />
        <ChainRecords challengeId={selected.id} />
      </> : product === "prop" ? <>
        <AccountHero id={selected?.id ?? context?.accountRef} name={selected ? accountTitle(selected, locale, t) : undefined} trial status={selected?.status} />
        {context?.state?.account?.status === "permanently_disabled" && <p role="status" className="uk-alert uk-alert-danger of-error">{t("این حساب برای همیشه غیرفعال شده است. تاریخچه قابل مشاهده است.", "Permanently disabled. Historical records remain available in read-only mode.")}</p>}
        <KpiRow unit={unit} items={[
          { label: t('موجودی', 'Balance'), value: a?.balance }, { label: t('ارزش حساب', 'Equity'), value: a?.equity },
          { label: t('سود تحقق\u200cیافته', 'Realized PnL'), value: a?.realizedPnl, signed: true }, { label: t('سود باز', 'Unrealized PnL'), value: a?.unrealizedPnl, signed: true },
        ]} />
        <div className="of-dash-split">
          <PerformanceSection overview={overview.data} failed={overview.failed} start={a?.initialBalance ?? null} unit={unit} />
          <section className="uk-card uk-card-default uk-card-body of-panel">
            <header className="of-dash-title"><h2>{t("وضعیت حساب و ریسک", "Account status & risk")}</h2></header>
            <dl className="of-dashboard-values">
              <div><dt>{t("وضعیت", "Status")}</dt><dd>{a?.status || selected?.status ? statusLabel(a?.status || selected?.status, t) : "—"}</dd></div>
              <div><dt>{t("مارجین مصرف‌شده", "Used margin")}</dt><dd dir="ltr">{money(a?.usedMargin)} {unit}</dd></div>
              <div><dt>{t("مارجین آزاد", "Free margin")}</dt><dd dir="ltr">{money(a?.freeMargin)} {unit}</dd></div>
              <div><dt>{t("افت روزانهٔ ثبت‌شده", "Observed daily drawdown")}</dt><dd dir="ltr">{money(context?.state?.account?.risk?.daily_drawdown)} {unit}</dd></div>
              <div><dt>{t("بیشترین افت ثبت‌شده", "Observed maximum drawdown")}</dt><dd dir="ltr">{money(context?.state?.account?.risk?.maximum_drawdown)} {unit}</dd></div>
              <div><dt>{t("چالش‌های ثبت‌شده", "Registered challenges")}</dt><dd>{session.challenges.length}</dd></div>
            </dl><p>{message("evaluation")}</p>
          </section>
        </div>
        <OpenPositions unit={unit} />
        <JournalAnalytics reports />
      </> : <>
        <AccountHero id={context?.accountRef} />
        <GainsSummary source />
        <div className="of-dashboard-grid">
          <section className="uk-card uk-card-default uk-card-body of-panel"><h2>{t("کیف پول", "Wallet")}</h2><p dir="ltr">{context?.wallet || session.user?.walletAddress}</p><p>Gains Network · Arbitrum One</p></section>
          <section className="uk-card uk-card-default uk-card-body of-panel" role="status"><h2>{t("وضعیت معاملات", "Trading status")}</h2><p>{t("اطلاعات حساب از Gains دریافت می‌شود؛ اجرای سفارش در اوپن‌فاند فعال نیست.", "Account records come from Gains; order execution in Openfund is not enabled.")}</p><p>{t("موجودی و سود خالص تأییدنشده نمایش داده نمی‌شوند.", "Unsupported balances and net PnL remain unavailable.")}</p></section>
        </div>
        <JournalAnalytics />
      </>}
    </div>
  </div>;
}
export function CapabilityPage() {
  const { message } = useTerminal();
  return (
    <div className="of-empty">
      <p>{message("unsupported")}</p>
    </div>
  );
}

/* a standing offer under the trader's accounts (owner request 2026-12-11):
   another challenge is one step away from the dashboard */
function BuyChallengeCard() {
  const { locale, t } = useTerminal();
  return <Link className="of-buy-challenge" to={`/${locale}/checkout`} data-cta="dashboard-buy-challenge">
    <span className="of-buy-challenge-icon" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="22" height="22"><path d="M8 4h8v4a4 4 0 0 1-8 0V4Z M8 6H5a3 3 0 0 0 3 3 M16 6h3a3 3 0 0 1-3 3 M12 12v4 M8.5 20h7 M10 16h4l.5 4h-5l.5-4Z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" /></svg>
    </span>
    <span className="of-buy-challenge-text">
      <b>{t("خرید چلنج جدید", "Buy a new challenge")}</b>
      <small>{t("اندازهٔ حساب و مدل ارزیابی را انتخاب کنید.", "Choose your account size and evaluation model.")}</small>
    </span>
    <DirArrow kind="forward" className="of-buy-challenge-arrow" />
  </Link>;
}
