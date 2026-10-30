import { OperationsFilterPanel } from "@/components/operations/OperationsPanel";
import { useEffect, useMemo, useState } from "react";
import { NavLink, useLocation, useSearchParams } from "react-router-dom";
import { AlertCircle, CalendarCheck, Car, CheckCircle2, Download, RefreshCw, Ticket, TrendingUp, Users } from "lucide-react";
import Button from "@/components/common/Button";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import SectionPanel from "@/components/dashboard/SectionPanel";
import StatCard from "@/components/dashboard/StatCard";
import { getApiErrorMessage } from "@/services/apiClient";
import { downloadStatisticalReport, getStatisticalReport } from "@/features/reporting/reportService";
import ReportBreakdownPanel from "@/features/reporting/components/ReportBreakdownPanel";
import ReportTrendChart from "@/features/reporting/components/ReportTrendChart";
import BookingReportTab from "@/features/reporting/components/BookingReportTab";
import VehicleReportTab from "@/features/reporting/components/VehicleReportTab";
import UserReportTab from "@/features/reporting/components/UserReportTab";
import { formatDate, moneyFormat, numberFormat, reportLabels, shiftDate, validateReportFilters, vietnamToday } from "@/features/reporting/reportUtils";
import type { ReportFilters, ReportGranularity, StatisticalReport } from "@/features/reporting/types";
import { reportSections, type ReportSection } from "@/features/reporting/reportNavigation";
import { ExplorerPagination } from "@/features/reporting/components/ExplorerCommon";
import ReportExportLink from "@/features/reportCenter/components/ReportExportLink";

const controlClass = "w-full rounded-md border border-ui-border bg-surface-card px-3 py-2.5 text-sm text-text-primary focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20";
const thClass = "whitespace-nowrap px-4 py-3 text-xs font-semibold text-text-secondary";
const reportHeaderClass = (label: string) => `${thClass} ${label === "Giá trị đơn hoàn tất" || label === "Doanh thu" ? "text-right" : "text-left"}`;
const tdClass = "px-4 py-3 text-sm tabular-nums";
function Comparison({ current, previous }: { current: number; previous: number }) {
  const change = previous === 0 ? null : (current - previous) / Math.abs(previous) * 100;
  return <span className="text-xs text-text-secondary">{change === null ? current === 0 ? "Không phát sinh ở cả hai kỳ" : "Kỳ trước chưa phát sinh" : `${change > 0 ? "+" : ""}${change.toFixed(1)}% so với kỳ trước`}</span>;
}

