import { CalendarCheck, Eye } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";
import Button from "@/components/common/Button";
import EmptyState from "@/components/common/EmptyState";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import SectionPanel from "@/components/dashboard/SectionPanel";
import StatusBadge from "@/components/dashboard/StatusBadge";
import { BookingListFilters, BookingPagination, type BookingFilters } from "@/features/booking/components/BookingListControls";
import RiskScoreBadge from "@/features/booking/components/RiskScoreBadge";
import { getAllBookings } from "@/features/booking/bookingService";
import type { BookingListRequest, BookingResponse } from "@/features/booking/types";
import { getFormatLocale } from "@/i18n/formatLocale";

const PAGE_SIZE = 10;

// Giá trị là key i18n trong namespace "staff", không phải text hiển thị.
const statusKeys: Record<string, string> = {
  Approved: "bookings.status.approved",
  Cancelled: "bookings.status.cancelled",
  Completed: "bookings.status.completed",
  Confirmed: "bookings.status.confirmed",
  DepositPaid: "bookings.status.depositPaid",
  InProgress: "bookings.status.inProgress",
  Returning: "bookings.status.returning",
  Returned: "bookings.status.returned",
  Pending: "bookings.status.pending",
  Rejected: "bookings.status.rejected",
};

const statusOptions = [
  { value: "", key: "bookings.status.all" },
  { value: "Pending", key: "bookings.status.pending" },
  { value: "Approved", key: "bookings.status.approved" },
  { value: "Confirmed", key: "bookings.status.confirmed" },
  { value: "DepositPaid", key: "bookings.status.depositPaid" },
  { value: "InProgress", key: "bookings.status.inProgress" },
  { value: "Returning", key: "bookings.status.returning" },
  { value: "Returned", key: "bookings.status.returned" },
  { value: "Completed", key: "bookings.status.completed" },
  { value: "Rejected", key: "bookings.status.rejected" },
  { value: "Cancelled", key: "bookings.status.cancelled" },
];

const emptyFilters: BookingFilters = { fromDate: "", keyword: "", status: "", toDate: "" };

function formatDate(dateStr: string) {
  const date = new Date(dateStr);
  const day = date.getDate().toString().padStart(2, "0");
  const month = (date.getMonth() + 1).toString().padStart(2, "0");
  const year = date.getFullYear().toString().slice(-2);
  const time = `${date.getHours().toString().padStart(2, "0")}:${date.getMinutes().toString().padStart(2, "0")}`;
  return `${time} ${day}/${month}/${year}`;
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat(getFormatLocale()).format(value) + "đ";
}

function getStatusTone(status: string) {
  if (status === "Completed") return "emerald" as const;
  if (["Approved", "Confirmed", "DepositPaid", "InProgress", "Returning", "Returned"].includes(status)) return "blue" as const;
  if (status === "Pending") return "amber" as const;
  if (["Rejected", "Cancelled"].includes(status)) return "rose" as const;
  return "slate" as const;
}

