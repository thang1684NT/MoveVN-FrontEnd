import { CalendarCheck, Car, Check, Clock, Download, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Button from "@/components/common/Button";
import EmptyState from "@/components/common/EmptyState";
import FormDropdown from "@/components/common/FormDropdown";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import SectionPanel from "@/components/dashboard/SectionPanel";
import StatusBadge from "@/components/dashboard/StatusBadge";
import { BookingPagination } from "@/features/booking/components/BookingListControls";
import BookingOperationsFilters from "@/features/booking/components/BookingOperationsFilters";
import { getAllBookings, getBookingOperationsSummary } from "@/features/booking/bookingService";
import { bookingPageCsv, emptyOperationsFilters, formatOperationsTime, isBookingOverdue, operationsListRequest, vietnamInputToUtc, type BookingOperationsFilters as Filters } from "@/features/booking/bookingOperations";
import type { BookingOperationsSummary, BookingResponse } from "@/features/booking/types";
import { getFormatLocale } from "@/i18n/formatLocale";

const PAGE_SIZE = 10;
const statusKeys: Record<string, string> = { Pending: "pending", Approved: "approved", Confirmed: "confirmed", DepositPaid: "depositPaid", InProgress: "inProgress", Returning: "returning", Returned: "returned", Completed: "completed", Rejected: "rejected", Cancelled: "cancelled" };
const stages = ["", "Pending", "Upcoming", "OnTrip", "ReturnQueue", "Closed"];
const sortValues = ["Newest", "Priority", "Pickup", "Return", "Amount"];

function statusTone(status: string) {
  if (status === "Completed") return "emerald" as const;
  if (["Cancelled", "Rejected"].includes(status)) return "rose" as const;
  if (["Pending", "Returned"].includes(status)) return "amber" as const;
  return "blue" as const;
}

export default function StaffBookingListPage() {
  const { t } = useTranslation("staff");
  const location = useLocation();
  const navigate = useNavigate();
  const basePath = location.pathname.startsWith("/admin") ? "/admin" : "/staff";
  const [draft, setDraft] = useState<Filters>({ ...emptyOperationsFilters });
  const [applied, setApplied] = useState<Filters>({ ...emptyOperationsFilters });
  const [items, setItems] = useState<BookingResponse[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filterError, setFilterError] = useState("");
  const [summary, setSummary] = useState<BookingOperationsSummary | null>(null);
  const [summaryFailed, setSummaryFailed] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const asOf = summary?.asOfUtc ? Date.parse(summary.asOfUtc) : Date.now();
  const currency = (value: number) => new Intl.NumberFormat(getFormatLocale()).format(value) + "đ";
  const statusLabel = (status: string) => t(`bookings.status.${statusKeys[status] ?? status}`, { defaultValue: status });

  useEffect(() => {
    let cancelled = false;
    setSummaryFailed(false);
    void getBookingOperationsSummary().then(value => { if (!cancelled) setSummary(value); }).catch(() => {
      if (!cancelled) { setSummary(null); setSummaryFailed(true); }
    });
    return () => { cancelled = true; };
  }, [refresh]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    void getAllBookings(operationsListRequest(applied, page, PAGE_SIZE)).then(result => {
      if (cancelled) return;
      const lastPage = Math.max(1, Math.ceil(result.totalCount / PAGE_SIZE));
      if (page > lastPage) { setPage(lastPage); return; }
      setItems(result.items); setTotalCount(result.totalCount);
    }).catch(() => {
      if (cancelled) return;
      setItems([]); setTotalCount(0); setError(t("bookings.loadError"));
    }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [applied, page, refresh, t]);

  const commit = useCallback((next: Filters) => {
    setPage(1); setDraft(next); setApplied({ ...next }); setFilterError("");
  }, []);
  function applyFilters() {
    if (draft.fromAt && draft.toAt && draft.fromAt > draft.toAt) { setFilterError(t("bookings.filters.invalidRange")); return; }
    try { operationsListRequest(draft, 1); } catch { setFilterError(t("bookings.filters.invalidTime")); return; }
    // A historical lookup must include trips which have since completed.
    commit(draft.dateBasis === "RecordedRental" ? { ...draft, status: "", stage: "", queue: "" } : { ...draft });
  }
  const clear = () => commit({ ...emptyOperationsFilters });
  function openBooking(item: BookingResponse) { navigate(`${basePath}/bookings/${item.id}`); }
  function rowKey(event: KeyboardEvent<HTMLElement>, item: BookingResponse) {
    if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); openBooking(item); }
  }
  function exportPage() {
    const headings = ["code", "vehicle", "plate", "customer", "owner", "pickupPlanned", "pickupConfirmed", "returnPlanned", "returnActual", "total", "depositRequired", "verifiedPaid", "status"].map(key => t(`bookings.exportColumns.${key}`));
    const url = URL.createObjectURL(new Blob([bookingPageCsv(items, headings)], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = `MoveVN-bookings-page-${page}.csv`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function vehicle(item: BookingResponse) {
    return <div className="flex min-w-0 items-center gap-2">
      <span className="relative grid h-9 w-12 shrink-0 place-items-center overflow-hidden rounded-md border border-ui-border bg-surface-subtle text-text-muted">
        <Car className="h-5 w-5" aria-hidden="true" />
        {item.vehicleImage && <img className="absolute inset-0 h-full w-full object-cover" src={item.vehicleImage} alt="" loading="lazy" onError={event => { event.currentTarget.hidden = true; }} />}
      </span>
      <div className="min-w-0"><p className="break-words font-semibold text-text-primary">{item.vehicleName || t("bookings.vehicleFallback", { id: item.vehicleId })}</p>
        <p className="mt-0.5 break-words text-[11px] text-text-secondary">{item.vehicleLicensePlate || item.vehicleDetails?.licensePlate || t("bookings.plateUnavailable")}</p>
        {item.vehicleType && <p className="mt-0.5 text-[10px] text-text-muted">{t(item.vehicleType === "Motorbike" ? "bookings.filters.motorbike" : "bookings.filters.car")}</p>}
      </div>
    </div>;
  }
  function handoverTime(item: BookingResponse, pickup: boolean) {
    const actual = pickup ? item.pickupConfirmedAt : item.actualReturnAt;
    const overdue = !pickup && isBookingOverdue(item, asOf);
    return <div className="min-w-0 space-y-1 text-[11px] leading-5 tabular-nums">
      <time className="block font-semibold text-text-primary" dateTime={pickup ? item.startDate : item.endDate}>{formatOperationsTime(pickup ? item.startDate : item.endDate)}</time>
      {actual ? <div className={pickup && item.pickupAutomaticallyConfirmed ? "text-amber-700 dark:text-amber-400" : "text-emerald-700 dark:text-emerald-400"} title={t(pickup ? item.pickupAutomaticallyConfirmed ? "bookings.time.autoConfirmed" : "bookings.time.pickupConfirmed" : "bookings.time.returnReported")}>
        <Check className="mr-1 inline h-3 w-3" aria-hidden="true" /><time dateTime={actual}>{formatOperationsTime(actual)}</time>
        {pickup && item.pickupAutomaticallyConfirmed && <span className="block text-[10px]">{t("bookings.time.auto")}</span>}
      </div> : <p className={overdue ? "text-rose-700 dark:text-rose-400" : "text-text-muted"}>
        {overdue ? <><Clock className="mr-1 inline h-3 w-3" aria-hidden="true" />{t("bookings.time.overdue", { minutes: Math.max(1, Math.floor((asOf - Date.parse(item.endDate)) / 60000)) })}</> : t(["Cancelled", "Rejected"].includes(item.status) ? "bookings.time.noHandover" : pickup ? "bookings.time.noPickupConfirmation" : "bookings.time.noReturn")}
      </p>}
    </div>;
  }
  function payment(item: BookingResponse) {
    const paid = item.verifiedRentalPaidAmount;
    return <div className="min-w-0 space-y-1 leading-5"><p className="break-words font-semibold tabular-nums text-text-primary">{currency(item.totalAmount)}</p>
      {!["Cancelled", "Rejected"].includes(item.status) && <p className="break-words text-[10px] text-text-secondary">{paid == null ? t("bookings.payment.unavailable") : item.depositAmount === 0 ? t("bookings.payment.noDeposit") : t("bookings.payment.depositPaid", { amount: currency(Math.min(paid, item.depositAmount)) })}</p>}
    </div>;
  }

  const chips: string[] = [];
  if (applied.keyword) chips.push(t("bookings.activeSearch", { keyword: applied.keyword }));
  if (applied.status) chips.push(statusLabel(applied.status));
  if (applied.vehicleType) chips.push(t(`bookings.filters.${applied.vehicleType === "Car" ? "car" : "motorbike"}`));
  if (applied.depositStatus) chips.push(t(`bookings.filters.deposit${applied.depositStatus}`));
  if (applied.queue) chips.push(t(`bookings.queue.${applied.queue}`));
  if (applied.fromAt || applied.toAt || applied.dateBasis === "RecordedRental") chips.push(`${t(`bookings.dateBasis.${applied.dateBasis}`)}: ${applied.fromAt ? formatOperationsTime(vietnamInputToUtc(applied.fromAt), true) : "…"} – ${applied.toAt ? formatOperationsTime(vietnamInputToUtc(applied.toAt), true) : "…"}`);
  const metrics = [
    { queue: "Pending", value: summary?.pending, icon: CalendarCheck, tone: "text-amber-700 dark:text-amber-400", hint: "pending" },
    { queue: "PickupToday", value: summary?.pickupToday, icon: Car, tone: "text-brand-700 dark:text-brand-300", hint: "pickup" },
    { queue: "ReturnToday", value: summary?.returnToday, icon: CalendarCheck, tone: "text-blue-700 dark:text-blue-400", hint: "return" },
    { queue: "Overdue", value: summary?.overdue, icon: Clock, tone: "text-rose-700 dark:text-rose-400", hint: "overdue" },
  ];

  return <div className="booking-list-compact mx-auto w-full max-w-7xl space-y-4">
    <DashboardHeader eyebrow={t("bookings.eyebrow")} title={t("bookings.title")} description={t("bookings.description")} actions={<div className="flex flex-wrap items-center gap-2">
      <Button variant="secondary" size="sm" onClick={() => setRefresh(value => value + 1)} disabled={loading} aria-label={t("bookings.refresh")}><RefreshCw className="h-3.5 w-3.5" />{t("bookings.refresh")}</Button>
      <Button variant="secondary" size="sm" onClick={exportPage} disabled={loading || items.length === 0} title={t("bookings.exportHint")}><Download className="h-3.5 w-3.5" />{t("bookings.exportPage")}</Button>
    </div>} />
    <section aria-label={t("bookings.metrics.title")}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-1 text-[11px] text-text-secondary"><h2 className="font-semibold">{t("bookings.metrics.title")}</h2><span>{summary ? t("bookings.metrics.asOf", { time: formatOperationsTime(summary.asOfUtc) }) : t("bookings.filters.timezone")}</span></div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{metrics.map(({ queue, value, icon: Icon, tone, hint }) => <button key={queue} type="button" aria-pressed={applied.queue === queue}
        onClick={() => commit({ ...emptyOperationsFilters, queue })}
        className={`ops-card min-w-0 rounded-lg border bg-surface-card px-4 py-3 text-left transition hover:border-brand-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 ${applied.queue === queue ? "border-brand-400 ring-1 ring-brand-200 dark:ring-brand-800" : "border-ui-border"}`}>
        <span className="flex items-center justify-between gap-2 text-[11px] font-medium text-text-secondary">{t(`bookings.queue.${queue}`)}<Icon className={`h-4 w-4 shrink-0 ${tone}`} /></span>
        <strong className={`mt-1 block text-2xl font-semibold tabular-nums ${tone}`}>{value == null ? "—" : value}</strong><span className="mt-1 block text-[10px] leading-4 text-text-muted">{t(`bookings.metrics.${hint}`)}</span>
      </button>)}</div>
      {summaryFailed && <p role="status" className="mt-2 text-[11px] text-amber-700 dark:text-amber-400">{t("bookings.metrics.error")}</p>}
    </section>
    <BookingOperationsFilters value={draft} onChange={setDraft} onApply={applyFilters} onClear={clear} error={filterError} busy={loading}
      statusOptions={[{ value: "", label: t("bookings.status.all") }, ...Object.keys(statusKeys).map(status => ({ value: status, label: statusLabel(status) }))]} />
    <SectionPanel title={t("bookings.sectionTitle")} description={t("bookings.sectionDescription")} contentClassName="!p-0" action={<div className="flex items-center gap-2">
      <StatusBadge>{t("bookings.resultCount", { count: totalCount })}</StatusBadge>
      <FormDropdown className="!mt-0 w-[180px]" triggerClassName="h-8 !min-h-8 px-2 py-1 !text-[11px]" menuClassName="[&_[data-dropdown-option]]:!text-[11px] [&_input]:!text-[11px] [&_p]:!text-[11px]" aria-label={t("bookings.sortLabel")} value={applied.sortBy}
        onChange={sortBy => { setPage(1); setApplied(current => ({ ...current, sortBy })); setDraft(current => ({ ...current, sortBy })); }}
        options={sortValues.map(value => ({ value, label: t(`bookings.sort.${value}`) }))} />
    </div>}>
      <div className="flex gap-4 overflow-x-auto border-b border-ui-border px-4" role="group" aria-label={t("bookings.stagesLabel")}>
        {stages.map(stage => <button key={stage} type="button" aria-pressed={applied.stage === stage} onClick={() => commit({ ...applied, stage, status: "", queue: "" })} className={`shrink-0 border-b-2 px-1 py-3 text-[11px] transition ${applied.stage === stage ? "border-brand-600 font-semibold text-brand-700 dark:text-brand-300" : "border-transparent text-text-secondary hover:text-brand-700"}`}>{t(`bookings.stages.${stage || "All"}`)}</button>)}
      </div>
      {chips.length > 0 && <div className="flex flex-wrap items-center gap-1.5 border-b border-ui-border bg-surface-base/50 px-4 py-2 text-[10px] text-text-secondary"><span>{t("bookings.activeFilters")}</span>{chips.map(chip => <span key={chip} className="max-w-full break-words rounded border border-brand-100 bg-brand-50 px-2 py-1 text-brand-700 dark:border-brand-900 dark:bg-brand-950/30 dark:text-brand-300">{chip}</span>)}<button type="button" onClick={clear} className="px-2 py-1 underline underline-offset-2">{t("bookings.filters.clear")}</button></div>}
      {loading ? <div className="flex min-h-[260px] items-center justify-center" role="status" aria-label={t("bookings.loading")}><LoadingSpinner /></div> : error ? <div className="space-y-3 p-6 text-center"><p role="alert" className="text-xs text-rose-700 dark:text-rose-300">{error}</p><Button size="sm" onClick={() => setRefresh(value => value + 1)}>{t("bookings.retry")}</Button></div> : items.length === 0 ? <div className="p-5"><EmptyState title={t("bookings.emptyTitle")} description={t("bookings.emptyDescription")} /></div> : <>
        <div className="ops-table-scroll hidden overflow-x-auto md:block"><table className="ops-data-table w-full min-w-[1000px] table-fixed text-left text-xs">
          <caption className="sr-only">{t("bookings.tableCaption")}</caption>
          <thead><tr>{[["colCode", "12%"], ["colVehicle", "19%"], ["colPeople", "14%"], ["colPickup", "15%"], ["colReturn", "15%"], ["colPayment", "15%"], ["colStatus", "10%"]].map(([key, width]) => <th key={key} style={{ width }} className="px-3 text-left font-semibold">
            {t(`bookings.${key}`)}{["colPickup", "colReturn"].includes(key) && <span className="mt-0.5 block text-[10px] font-normal text-text-muted">{t(key === "colPickup" ? "bookings.time.pickupLegend" : "bookings.time.returnLegend")}</span>}
          </th>)}</tr></thead>
          <tbody className="divide-y divide-ui-border">{items.map(item => <tr key={item.id} tabIndex={0} aria-label={t("bookings.rowLabel", { code: item.bookingCode })} onClick={() => openBooking(item)} onKeyDown={event => rowKey(event, item)}
            className={`cursor-pointer transition focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-brand-500 ${isBookingOverdue(item, asOf) ? "bg-rose-50/30 dark:bg-rose-950/10" : ""}`}>
            <td className="break-words px-3 align-middle"><Link onClick={event => event.stopPropagation()} to={`${basePath}/bookings/${item.id}`} className="font-mono text-[11px] font-semibold text-brand-700 hover:underline dark:text-brand-300">{item.bookingCode}</Link><p className="mt-1 text-[10px] leading-5 text-text-muted">{formatOperationsTime(item.createdAt)}</p></td>
            <td className="px-3 align-middle">{vehicle(item)}</td>
            <td className="break-words px-3 align-middle"><Link onClick={event => event.stopPropagation()} to={`${basePath}/users/${item.customerId}`} className="font-medium text-text-primary hover:underline">{item.customerName?.trim() || t("bookings.customerFallback", { id: item.customerId })}</Link><Link onClick={event => event.stopPropagation()} to={`${basePath}/users/${item.ownerId}`} className="mt-1 block text-[10px] text-text-muted hover:underline">{item.ownerName?.trim() || t("bookings.ownerFallback", { id: item.ownerId })}</Link></td>
            <td className="px-3 align-middle">{handoverTime(item, true)}</td><td className="px-3 align-middle">{handoverTime(item, false)}</td>
            <td className="px-3 align-middle">{payment(item)}</td>
            <td className="px-3 align-middle"><StatusBadge tone={statusTone(item.status)} className="max-w-full whitespace-normal rounded-md px-2 py-1 text-[10px] leading-4">{statusLabel(item.status)}</StatusBadge>{item.restrictionCode && <p className="mt-1 text-[10px] text-amber-700 dark:text-amber-400">{t(`booking:restriction.${item.restrictionCode}`)}</p>}</td>
          </tr>)}</tbody>
        </table></div>
        <div className="divide-y divide-ui-border md:hidden">{items.map(item => <article key={item.id} role="link" tabIndex={0} aria-label={t("bookings.rowLabel", { code: item.bookingCode })} onClick={() => openBooking(item)} onKeyDown={event => rowKey(event, item)} className={`cursor-pointer space-y-3 p-4 focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-brand-500 ${isBookingOverdue(item, asOf) ? "bg-rose-50/30 dark:bg-rose-950/10" : ""}`}>
          <div className="flex items-start justify-between gap-2"><strong className="font-mono text-[11px] text-brand-700 dark:text-brand-300">{item.bookingCode}</strong><StatusBadge tone={statusTone(item.status)} className="max-w-[55%] whitespace-normal rounded-md text-[10px]">{statusLabel(item.status)}</StatusBadge></div>
          {vehicle(item)}<p className="break-words text-[11px] text-text-secondary">{item.customerName || t("bookings.customerFallback", { id: item.customerId })}<span className="text-text-muted"> · {t("bookings.ownerPrefix")} {item.ownerName || t("bookings.ownerFallback", { id: item.ownerId })}</span></p>
          <div className="grid grid-cols-2 gap-3 border-y border-dashed border-ui-border py-3"><div><p className="mb-1 text-[10px] text-text-muted">{t("bookings.colPickup")}</p>{handoverTime(item, true)}</div><div><p className="mb-1 text-[10px] text-text-muted">{t("bookings.colReturn")}</p>{handoverTime(item, false)}</div></div>
          <div className="flex items-end justify-between gap-3 text-xs">{payment(item)}<span className="shrink-0 text-[10px] text-brand-700 dark:text-brand-300">{t("bookings.viewDetail")}</span></div>
          {item.restrictionCode && <p className="text-[10px] text-amber-700 dark:text-amber-400">{t(`booking:restriction.${item.restrictionCode}`)}</p>}
        </article>)}</div>
      </>}
    </SectionPanel>
    {!loading && !error && totalCount > 0 && <p role="status" className="text-[11px] text-text-muted">{t("bookings.pageResults", { from: (page - 1) * PAGE_SIZE + 1, to: Math.min(page * PAGE_SIZE, totalCount), total: totalCount })}</p>}
    <BookingPagination page={page} totalPages={Math.ceil(totalCount / PAGE_SIZE)} onPageChange={setPage} />
  </div>;
}