export default function StatisticalReportsPage({ section = "overview" }: { section?: Exclude<ReportSection, "exports" | "vehicleDetails"> }) {
  const location = useLocation();
  const reportsPath = location.pathname.startsWith("/staff/") ? "/staff/reports" : "/admin/reports";
  const currentSection = reportSections.find(item => item.id === section)!;
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo<ReportFilters>(() => {
    const today = vietnamToday();
    const mode = searchParams.get("granularity");
    return { fromDate: searchParams.get("fromDate") ?? shiftDate(today, -29), toDate: searchParams.get("toDate") ?? today, granularity: mode === "week" || mode === "month" ? mode : "day" };
  }, [searchParams]);
  const [draft, setDraft] = useState(filters);
  const [report, setReport] = useState<StatisticalReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterError, setFilterError] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [staffPage, setStaffPage] = useState(1);
  const [staffSort, setStaffSort] = useState<"resolvedInPeriod" | "openTickets">("resolvedInPeriod");

  useEffect(() => { setDraft(filters); setFilterError(null); }, [filters]);

  useEffect(() => {
    const controller = new AbortController();
    const invalid = validateReportFilters(filters);
    setReport(null); setError(invalid); setExportError(null); setStaffPage(1);
    if (invalid) { setLoading(false); return () => controller.abort(); }
    setLoading(true);
    void getStatisticalReport(filters, controller.signal).then(data => {
      if (!controller.signal.aborted) setReport(data);
    }).catch(err => {
      if (!controller.signal.aborted) setError(getApiErrorMessage(err, "Không thể tải báo cáo. Vui lòng thử lại."));
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [filters, refresh]);

  function apply(next = draft) {
    const invalid = validateReportFilters(next);
    setFilterError(invalid);
    if (invalid) return;
    setDraft(next);
    setSearchParams({ fromDate: next.fromDate, toDate: next.toDate, granularity: next.granularity }, { replace: true });
  }
  function preset(key: "7" | "30" | "month" | "previousMonth") {
    const today = vietnamToday(); const monthStart = `${today.slice(0, 7)}-01`;
    const end = key === "previousMonth" ? shiftDate(monthStart, -1) : today;
    const start = key === "previousMonth" ? `${end.slice(0, 7)}-01` : key === "month" ? monthStart : shiftDate(today, key === "7" ? -6 : -29);
    apply({ fromDate: start, toDate: end, granularity: draft.granularity });
  }
  async function exportReport() {
    setExporting(true); setExportError(null);
    try { await downloadStatisticalReport(filters); }
    catch { setExportError("Không thể xuất báo cáo. Vui lòng thử lại."); }
    finally { setExporting(false); }
  }
  const sortedStaff = useMemo(() => [...(report?.staffPerformance ?? [])].sort((a, b) => b[staffSort] - a[staffSort] || a.staffId - b.staffId), [report, staffSort]);
  const visibleStaff = sortedStaff.slice((staffPage - 1) * 10, staffPage * 10);
  const s = report?.summary; const p = report?.previousSummary;
  const isExplorerSection = section === "bookings" || section === "vehicles" || section === "users";
  const hasActivity = s && (s.bookingsCreated + s.revenueTransactions + s.newUsers + s.newVehicles + s.ticketsCreated + s.ticketsResolved + s.disputesCreated + s.disputesResolved + s.completionEvents > 0);

  // Keep wide report tables from imposing their intrinsic width on the shared flex layout.
  return <div className="min-w-0 space-y-5 text-text-primary" style={{ contain: "inline-size" }}>
    <DashboardHeader className="[&>div:first-child]:md:grid-cols-1 [&>div:first-child]:lg:grid-cols-[minmax(0,1fr)_auto] [&>div:first-child>div:last-child]:md:justify-start [&>div:first-child>div:last-child]:lg:justify-end" eyebrow="BÁO CÁO THỐNG KÊ" title={currentSection.label} description={currentSection.description} actions={<>
      <Button variant="secondary" disabled={loading || exporting} onClick={() => setRefresh(value => value + 1)}><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />Làm mới</Button>
      {!isExplorerSection && <ReportExportLink kind={section === "operations" ? "operations" : "overview"} filters={filters} />}
      <Button disabled={loading || !report} isLoading={exporting} aria-describedby={isExplorerSection ? "report-csv-scope" : undefined} onClick={() => void exportReport()}><Download className="h-4 w-4" />{isExplorerSection ? "CSV tổng quan" : "Xuất CSV"}</Button>
    </>} />
    <details key={section} className="rounded-md border border-ui-border bg-surface-card p-3 md:hidden">
      <summary className="cursor-pointer text-sm font-semibold">Chọn mục báo cáo · {currentSection.label}</summary>
      <nav aria-label="Các mục báo cáo" className="mt-3 space-y-1 border-l border-brand-100 pl-2 dark:border-ui-border">
        {reportSections.map(({ id, path, label, icon: Icon }) => <NavLink key={id} end to={reportsPath + path + location.search} className={({ isActive }) => `flex min-h-10 items-center gap-3 rounded-md px-3 py-2 text-sm ${isActive ? "bg-brand-50 font-semibold text-brand-700 dark:bg-brand-950/50 dark:text-brand-300" : "text-text-secondary hover:bg-surface-subtle"}`}><Icon className="h-4 w-4 shrink-0" />{label}</NavLink>)}
      </nav>
    </details>
    <OperationsFilterPanel title="Thời gian báo cáo" description="Ngày Việt Nam (UTC+7), tính cả ngày bắt đầu và kết thúc. Tối đa 366 ngày.">
      <form onSubmit={event => { event.preventDefault(); apply(); }} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto]">
        <label className="space-y-1.5 text-sm font-medium">Từ ngày<input type="date" min="2000-01-01" max={vietnamToday()} value={draft.fromDate} onChange={e => setDraft({ ...draft, fromDate: e.target.value })} className={controlClass} required /></label>
        <label className="space-y-1.5 text-sm font-medium">Đến ngày<input type="date" min="2000-01-01" max={vietnamToday()} value={draft.toDate} onChange={e => setDraft({ ...draft, toDate: e.target.value })} className={controlClass} required /></label>
        <label className="space-y-1.5 text-sm font-medium">Nhóm dữ liệu<select value={draft.granularity} onChange={e => setDraft({ ...draft, granularity: e.target.value as ReportGranularity })} className={controlClass}><option value="day">Theo ngày</option><option value="week">Theo tuần (thứ Hai)</option><option value="month">Theo tháng</option></select></label>
        <Button type="submit" disabled={exporting}>Áp dụng bộ lọc</Button>
      </form>
      <div className="mt-4 flex flex-wrap gap-2">{([ ["7", "7 ngày"], ["30", "30 ngày"], ["month", "Tháng này"], ["previousMonth", "Tháng trước"] ] as const).map(([key, label]) => <Button key={key} size="sm" variant="outline" disabled={exporting} onClick={() => preset(key)}>{label}</Button>)}</div>
      {filterError && <p role="alert" className="mt-3 text-sm text-rose-600">{filterError}</p>}
    </OperationsFilterPanel>
    {isExplorerSection && <p id="report-csv-scope" className="text-xs text-text-secondary">CSV tổng quan gồm số liệu kinh doanh và hỗ trợ & vận hành theo kỳ đã chọn. Danh sách trong mục đang xem được tra cứu trực tiếp trên trang.</p>}
    {exportError && <p role="alert" className="rounded-md bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">{exportError}</p>}
    {loading && <div role="status" aria-live="polite" className="space-y-4"><p className="flex items-center gap-2 text-sm text-text-secondary"><RefreshCw className="h-4 w-4 animate-spin" />Đang tổng hợp báo cáo…</p><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map(key => <div key={key} className="h-36 animate-pulse rounded-lg bg-surface-subtle dark:bg-surface-elevated" />)}</div></div>}
    {!loading && error && <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-rose-200 bg-rose-50 p-5 text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300"><AlertCircle className="h-5 w-5" /><p className="flex-1">{error}</p><Button variant="secondary" onClick={() => setRefresh(value => value + 1)}>Thử lại</Button></div>}
    {!loading && report && s && p && <>
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-text-secondary">
        <p>Đang xem <strong className="text-text-primary">{formatDate(report.period.fromDate)} – {formatDate(report.period.toDate)}</strong> · So sánh {formatDate(report.comparisonPeriod.fromDate)} – {formatDate(report.comparisonPeriod.toDate)}</p>
        <p>Cập nhật {new Date(report.generatedAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}</p>
      </div>
      {!hasActivity && <p role="status" className="rounded-md border border-sky-200 bg-sky-50 p-4 text-sm text-sky-800 dark:border-sky-900 dark:bg-sky-950/30 dark:text-sky-200">Không phát sinh hoạt động trong kỳ đã chọn. Bạn có thể chọn khoảng thời gian khác; hiện trạng toàn hệ thống vẫn hiển thị bên dưới.</p>}
      <div id="report-content" role="region" aria-label={currentSection.label} className="space-y-5">
        {section === "overview" ? <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Doanh thu đã ghi nhận" icon={TrendingUp} value={moneyFormat.format(s.recordedRevenue)} tone="emerald" description={<Comparison current={s.recordedRevenue} previous={p.recordedRevenue} />} />
            <StatCard label="Đơn tạo mới" icon={CalendarCheck} value={numberFormat.format(s.bookingsCreated)} tone="blue" description={<Comparison current={s.bookingsCreated} previous={p.bookingsCreated} />} />
            <StatCard label="Người dùng mới" icon={Users} value={numberFormat.format(s.newUsers)} description={<Comparison current={s.newUsers} previous={p.newUsers} />} />
            <StatCard label="Xe đăng mới" icon={Car} value={numberFormat.format(s.newVehicles)} tone="amber" description={<Comparison current={s.newVehicles} previous={p.newVehicles} />} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Tỷ lệ hoàn tất" icon={CheckCircle2} value={`${s.completionRate}%`} tone="emerald" description={`${s.completedBookings}/${s.bookingsCreated} đơn tạo trong kỳ hiện hoàn tất`} />
            <StatCard label="Tỷ lệ hủy" icon={AlertCircle} value={`${s.cancellationRate}%`} tone="rose" description={`${s.cancelledBookings} đơn đã hủy · ${s.rejectedBookings} bị từ chối`} />
            <StatCard label="Giá trị đơn tạo mới" icon={CalendarCheck} value={moneyFormat.format(s.bookingValue)} tone="slate" description="Tổng giá trị đơn, gồm cả đơn chưa hoàn tất" />
            <StatCard label="Hoàn tất trong kỳ" icon={CheckCircle2} value={numberFormat.format(s.completionEvents)} tone="blue" description="Lần đầu hoàn tất theo lịch sử trạng thái" />
          </div>
          <ReportTrendChart key={`business-${filters.granularity}`} points={report.trend} title="Xu hướng kinh doanh" />
          <div className="grid gap-5 lg:grid-cols-2">
            <ReportBreakdownPanel title="Trạng thái đơn thuê" description="Trạng thái hiện tại của các đơn tạo trong kỳ." items={report.bookingStatuses} />
            <ReportBreakdownPanel title="Đơn thuê theo loại xe" description="Phân bố loại xe của các đơn tạo trong kỳ." items={report.vehicleTypes} />
          </div>
          <SectionPanel title="Top 10 xe theo kết quả đặt thuê" description="Đơn tạo trong kỳ. Xếp theo số đơn hiện hoàn tất, rồi giá trị của các đơn đó.">
            <div className="overflow-x-auto"><table className="w-full min-w-[960px] table-fixed text-center"><thead className="bg-surface-subtle"><tr>{["Mã xe", "Xe", "Loại xe", "Đơn mới", "Đơn hoàn tất", "Giá trị đơn hoàn tất"].map(label => <th key={label} scope="col" className={`${thClass} text-center`}>{label}</th>)}</tr></thead><tbody className="divide-y divide-ui-border">{report.topVehicles.map(vehicle => <tr key={vehicle.vehicleId}><td className={`${tdClass} whitespace-nowrap text-center font-mono text-xs`}>#{vehicle.vehicleId}</td><td className={`${tdClass} text-center`}><strong>{vehicle.vehicleName}</strong></td><td className={`${tdClass} text-center`}>{reportLabels[vehicle.vehicleType] ?? vehicle.vehicleType}</td><td className={`${tdClass} text-center`}>{vehicle.bookingsCreated}</td><td className={`${tdClass} text-center`}>{vehicle.completedBookings}</td><td className={`${tdClass} whitespace-nowrap text-center font-semibold`}>{moneyFormat.format(vehicle.completedBookingValue)}</td></tr>)}{!report.topVehicles.length && <tr><td colSpan={6} className="p-8 text-center text-sm text-text-secondary">Chưa có đơn thuê trong kỳ.</td></tr>}</tbody></table></div>
          </SectionPanel>
        </> : section === "operations" ? <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Ticket tạo mới" icon={Ticket} value={s.ticketsCreated} tone="blue" description={<Comparison current={s.ticketsCreated} previous={p.ticketsCreated} />} />
            <StatCard label="Ticket xử lý trong kỳ" icon={CheckCircle2} value={s.ticketsResolved} tone="emerald" description="Theo ResolvedAt, kể cả ticket tạo trước kỳ" />
            <StatCard label="Thời gian xử lý trung bình" icon={RefreshCw} value={s.averageResolutionHours === null ? "—" : `${numberFormat.format(s.averageResolutionHours)} giờ`} description="Từ lúc tạo đến lúc xử lý ticket" />
            <StatCard label="Tranh chấp tạo mới" icon={AlertCircle} value={s.disputesCreated} tone="rose" description={`${s.disputesResolved} tranh chấp được xử lý trong kỳ`} />
          </div>
          <ReportTrendChart key={`operations-${filters.granularity}`} points={report.trend} title="Xu hướng hỗ trợ" metrics={["ticketsCreated", "bookingsCreated"]} />
          <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-4">
            <ReportBreakdownPanel title="Trạng thái ticket" description="Ticket tạo trong kỳ." items={report.ticketStatuses} />
            <ReportBreakdownPanel title="Danh mục hỗ trợ" description="Ticket tạo trong kỳ." items={report.ticketCategories} />
            <ReportBreakdownPanel title="Độ ưu tiên" description="Ticket tạo trong kỳ." items={report.ticketPriorities} />
            <ReportBreakdownPanel title="Trạng thái tranh chấp" description="Tranh chấp tạo trong kỳ." items={report.disputeStatuses} />
          </div>
          <SectionPanel title="Kết quả xử lý ticket theo nhân viên" description="Theo người được phân công hiện tại, không phải lịch sử phân công. Ticket xử lý có thể được tạo trước kỳ." action={<select aria-label="Sắp xếp nhân viên" value={staffSort} onChange={e => { setStaffSort(e.target.value as typeof staffSort); setStaffPage(1); }} className={controlClass}><option value="resolvedInPeriod">Xử lý nhiều nhất</option><option value="openTickets">Còn mở nhiều nhất</option></select>}>
            <div className="overflow-x-auto"><table className="w-full"><thead className="bg-surface-subtle"><tr>{["Nhân viên", "Ticket mới được phân công", "Còn mở hiện tại", "Xử lý trong kỳ", "Thời gian TB"].map(label => <th key={label} scope="col" className={reportHeaderClass(label)}>{label}</th>)}</tr></thead><tbody className="divide-y divide-ui-border">{visibleStaff.map(staff => <tr key={staff.staffId}><td className={tdClass}><strong>{staff.staffName}</strong><p className="mt-1 text-xs text-text-secondary">#{staff.staffId}</p></td><td className={tdClass}>{staff.assignedTickets}</td><td className={tdClass}>{staff.openTickets}</td><td className={`${tdClass} font-semibold text-emerald-600`}>{staff.resolvedInPeriod}</td><td className={`${tdClass} whitespace-nowrap`}>{staff.averageResolutionHours === null ? "—" : `${numberFormat.format(staff.averageResolutionHours)} giờ`}</td></tr>)}{!visibleStaff.length && <tr><td colSpan={5} className="p-8 text-center text-sm text-text-secondary">Chưa có ticket được phân công phù hợp.</td></tr>}</tbody></table></div>
            <ExplorerPagination page={staffPage} pageSize={10} totalCount={sortedStaff.length} onPage={setStaffPage} />
          </SectionPanel>
        </> : section === "bookings" ? <BookingReportTab key={`${filters.fromDate}-${filters.toDate}-${filters.granularity}-${refresh}`} filters={filters} /> : section === "vehicles" ? <VehicleReportTab key={`${filters.fromDate}-${filters.toDate}-${filters.granularity}-${refresh}`} filters={filters} /> : <UserReportTab key={`${filters.fromDate}-${filters.toDate}-${filters.granularity}-${refresh}`} filters={filters} />}
      </div>
      <SectionPanel title="Hiện trạng toàn hệ thống" description="Số liệu tại thời điểm tải báo cáo, không chịu bộ lọc ngày.">
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[
          ["Người dùng đang hoạt động", `${report.snapshot.activeUsers}/${report.snapshot.totalUsers}`],
          ["Xe đã duyệt / tổng xe", `${report.snapshot.approvedVehicles}/${report.snapshot.totalVehicles}`],
          ["Xe chờ duyệt", report.snapshot.pendingVehicles], ["Đơn chờ chủ xe phản hồi", report.snapshot.pendingBookings],
          ["Đơn đang hoạt động", report.snapshot.activeBookings], ["Ticket mở / chưa phân công", `${report.snapshot.openTickets}/${report.snapshot.unassignedTickets}`],
          ["Ticket khẩn cấp còn mở", report.snapshot.urgentTickets], ["Tranh chấp chưa đóng", report.snapshot.openDisputes],
        ].map(([label, value]) => <div key={label} className="rounded-md bg-surface-subtle p-4"><dt className="text-xs text-text-secondary">{label}</dt><dd className="mt-2 text-xl font-semibold tabular-nums">{value}</dd></div>)}</dl>
      </SectionPanel>
      <details className="rounded-md border border-ui-border bg-surface-card p-5">
        <summary className="cursor-pointer text-sm font-semibold">Bảng số liệu chi tiết theo kỳ</summary>
        <div className="mt-4 max-h-96 overflow-auto"><table className="w-full"><thead className="sticky top-0 bg-surface-subtle"><tr>{["Kỳ", "Đơn mới", "Hoàn tất lần đầu", "Doanh thu", "Người dùng mới", "Xe mới", "Ticket mới"].map(label => <th key={label} scope="col" className={reportHeaderClass(label)}>{label}</th>)}</tr></thead><tbody className="divide-y divide-ui-border">{report.trend.map(point => <tr key={point.period}><td className={`${tdClass} whitespace-nowrap`}>{point.label}</td><td className={tdClass}>{point.bookingsCreated}</td><td className={tdClass}>{point.completionEvents}</td><td className={`${tdClass} whitespace-nowrap text-right`}>{moneyFormat.format(point.recordedRevenue)}</td><td className={tdClass}>{point.newUsers}</td><td className={tdClass}>{point.newVehicles}</td><td className={tdClass}>{point.ticketsCreated}</td></tr>)}</tbody></table></div>
      </details>
      <details className="rounded-md border border-ui-border bg-surface-card p-5">
        <summary className="cursor-pointer text-sm font-semibold">Cách tính & phạm vi dữ liệu</summary>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 text-text-secondary">
          <li>Doanh thu là tổng giao dịch <strong>PlatformFeeRevenue</strong> đã <strong>Completed</strong>, theo ngày ghi nhận giao dịch. Bao gồm phí hủy/phạt nếu đã ghi nhận; tiền nạp ví và tiền cọc không được cộng vào chỉ số này.</li>
          <li>Trạng thái, tỷ lệ hoàn tất/hủy và top xe xét các đơn <strong>tạo trong kỳ</strong>, theo trạng thái hiện tại. Giá trị đơn tạo mới không phải doanh thu thực thu.</li>
          <li>“Hoàn tất trong kỳ” lấy lần đầu chuyển sang Completed trong lịch sử booking. Đơn thiếu lịch sử không được suy đoán từ ngày sửa dữ liệu.</li>
          <li>Ticket xử lý là ticket hiện Resolved/Closed có ResolvedAt trong kỳ. Thời gian xử lý tính từ ngày tạo đến ngày xử lý; mốc thời gian âm bị loại khỏi trung bình. Tranh chấp dùng ResolvedAt, hoặc ClosedAt nếu thiếu ResolvedAt.</li>
          <li>Kỳ trước có cùng số ngày và kết thúc ngay trước kỳ đang chọn. Khi kỳ trước bằng 0, không tính phần trăm tăng trưởng. Các trạng thái hiện tại có thể thay đổi sau khi tạo báo cáo.</li>
          <li>Tuần bắt đầu thứ Hai; tuần/tháng ở biên chỉ cộng dữ liệu thuộc khoảng đã chọn. CSV gồm cả hai nhóm báo cáo và được tổng hợp lại theo bộ lọc đang áp dụng.</li>
        </ul>
      </details>
    </>}
  </div>;
}
