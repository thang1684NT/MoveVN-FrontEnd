import { getFormatLocale } from "@/i18n/formatLocale";

export type TrendBarItem = Record<string, number | string>;

type TrendBarsProps = {
  items: TrendBarItem[];
  maxValue: number;
  valueKey: string;
  /** Formats the value used in the native tooltip (and any custom text). */
  formatValue?: (value: number) => string;
  /** Overrides the default bar gradient when a panel needs a different tone. */
  barClassName?: string;
};

const DEFAULT_BAR_CLASS =
  "bg-gradient-to-t from-brand-700 via-violet-500 to-fuchsia-400 shadow-sm transition group-hover:from-brand-800";

function formatShortDate(value: string) {
  return new Intl.DateTimeFormat(getFormatLocale(), { day: "2-digit", month: "2-digit" }).format(new Date(value));
}

export default function TrendBars({
  barClassName,
  formatValue,
  items,
  maxValue,
  valueKey,
}: TrendBarsProps) {
  const format = formatValue ?? ((value: number) => new Intl.NumberFormat(getFormatLocale()).format(value));

  return (
    <div className="flex h-40 items-end gap-2">
      {items.map((item) => {
        const value = Number(item[valueKey] ?? 0);
        const height = maxValue === 0 ? 4 : Math.max(4, Math.round((value / maxValue) * 100));
        const label = String(item.date ?? item.month ?? "");

        return (
          <div key={label} className="group flex min-w-0 flex-1 flex-col items-center gap-2">
            <div className="flex h-28 w-full items-end rounded-md bg-surface-base px-1">
              <div
                className={barClassName ? `w-full rounded-t-md ${barClassName}` : `w-full rounded-t-md ${DEFAULT_BAR_CLASS}`}
                style={{ height: `${height}%` }}
                title={`${label}: ${format(value)}`}
              />
            </div>
            <span className="max-w-full truncate text-caption font-medium text-text-muted">
              {label.includes("-") ? formatShortDate(label) : label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
