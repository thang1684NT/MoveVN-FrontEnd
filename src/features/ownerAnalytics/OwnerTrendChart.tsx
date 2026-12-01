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
import { money, number, revenueChannels, type AnalyticsFilters, type OwnerTrendPoint } from "./types";

const metricKeys = { totalReceived: "analytics.metrics.totalReceived", walletIncome: "analytics.trend.metrics.walletIncome", directRentalIncome: "analytics.breakdown.directRental", walletSurchargeIncome: "analytics.breakdown.walletSurcharge", externalSurchargeIncome: "analytics.breakdown.externalSurcharge", confirmedBookings: "analytics.trend.metrics.confirmedBookings", completedTrips: "analytics.trend.metrics.completedTrips", completedTripValue: "analytics.trend.metrics.completedTripValue" } as const;
const revenueMetricKeys = {
  afterFee: "analytics.income.total", walletRevenue: "analytics.income.wallet", direct: "analytics.income.direct",
  walletSurcharge: "analytics.revenue.walletSurcharge", externalSurcharge: "analytics.income.externalSurcharge",
} as const;
const allMetrics = { ...metricKeys, ...revenueMetricKeys };
const revenueSeries = [
  { key: "wallet", label: "analytics.income.wallet", color: "var(--chart-primary)", value: (point: OwnerTrendPoint) => point.revenue ? revenueChannels(point.revenue).wallet : 0 },
  { key: "direct", label: "analytics.income.direct", color: "var(--chart-secondary)", value: (point: OwnerTrendPoint) => point.revenue?.direct ?? 0 },
] as const;

