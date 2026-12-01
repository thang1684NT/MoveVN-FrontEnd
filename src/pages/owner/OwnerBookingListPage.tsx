import { CalendarCheck, Eye } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { getFormatLocale } from "@/i18n/formatLocale";
import Button from "@/components/common/Button";
import EmptyState from "@/components/common/EmptyState";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import SectionPanel from "@/components/dashboard/SectionPanel";
import StatusBadge from "@/components/dashboard/StatusBadge";
import { BookingListFilters, BookingPagination, type BookingFilters } from "@/features/booking/components/BookingListControls";
import RiskScoreBadge from "@/features/booking/components/RiskScoreBadge";
import { getOwnerBookings } from "@/features/booking/bookingService";
import { bookingStatusLabel } from "@/features/booking/bookingStatus";
import { useBookingUpdateListener, type BookingUpdateDetail } from "@/features/notifications/realtimeBookings";
import type { BookingListRequest, BookingResponse } from "@/features/booking/types";

const PAGE_SIZE = 10;

const statusOptionValues = ["", "ReturnQueue", "DepositPaid", "Pending", "Approved", "Confirmed", "InProgress", "Returning", "Returned", "Completed", "Rejected", "Cancelled"];

const emptyFilters: BookingFilters = { fromDate: "", keyword: "", status: "", toDate: "" };

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString(getFormatLocale());
}

function formatCurrency(value: number, currencySuffix: string) {
  return new Intl.NumberFormat(getFormatLocale()).format(value) + currencySuffix;
}

function getStatusTone(status: string) {
  if (status === "Completed") return "emerald" as const;
  if (["Approved", "Confirmed", "DepositPaid", "InProgress", "Returning", "Returned"].includes(status)) return "blue" as const;
  if (status === "Pending") return "amber" as const;
  if (["Rejected", "Cancelled"].includes(status)) return "rose" as const;
  return "slate" as const;
}