export default function StaffBookingListPage() {
  const { t } = useTranslation("staff");
  const location = useLocation();
  const basePath = location.pathname.startsWith("/admin") ? "/admin" : "/staff";
  const [items, setItems] = useState<BookingResponse[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [draftFilters, setDraftFilters] = useState<BookingFilters>(emptyFilters);
  const [appliedFilters, setAppliedFilters] = useState<BookingFilters>(emptyFilters);
  const [isLoading, setIsLoading] = useState(true);

  const load = useCallback(async (nextPage: number, filters: BookingFilters) => {
    setIsLoading(true);
    try {
      const params: BookingListRequest = { page: nextPage, pageSize: PAGE_SIZE };
      if (filters.status) params.status = filters.status;
      if (filters.keyword.trim()) params.keyword = filters.keyword.trim();
      if (filters.fromDate) params.fromDate = filters.fromDate;
      if (filters.toDate) params.toDate = filters.toDate;
      const result = await getAllBookings(params);
      setItems(result.items);
      setTotalCount(result.totalCount);
      setPage(result.page);
      setTotalPages(Math.ceil(result.totalCount / PAGE_SIZE));
    } catch {
      setItems([]);
      setTotalCount(0);
      setTotalPages(0);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(1, appliedFilters);
  }, [load, appliedFilters]);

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
    <div className="booking-list-compact mx-auto w-full max-w-7xl space-y-4">
      <DashboardHeader
        eyebrow={t("bookings.eyebrow")}
        title={t("bookings.title")}
        description={t("bookings.description")}
        actions={<StatusBadge>{t("bookings.resultCount", { count: totalCount })}</StatusBadge>}
      />

      <BookingListFilters
        value={draftFilters}
        statusOptions={statusOptions.map((option) => ({ value: option.value, label: t(option.key) }))}
        resultCount={totalCount}
        searchPlaceholder={t("bookings.searchPlaceholder")}
        onChange={setDraftFilters}
        onApply={applyFilters}
        onClear={clearFilters}
      />

      <SectionPanel
        title={t("bookings.sectionTitle")}
        description={t("bookings.sectionDescription")}
        contentClassName="p-0"
      >
        {isLoading ? (
          <div className="flex min-h-[240px] items-center justify-center">
            <LoadingSpinner />
          </div>
        ) : items.length === 0 ? (
          <div className="p-4">
            <EmptyState title={t("bookings.emptyTitle")} description={t("bookings.emptyDescription")} />
          </div>
        ) : (
          <div className="ops-table-scroll overflow-x-auto">
            <table className="min-w-[960px] table-fixed ops-data-table w-full text-center text-xs">
              <thead className="bg-surface-base text-[11px] font-bold uppercase tracking-[0.12em] text-text-muted">
                <tr>
                  <th className="w-[12%] whitespace-nowrap px-2.5 py-2.5 text-center">{t("bookings.colCode")}</th>
                  <th className="w-[14%] whitespace-nowrap px-2.5 py-2.5 text-center">{t("bookings.colCustomer")}</th>
                  <th className="w-[12%] whitespace-nowrap px-2.5 py-2.5 text-center">{t("bookings.colOwner")}</th>
                  <th className="w-[18%] whitespace-nowrap px-2.5 py-2.5 text-center">{t("bookings.colRentalTime")}</th>
                  <th className="w-[9%] whitespace-nowrap px-2.5 py-2.5 text-center">{t("bookings.colTotal")}</th>
                  <th className="w-[9%] whitespace-nowrap px-2.5 py-2.5 text-center">{t("bookings.colRisk")}</th>
                  <th className="w-[16%] whitespace-nowrap px-2.5 py-2.5 text-center">{t("bookings.colStatus")}</th>
                  <th className="w-[10%] whitespace-nowrap px-2.5 py-2.5 text-center">{t("bookings.colActions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ui-border">
                {items.map((item) => (
                  <tr key={item.id} className="transition hover:bg-surface-base/70">
                    <td className="whitespace-nowrap px-2.5 py-2.5 text-center font-mono text-[11px] font-bold text-text-primary">{item.bookingCode}</td>
                    <td className="px-2.5 py-2.5 text-center">
                      <div className="flex items-center justify-center gap-2.5">
                        <span className="grid h-8 w-8 place-items-center rounded-md bg-surface-subtle text-text-muted">
                          <CalendarCheck className="h-3.5 w-3.5" />
                        </span>
                        <Link to={`${basePath}/users/${item.customerId}`} className="font-semibold text-brand-700 underline decoration-brand-200 underline-offset-2 hover:text-brand-800">
                          {item.customerName?.trim() || t("bookings.customerFallback", { id: item.customerId })}
                        </Link>
                      </div>
                    </td>
                    <td className="px-2.5 py-2.5 text-center">
                      <Link to={`${basePath}/users/${item.ownerId}`} className="font-semibold text-brand-700 underline decoration-brand-200 underline-offset-2 hover:text-brand-800">
                        {item.ownerName?.trim() || t("bookings.ownerFallback", { id: item.ownerId })}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap px-2.5 py-2.5 text-center text-text-secondary"><p>{formatDate(item.startDate)}</p><p className="mt-0.5">→ {formatDate(item.endDate)}</p></td>
                    <td className="whitespace-nowrap px-2.5 py-2.5 text-center font-semibold tabular-nums text-text-primary">{formatCurrency(item.totalAmount)}</td>
                    <td className="px-2.5 py-2.5 text-center">
                      <RiskScoreBadge score={item.riskScore} />
                    </td>
                    <td className="px-2.5 py-2.5 text-center">
                      <StatusBadge tone={getStatusTone(item.status)}>{t(statusKeys[item.status] ?? item.status)}</StatusBadge>
                      {item.restrictionCode && <p className="mt-1 text-xs text-amber-700">{t(`booking:restriction.${item.restrictionCode}`)}</p>}
                    </td>
                    <td className="whitespace-nowrap px-2.5 py-2.5 text-center">
                      <Link to={`${basePath}/bookings/${item.id}`}>
                        <Button variant="ghost" size="sm" className="whitespace-nowrap">
                          <Eye className="h-3.5 w-3.5 shrink-0" />
                          {t("bookings.viewDetail")}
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
