import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Link,
  Outlet,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import ReleaseStatus from "./ReleaseStatus";
import { HeaderAccountSwitch, useAccounts } from "./Accounts";
import TelegramShortcut from "../inbox/TelegramShortcut";
import { TradingBridge } from "../../trading/TradingBridge";
import { RainbowConnect } from "../../wallet/RainbowConnect";
import { useSession } from "../../session/useOpenfundSession";
import {
  fetchCmsTranslations,
  fetchCmsPageMeta,
  fetchTerminalSections,
  directusUrl,
} from "../../cms/client";
import {
  primary,
  route,
  useResource,
  type Product,
  type Locale,
} from "./model";
import "./terminal.css";
import { anchorMenu, detailsPopover, registerPopover } from "./popovers";
import { TerminalContext, useTerminal } from "./TerminalContext";
import { chooseTheme, currentTheme, DAY_NIGHT_MARKUP } from "../../theme";
import { SearchTrigger } from "../search/SiteSearch";
import LanguageSelect from "../../i18n/LanguageSelect";
import TerminalMenu from "./TerminalMenu";
import AnnouncementBar from "../campaigns/AnnouncementBar";
import GuideModal from "../guide/GuideModal";
import { openGuide } from "../guide/guide";
import { BrandWordmark } from "../../brand/BrandWordmark";
import { dirOf, normalizeLocale, pick, pickRecord, switchLocalePath } from "../../i18n/locales";
export default function TerminalShell({ product }: { product: Product }) {
  const params = useParams(),
    locale: Locale = normalizeLocale(params.locale, "fa");
  const { pathname, search } = useLocation(),
    navigate = useNavigate(),
    session = useSession(),
    directory = useAccounts();
  const [revision, setRevision] = useState(0);
  const previousOwner = useRef<string | undefined>(undefined);
  useEffect(() => {
    const owner = session.user?.id;
    if (!owner) return;
    if (previousOwner.current && previousOwner.current !== owner) {
      const query = new URLSearchParams(search);
      for (const key of ["account", "trade", "transaction"]) query.delete(key);
      navigate(pathname + (query.size ? "?" + query : ""), { replace: true });
    }
    previousOwner.current = owner;
  }, [session.user?.id, pathname, search, navigate]);
  const [messages, setMessages] = useState<
    Record<string, { fa: string; en: string }>
  >({});
  const [theme, setTheme] = useState(currentTheme);
  const page = pathname.split("/").at(-1) || "dashboard";
  const context = useResource(
    product,
    session.status === "authenticated" ? "/context" : null,
    revision,
    true,
  );
  const t = (fa: string, en: string) => pick(locale, fa, en);
  /* A trader whose only accounts are challenges (no Free Trial demo account)
     has no default account scope: /context answered with none, the pages
     then asked for a scope they did not have and showed "Request failed",
     and the portfolio account list was empty. With no account in the
     address, open the trader's first live account (or the first one). */
  useEffect(() => {
    if (product !== "prop" || !context.data || context.data.accountRef) return;
    const query = new URLSearchParams(search);
    if (query.get("account")) return;
    const own = directory.accounts.filter(account => account.product === product);
    const first = own.find(account => ["active", "started"].includes(account.status)) || own[0];
    if (!first) return;
    query.set("account", first.id);
    navigate(pathname + "?" + query, { replace: true });
  }, [product, context.data, directory.accounts, pathname, search, navigate]);
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dirOf(locale);
    (window as any).ofLang = locale;
    try { localStorage.setItem("of-language", locale); } catch { /* The current route still determines the locale. */ }
    window.dispatchEvent(new Event("of-terminal-route"));
    const runtime = window as any;
    if (!runtime.__ofLegacyLandingLoaded && !runtime.__ofLegacyTerminalLoaded) {
      window.dispatchEvent(new Event("of-language"));
    }
  }, [locale, pathname, search]);
  /* The website pages hoist the legacy landing sheets (legacy/style.css and
     legacy/wallet.css, InformationShell <link precedence>) and React keeps
     them after a client-side move into the terminal. Their element rules
     (summary, button and select fonts and sizes) then restyled the header
     account switch and the symbol tabs until a reload. The terminal never
     loads them on a direct visit, so it switches them off while it is
     mounted and back on when the visitor leaves. */
  useLayoutEffect(() => {
    const LEAKED = /\/legacy\/(style|wallet)\.css(\?|$)/;
    const off = new Set<HTMLLinkElement>();
    const sweep = () => document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]').forEach(link => {
      if (LEAKED.test(link.href) && !link.disabled) { link.disabled = true; off.add(link); }
    });
    sweep();
    const late = new MutationObserver(sweep);
    late.observe(document.head, { childList: true });
    return () => { late.disconnect(); off.forEach(link => { link.disabled = false; }); };
  }, []);
  useEffect(() => {
    const sync = () => setTheme(currentTheme());
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);
  /* Inline tabs stay while they fit. When a long locale (or the gateway
     link) overflows the row, fold them into the existing menu trigger. */
  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".of-terminal-compact");
    const top = root?.querySelector<HTMLElement>(".of-terminal-top");
    if (!root || !top) return;
    let frame = 0;
    const shown = (el: Element) => {
      const style = getComputedStyle(el);
      return style.display !== "none" && style.position !== "absolute" && style.position !== "fixed";
    };
    const contentWidth = (el: Element) => {
      if (!shown(el)) return 0;
      if (el.id === "terminal-navigation") {
        const kids = [...el.children].filter(shown);
        const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
        return kids.reduce((sum, kid) => sum + kid.getBoundingClientRect().width, 0) + gap * Math.max(0, kids.length - 1);
      }
      /* an item the row has already squeezed reports its squeezed box; its
         scrollWidth is the width its content actually needs */
      return Math.max(el.getBoundingClientRect().width, (el as HTMLElement).scrollWidth || 0);
    };
    /* true when content spills out of its box: the direct signal that tabs
       would overlap the account box, independent of the width sum above */
    const spills = (el: HTMLElement | null) => !!el && el.scrollWidth > el.clientWidth + 1;
    const overflows = () => {
      const style = getComputedStyle(top);
      const pad = (parseFloat(style.paddingInlineStart) || 0) + (parseFloat(style.paddingInlineEnd) || 0);
      const gap = parseFloat(style.columnGap) || 0;
      const items = [...top.children].filter(shown);
      const needed = items.reduce((sum, el) => sum + contentWidth(el), 0) + gap * Math.max(0, items.length - 1);
      const nav = top.querySelector<HTMLElement>("#terminal-navigation");
      /* any tab or "More" outside the row's band means the row broke (a
         wrapped or pushed-down item does not spill sideways) */
      const band = top.getBoundingClientRect();
      const offRow = !!nav && [...nav.children].filter(shown).some(el => {
        const box = el.getBoundingClientRect();
        return box.height > 0 && (box.top < band.top - 1 || box.bottom > band.bottom + 1);
      });
      return needed > top.clientWidth - pad + 1 || spills(nav) || spills(top) || offRow;
    };
    /* First fold the labelled header chips (the Telegram shortcut) to their
       icons; collapse the tabs only if the row still does not fit, and then
       give the chips their labels back when the collapsed row has room. */
    const measure = () => {
      frame = 0;
      root.classList.remove("of-nav-collapsed", "of-header-chips-folded");
      if (!overflows()) return;
      root.classList.add("of-header-chips-folded");
      if (!overflows()) return;
      root.classList.add("of-nav-collapsed");
      root.classList.remove("of-header-chips-folded");
      if (overflows()) root.classList.add("of-header-chips-folded");
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
    /* Re-measure whenever any header item changes width, not only the row:
       the wallet button, the account box, a late font or stylesheet can widen
       the content after the first measure, and the row then overflowed with
       "More" pushed out of line (owner report 2026-12-07). measure() toggles
       the class within one frame, so the observers settle after one pass. */
    const resize = new ResizeObserver(schedule);
    const observeItems = () => {
      resize.disconnect();
      resize.observe(top);
      for (const el of top.querySelectorAll(":scope > *, #terminal-navigation > *")) resize.observe(el);
    };
    const mutations = new MutationObserver(() => { observeItems(); schedule(); });
    mutations.observe(top, { childList: true, subtree: true, characterData: true });
    observeItems();
    const onLoad = (event: Event) => { if (event.target instanceof HTMLLinkElement || event.target === window) schedule(); };
    document.addEventListener("load", onLoad, true);
    window.addEventListener("load", onLoad);
    void document.fonts?.ready.then(schedule);
    schedule();
    return () => {
      cancelAnimationFrame(frame); resize.disconnect(); mutations.disconnect();
      document.removeEventListener("load", onLoad, true); window.removeEventListener("load", onLoad);
    };
  /* the header widens when the wallet signs in and the account list fills:
     measure again then, not only on route and copy changes */
  }, [locale, pathname, messages, session.status, directory.accounts.length, context.data?.accountRef]);
  useEffect(() => {
    let active = true;
    const load = () =>
      fetchCmsTranslations().then((data) => {
        if (active) setMessages(data?.terminal || {});
      });
    void load();
    const timer = setInterval(load, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);
  const message = (key: string) =>
    pickRecord(locale, messages[`products.${product}.${key}`]) ||
    pickRecord(locale, messages[`products.${key}`]) ||
    "";
  /* the More menu shares outside-click / Escape / one-open-at-a-time
     dismissal with the wallet menu and the workspace popovers */
  const moreMenu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const details = moreMenu.current;
    if (!details) return;
    /* Anchor the list to its trigger in viewport coordinates: it opens under
       "More" on the reading-start side and is clamped inside the window, so
       its place no longer depends on which tabs fit in the header row. */
    const place = () => {
      const list = details.querySelector<HTMLElement>(".of-terminal-more-links");
      const trigger = details.querySelector("summary");
      if (!details.open || !list || !trigger) return;
      anchorMenu(trigger, list, getComputedStyle(details).direction === "rtl", 1);
    };
    /* place now and again after the open layout settles (the list's width
       is only final once the opened <details> has been laid out) */
    const onToggle = () => { place(); requestAnimationFrame(place); };
    details.addEventListener("toggle", onToggle);
    window.addEventListener("resize", place);
    const release = registerPopover(detailsPopover(details));
    return () => { details.removeEventListener("toggle", onToggle); window.removeEventListener("resize", place); release(); };
  }, [pathname, search]);
  const accountsSection = page === "journal" && new URLSearchParams(search).get("section") === "accounts";
  const accountsPath = route(locale, product, "journal");
  const accountsHref = accountsPath + (accountsPath.includes("?") ? "&" : "?") + "section=accounts";
  /* top-level tabs; Trade Radar and Heatmap sit beside the chart */
  const TOP_LEVEL = ["dashboard", "trade", "openchart", "radar", "heatmap", "portfolio"];
  /* the current page lives in the More list: underline "More" like a tab */
  const moreActive = !TOP_LEVEL.includes(page) && page !== "journal" && primary[product].some(([id]) => id === page);
  const navigation = (
    <nav id="terminal-navigation" aria-label={t("ناوبری ترمینال", "Terminal navigation")}>
      {/* the Openfund gateway, first in every menu */}
      <Link to={`/${locale}/home`} className="of-gateway-link">{t("اوپن‌فاند", "Openfund")}</Link>
      {primary[product].filter(([id]) => TOP_LEVEL.includes(id)).map(([id, fa, en]) => (
        <Link key={id} to={route(locale, product, id)} aria-current={page === id ? "page" : undefined}
          className={page === id ? "active" : ""}>
          {id === "trade" ? t("معاملات", "Trading") : t(fa, en)}
        </Link>
      ))}
      <Link to={route(locale, product, "journal")} className={page === "journal" && !accountsSection ? "active" : ""}
        aria-current={page === "journal" && !accountsSection ? "page" : undefined}>{t("ژورنال", "Journal")}</Link>
      <Link to={accountsHref} className={accountsSection ? "active" : ""}
        aria-current={accountsSection ? "page" : undefined}>{t("حساب‌ها", "Accounts")}</Link>
      <details className="of-terminal-more" key={pathname + search} ref={moreMenu} onKeyDown={event => {
        if (event.key === "Escape") { event.currentTarget.open = false; event.currentTarget.querySelector("summary")?.focus(); }
      }}>
        <summary className={moreActive ? "active" : undefined}>{t("بیشتر", "More")}<svg className="of-more-chevron" viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg></summary>
        <div className="of-terminal-more-links">
          {primary[product].map(([id, fa, en]) => <Link key={id}
            className={TOP_LEVEL.includes(id) ? "of-compact-destination" : page === id ? "active" : undefined}
            aria-current={page === id ? "page" : undefined} to={route(locale, product, id)}>{t(fa, en)}</Link>)}
          <Link className="of-compact-destination" to={`/${locale}/home`}>{t("اوپن‌فاند", "Openfund")}</Link>
          <Link className="of-compact-destination" to={route(locale, product, "journal")}>{t("ژورنال", "Journal")}</Link>
          <Link className="of-compact-destination" to={accountsHref}>{t("حساب‌ها", "Accounts")}</Link>
          {/* reopens the terminal guide at any time (features/guide) */}
          <button type="button" className="uk-button uk-button-text of-guide-entry" onClick={event => {
            const menu = event.currentTarget.closest("details"); if (menu) menu.open = false; openGuide();
          }}>{t("راهنما", "Guide")}</button>
        </div>
      </details>
    </nav>
  );
  return (
    <TerminalContext.Provider
      value={{
        product,
        locale,
        context: context.data,
        refresh: () => setRevision((x) => x + 1),
        t,
        message,
        accounts: directory.accounts,
      }}
    >
      {product === "prop" && context.data?.state?.account && <TradingBridge pricing={context.data?.pricing} accountId={context.data.accountRef}/> }
      <div
        className={`of-terminal of-terminal-compact ${page === "trade" || page === "openchart" ? "of-terminal-trading" : ""} ${page === "dashboard" ? "of-dashboard-page" : ""}`}
        dir={dirOf(locale)}
        data-product={product}
      >
        <a
          href="#terminal-main"
          className="of-skip"
          onClick={(e) => {
            e.preventDefault();
            document.getElementById("terminal-main")?.focus();
          }}
        >
          {t("رفتن به محتوا", "Skip to content")}
        </a>
        {/* the website's announcement bar, when Backstage targets the terminal or portfolio */}
        <AnnouncementBar locale={locale} />
        <header className="of-terminal-header">
          <ReleaseStatus locale={locale}>{version => <div className="of-terminal-top">
            <Link className="of-brand" to={`/${locale}/home`}>
              <img
                src={`${import.meta.env.BASE_URL}assets/mark-mint.svg`}
                alt=""
                width="28"
                height="32"
              />
              <BrandWordmark as="b" />
            </Link>
            {/* Perpetual is inactive and hidden from the interface; the
                product slot shows the one active product (Prop). */}
            <span className="of-product-switch of-product-badge" dir="ltr">
              <i aria-hidden="true" />Openfund Prop
            </span>
            {navigation}
            <TerminalMenu locale={locale} product={product} page={page} accountsHref={accountsHref}
              accountsSection={accountsSection} pathname={pathname} search={search} />
            <HeaderAccountSwitch t={t} locale={locale} signedIn={session.status === "authenticated"}
              accounts={directory.accounts.filter(account => account.product === product)}
              selectedRef={context.data?.accountRef || new URLSearchParams(search).get("account") || undefined} allHref={accountsHref}
              hrefFor={id => {
                const query = new URLSearchParams(search); query.set("account", id);
                query.delete("trade"); query.delete("transaction");
                return pathname + "?" + query;
              }} />
            {product === "prop" && <TelegramShortcut locale={locale} signedIn={session.status === "authenticated"} />}
            <div className="of-terminal-actions">
              {version}
              <SearchTrigger locale={locale} />
              <button
                type="button"
                className="of-daynight"
                aria-pressed={theme === "dark"}
                aria-label={t("تغییر پوسته", "Toggle theme")}
                onClick={() => {
                  const next = currentTheme() === "dark" ? "light" : "dark";
                  chooseTheme(next);
                  setTheme(next);
                }}
                dangerouslySetInnerHTML={{ __html: DAY_NIGHT_MARKUP }}
              />
              {/* same page in the chosen locale; both products in every locale */}
              <LanguageSelect locale={locale} onChange={next =>
                navigate(switchLocalePath(pathname, next) + search)} />
              {/* shared header order: theme · language · wallet (see styles/header-controls.css) */}
              <RainbowConnect />
            </div>
          </div>}</ReleaseStatus>
        </header>
        <main id="terminal-main" tabIndex={-1} className="of-terminal-main">
          {page !== "trade" && page !== "openchart" && (
            <p className="of-product-identity" data-product={product}>
              <b>{product === "prop"
                ? t("اوپن‌فاند پراپ — ارزیابی شبیه‌سازی‌شده", "Openfund Prop — Simulated evaluation")
                : t("اوپن‌فاند پرپچوال — نمای حساب Gains", "Openfund Perpetual — Gains account view")}</b>
              <span>{product === "prop"
                ? t("حساب‌های تمرینی و چالش؛ هیچ تراکنش واقعی ثبت نمی‌شود.", "Practice and challenge accounts; no real transactions are placed.")
                : t("فقط خواندنی · Arbitrum One · اجرای سفارش غیرفعال است.", "Read-only · Arbitrum One · Order execution is disabled.")}</span>
            </p>
          )}
          {page !== "trade" && page !== "openchart" && page !== "purchases" && page !== "certificates" && <Editorial page={page} />}
          {page !== "trade" && page !== "openchart" && context.error && (
            <div role="alert" className="uk-alert uk-alert-danger of-error">
              {t("دریافت حساب ناموفق بود.", "Account could not be loaded.")}{" "}
              <button className="uk-button uk-button-default" onClick={() => setRevision((x) => x + 1)}>
                {t("تلاش دوباره", "Retry")}
              </button>
            </div>
          )}
          <Outlet key={`${product}:${session.user?.id || "guest"}:${new URLSearchParams(search).get("account") || "default"}`} />
        </main>
      </div>
    <GuideModal locale={locale} />
    </TerminalContext.Provider>
  );
}
function Editorial({ page }: { page: string }) {
  const { product, locale, t } = useTerminal(),
    [data, setData] = useState<any>(null),
    [sections, setSections] = useState<any[]>([]);
  useEffect(() => {
    let active = true;
    setData(null);
    setSections([]);
    const load = async () => {
      const [meta, rows] = await Promise.all([
        fetchCmsPageMeta(`${product}-${page}`),
        fetchTerminalSections(product, page),
      ]);
      if (active) {
        setData(meta);
        setSections(rows || []);
        document.title =
          pickRecord(locale, meta?.seoTitle) || `Openfund ${product} · ${page}`;
      }
    };
    void load();
    const timer = setInterval(load, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [product, page, locale]);
  return (
    <section className="of-editorial">
      <div>
        <span className="of-eyebrow" dir="ltr">
          OPENFUND {product.toUpperCase()}
        </span>
        <h1>
          {pickRecord(locale, data?.title) ||
            (() => { const item = primary[product].find((x) => x[0] === page); return item ? t(item[1], item[2]) : ""; })() ||
            t("ژورنال معاملات", "Trade Journal")}
        </h1>
        {pickRecord(locale, data?.description) && <p>{pickRecord(locale, data?.description)}</p>}
      </div>
      {sections.map((s) => (
        <aside className="of-banner" key={s.id}>
          {s.illustration && (
            <img src={`${directusUrl()}/assets/${s.illustration}`} alt="" />
          )}
          <h2>{pickRecord(locale, s.title)}</h2>
          <p>{pickRecord(locale, s.body)}</p>
          {s.supportUrl && (
            <a href={s.supportUrl} target="_blank" rel="noreferrer">
              {t("اطلاعات بیشتر", "Learn more")}
            </a>
          )}
        </aside>
      ))}
    </section>
  );
}
export function AccessGate() {
  const session = useSession(),
    { t, message } = useTerminal();
  return session.status === "authenticated" ? null : (
    <div className="of-empty">
      <h2>{t("ورود به حساب", "Sign in")}</h2>
      <p>{message("signin")}</p>
      <RainbowConnect />
    </div>
  );
}