export default function OwnerBookingListPage() {
  const { t } = useTranslation("owner");
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedStatus = searchParams.get("status") ?? "";
  const statusOptions = statusOptionValues.map((value) => ({ value, label: value === "ReturnQueue" ? t("home.worklists.returned.title") : value ? bookingStatusLabel(value) : t("bookings.status.all") }));
  const financialStatus = searchParams.get("financialStatus") ?? "";
  const routeStatus = statusOptions.some((option) => option.value === requestedStatus) ? requestedStatus : "";
  const requestVersion = useRef(0);
  const [items, setItems] = useState<BookingResponse[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [draftFilters, setDraftFilters] = useState<BookingFilters>(() => ({ ...emptyFilters, status: routeStatus }));
  const [appliedFilters, setAppliedFilters] = useState<BookingFilters>(() => ({ ...emptyFilters, status: routeStatus }));
  const [isLoading, setIsLoading] = useState(true);
  const [updated, setUpdated] = useState<{ id: number; at: number } | null>(null);
  const updatedTimer = useRef(0);

  const load = useCallback(async (nextPage: number, filters: BookingFilters, options?: { silent?: boolean }) => {
    // Silent reloads never invalidate a foreground request; a newer foreground load always wins.
    const version = options?.silent ? requestVersion.current : ++requestVersion.current;
    if (!options?.silent) setIsLoading(true);
    try {
      const params: BookingListRequest = { page: nextPage, pageSize: PAGE_SIZE };
      if (financialStatus) params.financialStatus = financialStatus;
      if (filters.status) params.status = filters.status;
      if (filters.keyword.trim()) params.keyword = filters.keyword.trim();
      if (filters.fromDate) params.fromDate = filters.fromDate;
      if (filters.toDate) params.toDate = filters.toDate;
      const result = await getOwnerBookings(params);
      if (version !== requestVersion.current) return;
      setItems(result.items);
      setTotalCount(result.totalCount);
      setPage(result.page);
      setTotalPages(Math.ceil(result.totalCount / PAGE_SIZE));
    } catch {
      if (options?.silent || version !== requestVersion.current) return;
      setItems([]);
      setTotalCount(0);
      setTotalPages(0);
    } finally {
      if (version === requestVersion.current) setIsLoading(false);
    }
  }, [financialStatus]);

  useEffect(() => {
    setPage(1);
    setDraftFilters((current) => current.status === routeStatus ? current : { ...current, status: routeStatus });
    setAppliedFilters((current) => current.status === routeStatus ? current : { ...current, status: routeStatus });
  }, [routeStatus]);

  useEffect(() => {
    void load(1, appliedFilters);
    return () => { requestVersion.current += 1; };
  }, [load, appliedFilters]);

  const handleBookingUpdate = useCallback((detail: BookingUpdateDetail) => {
    if (!detail.bookingId) return;
    void load(page, appliedFilters, { silent: true });
    setUpdated({ id: detail.bookingId, at: detail.receivedAt });
    window.clearTimeout(updatedTimer.current);
    updatedTimer.current = window.setTimeout(() => setUpdated(null), 4000);
  }, [load, page, appliedFilters]);
  useBookingUpdateListener(handleBookingUpdate);
  useEffect(() => () => window.clearTimeout(updatedTimer.current), []);

  function goToPage(nextPage: number) {
    if (nextPage < 1 || nextPage > totalPages) return;
    setPage(nextPage);
    void load(nextPage, appliedFilters);
  }

  function applyFilters() {
    setPage(1);
    setAppliedFilters({ ...draftFilters });
    const next = new URLSearchParams(searchParams);
    if (draftFilters.status) next.set("status", draftFilters.status);
    else next.delete("status");
    setSearchParams(next, { replace: true });
  }

  function clearFilters() {
    setPage(1);
    setDraftFilters(emptyFilters);
    setAppliedFilters(emptyFilters);
    const next = new URLSearchParams(searchParams);
    next.delete("status");
    next.delete("financialStatus");
    setSearchParams(next, { replace: true });
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <DashboardHeader
        eyebrow={t("bookings.list.eyebrow")}
        title={t("bookings.list.title")}
        description={t("bookings.list.description")}
        actions={<StatusBadge>{t("bookings.list.count", { count: totalCount })}</StatusBadge>}
      />

      <BookingListFilters
        value={draftFilters}
        statusOptions={statusOptions}
        resultCount={totalCount}
        searchPlaceholder={t("bookings.list.searchPlaceholder")}
        onChange={setDraftFilters}
        onApply={applyFilters}
        onClear={clearFilters}
      />
      {financialStatus && <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><p>{t(`home.finance.filter.${financialStatus}`, { defaultValue: t("home.finance.title") })}</p><Button variant="ghost" size="sm" onClick={clearFilters}>{t("analytics.actions.clearFilters")}</Button></div>}

      <SectionPanel
        title={t("bookings.list.sectionTitle")}
        description={t("bookings.list.sectionDescription")}
        contentClassName="p-0"
      >
        {isLoading ? (
          <div className="flex min-h-[320px] items-center justify-center">
            <LoadingSpinner />
          </div>
        ) : items.length === 0 ? (
          <div className="p-5">
            <EmptyState title={t("bookings.list.emptyTitle")} description={t("bookings.list.emptyDescription")} />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-base text-xs font-bold uppercase tracking-[0.12em] text-text-muted">
                <tr>
                  <th className="px-5 py-4">{t("bookings.list.colBookingCode")}</th>
                  <th className="px-5 py-4">{t("bookings.list.colCustomer")}</th>
                  <th className="px-5 py-4">{t("bookings.list.colStartDate")}</th>
                  <th className="px-5 py-4">{t("bookings.list.colEndDate")}</th>
                  <th className="px-5 py-4 text-right">{t("bookings.list.colTotal")}</th>
                  <th className="px-5 py-4">{t("bookings.list.colRisk")}</th>
                  <th className="px-5 py-4">{t("bookings.list.colStatus")}</th>
                  <th className="px-5 py-4 text-center">{t("bookings.list.colActions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ui-border">
                {items.map((item) => (
                  <tr
                    key={item.id}
                    className={`transition hover:bg-surface-base/70 ${
                      updated?.id === item.id ? "bg-brand-50/70 shadow-[inset_3px_0_0_#9333ea] dark:bg-brand-950/20" : ""
                    }`}
                  >
                    <td className="px-5 py-4">
                      <span className="block font-mono text-xs font-bold text-text-primary">{item.bookingCode}</span>
                      {updated?.id === item.id && (
                        <span className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-bold text-brand-700 dark:text-brand-300">
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-500" />
                          {t("bookings.list.updatedAt", { time: new Date(updated.at).toLocaleTimeString(getFormatLocale(), { hour: "2-digit", minute: "2-digit" }) })}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <span className="grid h-10 w-10 place-items-center rounded-md bg-surface-subtle text-text-muted">
                          <CalendarCheck className="h-4 w-4" />
                        </span>
                        <Link to={`/users/${item.customerId}`} className="font-semibold text-brand-700 underline decoration-brand-200 underline-offset-2 hover:text-brand-800">
                          {item.customerName?.trim() || t("bookings.list.customerFallback", { id: item.customerId })}
                        </Link>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-text-secondary">{formatDate(item.startDate)}</td>
                    <td className="px-5 py-4 text-text-secondary">{formatDate(item.endDate)}</td>
                    <td className="px-5 py-4 font-semibold tabular-nums text-text-primary text-right whitespace-nowrap">{formatCurrency(item.totalAmount, t("common:currencySymbol"))}</td>
                    <td className="px-5 py-4">
                      <RiskScoreBadge score={item.riskScore} />
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge tone={getStatusTone(item.status)}>{bookingStatusLabel(item.status)}</StatusBadge>
                    </td>
                    <td className="px-5 py-4 text-center">
                      <Link to={`/owner/bookings/${item.id}`}>
                        <Button variant="ghost" size="sm">
                          <Eye className="h-3.5 w-3.5" />
                          {t("bookings.list.viewDetail")}
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionPanel>

      <BookingPagination page={page} totalPages={totalPages} onPageChange={goToPage} />
    </div>
  );
}
