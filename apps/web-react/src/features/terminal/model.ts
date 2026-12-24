import { useEffect, useState } from "react";
import { useSession, backendUrl } from "../../session/useOpenfundSession";
export type Product = "prop" | "perpetual";
import type { AppLocale } from "../../i18n/locales";
export type Locale = AppLocale;
/** Terminal sections per product: [route id, Persian label, English label]. */
export const primary: Readonly<Record<Product, ReadonlyArray<readonly [id: string, fa: string, en: string]>>> = {
  prop: [
    ["dashboard", "داشبورد", "Dashboard"],
    ["trade", "ترمینال پراپ", "Prop Terminal"],
    ["openchart", "اوپن چارت", "Open Chart"],
    ["radar", "رادار معاملات", "Trade Radar"],
    ["heatmap", "نقشه حرارتی بازار", "Heatmap"],
    ["portfolio", "پورتفولیو", "Portfolio"],
    ["leaderboard", "لیدربورد", "Leaderboard"],
    ["purchases", "خریدها و فاکتورها", "Purchases & Invoices"],
    ["withdrawals", "درخواست برداشت", "Withdrawal Requests"],
    ["certificates", "سرتیفیکیت‌ها", "Certificates"],
    ["inbox", "صندوق پیام", "Inbox"],
  ],
  perpetual: [
    ["dashboard", "داشبورد", "Dashboard"],
    ["trade", "ترمینال پرپچوال", "Perpetual Terminal"],
    ["openchart", "اوپن چارت", "Open Chart"],
    ["radar", "رادار معاملات", "Trade Radar"],
    ["heatmap", "نقشه حرارتی بازار", "Heatmap"],
    ["portfolio", "پورتفولیو", "Portfolio"],
    ["leaderboard", "لیدربورد", "Leaderboard"],
    ["rewards", "ریوارد", "Rewards"],
    ["inbox", "صندوق پیام", "Inbox"],
  ],
} as const;
export const selectedAccount = () => new URLSearchParams(location.search).get('account');
export const route = (locale: Locale, product: Product, page: string) => {
  const account=location.pathname.includes(`/${product}/`) ? selectedAccount() : null;
  return `/${locale}/${product}/${page}${account ? `?account=${encodeURIComponent(account)}` : ''}`;
};
export function routeQuery(path: string, values: Record<string, string>) {
  const [pathname, search = ""] = path.split("?");
  const params = new URLSearchParams(search);
  for (const [key, value] of Object.entries(values)) params.set(key, value);
  return pathname + "?" + params;
}
export async function api(
  product: Product,
  path: string,
  init: RequestInit = {},
  accountScope?: string | null,
) {
  const account = accountScope !== undefined ? accountScope : location.pathname.includes(`/${product}/`) ? selectedAccount() : null;
  if(account) path += `${path.includes('?')?'&':'?'}account=${encodeURIComponent(account)}`;
  const r = await fetch(`${backendUrl()}/products/${product}${path}`, {
    ...init,
    credentials: "include",
    signal: init.signal ? AbortSignal.any([init.signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000),
    headers: { "Content-Type": "application/json", ...init.headers },
  });
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new Error(data?.error || `HTTP ${r.status}`);
  return data;
}
/* API error codes are for logs and tests; traders see a sentence. Unknown
   codes fall back to a generic line that still names the code for support. */
export function apiErrorText(code: string | null | undefined, t: (fa: string, en: string) => string) {
  if (!code) return "";
  switch (code) {
    case "account_not_found": return t("حساب معاملاتی برای این بخش پیدا نشد. یک حساب انتخاب کنید یا دورهٔ آزمایشی رایگان را فعال کنید.", "No trading account was found here. Choose an account, or activate the Free Trial.");
    case "account_permanently_disabled": return t("این حساب برای همیشه غیرفعال شده است و فقط قابل مشاهده است.", "This account is permanently disabled and is read-only.");
    case "trade_not_found": return t("این معامله پیدا نشد.", "This trade was not found.");
    case "trade_not_available": return t("این معامله برای یادداشت در دسترس نیست.", "This trade is not available for a journal entry.");
    case "entry_not_found": return t("این یادداشت پیدا نشد.", "This entry was not found.");
    case "entry_changed_reload": return t("این یادداشت در جای دیگری تغییر کرده است. صفحه را به‌روز کنید.", "This entry changed elsewhere. Refresh and try again.");
    case "entry_changed_or_missing": return t("این یادداشت تغییر کرده یا حذف شده است. صفحه را به‌روز کنید.", "This entry changed or was removed. Refresh and try again.");
    case "invalid_entry": return t("اطلاعات یادداشت معتبر نیست.", "The entry is not valid.");
    case "invalid_date": return t("تاریخ معتبر نیست.", "The date is not valid.");
    case "invalid_tags": return t("برچسب‌ها معتبر نیستند.", "The tags are not valid.");
    case "use_native_gains_records": return t("برای این بخش از سوابق Gains استفاده کنید.", "Use the Gains records for this product.");
    default: return `${t("درخواست انجام نشد.", "The request could not be completed.")} (${code})`;
  }
}
export function useResource<T = any>(
  product: Product,
  path: string | null,
  revision = 0,
  live = false,
) {
  const session = useSession();
  const [state, setState] = useState<{
    data: T | null;
    loading: boolean;
    error: string | null;
    key?: string;
  }>({ data: null, loading: false, error: null });
  const key = `${session.user?.id}:${session.status}:${product}:${selectedAccount()}:${path}:${revision}`;
  useEffect(() => {
    if (!path) {
      setState({ key, data: null, loading: false, error: null });
      return;
    }
    const ctrl = new AbortController();
    setState({ key, data: null, loading: true, error: null });
    let busy = false;
    const load = async () => {
      if (busy || ctrl.signal.aborted) return;
      busy = true;
      try {
        const data = await api(product, path, { signal: ctrl.signal });
        if (!ctrl.signal.aborted) setState({ key, data, loading:false, error:null });
      } catch (e) {
        /* live resources keep their last valid data through a transient
           refetch failure: blanking it unmounted the trading bridge and made
           positions disappear until the next successful poll */
        if (!ctrl.signal.aborted) setState(prev => ({ key, data: live && prev.key === key ? prev.data : null, loading:false, error:(e as Error).message }));
      } finally { busy = false; }
    };
    void load();
    /* trading pushes can arrive many times a second; one refetch per 2 s
       is enough for the account context and avoids a request per tick */
    let lastPush = 0;
    const changed=()=>{if(!live)return;const now=Date.now();if(now-lastPush<2000)return;lastPush=now;void load()};
    addEventListener('of-trading-update',changed);
    const timer = live ? setInterval(load, product === 'prop' ? 5000 : 15000) : null;
    return () => { ctrl.abort(); removeEventListener('of-trading-update',changed); if (timer) clearInterval(timer) };
  }, [key, live]);
  return state.key === key
    ? state
    : { data: null, loading: !!path, error: null };
}
export const money = (v: unknown) =>
  v == null || !Number.isFinite(Number(v))
    ? "—"
    : Number(v).toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
/** A market price with the decimals it has (0.00001234, 1.08542, 97,250.50):
 *  two decimals are right for money, not for prices. */
export const price = (v: unknown) => {
  const n = Number(v);
  if (v == null || v === "" || !Number.isFinite(n)) return "—";
  /* the stored decimal has the exact digits; a number may carry float noise */
  const text = typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v) ? v : String(Number(n.toPrecision(12)));
  const decimals = /e/i.test(text) ? 12 : (text.split(".")[1] || "").replace(/0+$/, "").length;
  return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: Math.min(12, Math.max(2, decimals)) });
};
/** Gross profit over gross loss: infinite when no trade lost. */
export const profitFactor = (m: { profitFactor?: unknown; profitFactorIsInfinite?: boolean } | null | undefined) =>
  m?.profitFactorIsInfinite ? "∞" : money(m?.profitFactor);
export function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
/** One CSV cell. Text that a spreadsheet could run as a formula gets a leading
 *  apostrophe; a plain number keeps its sign, so losses stay numeric. */
export const csvCell = (v: unknown) => {
  const text = String(v ?? "");
  const safe = typeof v === "number" || /^-?\d+(\.\d+)?$/.test(text) ? text : text.replace(/^[=+@\-\t\r]/, (c) => `'${c}`);
  return `"${safe.replaceAll('"', '""')}"`;
};
