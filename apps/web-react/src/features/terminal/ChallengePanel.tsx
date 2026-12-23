import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useSession } from "../../session/useOpenfundSession";
import { useTerminal } from "./TerminalContext";
import { money } from "./model";
import { accountTitle, useAccountOverview } from "./Accounts";
import { AccountHero, KpiRow, OpenPositions, shortDate, shortTime } from "./dashboardParts";
import { PerformanceSection } from "./EquityChart";
import { Objectives } from "./Objectives";

type T = (fa: string, en: string) => string;
/* every rule and event the evaluation engine records, in the reader's
   language; an unknown one gets a general sentence, never a raw code */
const ruleText = (rule: string, t: T) => ({
  daily_loss_breach: t("حد ضرر روزانه نقض شد", "Daily loss limit breached"),
  maximum_loss_breach: t("حد ضرر کل نقض شد", "Maximum loss limit breached"),
  trailing_loss_breach: t("حد ضرر کل نقض شد", "Maximum loss limit breached"),
  inactivity_breach: t("دورهٔ عدم فعالیت از حد مجاز گذشت", "Inactivity limit reached"),
  open_risk_breach: t("ریسک باز از حد مجاز گذشت", "Open risk limit breached"),
  trade_idea_breach: t("زیان یک ایدهٔ معاملاتی از حد مجاز گذشت", "Trade idea loss limit breached"),
  strike_breach: t("تعداد اخطارها به حد مجاز رسید", "Strike limit reached"),
  profitable_days_breach: t("حداقل روزهای سودده کامل نشد", "Minimum profitable days not met"),
  weekend_holding_breach: t("نگه‌داشتن پوزیشن در آخر هفته", "Position held over the weekend"),
  news_breach: t("معامله در بازهٔ ممنوع اخبار", "Trade inside a restricted news window"),
  time_limit: t("مهلت ارزیابی تمام شد", "The evaluation time limit ended"),
} as Record<string, string>)[rule] ?? t("یکی از قوانین حساب نقض شد", "An account rule was breached");
const eventText = (event: any, t: T) => ({
  trial_requested: t("درخواست تست رایگان", "Free Trial requested"),
  account_provisioned: t("حساب ساخته شد", "Account created"), tournament_account_provisioned: t("حساب ساخته شد", "Account created"),
  started: t("ارزیابی شروع شد", "Evaluation started"), tournament_started: t("ارزیابی شروع شد", "Evaluation started"),
  stage_passed: t("مرحله قبول شد", "Stage passed"), passed: t("ارزیابی قبول شد", "Evaluation passed"),
  violation: (event.detail?.violations?.length ? event.detail.violations : [{ rule: event.detail?.rule }]).map((v: any) => ruleText(v.rule, t)).join(" · "), failed: t("ارزیابی ناموفق شد", "Evaluation failed"),
  strike: t("یک اخطار ثبت شد", "A strike was recorded"),
  expired: t("مهلت ارزیابی تمام شد", "The evaluation time limit ended"), cancelled: t("ارزیابی لغو شد", "Evaluation cancelled"),
  admin_time_extended: t("مهلت تمدید شد", "Time limit extended"), funded_demo_activated: t("حساب فاندشده فعال شد", "Funded account activated"),
  reward_requested: t("درخواست پاداش ثبت شد", "Reward requested"), withdrawal_requested: t("درخواست پاداش ثبت شد", "Reward requested"),
} as Record<string, string>)[event.kind] ?? t("وضعیت حساب به‌روز شد", "Account status updated");

/** The dashboard of one challenge account: live rules-of-record metrics,
 *  lifecycle action (start), violations and event timeline. Every number
 *  comes from the backend's evaluation engine and ledger, never the UI. */
