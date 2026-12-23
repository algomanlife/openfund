import { useTerminal } from "./TerminalContext";
import { money } from "./model";
import { shortDate } from "./dashboardParts";

type State = "done" | "progress" | "ok" | "near" | "breached" | "waiting";
interface Objective { key: string; label: string; state: State; ratio: number | null; value: string; note?: string }
const num = (v: unknown) => v == null || !Number.isFinite(Number(v)) ? null : Number(v);

/** The trading objectives of the evaluation. Limits, thresholds and usage are
 *  the evaluation engine's figures; this only turns them into progress. */
export function Objectives({ view, unit }: { view: any; unit: string }) {
  const { t, locale } = useTerminal();
  const m = view.metrics || {}, rules = view.rules || {}, items: Objective[] = [];
  const running = view.status === "started", equity = num(m.equity), starting = num(m.starting ?? view.startingBalance);
  const broken = (names: string[]) => (view.violations || []).some((v: any) => names.includes(v.rule));
  const usage = (ratio: number | null, breached: boolean): State => breached ? "breached" : !running || ratio == null ? "waiting" : ratio >= 1 ? "breached" : ratio >= .8 ? "near" : "ok";
  const left = t("باقی‌مانده", "Remaining"), above = t("ارزش حساب باید بالاتر بماند از", "Equity must stay above");

  const target = num(m.target?.amount);
  if (target != null) {
    const gained = num(m.realizedProfit) ?? 0, ratio = Math.max(0, gained / (target || 1));
    items.push({ key: "target", label: t("هدف سود", "Profit target"), state: m.target.reached ? "done" : running ? "progress" : "waiting", ratio,
      value: `${money(gained)} / ${money(target)} ${unit}`,
      note: m.target.reached ? t("هدف سود محقق شده است.", "Profit target reached.") : `${left}: \u2066${money(Math.max(0, target - gained))} ${unit}\u2069` });
  }
  const dailyLimit = num(m.daily?.limit), dailyUsed = num(m.day?.dailyDrawdown);
  if (dailyLimit != null || rules.dailyLossPct) {
    const ratio = dailyLimit && dailyUsed != null && equity != null ? dailyUsed / dailyLimit : null;
    items.push({ key: "daily", label: t("حد ضرر روزانه", "Daily loss limit"), state: usage(ratio, broken(["daily_loss_breach"])), ratio,
      value: dailyLimit != null ? `${ratio == null ? "—" : money(dailyUsed)} / ${money(dailyLimit)} ${unit}` : `${rules.dailyLossPct}%`,
      note: m.daily?.threshold ? `${above} \u2066${money(m.daily.threshold)} ${unit}\u2069 · ${t("بازنشانی هر روز ساعت ۰۰:۰۰ (UTC+3)", "Resets daily at 00:00 (UTC+3)")}` : undefined });
  }
  const floor = num(m.trailing?.floor ?? m.maximum?.threshold), top = num(m.trailing?.peak) ?? starting;
  if (floor != null && top != null) {
    const limit = top - floor, used = equity == null ? null : Math.max(0, top - equity), ratio = used == null || limit <= 0 ? null : used / limit;
    items.push({ key: "maximum", label: t("حد ضرر کل", "Maximum loss"), state: usage(ratio, broken(["maximum_loss_breach", "trailing_loss_breach"])), ratio,
      value: `${used == null ? "—" : money(used)} / ${money(limit)} ${unit}`, note: `${above} \u2066${money(floor)} ${unit}\u2069` });
  }
  if (rules.minTradingDays > 0) {
    const days = num(m.tradingDays) ?? 0;
    items.push({ key: "days", label: t("روزهای معاملاتی", "Trading days"), state: days >= rules.minTradingDays ? "done" : running ? "progress" : "waiting", ratio: days / rules.minTradingDays,
      value: `${days} / ${rules.minTradingDays}`, note: `${t("حداقل روز معاملاتی", "min trading days")}: ${days}/${rules.minTradingDays}` });
  }
  if (view.expiresAt && view.startedAt) {
    const start = new Date(view.startedAt).getTime(), end = new Date(view.expiresAt).getTime(), ratio = Math.min(1, Math.max(0, (Date.now() - start) / (end - start || 1)));
    const days = Math.max(0, Math.ceil((end - Date.now()) / 86400000));
    const state = usage(ratio, broken(["time_limit"]) || view.status === "expired");
    items.push({ key: "time", label: t("مهلت", "Time limit"), state: state === "ok" ? "progress" : state, ratio,
      value: shortDate(end, locale), note: `${t("روزهای باقی‌مانده", "Days left")}: \u2066${days}\u2069` });
  }
  const badge: Record<State, [string, string]> = {
    done: [t("تکمیل‌شده", "Completed"), "uk-label-success"], progress: [t("در حال انجام", "In progress"), "uk-label-muted"], ok: [t("در مسیر", "On track"), "uk-label-muted"], near: [t("نزدیک به حد", "Near the limit"), "uk-label-warning"],
    breached: [t("نقض‌شده", "Breached"), "uk-label-danger"], waiting: [t("در دسترس نیست", "Unavailable"), "uk-label-muted"],
  };
  const waiting = view.status === "created" ? t("در انتظار شروع", "Not started") : badge.waiting[0];
  return <section className="uk-card uk-card-default uk-card-body of-panel of-dash-objectives">
    <header className="of-dash-title"><h2>{t("اهداف معاملاتی", "Trading objectives")}</h2></header>
    {m.reason === "stale_marks" && <p role="status" className="uk-alert uk-alert-warning">{t("قیمت تازه در دسترس نیست؛ حدهای ضرر پس از دریافت قیمت به‌روز می‌شوند.", "A fresh price is not available; the loss limits update when it returns.")}</p>}
    <ul>{items.map(item => <li key={item.key} data-objective={item.key} data-state={item.state}>
      <div><b>{item.label}</b>{(item.state !== "waiting" || running || view.status === "created") && <span className={`uk-label ${badge[item.state][1]}`}>{item.state === "waiting" ? waiting : badge[item.state][0]}</span>}</div>
      <progress className="uk-progress" max={100} value={Math.min(100, (item.ratio ?? 0) * 100)} aria-label={item.label} />
      <div><bdi dir={item.key === "time" ? undefined : "ltr"}>{item.value}</bdi>{item.ratio != null && item.key !== "time" && <bdi dir="ltr">{Math.round(item.ratio * 100)}%</bdi>}</div>
      {item.note && <small>{item.note}</small>}
    </li>)}</ul>
  </section>;
}
