import { money } from "./model";

/** One labelled figure of an account summary (dashboard, challenge panel,
 *  portfolio). A leaf module: the panels that show metrics import it here,
 *  so they no longer import each other (ADR 0068, TD-08). */
export function Metric({ label, value, format = money }: { label: string; value: unknown; format?: (v: unknown) => string }) {
  return (
    <div className="of-metric">
      <span>{label}</span>
      <b dir="ltr">{format(value)}</b>
    </div>
  );
}
