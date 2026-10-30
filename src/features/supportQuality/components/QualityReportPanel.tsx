import { useCallback, useMemo, useState } from "react";
import { BarChart3, Clock3, RefreshCw, Star, Target } from "lucide-react";
import Button from "@/components/common/Button";
import SectionPanel from "@/components/dashboard/SectionPanel";
import { EmptyExplorerRow, ExplorerState, ExplorerTable, ExplorerPagination, explorerCell as cell, explorerControl as control } from "@/features/reporting/components/ExplorerCommon";
import { supportTicketPriorityLabels } from "@/features/supportTickets/supportTicketConstants";
import { getQualityReport, getQualityStaff } from "../api";
import { useQualityLoad } from "../useQualityLoad";
import type { QualityQuery, QualityReport } from "../types";
import { qualityDuration, qualityNumber, qualityTimestamp } from "../format";

function todayInVietnam(offset = 0) {
  return new Date(Date.now() + 7 * 3600000 + offset * 86400000).toISOString().slice(0, 10);
}
function QualityChart({ trend }: { trend: QualityReport["trend"] }) {
  const [hovered, setHovered] = useState<number | null>(null);
  const [focused, setFocused] = useState<number | null>(null);
  const active = focused ?? hovered;
  const buckets = useMemo(() => {
    const size = trend.length > 31 ? 7 : 1;
    return Array.from({ length: Math.ceil(trend.length / size) }, (_, index) => {
      const rows = trend.slice(index * size, (index + 1) * size);
      return { label: rows[0].date + (rows.length > 1 ? ` – ${rows[rows.length - 1].date}` : ""), started: rows.reduce((sum, x) => sum + x.started, 0), resolved: rows.reduce((sum, x) => sum + x.resolved, 0), late: rows.reduce((sum, x) => sum + x.lateResolved, 0) };
    });
  }, [trend]);
  const maximum = Math.max(2, ...buckets.map(x => Math.max(x.started, x.resolved)));
  const step = 720 / Math.max(1, buckets.length);
  const selected = active == null ? null : buckets[active];
  return <div className="space-y-3">
    <div className="flex flex-wrap gap-4 text-xs text-text-secondary"><span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-violet-500" />Bắt đầu đợt xử lý</span><span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />Đã giải quyết</span></div>
    <div className="rounded-md bg-surface-subtle p-3" onMouseLeave={() => setHovered(null)}>
      <svg viewBox="0 0 780 240" className="w-full" aria-label="Biểu đồ đợt xử lý bắt đầu và đã giải quyết" role="group">
        {[0, 0.5, 1].map(fraction => <g key={fraction}><line x1="45" x2="765" y1={200 - fraction * 170} y2={200 - fraction * 170} stroke="currentColor" className="text-ui-border" /><text x="35" y={204 - fraction * 170} textAnchor="end" fontSize="11" fill="currentColor" className="text-text-secondary">{Math.ceil(maximum * fraction)}</text></g>)}
        {buckets.map((bucket, index) => <g key={bucket.label} tabIndex={0} role="img" aria-label={`${bucket.label}: bắt đầu ${bucket.started}, giải quyết ${bucket.resolved}, giải quyết trễ ${bucket.late}`} onMouseEnter={() => setHovered(index)} onClick={() => setHovered(index)} onFocus={() => setFocused(index)} onBlur={() => setFocused(null)} className="outline-none">
          <rect x={45 + index * step} y="20" width={step} height="190" fill="transparent" />
          <rect x={45 + index * step + step * .12} y={200 - bucket.started / maximum * 170} width={Math.max(1, step * .32)} height={bucket.started / maximum * 170} rx="2" fill="#8b5cf6" opacity={active == null || active === index ? 1 : .5} />
          <rect x={45 + index * step + step * .51} y={200 - bucket.resolved / maximum * 170} width={Math.max(1, step * .32)} height={bucket.resolved / maximum * 170} rx="2" fill="#10b981" opacity={active == null || active === index ? 1 : .5} />
          {(index === 0 || index === buckets.length - 1 || index % Math.max(1, Math.ceil(buckets.length / 6)) === 0) && <text x={45 + (index + .5) * step} y="226" textAnchor="middle" fontSize="10" fill="currentColor" className="text-text-secondary">{bucket.label.slice(5, 10).split("-").reverse().join("/")}</text>}
        </g>)}
      </svg>
      <div aria-live="polite" className="h-24 overflow-y-auto rounded-md sm:h-16 bg-surface-card px-3 py-2 text-xs leading-5 text-text-secondary">{selected ? <><strong className="text-text-primary">{selected.label}</strong> · Bắt đầu <strong>{selected.started}</strong> · Giải quyết <strong>{selected.resolved}</strong> · Trong đó trễ <strong>{selected.late}</strong></> : "Di chuột, chạm hoặc dùng phím Tab vào cột để xem số liệu. Kỳ trên 31 ngày được gộp theo nhóm 7 ngày."}</div>
    </div>
  </div>;
}
export default function QualityReportPanel({ admin }: { admin: boolean }) {
  const [draft, setDraft] = useState<QualityQuery>({ fromDate: todayInVietnam(-29), toDate: todayInVietnam() });
  const [query, setQuery] = useState(draft);
  const [validation, setValidation] = useState<string | null>(null);
  const [staffPage, setStaffPage] = useState(1);
  const loader = useCallback((signal: AbortSignal) => getQualityReport(query, signal), [query]);
  const { data, loading, error, reload } = useQualityLoad(loader);
  const staffLoader = useCallback((signal: AbortSignal) => getQualityStaff(signal), []);
  const staff = useQualityLoad(staffLoader);
  const summary = data?.summary;
  const visibleStaffPage = Math.min(staffPage, Math.max(1, Math.ceil((data?.staff.length || 0) / 10)));
  return <div className="space-y-5">
    <SectionPanel title="Kỳ báo cáo hiệu suất" description="Chọn các đợt xử lý bắt đầu trong kỳ. Một ticket được mở lại sẽ có thêm một đợt riêng." action={<Button variant="outline" size="sm" disabled={loading} onClick={reload}><RefreshCw className="h-4 w-4" />Làm mới</Button>}>
      <form onSubmit={event => { event.preventDefault(); const start = new Date(draft.fromDate!), end = new Date(draft.toDate!); if (end < start || (end.getTime() - start.getTime()) / 86400000 > 365) { setValidation("Khoảng ngày tối đa 366 ngày; ngày kết thúc không trước ngày bắt đầu."); return; } setValidation(null); setQuery({ ...draft }); }} className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <label className="text-xs font-medium text-text-secondary">Từ ngày<input type="date" required value={draft.fromDate} className={`${control} mt-1`} onChange={event => setDraft(x => ({ ...x, fromDate: event.target.value }))} /></label>
        <label className="text-xs font-medium text-text-secondary">Đến ngày<input type="date" required min={draft.fromDate} value={draft.toDate} className={`${control} mt-1`} onChange={event => setDraft(x => ({ ...x, toDate: event.target.value }))} /></label>
        <label className="text-xs font-medium text-text-secondary">Mức ưu tiên<select aria-label="Mức ưu tiên" value={draft.priority || ""} className={`${control} mt-1`} onChange={event => setDraft(x => ({ ...x, priority: event.target.value || undefined }))}><option value="">Tất cả</option>{Object.entries(supportTicketPriorityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        {admin ? <label className="text-xs font-medium text-text-secondary">Nhân viên<select aria-label="Nhân viên" value={draft.staffId || ""} className={`${control} mt-1`} onChange={event => setDraft(x => ({ ...x, staffId: event.target.value ? Number(event.target.value) : undefined }))}><option value="">Toàn bộ đội ngũ</option>{staff.data?.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}</select></label> : <p className="text-xs leading-5 text-text-secondary">Chỉ thống kê phần công việc và đánh giá liên quan đến bạn.</p>}
        <Button type="submit">Áp dụng bộ lọc</Button>
      </form>
      {validation && <p role="alert" className="mt-3 text-sm text-rose-600">{validation}</p>}
      {admin && staff.error && <p role="alert" className="mt-3 text-xs text-rose-600">Chưa tải được danh sách nhân viên. <button type="button" onClick={staff.reload} className="underline">Thử lại</button></p>}
    </SectionPanel>
    <ExplorerState loading={loading && !data} error={error} retry={reload} />
    {data && summary && !error && <>
      <p className="text-xs text-text-secondary">Kỳ đang xem: <strong>{data.fromDate} – {data.toDate}</strong> · Cập nhật {qualityTimestamp(data.generatedAt)}</p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[
        { label: "Đợt xử lý trong kỳ", value: qualityNumber(summary.cycles), note: `${summary.open} còn mở · ${summary.overdue} quá hạn · ${summary.dueSoon} sắp đến hạn`, icon: BarChart3 },
        { label: "Phản hồi đúng hạn", value: qualityNumber(summary.responseMetPercent, "%"), note: `Đã phản hồi ${summary.responses} đợt · TB ${qualityDuration(summary.averageResponseMinutes)}`, icon: Target },
        { label: "Giải quyết đúng hạn", value: qualityNumber(summary.resolutionMetPercent, "%"), note: `Đã giải quyết ${summary.resolutions} đợt · TB ${qualityDuration(summary.averageResolutionMinutes)}`, icon: Clock3 },
        { label: "Hài lòng khách hàng", value: qualityNumber(summary.averageRating, "/5"), note: `${summary.ratings} lượt đánh giá thuộc các đợt trong kỳ`, icon: Star },
      ].map(metric => <div key={metric.label} className="ops-card rounded-md border border-ui-border bg-surface-card p-5 shadow-sm"><div className="flex items-center justify-between gap-2"><p className="text-xs font-semibold uppercase tracking-wide text-text-secondary">{metric.label}</p><metric.icon className="h-5 w-5 text-brand-600" /></div><p className="mt-4 text-3xl font-bold tabular-nums text-text-primary">{metric.value}</p><p className="mt-2 text-xs leading-5 text-text-secondary">{metric.note}</p></div>)}</div>
      <SectionPanel title="Diễn biến xử lý" description="Ngày bắt đầu và ngày giải quyết của các đợt thuộc kỳ đã chọn. Đợt giải quyết ngoài kỳ vẫn tính trong chỉ số tổng hợp, nhưng không xuất hiện trên cột ngày trong kỳ."><QualityChart trend={data.trend} /></SectionPanel>
      <SectionPanel title={admin ? "Hiệu suất theo nhân viên" : "Kết quả công việc của bạn"} description="Phản hồi ghi cho người trả lời đầu tiên; giải quyết và đánh giá ghi cho người kết thúc đợt xử lý.">
        <ExplorerTable headers={["Nhân viên", "Còn mở", "Phản hồi / đúng hạn", "Giải quyết / đúng hạn", "Thời gian trung bình", "Đánh giá"]}>{data.staff.slice((visibleStaffPage - 1) * 10, visibleStaffPage * 10).map(person => <tr key={person.id}><td className={cell}><strong>{person.name}</strong></td><td className={cell}>{person.assignedOpen}</td><td className={cell}>{person.responses} đợt<p className="mt-1 text-xs text-text-secondary">{qualityNumber(person.responseMetPercent, "%")}</p></td><td className={cell}>{person.resolutions} đợt<p className="mt-1 text-xs text-text-secondary">{qualityNumber(person.resolutionMetPercent, "%")}</p></td><td className={cell}><p>Phản hồi: {qualityDuration(person.averageResponseMinutes)}</p><p className="mt-1 text-xs text-text-secondary">Giải quyết: {qualityDuration(person.averageResolutionMinutes)}</p></td><td className={cell}>{qualityNumber(person.averageRating, "/5")}<p className="mt-1 text-xs text-text-secondary">{person.ratings} lượt</p></td></tr>)}{!data.staff.length && <EmptyExplorerRow columns={6} />}</ExplorerTable><ExplorerPagination page={visibleStaffPage} pageSize={10} totalCount={data.staff.length} onPage={setStaffPage} />
      </SectionPanel>
      <details className="ops-card rounded-md border border-ui-border bg-surface-card p-4 text-sm text-text-secondary"><summary className="cursor-pointer font-semibold text-text-primary">Cách tính và phạm vi dữ liệu</summary><div className="mt-3 space-y-2 leading-6"><p>Tỷ lệ đúng hạn = số đợt đạt hạn / số đợt đã có kết quả hoặc đã quá hạn. Đợt đang chờ và còn hạn chưa đưa vào mẫu số. Ticket kết thúc mà chưa có phản hồi của nhân viên được tính là không đạt hạn phản hồi.</p><p>Thời gian trung bình chỉ tính các đợt đã có phản hồi / đã giải quyết. Dấu “—” nghĩa là chưa có dữ liệu để tính.</p><p>{summary.untrackedTickets} ticket tạo trong kỳ chưa có dữ liệu thời hạn. Những ticket này không được suy đoán kết quả để đưa vào tỷ lệ; đánh giá của ticket cũ vẫn xem được trong chi tiết ticket.</p><p>AI, tin nhắn của khách hàng và việc nhận ticket không được tính là phản hồi đầu tiên. Mở lại ticket tạo đợt mới và giữ lịch sử đợt cũ.</p></div></details>
    </>}
  </div>;
}
