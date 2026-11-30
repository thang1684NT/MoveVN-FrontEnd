import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/utils/cn";
import { formatCount } from "./dashboardFormat";

type Point = { label: string; shortLabel?: string; value: number };
export type ChartSlice = { key: string; label: string; value: number; color: string };

const pointValue = (point: Point) => `${point.label} · ${formatCount(point.value)}`;

export function TrendChart({ data, formatValue = formatCount }: { data: Point[]; formatValue?: (value: number) => string }) {
  const { t } = useTranslation("operationsDashboard");
  const gradient = useId();
  const [picked, setPicked] = useState<number | null>(null);
  const peak = Math.max(0, ...data.map((point) => point.value));
  const ceiling = Math.max(4, Math.ceil(peak / 4) * 4);
  const points = data.map((point, index) => ({ x: data.length === 1 ? 300 : 18 + index * 564 / (data.length - 1), y: 154 - 142 * point.value / ceiling }));
  const line = points.map(({ x, y }, index) => `${index === 0 ? "M" : "L"}${x},${y}`).join(" ");
  const selected = data[picked ?? data.length - 1];

  if (data.length === 0) return <p className="px-5 py-12 text-center text-sm text-text-muted">{t("noChartData")}</p>;

  return <div className="space-y-3 px-4 pb-5 sm:px-5">
    <p className="flex min-h-6 items-center gap-2 text-xs text-text-muted">
      <span className="size-2 rounded-full bg-brand-500" />{selected?.label}
      <strong className="text-sm font-bold tabular-nums text-text-primary">{selected && formatValue(selected.value)}</strong>
    </p>
    <div className="flex gap-2">
      <div aria-hidden="true" className="flex shrink-0 flex-col justify-between pt-1 text-[10px] tabular-nums text-text-muted">
        {[ceiling, ceiling / 2, 0].map((n) => <span key={n}>{formatValue(n)}</span>)}
      </div>
      <div className="relative min-w-0 flex-1">
        <svg viewBox="0 0 600 164" preserveAspectRatio="none" className="block h-44 w-full overflow-visible" aria-hidden="true">
          <defs><linearGradient id={gradient} x1="0" x2="0" y1="0" y2="100%"><stop stopColor="var(--ops-chart-brand)" stopOpacity=".3" /><stop offset="1" stopColor="var(--ops-chart-brand)" stopOpacity=".02" /></linearGradient></defs>
          {[12, 47.5, 83, 118.5, 154].map((y) => <line key={y} x1="0" x2="600" y1={y} y2={y} stroke="var(--color-border)" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />)}
          {line && <path d={`${line} L${points[points.length - 1].x},154 L${points[0].x},154 Z`} fill={`url(#${gradient})`} />}
          <path d={line} fill="none" stroke="var(--ops-chart-brand)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="absolute inset-0" onPointerLeave={() => setPicked(null)}>
          {points.map(({ x, y }, index) => (
            <button type="button" key={data[index].label} aria-label={`${data[index].label} · ${formatValue(data[index].value)}`} onFocus={() => setPicked(index)} onBlur={() => setPicked(null)} onPointerEnter={() => setPicked(index)} onClick={() => setPicked(index)} className="ops-dash-plot absolute grid size-5 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500" style={{ left: `${x / 6}%`, top: `${y / 1.64}%` }}>
              <span className={cn("size-2.5 rounded-full border-2 border-brand-500 bg-surface-card transition-transform", picked === index ? "scale-150" : "scale-75")} />
            </button>
          ))}
        </div>
      </div>
    </div>
    <div aria-hidden="true" className="flex justify-between gap-2 text-[10px] font-medium text-text-muted">
      {data.filter((_, index) => index === 0 || index === data.length - 1 || index % Math.max(1, Math.ceil(data.length / 4)) === 0).map((point) => <span key={point.label}>{point.shortLabel ?? point.label}</span>)}
    </div>
  </div>;
}

