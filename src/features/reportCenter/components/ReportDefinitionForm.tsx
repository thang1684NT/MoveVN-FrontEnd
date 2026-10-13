import { CalendarDays, Columns3, FileSpreadsheet, Save } from "lucide-react";
import Button from "@/components/common/Button";
import SectionPanel from "@/components/dashboard/SectionPanel";
import { explorerControl as control } from "@/features/reporting/components/ExplorerCommon";
import { bookingReportLabels, formatDate } from "@/features/reporting/reportUtils";
import { rangeLabels, resolveRange } from "../reportCenterUtils";
import type { ReportCatalog, ReportDefinition, ReportForm, ReportKindId, ReportRangeMode } from "../types";

export default function ReportDefinitionForm({ form, catalog, setForm, busy, editing, onCreate, onSave, onReset }: {
  form: ReportForm; catalog: ReportCatalog; setForm: (form: ReportForm) => void; busy: boolean; editing: boolean;
  onCreate: () => void; onSave: () => void; onReset: () => void;
}) {
  const definition = form.definition;
  const kind = catalog.kinds.find(x => x.id === definition.kind)!;
  const range = resolveRange(definition);
  function patch(values: Partial<ReportDefinition>) { setForm({ ...form, definition: { ...definition, ...values } }); }
  function changeKind(id: ReportKindId) {
    patch({ kind: id, keyword: "", status: "", onlyWithoutBookings: false, columns: catalog.kinds.find(x => x.id === id)?.columns.map(x => x.id) || [] });
  }
  return <SectionPanel title={editing ? "Chỉnh sửa mẫu báo cáo" : "Tạo báo cáo Excel"} description="Chọn dữ liệu cần xuất. File gồm thông tin bộ lọc, số liệu tổng hợp và các sheet phù hợp với loại báo cáo.">
    <form className="space-y-5" onSubmit={event => { event.preventDefault(); onCreate(); }}>
      <fieldset disabled={busy} className="space-y-5 disabled:opacity-70">
        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-2 text-sm font-medium"><span>Tên báo cáo</span><input className={control} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} maxLength={100} placeholder="Ví dụ: Booking hoàn tất tháng trước" required /></label>
          <label className="space-y-2 text-sm font-medium"><span>Loại báo cáo</span><select className={control} value={definition.kind} onChange={e => changeKind(e.target.value as ReportKindId)}>{catalog.kinds.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
          <label className="space-y-2 text-sm font-medium"><span>Kỳ báo cáo</span><select className={control} value={definition.rangeMode} onChange={e => patch({ rangeMode: e.target.value as ReportRangeMode, ...(e.target.value === "custom" ? { fromDate: range.fromDate, toDate: range.toDate } : { fromDate: null, toDate: null }) })}>{Object.entries(rangeLabels).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
          <label className="space-y-2 text-sm font-medium"><span>Nhóm dữ liệu</span><select className={control} value={definition.granularity} onChange={e => patch({ granularity: e.target.value as ReportDefinition["granularity"] })}><option value="day">Theo ngày</option><option value="week">Theo tuần</option><option value="month">Theo tháng</option></select></label>
          {definition.rangeMode === "custom" && <><label className="space-y-2 text-sm font-medium"><span>Từ ngày</span><input type="date" className={control} value={definition.fromDate || ""} onChange={e => patch({ fromDate: e.target.value })} required /></label><label className="space-y-2 text-sm font-medium"><span>Đến ngày</span><input type="date" className={control} value={definition.toDate || ""} onChange={e => patch({ toDate: e.target.value })} required /></label></>}
          {["bookings", "vehicles", "users"].includes(definition.kind) && <label className="space-y-2 text-sm font-medium"><span>Từ khóa</span><input className={control} value={definition.keyword || ""} onChange={e => patch({ keyword: e.target.value })} maxLength={100} placeholder={definition.kind === "bookings" ? "Mã booking, tên xe, khách thuê, chủ xe" : definition.kind === "vehicles" ? "Tên xe hoặc biển số" : "Họ tên người dùng"} /></label>}
          {definition.kind === "bookings" && <label className="space-y-2 text-sm font-medium"><span>Trạng thái booking</span><select className={control} value={definition.status || ""} onChange={e => patch({ status: e.target.value })}><option value="">Tất cả trạng thái</option>{["Pending", "Approved", "DepositPaid", "Confirmed", "InProgress", "Completed", "Cancelled", "Rejected"].map(status => <option key={status} value={status}>{bookingReportLabels[status] || status}</option>)}</select></label>}
        </div>
        {definition.kind === "vehicles" && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={definition.onlyWithoutBookings} onChange={e => patch({ onlyWithoutBookings: e.target.checked })} className="h-4 w-4 accent-violet-600" />Chỉ xuất xe chưa có booking trong kỳ</label>}
        <div className="flex items-start gap-3 rounded-lg border border-brand-100 bg-brand-50/60 p-4 text-sm dark:border-brand-900 dark:bg-brand-950/25"><CalendarDays className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" /><div><p className="font-medium">Kỳ hiện tại: {range.fromDate ? formatDate(range.fromDate) : "Chưa chọn"} – {range.toDate ? formatDate(range.toDate) : "Chưa chọn"}</p><p className="mt-1 text-xs leading-5 text-text-secondary">{definition.rangeMode === "custom" ? "Khoảng ngày cố định, phù hợp cho xuất một lần." : "Kỳ tương đối được tính lại khi tạo báo cáo. Có thể dùng mẫu này cho lịch tự động."}</p></div></div>
        {kind.columns.length > 0 && <div className="space-y-3 rounded-lg border border-ui-border p-4"><div className="flex flex-wrap items-center justify-between gap-2"><p className="flex items-center gap-2 text-sm font-semibold"><Columns3 className="h-4 w-4" />Cột dữ liệu · {definition.columns.length}/{kind.columns.length}</p><Button type="button" variant="ghost" size="sm" onClick={() => patch({ columns: kind.columns.map(x => x.id) })}>Chọn tất cả</Button></div><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{kind.columns.map(column => <label key={column.id} className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-violet-600" checked={definition.columns.includes(column.id)} onChange={e => patch({ columns: e.target.checked ? [...definition.columns, column.id] : definition.columns.filter(x => x !== column.id) })} />{column.label}</label>)}</div></div>}
        <div className="flex flex-wrap items-center gap-3 border-t border-ui-border pt-4"><Button type="submit" disabled={busy}><FileSpreadsheet className="h-4 w-4" />Tạo file Excel</Button><Button type="button" variant="secondary" disabled={busy} onClick={onSave}><Save className="h-4 w-4" />{editing ? "Cập nhật mẫu" : "Lưu thành mẫu"}</Button>{editing && <Button type="button" variant="ghost" onClick={onReset}>Tạo mẫu mới</Button>}</div>
      </fieldset>
    </form>
  </SectionPanel>;
}
