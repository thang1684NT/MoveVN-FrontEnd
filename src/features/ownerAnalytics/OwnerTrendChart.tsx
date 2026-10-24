import { useId, useState } from "react";
import useReportChartInteraction from "@/features/reporting/useReportChartInteraction";
import ReportChartTooltip from "@/features/reporting/components/ReportChartTooltip";
import { money, number, type OwnerTrendPoint } from "./types";

const metrics = { walletIncome: "Thu nhập qua ví", confirmedBookings: "Đơn hợp lệ", completedTrips: "Chuyến hoàn tất", completedTripValue: "Giá trị chuyến hoàn tất" };
export default function OwnerTrendChart({ points }: { points: OwnerTrendPoint[] }) {
  const [metric, setMetric] = useState<keyof typeof metrics>("walletIncome");
  const tooltipId = useId();
  const values = points.map(p => p[metric]); const min = Math.min(0, ...values); const max = Math.max(1, ...values);
  const { active, svgProps, pointProps } = useReportChartInteraction({ count: points.length, width: 760, left: 64, right: 740, top: 24, bottom: 204, resetKey: points.map(p => p.period).join(",") + metric });
  const x = (i: number) => 64 + (points.length === 1 ? 338 : i / (points.length - 1) * 676);
  const y = (v: number) => 24 + (max - v) / (max - min) * 180;
  const format = (value: number) => metric === "walletIncome" || metric === "completedTripValue" ? money(value) : number(value);
  const selected = active === null ? undefined : points[active];
  return <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-ui-border dark:bg-surface-elevated">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-bold">Xu hướng hoạt động</h2><p className="mt-1 text-xs leading-5 text-slate-500 dark:text-text-muted">Chạm hoặc rê chuột để xem từng kỳ. Hỗ trợ Tab và phím mũi tên.</p></div><select aria-label="Chỉ số biểu đồ" value={metric} onChange={e => setMetric(e.target.value as keyof typeof metrics)} className="max-w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-ui-border dark:bg-surface-base">{Object.entries(metrics).map(([k, v]) => <option value={k} key={k}>{v}</option>)}</select></div>
    <div aria-live="polite" className="mb-3 mt-5 flex flex-wrap justify-between gap-2 text-sm"><span className="text-slate-500 dark:text-text-muted">{selected?.label ?? "Tổng trong kỳ"}</span><strong className="text-brand-700 dark:text-brand-300">{format(selected ? selected[metric] : values.reduce((a, b) => a + b, 0))}</strong></div>
    <div className="relative"><svg {...svgProps} viewBox="0 0 760 242" className="w-full" role="group" aria-label={"Biểu đồ " + metrics[metric]}>
      {[0, 1, 2, 3].map(i => { const v = min + (max - min) * i / 3; return <g key={i}><line x1="64" x2="740" y1={y(v)} y2={y(v)} className="stroke-slate-100 dark:stroke-neutral-700" strokeDasharray="4 5" /><text x="54" y={y(v) + 4} textAnchor="end" fontSize="11" className="fill-slate-400">{new Intl.NumberFormat("vi-VN", { notation: "compact", maximumFractionDigits: 1 }).format(v)}</text></g>; })}
      <line x1="64" x2="740" y1={y(0)} y2={y(0)} className="stroke-slate-300 dark:stroke-neutral-600" />
      <polyline points={values.map((v, i) => `${x(i)},${y(v)}`).join(" ")} fill="none" stroke="#8b5cf6" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {points.map((p, i) => <g key={p.period} {...pointProps(i)} aria-label={`${p.label}: ${format(p[metric])}`} aria-describedby={active === i ? tooltipId : undefined} className="cursor-pointer outline-none"><circle cx={x(i)} cy={y(p[metric])} r="12" fill="transparent" /><circle cx={x(i)} cy={y(p[metric])} r={active === i ? 6 : points.length <= 31 ? 3.5 : 0} fill="#8b5cf6" stroke="white" strokeWidth="2" /></g>)}
      {points.map((p, i) => (i === 0 || i === points.length - 1 || (points.length > 4 && i === Math.floor(points.length / 2))) && <text key={p.period} x={x(i)} y="232" textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"} fontSize="11" className="fill-slate-400">{p.label}</text>)}
    </svg>{selected && active !== null && <ReportChartTooltip id={tooltipId} label={selected.label} xPercent={x(active) / 760 * 100} rows={[{ label: metrics[metric], value: format(selected[metric]), color: "bg-violet-500" }]} />}</div>
    {values.every(v => v === 0) && <p className="mt-3 text-center text-xs text-slate-500 dark:text-text-muted">Chưa phát sinh {metrics[metric].toLowerCase()} trong kỳ.</p>}
  </section>;
}
