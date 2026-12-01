import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import ReportPanel, { type ReportPanelTone } from "./ReportPanel";
import type { ReportBreakdown } from "../types";
import { numberFormat, reportLabels } from "../reportUtils";
import ReportChartTooltip from "./ReportChartTooltip";
import { ChartNoAxesColumn, type LucideIcon } from "lucide-react";
import ReportDialogButton from "./ReportDialogButton";

const colors = ["bg-violet-500", "bg-sky-500", "bg-emerald-500", "bg-amber-500", "bg-rose-500", "bg-indigo-400", "bg-teal-400"];
export default function ReportBreakdownPanel({ title, description, items, icon: Icon = ChartNoAxesColumn, limit, tone }: { title: string; description: string; items: ReportBreakdown[]; icon?: LucideIcon; limit?: number; tone?: ReportPanelTone }) {
  const { t } = useTranslation("reporting");
  const total = items.reduce((sum, item) => sum + item.count, 0);
  const [active, setActive] = useState<number | null>(null);
  const tooltipId = useId();
  useEffect(() => setActive(null), [items]);
  const selected = active !== null ? items[active] : undefined;
  const selectedLabel = selected ? reportLabels[selected.key] ?? selected.key : "";
  const selectedPercent = selected && total > 0 ? `${(selected.count / total * 100).toFixed(1)}%` : "";
  const visible = limit ? items.filter(item => item.count > 0).slice().sort((a, b) => b.count - a.count).slice(0, limit) : items;
  return <ReportPanel icon={Icon} tone={tone} title={title} description={description}>
    {!total ? <p className="py-8 text-center text-sm text-text-secondary">{t("breakdown.empty")}</p> : <>
      <div className="relative mb-5" onPointerLeave={() => setActive(null)}>
        <div className="flex h-3 rounded-full bg-surface-subtle" role="group" aria-label={t("breakdown.aria", { title })}>
          {items.map((item, index) => item.count > 0 && <button key={item.key} type="button" className={`${colors[index % colors.length]} first:rounded-l-full last:rounded-r-full focus-visible:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500`} style={{ width: `${item.count / total * 100}%` }} aria-label={t("breakdown.itemAria", { label: reportLabels[item.key] ?? item.key, value: numberFormat.format(item.count), percent: (item.count / total * 100).toFixed(1) })} aria-describedby={active === index ? tooltipId : undefined} onPointerEnter={() => setActive(index)} onFocus={() => setActive(index)} onBlur={() => setActive(null)} onClick={() => setActive(index)} />)}
        </div>
        {selected && active !== null && <ReportChartTooltip id={tooltipId} top={20} label={selectedLabel} xPercent={(items.slice(0, active).reduce((sum, item) => sum + item.count, 0) + selected.count / 2) / total * 100} rows={[{ label: t("breakdown.tooltipCount"), value: numberFormat.format(selected.count), color: colors[active % colors.length] }, { label: t("breakdown.tooltipPercent"), value: selectedPercent }]} />}
      </div>
      <ul className="space-y-3">{visible.map(item => <li key={item.key} className="flex items-center justify-between gap-3 text-sm">
        <span className="flex min-w-0 items-center gap-2"><span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${colors[items.indexOf(item) % colors.length]}`} /><span className="truncate">{reportLabels[item.key] ?? item.key}</span></span>
        <span className="shrink-0 tabular-nums"><strong>{numberFormat.format(item.count)}</strong><span className="ml-3 inline-block w-12 text-right text-text-secondary">{(item.count / total * 100).toFixed(1)}%</span></span>
      </li>)}</ul>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-ui-border pt-3"><p className="text-xs text-text-secondary">{t("breakdown.total", { total: numberFormat.format(total) })}</p>{limit && items.length > visible.length && <ReportDialogButton title={title} label={t("reportUi.viewAll")} icon={Icon}><ReportBreakdownPanel title={title} description={description} items={items} icon={Icon} tone={tone} /></ReportDialogButton>}</div>
    </>}
  </ReportPanel>;
}
