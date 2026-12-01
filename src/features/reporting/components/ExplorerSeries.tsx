import { ChartNoAxesCombined, Table2 } from "lucide-react";
import ReportDialogButton from "./ReportDialogButton";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import ReportPanel from "./ReportPanel";
import { compactFormat, formatDate, numberFormat } from "../reportUtils";
import { ExplorerTable, explorerCell } from "./ExplorerCommon";
import useReportChartInteraction from "../useReportChartInteraction";
import ReportChartTooltip from "./ReportChartTooltip";

type Point = { date: string; first: number; second?: number };
export default function ExplorerSeries({ title, points, firstLabel, secondLabel }: { title: string; points: Point[]; firstLabel: string; secondLabel?: string }) {
  const { t } = useTranslation("reporting");
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(800);
  const tooltipId = useId();
  useEffect(() => {
    const target = container.current;
    if (!target) return;
    const observer = new ResizeObserver(entries => setWidth(Math.max(250, Math.round(entries[0].contentRect.width))));
    observer.observe(target);
    return () => observer.disconnect();
  }, []);
  const max = Math.max(1, ...points.map(p => Math.max(p.first, p.second ?? 0)));
  const left = 52, right = width - 16;
  const x = (index: number) => points.length === 1 ? (left + right) / 2 : left + index * (right - left) / Math.max(1, points.length - 1);
  const y = (value: number) => 210 - value / max * 170;
  const line = (key: "first" | "second") => points.map((p, i) => `${x(i)},${y(p[key] ?? 0)}`).join(" ");
  const { active, svgProps, pointProps } = useReportChartInteraction({ count: points.length, width, left, right, top: 40, bottom: 210, resetKey: points });
  const selected = active !== null ? points[active] : undefined;
  return <ReportPanel tone="teal" icon={ChartNoAxesCombined} title={title} description={t("trendChart.seriesDescription")}>
    <div className="mb-3 flex flex-wrap gap-4 text-xs"><span className="text-brand-600">● {firstLabel}</span>{secondLabel && <span className="text-emerald-600">● {secondLabel}</span>}</div>
    <div ref={container} className="relative"><svg {...svgProps} viewBox={`0 0 ${width} 250`} className="w-full" role="group" aria-label={title}>
      <title>{title}</title>
      {[0, 1, 2, 3].map(i => <g key={i}><line x1={left} y1={40 + i * 170 / 3} x2={right} y2={40 + i * 170 / 3} stroke="currentColor" className="text-ui-border" /><text x={left - 8} y={44 + i * 170 / 3} textAnchor="end" fontSize="12" fill="currentColor" className="text-text-secondary">{compactFormat.format(Math.round(max * (3 - i) / 3))}</text></g>)}
      <polyline points={line("first")} fill="none" stroke="currentColor" strokeWidth="2.5" className="text-brand-600" />
      {secondLabel && <polyline points={line("second")} fill="none" stroke="currentColor" strokeWidth="2.5" className="text-emerald-500" />}
      {selected && active !== null && <line x1={x(active)} x2={x(active)} y1="40" y2="210" className="stroke-brand-400" strokeDasharray="4 4" pointerEvents="none" />}
      {points.map((point, index) => <g key={point.date} {...pointProps(index)} aria-label={t("trendChart.pointAria", { date: formatDate(point.date), first: firstLabel, firstValue: numberFormat.format(point.first), second: secondLabel ? `, ${secondLabel} ${numberFormat.format(point.second ?? 0)}` : "" })} aria-describedby={active === index ? tooltipId : undefined} className="cursor-pointer outline-none">
        <circle cx={x(index)} cy={y(point.first)} r="10" fill="transparent" />
        <circle cx={x(index)} cy={y(point.first)} r={active === index || points.length === 1 ? 5 : points.length <= 31 ? 3 : 0} className="fill-brand-600" stroke="white" strokeWidth="2" />
        {secondLabel && <><circle cx={x(index)} cy={y(point.second ?? 0)} r="10" fill="transparent" /><circle cx={x(index)} cy={y(point.second ?? 0)} r={active === index || points.length === 1 ? 5 : points.length <= 31 ? 3 : 0} className="fill-emerald-500" stroke="white" strokeWidth="2" /></>}
      </g>)}
      {points.length > 0 && <><text x={left} y="240" fontSize="12" fill="currentColor" className="text-text-secondary">{formatDate(points[0].date)}</text>{points.length > 1 && <text x={right} y="240" textAnchor="end" fontSize="12" fill="currentColor" className="text-text-secondary">{formatDate(points[points.length - 1].date)}</text>}</>}
    </svg>
      {selected && active !== null && <ReportChartTooltip id={tooltipId} label={formatDate(selected.date)} xPercent={x(active) / width * 100} rows={[{ label: firstLabel, value: numberFormat.format(selected.first), color: "bg-violet-500" }, ...(secondLabel ? [{ label: secondLabel, value: numberFormat.format(selected.second ?? 0), color: "bg-emerald-500" }] : [])]} />}
    </div>
    {points.length > 0 && points.every(point => point.first === 0 && (point.second ?? 0) === 0) && <p className="text-sm text-text-secondary">{t("trendChart.seriesNoData")}</p>}
    <div className="mt-3"><ReportDialogButton title={title} label={t("trendChart.viewTable")} icon={Table2}><div className="mt-3 max-h-80 overflow-y-auto"><ExplorerTable headers={[t("trendChart.period"), firstLabel, ...(secondLabel ? [secondLabel] : [])]}>{points.map(point => <tr key={point.date}><td className={explorerCell}>{formatDate(point.date)}</td><td className={explorerCell}>{numberFormat.format(point.first)}</td>{secondLabel && <td className={explorerCell}>{numberFormat.format(point.second ?? 0)}</td>}</tr>)}</ExplorerTable></div></ReportDialogButton></div>
  </ReportPanel>;
}
