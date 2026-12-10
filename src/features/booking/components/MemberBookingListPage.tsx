import { Car, Check, Clock, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Button from "@/components/common/Button";
import EmptyState from "@/components/common/EmptyState";
import FormDropdown from "@/components/common/FormDropdown";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import SectionPanel from "@/components/dashboard/SectionPanel";
import StatusBadge from "@/components/dashboard/StatusBadge";
import { getFormatLocale } from "@/i18n/formatLocale";
import { useBookingUpdateListener, type BookingUpdateDetail } from "@/features/notifications/realtimeBookings";
import { getMyBookings, getOwnerBookings } from "../bookingService";
import { BOOKING_STATUS_LABELS, bookingStatusLabel } from "../bookingStatus";
import { emptyOperationsFilters, formatOperationsTime, isBookingOverdue, operationsListRequest, vietnamInputToUtc, type BookingOperationsFilters as Filters } from "../bookingOperations";
import type { BookingResponse } from "../types";
import { BookingPagination } from "./BookingListControls";
import BookingOperationsFilters from "./BookingOperationsFilters";

const PAGE_SIZE = 10;
const stages = ["", "Pending", "Upcoming", "OnTrip", "ReturnQueue", "Closed"];
const sortValues = ["Newest", "Pickup", "Return", "Amount"];
const dropdownMenu = "[&_[data-dropdown-option]]:!text-[11px] [&_input]:!text-[11px] [&_p]:!text-[11px]";

function statusTone(status: string) {
  if (status === "Completed") return "emerald" as const;
  if (["Cancelled", "Rejected"].includes(status)) return "rose" as const;
  if (status === "Pending") return "amber" as const;
  return "blue" as const;
}

export default function MemberBookingListPage({ audience }: { audience: "owner" | "customer" }) {
  const { t } = useTranslation("booking", { keyPrefix: "listUi" });
  const { t: bookingT } = useTranslation("booking");
  const { t: ownerT } = useTranslation("owner");
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedStatus = searchParams.get("status") ?? "";
  const routeStatus = Object.keys(BOOKING_STATUS_LABELS).includes(requestedStatus) || audience === "owner" && requestedStatus === "ReturnQueue" ? requestedStatus : "";
  const financialStatus = audience === "owner" ? searchParams.get("financialStatus") ?? "" : "";
  const [draft, setDraft] = useState<Filters>(() => ({ ...emptyOperationsFilters, status: routeStatus }));
  const [applied, setApplied] = useState<Filters>(() => ({ ...emptyOperationsFilters, status: routeStatus }));
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<BookingResponse[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filterError, setFilterError] = useState("");
  const [refresh, setRefresh] = useState({ version: 0, silent: false });
  const [updated, setUpdated] = useState<{ id: number; at: number } | null>(null);
  const updatedTimer = useRef(0);
  const loadedQuery = useRef("");
  const request = useMemo(() => ({ ...operationsListRequest(applied, page, PAGE_SIZE), financialStatus: financialStatus || undefined }), [applied, page, financialStatus]);
  const totalPages = Math.ceil(totalCount / PAGE_SIZE);
  const statusLabel = (status: string) => status === "ReturnQueue" ? t("member.returnQueue") : status === "InProgress" ? t("stages.OnTrip") : bookingStatusLabel(status);
  const money = (value: number) => new Intl.NumberFormat(getFormatLocale()).format(value) + "đ";

  useEffect(() => {
    setPage(1);
    setDraft(current => current.status === routeStatus ? current : { ...current, status: routeStatus, stage: "", queue: "" });
    setApplied(current => current.status === routeStatus ? current : { ...current, status: routeStatus, stage: "", queue: "" });
  }, [routeStatus, financialStatus]);

  useEffect(() => {
    let cancelled = false;
    const key = `${audience}:${JSON.stringify(request)}`;
    const silent = refresh.silent && loadedQuery.current === key;
    if (!silent) { setLoading(true); setError(""); }
    const getBookings = audience === "owner" ? getOwnerBookings : getMyBookings;
    void getBookings(request).then(result => {
      if (cancelled) return;
      const lastPage = Math.max(1, Math.ceil(result.totalCount / PAGE_SIZE));
      if (page > lastPage) { setPage(lastPage); return; }
      loadedQuery.current = key;
      setItems(result.items); setTotalCount(result.totalCount); setError("");
    }).catch(() => {
      if (cancelled || silent) return;
      setItems([]); setTotalCount(0); setError(t("loadError"));
    }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [audience, request, page, refresh, t]);

  const handleBookingUpdate = useCallback((detail: BookingUpdateDetail) => {
    if (!detail.bookingId) return;
    setRefresh(current => ({ version: current.version + 1, silent: true }));
    setUpdated({ id: detail.bookingId, at: detail.receivedAt });
    window.clearTimeout(updatedTimer.current);
    updatedTimer.current = window.setTimeout(() => setUpdated(null), 4000);
  }, []);
  useBookingUpdateListener(handleBookingUpdate);
  useEffect(() => () => window.clearTimeout(updatedTimer.current), []);

  function commit(next: Filters, clearFinance = false) {
    setPage(1); setDraft({ ...next }); setApplied({ ...next }); setFilterError("");
    const params = new URLSearchParams(searchParams);
    if (next.status) params.set("status", next.status); else params.delete("status");
    if (clearFinance) params.delete("financialStatus");
    setSearchParams(params, { replace: true });
  }
  function applyFilters() {
    if (draft.fromAt && draft.toAt && draft.fromAt > draft.toAt) { setFilterError(t("filters.invalidRange")); return; }
    try { operationsListRequest(draft, 1); } catch { setFilterError(t("filters.invalidTime")); return; }
    // Historical vehicle lookups include trips that have since completed.
    commit(draft.dateBasis === "RecordedRental" ? { ...draft, status: "", stage: "", queue: "" } : { ...draft, stage: draft.status ? "" : draft.stage }, draft.dateBasis === "RecordedRental");
  }
  const clear = () => commit({ ...emptyOperationsFilters }, true);
  function openBooking(item: BookingResponse) { navigate(`/${audience}/bookings/${item.id}`); }
  function rowKey(event: KeyboardEvent<HTMLElement>, item: BookingResponse) {
    if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); openBooking(item); }
  }
  function vehicle(item: BookingResponse) {
    // The API controls plate visibility; no extra vehicle detail request is made.
    const plate = item.vehicleLicensePlate;
    return <div className="flex min-w-0 items-center gap-2">
      <span className="relative grid h-9 w-12 shrink-0 place-items-center overflow-hidden rounded-md border border-ui-border bg-surface-subtle text-text-muted">
        <Car className="h-5 w-5" aria-hidden="true" />
        {item.vehicleImage && <img className="absolute inset-0 h-full w-full object-cover" src={item.vehicleImage} alt="" loading="lazy" onError={event => { event.currentTarget.hidden = true; }} />}
      </span>
      <div className="min-w-0"><p className="break-words font-semibold text-text-primary">{item.vehicleName || t("vehicleFallback", { id: item.vehicleId })}</p>
        <p className="mt-0.5 break-words text-[11px] text-text-secondary">{plate || t(audience === "customer" && ["Pending", "Approved"].includes(item.status) ? "member.platePrivate" : "plateUnavailable")}</p>
        {item.vehicleType && <p className="mt-0.5 text-[10px] text-text-muted">{t(item.vehicleType === "Motorbike" ? "filters.motorbike" : "filters.car")}</p>}
      </div>
    </div>;
  }
  function counterpart(item: BookingResponse) {
    return audience === "owner"
      ? <Link onClick={event => event.stopPropagation()} to={`/users/${item.customerId}`} className="break-words font-medium text-text-primary hover:text-brand-700 hover:underline">{item.customerName?.trim() || t("customerFallback", { id: item.customerId })}</Link>
      : <span className="break-words font-medium text-text-primary">{item.ownerName?.trim() || t("ownerFallback", { id: item.ownerId })}</span>;
  }
  function handoverTime(item: BookingResponse, pickup: boolean) {
    const actual = pickup ? item.pickupConfirmedAt : item.actualReturnAt;
    const overdue = !pickup && isBookingOverdue(item, Date.now());
    return <div className="space-y-1 text-[11px] leading-5 tabular-nums">
      <time className="block font-semibold text-text-primary" dateTime={pickup ? item.startDate : item.endDate}>{formatOperationsTime(pickup ? item.startDate : item.endDate, true)}</time>
      {actual ? <div className={pickup && item.pickupAutomaticallyConfirmed ? "text-amber-700 dark:text-amber-400" : "text-emerald-700 dark:text-emerald-400"}
        title={t(pickup ? item.pickupAutomaticallyConfirmed ? "time.autoConfirmed" : "time.pickupConfirmed" : "time.returnReported")}>
        <Check className="mr-1 inline h-3 w-3" aria-hidden="true" /><time dateTime={actual}>{formatOperationsTime(actual, true)}</time>
        {pickup && item.pickupAutomaticallyConfirmed && <span className="block text-[10px]">{t("time.auto")}</span>}
      </div> : <p className={overdue ? "text-rose-700 dark:text-rose-400" : "text-text-muted"}>
        {overdue ? <><Clock className="mr-1 inline h-3 w-3" />{t("time.overdue", { minutes: Math.max(1, Math.floor((Date.now() - Date.parse(item.endDate)) / 60000)) })}</> : t(["Cancelled", "Rejected"].includes(item.status) ? "time.noHandover" : pickup ? "time.noPickupConfirmation" : "time.noReturn")}
      </p>}
    </div>;
  }
  function payment(item: BookingResponse) {
    const paid = item.verifiedRentalPaidAmount;
    return <div className="space-y-1 leading-5"><p className="break-words font-semibold tabular-nums text-text-primary">{money(item.totalAmount)}</p>
      {!["Cancelled", "Rejected"].includes(item.status) && <p className="break-words text-[10px] text-text-secondary">{paid == null ? t("payment.unavailable") : item.depositAmount === 0 ? t("payment.noDeposit") : t("payment.depositPaid", { amount: money(Math.min(paid, item.depositAmount)) })}</p>}
    </div>;
  }
  function updatedLabel(item: BookingResponse) {
    return updated?.id === item.id && <span className="mt-1 block text-[10px] font-medium text-brand-700 dark:text-brand-300">{t("member.updatedAt", { time: formatOperationsTime(new Date(updated.at).toISOString()) })}</span>;
  }
  function restriction(item: BookingResponse) {
    return item.restrictionCode && <p className="mt-1 text-[10px] text-amber-700 dark:text-amber-400">{bookingT(`restriction.${item.restrictionCode}`)}</p>;
  }

  const chips: string[] = [];
  if (applied.keyword) chips.push(t("activeSearch", { keyword: applied.keyword }));
  if (applied.status) chips.push(statusLabel(applied.status));
  if (applied.vehicleType) chips.push(t(applied.vehicleType === "Car" ? "filters.car" : "filters.motorbike"));
  if (applied.depositStatus) chips.push(t(`filters.deposit${applied.depositStatus}`));
  if (applied.fromAt || applied.toAt || applied.dateBasis === "RecordedRental") chips.push(`${t(`dateBasis.${applied.dateBasis}`)}: ${applied.fromAt ? formatOperationsTime(vietnamInputToUtc(applied.fromAt), true) : "…"} – ${applied.toAt ? formatOperationsTime(vietnamInputToUtc(applied.toAt), true) : "…"}`);

  return <div className="booking-list-compact mx-auto w-full max-w-7xl space-y-4">
    <DashboardHeader eyebrow={t(`member.${audience}.eyebrow`)} title={t(`member.${audience}.title`)} description={t(`member.${audience}.description`)}
      actions={<Button variant="secondary" size="sm" onClick={() => setRefresh(current => ({ version: current.version + 1, silent: false }))} disabled={loading}><RefreshCw className="h-3.5 w-3.5" />{t("refresh")}</Button>} />
    <BookingOperationsFilters audience={audience} value={draft} onChange={setDraft} onApply={applyFilters} onClear={clear} error={filterError} busy={loading}
      statusOptions={[{ value: "", label: bookingT("status.all") }, ...(audience === "owner" ? [{ value: "ReturnQueue", label: statusLabel("ReturnQueue") }] : []), ...Object.keys(BOOKING_STATUS_LABELS).map(value => ({ value, label: statusLabel(value) }))]} />
    {financialStatus && <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] text-amber-900 dark:border-amber-900 dark:bg-amber-950/20 dark:text-amber-300"><p>{ownerT(`home.finance.filter.${financialStatus}`, { defaultValue: ownerT("home.finance.title") })}</p><Button variant="ghost" size="sm" className="!text-[11px]" onClick={clear}>{t("filters.clear")}</Button></div>}
    <SectionPanel title={t("sectionTitle")} description={t("sectionDescription")} contentClassName="!p-0" action={<div className="flex flex-wrap items-center gap-2">
      <StatusBadge>{t("resultCount", { count: totalCount })}</StatusBadge>
      <FormDropdown className="!mt-0 w-[180px]" triggerClassName="h-8 !min-h-8 px-2 py-1 !text-[11px]" menuClassName={dropdownMenu} aria-label={t("sortLabel")}
        value={applied.sortBy} options={sortValues.map(value => ({ value, label: t(`sort.${value}`) }))} onChange={sortBy => commit({ ...applied, sortBy })} />
    </div>}>
      <div className="flex gap-4 overflow-x-auto border-b border-ui-border px-4" role="group" aria-label={t("stagesLabel")}>
        {stages.map(stage => <button key={stage} type="button" aria-pressed={applied.stage === stage} onClick={() => commit({ ...applied, stage, status: "", queue: "" })} className={`shrink-0 border-b-2 px-1 py-3 text-[11px] transition ${applied.stage === stage ? "border-brand-600 font-semibold text-brand-700 dark:text-brand-300" : "border-transparent text-text-secondary hover:text-brand-700"}`}>{t(`stages.${stage || "All"}`)}</button>)}
      </div>
      {chips.length > 0 && <div className="flex flex-wrap items-center gap-1.5 border-b border-ui-border bg-surface-base/50 px-4 py-2 text-[10px] text-text-secondary"><span>{t("activeFilters")}</span>{chips.map(chip => <span key={chip} className="max-w-full break-words rounded border border-brand-100 bg-brand-50 px-2 py-1 text-brand-700 dark:border-brand-900 dark:bg-brand-950/30 dark:text-brand-300">{chip}</span>)}<button type="button" onClick={clear} className="px-2 py-1 underline underline-offset-2">{t("filters.clear")}</button></div>}
      {loading ? <div className="flex min-h-[260px] items-center justify-center" role="status" aria-label={t("loading")}><LoadingSpinner /></div>
        : error ? <div className="space-y-3 p-6 text-center"><p role="alert" className="text-xs text-rose-700 dark:text-rose-300">{error}</p><Button size="sm" onClick={() => setRefresh(current => ({ version: current.version + 1, silent: false }))}>{t("retry")}</Button></div>
          : items.length === 0 ? <div className="p-5"><EmptyState title={t("emptyTitle")} description={t("emptyDescription")} /></div> : <>
            <div className="hidden overflow-x-auto lg:block"><table className="ops-data-table w-full min-w-[1050px] table-fixed text-left">
              <thead><tr>{[["colCode", "16%"], ["colVehicle", "21%"], [audience === "owner" ? "colCustomer" : "colOwner", "13%"], ["colPickup", "15%"], ["colReturn", "15%"], ["colPayment", "11%"], ["colStatus", "9%"]].map(([key, width]) => <th key={key} style={{ width }} className="px-3 font-semibold">{t(key)}{["colPickup", "colReturn"].includes(key) && <span className="mt-0.5 block text-[10px] font-normal text-text-muted">{t(key === "colPickup" ? "time.pickupLegend" : "time.returnLegend")}</span>}</th>)}</tr></thead>
              <tbody className="divide-y divide-ui-border">{items.map(item => <tr key={item.id} tabIndex={0} aria-label={t("rowLabel", { code: item.bookingCode })} onClick={() => openBooking(item)} onKeyDown={event => rowKey(event, item)}
                className={`cursor-pointer transition focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-brand-500 ${updated?.id === item.id ? "bg-brand-50/70 shadow-[inset_3px_0_0_#9333ea] dark:bg-brand-950/20" : ""}`}>
                <td className="break-words px-3"><Link onClick={event => event.stopPropagation()} to={`/${audience}/bookings/${item.id}`} className="font-mono text-[11px] font-semibold text-brand-700 hover:underline dark:text-brand-300">{item.bookingCode}</Link><p className="mt-1 text-[10px] text-text-muted">{formatOperationsTime(item.createdAt, true)}</p>{updatedLabel(item)}</td>
                <td className="px-3">{vehicle(item)}</td><td className="px-3">{counterpart(item)}</td>
                <td className="px-3">{handoverTime(item, true)}</td><td className="px-3">{handoverTime(item, false)}</td><td className="px-3">{payment(item)}</td>
                <td className="px-3"><StatusBadge tone={statusTone(item.status)} className="max-w-full whitespace-normal rounded-md px-2 py-1 text-[10px] leading-4">{statusLabel(item.status)}</StatusBadge>{restriction(item)}</td>
              </tr>)}</tbody>
            </table></div>
            <div className="divide-y divide-ui-border lg:hidden">{items.map(item => <article key={item.id} role="link" tabIndex={0} aria-label={t("rowLabel", { code: item.bookingCode })} onClick={() => openBooking(item)} onKeyDown={event => rowKey(event, item)}
              className={`cursor-pointer space-y-3 p-4 focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-brand-500 ${updated?.id === item.id ? "bg-brand-50/70 dark:bg-brand-950/20" : ""}`}>
              <div className="flex items-start justify-between gap-2"><div className="min-w-0"><strong className="break-words font-mono text-[11px] text-brand-700 dark:text-brand-300">{item.bookingCode}</strong><p className="mt-1 text-[10px] text-text-muted">{formatOperationsTime(item.createdAt, true)}</p>{updatedLabel(item)}</div><StatusBadge tone={statusTone(item.status)} className="max-w-[45%] whitespace-normal rounded-md text-[10px]">{statusLabel(item.status)}</StatusBadge></div>
              {vehicle(item)}<div className="text-[11px]"><span className="mr-1 text-text-muted">{t(audience === "owner" ? "colCustomer" : "colOwner")}:</span>{counterpart(item)}</div>
              <div className="grid grid-cols-2 gap-3 border-y border-dashed border-ui-border py-3"><div><p className="mb-1 text-[10px] text-text-muted">{t("colPickup")}</p>{handoverTime(item, true)}</div><div><p className="mb-1 text-[10px] text-text-muted">{t("colReturn")}</p>{handoverTime(item, false)}</div></div>
              <div className="flex items-end justify-between gap-3 text-xs">{payment(item)}<span className="shrink-0 text-[10px] text-brand-700 dark:text-brand-300">{t("viewDetail")}</span></div>{restriction(item)}
            </article>)}</div>
          </>}
    </SectionPanel>
    {!loading && !error && totalCount > 0 && <p role="status" className="text-[11px] text-text-muted">{t("pageResults", { from: (page - 1) * PAGE_SIZE + 1, to: Math.min(page * PAGE_SIZE, totalCount), total: totalCount })}</p>}
    <BookingPagination page={page} totalPages={totalPages} onPageChange={setPage} />
  </div>;
}
