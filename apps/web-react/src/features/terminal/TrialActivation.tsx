import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { apiFetch } from "../../session/useOpenfundSession";
import { intlLocale, pickRecord } from "../../i18n/locales";
import { planDisplayName } from "../../data/planNames";
import { availabilityNote, reviewLabel } from "../purchase/availabilityCopy";
import { planAvailability } from "../purchase/availability";
import { useTerminal } from "./TerminalContext";
import "./trial-activation.css";

/* the public checkout, embedded (loaded only when a plan is chosen) */
const Checkout = lazy(() => import("../purchase/CheckoutPage"));

type TrialModel = "standard" | "one-phase";
interface ModelOffer { model: TrialModel; phases: number; phase1TargetPct: number | null; phase2TargetPct: number | null; dailyLossPct: number | null; maxTotalLossPct: number | null; drawdownMode: string; minTradingDays: number; daysPerPhase: number }
interface TrialResponse {
  offer: { accountSizesUsd: number[]; models: ModelOffer[]; daysPerPhase: number; cooldownHours: number } | null;
  eligibility: { eligible: boolean; reason: string | null; availableAt?: string; activeChallengeId?: string };
}
interface PlanRules { model?: string; phases?: number; phaseTargetsPct?: number[]; dailyLossPct?: number | null; maxTotalLossPct?: number | null; profitSplitPct?: number | null }
interface Plan { slug: string; name: string; names?: { en?: string | null; fa?: string | null } | null; accountSizesUsd: number[]; priceUsd: Record<string, number>; free: boolean; available?: boolean; rules?: PlanRules }
interface Catalog { plans: Plan[]; paymentsEnabled?: boolean }

/* the catalog's challenge model and the Free Trial model that mirrors it */
const trialModelOf = (plan: Plan): TrialModel | null =>
  plan.rules?.model === "standard" ? "standard" : plan.rules?.model === "one-step" || plan.rules?.model === "one-phase" ? "one-phase" : null;

/**
 * ADR 0062: what a signed-in Prop trader with no running account sees on the
 * dashboard. Each challenge in the server catalog is a product card with its
 * real price per account size; from a card the trader requests the 14-day
 * Free Trial of the same model or opens the embedded checkout for it. The
 * server decides eligibility (one running account, 72 hours after a trial
 * ends) and re-checks price and availability before any order.
 */
