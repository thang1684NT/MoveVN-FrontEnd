import { CalendarCheck, Eye } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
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

const PAGE_SIZE = 10;

const statusLabels: Record<string, string> = {
  Approved: "Đã duyệt",
  Cancelled: "Đã hủy",
  Completed: "Hoàn thành",
  Confirmed: "Đã xác nhận",
  DepositPaid: "Đã đặt cọc",
  InProgress: "Đang nhận xe",
  Returning: "Đang trả xe",
  Returned: "Đã trả xe, chờ nhận",
  Pending: "Chờ duyệt",
  Rejected: "Đã từ chối",
};

const statusOptions = [
  { value: "", label: "Tất cả" },
  { value: "Pending", label: "Chờ duyệt" },
  { value: "Approved", label: "Đã duyệt" },
  { value: "Confirmed", label: "Đã xác nhận" },
  { value: "DepositPaid", label: "Đã đặt cọc" },
  { value: "InProgress", label: "Đang nhận xe" },
  { value: "Returning", label: "Đang trả xe" },
  { value: "Returned", label: "Đã trả xe, chờ nhận" },
  { value: "Completed", label: "Hoàn thành" },
  { value: "Rejected", label: "Đã từ chối" },
  { value: "Cancelled", label: "Đã hủy" },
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
  return new Intl.NumberFormat("vi-VN").format(value) + "đ";
}

function getStatusTone(status: string) {
  if (status === "Completed") return "emerald" as const;
  if (["Approved", "Confirmed", "DepositPaid", "InProgress", "Returning", "Returned"].includes(status)) return "blue" as const;
  if (status === "Pending") return "amber" as const;
  if (["Rejected", "Cancelled"].includes(status)) return "rose" as const;
  return "slate" as const;
}

export default function StaffBookingListPage() {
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
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <DashboardHeader
        eyebrow="Booking operations"
        title="Quản lý booking toàn hệ thống"
        description="Theo dõi toàn bộ booking trên nền tảng, kiểm tra trạng thái tiền cọc, rủi ro và mở chi tiết để hỗ trợ giải quyết."
        actions={<StatusBadge>{`${totalCount} booking`}</StatusBadge>}
      />

      <BookingListFilters
        value={draftFilters}
        statusOptions={statusOptions}
        resultCount={totalCount}
        searchPlaceholder="Mã booking, khách hàng, địa chỉ..."
        onChange={setDraftFilters}
        onApply={applyFilters}
        onClear={clearFilters}
      />

      <SectionPanel
        title="Danh sách booking"
        description="Dữ liệu thời gian thực từ toàn bộ các yêu cầu thuê xe."
        contentClassName="p-0"
      >
        {isLoading ? (
          <div className="flex min-h-[320px] items-center justify-center">
            <LoadingSpinner />
          </div>
        ) : items.length === 0 ? (
          <div className="p-5">
            <EmptyState title="Chưa có booking nào" description="Các booking từ khách hàng sẽ xuất hiện tại đây." />
          </div>
        ) : (
          <div className="ops-table-scroll overflow-x-auto">
            <table className="min-w-[960px] table-fixed ops-data-table w-full text-center text-sm">
              <thead className="bg-surface-base text-xs font-bold uppercase tracking-[0.12em] text-text-muted">
                <tr>
                  <th className="w-[12%] whitespace-nowrap px-3 py-4 text-center">Mã booking</th>
                  <th className="w-[14%] whitespace-nowrap px-3 py-4 text-center">Khách hàng</th>
                  <th className="w-[12%] whitespace-nowrap px-3 py-4 text-center">Chủ xe</th>
                  <th className="w-[18%] whitespace-nowrap px-3 py-4 text-center">Thời gian thuê</th>
                  <th className="w-[9%] whitespace-nowrap px-3 py-4 text-center">Tổng tiền</th>
                  <th className="w-[9%] whitespace-nowrap px-3 py-4 text-center">Rủi ro</th>
                  <th className="w-[16%] whitespace-nowrap px-3 py-4 text-center">Trạng thái</th>
                  <th className="w-[10%] whitespace-nowrap px-3 py-4 text-center">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ui-border">
                {items.map((item) => (
                  <tr key={item.id} className="transition hover:bg-surface-base/70">
                    <td className="whitespace-nowrap px-3 py-4 text-center font-mono text-xs font-bold text-text-primary">{item.bookingCode}</td>
                    <td className="px-3 py-4 text-center">
                      <div className="flex items-center justify-center gap-3">
                        <span className="grid h-10 w-10 place-items-center rounded-md bg-surface-subtle text-text-muted">
                          <CalendarCheck className="h-4 w-4" />
                        </span>
                        <Link to={`${basePath}/users/${item.customerId}`} className="font-semibold text-brand-700 underline decoration-brand-200 underline-offset-2 hover:text-brand-800">
                          {item.customerName?.trim() || `Khách hàng #${item.customerId}`}
                        </Link>
                      </div>
                    </td>
                    <td className="px-3 py-4 text-center">
                      <Link to={`${basePath}/users/${item.ownerId}`} className="font-semibold text-brand-700 underline decoration-brand-200 underline-offset-2 hover:text-brand-800">
                        {item.ownerName?.trim() || `Chủ xe #${item.ownerId}`}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 text-center text-text-secondary"><p>{formatDate(item.startDate)}</p><p className="mt-1">→ {formatDate(item.endDate)}</p></td>
                    <td className="whitespace-nowrap px-3 py-4 text-center font-semibold tabular-nums text-text-primary">{formatCurrency(item.totalAmount)}</td>
                    <td className="px-3 py-4 text-center">
                      <RiskScoreBadge score={item.riskScore} />
                    </td>
                    <td className="px-3 py-4 text-center">
                      <StatusBadge tone={getStatusTone(item.status)}>{statusLabels[item.status] ?? item.status}</StatusBadge>
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 text-center">
                      <Link to={`${basePath}/bookings/${item.id}`}>
                        <Button variant="ghost" size="sm" className="whitespace-nowrap">
                          <Eye className="h-3.5 w-3.5 shrink-0" />
                          Chi tiết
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
