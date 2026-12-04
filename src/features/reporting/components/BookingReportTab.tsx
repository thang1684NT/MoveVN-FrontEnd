import { useState } from "react";
import { useTranslation } from "react-i18next";
import ReportExportLink from "@/features/reportCenter/components/ReportExportLink";
import { CalendarCheck, CheckCircle2, Clock, XCircle } from "lucide-react";
import Button from "@/components/common/Button";
import { ReportDropdown as FormDropdown } from "./ReportDropdown";
import ReportPanel from "./ReportPanel";
import StatCard from "@/components/dashboard/StatCard";
import { getBookingExplorer } from "../reportService";
import { useReportExplorer } from "../useReportExplorer";
import { moneyFormat, numberFormat, bookingReportLabels as reportLabels, reportDateTime } from "../reportUtils";
import type { BookingReportRow, ReportFilters } from "../types";
import { EmptyExplorerRow, ExplorerPagination, ExplorerState, ExplorerTable, explorerControl } from "./ExplorerCommon";
import ReportBookingDetail from "./ReportBookingDetail";

const bookingCell = "px-4 py-3 align-middle text-center text-sm tabular-nums";

export default function BookingReportTab({ filters }: { filters: ReportFilters }) {
  const { t } = useTranslation("reporting");
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState({ keyword: "", status: "" });
  const [search, setSearch] = useState(draft);
  const [selectedBooking, setSelectedBooking] = useState<BookingReportRow | null>(null);
  const result = useReportExplorer(getBookingExplorer, { ...filters, ...search, page, pageSize: 10 });
  if (selectedBooking !== null) return <ReportBookingDetail id={selectedBooking.id} customerName={selectedBooking.customerName} ownerName={selectedBooking.ownerName} onBack={() => {
    const previousId = selectedBooking.id;
    setSelectedBooking(null);
    requestAnimationFrame(() => {
      const target = document.getElementById(`report-booking-${previousId}`);
      target?.focus({ preventScroll: true }); target?.scrollIntoView({ block: "center", behavior: "instant" });
    });
  }} />;
  const summary = result.data?.summary;
  const history = result.data?.history;
  return <div className="space-y-5" aria-busy={result.loading}>
    <ReportPanel title={t("bookingReport.title")} description={t("bookingReport.description")}>
      <ExplorerState {...result} />
      {summary && <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><StatCard label={t("bookingReport.totalCreated")} value={numberFormat.format(summary.totalCreated)} icon={CalendarCheck} />{[ "Completed", "InProgress", "Pending", "Cancelled", "Rejected" ].map(status => { const label = reportLabels[status]; const metric = summary.statusesInPeriod.find(x => x.status === status); return <StatCard key={status} label={label} value={numberFormat.format(metric?.count ?? 0)} description={t("bookingReport.percentOfCreated", { percent: metric?.percentage ?? 0 })} icon={status === "Completed" ? CheckCircle2 : status === "Cancelled" || status === "Rejected" ? XCircle : Clock} tone={status === "Completed" ? "emerald" : status === "Cancelled" || status === "Rejected" ? "rose" : "blue"} />; })}<StatCard label={t("bookingReport.approvedDepositConfirmed")} value={summary.statusesInPeriod.filter(x => ["Approved", "DepositPaid", "Confirmed"].includes(x.status)).reduce((sum, x) => sum + x.count, 0)} icon={Clock} description={t("bookingReport.approvedDepositConfirmedDescription")} tone="amber" /></div>}
    </ReportPanel>
    <ReportPanel title={t("bookingReport.historyTitle")} description={t("bookingReport.historyDescription")} action={<ReportExportLink kind="bookings" filters={filters} keyword={search.keyword} status={search.status} />}>
      <form className="mb-4 grid gap-3 sm:grid-cols-[1fr_200px_auto]" onSubmit={event => { event.preventDefault(); setPage(1); setSearch({ ...draft }); }}>
        <input aria-label={t("bookingReport.searchAria")} maxLength={100} placeholder={t("bookingReport.searchPlaceholder")} value={draft.keyword} onChange={event => setDraft({ ...draft, keyword: event.target.value })} className={explorerControl} />
        <FormDropdown menuClassName="reports-compact" aria-label={t("bookingReport.statusAria")} className="mt-0 w-full" value={draft.status} onChange={value => setDraft({ ...draft, status: value })} options={[{ value: "", label: t("bookingReport.allStatuses") }, ...["Pending", "Approved", "DepositPaid", "Confirmed", "InProgress", "Completed", "Cancelled", "Rejected"].map(status => ({ value: status, label: reportLabels[status] }))]} /><div className="flex gap-2"><Button type="submit">{t("bookingReport.search")}</Button><Button type="button" variant="outline" onClick={() => { setPage(1); setDraft({ keyword: "", status: "" }); setSearch({ keyword: "", status: "" }); }}>{t("bookingReport.clear")}</Button></div>
      </form>
      {history && !result.loading && <><ExplorerTable centered headers={[t("bookingReport.headers.booking"), t("bookingReport.headers.vehicle"), t("bookingReport.headers.parties"), t("bookingReport.headers.period"), t("bookingReport.headers.status"), t("bookingReport.headers.value")]}>{history.items.map(row => <tr key={row.id} onClick={() => setSelectedBooking(row)} className="cursor-pointer hover:bg-surface-subtle"><td className={bookingCell}><button id={`report-booking-${row.id}`} className="whitespace-nowrap rounded-sm font-semibold text-brand-600 underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500" onClick={() => setSelectedBooking(row)}>{row.bookingCode}</button></td><td className={bookingCell}>{row.vehicleName}</td><td className={bookingCell}><p>{row.customerName}</p><p className="mt-1 text-xs text-text-secondary">{t("bookingReport.ownerPrefix", { name: row.ownerName })}</p></td><td className={`${bookingCell} whitespace-nowrap`}><p>{reportDateTime(row.startDate)}</p><p className="mt-1 text-xs text-text-secondary">→ {reportDateTime(row.endDate)}</p></td><td className={`${bookingCell} whitespace-nowrap`}>{reportLabels[row.status] ?? row.status}</td><td className={`${bookingCell} whitespace-nowrap`}>{moneyFormat.format(row.totalAmount)}</td></tr>)}{!history.items.length && <EmptyExplorerRow columns={6} />}</ExplorerTable><ExplorerPagination {...history} onPage={setPage} /></>}
    </ReportPanel>
  </div>;
}
