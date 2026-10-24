import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BarChart3, CalendarDays, Car, ClipboardCheck, Clock3, Plus, RefreshCw, RotateCcw } from "lucide-react";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import SectionPanel from "@/components/dashboard/SectionPanel";
import StatCard from "@/components/dashboard/StatCard";
import StatusBadge from "@/components/dashboard/StatusBadge";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { getOwnerBookings } from "@/features/booking/bookingService";
import { bookingStatusLabel } from "@/features/booking/bookingStatus";
import { dateShift, dateTime, vietnamToday, type FleetCalendar } from "@/features/ownerCalendar/calendarModel";
import { getFleetCalendar } from "@/features/ownerCalendar/service";
import { getApiErrorMessage } from "@/services/apiClient";

type BookingPage = Awaited<ReturnType<typeof getOwnerBookings>>;
type Overview = {
  fleet: FleetCalendar | null;
  pending: BookingPage | null;
  returned: BookingPage | null;
  errors: Partial<Record<"fleet" | "pending" | "returned", string>>;
};
const emptyOverview: Overview = { fleet: null, pending: null, returned: null, errors: {} };
const shortcutClass = "flex min-w-0 items-center gap-3 rounded-xl border border-ui-border bg-surface-card p-4 text-sm font-semibold text-text-primary hover:border-brand-300 hover:bg-brand-50/40 dark:hover:bg-brand-950/30";

export default function OwnerHomePage() {
  const userId = useAuthStore((state) => state.user?.userId);
  return <OwnerOverview key={userId} />;
}

function OwnerOverview() {
  const [data, setData] = useState<Overview>(emptyOverview);
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    const today = vietnamToday();
    void Promise.allSettled([
      getFleetCalendar({ fromDate: today, toDate: dateShift(today, 1), keyword: "", vehicleType: "", state: "", page: 1, pageSize: 1 }, controller.signal),
      getOwnerBookings({ status: "Pending", page: 1, pageSize: 5 }),
      getOwnerBookings({ status: "Returned", page: 1, pageSize: 5 }),
    ]).then(([fleet, pending, returned]) => {
      if (controller.signal.aborted) return;
      setData({
        fleet: fleet.status === "fulfilled" ? fleet.value : null,
        pending: pending.status === "fulfilled" ? pending.value : null,
        returned: returned.status === "fulfilled" ? returned.value : null,
        errors: {
          ...(fleet.status === "rejected" ? { fleet: getApiErrorMessage(fleet.reason, "Không thể tải hiện trạng đội xe. Vui lòng thử lại.") } : {}),
          ...(pending.status === "rejected" ? { pending: getApiErrorMessage(pending.reason, "Không thể tải các yêu cầu chờ duyệt.") } : {}),
          ...(returned.status === "rejected" ? { returned: getApiErrorMessage(returned.reason, "Không thể tải các chuyến chờ nhận lại xe.") } : {}),
        },
      });
      setLoading(false);
    });
    return () => controller.abort();
  }, [refresh]);

  const summary = data.fleet?.summary;
  const retry = () => setRefresh((value) => value + 1);
  const metrics = [
    { label: "Yêu cầu chờ duyệt", value: data.pending?.totalCount, icon: ClipboardCheck, tone: "amber", to: "/owner/bookings?status=Pending", description: "Mở danh sách để xem và phản hồi yêu cầu" },
    { label: "Chờ xác nhận nhận lại xe", value: data.returned?.totalCount, icon: RotateCcw, tone: "blue", to: "/owner/bookings?status=Returned", description: "Khách đã báo trả, cần chủ xe kiểm tra" },
    { label: "Giao xe trong 24 giờ tới", value: summary?.pickupsNext24Hours, icon: Car, tone: "brand", to: "/owner/calendar", description: "Các chuyến đã xác nhận, sắp đến giờ giao" },
    { label: "Nhận lại trong 24 giờ tới", value: summary?.returnsNext24Hours, icon: CalendarDays, tone: "emerald", to: "/owner/calendar", description: "Xe đã bàn giao, sắp đến giờ trả dự kiến" },
  ] as const;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6" aria-busy={loading}>
      <DashboardHeader eyebrow="Không gian chủ xe" title="Tổng quan chủ xe" description="Theo dõi việc cần xử lý, chuẩn bị giao nhận xe và mở nhanh các công cụ quản lý cho thuê."
        actions={<><Button type="button" variant="secondary" disabled={loading} onClick={retry}><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />Làm mới</Button><Link to="/owner/vehicles/add" className="ui-primary inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold"><Plus className="h-4 w-4" />Thêm xe</Link></>} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((item) => <Link key={item.label} to={item.to} className="block min-w-0 rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"><StatCard className="h-full" label={item.label} value={loading ? "…" : item.value ?? "—"} icon={item.icon} tone={item.tone} description={item.description} /></Link>)}
      </div>

      <SectionPanel title="Hiện trạng đội xe" description="Số liệu vận hành hiện tại trên toàn bộ xe của bạn."
        action={<Link to="/owner/calendar" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 dark:text-brand-300">Mở lịch đội xe<ArrowRight className="h-4 w-4" /></Link>}>
        {loading ? <div role="status" aria-label="Đang tải hiện trạng đội xe" className="flex min-h-24 items-center justify-center"><LoadingSpinner /></div>
          : data.errors.fleet ? <LoadError message={data.errors.fleet} onRetry={retry} />
          : summary && <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                { label: "Xe đang trống", value: summary.available, color: "text-emerald-700 dark:text-emerald-300" },
                { label: "Đang thuê đúng giờ", value: summary.rented, color: "text-brand-700 dark:text-brand-300" },
                { label: "Quá giờ trả", value: summary.overdue, color: "text-rose-700 dark:text-rose-300" },
                { label: "Đang chặn lịch", value: summary.blocked, color: "text-amber-700 dark:text-amber-300" },
              ].map((item) => <div key={item.label} className="rounded-xl border border-ui-border bg-surface-base/50 p-4"><p className="text-xs font-medium text-text-secondary">{item.label}</p><p className={`mt-2 text-2xl font-bold tabular-nums ${item.color}`}>{item.value}</p></div>)}
            </div>
            {summary.overdue > 0 && <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200"><p className="flex items-center gap-2"><Clock3 className="h-4 w-4 shrink-0" />Có {summary.overdue} xe quá giờ trả cần kiểm tra.</p><Link to="/owner/calendar" className="font-semibold underline underline-offset-4">Kiểm tra trên lịch</Link></div>}
            <p className="mt-4 text-xs leading-6 text-text-secondary">{summary.vehicles} xe trong đội · Cập nhật {data.fleet && dateTime(data.fleet.generatedAt)} · Giờ Việt Nam UTC+7</p>
          </>}
      </SectionPanel>

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <BookingWorklist title="Yêu cầu cần duyệt" description="Mở từng yêu cầu để kiểm tra khách hàng, lịch thuê và phản hồi." status="Pending" data={data.pending} loading={loading} error={data.errors.pending} onRetry={retry} />
        <BookingWorklist title="Chờ xác nhận nhận lại xe" description="Kiểm tra xe và hồ sơ trả xe trước khi hoàn tất chuyến thuê." status="Returned" data={data.returned} loading={loading} error={data.errors.returned} onRetry={retry} />
      </div>

      <SectionPanel title="Truy cập nhanh" description="Chọn công việc bạn muốn thực hiện.">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { to: "/owner/vehicles", label: "Quản lý xe", icon: Car },
            { to: "/owner/calendar", label: "Lịch giao và nhận xe", icon: CalendarDays },
            { to: "/owner/bookings", label: "Tất cả yêu cầu thuê", icon: ClipboardCheck },
            { to: "/owner/statistics", label: "Thống kê đội xe", icon: BarChart3 },
          ].map((item) => <Link key={item.to} to={item.to} className={shortcutClass}><item.icon className="h-5 w-5 shrink-0 text-brand-600" /><span className="min-w-0 flex-1">{item.label}</span><ArrowRight className="h-4 w-4 shrink-0 text-text-muted" /></Link>)}
        </div>
      </SectionPanel>
    </div>
  );
}

