import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { intlLocale } from "../../i18n/locales";
import { AccountGlyph, AccountLinks, shortId, statusLabel, statusTone } from "./Accounts";
import { useTerminal } from "./TerminalContext";
import { money, route } from "./model";
import DirArrow from "../../ui/DirArrow";

/* Shared parts of the Prop dashboard. Figures stay Latin and left-to-right in
   every locale, so amounts and dates in one row use the same digits. */
export const toneOf = (value: unknown) => Number(value) > 0 ? "pos" : Number(value) < 0 ? "neg" : "flat";
export const signed = (value: unknown) => (Number(value) > 0 ? "+" : "") + money(value);
export const decimals = (value: unknown, digits = 6) =>
  value == null || !Number.isFinite(Number(value)) ? "—" : Number(value).toLocaleString("en-US", { maximumFractionDigits: digits });
export const price = (value: unknown) =>
  value == null || !Number.isFinite(Number(value)) ? "—" : Number(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 6 });
export const shortDate = (value: string | number, locale: any) =>
  new Date(value).toLocaleDateString(intlLocale(locale), { numberingSystem: "latn", year: "numeric", month: "short", day: "numeric" });
export const shortTime = (value: string | number, locale: any) =>
  new Date(value).toLocaleString(intlLocale(locale), { numberingSystem: "latn", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

/** The selected account: who it is, its state and the one main action. */
export function AccountHero({ id, name, trial, status, facts = [], action }: {
  id?: string | null; name?: string; trial?: boolean; status?: string; facts?: [string, string][]; action?: ReactNode;
}) {
  const { locale, product, t } = useTerminal(), [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(id!); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* the full id stays in the title */ }
  };
  return <div className="uk-card uk-card-default uk-card-body of-panel of-dash-hero">
    <div className="of-dash-hero-main">
      <AccountGlyph account={{ freeTrial: trial }} />
      <div className="of-dash-hero-name">
        <div><h2>{name ? name : product === "prop" ? t("حساب تمرینی", "Practice account") : "Gains Network"}</h2>
          {status && <span className="uk-label of-tag of-account-status" data-tone={statusTone(status)}><i aria-hidden="true" />{statusLabel(status, t)}</span>}</div>
        {id && <span className="of-dash-id"><bdi dir="ltr" title={id}>{shortId(id)}</bdi>
          <button type="button" className="uk-button uk-button-text" onClick={copy}>{copied ? t("کپی شد", "Copied") : t("کپی", "Copy")}</button></span>}
      </div>
      {facts.length > 0 && <dl className="of-dash-hero-facts">{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd><bdi>{value}</bdi></dd></div>)}</dl>}
      <div className="of-dash-hero-action">{action ?? <Link className="uk-button uk-button-primary" to={route(locale, product, "trade")}>{t("ورود به ترمینال", "Open terminal")} <DirArrow kind="forward" /></Link>}</div>
    </div>
    <AccountLinks />
  </div>;
}

export interface Kpi { label: string; value: unknown; note?: string; signed?: boolean }
export function KpiRow({ items, unit }: { items: Kpi[]; unit: string }) {
  return <dl className="uk-card uk-card-default of-panel of-dash-kpis">{items.map(item => <div key={item.label}>
    <dt>{item.label}</dt>
    <dd data-tone={item.signed && item.value != null ? toneOf(item.value) : undefined}>
      <bdi dir="ltr">{item.signed && item.value != null ? signed(item.value) : money(item.value)} <small>{item.value == null ? "" : unit}</small></bdi>
      {item.note && <bdi className="of-dash-kpi-note" dir="ltr">{item.note}</bdi>}
    </dd>
  </div>)}</dl>;
}

export function OpenPositions({ unit }: { unit: string }) {
  const { locale, product, context, t } = useTerminal();
  const positions: any[] = context?.state?.positions || [];
  return <section className="uk-card uk-card-default uk-card-body of-panel of-dash-positions">
    <header className="of-dash-title"><h2>{t("پوزیشن‌های باز", "Open positions")}</h2>{positions.length > 0 && <span>{positions.length}</span>}
      <Link to={route(locale, product, "portfolio")}>{t("مشاهدهٔ پورتفولیو", "View portfolio")}</Link></header>
    {positions.length ? <div className="of-table-wrap"><table className="uk-table uk-table-divider uk-table-small uk-table-hover of-dash-table">
      <thead><tr><th>{t("بازار", "Market")}</th><th>{t("جهت", "Side")}</th><th className="of-dash-wide">{t("حجم", "Size")}</th><th className="of-dash-wide">{t("قیمت ورود", "Entry price")}</th><th className="of-dash-wide">{t("قیمت مارک", "Mark price")}</th><th>{t("سود باز", "Unrealized PnL")}</th></tr></thead>
      <tbody>{positions.slice(0, 5).map(position => <tr key={position.id}>
        <td><bdi dir="ltr">{position.market}</bdi></td>
        <td>{position.side === "long" ? t("خرید", "Long") : t("فروش", "Short")}{position.leverage ? <> <bdi dir="ltr" className="of-muted">{decimals(position.leverage, 2)}x</bdi></> : null}</td>
        <td className="of-dash-wide"><bdi dir="ltr">{decimals(position.quantity)}</bdi></td>
        <td className="of-dash-wide"><bdi dir="ltr">{price(position.entry_price)}</bdi></td>
        <td className="of-dash-wide"><bdi dir="ltr">{price(position.mark_price)}</bdi></td>
        <td data-tone={toneOf(position.unrealized_pnl)}><bdi dir="ltr">{position.unrealized_pnl == null ? "—" : `${signed(position.unrealized_pnl)} ${unit}`}</bdi></td>
      </tr>)}</tbody></table></div>
      : <p className="of-dash-empty">{t("پوزیشن بازی وجود ندارد.", "No open positions.")}</p>}
  </section>;
}
