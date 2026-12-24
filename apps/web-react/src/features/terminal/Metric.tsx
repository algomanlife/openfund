import { money } from "./model";

/** One labelled figure of an account summary (dashboard, challenge panel,
 *  portfolio). A leaf module: the panels that show metrics import it here,
 *  so they no longer import each other (ADR 0068, TD-08). */
export function Metric({ label, value, format = money, unit, tone }: { label: string; value: unknown; format?: (v: unknown) => string; unit?: string; tone?: boolean }) {
  const n = Number(value), gain = tone && value != null && Number.isFinite(n) && n !== 0;
  return (
    <div className="of-metric" data-tone={gain ? (n > 0 ? "pos" : "neg") : undefined}>
      <span>{label}</span>
      <b dir="ltr">{gain && n > 0 ? "+" : ""}{format(value)}{unit && value != null && <small> {unit}</small>}</b>
    </div>
  );
}