function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <div role="alert" className="space-y-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200"><p>{message}</p><Button type="button" variant="secondary" size="sm" onClick={onRetry}>Thử lại</Button></div>;
}

function BookingWorklist({ title, description, status, data, loading, error, onRetry }: {
  title: string; description: string; status: "Pending" | "Returned"; data: BookingPage | null; loading: boolean; error?: string; onRetry: () => void;
}) {
  return <SectionPanel title={title} description={description} action={<Link to={`/owner/bookings?status=${status}`} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 dark:text-brand-300">Xem tất cả<ArrowRight className="h-3.5 w-3.5" /></Link>}>
    {loading ? <div role="status" aria-label={`Đang tải ${title.toLowerCase()}`} className="flex min-h-32 items-center justify-center"><LoadingSpinner /></div>
      : error ? <LoadError message={error} onRetry={onRetry} />
      : data && data.items.length === 0 ? <div className="rounded-xl bg-surface-base/60 p-6 text-center"><ClipboardCheck className="mx-auto h-7 w-7 text-emerald-600" /><p className="mt-3 text-sm font-semibold text-text-primary">{status === "Pending" ? "Không có yêu cầu chờ duyệt" : "Không có chuyến chờ xác nhận nhận lại xe"}</p><p className="mt-1 text-xs leading-6 text-text-secondary">Các yêu cầu mới sẽ được hiển thị tại đây.</p></div>
      : data && <><ul className="divide-y divide-ui-border">
        {data.items.map((booking) => <li key={booking.id}><Link to={`/owner/bookings/${booking.id}`} className="flex min-w-0 items-start gap-3 rounded-lg py-4 hover:bg-brand-50/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 dark:hover:bg-brand-950/30">
          <span className="flex h-11 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface-subtle">{booking.vehicleImage ? <img src={booking.vehicleImage} alt="" loading="lazy" className="h-full w-full object-cover" /> : <Car className="h-5 w-5 text-brand-600" />}</span>
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-text-primary">{booking.vehicleName || `Xe #${booking.vehicleId}`}</p><p className="mt-1 truncate text-xs text-text-secondary">{booking.bookingCode} · {booking.customerName || `Khách hàng #${booking.customerId}`}</p><p className="mt-1 text-xs leading-6 text-text-secondary">{status === "Pending" ? "Nhận xe: " : "Giờ trả dự kiến: "}{dateTime(status === "Pending" ? booking.startDate : booking.endDate)}</p><div className="mt-2"><StatusBadge tone={status === "Pending" ? "amber" : "blue"}>{bookingStatusLabel(booking.status)}</StatusBadge></div></div>
          <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-brand-600" />
        </Link></li>)}
      </ul><p className="mt-3 text-xs text-text-secondary">Hiển thị {data.items.length} / {data.totalCount} yêu cầu · Mở danh sách để xem thêm.</p></>}
  </SectionPanel>;
}
