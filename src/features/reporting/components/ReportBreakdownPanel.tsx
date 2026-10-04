import SectionPanel from "@/components/dashboard/SectionPanel";
import type { ReportBreakdown } from "../types";
import { numberFormat, reportLabels } from "../reportUtils";

const colors = ["bg-violet-500", "bg-sky-500", "bg-emerald-500", "bg-amber-500", "bg-rose-500", "bg-indigo-400", "bg-teal-400"];
export default function ReportBreakdownPanel({ title, description, items }: { title: string; description: string; items: ReportBreakdown[] }) {
  const total = items.reduce((sum, item) => sum + item.count, 0);
  return <SectionPanel title={title} description={description}>
    {!total ? <p className="py-8 text-center text-sm text-text-secondary">Không có dữ liệu trong kỳ.</p> : <>
      <div className="mb-5 flex h-3 overflow-hidden rounded-full bg-surface-subtle" aria-hidden="true">
        {items.map((item, index) => <div key={item.key} className={colors[index % colors.length]} style={{ width: `${item.count / total * 100}%` }} />)}
      </div>
      <ul className="space-y-3">{items.map((item, index) => <li key={item.key} className="flex items-center justify-between gap-3 text-sm">
        <span className="flex min-w-0 items-center gap-2"><span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${colors[index % colors.length]}`} /><span className="truncate">{reportLabels[item.key] ?? item.key}</span></span>
        <span className="shrink-0 tabular-nums"><strong>{numberFormat.format(item.count)}</strong><span className="ml-3 inline-block w-12 text-right text-text-secondary">{(item.count / total * 100).toFixed(1)}%</span></span>
      </li>)}</ul>
      <p className="mt-5 border-t border-ui-border pt-3 text-xs text-text-secondary">Tổng cộng {numberFormat.format(total)}</p>
    </>}
  </SectionPanel>;
}
