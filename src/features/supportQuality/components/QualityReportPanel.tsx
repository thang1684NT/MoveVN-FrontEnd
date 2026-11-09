import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { BarChart3, Clock3, RefreshCw, Star, Target } from "lucide-react";
import Button from "@/components/common/Button";
import SectionPanel from "@/components/dashboard/SectionPanel";
import { EmptyExplorerRow, ExplorerState, ExplorerTable, ExplorerPagination, explorerCell as cell, explorerControl as control } from "@/features/reporting/components/ExplorerCommon";
import { supportTicketPriorityLabels } from "@/features/supportTickets/supportTicketConstants";
import { getQualityReport, getQualityStaff } from "../api";
import { useQualityLoad } from "../useQualityLoad";
import type { QualityQuery, QualityReport } from "../types";
import { qualityDuration, qualityNumber, qualityTimestamp } from "../format";

function todayInVietnam(offset = 0) {
  return new Date(Date.now() + 7 * 3600000 + offset * 86400000).toISOString().slice(0, 10);
}
function QualityChart({ trend }: { trend: QualityReport["trend"] }) {
  const { t } = useTranslation("support");
  const [hovered, setHovered] = useState<number | null>(null);
  const [focused, setFocused] = useState<number | null>(null);
  const active = focused ?? hovered;
  const buckets = useMemo(() => {
    const size = trend.length > 31 ? 7 : 1;
    return Array.from({ length: Math.ceil(trend.length / size) }, (_, index) => {
      const rows = trend.slice(index * size, (index + 1) * size);
      return { label: rows[0].date + (rows.length > 1 ? ` – ${rows[rows.length - 1].date}` : ""), started: rows.reduce((sum, x) => sum + x.started, 0), resolved: rows.reduce((sum, x) => sum + x.resolved, 0), late: rows.reduce((sum, x) => sum + x.lateResolved, 0) };
    });
  }, [trend]);
  const maximum = Math.max(2, ...buckets.map(x => Math.max(x.started, x.resolved)));
  const step = 720 / Math.max(1, buckets.length);
  const selected = active == null ? null : buckets[active];
  return <div className="space-y-3">
    <div className="flex flex-wrap gap-4 text-xs text-text-secondary"><span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-violet-500" />{t("quality.chartStarted")}</span><span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />{t("quality.chartResolved")}</span></div>
    <div className="rounded-md bg-surface-subtle p-3" onMouseLeave={() => setHovered(null)}>
      <svg viewBox="0 0 780 240" className="w-full" aria-label={t("quality.chartAria")} role="group">
        {[0, 0.5, 1].map(fraction => <g key={fraction}><line x1="45" x2="765" y1={200 - fraction * 170} y2={200 - fraction * 170} stroke="currentColor" className="text-ui-border" /><text x="35" y={204 - fraction * 170} textAnchor="end" fontSize="11" fill="currentColor" className="text-text-secondary">{Math.ceil(maximum * fraction)}</text></g>)}
        {buckets.map((bucket, index) => <g key={bucket.label} tabIndex={0} role="img" aria-label={t("quality.chartBarAria", { label: bucket.label, started: bucket.started, resolved: bucket.resolved, late: bucket.late })} onMouseEnter={() => setHovered(index)} onClick={() => setHovered(index)} onFocus={() => setFocused(index)} onBlur={() => setFocused(null)} className="outline-none">
          <rect x={45 + index * step} y="20" width={step} height="190" fill="transparent" />
          <rect x={45 + index * step + step * .12} y={200 - bucket.started / maximum * 170} width={Math.max(1, step * .32)} height={bucket.started / maximum * 170} rx="2" fill="#8b5cf6" opacity={active == null || active === index ? 1 : .5} />
          <rect x={45 + index * step + step * .51} y={200 - bucket.resolved / maximum * 170} width={Math.max(1, step * .32)} height={bucket.resolved / maximum * 170} rx="2" fill="#10b981" opacity={active == null || active === index ? 1 : .5} />
          {(index === 0 || index === buckets.length - 1 || index % Math.max(1, Math.ceil(buckets.length / 6)) === 0) && <text x={45 + (index + .5) * step} y="226" textAnchor="middle" fontSize="10" fill="currentColor" className="text-text-secondary">{bucket.label.slice(5, 10).split("-").reverse().join("/")}</text>}
        </g>)}
      </svg>
      <div aria-live="polite" className="h-24 overflow-y-auto rounded-md sm:h-16 bg-surface-card px-3 py-2 text-xs leading-5 text-text-secondary">{selected ? <><strong className="text-text-primary">{selected.label}</strong> · {t("quality.chartDetailStarted")} <strong>{selected.started}</strong> · {t("quality.chartDetailResolved")} <strong>{selected.resolved}</strong> · {t("quality.chartDetailLate")} <strong>{selected.late}</strong></> : t("quality.chartHint")}</div>
    </div>
  </div>;
}
export default function QualityReportPanel({ admin }: { admin: boolean }) {
  const { t } = useTranslation("support");
  const [draft, setDraft] = useState<QualityQuery>({ fromDate: todayInVietnam(-29), toDate: todayInVietnam() });
  const [query, setQuery] = useState(draft);
  const [validation, setValidation] = useState<string | null>(null);
  const [staffPage, setStaffPage] = useState(1);
  const loader = useCallback((signal: AbortSignal) => getQualityReport(query, signal), [query]);
  const { data, loading, error, reload } = useQualityLoad(loader);
  const staffLoader = useCallback((signal: AbortSignal) => getQualityStaff(signal), []);
  const staff = useQualityLoad(staffLoader);
  const summary = data?.summary;
  const visibleStaffPage = Math.min(staffPage, Math.max(1, Math.ceil((data?.staff.length || 0) / 10)));
  return <div className="space-y-5">
    <SectionPanel title={t("quality.reportTitle")} description={t("quality.reportDescription")} action={<Button variant="outline" size="sm" disabled={loading} onClick={reload}><RefreshCw className="h-4 w-4" />{t("quality.refresh")}</Button>}>
      <form onSubmit={event => { event.preventDefault(); const start = new Date(draft.fromDate!), end = new Date(draft.toDate!); if (end < start || (end.getTime() - start.getTime()) / 86400000 > 365) { setValidation(t("quality.validationRange")); return; } setValidation(null); setQuery({ ...draft }); }} className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <label className="text-xs font-medium text-text-secondary">{t("quality.fromDate")}<input type="date" required value={draft.fromDate} className={`${control} mt-1`} onChange={event => setDraft(x => ({ ...x, fromDate: event.target.value }))} /></label>
        <label className="text-xs font-medium text-text-secondary">{t("quality.toDate")}<input type="date" required min={draft.fromDate} value={draft.toDate} className={`${control} mt-1`} onChange={event => setDraft(x => ({ ...x, toDate: event.target.value }))} /></label>
        <label className="text-xs font-medium text-text-secondary">{t("quality.priorityLabel")}<select aria-label={t("quality.priorityLabel")} value={draft.priority || ""} className={`${control} mt-1`} onChange={event => setDraft(x => ({ ...x, priority: event.target.value || undefined }))}><option value="">{t("quality.all")}</option>{Object.entries(supportTicketPriorityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        {admin ? <label className="text-xs font-medium text-text-secondary">{t("quality.staffLabelShort")}<select aria-label={t("quality.staffLabelShort")} value={draft.staffId || ""} className={`${control} mt-1`} onChange={event => setDraft(x => ({ ...x, staffId: event.target.value ? Number(event.target.value) : undefined }))}><option value="">{t("quality.allTeam")}</option>{staff.data?.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}</select></label> : <p className="text-xs leading-5 text-text-secondary">{t("quality.staffOnlyStats")}</p>}
        <Button type="submit">{t("quality.applyFilters")}</Button>
      </form>
      {validation && <p role="alert" className="mt-3 text-sm text-rose-600">{validation}</p>}
      {admin && staff.error && <p role="alert" className="mt-3 text-xs text-rose-600">{t("quality.staffLoadError")} <button type="button" onClick={staff.reload} className="underline">{t("quality.retry")}</button></p>}
    </SectionPanel>
    <ExplorerState loading={loading && !data} error={error} retry={reload} />
    {data && summary && !error && <>
      <p className="text-xs text-text-secondary">{t("quality.viewingPeriod")} <strong>{data.fromDate} – {data.toDate}</strong> · {t("quality.generatedAt", { time: qualityTimestamp(data.generatedAt) })}</p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[
        { label: t("quality.metricCycles"), value: qualityNumber(summary.cycles), note: t("quality.metricCyclesNote", { open: summary.open, overdue: summary.overdue, dueSoon: summary.dueSoon }), icon: BarChart3 },
        { label: t("quality.metricResponse"), value: qualityNumber(summary.responseMetPercent, "%"), note: t("quality.metricResponseNote", { count: summary.responses, avg: qualityDuration(summary.averageResponseMinutes) }), icon: Target },
        { label: t("quality.metricResolution"), value: qualityNumber(summary.resolutionMetPercent, "%"), note: t("quality.metricResolutionNote", { count: summary.resolutions, avg: qualityDuration(summary.averageResolutionMinutes) }), icon: Clock3 },
        { label: t("quality.metricSatisfaction"), value: qualityNumber(summary.averageRating, "/5"), note: t("quality.metricSatisfactionNote", { count: summary.ratings }), icon: Star },
      ].map(metric => <div key={metric.label} className="ops-card rounded-md border border-ui-border bg-surface-card p-5 shadow-sm"><div className="flex items-center justify-between gap-2"><p className="text-xs font-semibold uppercase tracking-wide text-text-secondary">{metric.label}</p><metric.icon className="h-5 w-5 text-brand-600" /></div><p className="mt-4 text-3xl font-bold tabular-nums text-text-primary">{metric.value}</p><p className="mt-2 text-xs leading-5 text-text-secondary">{metric.note}</p></div>)}</div>
      <SectionPanel title={t("quality.trendTitle")} description={t("quality.trendDescription")}><QualityChart trend={data.trend} /></SectionPanel>
      <SectionPanel title={admin ? t("quality.staffPerfTitleAdmin") : t("quality.staffPerfTitleStaff")} description={t("quality.staffPerfDescription")}>
        <ExplorerTable headers={[t("quality.colStaffName"), t("quality.colOpen"), t("quality.colResponse"), t("quality.colResolution"), t("quality.colAvgTime"), t("quality.colRating")]}>{data.staff.slice((visibleStaffPage - 1) * 10, visibleStaffPage * 10).map(person => <tr key={person.id}><td className={cell}><strong>{person.name}</strong></td><td className={cell}>{person.assignedOpen}</td><td className={cell}>{t("quality.cyclesCount", { count: person.responses })}<p className="mt-1 text-xs text-text-secondary">{qualityNumber(person.responseMetPercent, "%")}</p></td><td className={cell}>{t("quality.cyclesCount", { count: person.resolutions })}<p className="mt-1 text-xs text-text-secondary">{qualityNumber(person.resolutionMetPercent, "%")}</p></td><td className={cell}><p>{t("quality.responseTime", { time: qualityDuration(person.averageResponseMinutes) })}</p><p className="mt-1 text-xs text-text-secondary">{t("quality.resolutionTime", { time: qualityDuration(person.averageResolutionMinutes) })}</p></td><td className={cell}>{qualityNumber(person.averageRating, "/5")}<p className="mt-1 text-xs text-text-secondary">{t("quality.ratingsCount", { count: person.ratings })}</p></td></tr>)}{!data.staff.length && <EmptyExplorerRow columns={6} />}</ExplorerTable><ExplorerPagination page={visibleStaffPage} pageSize={10} totalCount={data.staff.length} onPage={setStaffPage} />
      </SectionPanel>
      <details className="ops-card rounded-md border border-ui-border bg-surface-card p-4 text-sm text-text-secondary"><summary className="cursor-pointer font-semibold text-text-primary">{t("quality.methodologyTitle")}</summary><div className="mt-3 space-y-2 leading-6"><p>{t("quality.methodology1")}</p><p>{t("quality.methodology2")}</p><p>{t("quality.methodology3", { count: summary.untrackedTickets })}</p><p>{t("quality.methodology4")}</p></div></details>
    </>}
  </div>;
}
