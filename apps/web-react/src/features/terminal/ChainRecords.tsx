import { useEffect, useState } from "react";
import { useTerminal } from "./TerminalContext";
import { money } from "./model";
import { decimals, price, shortTime } from "./dashboardParts";

interface ChainRecord {
  kind: "certificate" | "certificate_status" | "trade" | "certificate_image" | "account";
  action: "open" | "modify" | "partial_close" | "close" | null;
  certificateKind: string | null; certificateStatus: string | null;
  market: string | null; side: string | null; quantity: string | null;
  entryPrice: string | null; exitPrice: string | null; stopLoss: string | null; takeProfit: string | null; realizedPnl: string | null;
  /* account records (ADR 0073): the balance after every balance-changing event */
  event?: string | null; amount?: string | null; balanceAfter?: string | null; usedMargin?: string | null; equity?: string | null;
  at: string; status: "pending" | "sending" | "confirmed" | "failed"; txUrl: string | null; tokenUrl: string | null;
}
interface ChainResponse { network: string; explorerUrl: string; contracts: { certificate: string | null; ledger: string | null }; records: ChainRecord[] }

const PAGE = 8;

/**
 * ADR 0063: the public on-chain records of an evaluation (certificates,
 * outcome and every position event), newest first, each linked to its
 * Arbitrum Sepolia transaction. Records are queued in the same transaction
 * as the trade and sent shortly after; until then they show as pending.
 */
