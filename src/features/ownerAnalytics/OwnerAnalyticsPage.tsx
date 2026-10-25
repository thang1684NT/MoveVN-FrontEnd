import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import axios from "axios";
import { Activity, ArrowDownToLine, ArrowLeft, ArrowRight, BarChart3, CalendarCheck, CarFront, CircleHelp, Coins, Plus, RefreshCw, ShieldCheck, Star, TrendingUp, XCircle, type LucideIcon } from "lucide-react";
import Button from "@/components/common/Button";
import OperationsHero from "@/components/operations/OperationsHero";
import SectionPanel from "@/components/dashboard/SectionPanel";
import StatCard from "@/components/dashboard/StatCard";
import { BookingPagination } from "@/features/booking/components/BookingListControls";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { getOwnerAnalytics, getOwnerWorkbook } from "./service";
import { comparison, datePreset, defaultFilters, money, number, percent, presetLabels, shortDate, validateDates, vietnamToday, type AnalyticsFilters, type OwnerAnalytics, type VehicleAnalytics } from "./types";
import OwnerTrendChart from "./OwnerTrendChart";

const panel = "rounded-2xl border border-ui-border bg-surface-card p-5 shadow-sm";
const field = "mt-2 w-full min-w-0 rounded-xl border border-ui-border bg-surface-card px-3 py-2.5 text-sm focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-500/10 dark:border-ui-border dark:bg-surface-base";
const message = (e: unknown) => axios.isAxiosError(e) ? String(e.response?.data?.message || "Không kết nối được máy chủ. Vui lòng thử lại.") : e instanceof Error ? e.message : "Chưa thể thực hiện thao tác.";

export default function OwnerAnalyticsPage() {
  const userId = useAuthStore(s => s.user?.userId);
  return <OwnerAnalyticsContent key={userId} />;
}

