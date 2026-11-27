import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";
import SectionPanel from "@/components/dashboard/SectionPanel";
import ReportExportLink from "@/features/reportCenter/components/ReportExportLink";
import { getBookingExplorer } from "../reportService";
import { useReportExplorer } from "../useReportExplorer";
import { bookingReportLabels, moneyFormat, reportDateTime } from "../reportUtils";
import type { BookingReportRow, ReportFilters } from "../types";
import { ExplorerPagination, ExplorerState, explorerControl } from "./ExplorerCommon";
import BookingFinancialSummary, { FinancialAmountList } from "./BookingFinancialSummary";
import ReportBookingDetail from "./ReportBookingDetail";

const statuses = ["Pending", "Approved", "DepositPaid", "Confirmed", "InProgress", "Returning", "Returned", "Completed", "Cancelled", "Rejected"];

function BookingMoneyRow({ row, onOpen }: { row: BookingReportRow; onOpen: () => void }) {
  const { t } = useTranslation("reporting");
  const f = row.financials;
  const cancelled = row.status === "Cancelled" || row.status === "Rejected";
  return <article className="min-w-0 rounded-xl border border-ui-border bg-surface-card p-4 sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0"><h3 className="break-words text-base font-semibold">{row.bookingCode} · {row.vehicleName}</h3><p className="mt-1 text-sm text-text-secondary">{row.customerName} · {t("bookingReport.ownerPrefix", { name: row.ownerName })}</p><p className="mt-1 text-sm text-text-secondary">{reportDateTime(row.startDate)} – {reportDateTime(row.endDate)}</p></div>
      <span className={`rounded-full px-3 py-1 text-sm font-medium ${cancelled ? "bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-300" : "bg-surface-subtle text-text-secondary"}`}>{bookingReportLabels[row.status] ?? row.status}</span>
    </div>
    {cancelled && <p className="mt-3 text-sm text-text-secondary">{t("financial.cancelledNote")}</p>}
    {f ? <>
      <dl className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {(["bookingValue", "depositRequired", "directPaymentPlanned", "platformFeeRecorded"] as const).map(key => <div key={key} className="rounded-lg bg-surface-subtle p-3"><dt className="text-sm text-text-secondary">{t(`financial.fields.${key}`)}</dt><dd className="mt-1 text-base font-semibold tabular-nums">{moneyFormat.format(f[key])}</dd></div>)}
      </dl>
      <details className="mt-4 rounded-lg border border-ui-border p-3">
        <summary className="cursor-pointer text-sm font-semibold text-brand-700 dark:text-brand-300">{t("financial.expand")}</summary>
        <div className="mt-4 grid gap-6 xl:grid-cols-2"><FinancialAmountList amounts={f} fields={["onlineCollected", "onlineRefunded", "onlineNet", "securityDeposit", "deliveryFee", "promotionDiscount"]} /><FinancialAmountList amounts={f} fields={["escrowHeld", "platformFeePlanned", "ownerWalletNet", "sponsorSubsidy", "surcharges", "surchargesPaid", "surchargesOutstanding"]} /></div>
        <p className="mt-4 text-sm leading-6 text-text-secondary">{t("financial.directNote")}</p>
      </details>
    </> : <p className="mt-3 text-sm text-text-secondary">{t("financial.unavailable")}</p>}
    <div className="mt-3 flex justify-end"><Button id={`financial-booking-${row.id}`} size="sm" variant="outline" onClick={onOpen}>{t("financial.openBooking")}</Button></div>
  </article>;
}

export default function BookingFinancialTab({ filters }: { filters: ReportFilters }) {
  const { t } = useTranslation("reporting");
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState({ keyword: "", status: "" });
  const [search, setSearch] = useState(draft);
  const [selected, setSelected] = useState<BookingReportRow | null>(null);
  const listStart = useRef<HTMLElement>(null);
  const focusListAfterLoad = useRef(false);
  const result = useReportExplorer(getBookingExplorer, { ...filters, ...search, page, pageSize: 10 });
  useEffect(() => {
    if (result.loading || !focusListAfterLoad.current) return;
    focusListAfterLoad.current = false;
    listStart.current?.focus({ preventScroll: true });
    listStart.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [result.loading]);
  if (selected) return <ReportBookingDetail id={selected.id} customerName={selected.customerName} ownerName={selected.ownerName} onBack={() => {
    const id = selected.id;
    setSelected(null);
    requestAnimationFrame(() => { const button = document.getElementById(`financial-booking-${id}`); button?.focus({ preventScroll: true }); button?.scrollIntoView({ block: "center", behavior: "instant" }); });
  }} />;
  return <div className="space-y-5" aria-busy={result.loading}>
    <SectionPanel title={t("financial.filterTitle")} description={t("financial.filterDescription")} action={<ReportExportLink kind="bookings" filters={filters} keyword={search.keyword} status={search.status} />}>
      <form className="grid items-end gap-3 md:grid-cols-[minmax(0,1fr)_200px_auto_auto]" onSubmit={event => { event.preventDefault(); setPage(1); setSearch({ ...draft }); }}>
        <label className="space-y-1.5 text-sm font-medium">{t("bookingReport.searchAria")}<input maxLength={100} placeholder={t("bookingReport.searchPlaceholder")} value={draft.keyword} onChange={e => setDraft({ ...draft, keyword: e.target.value })} className={explorerControl} /></label>
        <label className="space-y-1.5 text-sm font-medium">{t("bookingReport.statusAria")}<select value={draft.status} onChange={e => setDraft({ ...draft, status: e.target.value })} className={explorerControl}><option value="">{t("bookingReport.allStatuses")}</option>{statuses.map(status => <option key={status} value={status}>{bookingReportLabels[status] ?? status}</option>)}</select></label>
        <Button type="submit">{t("statistical.apply")}</Button>
        <Button variant="outline" type="button" onClick={() => { setPage(1); setDraft({ keyword: "", status: "" }); setSearch({ keyword: "", status: "" }); }}>{t("bookingReport.clear")}</Button>
      </form>
    </SectionPanel>
    <ExplorerState {...result} />
    {!result.loading && !result.error && result.data && <>
      <BookingFinancialSummary amounts={result.data.financials} />
      <section ref={listStart} tabIndex={-1} aria-label={t("financial.detailsTitle")} className="scroll-mt-24 space-y-3 outline-none">
        <div><h2 className="text-xl font-semibold">{t("financial.detailsTitle")}</h2><p className="mt-1 text-sm text-text-secondary">{t("financial.detailsDescription")}</p></div>
        {result.data.history.items.map(row => <BookingMoneyRow key={row.id} row={row} onOpen={() => setSelected(row)} />)}
        {!result.data.history.items.length && <p role="status" className="rounded-lg border border-dashed border-ui-border p-8 text-center text-sm text-text-secondary">{t("explorer.empty")}</p>}
        <ExplorerPagination {...result.data.history} onPage={next => { focusListAfterLoad.current = true; setPage(next); }} />
      </section>
    </>}
  </div>;
}