export function ChainRecords({ challengeId }: { challengeId: string }) {
  const { locale, t } = useTerminal();
  const [data, setData] = useState<ChainResponse | null>(null), [error, setError] = useState(false), [shown, setShown] = useState(PAGE);
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await fetch(`${(window as any).__ofBackendUrl || ""}/chain/challenges/${encodeURIComponent(challengeId)}/records`, { credentials: "include" });
        if (!res.ok) throw new Error(String(res.status));
        const body = await res.json();
        if (active) { setData(body); setError(false); }
      } catch { if (active) setError(true); }
    };
    void load();
    const timer = setInterval(load, 15000);
    return () => { active = false; clearInterval(timer); };
  }, [challengeId]);
  const action = (r: ChainRecord) =>
    r.kind === "certificate" ? ({
      purchase: t("گواهی خرید چالش", "Challenge purchase certificate"), trial: t("گواهی شروع تست رایگان", "Free Trial start certificate"),
      stage_pass: t("گواهی قبولی مرحلهٔ اول", "Phase 1 pass certificate"), final_pass: t("گواهی قبولی چالش", "Challenge pass certificate"),
      trial_pass: t("گواهی قبولی تست رایگان", "Free Trial pass certificate"), payout: t("گواهی دریافت پاداش", "Payout certificate"),
    } as Record<string, string>)[r.certificateKind ?? ""] ?? t("گواهی", "Certificate")
      : r.kind === "certificate_image" ? t("اثر انگشت تصویر گواهی", "Certificate image fingerprint")
      : r.kind === "account" ? ({
          provision: t("شارژ اولیهٔ حساب", "Account funded"), open: t("مارجین پوزیشن جدید", "Margin for a new position"),
          partial_close: t("تسویهٔ بستن بخشی از پوزیشن", "Partial close settled"), close: t("تسویهٔ بستن پوزیشن", "Position close settled"),
          liquidation: t("لیکوئید شدن", "Liquidation"), reward_withdrawal: t("برداشت پاداش", "Reward withdrawal"),
          reward_reversal: t("برگشت پاداش", "Reward reversal"), fee_refund: t("بازگشت هزینه", "Fee refund"), adjustment: t("اصلاح موجودی", "Balance adjustment"),
        } as Record<string, string>)[r.event ?? ""] ?? t("تغییر موجودی", "Balance change")
      : r.kind === "certificate_status" ? `${t("نتیجهٔ ارزیابی", "Evaluation outcome")} · ${r.certificateStatus === "passed" ? t("قبول", "passed") : r.certificateStatus === "failed" ? t("رد", "failed") : t("پایان مهلت", "expired")}`
        : ({ open: t("باز کردن پوزیشن", "Position opened"), modify: t("تغییر حد ضرر / حد سود", "Stop loss / take profit changed"),
          partial_close: t("بستن بخشی از پوزیشن", "Partial close"), close: t("بستن پوزیشن", "Position closed") } as Record<string, string>)[r.action ?? ""] ?? "—";
  const state = (r: ChainRecord) => r.status === "confirmed" ? t("ثبت‌شده", "Recorded") : r.status === "failed" ? t("ناموفق", "Failed") : t("در صف ثبت", "Queued");
  const details = (r: ChainRecord): [string, string][] => (r.kind === "trade" ? [
    [t("حجم", "Size"), r.quantity && decimals(r.quantity)],
    r.exitPrice ? [t("قیمت خروج", "Exit price"), price(r.exitPrice)] : [t("قیمت ورود", "Entry price"), r.entryPrice && price(r.entryPrice)],
    [t("حد ضرر", "Stop loss"), r.stopLoss && price(r.stopLoss)], [t("حد سود", "Take profit"), r.takeProfit && price(r.takeProfit)],
    [t("سود تحقق\u200cیافته", "Realized PnL"), r.realizedPnl != null && money(r.realizedPnl)],
  ] : r.kind === "account" ? [
    [t("مبلغ", "Amount"), r.amount != null && money(r.amount)], [t("موجودی", "Balance"), r.balanceAfter != null && money(r.balanceAfter)],
  ] : []).filter((row): row is [string, string] => Boolean(row[1]));
  const tone = (r: ChainRecord) => r.status === "confirmed" ? "uk-label-success" : r.status === "failed" ? "uk-label-danger" : "uk-label-muted";
  return <section className="uk-card uk-card-default uk-card-body of-panel of-chain-records" aria-labelledby={`chain-${challengeId}`}>
    <header className="of-dash-title"><h2 id={`chain-${challengeId}`}>{t("ثبت روی بلاکچین", "On-chain records")}</h2>{data && <span>{data.records.length}</span>}{data && <bdi dir="ltr">{data.network}</bdi>}</header>
    <p className="of-muted">{t("گواهی‌ها و همهٔ رویدادهای معاملاتی این ارزیابی به‌صورت عمومی روی بلاکچین ثبت می‌شوند. هزینهٔ ثبت با اوپن‌فاند است و نیازی به امضای شما نیست.", "The certificates and every trading event of this evaluation are recorded publicly on the blockchain. Openfund pays for every record; no signature from you is needed.")}</p>
    {error && <p role="alert" className="uk-alert uk-alert-danger of-error">{t("دریافت سوابق بلاکچین ناموفق بود.", "On-chain records could not be loaded.")}</p>}
    {!data && !error && <p role="status">{t("در حال دریافت…", "Loading…")}</p>}
    {data && !data.records.length && <p className="of-dash-empty">{t("هنوز رکوردی ثبت نشده است.", "No records yet.")}</p>}
    {data && data.records.length > 0 && <div className="of-table-wrap"><table className="uk-table uk-table-divider uk-table-small uk-table-hover of-dash-table of-chain-table">
      <thead><tr><th>{t("رویداد", "Event")}</th><th>{t("بازار", "Market")}</th><th>{t("جزئیات", "Details")}</th><th>{t("زمان", "Time")}</th><th>{t("تراکنش", "Transaction")}</th></tr></thead>
      <tbody>{data.records.slice(0, shown).map((r, i) => <tr key={i} data-status={r.status}>
        <td>{action(r)}</td>
        <td data-empty={!r.market || undefined}>{r.market ? <><bdi dir="ltr">{r.market}</bdi> · {r.side === "long" ? t("خرید", "Long") : t("فروش", "Short")}</> : "—"}</td>
        <td data-empty={!details(r).length || undefined}>{details(r).length ? <span className="of-chain-details">{details(r).map(([label, value]) => <span key={label}><small>{label}</small> <bdi dir="ltr">{value}</bdi></span>)}</span> : "—"}</td>
        <td><time dateTime={r.at}>{shortTime(r.at, locale)}</time></td>
        <td>{r.txUrl ? <a href={r.txUrl} target="_blank" rel="noopener noreferrer">{t("مشاهده در Arbiscan", "View on Arbiscan")}</a> : <span className={`uk-label ${tone(r)}`}>{state(r)}</span>}
          {r.tokenUrl ? <> · <a href={r.tokenUrl} target="_blank" rel="noopener noreferrer">NFT</a></> : null}</td>
      </tr>)}</tbody>
    </table></div>}
    {data && data.records.length > shown && <button type="button" className="uk-button uk-button-default uk-button-small" onClick={() => setShown(shown + 25)}>{t("نمایش بیشتر", "Show more")} <bdi dir="ltr">{shown} / {data.records.length}</bdi></button>}
  </section>;
}
