import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { RefreshCw, Search } from "lucide-react";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import SectionPanel from "@/components/dashboard/SectionPanel";
import { EmptyExplorerRow, ExplorerPagination, ExplorerState, ExplorerTable, explorerCell as cell, explorerControl as control } from "@/features/reporting/components/ExplorerCommon";
import { supportTicketPriorityLabels, supportTicketStatusLabels } from "@/features/supportTickets/supportTicketConstants";
import SupportTicketNumber from "@/features/supportTickets/components/SupportTicketNumber";
import { getQualityQueue, getQualityStaff } from "../api";
import { useQualityLoad } from "../useQualityLoad";
import type { QualityQuery } from "../types";
import { QualityBadge } from "./QualityCommon";
import { qualityTimestamp } from "../format";

export default function QualityQueue({ admin, root }: { admin: boolean; root: string }) {
  const { t } = useTranslation("support");
  const [query, setQuery] = useState<QualityQuery>({ page: 1, pageSize: 10 });
  const [keyword, setKeyword] = useState("");
  const loader = useCallback((signal: AbortSignal) => getQualityQueue(query, signal), [query]);
  const { data, loading, error, reload } = useQualityLoad(loader, true);
  const staffLoader = useCallback((signal: AbortSignal) => getQualityStaff(signal), []);
  const staff = useQualityLoad(staffLoader);
  function change(values: Partial<QualityQuery>) { setQuery(previous => ({ ...previous, ...values, page: 1 })); }
  return <SectionPanel title={admin ? t("quality.queueTitleAdmin") : t("quality.queueTitleStaff")}
    description={t("quality.queueDescription")}
    action={<Button variant="outline" size="sm" disabled={loading} onClick={reload}>{loading ? <LoadingSpinner variant="inline" className="h-4 w-4" /> : <RefreshCw className="h-4 w-4" />}{t("quality.refresh")}</Button>}>
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label={t("quality.filterAria")}>{[{ value: undefined, label: t("quality.stateInProgress") }, { value: "DueSoon", label: t("quality.stateDueSoon") }, { value: "Overdue", label: t("quality.stateOverdue") }, { value: "Pending", label: t("quality.statePending") }, { value: "Resolved", label: t("quality.stateResolved") }].map(item => <Button key={item.label} size="sm" variant={query.state === item.value ? "primary" : "outline"} aria-pressed={query.state === item.value} onClick={() => change({ state: item.value })}>{item.label}</Button>)}</div>
      <form onSubmit={event => { event.preventDefault(); change({ keyword: keyword.trim() || undefined }); }} className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(220px,1fr)_180px_220px_auto]">
        <label className="text-xs font-medium text-text-secondary">{t("quality.searchLabel")}<input className={`${control} mt-1`} value={keyword} onChange={event => setKeyword(event.target.value)} maxLength={100} placeholder={t("quality.searchPlaceholder")} /></label>
        <label className="text-xs font-medium text-text-secondary">{t("quality.priorityLabel")}<select aria-label={t("quality.priorityLabel")} className={`${control} mt-1`} value={query.priority || ""} onChange={event => change({ priority: event.target.value || undefined })}><option value="">{t("quality.all")}</option>{Object.entries(supportTicketPriorityLabels).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
        {admin ? <label className="text-xs font-medium text-text-secondary">{t("quality.staffLabel")}<select aria-label={t("quality.staffLabel")} className={`${control} mt-1`} value={query.unassigned ? "unassigned" : query.staffId || ""} onChange={event => change({ staffId: event.target.value && event.target.value !== "unassigned" ? Number(event.target.value) : undefined, unassigned: event.target.value === "unassigned" })}><option value="">{t("quality.allStaff")}</option><option value="unassigned">{t("quality.unassigned")}</option>{staff.data?.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}</select></label> : <p className="py-2 text-xs text-text-secondary">{t("quality.staffOnlyNote")}</p>}
        <Button type="submit" variant="outline"><Search className="h-4 w-4" />{t("quality.search")}</Button>
      </form>
      {admin && staff.error && <p role="alert" className="text-xs text-rose-600">{t("quality.staffLoadError")} <button type="button" onClick={staff.reload} className="underline">{t("quality.retry")}</button></p>}
      <ExplorerState loading={loading && !data} error={error} retry={reload} />
      {data && !error && <><ExplorerTable headers={[t("quality.colTicket"), t("quality.colStaff"), t("quality.colResponseDue"), t("quality.colResolutionDue"), t("quality.colActions")]}>
        {data.items.map(item => <tr key={item.sla.id}><td className={cell}><Link to={`${root}/${item.ticketId}`} className="font-semibold text-brand-700 hover:underline dark:text-brand-300"><SupportTicketNumber value={item.ticketNumber} /></Link><p className="mt-1 max-w-64 whitespace-normal break-words text-text-primary">{item.subject}</p><p className="mt-1 text-xs text-text-secondary">{item.customerName} · {t("quality.cycleLabel", { number: item.sla.number })}</p><p className="mt-1 text-xs text-text-secondary">{supportTicketPriorityLabels[item.sla.priority]} · {supportTicketStatusLabels[item.status] || item.status}</p></td>
          <td className={cell}>{item.staffName || t("quality.unassigned")}</td>
          <td className={cell}><QualityBadge state={item.sla.responseState} /><p className="mt-2 text-xs text-text-secondary">{qualityTimestamp(item.sla.responseDueAt)}</p>{item.sla.firstResponseAt && <p className="mt-1 text-xs text-text-secondary">{t("quality.respondedAt", { time: qualityTimestamp(item.sla.firstResponseAt) })}</p>}</td>
          <td className={cell}><QualityBadge state={item.sla.resolutionState} /><p className="mt-2 text-xs text-text-secondary">{qualityTimestamp(item.sla.resolutionDueAt)}</p></td>
          <td className={cell}><Link to={`${root}/${item.ticketId}`} className="text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">{t("quality.viewTicket")}</Link></td></tr>)}
        {!data.items.length && <EmptyExplorerRow columns={5} />}
      </ExplorerTable><ExplorerPagination page={data.page} pageSize={data.pageSize} totalCount={data.totalCount} onPage={page => setQuery(previous => ({ ...previous, page }))} /></>}
      <p className="text-xs leading-5 text-text-secondary">{t("quality.autoRefreshNote")} <Link to={root} className="font-medium text-brand-700 underline dark:text-brand-300">{t("quality.navTickets")}</Link>.</p>
    </div>
  </SectionPanel>;
}
