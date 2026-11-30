import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";
import { CalendarCheck, Eye } from "lucide-react";
import Button from "@/components/common/Button";
import { ReportDropdown as FormDropdown } from "./ReportDropdown";
import EmptyState from "@/components/common/EmptyState";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import SectionPanel from "@/components/dashboard/SectionPanel";
import StatusBadge from "@/components/dashboard/StatusBadge";
import { BookingListFilters, BookingPagination, type BookingFilters } from "@/features/booking/components/BookingListControls";
import RiskScoreBadge from "@/features/booking/components/RiskScoreBadge";
import { getAllBookings } from "@/features/booking/bookingService";
import type { BookingListRequest, BookingResponse } from "@/features/booking/types";
import { moneyFormat, reportDateTime } from "../reportUtils";
import type { ReportBreakdown, ReportFilters } from "../types";

const PAGE_SIZE = 10;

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

function getStatusTone(status: string) {
  if (status === "Completed") return "emerald" as const;
  if (["Approved", "Confirmed", "DepositPaid", "InProgress", "Returning", "Returned"].includes(status)) return "blue" as const;
  if (status === "Pending") return "amber" as const;
  if (["Rejected", "Cancelled"].includes(status)) return "rose" as const;
  return "slate" as const;
}

export default function BookingsListTab({ period, statusCounts, initialStatus = "" }: { period: ReportFilters; statusCounts: ReportBreakdown[]; initialStatus?: string }) {
  const { t } = useTranslation("reporting");
  const { t: ts } = useTranslation("staff");
  const location = useLocation();
  const basePath = location.pathname.startsWith("/staff") ? "/staff" : "/admin";
  const initialFilters: BookingFilters = { fromDate: period.fromDate, keyword: "", status: initialStatus, toDate: period.toDate };
  const [items, setItems] = useState<BookingResponse[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [draftFilters, setDraftFilters] = useState<BookingFilters>(initialFilters);
  const [appliedFilters, setAppliedFilters] = useState<BookingFilters>(initialFilters);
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
    const cleared = { ...initialFilters, status: "", keyword: "", fromDate: period.fromDate, toDate: period.toDate };
    setPage(1);
    setDraftFilters(cleared);
    setAppliedFilters(cleared);
  }

  function applyStatus(status: string) {
    const next = { ...draftFilters, status };
    setPage(1);
    setDraftFilters(next);
    setAppliedFilters(next);
  }

  const createdTotal = statusCounts.reduce((sum, item) => sum + item.count, 0);

  return <div className="space-y-4">
    <p className="text-xs text-text-secondary">{t("bookingsWorkspace.list.scopeNote")}</p>

    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("bookingsWorkspace.list.chipsAria")}>
      <button
        type="button"
        aria-pressed={appliedFilters.status === ""}
        onClick={() => applyStatus("")}
        className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition ${appliedFilters.status === "" ? "border-brand-500 bg-brand-50 font-semibold text-brand-700 dark:bg-brand-950/40 dark:text-brand-300" : "border-ui-border bg-surface-card text-text-secondary hover:bg-surface-subtle"}`}
      >
        {t("bookingsWorkspace.list.all")}<span className="tabular-nums text-text-muted">{createdTotal}</span>
      </button>
      {statusCounts.map(item => <button
        key={item.key}
        type="button"
        aria-pressed={appliedFilters.status === item.key}
        onClick={() => applyStatus(item.key)}
        className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition ${appliedFilters.status === item.key ? "border-brand-500 bg-brand-50 font-semibold text-brand-700 dark:bg-brand-950/40 dark:text-brand-300" : "border-ui-border bg-surface-card text-text-secondary hover:bg-surface-subtle"}`}
      >
        {ts(statusKeys[item.key] ?? item.key, { defaultValue: item.key })}<span className="tabular-nums text-text-muted">{item.count}</span>
      </button>)}
      <span className="text-xs text-text-muted">{t("bookingsWorkspace.list.chipsNote")}</span>
    </div>

    <BookingListFilters
      value={draftFilters}
      statusOptions={statusOptions.map(option => ({ value: option.value, label: ts(option.key) }))}
      statusControl={<FormDropdown aria-label={t("bookingReport.statusAria")} className="!mt-0 min-w-0" triggerClassName="h-10 !min-h-10" value={draftFilters.status}
        options={statusOptions.map(option => ({ value: option.value, label: ts(option.key) }))}
        onChange={value => setDraftFilters({ ...draftFilters, status: value })} />}
      resultCount={totalCount}
      searchPlaceholder={ts("bookings.searchPlaceholder")}
      onChange={setDraftFilters}
      onApply={applyFilters}
      onClear={clearFilters}
    />

    <SectionPanel title={t("bookingsWorkspace.list.title")} description={t("bookingsWorkspace.list.description")} contentClassName="p-0">
      {isLoading ? (
        <div className="flex min-h-[240px] items-center justify-center">
          <LoadingSpinner />
        </div>
      ) : items.length === 0 ? (
        <div className="p-4">
          <EmptyState title={ts("bookings.emptyTitle")} description={ts("bookings.emptyDescription")} />
        </div>
      ) : (
        <div className="ops-table-scroll overflow-x-auto">
          <table className="min-w-[960px] table-fixed ops-data-table w-full text-center text-xs">
            <thead className="bg-surface-base text-[11px] font-bold uppercase tracking-[0.12em] text-text-muted">
              <tr>
                <th className="w-[12%] whitespace-nowrap px-2.5 py-2.5 text-center">{ts("bookings.colCode")}</th>
                <th className="w-[14%] whitespace-nowrap px-2.5 py-2.5 text-center">{ts("bookings.colCustomer")}</th>
                <th className="w-[12%] whitespace-nowrap px-2.5 py-2.5 text-center">{ts("bookings.colOwner")}</th>
                <th className="w-[18%] whitespace-nowrap px-2.5 py-2.5 text-center">{ts("bookings.colRentalTime")}</th>
                <th className="w-[9%] whitespace-nowrap px-2.5 py-2.5 text-center">{ts("bookings.colTotal")}</th>
                <th className="w-[9%] whitespace-nowrap px-2.5 py-2.5 text-center">{ts("bookings.colRisk")}</th>
                <th className="w-[16%] whitespace-nowrap px-2.5 py-2.5 text-center">{ts("bookings.colStatus")}</th>
                <th className="w-[10%] whitespace-nowrap px-2.5 py-2.5 text-center">{ts("bookings.colActions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ui-border">
              {items.map(item => (
                <tr key={item.id} className="transition hover:bg-surface-base/70">
                  <td className="whitespace-nowrap px-2.5 py-2.5 text-center font-mono text-[11px] font-bold text-text-primary">{item.bookingCode}</td>
                  <td className="px-2.5 py-2.5 text-center">
                    <div className="flex items-center justify-center gap-2.5">
                      <span className="grid h-8 w-8 place-items-center rounded-md bg-surface-subtle text-text-muted">
                        <CalendarCheck className="h-3.5 w-3.5" />
                      </span>
                      <Link to={`${basePath}/users/${item.customerId}`} className="font-semibold text-brand-700 underline decoration-brand-200 underline-offset-2 hover:text-brand-800">
                        {item.customerName?.trim() || ts("bookings.customerFallback", { id: item.customerId })}
                      </Link>
                    </div>
                  </td>
                  <td className="px-2.5 py-2.5 text-center">
                    <Link to={`${basePath}/users/${item.ownerId}`} className="font-semibold text-brand-700 underline decoration-brand-200 underline-offset-2 hover:text-brand-800">
                      {item.ownerName?.trim() || ts("bookings.ownerFallback", { id: item.ownerId })}
                    </Link>
                  </td>
                  <td className="whitespace-nowrap px-2.5 py-2.5 text-center text-text-secondary"><p>{reportDateTime(item.startDate)}</p><p className="mt-0.5">→ {reportDateTime(item.endDate)}</p></td>
                  <td className="whitespace-nowrap px-2.5 py-2.5 text-center font-semibold tabular-nums text-text-primary">{moneyFormat.format(item.totalAmount)}</td>
                  <td className="px-2.5 py-2.5 text-center">
                    <RiskScoreBadge score={item.riskScore} />
                  </td>
                  <td className="px-2.5 py-2.5 text-center">
                    <StatusBadge tone={getStatusTone(item.status)}>{ts(statusKeys[item.status] ?? item.status, { defaultValue: item.status })}</StatusBadge>
                  </td>
                  <td className="whitespace-nowrap px-2.5 py-2.5 text-center">
                    <Link to={`${basePath}/bookings/${item.id}`}>
                      <Button variant="ghost" size="sm" className="whitespace-nowrap">
                        <Eye className="h-3.5 w-3.5 shrink-0" />
                        {ts("bookings.viewDetail")}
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
  </div>;
}
