import { useState } from "react";
import ReportExportLink from "@/features/reportCenter/components/ReportExportLink";
import { CalendarCheck, CheckCircle2, Clock, XCircle } from "lucide-react";
import Button from "@/components/common/Button";
import SectionPanel from "@/components/dashboard/SectionPanel";
import StatCard from "@/components/dashboard/StatCard";
import { getBookingExplorer } from "../reportService";
import { useReportExplorer } from "../useReportExplorer";
import { moneyFormat, numberFormat, bookingReportLabels as reportLabels, reportDateTime } from "../reportUtils";
import type { BookingReportRow, ReportFilters } from "../types";
import { EmptyExplorerRow, ExplorerPagination, ExplorerState, ExplorerTable, explorerCell, explorerControl } from "./ExplorerCommon";
import ReportBookingDetail from "./ReportBookingDetail";

export default function BookingReportTab({ filters }: { filters: ReportFilters }) {
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState({ keyword: "", status: "" });
  const [search, setSearch] = useState(draft);
  const [selectedBooking, setSelectedBooking] = useState<BookingReportRow | null>(null);
  const result = useReportExplorer(getBookingExplorer, { ...filters, ...search, page, pageSize: 10 });
  if (selectedBooking !== null) return <ReportBookingDetail id={selectedBooking.id} customerName={selectedBooking.customerName} ownerName={selectedBooking.ownerName} onBack={() => {
    const previousId = selectedBooking.id;
    setSelectedBooking(null);
    requestAnimationFrame(() => {
      const target = document.getElementById(`report-booking-${previousId}`);
      target?.focus({ preventScroll: true }); target?.scrollIntoView({ block: "center", behavior: "instant" });
    });
  }} />;
  const summary = result.data?.summary;
  const history = result.data?.history;
  return <div className="space-y-5" aria-busy={result.loading}>
    <SectionPanel title="Thống kê booking" description="Theo ngày tạo booking trong kỳ và trạng thái hiện tại. Tỷ lệ tính trên tổng tạo, không thay đổi theo tìm kiếm danh sách.">
      <ExplorerState {...result} />
      {summary && <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><StatCard label="Tổng booking tạo" value={numberFormat.format(summary.totalCreated)} icon={CalendarCheck} />{[ ["Completed", "Hoàn tất"], ["InProgress", "Đang chạy"], ["Pending", "Chờ duyệt"], ["Cancelled", "Đã hủy"], ["Rejected", "Từ chối"] ].map(([status, label]) => { const metric = summary.statusesInPeriod.find(x => x.status === status); return <StatCard key={status} label={label} value={numberFormat.format(metric?.count ?? 0)} description={`${metric?.percentage ?? 0}% tổng booking tạo`} icon={status === "Completed" ? CheckCircle2 : status === "Cancelled" || status === "Rejected" ? XCircle : Clock} tone={status === "Completed" ? "emerald" : status === "Cancelled" || status === "Rejected" ? "rose" : "blue"} />; })}<StatCard label="Đã duyệt / Cọc / Xác nhận" value={summary.statusesInPeriod.filter(x => ["Approved", "DepositPaid", "Confirmed"].includes(x.status)).reduce((sum, x) => sum + x.count, 0)} icon={Clock} description="Các đơn đang chuẩn bị trước khi nhận xe" tone="amber" /></div>}
    </SectionPanel>
    <SectionPanel title="Lịch sử booking" description="Bấm một dòng để xem booking, hợp đồng và check-in/out. Ngày lọc là ngày tạo booking." action={<ReportExportLink kind="bookings" filters={filters} keyword={search.keyword} status={search.status} />}>
      <form className="mb-4 grid gap-3 sm:grid-cols-[1fr_200px_auto]" onSubmit={event => { event.preventDefault(); setPage(1); setSearch({ ...draft }); }}>
        <input aria-label="Tìm booking" maxLength={100} placeholder="Mã booking, tên xe, khách hoặc chủ xe…" value={draft.keyword} onChange={event => setDraft({ ...draft, keyword: event.target.value })} className={explorerControl} />
        <select aria-label="Trạng thái booking" value={draft.status} onChange={event => setDraft({ ...draft, status: event.target.value })} className={explorerControl}><option value="">Tất cả trạng thái</option>{["Pending", "Approved", "DepositPaid", "Confirmed", "InProgress", "Completed", "Cancelled", "Rejected"].map(status => <option key={status} value={status}>{reportLabels[status]}</option>)}</select><div className="flex gap-2"><Button type="submit">Tìm kiếm</Button><Button type="button" variant="outline" onClick={() => { setPage(1); setDraft({ keyword: "", status: "" }); setSearch({ keyword: "", status: "" }); }}>Xóa lọc</Button></div>
      </form>
      {history && !result.loading && <><ExplorerTable headers={["Booking", "Xe", "Khách / Chủ xe", "Thời gian thuê", "Trạng thái", "Giá trị"]}>{history.items.map(row => <tr key={row.id} onClick={() => setSelectedBooking(row)} className="cursor-pointer hover:bg-surface-subtle"><td className={explorerCell}><button id={`report-booking-${row.id}`} className="rounded-sm font-semibold text-brand-600 underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500" onClick={() => setSelectedBooking(row)}>{row.bookingCode}</button><p className="mt-1 whitespace-nowrap text-xs text-text-secondary">{reportDateTime(row.createdAt)}</p></td><td className={explorerCell}>{row.vehicleName}</td><td className={explorerCell}><p>{row.customerName}</p><p className="mt-1 text-xs text-text-secondary">Chủ xe: {row.ownerName}</p></td><td className={`${explorerCell} whitespace-nowrap`}><p>{reportDateTime(row.startDate)}</p><p className="mt-1 text-xs text-text-secondary">→ {reportDateTime(row.endDate)}</p></td><td className={`${explorerCell} whitespace-nowrap`}>{reportLabels[row.status] ?? row.status}</td><td className={`${explorerCell} whitespace-nowrap`}>{moneyFormat.format(row.totalAmount)}</td></tr>)}{!history.items.length && <EmptyExplorerRow columns={6} />}</ExplorerTable><ExplorerPagination {...history} onPage={setPage} /></>}
    </SectionPanel>
  </div>;
}
