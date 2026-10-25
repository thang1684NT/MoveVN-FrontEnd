import { CalendarCheck, Eye } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Button from "@/components/common/Button";
import EmptyState from "@/components/common/EmptyState";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import SectionPanel from "@/components/dashboard/SectionPanel";
import StatusBadge from "@/components/dashboard/StatusBadge";
import { BookingListFilters, BookingPagination, type BookingFilters } from "@/features/booking/components/BookingListControls";
import { getMyBookings } from "@/features/booking/bookingService";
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
  { value: "DepositPaid", label: "Đã đặt cọc" },
  { value: "Approved", label: "Đã duyệt" },
  { value: "Confirmed", label: "Đã xác nhận" },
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
  return `${date.getDate().toString().padStart(2, "0")}/${(date.getMonth() + 1).toString().padStart(2, "0")}/${date.getFullYear()}`;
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

export default function CustomerBookingListPage() {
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
      const result = await getMyBookings(params);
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
      <BookingListFilters
        pageTitle="Lịch sử thuê xe"
        isLoading={isLoading}
        value={draftFilters}
        statusOptions={statusOptions}
        resultCount={totalCount}
        searchPlaceholder="Mã đặt xe, địa chỉ, mã xe..."
        onChange={setDraftFilters}
        onApply={applyFilters}
        onClear={clearFilters}
      />

      <SectionPanel
        title="Danh sách chuyến thuê"
        contentClassName="p-0"
      >
        {isLoading ? (
          <div className="flex min-h-[320px] items-center justify-center">
            <LoadingSpinner />
          </div>
        ) : items.length === 0 ? (
          <div className="p-5">
            <EmptyState title="Chưa có chuyến thuê nào" description="Các chuyến xe bạn đặt sẽ xuất hiện tại đây." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm dark:text-text-secondary">
              <thead className="bg-surface-base text-xs font-bold uppercase tracking-[0.12em] text-text-muted dark:bg-surface-elevated dark:text-text-secondary">
                <tr>
                  <th className="px-5 py-4">Mã đặt xe</th>
                  <th className="px-5 py-4">Xe</th>
                  <th className="px-5 py-4">Ngày thuê</th>
                  <th className="px-5 py-4">Ngày trả</th>
                  <th className="px-5 py-4 text-right">Tổng tiền</th>
                  <th className="px-5 py-4">Trạng thái</th>
                  <th className="px-5 py-4 text-center">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ui-border dark:divide-[#30283d]">
                {items.map((item) => (
                  <tr key={item.id} className="transition hover:bg-surface-base/70 dark:hover:bg-surface-card/[0.04]">
                    <td className="px-5 py-4 font-mono text-xs font-bold text-text-primary dark:text-text-primary">{item.bookingCode}</td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        {item.vehicleImage ? (
                          <img src={item.vehicleImage} alt={item.vehicleName ?? "Xe"} className="h-10 w-14 rounded-md object-cover" />
                        ) : (
                          <span className="grid h-10 w-14 place-items-center rounded-md bg-surface-subtle text-text-muted dark:bg-surface-hover dark:text-text-secondary">
                            <CalendarCheck className="h-4 w-4" />
                          </span>
                        )}
                        <span className="font-semibold text-text-primary dark:text-text-primary">{item.vehicleName ?? `Xe #${item.vehicleId}`}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-text-secondary dark:text-text-secondary">{formatDate(item.startDate)}</td>
                    <td className="px-5 py-4 text-text-secondary dark:text-text-secondary">{formatDate(item.endDate)}</td>
                    <td className="px-5 py-4 font-semibold text-text-primary dark:text-text-primary text-right tabular-nums whitespace-nowrap">{formatCurrency(item.totalAmount)}</td>
                    <td className="px-5 py-4">
                      <StatusBadge tone={getStatusTone(item.status)}>{statusLabels[item.status] ?? item.status}</StatusBadge>
                    </td>
                    <td className="px-5 py-4 text-center">
                      <Link to={`/customer/bookings/${item.id}`}>
                        <Button variant="ghost" size="sm">
                          <Eye className="h-3.5 w-3.5" />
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
