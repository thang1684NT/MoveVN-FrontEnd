import { useEffect, useRef, useState } from "react";
import SectionPanel from "@/components/dashboard/SectionPanel";
import { compactFormat, formatDate, numberFormat } from "../reportUtils";
import { ExplorerTable, explorerCell } from "./ExplorerCommon";

type Point = { date: string; first: number; second?: number };
export default function ExplorerSeries({ title, points, firstLabel, secondLabel }: { title: string; points: Point[]; firstLabel: string; secondLabel?: string }) {
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(800);
  useEffect(() => {
    const target = container.current;
    if (!target) return;
    const observer = new ResizeObserver(entries => setWidth(Math.max(250, Math.round(entries[0].contentRect.width))));
    observer.observe(target);
    return () => observer.disconnect();
  }, []);
  const max = Math.max(1, ...points.map(p => Math.max(p.first, p.second ?? 0)));
  const left = 52, right = width - 16;
  const line = (key: "first" | "second") => points.map((p, i) => `${left + i * (right - left) / Math.max(1, points.length - 1)},${210 - (p[key] ?? 0) / max * 170}`).join(" ");
  return <SectionPanel title={title} description="Theo khoảng thời gian đang áp dụng. Bảng chi tiết bên dưới cho biết giá trị từng kỳ.">
    <div className="mb-3 flex flex-wrap gap-4 text-xs"><span className="text-brand-600">● {firstLabel}</span>{secondLabel && <span className="text-emerald-600">● {secondLabel}</span>}</div>
    <div ref={container}><svg viewBox={`0 0 ${width} 250`} className="w-full" role="img" aria-label={`${title}. Mở bảng số liệu để xem từng kỳ.`}>
      <title>{title}</title>
      {[0, 1, 2, 3].map(i => <g key={i}><line x1={left} y1={40 + i * 170 / 3} x2={right} y2={40 + i * 170 / 3} stroke="currentColor" className="text-ui-border" /><text x={left - 8} y={44 + i * 170 / 3} textAnchor="end" fontSize="12" fill="currentColor" className="text-text-secondary">{compactFormat.format(Math.round(max * (3 - i) / 3))}</text></g>)}
      <polyline points={line("first")} fill="none" stroke="currentColor" strokeWidth="2.5" className="text-brand-600" />
      {secondLabel && <polyline points={line("second")} fill="none" stroke="currentColor" strokeWidth="2.5" className="text-emerald-500" />}
      {points.length === 1 && <><circle cx={left} cy={210 - points[0].first / max * 170} r="4" className="fill-brand-600" />{secondLabel && <circle cx={left} cy={210 - (points[0].second ?? 0) / max * 170} r="4" className="fill-emerald-500" />}</>}
      {points.length > 0 && <><text x={left} y="240" fontSize="12" fill="currentColor" className="text-text-secondary">{formatDate(points[0].date)}</text>{points.length > 1 && <text x={right} y="240" textAnchor="end" fontSize="12" fill="currentColor" className="text-text-secondary">{formatDate(points[points.length - 1].date)}</text>}</>}
    </svg></div>
    {points.length > 0 && points.every(point => point.first === 0 && (point.second ?? 0) === 0) && <p className="text-sm text-text-secondary">Chưa phát sinh số liệu trong kỳ.</p>}
    <details className="mt-3"><summary className="cursor-pointer text-sm font-medium">Xem bảng số liệu</summary><div className="mt-3 max-h-80 overflow-y-auto"><ExplorerTable headers={["Kỳ", firstLabel, ...(secondLabel ? [secondLabel] : [])]}>{points.map(point => <tr key={point.date}><td className={explorerCell}>{formatDate(point.date)}</td><td className={explorerCell}>{numberFormat.format(point.first)}</td>{secondLabel && <td className={explorerCell}>{numberFormat.format(point.second ?? 0)}</td>}</tr>)}</ExplorerTable></div></details>
  </SectionPanel>;
}