export function ChallengePanel({ challengeId, account }: { challengeId: string; account: any }) {
  const { locale, context, t } = useTerminal(), session = useSession();
  const [view, setView] = useState<any>(null), [error, setError] = useState(false), [startError, setStartError] = useState(false),
    [starting, setStarting] = useState(false);
  const url = `${(window as any).__ofBackendUrl || ""}/challenges/${challengeId}`;
  /* the record is read again as soon as a position opens or closes, or the evaluation ends */
  const overview = useAccountOverview(account, 30000, `${view?.status}:${(context?.state?.positions || []).map((p: any) => p.id).join()}`);
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await fetch(url, { credentials: "include" });
        if (!res.ok) throw new Error(String(res.status));
        const data = await res.json();
        if (active) { setView(data); setError(false); }
      } catch { if (active) setError(true); }
    };
    void load();
    const timer = setInterval(load, 10000);
    return () => { active = false; clearInterval(timer); };
  }, [url, session.user?.id]);

  const start = async () => {
    setStarting(true); setStartError(false);
    try {
      const res = await fetch(`${url}/start`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: "{}" });
      if (!res.ok) throw new Error(String(res.status));
    } catch { setStartError(true); }
    setStarting(false);
    try {
      const res = await fetch(url, { credentials: "include" });
      if (res.ok) setView(await res.json());
    } catch { /* the polling effect will retry */ }
  };

  const m = view?.metrics || {}, rules = view?.rules || {}, unit = account.currency || "USD", status = view?.status ?? account.status;
  /* the trading context refreshes faster than the evaluation while trading */
  const live = context?.state?.account?.status === "active" ? context.state.account : null;
  const base = Number(m.starting ?? view?.startingBalance ?? account.startingBalance) || null;
  const balance = live?.balance ?? m.balance ?? account.balance, realized = m.realizedProfit ?? null;
  const equity = live ? live.equity : m.equity ?? account.equity, open = live ? live.unrealized_pnl : overview.data?.account?.unrealizedPnl;
  const share = (value: unknown) => value == null || !base ? undefined : `${Number(value) > 0 ? "+" : ""}${money(Number(value) / base * 100)}%`;
  const facts: [string, string][] = [[t("اندازهٔ حساب", "Account size"), `\u2066${Number(view?.accountSizeUsd ?? account.startingBalance).toLocaleString("en-US")} ${unit}\u2069`]];
  if (rules.phases === 0) facts.push([t("مرحله", "Stage"), t("فاندشده", "Funded")]);
  else if (rules.phases) facts.push([t("مرحله", "Stage"), `\u2066${view.stage} / ${rules.phases}\u2069`]);
  if (view?.startedAt) facts.push([t("شروع", "Start"), shortDate(view.startedAt, locale)]);

  return <section className="of-challenge-panel" data-status={view?.status} aria-label={t("ارزیابی چالش", "Challenge evaluation")}>
    <AccountHero id={challengeId} name={accountTitle(account, locale, t)} trial={account.freeTrial} status={status} facts={facts}
      action={status === "created" ? <button type="button" className="uk-button uk-button-primary of-challenge-start" onClick={start} disabled={starting}>
        {starting ? t("در حال شروع…", "Starting…") : t("شروع چالش", "Start challenge")}</button>
        : status === "failed" || status === "expired" ? <Link className="uk-button uk-button-primary" to={`/${locale}/checkout`}>{t("خرید چلنج جدید", "Buy a new challenge")}</Link> : undefined} />
    {(error || startError) && <p role={startError || !view ? "alert" : "status"} className="uk-alert uk-alert-danger of-error">{startError ? t("درخواست انجام نشد.", "The request could not be completed.") : t("دریافت وضعیت ارزیابی ناموفق بود.", "Evaluation status could not be loaded.")}</p>}
    {view?.violations?.length ? <div role="alert" className="uk-alert uk-alert-danger of-error"><b>{t("نقض قوانین", "Rule violations")}</b>
      <ul>{view.violations.map((v: any, i: number) => <li key={i}>{ruleText(v.rule, t)}{v.detail?.equity && (v.detail.threshold ?? v.detail.floor) ? <> · {t("ارزش حساب", "Equity")} <bdi dir="ltr">{money(v.detail.equity)} {unit}</bdi> · {t("حد", "Limit")} <bdi dir="ltr">{money(v.detail.threshold ?? v.detail.floor)} {unit}</bdi></> : null}</li>)}</ul></div> : null}
    <KpiRow unit={unit} items={[
      { label: t("موجودی", "Balance"), value: balance }, { label: t("ارزش حساب", "Equity"), value: equity },
      { label: t("سود تحقق\u200cیافته", "Realized PnL"), value: realized, note: share(realized), signed: true },
      { label: t("سود باز", "Unrealized PnL"), value: open, note: share(open), signed: true },
    ]} />
    <div className="of-dash-split">
      <PerformanceSection overview={overview.data} failed={overview.failed} start={base} unit={unit}
        floor={m.trailing?.floor != null ? Number(m.trailing.floor) : m.maximum?.threshold != null ? Number(m.maximum.threshold) : null}
        target={base && m.target?.amount != null ? base + Number(m.target.amount) : null} />
      {view ? <Objectives view={view} unit={unit} /> : <section className="uk-card uk-card-default uk-card-body of-panel" aria-busy={!error}><h2>{t("اهداف معاملاتی", "Trading objectives")}</h2>
        {!error && <p role="status">{t("در حال دریافت وضعیت ارزیابی…", "Loading evaluation status…")}</p>}</section>}
    </div>
    <div className="of-dash-split">
      <OpenPositions unit={unit} />
      <section className="uk-card uk-card-default uk-card-body of-panel of-dash-events"><header className="of-dash-title"><h2>{t("تاریخچهٔ رویدادها", "Event history")}</h2></header>
        {view?.events?.length ? <ol tabIndex={0} aria-label={t("تاریخچهٔ رویدادها", "Event history")}>{[...view.events].reverse().sort((a: any, b: any) => +new Date(b.ts) - +new Date(a.ts)).map((e: any, i: number) => <li key={i}><span>{eventText(e, t)}</span><time dateTime={e.ts}>{shortTime(e.ts, locale)}</time></li>)}</ol>
          : <p className="of-dash-empty">{t("هنوز رکوردی ثبت نشده است.", "No records yet.")}</p>}
      </section>
    </div>
  </section>;
}
