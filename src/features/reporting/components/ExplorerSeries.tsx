import SectionPanel from "@/components/dashboard/SectionPanel";
import { formatDate, numberFormat } from "../reportUtils";
import { ExplorerTable, explorerCell } from "./ExplorerCommon";

type Point = { date: string; first: number; second?: number };
export default function ExplorerSeries({ title, points, firstLabel, secondLabel }: { title: string; points: Point[]; firstLabel: string; secondLabel?: string }) {
  const max = Math.max(1, ...points.map(p => Math.max(p.first, p.second ?? 0)));
  const line = (key: "first" | "second") => points.map((p, i) => `${30 + i * 740 / Math.max(1, points.length - 1)},${210 - (p[key] ?? 0) / max * 170}`).join(" ");
  return <SectionPanel title={title} description="Theo khoảng thời gian đang áp dụng. Bảng chi tiết bên dưới cho biết giá trị từng kỳ.">
    <div className="mb-3 flex flex-wrap gap-4 text-xs"><span className="text-brand-600">● {firstLabel}</span>{secondLabel && <span className="text-emerald-600">● {secondLabel}</span>}</div>
    <svg viewBox="0 0 800 250" className="w-full" role="img" aria-label={`${title}. Mở bảng số liệu để xem từng kỳ.`}>
      <title>{title}</title>
      {[0, 1, 2, 3].map(i => <g key={i}><line x1="30" y1={40 + i * 170 / 3} x2="770" y2={40 + i * 170 / 3} stroke="currentColor" className="text-ui-border" /><text x="0" y={44 + i * 170 / 3} fontSize="10" fill="currentColor" className="text-text-secondary">{numberFormat.format(Math.round(max * (3 - i) / 3))}</text></g>)}
      <polyline points={line("first")} fill="none" stroke="currentColor" strokeWidth="2.5" className="text-brand-600" />
      {secondLabel && <polyline points={line("second")} fill="none" stroke="currentColor" strokeWidth="2.5" className="text-emerald-500" />}
      {points.length === 1 && <circle cx="30" cy={210 - points[0].first / max * 170} r="4" className="fill-brand-600" />}
      {points.length > 0 && <><text x="30" y="240" fontSize="11" fill="currentColor" className="text-text-secondary">{formatDate(points[0].date)}</text><text x="770" y="240" textAnchor="end" fontSize="11" fill="currentColor" className="text-text-secondary">{formatDate(points[points.length - 1].date)}</text></>}
    </svg>
    <details className="mt-3"><summary className="cursor-pointer text-sm font-medium">Xem bảng số liệu</summary><div className="mt-3 max-h-80 overflow-y-auto"><ExplorerTable headers={["Kỳ", firstLabel, ...(secondLabel ? [secondLabel] : [])]}>{points.map(point => <tr key={point.date}><td className={explorerCell}>{formatDate(point.date)}</td><td className={explorerCell}>{numberFormat.format(point.first)}</td>{secondLabel && <td className={explorerCell}>{numberFormat.format(point.second ?? 0)}</td>}</tr>)}</ExplorerTable></div></details>
  </SectionPanel>;
}
