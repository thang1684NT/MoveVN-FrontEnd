import { useState } from "react";
import { useTranslation } from "react-i18next";
import { numberFormat, reportLabels } from "../reportUtils";
import type { ReportBreakdown } from "../types";

const palette: Record<string, { stroke: string; dot: string }> = {
  Pending: { stroke: "#f59e0b", dot: "bg-amber-500" },
  Approved: { stroke: "#0ea5e9", dot: "bg-sky-500" },
  DepositPaid: { stroke: "#6366f1", dot: "bg-indigo-500" },
  Confirmed: { stroke: "#8b5cf6", dot: "bg-violet-500" },
  InProgress: { stroke: "#2563eb", dot: "bg-blue-600" },
  Completed: { stroke: "#10b981", dot: "bg-emerald-500" },
  Cancelled: { stroke: "#94a3b8", dot: "bg-slate-400" },
  Rejected: { stroke: "#f43f5e", dot: "bg-rose-500" },
};
const fallback = { stroke: "#a78bfa", dot: "bg-violet-400" };

const SIZE = 144;
const RADIUS = 54;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export default function StatusDonutChart({ items, onSelect }: { items: ReportBreakdown[]; onSelect?: (status: string) => void }) {
  const { t } = useTranslation("reporting");
  const [active, setActive] = useState<number | null>(null);
  const total = items.reduce((sum, item) => sum + item.count, 0);
  const selected = active !== null ? items[active] : undefined;
  const selectedPercent = selected && total > 0 ? (selected.count / total * 100).toFixed(1) : "";
  if (total === 0) return <p className="py-10 text-center text-sm text-text-secondary">{t("bookingsWorkspace.overview.emptyChart")}</p>;

  let offset = 0;
  const segments = items.map((item, index) => {
    const length = item.count / total * CIRCUMFERENCE;
    const segment = { item, index, offset, length, ...(palette[item.key] ?? fallback) };
    offset += length;
    return segment;
  }).filter(segment => segment.length > 0);

  return <div className="flex min-w-0 flex-col items-center gap-4 sm:flex-row sm:items-center">
    <div className="relative shrink-0" style={{ width: SIZE, height: SIZE }}>
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={t("bookingsWorkspace.overview.donutAria", { total })} className="h-full w-full">
        <circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none" strokeWidth="15" className="stroke-surface-subtle" />
        {segments.map(segment => <circle
          key={segment.item.key}
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          stroke={segment.stroke}
          strokeWidth={active === segment.index ? 19 : 15}
          strokeDasharray={`${Math.max(0, segment.length - 1.5)} ${CIRCUMFERENCE}`}
          strokeDashoffset={-segment.offset}
          transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
          className={`cursor-pointer transition-[stroke-width,opacity] duration-150 ${active !== null && active !== segment.index ? "opacity-40" : "opacity-100"}`}
          onPointerEnter={() => setActive(segment.index)}
          onPointerLeave={() => setActive(null)}
          onClick={() => onSelect?.(segment.item.key)}
        />)}
        <text x={SIZE / 2} y={SIZE / 2 - 2} textAnchor="middle" className="fill-text-primary" fontSize="20" fontWeight="600">{numberFormat.format(total)}</text>
        <text x={SIZE / 2} y={SIZE / 2 + 16} textAnchor="middle" className="fill-text-muted" fontSize="10">{t("bookingsWorkspace.overview.donutCenterLabel")}</text>
      </svg>
    </div>
    <div className="min-w-0 flex-1 self-stretch">
      <div className="mb-2 flex min-h-5 items-baseline justify-between gap-3 text-xs" aria-live="polite">
        <span className="text-text-secondary">{selected ? reportLabels[selected.key] ?? selected.key : t("bookingsWorkspace.overview.donutTotal")}</span>
        <strong className="tabular-nums text-text-primary">{selected ? `${numberFormat.format(selected.count)} · ${selectedPercent}%` : t("bookingsWorkspace.overview.donutTotalValue", { total: numberFormat.format(total) })}</strong>
      </div>
      <ul className="space-y-1.5">
        {items.map((item, index) => {
          const color = palette[item.key] ?? fallback;
          const percent = total > 0 ? (item.count / total * 100).toFixed(1) : "0.0";
          return <li key={item.key}>
            <button
              type="button"
              onClick={() => onSelect?.(item.key)}
              onPointerEnter={() => setActive(index)}
              onPointerLeave={() => setActive(null)}
              onFocus={() => setActive(index)}
              onBlur={() => setActive(null)}
              aria-label={t("bookingsWorkspace.overview.donutItemAria", { label: reportLabels[item.key] ?? item.key, count: numberFormat.format(item.count), percent })}
              className={`flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-xs transition hover:bg-surface-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 ${active === index ? "bg-surface-subtle" : ""}`}
            >
              <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${color.dot}`} />
              <span className="min-w-0 flex-1 break-words text-text-secondary">{reportLabels[item.key] ?? item.key}</span>
              <span className="shrink-0 tabular-nums text-text-primary">{numberFormat.format(item.count)}</span>
              <span className="w-12 shrink-0 text-right tabular-nums text-text-muted">{percent}%</span>
            </button>
          </li>;
        })}
      </ul>
    </div>
  </div>;
}
