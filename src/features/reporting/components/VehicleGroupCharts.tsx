import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { compactFormat, moneyFormat, numberFormat } from "../reportUtils";
import type { VehicleUsageSummary } from "../types";

type Metric = "bookings" | "bookedDays" | "bookingValue";
type Props = { items: VehicleUsageSummary[]; metric: Metric; label: (item: VehicleUsageSummary) => string };
const top = 12;

export default function VehicleGroupCharts({ items, metric, label }: Props) {
  const { t } = useTranslation("reporting");
  const id = useId();
  const figure = useRef<HTMLElement>(null);
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const element = figure.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setCompact(entry.contentRect.width < 460));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const width = compact ? 360 : 640;
  const left = compact ? 12 : 218;
  const plotWidth = compact ? 258 : 330;
  const rowHeight = compact ? 66 : 44;
  const labelY = compact ? 15 : 24;
  const barY = compact ? 27 : 8;
  const valueY = compact ? 43 : 24;
  const shortLabel = (text: string) => {
    const length = compact ? 43 : 29;
    return text.length > length ? `${text.slice(0, length - 1)}…` : text;
  };
  const [active, setActive] = useState<{ chart: "ranking" | "fleet"; key: string } | null>(null);
  const rows = items.slice(0, 8);
  const maxMetric = Math.max(1, Math.ceil(Math.max(0, ...rows.map(row => row[metric])) / 4)) * 4;
  const maxFleet = Math.max(1, Math.ceil(Math.max(0, ...rows.map(row => row.vehicleCount)) / 4)) * 4;
  const height = Math.max(90, rows.length * rowHeight + 42);
  const selected = rows.find(row => row.key === active?.key);
  const value = (row: VehicleUsageSummary) => metric === "bookingValue" ? moneyFormat.format(row[metric]) : numberFormat.format(row[metric]);
  const metricName = t(`vehicleReport.groups.${metric === "bookings" ? "charts.bookings" : metric === "bookedDays" ? "charts.bookedDays" : "bookingValue"}`);
  const hasMetric = rows.some(row => row[metric] > 0);

  function interaction(chart: "ranking" | "fleet", row: VehicleUsageSummary) {
    return {
      role: "button", tabIndex: 0, "aria-pressed": active?.chart === chart && active.key === row.key,
      onPointerEnter: () => setActive({ chart, key: row.key }), onFocus: () => setActive({ chart, key: row.key }),
      onClick: () => setActive({ chart, key: row.key }),
      onKeyDown: (event: KeyboardEvent<SVGGElement>) => {
        if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setActive({ chart, key: row.key }); }
      },
    };
  }

  return <div className="mb-5 grid min-w-0 gap-4 xl:grid-cols-2">
    <figure ref={figure} className="min-w-0 rounded-lg border border-ui-border p-4">
      <figcaption id={`${id}-ranking`} className="text-sm font-semibold text-text-primary">{t("vehicleReport.groups.charts.ranking", { metric: metricName })}</figcaption>
      <p className="mt-1 text-xs text-text-secondary">{t("vehicleReport.groups.charts.top", { count: rows.length })}</p>
      {!hasMetric ? <p className="py-10 text-center text-sm text-text-secondary">{t("vehicleReport.groups.charts.noActivity")}</p> : <div className="mt-3" role="region" aria-labelledby={`${id}-ranking`}>
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="group" aria-labelledby={`${id}-ranking`}>
          {[0, 0.25, 0.5, 0.75, 1].map(tick => <g key={tick} className="text-text-secondary">
            {!compact && <line x1={left + plotWidth * tick} x2={left + plotWidth * tick} y1={top} y2={height - 28} stroke="currentColor" opacity={0.15} />}
            <text x={left + plotWidth * tick} y={height - 8} textAnchor="middle" fill="currentColor" fontSize={13}>{compactFormat.format(maxMetric * tick)}</text>
          </g>)}
          {rows.map((row, index) => <g key={row.key} {...interaction("ranking", row)}
            aria-label={`${label(row)}: ${metricName} ${value(row)}`} className="cursor-pointer focus:outline-brand-500">
            <title>{label(row)}: {value(row)}</title>
            <rect x={0} y={top + index * rowHeight} width={width} height={rowHeight} fill="currentColor" className="text-brand-500" opacity={active?.chart === "ranking" && active.key === row.key ? 0.08 : 0} />
            <text x={compact ? left : 4} y={top + index * rowHeight + labelY} fill="currentColor" className="text-text-primary" fontSize={15}>{shortLabel(label(row))}</text>
            <rect x={left} y={top + index * rowHeight + barY} width={Math.max(0, row[metric]) / maxMetric * plotWidth} height={23} rx={3} fill="#8b5cf6" />
            <text x={width - 4} y={top + index * rowHeight + valueY} fill="currentColor" className="text-text-secondary" textAnchor="end" fontSize={15}>{compactFormat.format(row[metric])}</text>
          </g>)}
        </svg>
      </div>}
      <p className="mt-3 min-h-10 text-xs leading-5 text-text-secondary" aria-live="polite">
        {selected && active?.chart === "ranking" ? `${label(selected)} · ${metricName}: ${value(selected)}` : t("vehicleReport.groups.charts.interaction")}
      </p>
    </figure>
    <figure className="min-w-0 rounded-lg border border-ui-border p-4">
      <figcaption id={`${id}-fleet`} className="text-sm font-semibold text-text-primary">{t("vehicleReport.groups.charts.fleet")}</figcaption>
      <div className="mt-2 flex flex-wrap gap-3 text-xs text-text-secondary">
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />{t("vehicleReport.withBookings")}</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-slate-300" />{t("vehicleReport.withoutBookings")}</span>
      </div>
      <div className="mt-3" role="region" aria-labelledby={`${id}-fleet`}>
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="group" aria-labelledby={`${id}-fleet`}>
          {[0, 0.25, 0.5, 0.75, 1].map(tick => <g key={tick} className="text-text-secondary">
            {!compact && <line x1={left + plotWidth * tick} x2={left + plotWidth * tick} y1={top} y2={height - 28} stroke="currentColor" opacity={0.15} />}
            <text x={left + plotWidth * tick} y={height - 8} textAnchor="middle" fill="currentColor" fontSize={13}>{numberFormat.format(maxFleet * tick)}</text>
          </g>)}
          {rows.map((row, index) => <g key={row.key} {...interaction("fleet", row)}
            aria-label={t("vehicleReport.groups.charts.fleetDetail", { name: label(row), booked: row.vehiclesWithBookings, idle: row.vehicleCount - row.vehiclesWithBookings, total: row.vehicleCount })}
            className="cursor-pointer focus:outline-brand-500">
            <title>{label(row)}: {row.vehiclesWithBookings} / {row.vehicleCount}</title>
            <rect x={0} y={top + index * rowHeight} width={width} height={rowHeight} fill="currentColor" className="text-brand-500" opacity={active?.chart === "fleet" && active.key === row.key ? 0.08 : 0} />
            <text x={compact ? left : 4} y={top + index * rowHeight + labelY} fill="currentColor" className="text-text-primary" fontSize={15}>{shortLabel(label(row))}</text>
            <rect x={left} y={top + index * rowHeight + barY} width={row.vehicleCount / maxFleet * plotWidth} height={23} rx={3} fill="#cbd5e1" />
            <rect x={left} y={top + index * rowHeight + barY} width={row.vehiclesWithBookings / maxFleet * plotWidth} height={23} rx={3} fill="#10b981" />
            <text x={width - 4} y={top + index * rowHeight + valueY} fill="currentColor" className="text-text-secondary" textAnchor="end" fontSize={15}>{numberFormat.format(row.vehicleCount)}</text>
          </g>)}
        </svg>
      </div>
      <p className="mt-3 min-h-10 text-xs leading-5 text-text-secondary" aria-live="polite">
        {selected && active?.chart === "fleet" ? t("vehicleReport.groups.charts.fleetDetail", { name: label(selected), booked: selected.vehiclesWithBookings, idle: selected.vehicleCount - selected.vehiclesWithBookings, total: selected.vehicleCount })
          : t("vehicleReport.groups.charts.fleetNote")}
      </p>
    </figure>
  </div>;
}