export function DonutChart({ data, totalLabel, formatValue = formatCount, formatTotal = formatValue, vertical = false }: {
  data: ChartSlice[];
  totalLabel: string;
  formatValue?: (value: number) => string;
  formatTotal?: (value: number) => string;
  vertical?: boolean;
}) {
  const { t } = useTranslation("operationsDashboard");
  const total = data.reduce((sum, item) => sum + item.value, 0);
  let angle = 0;
  const stops = data.filter((item) => item.value > 0).map((item) => {
    const start = angle;
    angle += item.value * 100 / total;
    return `${item.color} ${start}% ${Math.min(100, angle)}%`;
  });

  return <div className={cn("flex items-center justify-center gap-5", vertical ? "flex-col" : "flex-wrap px-5 pb-5")}>
    <div aria-hidden="true" className="relative grid size-36 shrink-0 place-items-center rounded-full" style={{ background: total ? `conic-gradient(${stops.join(",")})` : "var(--color-border)" }}>
      <div className="grid size-[108px] content-center gap-1 rounded-full bg-surface-card px-2 text-center">
        <strong className="text-2xl font-bold leading-none tabular-nums text-text-primary">{formatTotal(total)}</strong>
        <span className="text-[10px] font-medium leading-tight text-text-muted">{totalLabel}</span>
      </div>
    </div>
    <ul aria-label={totalLabel} className={cn("min-w-36 flex-1 space-y-2.5 text-xs text-text-secondary", vertical && "w-full")}>
      {data.map((item) => <li key={item.key} className="flex items-center gap-2">
        <span aria-hidden="true" style={{ backgroundColor: item.color }} className="size-2 shrink-0 rounded-full" />
        <span className="min-w-0 flex-1">{item.label}</span>
        <strong className="whitespace-nowrap tabular-nums text-text-primary">{formatValue(item.value)}</strong>
        <span className="w-9 text-right tabular-nums text-text-muted">{total ? Math.round(item.value * 100 / total) : 0}%</span>
      </li>)}
      {!data.length && <li>{t("noChartData")}</li>}
    </ul>
  </div>;
}

export function ColumnChart({ data }: { data: { label: string; values: ChartSlice[] }[] }) {
  const { t } = useTranslation("operationsDashboard");
  const max = Math.max(1, ...data.map((group) => group.values.reduce((sum, point) => sum + point.value, 0)));
  if (!data.length) return <p className="px-5 py-12 text-center text-sm text-text-muted">{t("noChartData")}</p>;
  return <div className="px-4 pb-5 sm:px-5">
    <ul className="ops-dash-columns grid gap-1.5 sm:gap-3" style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }}>
      {data.map(({ label, values }) => {
        const total = values.reduce((sum, point) => sum + point.value, 0);
        return <li key={label} className="flex min-w-0 flex-col items-center gap-1.5" aria-label={`${label}: ${values.map((point) => pointValue(point)).join(", ")}`}>
          <div className="flex h-36 w-full items-end justify-center" title={values.map(pointValue).join(" / ")}>
            <div className="flex w-full max-w-12 flex-col-reverse justify-start overflow-hidden rounded-t-md motion-safe:transition-[height] motion-safe:duration-500" style={{ height: `${100 * total / max}%` }}>
              {values.filter((point) => point.value > 0).map((point) => <div key={point.key} style={{ flex: `${point.value} 0 0`, backgroundColor: point.color }} />)}
            </div>
          </div>
          <strong className="text-[11px] tabular-nums text-text-primary">{formatCount(total)}</strong>
          <span className="max-w-full truncate text-[10px] font-medium text-text-muted" title={label}>{label}</span>
        </li>;
      })}
    </ul>
    <ul className="mt-3 flex flex-wrap gap-3 text-[11px] text-text-secondary">
      {data[0].values.map((point) => <li key={point.key} className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ backgroundColor: point.color }} />{point.label}</li>)}
    </ul>
  </div>;
}
