import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { List, Search, SlidersHorizontal } from "lucide-react";
import Button from "@/components/common/Button";
import FormDropdown from "@/components/common/FormDropdown";
import Modal from "@/components/common/Modal";
import ReportExportLink from "@/features/reportCenter/components/ReportExportLink";
import { getBookingExplorer } from "../reportService";
import { useReportExplorer } from "../useReportExplorer";
import { bookingReportLabels } from "../reportUtils";
import type { BookingReportRow, ReportFilters } from "../types";
import { ExplorerPagination, ExplorerState, explorerControl } from "./ExplorerCommon";
import BookingFinancialSummary from "./BookingFinancialSummary";
import ReportBookingDetail from "./ReportBookingDetail";
import BookingMoneyRow from "./BookingMoneyRow";
import FinancialDetailsModal from "./FinancialDetailsModal";

const statuses = ["Pending", "Approved", "DepositPaid", "Confirmed", "InProgress", "Returning", "Returned", "Completed", "Cancelled", "Rejected"];

export default function BookingFinancialTab({ filters }: { filters: ReportFilters }) {
  const { t } = useTranslation("reporting");
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState({ keyword: "", status: "" });
  const [search, setSearch] = useState(draft);
  const [selected, setSelected] = useState<BookingReportRow | null>(null);
  const [selectedMoney, setSelectedMoney] = useState<BookingReportRow | null>(null);
  const listStart = useRef<HTMLElement>(null);
  const focusListAfterLoad = useRef(false);
  const result = useReportExplorer(getBookingExplorer, { ...filters, ...search, page, pageSize: 10 });
  useEffect(() => {
    if (result.loading || !focusListAfterLoad.current) return;
    focusListAfterLoad.current = false;
    listStart.current?.focus({ preventScroll: true });
    listStart.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [result.loading]);
  return <div className="space-y-4" aria-busy={result.loading}>
    <section aria-labelledby="financial-filters-title" data-tone="sky" className="ops-dash-card report-panel p-4">
      <div className="report-section-heading -mx-4 -mt-4 mb-3 flex flex-wrap items-center justify-between gap-3 px-4 py-4"><h2 id="financial-filters-title" className="flex items-center gap-3 text-base font-bold"><span className="ops-dash-icon"><SlidersHorizontal className="h-[18px] w-[18px]" /></span>{t("financial.filterTitle")}</h2><ReportExportLink kind="bookings" filters={filters} keyword={search.keyword} status={search.status} /></div>
      <form className="grid grid-cols-2 items-end gap-3 xl:grid-cols-[minmax(0,1fr)_200px_auto_auto]" onSubmit={event => { event.preventDefault(); setPage(1); setSearch({ ...draft }); }}>
        <label className="relative col-span-2 block sm:col-span-1"><span className="sr-only">{t("bookingReport.searchAria")}</span><Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-text-muted" /><input maxLength={100} placeholder={t("bookingReport.searchPlaceholder")} value={draft.keyword} onChange={e => setDraft({ ...draft, keyword: e.target.value })} className={`${explorerControl} pl-9`} /></label>
        <label className="col-span-2 block sm:col-span-1"><span className="sr-only">{t("bookingReport.statusAria")}</span><FormDropdown menuClassName="reports-compact report-menu" aria-label={t("bookingReport.statusAria")} className="mt-0 w-full" value={draft.status} onChange={value => setDraft({ ...draft, status: value })} options={[{ value: "", label: t("bookingReport.allStatuses") }, ...statuses.map(status => ({ value: status, label: bookingReportLabels[status] ?? status }))]} /></label>
        <Button type="submit">{t("statistical.apply")}</Button>
        <Button variant="outline" type="button" onClick={() => { setPage(1); setDraft({ keyword: "", status: "" }); setSearch({ keyword: "", status: "" }); }}>{t("bookingReport.clear")}</Button>
      </form>
      <p className="mt-2 text-xs leading-5 text-text-secondary">{t("financial.filterDescription")}</p>
    </section>
    <ExplorerState {...result} />
    {!result.loading && !result.error && result.data && <>
      <BookingFinancialSummary amounts={result.data.financials} />
      <section ref={listStart} tabIndex={-1} aria-label={t("financial.detailsTitle")} className="scroll-mt-24 space-y-3 outline-none">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="flex items-center gap-2 text-base font-semibold"><List className="h-4 w-4 text-brand-600" />{t("financial.detailsTitle")}</h2><p className="text-xs text-text-secondary">{t("reportUi.resultCount", { count: result.data.history.totalCount })}</p></div>
        <p className="text-xs text-text-secondary">{t("reportUi.plannedHint")}</p>
        {result.data.history.items.map(row => <BookingMoneyRow key={row.id} row={row} onOpenMoney={() => setSelectedMoney(row)} onOpenRecord={() => setSelected(row)} />)}
        {!result.data.history.items.length && <p role="status" className="rounded-lg border border-dashed border-ui-border p-8 text-center text-sm text-text-secondary">{t("explorer.empty")}</p>}
        <ExplorerPagination {...result.data.history} onPage={next => { focusListAfterLoad.current = true; setPage(next); }} />
      </section>
    </>}
    {selectedMoney?.financials && <FinancialDetailsModal amounts={selectedMoney.financials} open onClose={() => setSelectedMoney(null)} title={t("reportUi.bookingMoneyTitle", { code: selectedMoney.bookingCode })} cancelled={selectedMoney.status === "Cancelled" || selectedMoney.status === "Rejected"} />}
    <Modal isOpen={!!selected} title={t("reportUi.bookingRecordTitle", { code: selected?.bookingCode ?? "" })} onClose={() => setSelected(null)} className="report-dialog reports-compact ops-dash max-w-6xl">{selected && <ReportBookingDetail id={selected.id} customerName={selected.customerName} ownerName={selected.ownerName} onBack={() => setSelected(null)} />}</Modal>
  </div>;
}