export default function OwnerTrendChart({ points, overview }: {
  points: OwnerTrendPoint[];
  overview?: {
    granularity: AnalyticsFilters["granularity"];
    onGranularityChange: (granularity: AnalyticsFilters["granularity"]) => void;
  };
}) {
  const { t } = useTranslation("owner");
  const reportPresentation = useContext(AnalyticsReportPresentation);
  const [metric, setMetric] = useState<keyof typeof allMetrics>(reportPresentation ? "totalReceived" : "afterFee");
  const tooltipId = useId();
  const { ref: chartRef, width } = useChartWidth();
  const left = 56;
  const right = width - 12;
  const slot = (right - left) / Math.max(1, points.length);
  const barWidth = Math.min(42, slot * 0.64);
  const plotHeight = overview ? 146 : 180;
  const isTripRevenue = metric in revenueMetricKeys;
  const metricLabel = t(allMetrics[metric]);
  function readValue(point: OwnerTrendPoint) {
    if (metric === "walletRevenue") return point.revenue ? revenueChannels(point.revenue).wallet : 0;
    if (metric === "afterFee" || metric === "direct" || metric === "walletSurcharge" || metric === "externalSurcharge") return point.revenue?.[metric] ?? 0;
    return point[metric] ?? 0;
  }
  const values = points.map(readValue);
  const stacked = Boolean(overview) && metric === "afterFee";
  const scaleValues = stacked ? points.flatMap(point => [
    revenueSeries.reduce((sum, series) => sum + Math.min(0, series.value(point)), 0),
    revenueSeries.reduce((sum, series) => sum + Math.max(0, series.value(point)), 0),
  ]) : values;
  const { min, max, ticks } = chartScale(scaleValues, metric === "confirmedBookings" || metric === "completedTrips");
  const { active, svgProps, pointProps } = useReportChartInteraction({
    count: points.length, width, left: left + (overview ? slot / 2 : 0), right: right - (overview ? slot / 2 : 0),
    top: 24, bottom: 24 + plotHeight, resetKey: points.map(p => p.period).join(",") + metric,
  });
  const x = (i: number) => overview ? left + (i + 0.5) * slot : left + (points.length === 1 ? (right - left) / 2 : i / (points.length - 1) * (right - left));
  const y = (v: number) => 24 + (max - v) / (max - min) * plotHeight;
  const format = (value: number) => metric === "confirmedBookings" || metric === "completedTrips" ? number(value) : money(value);
  const selected = active === null ? undefined : points[active];
  const overviewChoices = [
    { key: "afterFee", label: t("analytics.income.total") },
    { key: "walletRevenue", label: t("analytics.income.wallet") },
    { key: "direct", label: t("analytics.income.direct") },
    { key: "completedTrips", label: t("analytics.metrics.completedTrips") },
  ] as const;
  return <AnalyticsPanel icon={ChartNoAxesCombined} tone="teal" title={t(overview ? "analytics.overview.trend" : "analytics.trend.title")}
    description={t(isTripRevenue ? "analytics.income.scope" : "analytics.trend.description")}
    action={overview ? <FormDropdown triggerClassName="text-xs" menuClassName="reports-compact" className="mt-0 min-w-28"
      aria-label={t("analytics.overview.chartGrouping")}
      options={[{ value: "day", label: t("analytics.period.granularityDay") }, { value: "week", label: t("analytics.period.granularityWeek") }, { value: "month", label: t("analytics.period.granularityMonth") }]}
      value={overview.granularity} onChange={value => overview.onGranularityChange(value as AnalyticsFilters["granularity"])} />
      : <FormDropdown triggerClassName={reportPresentation ? undefined : "text-xs"} menuClassName="reports-compact" aria-label={t("analytics.trend.metricAria")} className="mt-0 w-full sm:w-56" value={metric} onChange={value => setMetric(value as keyof typeof allMetrics)} options={Object.entries(reportPresentation ? metricKeys : { ...revenueMetricKeys, completedTrips: metricKeys.completedTrips }).map(([k, v]) => ({ value: k, label: t(v) }))} />}>
    {overview && <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("analytics.trend.metricAria")}>
      {overviewChoices.map(choice => <button key={choice.key} type="button" aria-pressed={metric === choice.key}
        onClick={() => setMetric(choice.key)}
        className={`rounded-md border px-2.5 py-1.5 text-xs font-semibold focus-visible:outline-brand-500 ${metric === choice.key ? "border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-800 dark:bg-brand-500/15 dark:text-brand-200" : "border-ui-border bg-surface-base text-text-secondary"}`}>{choice.label}</button>)}
    </div>}
    <div aria-live="polite" className={`mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm ${overview ? "mt-3" : "mt-5 justify-between"}`}>
      <strong className={overview ? "text-lg font-bold tabular-nums" : "order-1 text-brand-700 dark:text-brand-300"}>{format(selected ? readValue(selected) : values.reduce((a, b) => a + b, 0))}</strong>
      <span className="text-text-muted">{selected?.label ?? t("analytics.trend.allPeriod")}</span>
    </div>
    <div ref={chartRef} className="relative"><svg {...svgProps} viewBox={`0 0 ${width} ${62 + plotHeight}`} className="w-full" role="group" aria-label={t("analytics.trend.chartAria", { metric: metricLabel })}>
      {ticks.map(v => { return <g key={v}><line x1="56" x2={right} y1={y(v)} y2={y(v)} className="stroke-ui-border" strokeDasharray="4 5" /><text x="46" y={y(v) + 4} textAnchor="end" fontSize="13" className="fill-text-muted">{new Intl.NumberFormat("vi-VN", { notation: "compact", maximumFractionDigits: 1 }).format(v)}</text></g>; })}
      <line x1="56" x2={right} y1={y(0)} y2={y(0)} className="stroke-ui-border-strong" />
      {!overview && <polyline points={values.map((v, i) => `${x(i)},${y(v)}`).join(" ")} fill="none" stroke="var(--chart-primary)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}
      {points.map((p, i) => <g key={p.period} {...pointProps(i)} aria-label={`${p.label}: ${format(values[i])}`} aria-describedby={active === i ? tooltipId : undefined} className="cursor-pointer outline-none">
        {overview ? <>
          <rect x={x(i) - slot / 2} y={24} width={slot} height={plotHeight} fill={active === i ? "var(--color-surface-hover)" : "transparent"} />
          {stacked ? revenueSeries.map((series, index) => {
            const amount = series.value(p);
            const before = revenueSeries.slice(0, index).reduce((sum, item) =>
              Math.sign(item.value(p)) === Math.sign(amount) ? sum + item.value(p) : sum, 0);
            const start = y(before);
            const end = y(before + amount);
            return <rect key={series.key} x={x(i) - barWidth / 2} y={Math.min(start, end)}
              width={barWidth} height={Math.abs(start - end)} fill={series.color} />;
          }) : <rect x={x(i) - barWidth / 2} y={Math.min(y(0), y(values[i]))} width={barWidth}
            height={Math.abs(y(0) - y(values[i]))} rx={2} fill="var(--chart-primary)" />}
        </> : <>
          <circle cx={x(i)} cy={y(values[i])} r="12" fill="transparent" />
          <circle cx={x(i)} cy={y(values[i])} r={active === i ? 6 : points.length <= 31 ? 3.5 : 0} fill="var(--chart-primary)" stroke="var(--color-surface-card)" strokeWidth="2" />
        </>}
      </g>)}
      {points.map((p, i) => (i === 0 || i === points.length - 1 || (overview && slot >= 62) || (width >= 480 && points.length > 4 && i === Math.floor(points.length / 2))) && <text key={p.period}
        x={i === 0 ? left : i === points.length - 1 ? right : x(i)} y={52 + plotHeight} textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"} fontSize="13" className="fill-text-muted">{p.label}</text>)}
    </svg>{selected && active !== null && <ReportChartTooltip id={tooltipId} label={selected.label} xPercent={x(active) / width * 100} rows={[
      ...(stacked ? revenueSeries.map(series => ({ label: t(series.label), value: money(series.value(selected)) })) : []),
      { label: metricLabel, value: format(readValue(selected)), color: "bg-[var(--chart-primary)]" },
    ]} />}</div>
    {stacked && <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-text-secondary">
      {revenueSeries.map(series => <li key={series.key} className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: series.color }} aria-hidden="true" />{t(series.label)}</li>)}
    </ul>}
    <details className="mt-3 border-t border-ui-border pt-3"><summary className="cursor-pointer text-sm font-medium text-primary">{t("analytics.trend.viewTable")}</summary><div className="mt-3 overflow-x-auto"><table><caption className="sr-only">{t("analytics.trend.caption", { metric: metricLabel })}</caption><thead><tr><th scope="col" className="px-3 py-2 text-left">{t("analytics.trend.period")}</th><th scope="col" className="px-3 py-2 text-right">{metricLabel}</th></tr></thead><tbody>{points.map((point, index) => <tr key={point.period}><th scope="row" className="px-3 py-2 text-left font-normal">{point.label}</th><td className="px-3 py-2 text-right">{format(values[index])}</td></tr>)}</tbody></table></div></details>
    {values.every(v => v === 0) && <p className="mt-3 text-center text-xs text-text-muted dark:text-text-muted">{t("analytics.trend.empty", { metric: metricLabel.toLowerCase() })}</p>}
  </AnalyticsPanel>;
}
