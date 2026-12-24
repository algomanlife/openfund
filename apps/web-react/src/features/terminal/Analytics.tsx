import { intlLocale } from '../../i18n/locales'
import { useState } from "react";
import { useTerminal } from "./TerminalContext";
import { money } from "./model";
import DirArrow from '../../ui/DirArrow'
export function Curve({
  points,
  unit = "USD",
  format = money,
}: {
  points: { t: string; cumNetPnl: number }[];
  unit?: string;
  format?: (value: unknown) => string;
}) {
  const { t } = useTerminal();
  if (!points.length)
    return (
      <p>{t("داده‌ای برای نمودار موجود نیست.", "No chart data available.")}</p>
    );
  const values = points.map((p) => p.cumNetPnl),
    min = Math.min(0, ...values),
    max = Math.max(0, ...values),
    height = 160;
  const x = (i: number) => 10 + (i / Math.max(1, points.length - 1)) * 780,
    y = (n: number) =>
      height - 10 - ((n - min) / (max - min || 1)) * (height - 20);
  return (
    <svg
      className="of-curve"
      viewBox={`0 0 800 ${height}`}
      role="img"
      aria-label={t("منحنی سود تحقق‌یافته", "Realized PnL curve")}
    >
      <line
        x1="10"
        x2="790"
        y1={y(0)}
        y2={y(0)}
        stroke="currentColor"
        opacity=".2"
      />
      <path className="of-curve-area" d={`M${x(0)},${y(0)} ${points.map((p, i) => `L${x(i)},${y(p.cumNetPnl)}`).join(" ")} L${x(points.length - 1)},${y(0)} Z`} />
      <polyline
        className="of-curve-line"
        pathLength={1}
        points={points.map((p, i) => `${x(i)},${y(p.cumNetPnl)}`).join(" ")}
        fill="none"
        stroke="var(--of-mint)"
        strokeWidth="2"
      />
      {/* a dot per close while they can be told apart; the value stays in its title */}
      {points.map((p, i) => (
        <circle
          key={i}
          cx={x(i)}
          cy={y(p.cumNetPnl)}
          r={points.length > 60 ? 1.5 : 3}
          fill="var(--of-mint)"
        >
          <title>
            {p.t}: {format(p.cumNetPnl)} {unit}
          </title>
        </circle>
      ))}
    </svg>
  );
}
export function PnlCalendar({
  days,
  onDate,
  countLabel = ["معامله", "trades"],
  format = money,
}: {
  days: any[];
  countLabel?: [string, string];
  format?: (value: unknown) => string;
  onDate: (date: string) => void;
}) {
  const { locale, t } = useTerminal(),
    [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [year, mo] = month.split("-").map(Number),
    count = new Date(Date.UTC(year, mo, 0)).getUTCDate(),
    start = new Date(`${month}-01T00:00:00Z`).getUTCDay();
  const byDay = new Map(days.map((d) => [d.date, d])),
    change = (n: number) =>
      setMonth(
        new Date(Date.UTC(year, mo - 1 + n, 1)).toISOString().slice(0, 7),
      );
  return (
    <div className="of-calendar">
      <div className="of-calendar-nav">
        <button className="uk-button uk-button-default"
          aria-label={t("ماه قبل", "Previous month")}
          onClick={() => change(-1)}
        >
          <DirArrow kind="back" />
        </button>
        <b>
          {new Date(`${month}-01T00:00:00Z`).toLocaleDateString(
            `${intlLocale(locale)}-u-ca-gregory`,
            { month: "long", year: "numeric", timeZone: "UTC" },
          )}{" "}
          · UTC
        </b>
        <button className="uk-button uk-button-default"
          aria-label={t("ماه بعد", "Next month")}
          onClick={() => change(1)}
        >
          <DirArrow kind="forward" />
        </button>
        <input className="uk-input"
          aria-label={t("انتخاب ماه", "Choose month")}
          type="month"
          value={month}
          onChange={(e) => e.target.value && setMonth(e.target.value)}
        />
      </div>
      <div className="of-calendar-grid">
        {(locale === "fa"
          ? [
              "یکشنبه",
              "دوشنبه",
              "سه‌شنبه",
              "چهارشنبه",
              "پنجشنبه",
              "جمعه",
              "شنبه",
            ]
          : locale === "en"
            ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
            /* ar / ru / zh-CN: the platform's own weekday names (Sunday first) */
            : Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(intlLocale(locale), { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2026, 10, 1 + i))))
        ).map((d) => (
          <small key={d}>{d}</small>
        ))}
        {Array.from({ length: start }, (_, i) => (
          <span key={`pad${i}`} />
        ))}
        {Array.from({ length: count }, (_, i) => {
          const date = `${month}-${String(i + 1).padStart(2, "0")}`,
            d = byDay.get(date);
          return (
            <button
              key={date}
              className="of-calendar-day"
              onClick={() => onDate(date)}
              aria-label={`${date}: ${d?.trades || 0} ${t(...countLabel)}`}
            >
              <span>{i + 1}</span>
              {d && (
                <>
                  <b
                    dir="ltr"
                    className={d.netPnl >= 0 ? "positive" : "negative"}
                  >
                    {format(d.netPnl)}
                  </b>
                  <small>
                    {d.trades} {t(...countLabel)}
                  </small>
                </>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Recovered round-eight gauge geometry; values remain server journal ratios. */
export function RatioGauge({value,label}:{value:number|null|undefined;label:string}) {
  if(value == null || !Number.isFinite(value)) return <b dir="ltr">—</b>;
  const ratio=Math.max(0,Math.min(1,value)),radius=40;
  const point=(angle:number)=>`${50+radius*Math.cos(angle)},${50+radius*Math.sin(angle)}`;
  const start=Math.PI*.75,end=Math.PI*2.25,angle=start+(end-start)*ratio;
  return <svg className="of-ratio-gauge" viewBox="0 0 100 86" role="img" aria-label={`${label}: ${(value*100).toFixed(1)}%`}>
    <path d={`M ${point(start)} A 40 40 0 1 1 ${point(end)}`} fill="none" stroke="var(--of-line)" strokeWidth="7" strokeLinecap="round"/>
    {ratio>0&&<path d={`M ${point(start)} A 40 40 0 ${angle-start>Math.PI?1:0} 1 ${point(angle)}`} fill="none" stroke="var(--of-mint)" strokeWidth="7" strokeLinecap="round"/>}
    <text x="50" y="53" textAnchor="middle" fill="currentColor" fontSize="16">{(value*100).toFixed(1)}%</text>
  </svg>;
}
