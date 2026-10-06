import { useState } from "react";
import SectionPanel from "@/components/dashboard/SectionPanel";
import { compactFormat, moneyFormat, numberFormat } from "../reportUtils";
import type { ReportTrendPoint } from "../types";

type Metric = "bookingsCreated" | "recordedRevenue" | "ticketsCreated" | "newUsers";
const metricNames: Record<Metric, string> = { bookingsCreated: "Đơn tạo mới", recordedRevenue: "Doanh thu ghi nhận", ticketsCreated: "Ticket tạo mới", newUsers: "Người dùng mới" };
export default function ReportTrendChart({ points, title, metrics = ["bookingsCreated", "recordedRevenue", "newUsers"] }: { points: ReportTrendPoint[]; title: string; metrics?: Metric[] }) {
  const [metric, setMetric] = useState<Metric>(metrics[0]);
  const [active, setActive] = useState<number | null>(null);
  const values = points.map(point => point[metric]);
  const min = Math.min(0, ...values); const max = Math.max(1, ...values);
  const width = 780; const height = 230; const left = 60; const right = 20; const top = 22; const bottom = 32;
  const x = (i: number) => left + (points.length === 1 ? (width - left - right) / 2 : i / (points.length - 1) * (width - left - right));
  const y = (value: number) => top + (max - value) / (max - min) * (height - top - bottom);
  const selected = active !== null ? points[active] : undefined;
  const format = (value: number) => metric === "recordedRevenue" ? moneyFormat.format(value) : numberFormat.format(value);
  return <SectionPanel title={title} description="Di chuột hoặc dùng phím Tab vào điểm để xem số liệu." action={<select aria-label={`Chỉ số ${title}`} value={metric} onChange={e => { setMetric(e.target.value as Metric); setActive(null); }} className="rounded-md border border-ui-border bg-surface-card px-3 py-2 text-sm text-text-primary">{metrics.map(key => <option key={key} value={key}>{metricNames[key]}</option>)}</select>}>
    <div className="mb-2 flex min-h-7 items-center justify-between gap-2 text-sm" aria-live="polite">
      <span className="text-text-secondary">{selected?.label ?? "Tổng trong kỳ"}</span>
      <strong className="tabular-nums text-brand-700 dark:text-brand-300">{format(selected ? selected[metric] : values.reduce((sum, value) => sum + value, 0))}</strong>
    </div>
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full overflow-visible" role="group" aria-label={`${title}: ${metricNames[metric]}`}>
      {[0, 1, 2, 3].map(index => { const value = min + (max - min) * index / 3; return <g key={index}>
        <line x1={left} x2={width - right} y1={y(value)} y2={y(value)} className="stroke-slate-200 dark:stroke-neutral-700" strokeDasharray="4 4" />
        <text x={left - 10} y={y(value) + 4} textAnchor="end" className="fill-slate-500 dark:fill-gray-400" fontSize="11">{compactFormat.format(value)}</text>
      </g>; })}
      <polyline points={values.map((value, index) => `${x(index)},${y(value)}`).join(" ")} fill="none" stroke="#8b5cf6" strokeWidth="3" strokeLinejoin="round" />
      {points.map((point, index) => <g key={point.period} tabIndex={0} role="button" aria-label={`${point.label}: ${format(point[metric])}`} onFocus={() => setActive(index)} onBlur={() => setActive(null)} onMouseEnter={() => setActive(index)} onMouseLeave={() => setActive(null)} onClick={() => setActive(index)} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setActive(index); } }} className="cursor-pointer outline-none">
        <circle cx={x(index)} cy={y(point[metric])} r="10" fill="transparent" />
        <circle cx={x(index)} cy={y(point[metric])} r={active === index || points.length === 1 ? 5 : points.length <= 31 ? 3 : 0} fill="#8b5cf6" stroke="white" strokeWidth="2" />
        <title>{point.label}: {format(point[metric])}</title>
      </g>)}
      {points.map((point, index) => (index === 0 || index === points.length - 1 || (points.length > 4 && index === Math.floor(points.length / 2))) && <text key={point.period} x={x(index)} y={height - 6} textAnchor={index === 0 ? "start" : index === points.length - 1 ? "end" : "middle"} className="fill-slate-500 dark:fill-gray-400" fontSize="11">{point.label}</text>)}
    </svg>
    {values.every(value => value === 0) && <p className="mt-2 text-center text-xs text-text-secondary">Không phát sinh {metricNames[metric].toLowerCase()} trong kỳ đã chọn.</p>}
  </SectionPanel>;
}
