import { parseTags } from "../../data/tags";
import { journalParts, journalFileLimit } from "../../data/journalBackup";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useSession } from "../../session/useOpenfundSession";
import { AccessGate } from "./TerminalShell";
import { useTerminal } from "./TerminalContext";
import { api, apiErrorText, download, useResource } from "./model";
import { GainsAnalytics } from "./GainsPortfolio";
import { PnlCalendar } from "./Analytics";
import { AccountCards, AccountPicker } from "./Accounts";
import { JournalAnalytics, JOURNAL_CARD_LABELS } from "./JournalAnalytics";
import ProductPortfolio from "./Portfolio";
import { SideTag } from "./recordParts";
import { shortDate, signed as signedMoney, toneOf } from "./dashboardParts";
import "./records.css";
/* the trader's own calendar day; toISOString() would give the UTC day */
export const localDay = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const empty = () => ({
  id: crypto.randomUUID(),
  title: "",
  body: "",
  date: localDay(),
  tags: "",
  classification: "",
  tradeId: "",
  version: undefined as number | undefined,
});
function JournalEntries({ kind = "", picker = true }: { kind?: string; picker?: boolean }) {
  const { product, context, t, message, locale } = useTerminal(),
    session = useSession(),
    [params] = useSearchParams(),
    [draft, setDraft] = useState(() => ({
      ...empty(),
      date: params.get("date") || empty().date,
      classification: kind,
      tradeId: params.get("trade") || "",
      body: params.get("transaction")
        ? `https://arbiscan.io/tx/${params.get("transaction")}`
        : "",
    })),
    [editing, setEditing] = useState(
      !!params.get("trade") || !!params.get("transaction"),
    ),
    [filter, setFilter] = useState({ search: "", from: params.get("date") || "", to: params.get("date") || "" }),
    [page, setPage] = useState(0),
    [revision, setRevision] = useState(0),
    [error, setError] = useState(""),
    [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false),
    [calendar, setCalendar] = useState(false),
    file = useRef<HTMLInputElement>(null);
  const signed = session.status === "authenticated",
    query = new URLSearchParams(
      Object.entries({ ...filter, classification: kind }).filter(([, v]) => v),
    ).toString(),
    journal = useResource(
      product,
      signed ? `/journal?${query}&limit=20&offset=${page * 20}` : null,
      revision,
    ),
    overview = useResource(
      product,
      signed && product === "prop" ? `/overview?${query}` : null,
      revision,
    ),
    trade = useResource(
      product,
      signed && draft.tradeId
        ? `/trades/${encodeURIComponent(draft.tradeId)}`
        : null,
    );
  const [backup, setBackup] = useState<{ scope: string; parts: string[] } | null>(null);
  const scope = JSON.stringify([product, context?.accountRef, query, session.status, context?.wallet]);
  /* a delete can empty the last page: go to the last page that exists */
  const total = journal.data?.total;
  useEffect(() => {
    if (total != null) setPage((x) => Math.min(x, Math.max(0, Math.ceil(total / 20) - 1)));
  }, [total]);
  const changeFilter = (k: string, v: string) => {
    setFilter((x) => ({ ...x, [k]: v }));
    setPage(0);
  };
  if (!signed) return <AccessGate />;
  const readOnly = context?.state?.account?.status === "permanently_disabled";
  const work = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError("");
    setStatus("");
    try {
      await fn();
      setRevision((x) => x + 1);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const save = () =>
    work(async () => {
      await api(product, "/journal", {
        method: "PUT",
        body: JSON.stringify({
          ...draft,
          tags: parseTags(draft.tags),
          tradeId: draft.tradeId || null,
        }),
      });
      setEditing(false);
      setDraft({ ...empty(), classification: kind });
      setStatus(t("یادداشت ذخیره شد.", "Entry saved."));
    });
  const exportAll = () =>
    work(async () => {
      setBackup(null);
      const entries: any[] = [];
      let offset = 0,
        total = 0;
      do {
        const r = await api(
          product,
          `/journal?${query}&limit=100&offset=${offset}`,
        );
        entries.push(...r.entries);
        offset += 100;
        total = r.total;
      } while (offset < total);
      const parts = journalParts({ product, accountRef: context.accountRef, exportedAt: new Date().toISOString() }, entries);
      if (parts.length === 1) download(`${product}-journal.json`, parts[0], "application/json");
      else setBackup({ scope, parts });
    });
  return (
    <>
      <div className="of-account-bar of-records-bar">
        {picker && <AccountPicker />}
        <button className="uk-button uk-button-primary"
          disabled={readOnly}
          onClick={() => {
            setDraft({ ...empty(), classification: kind });
            setEditing(true);
            setError("");
          }}
        >
          {t("یادداشت جدید", "New entry")}
        </button>
        <button className="uk-button uk-button-default" disabled={busy || !context} onClick={exportAll}>
          {t("خروجی JSON", "Export JSON")}
        </button>
        <button className="uk-button uk-button-default"
          disabled={busy || !context || readOnly}
          onClick={() => file.current?.click()}
        >
          {t("ورود JSON", "Import JSON")}
        </button>
        <button className="uk-button uk-button-default" aria-pressed={calendar} onClick={() => setCalendar((x) => !x)}>
          {t("تقویم و آمار", "Calendar & statistics")}
        </button>
        <input
          hidden
          ref={file}
          type="file"
          accept=".json,application/json"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            void work(async () => {
              if (f.size > journalFileLimit) throw new Error("import_too_large");
              const data = JSON.parse(await f.text());
              if (
                data.format !== "openfund-journal-v1" ||
                data.product !== product ||
                data.accountRef !== context.accountRef ||
                !Array.isArray(data.entries)
              )
                throw new Error("invalid_import_scope");
              let imported = 0,
                skipped = 0;
              for (let i = 0; i < data.entries.length; i += 50) {
                const r = await api(product, "/journal/import", {
                  method: "POST",
                  body: JSON.stringify({
                    ...data,
                    entries: data.entries.slice(i, i + 50),
                  }),
                }).catch((e) => {
                  /* the earlier batches are saved: say so and show them */
                  if (imported + skipped) {
                    setStatus(
                      `${t("وارد شد", "Imported")}: ${imported} · ${t("تکراری", "Skipped")}: ${skipped} / ${data.entries.length}. ${t("ورود کامل نشد. همین فایل را دوباره وارد کن؛ یادداشت‌های واردشده تکرار نمی‌شوند.", "The import did not finish. Import the same file again; entries already imported are skipped.")}`,
                    );
                    setRevision((x) => x + 1);
                  }
                  throw e;
                });
                imported += r.imported;
                skipped += r.skipped;
              }
              setStatus(
                `${t("وارد شد", "Imported")}: ${imported} · ${t("تکراری", "Skipped")}: ${skipped}`,
              );
            });
          }}
        />
      </div>
      {backup?.scope === scope && <div role="group">
        <p>{t("همهٔ بخش‌ها را دانلود کنید و برای بازیابی، هر بخش را جداگانه وارد کنید.", "Download all parts. To restore, import each file separately.")}</p>
        {backup.parts.map((part, i) => {
          const name = `${product}-journal-${i + 1}-of-${backup.parts.length}.json`;
          return <button key={name} type="button" className="uk-button uk-button-default"
            onClick={() => download(name, part, "application/json")}>{name}</button>;
        })}
      </div>}
      {message("journalImport") && <p className="of-muted">{message("journalImport")}</p>}
      <div className="of-filters of-record-filters">
        <label className="is-wide">
          {t(
            "جست‌وجوی متن، تگ یا طبقه‌بندی",
            "Search text, tags or classification",
          )}
          <input className="uk-input"
            type="search"
            value={filter.search}
            onChange={(e) => changeFilter("search", e.target.value)}
          />
        </label>
        <label>
          {t("از تاریخ", "From")}
          <input className="uk-input"
            type="date"
            value={filter.from}
            onChange={(e) => changeFilter("from", e.target.value)}
          />
        </label>
        <label>
          {t("تا تاریخ", "To")}
          <input className="uk-input"
            type="date"
            value={filter.to}
            onChange={(e) => changeFilter("to", e.target.value)}
          />
        </label>
        <button className="uk-button uk-button-default" onClick={() => setRevision((x) => x + 1)}>
          {t("به‌روزرسانی", "Refresh")}
        </button>
      </div>
      {(error || journal.error) && (
        <p role="alert" className="uk-alert uk-alert-danger of-error">
          {apiErrorText(error || journal.error, t)}
        </p>
      )}
      {status && <p role="status">{status}</p>}
      {journal.loading && (
        <p role="status">{t("در حال بارگذاری…", "Loading…")}</p>
      )}
      {calendar && product === "perpetual" && <GainsAnalytics />}
      {calendar && product === "prop" && (
        <section className="uk-card uk-card-default uk-card-body of-panel">
          <h2>
            {t("آمار روزانهٔ معاملات", "Daily trade statistics")} · <bdi>{context?.state?.account?.currency || "USD"}</bdi>
          </h2>
          <PnlCalendar
            days={overview.data?.daily || []}
            onDate={(date) => {
              setFilter((x) => ({ ...x, from: date, to: date }));
              setPage(0);
              /* unsaved work is never dropped: a new note keeps its text and moves to
                 the chosen day; a saved note being edited stays as it is */
              setDraft((x) => !editing || !(x.version || x.title || x.body || x.tags || x.tradeId)
                ? { ...empty(), classification: kind, date }
                : x.version ? x : { ...x, date });
              setEditing(true);
            }}
          />
        </section>
      )}
      {editing && (
        <form
          aria-disabled={readOnly}
          className="uk-card uk-card-default uk-card-body of-panel of-journal-editor"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <h2>{t("یادداشت ژورنال", "Journal entry")}</h2>
          <label className="is-title">
            {t("عنوان", "Title")}
            <input className="uk-input"
              required
              maxLength={160}
              value={draft.title}
              onChange={(e) =>
                setDraft((x) => ({ ...x, title: e.target.value }))
              }
            />
          </label>
          <label>
            {t("تاریخ", "Date")}
            <input className="uk-input"
              required
              type="date"
              value={draft.date}
              onChange={(e) =>
                setDraft((x) => ({ ...x, date: e.target.value }))
              }
            />
          </label>
          <label className="is-wide">
            {t("یادداشت خصوصی", "Private notes")}
            <textarea className="uk-textarea"
              aria-label={t("یادداشت خصوصی", "Private notes")}
              rows={8}
              maxLength={10000}
              value={draft.body}
              onChange={(e) =>
                setDraft((x) => ({ ...x, body: e.target.value }))
              }
            />
          </label>
          <label>
            {t("تگ‌ها با کاما", "Tags, comma separated")}
            <input className="uk-input"
              value={draft.tags}
              onChange={(e) =>
                setDraft((x) => ({ ...x, tags: e.target.value }))
              }
            />
          </label>
          <label>
            {t("طبقه‌بندی یا استراتژی", "Classification or strategy")}
            <input className="uk-input"
              maxLength={80}
              value={draft.classification}
              onChange={(e) =>
                setDraft((x) => ({ ...x, classification: e.target.value }))
              }
            />
          </label>
          {product === "prop" && (
            <>
              <label>
                {t("شناسهٔ معامله (اختیاری)", "Trade ID (optional)")}
                <input className="uk-input"
                  value={draft.tradeId}
                  onChange={(e) =>
                    setDraft((x) => ({ ...x, tradeId: e.target.value }))
                  }
                />
              </label>
              {trade.data && (
                <p className="of-record-linked" data-tone={toneOf(trade.data.trade.netPnl)}>
                  <b><bdi>{trade.data.trade.symbol}</bdi></b> <SideTag side={trade.data.trade.direction} />
                  <bdi dir="ltr">
                    {signedMoney(trade.data.trade.netPnl)}{" "}
                    {context?.state?.account?.currency || "USD"}
                  </bdi>
                </p>
              )}
              {trade.error && (
                <p role="alert">
                  {t(
                    "معامله پیدا نشد یا متعلق به این حساب نیست.",
                    "Trade not found or not owned by this account.",
                  )}
                </p>
              )}
            </>
          )}
          <div className="of-actions">
            <button className="uk-button uk-button-primary" type="submit" disabled={busy || readOnly}>
              {t("ذخیره", "Save")}
            </button>
            <button className="uk-button uk-button-default" type="button" onClick={() => setEditing(false)}>
              {t("انصراف", "Cancel")}
            </button>
          </div>
        </form>
      )}
      <div className="of-journal-list">
        {journal.data?.entries.map((entry: any) => (
          <article className="uk-card uk-card-default uk-card-body of-panel of-record-note" key={entry.id}>
            <header>
              <time dateTime={entry.date}>{shortDate(`${entry.date}T12:00:00`, locale)}</time>
              {entry.classification && <span className="of-record-kind">{entry.classification}</span>}
            </header>
            <h2 dir="auto">{entry.title}</h2>
            {entry.body && <p className="of-note-body" dir="auto">{entry.body}</p>}
            {entry.tags.length > 0 && <div className="of-record-tags">
              {entry.tags.map((tag: string) => (
                <button
                  key={tag}
                  className="uk-label of-tag"
                  onClick={() => changeFilter("search", tag)}
                >
                  {tag}
                </button>
              ))}
            </div>}
            {entry.tradeId && (
              <p className="of-record-ids">
                {t("معاملهٔ مرتبط", "Linked trade")}: <bdi>{entry.tradeId}</bdi>
              </p>
            )}
            <div className="of-actions">
              <button className="uk-button uk-button-default"
                disabled={readOnly}
                onClick={() => {
                  setDraft({
                    ...entry,
                    tags: entry.tags.join(", "),
                    tradeId: entry.tradeId || "",
                  });
                  setEditing(true);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              >
                {t("ویرایش", "Edit")}
              </button>
              <button className="uk-button uk-button-default"
                disabled={busy || readOnly}
                onClick={() =>
                  confirm(t("این یادداشت برای همیشه حذف شود؟", "Delete this entry permanently?")) && work(async () => {
                    await api(
                      product,
                      `/journal/${entry.id}?version=${entry.version}`,
                      { method: "DELETE" },
                    );
                    setStatus(t("یادداشت حذف شد.", "Entry deleted."));
                  })
                }
              >
                {t("حذف یادداشت", "Delete entry")}
              </button>
            </div>
          </article>
        ))}
      </div>
      {journal.data?.total === 0 && (
        <div className="of-empty">
          <p>
            {message("emptyJournal") ||
              t("یادداشتی یافت نشد.", "No entries found.")}
          </p>
        </div>
      )}
      <div className="of-pagination">
        <button className="uk-button uk-button-default" disabled={page === 0} onClick={() => setPage((x) => x - 1)}>
          {t("قبلی", "Previous")}
        </button>
        <span>
          {page + 1} / {Math.max(1, Math.ceil((journal.data?.total || 0) / 20))}
        </span>
        <button className="uk-button uk-button-default"
          disabled={(page + 1) * 20 >= (journal.data?.total || 0)}
          onClick={() => setPage((x) => x + 1)}
        >
          {t("بعدی", "Next")}
        </button>
      </div>
    </>
  );
}

const sections = [
  ["dashboard", "داشبورد", "Dashboard"],
  ["calendar", "تقویم", "Calendar"],
  ["daily", "ژورنال روزانه", "Daily Journal"],
  ["trades", "معاملات", "Trades"],
  ["reports", "گزارش‌ها", "Reports"],
  ["firms", "شرکت‌های پراپ", "Prop Firms"],
  ["notebook", "دفتر یادداشت", "Notebook"],
  ["playbooks", "پلن‌های معاملاتی", "Playbooks"],
  ["progress", "پیشرفت", "Progress"],
  ["missed", "فرصت‌های ازدست‌رفته", "Missed Trades"],
  ["import", "ورود اطلاعات", "Import"],
  ["accounts", "حساب‌ها", "Accounts"],
  ["settings", "تنظیمات", "Settings"],
];
/* 16px stroke icons for the journal sidebar (decorative; the label names the section) */
const SECTION_ICONS: Record<string, string> = {
  dashboard: "M2.5 2.5h4.5v5.5H2.5zM9 2.5h4.5v3H9zM9 7.5h4.5v6H9zM2.5 10h4.5v3.5H2.5z",
  calendar: "M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 2v3M10.5 2v3M5 9h1.5M7.5 9H9M10 9h1.5M5 11.5h1.5M7.5 11.5H9",
  daily: "M3.5 2.5h7l2 2v9h-9zM5.5 6.5h5M5.5 9h5M5.5 11.5h3",
  trades: "M2 11l3.5-3.5 2.5 2.5L13.5 4.5M10 4.5h3.5V8",
  reports: "M2.5 13.5h11M4 13.5V8M7 13.5V4.5M10 13.5V7M13 13.5V2.5",
  firms: "M2.5 13.5h11M3.5 13.5V5.5L8 2.5l4.5 3v8M6 13.5v-3h4v3M6 7h.01M10 7h.01",
  notebook: "M4 2.5h8.5v11H4zM4 5H2.5M4 8H2.5M4 11H2.5M6.5 5.5h4M6.5 8h3",
  playbooks: "M2.5 3.5c2-1 3.8-1 5.5 0v10c-1.7-1-3.5-1-5.5 0zM13.5 3.5c-2-1-3.8-1-5.5 0v10c1.7-1 3.5-1 5.5 0z",
  progress: "M8 13.5a5.5 5.5 0 1 1 5.5-5.5M8 8l3-3M13.5 11.5v2h-2",
  missed: "M8 2.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM8 5v3.5l2 1.5M3 3l10 10",
  import: "M8 2.5v7M5 6.5l3 3 3-3M2.5 10.5v3h11v-3",
  accounts: "M2.5 4.5h11v8h-11zM2.5 7h11M10 10h1.5M4.5 2.5h7",
  settings: "M8 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4",
};
export default function ProductJournal() {
  const { context, t } = useTerminal(),
    session = useSession(),
    [params, setParams] = useSearchParams();
  const section =
    params.get("section") ||
    (params.get("trade") || params.get("transaction")
      ? "notebook"
      : "dashboard");
  const kinds: Record<string, string> = {
    daily: "daily",
    playbooks: "playbook",
    progress: "progress",
    missed: "missed_trade",
    firms: "prop_firm",
  };
  if (session.status !== "authenticated") return <AccessGate />;
  return (
    <div className="of-journal-workspace of-records">
      <aside className="of-journal-nav">
        <b>{t("ژورنال معاملات", "Trade Journal")}</b>
        <nav className="of-tabs of-tabs-vertical" aria-label="Journal sections">
          {sections.map(([id, fa, en]) => (
            <button
              key={id}
              aria-current={section === id ? "page" : undefined}
              onClick={() => {
                const next = new URLSearchParams(params);
                next.set("section", id);
                next.delete("view");
                next.delete("trade");
                next.delete("transaction");
                setParams(next);
              }}
            >
              <svg className="of-journal-icon" viewBox="0 0 16 16" aria-hidden="true"><path d={SECTION_ICONS[id]} /></svg>
              <span>{t(fa, en)}</span>
            </button>
          ))}
        </nav>
      </aside>
      <div className="of-journal-content" key={section}>
        <h2>
          {t(
            sections.find((r) => r[0] === section)?.[1] || "",
            sections.find((r) => r[0] === section)?.[2] || "",
          )}
        </h2>
        {context?.state?.account?.status === "permanently_disabled" && (
          <p role="status">
            {t("این ژورنال فقط خواندنی است.", "This journal is read-only.")}
          </p>
        )}
        {params.get("view") === "all" ? (
          <>
            <div className="of-account-bar of-records-bar"><AccountPicker /></div>
            <p>
              {t(
                "نمای تجمیعی با حفظ تفکیک حساب‌ها؛ موجودی‌های ناشناخته با هم جمع نمی‌شوند.",
                "Aggregated directory with account attribution. Unknown balances and distinct collateral units are not combined.",
              )}
            </p>
            <AccountCards />
          </>
        ) : ["dashboard", "calendar", "reports"].includes(section) ? (
          <JournalAnalytics
            calendarOnly={section === "calendar"}
            reports={section === "reports"}
          />
        ) : section === "trades" ? (
          <ProductPortfolio />
        ) : section === "accounts" ? (
          <AccountCards />
        ) : section === "settings" ? (
          <JournalSettings />
        ) : (
          <>
            {section === "progress" && <JournalAnalytics />}
            {section === "firms" && (
              <p>
                {t(
                  "یادداشت‌های خصوصی دربارهٔ شرکت‌های پراپ؛ وضعیت حساب‌ها در بخش حساب‌ها قابل مشاهده است.",
                  "Private prop-firm research notes. Owned challenge status is available in Accounts.",
                )}
              </p>
            )}
            {section === "import" && (
              <p>
                {t(
                  "بازیابی یادداشت‌های همین حساب؛ ورود دادهٔ مالی مجاز نیست.",
                  "Restore metadata for this account. Imports never create trades, balances or performance.",
                )}
              </p>
            )}
            <JournalEntries key={`${section}:${params.get("date") || ""}:${params.get("trade") || ""}:${params.get("transaction") || ""}`} kind={kinds[section] || ""} picker={section !== "progress"} />
          </>
        )}
      </div>
    </div>
  );
}
const RANGES = ["7D", "30D", "90D", "YTD", "All"];
function JournalSettings() {
  /* A form over the existing preference model ({ range, layout, hidden })
     and the existing GET/PUT /preferences API. Unknown fields that the
     server may return are kept in the payload; the raw record stays
     available as a read-only troubleshooting view. */
  const { product, context, t } = useTerminal(),
    prefs = useResource(product, "/preferences"),
    [draft, setDraft] = useState<any>(null),
    [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false);
  const readOnly = context?.state?.account?.status === "permanently_disabled";
  const current = draft ?? prefs.data ?? null;
  const hidden: string[] = Array.isArray(current?.hidden) ? current.hidden : [];
  const edit = (patch: any) => { setDraft({ ...(current || {}), ...patch }); setStatus(""); };
  const save = async (body: any, done: string) => {
    setBusy(true);
    try {
      await api(product, "/preferences", { method: "PUT", body: JSON.stringify(body) });
      setDraft(body);
      setStatus(done);
    } catch (e) {
      setStatus((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const disabled = readOnly || busy || !current;
  return (
    <section className="uk-card uk-card-default uk-card-body of-panel of-journal-settings">
      <div className="of-account-bar of-records-bar"><AccountPicker /></div>
      <dl className="of-settings-facts">
        <div><dt>{t("مرز روز معاملاتی", "Trading day boundary")}</dt><dd>UTC</dd></div>
        <div><dt>{t("واحد حساب", "Account currency")}</dt><dd>{context?.state?.account?.currency || t("وثیقهٔ بومی پروتکل", "Native protocol collateral")}</dd></div>
        <div><dt>{t("حساب انتخاب‌شده", "Selected account")}</dt><dd><bdi className="of-account-ref">{context?.accountRef || "—"}</bdi></dd></div>
      </dl>
      {prefs.error && <p role="alert" className="uk-alert uk-alert-danger of-error">{t("دریافت تنظیمات ناموفق بود.", "Preferences could not be loaded.")}</p>}
      <form
        className="of-settings-form"
        onSubmit={(e) => { e.preventDefault(); if (current) void save({ ...current, hidden }, t("تنظیمات ذخیره شد.", "Preferences saved.")); }}
      >
        <fieldset disabled={disabled}>
          <legend>{t("بازهٔ زمانی پیش‌فرض", "Default date range")}</legend>
          <div className="of-tabs of-tabs-segmented of-tabs-small of-segmented" role="radiogroup" aria-label={t("بازهٔ زمانی پیش‌فرض", "Default date range")}>
            {RANGES.map((v) => (
              <button type="button" role="radio" key={v} aria-checked={current?.range === v} aria-pressed={current?.range === v} onClick={() => edit({ range: v })}>{v}</button>
            ))}
          </div>
        </fieldset>
        <fieldset disabled={disabled}>
          <legend>{t("چیدمان داشبورد", "Dashboard layout")}</legend>
          <div className="of-settings-options">
            {[["comfortable", "راحت", "Comfortable"], ["compact", "فشرده", "Compact"]].map(([v, fa, en]) => (
              <label key={v}><input className="uk-radio" type="radio" name="journal-layout" value={v} checked={current?.layout === v} onChange={() => edit({ layout: v })} /> {t(fa, en)}</label>
            ))}
          </div>
        </fieldset>
        <fieldset disabled={disabled}>
          <legend>{t("کارت‌های نمایش‌داده‌شده", "Visible cards")}</legend>
          <div className="of-settings-options">
            {JOURNAL_CARD_LABELS.map(([en, fa]) => (
              <label key={en}>
                <input className="uk-checkbox" type="checkbox" checked={!hidden.includes(en)} onChange={(e) => edit({ hidden: e.target.checked ? hidden.filter((v) => v !== en) : [...hidden, en] })} /> {t(fa, en)}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="of-settings-actions">
          <button type="submit" className="uk-button uk-button-primary" disabled={disabled || !draft}>{t("ذخیرهٔ تنظیمات", "Save preferences")}</button>
          <button
            type="button"
            className="uk-button uk-button-default"
            disabled={disabled}
            onClick={() => void save({ ...(current || {}), range: "All", layout: "comfortable", hidden: [] }, t("تنظیمات نمایش بازگردانی شد.", "Display preferences restored."))}
          >
            {t("بازگردانی تنظیمات نمایش", "Restore display preferences")}
          </button>
        </div>
        {status && <p role="status">{status}</p>}
      </form>
      <details className="of-settings-raw">
        <summary>{t("دادهٔ خام (عیب‌یابی)", "Raw data (troubleshooting)")}</summary>
        <pre dir="ltr">{JSON.stringify(prefs.data, null, 2)}</pre>
      </details>
    </section>
  );
}
