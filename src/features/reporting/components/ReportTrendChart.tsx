import { ChartNoAxesCombined, CircleHelp, Table2 } from "lucide-react";
import ReportDialogButton from "./ReportDialogButton";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { chartScale } from "@/components/dashboard/chartScale";
import useChartWidth from "@/components/dashboard/useChartWidth";
import ReportPanel from "./ReportPanel";
import { compactFormat, moneyFormat, numberFormat } from "../reportUtils";
import type { ReportTrendPoint } from "../types";
import useReportChartInteraction from "../useReportChartInteraction";
import ReportChartTooltip from "./ReportChartTooltip";

type Metric = "bookingsCreated" | "recordedRevenue" | "ticketsCreated" | "newUsers" | "completionEvents";
const metricNameKeys: Record<Metric, string> = { bookingsCreated: "trendChart.metricNames.bookingsCreated", recordedRevenue: "trendChart.metricNames.recordedRevenue", ticketsCreated: "trendChart.metricNames.ticketsCreated", newUsers: "trendChart.metricNames.newUsers", completionEvents: "trendChart.metricNames.completionEvents" };
export default function ReportTrendChart({ points, title, metrics = ["bookingsCreated", "recordedRevenue", "newUsers"] }: { points: ReportTrendPoint[]; title: string; metrics?: Metric[] }) {
  const { t } = useTranslation("reporting");
  const [metric, setMetric] = useState<Metric>(metrics[0]);
  const metricName = (key: Metric) => t(metricNameKeys[key]);
  const tooltipId = useId();
  const { ref: chartRef, width } = useChartWidth(780);
  const values = points.map(point => point[metric]);
  const { min, max, ticks } = chartScale(values, metric !== "recordedRevenue");
  const height = 230; const left = 60; const right = 20; const top = 22; const bottom = 32;
  const { active, svgProps, pointProps } = useReportChartInteraction({ count: points.length, width, left, right: width - right, top, bottom: height - bottom, resetKey: metric });
  const x = (i: number) => left + (points.length === 1 ? (width - left - right) / 2 : i / (points.length - 1) * (width - left - right));
  const y = (value: number) => top + (max - value) / (max - min) * (height - top - bottom);
  const selected = active !== null ? points[active] : undefined;
  const format = (value: number) => metric === "recordedRevenue" ? moneyFormat.format(value) : numberFormat.format(value);
  return <ReportPanel tone="teal" icon={ChartNoAxesCombined} title={title} description={t("reportUi.chartCaption")} action={<select aria-label={t("trendChart.metricAria", { title })} value={metric} onChange={e => setMetric(e.target.value as Metric)} className="ops-card rounded-md border border-ui-border bg-surface-card px-3 py-2 text-[16px] text-text-primary sm:text-sm">{metrics.map(key => <option key={key} value={key}>{metricName(key)}</option>)}</select>}>
    <div className="mb-2 flex min-h-7 items-center justify-between gap-2 text-sm" aria-live="polite">
      <span className="text-text-secondary">{selected?.label ?? t("trendChart.total")}</span>
      <strong className="tabular-nums text-brand-700 dark:text-brand-300">{format(selected ? selected[metric] : values.reduce((sum, value) => sum + value, 0))}</strong>
    </div>
    <div ref={chartRef} className="relative">
    <svg {...svgProps} viewBox={`0 0 ${width} ${height}`} className="w-full overflow-visible" role="group" aria-label={t("trendChart.chartAria", { title, metric: metricName(metric) })}>
      {ticks.map(value => { return <g key={value}>
        <line x1={left} x2={width - right} y1={y(value)} y2={y(value)} className="stroke-ui-border" strokeDasharray="4 4" />
        <text x={left - 10} y={y(value) + 4} textAnchor="end" className="fill-text-muted" fontSize="13">{compactFormat.format(value)}</text>
      </g>; })}
      <polyline points={values.map((value, index) => `${x(index)},${y(value)}`).join(" ")} fill="none" stroke="var(--chart-primary)" strokeWidth="3" strokeLinejoin="round" />
      {selected && active !== null && <line x1={x(active)} x2={x(active)} y1={top} y2={height - bottom} className="stroke-brand-400" strokeDasharray="4 4" pointerEvents="none" />}
      {points.map((point, index) => <g key={point.period} {...pointProps(index)} aria-label={`${point.label}: ${metricName(metric)} ${format(point[metric])}`} aria-describedby={active === index ? tooltipId : undefined} className="cursor-pointer outline-none">
        <circle cx={x(index)} cy={y(point[metric])} r="10" fill="transparent" />
        <circle cx={x(index)} cy={y(point[metric])} r={active === index || points.length === 1 ? 5 : points.length <= 31 ? 3 : 0} fill="var(--chart-primary)" stroke="var(--color-surface-card)" strokeWidth="2" />
      </g>)}
      {points.map((point, index) => (index === 0 || index === points.length - 1 || (width >= 480 && points.length > 4 && index === Math.floor(points.length / 2))) && <text key={point.period} x={x(index)} y={height - 6} textAnchor={index === 0 ? "start" : index === points.length - 1 ? "end" : "middle"} className="fill-text-muted" fontSize="13">{point.label}</text>)}
    </svg>
    {selected && active !== null && <ReportChartTooltip id={tooltipId} label={selected.label} xPercent={x(active) / width * 100} rows={[{ label: metricName(metric), value: format(selected[metric]), color: "bg-[var(--chart-primary)]" }]} />}
    </div>
    <div className="mt-3 flex flex-wrap gap-2 border-t border-ui-border pt-3"><ReportDialogButton title={t("trendChart.caption", { metric: metricName(metric) })} label={t("trendChart.viewTable")} icon={Table2}><div className="ops-table-scroll mt-3 overflow-x-auto"><table><caption className="sr-only">{t("trendChart.caption", { metric: metricName(metric) })}</caption><thead><tr><th scope="col" className="px-3 py-2 text-left">{t("trendChart.period")}</th><th scope="col" className="px-3 py-2 text-right">{metricName(metric)}</th></tr></thead><tbody>{points.map(point => <tr key={point.period}><th scope="row" className="px-3 py-2 text-left font-normal">{point.label}</th><td className="px-3 py-2 text-right">{format(point[metric])}</td></tr>)}</tbody></table></div></ReportDialogButton><ReportDialogButton title={t("reportUi.chartHelp")} icon={CircleHelp}><p className="text-sm leading-6 text-text-secondary">{t("trendChart.description")}</p></ReportDialogButton></div>
    {values.every(value => value === 0) && <p className="mt-2 text-center text-xs text-text-secondary">{t("trendChart.noData", { metric: metricName(metric).toLowerCase() })}</p>}
  </ReportPanel>;
}
