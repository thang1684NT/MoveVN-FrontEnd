import type { ComponentType, ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import type { FinanceEntry, FinanceGranularity, RevenuePoint } from "../services/financeService";

export function compactMoney(value: number, t: TFunction<"finance">) {
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) {
    const v = Math.round((value / 1_000_000_000) * 10) / 10;
    return t("overview.billion", { value: Number.isInteger(v) ? v.toFixed(0) : v });
  }
  if (abs >= 1_000_000) {
    const v = Math.round((value / 1_000_000) * 10) / 10;
    return t("overview.million", { value: Number.isInteger(v) ? v.toFixed(0) : v });
  }
  if (abs >= 1000) return `${Math.round(value / 1000)}k`;
  return `${Math.round(value)}`;
}

function niceScale(rawMax: number) {
  const rough = Math.max(rawMax, 1) / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const normalized = rough / magnitude;
  const step = (normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 2.5 ? 2.5 : normalized <= 5 ? 5 : 10) * magnitude;
  const max = Math.ceil(Math.max(rawMax, 1) / step) * step;
  return { max, step, ticks: Math.round(max / step) };
}

export function Sparkline({ values, up }: { values: number[]; up: boolean }) {
  if (values.length < 2) return null;
  const width = 74;
  const height = 24;
  const pad = 2;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const points = values
    .map((value, index) => {
      const x = pad + (index * (width - pad * 2)) / (values.length - 1);
      const y = height - pad - ((value - min) / (max - min || 1)) * (height - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      className={`shrink-0 ${up ? "text-brand-600 dark:text-brand-400" : "text-rose-500"}`}
    >
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

type FinanceKpiCardProps = {
  label: string;
  value: ReactNode;
  unit?: string;
  delta?: number | null;
  spark?: number[];
  note: ReactNode;
  icon: ComponentType<{ className?: string }>;
  tone: string;
  onClick?: () => void;
};

export function FinanceKpiCard({ label, value, unit, delta, spark, note, icon: Icon, tone, onClick }: FinanceKpiCardProps) {
  const { t } = useTranslation("finance");
  const up = (delta ?? 0) >= 0;
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-semibold text-text-secondary">{label}</p>
        <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${tone}`}>
          <Icon className="h-3.5 w-3.5" />
        </span>
      </div>
      <p className="mt-2 text-xl font-bold leading-none tabular-nums text-text-primary">
        {value}
        {unit ? <small className="ml-1 text-sm font-semibold text-text-muted">{unit}</small> : null}
      </p>
      <div className="mt-2 flex items-end justify-between gap-2">
        <div className="min-w-0">
          {delta != null ? (
            <>
              <span
                className={`inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${
                  up
                    ? "bg-emerald-50 text-emerald-700 ring-emerald-600/15 dark:bg-emerald-500/10 dark:text-emerald-300"
                    : "bg-rose-50 text-rose-700 ring-rose-600/15 dark:bg-rose-500/10 dark:text-rose-300"
                }`}
              >
                {up ? "▲" : "▼"} {Math.abs(delta).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}%
              </span>
              <span className="ml-1 text-[10px] text-text-muted">{t("overview.vsPrevious")}</span>
            </>
          ) : null}
        </div>
        {spark && spark.length > 1 ? <Sparkline values={spark} up={up} /> : null}
      </div>
      <p className="mt-1 text-[11px] leading-4 text-text-muted">{note}</p>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="rounded-xl border border-ui-border bg-surface-card p-4 text-left shadow-xs transition hover:border-brand-300 hover:shadow-sm dark:border-ui-border dark:bg-surface-elevated"
      >
        {body}
      </button>
    );
  }
  return (
    <div className="rounded-xl border border-ui-border bg-surface-card p-4 shadow-xs dark:border-ui-border dark:bg-surface-elevated">{body}</div>
  );
}

type ChartSeries = {
  key: string;
  label: string;
  color: string;
  valueOf: (point: RevenuePoint) => number;
};

function chartLabelOf(point: RevenuePoint, granularity: FinanceGranularity) {
  return granularity === "day" || granularity === "week"
    ? `${point.period.slice(8, 10)}/${point.period.slice(5, 7)}`
    : point.label;
}

export function FinanceGroupedBarChart({
  points,
  granularity,
  series,
  ariaLabel,
}: {
  points: RevenuePoint[];
  granularity: FinanceGranularity;
  series: ChartSeries[];
  ariaLabel: string;
}) {
  const { t } = useTranslation("finance");
  const width = 560;
  const height = 210;
  const left = 52;
  const right = 8;
  const top = 12;
  const bottom = 28;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const maxValue = Math.max(...points.flatMap((point) => series.map((item) => item.valueOf(point))), 1);
  const { max, step, ticks } = niceScale(maxValue);
  const groupWidth = plotWidth / Math.max(points.length, 1);
  const barWidth = Math.min(16, Math.max(4, (groupWidth * 0.64) / Math.max(series.length, 1)));
  const labelEvery = Math.max(1, Math.ceil(points.length / 10));

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="img" aria-label={ariaLabel}>
      {Array.from({ length: ticks + 1 }, (_, index) => {
        const y = top + plotHeight - (plotHeight * index) / ticks;
        return (
          <g key={index}>
            <line x1={left} x2={width - right} y1={y} y2={y} stroke="#eef2f7" className="dark:stroke-[#3b3348]" />
            <text x={left - 6} y={y + 3} textAnchor="end" fontSize={10} fontWeight={600} fill="#94a3b8">
              {compactMoney(step * index, t)}
            </text>
          </g>
        );
      })}
      {points.map((point, index) => {
        const groupLeft = left + index * groupWidth + (groupWidth - barWidth * series.length) / 2;
        return (
          <g key={point.period}>
            {series.map((item, seriesIndex) => {
              const value = item.valueOf(point);
              const barHeight = Math.max(1.5, (plotHeight * value) / max);
              return (
                <rect
                  key={item.key}
                  x={(groupLeft + seriesIndex * barWidth).toFixed(1)}
                  y={(top + plotHeight - barHeight).toFixed(1)}
                  width={Math.max(barWidth - 1.5, 2).toFixed(1)}
                  height={barHeight.toFixed(1)}
                  rx={3}
                  fill={item.color}
                  opacity={value > 0 ? 1 : 0.3}
                >
                  <title>{`${chartLabelOf(point, granularity)} · ${item.label}: ${new Intl.NumberFormat("vi-VN").format(value)}đ`}</title>
                </rect>
              );
            })}
            {index % labelEvery === 0 ? (
              <text x={left + index * groupWidth + groupWidth / 2} y={height - 8} textAnchor="middle" fontSize={10} fontWeight={500} fill="#64748b">
                {chartLabelOf(point, granularity)}
              </text>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}

export function FinanceLineChart({
  points,
  granularity,
  valueOf,
  color,
  ariaLabel,
}: {
  points: RevenuePoint[];
  granularity: FinanceGranularity;
  valueOf: (point: RevenuePoint) => number;
  color: string;
  ariaLabel: string;
}) {
  const { t } = useTranslation("finance");
  const width = 560;
  const height = 210;
  const left = 52;
  const right = 12;
  const top = 14;
  const bottom = 28;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const values = points.map(valueOf);
  const { max, step, ticks } = niceScale(Math.max(...values, 1));
  const groupWidth = plotWidth / Math.max(points.length, 1);
  const labelEvery = Math.max(1, Math.ceil(points.length / 10));
  const coords = points.map((point, index) => ({
    x: left + index * groupWidth + groupWidth / 2,
    y: top + plotHeight - (plotHeight * valueOf(point)) / max,
    point,
    value: valueOf(point),
  }));
  const linePath = coords.map((item, index) => `${index === 0 ? "M" : "L"}${item.x.toFixed(1)},${item.y.toFixed(1)}`).join(" ");
  const areaPath = coords.length
    ? `${linePath} L${coords[coords.length - 1].x.toFixed(1)},${top + plotHeight} L${coords[0].x.toFixed(1)},${top + plotHeight} Z`
    : "";

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="img" aria-label={ariaLabel}>
      {Array.from({ length: ticks + 1 }, (_, index) => {
        const y = top + plotHeight - (plotHeight * index) / ticks;
        return (
          <g key={index}>
            <line x1={left} x2={width - right} y1={y} y2={y} stroke="#eef2f7" className="dark:stroke-[#3b3348]" />
            <text x={left - 6} y={y + 3} textAnchor="end" fontSize={10} fontWeight={600} fill="#94a3b8">
              {compactMoney(step * index, t)}
            </text>
          </g>
        );
      })}
      {areaPath && <path d={areaPath} fill={color} opacity={0.12} />}
      {linePath && <path d={linePath} fill="none" stroke={color} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" />}
      {coords.map((item, index) => (
        <g key={item.point.period}>
          <circle cx={item.x.toFixed(1)} cy={item.y.toFixed(1)} r={item.value > 0 ? 2.8 : 1.8} fill={color} opacity={item.value > 0 ? 1 : 0.35}>
            <title>{`${chartLabelOf(item.point, granularity)}: ${new Intl.NumberFormat("vi-VN").format(item.value)}đ`}</title>
          </circle>
          {index % labelEvery === 0 ? (
            <text x={item.x} y={height - 8} textAnchor="middle" fontSize={10} fontWeight={500} fill="#64748b">
              {chartLabelOf(item.point, granularity)}
            </text>
          ) : null}
        </g>
      ))}
    </svg>
  );
}

export function FinanceDonutChart({
  items,
  ariaLabel,
  centerLabel,
  emptyText,
  note,
}: {
  items: FinanceBreakdownItem[];
  ariaLabel: string;
  centerLabel: string;
  emptyText: string;
  note?: string;
}) {
  const { t } = useTranslation("finance");
  const total = items.reduce((sum, item) => sum + item.value, 0);
  if (total <= 0) return <p className="py-8 text-center text-sm text-text-muted">{emptyText}</p>;

  const size = 180;
  const stroke = 22;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
      <svg viewBox={`0 0 ${size} ${size}`} className="h-44 w-44 shrink-0" role="img" aria-label={ariaLabel}>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={stroke} className="stroke-surface-subtle dark:stroke-surface-base" />
        {items.filter((item) => item.value > 0).map((item) => {
          const dash = (item.value / total) * circumference;
          const circle = (
            <circle
              key={item.key}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={item.color}
              strokeWidth={stroke}
              strokeDasharray={`${dash} ${circumference - dash}`}
              strokeDashoffset={-offset}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            >
              <title>{`${item.label}: ${new Intl.NumberFormat("vi-VN").format(item.value)}đ`}</title>
            </circle>
          );
          offset += dash;
          return circle;
        })}
        <text x="50%" y="46%" textAnchor="middle" fontSize={10} fontWeight={600} className="fill-slate-400">
          {centerLabel}
        </text>
        <text x="50%" y="59%" textAnchor="middle" fontSize={16} fontWeight={700} className="fill-slate-800 dark:fill-slate-100">
          {compactMoney(total, t)}
        </text>
      </svg>
      <div className="w-full space-y-2">
        {items.map((item) => (
          <div key={item.key} className="flex items-center justify-between gap-3 text-xs">
            <span className="flex min-w-0 items-center gap-2 font-medium text-text-secondary">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: item.color }} aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </span>
            <span className="shrink-0 tabular-nums text-text-muted">
              {compactMoney(item.value, t)} · {Math.round((item.value / total) * 1000) / 10}%
            </span>
          </div>
        ))}
        {note && <p className="pt-1 text-xs text-text-muted">{note}</p>}
      </div>
    </div>
  );
}

export type FinanceBreakdownItem = { key: string; label: string; value: number; color: string };

export function FinanceBreakdownBars({
  items,
  ariaLabel,
  emptyText,
  note,
}: {
  items: FinanceBreakdownItem[];
  ariaLabel: string;
  emptyText: string;
  note?: string;
}) {
  const { t } = useTranslation("finance");
  const total = items.reduce((sum, item) => sum + item.value, 0);
  if (total <= 0) return <p className="py-8 text-center text-sm text-text-muted">{emptyText}</p>;
  const max = Math.max(...items.map((item) => item.value), 1);

  return (
    <div className="space-y-3" role="img" aria-label={ariaLabel}>
      <div className="flex h-4 w-full overflow-hidden rounded-md">
        {items.filter((item) => item.value > 0).map((item) => (
          <span
            key={item.key}
            title={`${item.label}: ${new Intl.NumberFormat("vi-VN").format(item.value)}đ`}
            style={{ width: `${(item.value / total) * 100}%`, background: item.color }}
          />
        ))}
      </div>
      <div className="space-y-2">
        {items.map((item) => (
          <div key={item.key} className="grid grid-cols-[132px_1fr_104px] items-center gap-2 text-xs">
            <span className="flex items-center gap-1.5 font-medium text-text-secondary">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: item.color }} aria-hidden="true" />
              {item.label}
            </span>
            <span className="h-2 overflow-hidden rounded-full bg-surface-subtle dark:bg-surface-base">
              <span className="block h-full rounded-full" style={{ width: `${(item.value / max) * 100}%`, background: item.color }} />
            </span>
            <span className="text-right tabular-nums text-text-muted">
              {compactMoney(item.value, t)} · {Math.round((item.value / total) * 1000) / 10}%
            </span>
          </div>
        ))}
      </div>
      {note && <p className="text-xs text-text-muted">{note}</p>}
    </div>
  );
}

const agingBuckets = [
  { key: "aging0", max: 7, color: "#10b981" },
  { key: "aging1", max: 14, color: "#f59e0b" },
  { key: "aging2", max: 30, color: "#f97316" },
  { key: "aging3", max: Number.POSITIVE_INFINITY, color: "#ef4444" },
];

export function EscrowAging({ entries, truncated, totalCount }: { entries: FinanceEntry[]; truncated?: boolean; totalCount?: number }) {
  const { t } = useTranslation("finance");
  const buckets = agingBuckets.map((bucket) => ({ ...bucket, amount: 0, count: 0 }));
  entries.forEach((entry) => {
    const age = Math.max(0, Math.floor((Date.now() - new Date(entry.occurredAt).getTime()) / 86_400_000));
    const bucket = buckets.find((item) => age <= item.max) ?? buckets[buckets.length - 1];
    bucket.amount += entry.amount;
    bucket.count += 1;
  });
  const total = buckets.reduce((sum, bucket) => sum + bucket.amount, 0);
  const max = Math.max(...buckets.map((bucket) => bucket.amount), 1);

  if (entries.length === 0) {
    return <p className="py-8 text-center text-sm text-text-muted">{t("escrowTab.agingEmpty")}</p>;
  }

  return (
    <div className="space-y-3">
      <div className="flex h-4 w-full overflow-hidden rounded-md">
        {buckets.map((bucket) =>
          bucket.amount > 0 ? (
            <span
              key={bucket.key}
              title={`${t(`escrowTab.${bucket.key}`)}: ${new Intl.NumberFormat("vi-VN").format(bucket.amount)}đ`}
              style={{ width: `${(bucket.amount / (total || 1)) * 100}%`, background: bucket.color }}
            />
          ) : null,
        )}
      </div>
      <div className="space-y-2">
        {buckets.map((bucket) => (
          <div key={bucket.key} className="grid grid-cols-[88px_1fr_86px] items-center gap-2 text-xs">
            <span className="font-medium text-text-secondary">{t(`escrowTab.${bucket.key}`)}</span>
            <span className="h-2 overflow-hidden rounded-full bg-surface-subtle dark:bg-surface-base">
              <span className="block h-full rounded-full" style={{ width: `${(bucket.amount / max) * 100}%`, background: bucket.color }} />
            </span>
            <span className="text-right tabular-nums text-text-muted">
              {compactMoney(bucket.amount, t)} · {bucket.count}
            </span>
          </div>
        ))}
      </div>
      <p className="text-xs text-text-muted">
        {t("escrowTab.agingTotal", { amount: `${new Intl.NumberFormat("vi-VN").format(total)}đ`, count: entries.length })}
        {truncated && totalCount ? ` · ${t("escrowTab.agingTruncated", { loaded: entries.length, total: totalCount })}` : ""}
      </p>
    </div>
  );
}

export function statusTone(status: string) {
  if (status === "Completed") return "bg-emerald-50 text-emerald-700 ring-emerald-600/15 dark:bg-emerald-500/10 dark:text-emerald-300";
  if (status === "Held") return "bg-amber-50 text-amber-700 ring-amber-600/15 dark:bg-amber-500/10 dark:text-amber-300";
  if (status === "Refunded") return "bg-sky-50 text-sky-700 ring-sky-600/15 dark:bg-sky-500/10 dark:text-sky-300";
  if (status === "PartiallyForfeited") return "bg-orange-50 text-orange-700 ring-orange-600/15 dark:bg-orange-500/10 dark:text-orange-300";
  if (status === "Forfeited" || status === "Rejected" || status === "Failed") return "bg-rose-50 text-rose-700 ring-rose-600/15 dark:bg-rose-500/10 dark:text-rose-300";
  if (status === "Pending" || status === "Approved" || status === "NeedsManualReview") return "bg-amber-50 text-amber-700 ring-amber-600/15 dark:bg-amber-500/10 dark:text-amber-300";
  return "bg-surface-subtle text-text-secondary ring-slate-500/10 dark:bg-surface-elevated dark:text-text-secondary";
}