export function TrialActivation() {
  const { locale, t } = useTerminal(), navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState<TrialResponse | null>(null), [loadError, setLoadError] = useState(false);
  const [catalog, setCatalog] = useState<Catalog | null | undefined>(undefined);
  const [sizes, setSizes] = useState<Record<string, number>>({});
  const [trial, setTrial] = useState<{ model: TrialModel; size: number } | null>(null);
  const [pending, setPending] = useState(false), [done, setDone] = useState(false), [error, setError] = useState("");
  const checkoutRef = useRef<HTMLElement>(null), trialRef = useRef<HTMLElement>(null);
  const load = () => {
    setLoadError(false);
    void apiFetch("/trials").then(r => { if (r.ok) setData(r.data); else setLoadError(true) }).catch(() => setLoadError(true));
  };
  useEffect(load, []);
  useEffect(() => {
    void apiFetch("/purchases/plans").then(r => setCatalog(r.ok ? r.data : null)).catch(() => setCatalog(null));
  }, []);
  /* a plan in the URL (a card's Buy, a shared link or a resumed order) shows the checkout */
  const buying = !!(params.get("plan") || params.get("order"));
  useEffect(() => { if (buying) checkoutRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }) }, [buying]);
  useEffect(() => { if (trial) trialRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }) }, [trial?.model]);

  const plans = (catalog?.plans ?? []).filter(p => !p.free && p.accountSizesUsd?.length);
  const trialSizes = data?.offer?.accountSizesUsd ?? [];
  const offers = data?.offer?.models ?? [];
  const eligible = data?.eligibility.eligible === true;
  const usd = (v: number) => "$" + v.toLocaleString("en-US");
  const pct = (v: number | null | undefined) => (v == null ? "—" : `${v}%`);
  const when = (iso?: string) => (iso ? new Date(iso).toLocaleString(intlLocale(locale)) : "");
  const modelLabel = (phases: number | undefined) => ((phases ?? 1) >= 2 ? t("دومرحله‌ای", "Two-phase") : t("یک‌مرحله‌ای", "One-phase"));
  const reasonText = (reason: string | null, availableAt?: string) =>
    reason === "trial_cooldown" ? `${t("تست رایگان بعدی ۷۲ ساعت پس از پایان تست قبلی در دسترس است:", "Your next Free Trial is available 72 hours after the previous one ended:")} ${when(availableAt)}`
      : reason === "active_account_exists" ? t("شما یک حساب فعال دارید. تا وقتی حساب فعالی دارید، نمی‌توانید تریال بگیرید.", "You already have a running account. A Free Trial is available only when no account is running.")
        : reason === "rate_limited" ? t("تعداد درخواست‌ها زیاد است. یک دقیقه بعد دوباره تلاش کنید.", "Too many attempts. Please wait a minute and try again.")
          : t("فعال‌سازی تریال انجام نشد. دوباره تلاش کنید.", "The Free Trial could not be activated. Please try again.");
  const sizeOf = (plan: Plan) => sizes[plan.slug] ?? plan.accountSizesUsd[Math.min(1, plan.accountSizesUsd.length - 1)];
  const buy = (plan: Plan) => {
    setTrial(null);
    const next = new URLSearchParams(params); next.set("plan", plan.slug); next.set("size", String(sizeOf(plan))); next.delete("order");
    setParams(next, { replace: true });
    if (buying) checkoutRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const startTrial = (plan: Plan, model: TrialModel) => {
    const wanted = sizeOf(plan);
    setError(""); setDone(false);
    setTrial({ model, size: trialSizes.includes(wanted) ? wanted : trialSizes[1] ?? trialSizes[0] });
  };
  const activate = async () => {
    if (!trial?.size) return;
    setPending(true); setError("");
    try {
      const r = await apiFetch("/trials", { method: "POST", body: JSON.stringify({ model: trial.model, accountSizeUsd: trial.size }) });
      if (!r.ok) { setError(reasonText(r.data?.error ?? null, r.data?.availableAt)); load(); return; }
      setDone(true);
      dispatchEvent(new Event("of-trading-update"));
      const id = r.data.challenge.id;
      window.setTimeout(() => navigate(`/${locale}/prop/dashboard?account=${encodeURIComponent(id)}`), matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1100);
    } catch { setError(reasonText(null)); } finally { setPending(false); }
  };
  const offer = trial ? offers.find(o => o.model === trial.model) : undefined;
  const trialStep = done ? 3 : pending ? 2 : 1;

  return <div className="of-activation">
    <section className="uk-card uk-card-default uk-card-body of-activation-hero of-panel" aria-labelledby="trial-activation-title">
      <div className="of-activation-orbit" aria-hidden="true"><span /><span /><span /></div>
      <span className="of-eyebrow">Openfund Prop</span>
      <h2 id="trial-activation-title">{t("چالش خود را انتخاب کنید", "Choose your challenge")}</h2>
      <p>{t("مدل ارزیابی و اندازهٔ حساب را انتخاب کنید؛ با تست رایگان ۱۴ روزه شروع کنید یا چالش را بخرید. حساب‌ها شبیه‌سازی‌شده‌اند و پول واقعی در کار نیست.", "Pick an evaluation and an account size, then start with the 14-day Free Trial or buy the challenge. Accounts are simulated; no real money is involved.")}</p>
      {loadError && <p role="alert" className="uk-alert uk-alert-danger of-error">{t("دریافت اطلاعات تست رایگان ناموفق بود.", "The Free Trial offer could not be loaded.")} <button className="uk-button uk-button-default of-link-button" onClick={load}>{t("تلاش دوباره", "Try again")}</button></p>}
      {data && !eligible && <p role="status" className="uk-alert uk-alert-primary of-activation-note">{reasonText(data.eligibility.reason, data.eligibility.availableAt)}</p>}
    </section>

    {catalog === undefined && <div className="of-plan-grid" aria-busy="true">{[0, 1].map(i => <div key={i} className="uk-card uk-card-default uk-card-body of-plan-card is-skeleton" />)}</div>}
    {catalog === null && <p role="alert" className="uk-alert uk-alert-danger of-error">{t("دریافت چلنج‌ها ناموفق بود.", "Could not load the challenges.")}</p>}
    {plans.length > 0 && <div className="of-plan-grid" role="list" aria-label={t("چالش‌ها", "Challenges")}>
      {plans.map((plan, index) => {
        const size = sizeOf(plan), price = plan.priceUsd[String(size)], rules = plan.rules ?? {};
        const model = trialModelOf(plan), trialOffered = !!model && offers.some(o => o.model === model);
        const state = planAvailability(catalog, plan.slug);
        const targets = (rules.phaseTargetsPct ?? []).map(v => `${v}%`).join(" + ") || "—";
        return <article key={plan.slug} role="listitem" className="uk-card uk-card-default uk-card-body uk-card-hover of-plan-card" data-selected={params.get("plan") === plan.slug} style={{ ["--i" as string]: index }}>
          <div className="of-plan-glow" aria-hidden="true" />
          <header>
            <span className="of-plan-model"><i aria-hidden="true" />{rules.model === "instant" ? t("حساب مستقیم", "Instant funding") : modelLabel(rules.phases)}</span>
            {state !== "available" && state !== "checking" && <span className="of-plan-flag">{t("هنوز در فروش نیست", "Not on sale yet")}</span>}
          </header>
          <h3>{planDisplayName(locale, plan)}</h3>
          <div className="of-plan-price">
            <b key={`${plan.slug}-${size}`} dir="ltr">{price != null ? usd(price) : "—"}</b>
            <span>{t("هزینهٔ یک‌باره", "One-time fee")}</span>
          </div>
          <div className="of-tabs of-tabs-small of-plan-sizes" role="radiogroup" aria-label={t("اندازهٔ حساب", "Account size")}>
            {plan.accountSizesUsd.map(v => <button key={v} type="button" role="radio" aria-checked={size === v} data-selected={size === v}
              onClick={() => setSizes(s => ({ ...s, [plan.slug]: v }))}><bdi dir="ltr">{v >= 1000 ? `$${v / 1000}K` : usd(v)}</bdi></button>)}
          </div>
          <dl className="of-plan-rules">
            <div><dt>{t("هدف سود", "Profit target")}</dt><dd dir="ltr">{targets}</dd></div>
            <div><dt>{t("حد ضرر روزانه", "Daily loss")}</dt><dd dir="ltr">{pct(rules.dailyLossPct)}</dd></div>
            <div><dt>{t("حد ضرر کل", "Maximum loss")}</dt><dd dir="ltr">{pct(rules.maxTotalLossPct)}</dd></div>
            <div><dt>{t("سهم سود", "Profit split")}</dt><dd dir="ltr">{pct(rules.profitSplitPct)}</dd></div>
          </dl>
          <div className="of-plan-actions">
            <button type="button" className="uk-button uk-button-primary" onClick={() => buy(plan)}>
              {state === "available" ? t("خرید چالش", "Buy challenge") : pickRecord(locale, reviewLabel)}
            </button>
            {trialOffered && <button type="button" className="uk-button uk-button-default" disabled={!eligible} onClick={() => startTrial(plan, model!)}>
              <i aria-hidden="true" className="of-plan-gift" />{t("تست رایگان ۱۴ روزه", "14-day Free Trial")}
            </button>}
          </div>
          {state !== "available" && state !== "checking" && <p className="of-plan-note">{pickRecord(locale, availabilityNote[state])}</p>}
        </article>;
      })}
    </div>}

    {trial && <section ref={trialRef} className="uk-card uk-card-default uk-card-body of-flow of-panel" data-step={trialStep} aria-labelledby="trial-flow-title" aria-busy={pending}>
      <ol className="of-flow-steps" aria-hidden="true">
        <li data-on={trialStep >= 1}><span>1</span>{t("اندازهٔ حساب", "Account size")}</li>
        <li data-on={trialStep >= 2}><span>2</span>{t("در حال فعال‌سازی…", "Activating…")}</li>
        <li data-on={trialStep >= 3}><span>3</span>{t("فعال شد", "Activated")}</li>
      </ol>
      <div className="of-flow-body">
        <div className="of-flow-badge" aria-hidden="true">{done ? <svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg> : <i />}</div>
        <div>
          <span className="of-eyebrow">{t("تست رایگان ۱۴ روزه", "14-day Free Trial")}</span>
          <h3 id="trial-flow-title">{modelLabel(offer?.phases)} · <bdi dir="ltr">{usd(trial.size)}</bdi></h3>
          {offer && <p className="of-muted">{offer.phases >= 2 ? <><bdi dir="ltr">{offer.phases} × {offer.daysPerPhase}</bdi> {t("روز (هر مرحله ۱۴ روز)", "days (14 days per phase)")}</> : <><bdi dir="ltr">{offer.daysPerPhase}</bdi> {t("روز", "days")}</>}</p>}
        </div>
      </div>
      {!done && <div className="of-tabs of-tabs-small of-plan-sizes" role="radiogroup" aria-label={t("اندازهٔ حساب", "Account size")}>
        {trialSizes.map(v => <button key={v} type="button" role="radio" aria-checked={trial.size === v} data-selected={trial.size === v} disabled={pending}
          onClick={() => setTrial({ ...trial, size: v })}><bdi dir="ltr">{usd(v)}</bdi></button>)}
      </div>}
      <div className="of-flow-progress" aria-hidden="true"><i /></div>
      {error && <p role="alert" className="uk-alert uk-alert-danger of-error">{error}</p>}
      {done ? <p role="status" className="of-flow-done">{t("فعال شد", "Activated")}</p>
        : <div className="of-plan-actions">
          <button type="button" className="uk-button uk-button-primary" disabled={!eligible || pending} onClick={() => void activate()}>
            {pending ? t("در حال فعال‌سازی…", "Activating…") : t("فعال‌سازی تست رایگان", "Activate Free Trial")}
          </button>
          <button type="button" className="uk-button uk-button-default" disabled={pending} onClick={() => setTrial(null)}>{t("انصراف", "Cancel")}</button>
        </div>}
      <p className="of-muted">{t("با فعال‌سازی، گواهی شروع تست رایگان صادر می‌شود و همهٔ معاملات حساب با قوانین چالش ارزیابی می‌شوند. حساب‌ها شبیه‌سازی‌شده‌اند و پول واقعی در کار نیست.", "Activation issues a Free Trial start certificate, and every trade on the account is evaluated under the challenge rules. Accounts are simulated; no real money is involved.")}</p>
    </section>}

    {buying && <section ref={checkoutRef} className="uk-card uk-card-default uk-card-body of-activation-checkout of-flow of-panel" aria-label={t("خرید چالش", "Buy a challenge")}>
      <Suspense fallback={<p role="status">{t("در حال دریافت…", "Loading…")}</p>}><Checkout embedded /></Suspense>
    </section>}
  </div>;
}