function OwnerAnalyticsContent() {
  const [params, setParams] = useSearchParams();
  const defaults = useMemo(defaultFilters, []);
  const filters: AnalyticsFilters = useMemo(() => ({ fromDate: params.get("fromDate") ?? defaults.fromDate, toDate: params.get("toDate") ?? defaults.toDate,
    granularity: (params.get("granularity") ?? defaults.granularity) as AnalyticsFilters["granularity"], vehicleId: params.get("vehicleId") ? Number(params.get("vehicleId")) : undefined,
    sort: (params.get("sort") ?? "income") as AnalyticsFilters["sort"], page: Math.max(1, Number(params.get("page")) || 1), pageSize: 10 }), [params, defaults]);
  const [draft, setDraft] = useState(filters);
  const [data, setData] = useState<OwnerAnalytics | null>(null);
  const [loading, setLoading] = useState(true); const [error, setError] = useState(""); const [formError, setFormError] = useState("");
  const [reload, setReload] = useState(0); const [exporting, setExporting] = useState(false); const [exportError, setExportError] = useState("");
  useEffect(() => { setDraft(filters); setFormError(""); setExportError(""); }, [filters]);
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setData(null); setError("");
    getOwnerAnalytics(filters, controller.signal).then(result => { if (!controller.signal.aborted) setData(result); }).catch(e => { if (!controller.signal.aborted) setError(message(e)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [filters, reload]);
  function update(values: Partial<AnalyticsFilters>) {
    const next = { ...filters, ...values }; const query = new URLSearchParams();
    query.set("fromDate", next.fromDate); query.set("toDate", next.toDate); query.set("granularity", next.granularity); query.set("sort", next.sort);
    if (next.vehicleId) query.set("vehicleId", String(next.vehicleId));
    if (next.page > 1) query.set("page", String(next.page));
    setParams(query);
  }
  function apply(e: FormEvent) {
    e.preventDefault(); const issue = validateDates(draft.fromDate, draft.toDate); setFormError(issue);
    if (!issue) update({ ...draft, page: 1 });
  }
  async function download() {
    if (exporting || !data) return; setExporting(true); setExportError("");
    try {
      const bytes = await getOwnerWorkbook(filters); const url = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
      const link = document.createElement("a"); link.href = url; link.download = `movevn-chu-xe-${filters.fromDate}-${filters.toDate}.xlsx`;
      document.body.appendChild(link); link.click(); link.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) { setExportError(message(e)); } finally { setExporting(false); }
  }
  const selectedVehicle = data?.vehicleOptions.find(v => v.vehicleId === filters.vehicleId);
  return <div className="mx-auto w-full min-w-0 max-w-7xl space-y-6 text-text-primary dark:text-text-primary">
    <OperationsHero eyebrow="Góc nhìn chủ xe" footer={false}><div className="relative flex flex-wrap items-start justify-between gap-4"><div><h1 className="ui-page-heading">Thống kê hiệu quả đội xe</h1><p className="mt-3 max-w-xl text-sm leading-6 text-text-secondary dark:text-text-secondary">Biết xe nào được đặt nhiều, xe nào mang lại thu nhập và đâu là cơ hội cải thiện.</p></div><div className="flex flex-wrap gap-2"><Button variant="secondary" disabled={loading} onClick={() => setReload(x => x + 1)} aria-label="Làm mới thống kê"><RefreshCw size={16} className={loading ? "animate-spin" : ""} />Làm mới</Button><Button disabled={!data || loading} isLoading={exporting} onClick={() => { void download(); }}><ArrowDownToLine size={16} />Xuất Excel</Button></div></div><div className="relative mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-brand-100 pt-4 text-xs text-text-muted dark:border-ui-border dark:text-text-muted"><span className="inline-flex items-center gap-1.5"><ShieldCheck size={14} />Chỉ dữ liệu của bạn</span><span>Giờ Việt Nam · UTC+7</span><Link to="/owner/vehicles/add" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-brand-200 bg-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-700 transition hover:border-brand-300 hover:bg-brand-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-300 dark:hover:bg-brand-500/20 dark:focus-visible:ring-offset-surface-elevated"><Plus size={18} />Thêm xe</Link><Link to="/owner/bookings" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-brand-200 bg-surface-card px-4 py-2.5 text-sm font-semibold text-brand-700 transition hover:border-brand-300 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 dark:border-brand-500/30 dark:bg-surface-elevated dark:text-brand-300 dark:hover:bg-brand-500/10 dark:focus-visible:ring-offset-surface-elevated">Quản lý đơn thuê<ArrowRight size={18} /></Link></div></OperationsHero>

    <SectionPanel title="Kỳ thống kê" action={<div className="flex flex-wrap gap-1.5">{presetLabels.map(p => { const dates = datePreset(p.key); const active = dates.fromDate === filters.fromDate && dates.toDate === filters.toDate; return <button key={p.key} type="button" aria-pressed={active} onClick={() => update({ ...dates, page: 1 })} className={"rounded-lg px-3 py-1.5 text-xs font-medium transition " + (active ? "bg-brand-600 text-white" : "bg-surface-base text-text-muted hover:bg-brand-50 dark:bg-surface-elevated dark:text-text-secondary")}>{p.label}</button>; })}</div>}>
      <form onSubmit={apply} className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_1.4fr_auto]">
        <label className="min-w-0 text-xs text-text-muted dark:text-text-secondary">Từ ngày<input aria-label="Từ ngày" type="date" required min="2000-01-01" max={vietnamToday()} className={field} value={draft.fromDate} onChange={e => setDraft(d => ({ ...d, fromDate: e.target.value }))} /></label>
        <label className="min-w-0 text-xs text-text-muted dark:text-text-secondary">Đến ngày<input aria-label="Đến ngày" type="date" required min="2000-01-01" max={vietnamToday()} className={field} value={draft.toDate} onChange={e => setDraft(d => ({ ...d, toDate: e.target.value }))} /></label>
        <label className="min-w-0 text-xs text-text-muted dark:text-text-secondary">Nhóm biểu đồ<select aria-label="Nhóm biểu đồ" className={field} value={draft.granularity} onChange={e => setDraft(d => ({ ...d, granularity: e.target.value as AnalyticsFilters["granularity"] }))}><option value="day">Theo ngày</option><option value="week">Theo tuần</option><option value="month">Theo tháng</option></select></label>
        <label className="min-w-0 text-xs text-text-muted dark:text-text-secondary">Xe thống kê<select aria-label="Xe thống kê" className={field} value={draft.vehicleId ?? ""} onChange={e => setDraft(d => ({ ...d, vehicleId: e.target.value ? Number(e.target.value) : undefined }))}><option value="">Toàn bộ đội xe</option>{data?.vehicleOptions.map(v => <option key={v.vehicleId} value={v.vehicleId}>{v.licensePlate} · {v.name}</option>)}</select></label>
        <Button type="submit" className="!min-h-11">Áp dụng</Button>
      </form>{formError && <p role="alert" className="mt-3 text-sm text-rose-600 dark:text-rose-300">{formError}</p>}
    </SectionPanel>
    {exportError && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{exportError}</p>}
    {loading && <div role="status" className={panel}><p className="text-sm text-text-muted dark:text-text-muted">Đang tổng hợp thống kê…</p><div aria-hidden="true" className="mt-5 grid animate-pulse gap-4 sm:grid-cols-3">{[1, 2, 3].map(i => <div key={i} className="h-24 rounded-xl bg-surface-subtle dark:bg-surface-elevated" />)}</div></div>}
    {error && <div role="alert" className={panel + " flex flex-wrap items-center justify-between gap-3 text-sm text-rose-600 dark:text-rose-300"}><p>{error}</p><div className="flex gap-2"><Button variant="secondary" onClick={() => setReload(x => x + 1)}>Thử lại</Button><Button variant="secondary" onClick={() => setParams({})}>Xóa bộ lọc</Button></div></div>}
    {data && <>
      <section aria-label="Phạm vi thống kê" className="overflow-hidden rounded-2xl border border-ui-border bg-surface-card shadow-sm dark:border-brand-500/20 dark:bg-surface-elevated">
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300"><CarFront size={23} aria-hidden="true" /></span>
            <div className="min-w-0"><p className="text-xs font-medium text-text-muted dark:text-text-muted">{selectedVehicle ? "Đang xem thống kê riêng" : "Đang xem thống kê tổng hợp"}</p>
              <h2 className="mt-1 break-words text-base font-semibold">{selectedVehicle ? selectedVehicle.name : "Toàn bộ đội xe"}</h2>
              {selectedVehicle && <span className="mt-2 inline-flex max-w-full break-all rounded-md border border-brand-100 bg-brand-50 px-2.5 py-1 text-xs font-semibold tracking-wide text-brand-700 dark:border-brand-500/20 dark:bg-brand-500/10 dark:text-brand-300">{selectedVehicle.licensePlate}</span>}
            </div>
          </div>
          {filters.vehicleId && <button type="button" onClick={() => update({ vehicleId: undefined, page: 1 })} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-brand-200 bg-surface-card px-4 py-2.5 text-sm font-semibold text-brand-700 transition hover:border-brand-300 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-300 dark:hover:bg-brand-500/20 dark:focus-visible:ring-offset-surface-elevated"><ArrowLeft size={18} aria-hidden="true" />Xem lại toàn bộ đội xe</button>}
        </div>
        <dl className="grid border-t border-brand-100 sm:grid-cols-2 dark:border-brand-500/20">
          <div className="flex items-start gap-3 bg-brand-50/50 px-5 py-4 dark:bg-brand-500/5"><CalendarCheck size={18} className="mt-0.5 shrink-0 text-brand-500 dark:text-brand-300" aria-hidden="true" /><div className="min-w-0"><dt className="text-xs font-medium text-brand-600 dark:text-brand-300">Kỳ đang xem</dt><dd className="mt-1 text-sm font-semibold tabular-nums text-text-primary dark:text-text-primary">{shortDate(data.period.fromDate)} – {shortDate(data.period.toDate)}</dd></div></div>
          <div className="flex items-start gap-3 border-t border-brand-100 bg-surface-base/60 px-5 py-4 sm:border-l sm:border-t-0 sm:px-6 dark:border-brand-500/20 dark:bg-surface-card/[0.02]"><CalendarCheck size={18} className="mt-0.5 shrink-0 text-text-muted dark:text-text-muted" aria-hidden="true" /><div className="min-w-0"><dt className="text-xs font-medium text-text-muted dark:text-text-muted">So sánh với kỳ trước</dt><dd className="mt-1 text-sm font-medium tabular-nums text-text-secondary dark:text-text-secondary">{shortDate(data.comparisonPeriod.fromDate)} – {shortDate(data.comparisonPeriod.toDate)}</dd></div></div>
        </dl>
      </section>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Metric icon={Coins} title="Thu nhập qua ví" value={money(data.summary.walletIncome)} comparisonText={comparison(data.summary.walletIncome, data.previousSummary.walletIncome)} detail="Giao dịch đã ghi nhận, không phải lợi nhuận" highlight />
        <Metric icon={CalendarCheck} title="Đơn hợp lệ" value={number(data.summary.confirmedBookings)} comparisonText={comparison(data.summary.confirmedBookings, data.previousSummary.confirmedBookings)} detail={`${data.summary.bookingsCreated} yêu cầu mới trong kỳ`} />
        <Metric icon={Activity} title="Chuyến hoàn tất" value={number(data.summary.completedTrips)} comparisonText={comparison(data.summary.completedTrips, data.previousSummary.completedTrips)} detail="Theo thời điểm hoàn tất chuyến" />
        <Metric icon={BarChart3} title="Ngày có lịch thuê" value={percent(data.summary.utilizationRate)} comparisonText={`${data.summary.bookedDays} / ${data.summary.fleetDays} ngày đội xe`} detail="Mỗi xe chỉ tính một lần trong mỗi ngày" />
        <Metric icon={XCircle} title="Tỷ lệ hủy" value={percent(data.summary.cancellationRate)} comparisonText={`${data.summary.cancelledBookings} hủy · ${data.summary.rejectedBookings} từ chối`} detail="Trên các yêu cầu được tạo trong kỳ" />
        <Metric icon={Star} title="Đánh giá xe" value={data.summary.averageRating === null ? "Chưa có" : number(data.summary.averageRating) + " / 5"} comparisonText={`${data.summary.reviewCount} đánh giá công khai trong kỳ`} detail="Chỉ đánh giá của khách thuê xe tương ứng" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[
        ["Giá trị chuyến hoàn tất", data.summary.completedTripValue], ["Thu nhập booking", data.summary.bookingEarnings], ["Tài trợ voucher đã nhận", data.summary.sponsorIncome], ["Điều chỉnh thu nhập", data.summary.incomeReversals],
      ].map(([label, value]) => <div key={label} className="rounded-xl border border-ui-border bg-surface-base/50 p-4 dark:border-ui-border dark:bg-surface-card/[0.02]"><p className="text-xs text-text-muted dark:text-text-muted">{label}</p><p className="mt-2 break-words text-base font-bold tabular-nums">{money(Number(value))}</p></div>)}</div>
      <OwnerTrendChart points={data.trend} />
      <div className="grid gap-6 xl:grid-cols-2"><Ranking title="Xe được đặt nhiều nhất" description="Xếp theo đơn hợp lệ thuộc nhóm yêu cầu mới trong kỳ." items={data.topBookedVehicles} metric="bookings" onSelect={id => update({ vehicleId: id, page: 1 })} /><Ranking title="Xe có thu nhập cao nhất" description="Xếp theo thu nhập thực ghi nhận qua ví trong kỳ." items={data.topIncomeVehicles} metric="income" onSelect={id => update({ vehicleId: id, page: 1 })} /></div>
      <SectionPanel title="Hiệu quả từng xe" description={`${data.vehicles.totalCount} xe · Bao gồm xe chưa phát sinh đơn.`} action={<select aria-label="Sắp xếp xe" value={filters.sort} onChange={e => update({ sort: e.target.value as AnalyticsFilters["sort"], page: 1 })} className="max-w-full rounded-xl border border-ui-border bg-surface-card px-3 py-2 text-xs dark:border-ui-border dark:bg-surface-base"><option value="income">Thu nhập cao nhất</option><option value="bookings">Được đặt nhiều nhất</option><option value="utilization">Tỷ lệ lịch thuê cao nhất</option></select>}>
        {data.vehicles.items.length === 0 ? <div className="py-10 text-center"><CarFront size={36} className="mx-auto mb-4 text-brand-400" /><p className="text-sm text-text-muted dark:text-text-muted">Không có xe trong trang hoặc khoảng thời gian này.</p><Link to="/owner/vehicles/add" className="mt-3 inline-flex text-sm font-semibold text-brand-600 dark:text-brand-300">Thêm xe của bạn<ArrowRight size={16} /></Link></div> : <>
          <div className="mt-5 hidden overflow-x-auto md:block"><table className="w-full text-left text-sm"><thead><tr className="border-b border-ui-border text-xs text-text-muted dark:border-ui-border">{["Xe", "Đơn hợp lệ", "Hoàn tất", "Thu nhập qua ví", "Ngày có lịch", "Đánh giá"].map(h => <th key={h} className={`whitespace-nowrap px-3 py-3 font-medium first:pl-0 ${h === "Thu nhập qua ví" ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead><tbody className="divide-y divide-ui-border dark:divide-ui-border">{data.vehicles.items.map(v => <tr key={v.vehicleId}><td className="min-w-44 py-4 pr-3"><Link to={`/owner/vehicles/${v.vehicleId}`} className="font-semibold hover:text-brand-600 dark:hover:text-brand-300">{v.name}</Link><p className="mt-1 text-xs text-text-muted">{v.licensePlate}</p></td><td className="px-3 py-4">{v.confirmedBookings}<span className="mt-1 block text-xs text-text-muted">{v.bookingsCreated} yêu cầu</span></td><td className="px-3 py-4">{v.completedTrips}</td><td className="whitespace-nowrap px-3 py-4 text-right font-semibold tabular-nums text-brand-700 dark:text-brand-300">{money(v.walletIncome)}</td><td className="px-3 py-4">{percent(v.utilizationRate)}<span className="mt-1 block text-xs text-text-muted">{v.bookedDays}/{v.fleetDays} ngày</span></td><td className="px-3 py-4">{v.averageRating === null ? "—" : number(v.averageRating) + " ★"}<span className="mt-1 block text-xs text-text-muted">{v.reviewCount} đánh giá</span></td></tr>)}</tbody></table></div>
          <div className="mt-4 space-y-3 md:hidden">{data.vehicles.items.map(v => <div key={v.vehicleId} className="rounded-xl border border-ui-border p-4 dark:border-ui-border"><Link to={`/owner/vehicles/${v.vehicleId}`} className="text-sm font-bold">{v.name}<span className="mt-1 block text-xs font-normal text-text-muted">{v.licensePlate}</span></Link><div className="mt-4 grid grid-cols-2 gap-3 text-xs"><div className="text-text-muted dark:text-text-muted">Thu nhập qua ví<strong className="mt-1 block text-brand-700 dark:text-brand-300">{money(v.walletIncome)}</strong></div><div className="text-text-muted dark:text-text-muted">Đơn hợp lệ<strong className="mt-1 block text-text-primary dark:text-text-primary">{v.confirmedBookings} / {v.bookingsCreated} yêu cầu</strong></div><div className="text-text-muted dark:text-text-muted">Lịch thuê<strong className="mt-1 block text-text-primary dark:text-text-primary">{v.bookedDays}/{v.fleetDays} ngày · {percent(v.utilizationRate)}</strong></div><div className="text-text-muted dark:text-text-muted">Đánh giá<strong className="mt-1 block text-text-primary dark:text-text-primary">{v.averageRating === null ? "Chưa có" : number(v.averageRating) + " / 5"}</strong></div></div></div>)}</div>
        </>}
        <div className="mt-5"><BookingPagination page={data.vehicles.page} totalPages={data.vehicles.totalPages} onPageChange={page => update({ page })} /></div>
      </SectionPanel>
      <div className="rounded-2xl border border-brand-100 bg-brand-50/40 p-5 text-sm leading-6 dark:border-brand-500/20 dark:bg-brand-500/5"><h2 className="mb-2 flex items-center gap-2 font-semibold text-brand-800 dark:text-brand-200"><TrendingUp size={17} />Gợi ý từ số liệu</h2><p className="text-text-secondary dark:text-text-secondary">{data.summary.vehicles === 0 ? "Bạn chưa có xe trong kỳ đã chọn. Thêm xe và hoàn tất duyệt đăng để bắt đầu nhận đơn." : data.summary.vehiclesWithoutBookings > 0 ? `${data.summary.vehiclesWithoutBookings}/${data.summary.vehicles} xe chưa có đơn hợp lệ được tạo trong kỳ. Bạn có thể xem lại lịch trống, giá thuê và nội dung tin đăng của các xe này.` : "Các xe đều có đơn hợp lệ được tạo trong kỳ. Theo dõi thêm thu nhập qua ví và tỷ lệ hủy để đánh giá hiệu quả từng xe."}</p>{data.summary.bookingsCreated >= 5 && data.summary.cancellationRate >= 30 && <p className="mt-2 text-amber-800 dark:text-amber-300">Tỷ lệ hủy từ 30% trên ít nhất 5 yêu cầu. Nên kiểm tra nguyên nhân hủy trước khi thay đổi giá hoặc lịch cho thuê.</p>}</div>
      {data.completedWithoutDateCount > 0 && <p className="rounded-xl bg-amber-50 p-4 text-xs leading-6 text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">Có {data.completedWithoutDateCount} chuyến hoàn tất của xe đã chọn thiếu thời điểm hoàn tất trong dữ liệu cũ. Chưa đưa các chuyến này vào thống kê theo ngày.</p>}
      <details className={panel}><summary className="cursor-pointer text-sm font-semibold marker:text-brand-500"><CircleHelp size={16} className="mr-2 inline text-brand-500" />Cách tính số liệu & lưu ý</summary><div className="mt-5 space-y-4">{data.definitions.map(d => <div key={d.key}><h3 className="text-sm font-semibold">{d.label}</h3><p className="mt-1 text-xs leading-6 text-text-muted dark:text-text-secondary">{d.description}</p></div>)}</div></details>
      <p className="text-right text-caption text-text-muted dark:text-text-muted">Cập nhật {new Date(data.generatedAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })} · Dữ liệu chỉ đọc</p>
    </>}
  </div>;
}

function Metric({ icon: Icon, title, value, comparisonText, detail, highlight = false }: { icon: LucideIcon; title: string; value: ReactNode; comparisonText: string; detail: string; highlight?: boolean }) {
  return <StatCard className={highlight ? "h-full !border-brand-200 dark:!border-brand-500/25" : "h-full"} label={title} icon={Icon} tone="brand" value={<span className={highlight ? "text-brand-700 dark:text-brand-300" : undefined}>{value}</span>} description={<><span className="block font-medium text-text-secondary">{comparisonText}</span><span className="mt-1 block leading-5">{detail}</span></>} />;
}

function Ranking({ title, description, items, metric, onSelect }: { title: string; description: string; items: VehicleAnalytics[]; metric: "income" | "bookings"; onSelect: (id: number) => void }) {
  const max = Math.max(1, ...items.map(v => metric === "income" ? v.walletIncome : v.confirmedBookings));
  return <SectionPanel title={title} description={description}>{items.length === 0 ? <p className="py-10 text-center text-sm text-text-muted">Chưa có dữ liệu để xếp hạng.</p> : <ol className="space-y-5">{items.map((v, i) => <li key={v.vehicleId}><button type="button" onClick={() => onSelect(v.vehicleId)} className="group flex w-full min-w-0 items-center gap-3 text-left"><span className={"flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold " + (i === 0 ? "bg-brand-600 text-white" : "bg-surface-subtle text-text-muted dark:bg-surface-elevated")}>{i + 1}</span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-start justify-between gap-2 text-sm"><div className="min-w-0"><span className="block break-words font-semibold group-hover:text-brand-600 dark:group-hover:text-brand-300">{v.name}</span><span className="mt-1 block text-xs text-text-muted">{v.licensePlate}</span></div><strong className="whitespace-nowrap text-brand-700 dark:text-brand-300">{metric === "income" ? money(v.walletIncome) : v.confirmedBookings + " đơn"}</strong></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-subtle dark:bg-surface-elevated"><div className="h-full rounded-full bg-[var(--chart-primary)]" style={{ width: `${Math.max(0, (metric === "income" ? v.walletIncome : v.confirmedBookings) / max * 100)}%` }} /></div></div></button></li>)}</ol>}<p className="mt-4 text-caption text-text-muted">Chọn xe để xem thống kê riêng.</p></SectionPanel>;
}
