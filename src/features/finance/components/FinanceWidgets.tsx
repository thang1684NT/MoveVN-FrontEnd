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

export function FinanceBarChart({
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
  const height = 200;
  const left = 52;
  const right = 8;
  const top = 12;
  const bottom = 28;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const values = points.map(valueOf);
  const { max, step, ticks } = niceScale(Math.max(...values, 1));
  const groupWidth = plotWidth / Math.max(points.length, 1);
  const barWidth = Math.min(22, Math.max(6, groupWidth * 0.52));
  const labelEvery = Math.max(1, Math.ceil(points.length / 10));

  const labelOf = (point: RevenuePoint) =>
    granularity === "day" || granularity === "week"
      ? `${point.period.slice(8, 10)}/${point.period.slice(5, 7)}`
      : point.label;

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
        const value = valueOf(point);
        const barHeight = Math.max(2, (plotHeight * value) / max);
        const x = left + index * groupWidth + (groupWidth - barWidth) / 2;
        return (
          <g key={point.period}>
            <rect
              x={x.toFixed(1)}
              y={(top + plotHeight - barHeight).toFixed(1)}
              width={barWidth}
              height={barHeight.toFixed(1)}
              rx={3}
              fill={color}
              opacity={value > 0 ? 1 : 0.35}
            >
              <title>{`${labelOf(point)}: ${new Intl.NumberFormat("vi-VN").format(value)}đ`}</title>
            </rect>
            {index % labelEvery === 0 ? (
              <text
                x={left + index * groupWidth + groupWidth / 2}
                y={height - 8}
                textAnchor="middle"
                fontSize={10}
                fontWeight={500}
                fill="#64748b"
              >
                {labelOf(point)}
              </text>
            ) : null}
          </g>
        );
      })}
    </svg>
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
