import { ChartNoAxesCombined } from "lucide-react";
import AnalyticsPanel from "./AnalyticsPanel";
import { useContext, useId, useState } from "react";
import FormDropdown from "@/components/common/FormDropdown";
import { AnalyticsReportPresentation } from "./analyticsPresentationContext";
import { useTranslation } from "react-i18next";
import { chartScale } from "@/components/dashboard/chartScale";
import useChartWidth from "@/components/dashboard/useChartWidth";
import useReportChartInteraction from "@/features/reporting/useReportChartInteraction";
import ReportChartTooltip from "@/features/reporting/components/ReportChartTooltip";
import { money, number, type OwnerTrendPoint } from "./types";

const metricKeys = { walletIncome: "analytics.trend.metrics.walletIncome", confirmedBookings: "analytics.trend.metrics.confirmedBookings", completedTrips: "analytics.trend.metrics.completedTrips", completedTripValue: "analytics.trend.metrics.completedTripValue" } as const;
export default function OwnerTrendChart({ points }: { points: OwnerTrendPoint[] }) {
  const { t } = useTranslation("owner");
  const reportPresentation = useContext(AnalyticsReportPresentation);
  const [metric, setMetric] = useState<keyof typeof metricKeys>("walletIncome");
  const tooltipId = useId();
  const { ref: chartRef, width } = useChartWidth();
  const right = width - 12;
  const metricLabel = t(metricKeys[metric]);
  const values = points.map(p => p[metric]); const { min, max, ticks } = chartScale(values, metric === "confirmedBookings" || metric === "completedTrips");
  const { active, svgProps, pointProps } = useReportChartInteraction({ count: points.length, width, left: 56, right, top: 24, bottom: 204, resetKey: points.map(p => p.period).join(",") + metric });
  const x = (i: number) => 56 + (points.length === 1 ? (right - 56) / 2 : i / (points.length - 1) * (right - 56));
  const y = (v: number) => 24 + (max - v) / (max - min) * 180;
  const format = (value: number) => metric === "walletIncome" || metric === "completedTripValue" ? money(value) : number(value);
  const selected = active === null ? undefined : points[active];
  return <AnalyticsPanel icon={ChartNoAxesCombined} tone="teal" title={t("analytics.trend.title")} description={t("analytics.trend.description")} action={<FormDropdown menuClassName={reportPresentation ? "reports-compact" : undefined} aria-label={t("analytics.trend.metricAria")} className="mt-0 w-full sm:w-56" value={metric} onChange={value => setMetric(value as keyof typeof metricKeys)} options={Object.entries(metricKeys).map(([k, v]) => ({ value: k, label: t(v) }))} />}>
    <div aria-live="polite" className="mb-3 mt-5 flex flex-wrap justify-between gap-2 text-sm"><span className="text-text-muted dark:text-text-muted">{selected?.label ?? t("analytics.trend.allPeriod")}</span><strong className="text-brand-700 dark:text-brand-300">{format(selected ? selected[metric] : values.reduce((a, b) => a + b, 0))}</strong></div>
    <div ref={chartRef} className="relative"><svg {...svgProps} viewBox={`0 0 ${width} 242`} className="w-full" role="group" aria-label={t("analytics.trend.chartAria", { metric: metricLabel })}>
      {ticks.map(v => { return <g key={v}><line x1="56" x2={right} y1={y(v)} y2={y(v)} className="stroke-ui-border" strokeDasharray="4 5" /><text x="46" y={y(v) + 4} textAnchor="end" fontSize="13" className="fill-text-muted">{new Intl.NumberFormat("vi-VN", { notation: "compact", maximumFractionDigits: 1 }).format(v)}</text></g>; })}
      <line x1="56" x2={right} y1={y(0)} y2={y(0)} className="stroke-ui-border-strong" />
      <polyline points={values.map((v, i) => `${x(i)},${y(v)}`).join(" ")} fill="none" stroke="var(--chart-primary)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {points.map((p, i) => <g key={p.period} {...pointProps(i)} aria-label={`${p.label}: ${format(p[metric])}`} aria-describedby={active === i ? tooltipId : undefined} className="cursor-pointer outline-none"><circle cx={x(i)} cy={y(p[metric])} r="12" fill="transparent" /><circle cx={x(i)} cy={y(p[metric])} r={active === i ? 6 : points.length <= 31 ? 3.5 : 0} fill="var(--chart-primary)" stroke="var(--color-surface-card)" strokeWidth="2" /></g>)}
      {points.map((p, i) => (i === 0 || i === points.length - 1 || (width >= 480 && points.length > 4 && i === Math.floor(points.length / 2))) && <text key={p.period} x={x(i)} y="232" textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"} fontSize="13" className="fill-text-muted">{p.label}</text>)}
    </svg>{selected && active !== null && <ReportChartTooltip id={tooltipId} label={selected.label} xPercent={x(active) / width * 100} rows={[{ label: metricLabel, value: format(selected[metric]), color: "bg-[var(--chart-primary)]" }]} />}</div>
    <details className="mt-4 border-t border-ui-border pt-4"><summary className="cursor-pointer text-sm font-medium text-primary">{t("analytics.trend.viewTable")}</summary><div className="mt-3 overflow-x-auto"><table><caption className="sr-only">{t("analytics.trend.caption", { metric: metricLabel })}</caption><thead><tr><th scope="col" className="px-3 py-2 text-left">{t("analytics.trend.period")}</th><th scope="col" className="px-3 py-2 text-right">{metricLabel}</th></tr></thead><tbody>{points.map(point => <tr key={point.period}><th scope="row" className="px-3 py-2 text-left font-normal">{point.label}</th><td className="px-3 py-2 text-right">{format(point[metric])}</td></tr>)}</tbody></table></div></details>
    {values.every(v => v === 0) && <p className="mt-3 text-center text-xs text-text-muted dark:text-text-muted">{t("analytics.trend.empty", { metric: metricLabel.toLowerCase() })}</p>}
  </AnalyticsPanel>;
}
