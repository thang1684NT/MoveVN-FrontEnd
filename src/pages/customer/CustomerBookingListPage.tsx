import { CalendarCheck, Eye } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { getFormatLocale } from "@/i18n/formatLocale";
import { useBookingUpdateListener, type BookingUpdateDetail } from "@/features/notifications/realtimeBookings";
import { Link } from "react-router-dom";
import Button from "@/components/common/Button";
import EmptyState from "@/components/common/EmptyState";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import SectionPanel from "@/components/dashboard/SectionPanel";
import StatusBadge from "@/components/dashboard/StatusBadge";
import { BookingListFilters, BookingPagination, type BookingFilters } from "@/features/booking/components/BookingListControls";
import { getMyBookings } from "@/features/booking/bookingService";
import { bookingStatusLabel, formatCurrency, formatDate } from "@/features/booking/bookingStatus";
import type { BookingListRequest, BookingResponse } from "@/features/booking/types";

const PAGE_SIZE = 10;

const statusOptions = [
  { value: "", key: "status.all" },
  { value: "Pending", key: "status.pending" },
  { value: "DepositPaid", key: "status.depositPaid" },
  { value: "Approved", key: "status.approved" },
  { value: "Confirmed", key: "status.confirmed" },
  { value: "InProgress", key: "status.inProgress" },
  { value: "Returning", key: "status.returning" },
  { value: "Returned", key: "status.returned" },
  { value: "Completed", key: "status.completed" },
  { value: "Rejected", key: "status.rejected" },
  { value: "Cancelled", key: "status.cancelled" },
];

const emptyFilters: BookingFilters = { fromDate: "", keyword: "", status: "", toDate: "" };

function getStatusTone(status: string) {
  if (status === "Completed") return "emerald" as const;
  if (["Approved", "Confirmed", "DepositPaid", "InProgress", "Returning", "Returned"].includes(status)) return "blue" as const;
  if (status === "Pending") return "amber" as const;
  if (["Rejected", "Cancelled"].includes(status)) return "rose" as const;
  return "slate" as const;
}

export default function CustomerBookingListPage() {
  const { t } = useTranslation("booking");
  const [items, setItems] = useState<BookingResponse[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [draftFilters, setDraftFilters] = useState<BookingFilters>(emptyFilters);
  const [appliedFilters, setAppliedFilters] = useState<BookingFilters>(emptyFilters);
  const [isLoading, setIsLoading] = useState(true);
  const [updated, setUpdated] = useState<{ id: number; at: number } | null>(null);
  const updatedTimer = useRef(0);
  const requestVersion = useRef(0);

  const load = useCallback(async (nextPage: number, filters: BookingFilters, options?: { silent?: boolean }) => {
    // Silent reloads never invalidate a foreground request; a newer foreground load always wins.
    const version = options?.silent ? requestVersion.current : ++requestVersion.current;
    if (!options?.silent) setIsLoading(true);
    try {
      const params: BookingListRequest = { page: nextPage, pageSize: PAGE_SIZE };
      if (filters.status) params.status = filters.status;
      if (filters.keyword.trim()) params.keyword = filters.keyword.trim();
      if (filters.fromDate) params.fromDate = filters.fromDate;
      if (filters.toDate) params.toDate = filters.toDate;
      const result = await getMyBookings(params);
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
  }, []);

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
  }

  function clearFilters() {
    setPage(1);
    setDraftFilters(emptyFilters);
    setAppliedFilters(emptyFilters);
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <BookingListFilters
        pageTitle={t("list.title")}
        isLoading={isLoading}
        value={draftFilters}
        statusOptions={statusOptions.map((option) => ({ value: option.value, label: t(option.key) }))}
        resultCount={totalCount}
        searchPlaceholder={t("list.searchPlaceholder")}
        onChange={setDraftFilters}
        onApply={applyFilters}
        onClear={clearFilters}
      />

      <SectionPanel
        title={t("list.sectionTitle")}
        contentClassName="p-0"
      >
        {isLoading ? (
          <div className="flex min-h-[320px] items-center justify-center">
            <LoadingSpinner />
          </div>
        ) : items.length === 0 ? (
          <div className="p-5">
            <EmptyState title={t("list.emptyTitle")} description={t("list.emptyDescription")} />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm dark:text-text-secondary">
              <thead className="bg-surface-base text-xs font-bold uppercase tracking-[0.12em] text-text-muted dark:bg-surface-elevated dark:text-text-secondary">
                <tr>
                  <th className="px-5 py-4">{t("list.colBookingCode")}</th>
                  <th className="px-5 py-4">{t("list.colVehicle")}</th>
                  <th className="px-5 py-4">{t("list.colStartDate")}</th>
                  <th className="px-5 py-4">{t("list.colEndDate")}</th>
                  <th className="px-5 py-4 text-right">{t("list.colTotal")}</th>
                  <th className="px-5 py-4">{t("list.colStatus")}</th>
                  <th className="px-5 py-4 text-center">{t("list.colActions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ui-border dark:divide-[#30283d]">
                {items.map((item) => (
                  <tr
                    key={item.id}
                    className={`transition hover:bg-surface-base/70 dark:hover:bg-surface-card/[0.04] ${
                      updated?.id === item.id ? "bg-brand-50/70 shadow-[inset_3px_0_0_#9333ea] dark:bg-brand-950/20" : ""
                    }`}
                  >
                    <td className="px-5 py-4">
                      <span className="block font-mono text-xs font-bold text-text-primary dark:text-text-primary">{item.bookingCode}</span>
                      {updated?.id === item.id && (
                        <span className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-bold text-brand-700 dark:text-brand-300">
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-500" />
                          {t("list.updatedAt", { time: new Date(updated.at).toLocaleTimeString(getFormatLocale(), { hour: "2-digit", minute: "2-digit" }) })}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        {item.vehicleImage ? (
                          <img src={item.vehicleImage} alt={item.vehicleName ?? t("list.vehicleAlt")} className="h-10 w-14 rounded-md object-cover" />
                        ) : (
                          <span className="grid h-10 w-14 place-items-center rounded-md bg-surface-subtle text-text-muted dark:bg-surface-hover dark:text-text-secondary">
                            <CalendarCheck className="h-4 w-4" />
                          </span>
                        )}
                        <span className="font-semibold text-text-primary dark:text-text-primary">{item.vehicleName ?? t("list.vehicleFallback", { id: item.vehicleId })}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-text-secondary dark:text-text-secondary">{formatDate(item.startDate)}</td>
                    <td className="px-5 py-4 text-text-secondary dark:text-text-secondary">{formatDate(item.endDate)}</td>
                    <td className="px-5 py-4 font-semibold text-text-primary dark:text-text-primary text-right tabular-nums whitespace-nowrap">{formatCurrency(item.totalAmount)}</td>
                    <td className="px-5 py-4">
                      <StatusBadge tone={getStatusTone(item.status)}>{bookingStatusLabel(item.status)}</StatusBadge>
                    </td>
                    <td className="px-5 py-4 text-center">
                      <Link to={`/customer/bookings/${item.id}`}>
                        <Button variant="ghost" size="sm">
                          <Eye className="h-3.5 w-3.5" />
                          {t("list.viewDetail")}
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
