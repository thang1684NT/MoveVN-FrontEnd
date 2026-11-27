import { getFormatLocale } from "@/i18n/formatLocale";

export type TrendBarItem = Record<string, number | string>;

export type TrendBarSeries = {
  valueKey: string;
  className: string;
  label?: string;
};

type TrendBarsProps = {
  items: TrendBarItem[];
  maxValue: number;
  valueKey?: string;
  /** Formats the value used in the native tooltip (and any custom text). */
  formatValue?: (value: number) => string;
  /** Overrides the default bar gradient when a panel needs a different tone. */
  barClassName?: string;
  /** Optional stacked segments. Their values share one column and the common chart scale. */
  series?: TrendBarSeries[];
  /** Renders each series as its own side-by-side column for each date. */
  seriesLayout?: "stacked" | "grouped";
  /** Native hover tooltip for stacked charts. */
  formatTooltip?: (item: TrendBarItem, total: number) => string;
  /** Native hover tooltip for an individual grouped column. */
  formatSeriesTooltip?: (item: TrendBarItem, series: TrendBarSeries, value: number) => string;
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
  series,
  seriesLayout = "stacked",
  valueKey,
  formatTooltip,
  formatSeriesTooltip,
}: TrendBarsProps) {
  const format = formatValue ?? ((value: number) => new Intl.NumberFormat(getFormatLocale()).format(value));

  return (
    <div className="flex h-40 items-end gap-2">
      {items.map((item) => {
        const stackedValues = series?.map((segment) => ({
          ...segment,
          value: Number(item[segment.valueKey] ?? 0),
        }));
        const value = stackedValues
          ? stackedValues.reduce((sum, segment) => sum + segment.value, 0)
          : Number(item[valueKey ?? ""] ?? 0);
        const height = maxValue === 0 ? 4 : Math.max(4, Math.round((value / maxValue) * 100));
        const label = String(item.date ?? item.month ?? "");
        const title = formatTooltip?.(item, value) ?? `${label}: ${format(value)}`;
        const isGrouped = seriesLayout === "grouped" && stackedValues !== undefined;

        return (
          <div key={label} className="group flex min-w-0 flex-1 flex-col items-center gap-2">
            <div className="flex h-28 w-full items-end rounded-md bg-surface-base px-1">
              {isGrouped ? (
                <div className="flex h-full w-full items-end gap-1">
                  {stackedValues.map((segment) => {
                    const segmentHeight = maxValue === 0 ? 4 : Math.max(4, Math.round((segment.value / maxValue) * 100));
                    return (
                      <div
                        key={segment.valueKey}
                        className={`min-w-0 flex-1 rounded-t-md shadow-sm transition group-hover:brightness-110 ${segment.className}`}
                        style={{ height: `${segmentHeight}%` }}
                        title={formatSeriesTooltip?.(item, segment, segment.value)
                          ?? `${label} · ${segment.label ?? segment.valueKey}: ${format(segment.value)}`}
                      />
                    );
                  })}
                </div>
              ) : stackedValues ? (
                <div
                  className={`flex w-full flex-col-reverse overflow-hidden rounded-t-md shadow-sm transition ${value === 0 ? DEFAULT_BAR_CLASS : "group-hover:brightness-110"}`}
                  style={{ height: `${height}%` }}
                  title={title}
                >
                  {stackedValues.map((segment) => segment.value > 0 && (
                    <div
                      key={segment.valueKey}
                      className={`w-full shrink-0 ${segment.className}`}
                      style={{ height: `${(segment.value / value) * 100}%` }}
                    />
                  ))}
                </div>
              ) : (
                <div
                  className={barClassName ? `w-full rounded-t-md ${barClassName}` : `w-full rounded-t-md ${DEFAULT_BAR_CLASS}`}
                  style={{ height: `${height}%` }}
                  title={title}
                />
              )}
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
