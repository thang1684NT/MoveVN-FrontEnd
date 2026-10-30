export type TrafficFineForm = {
  noticeNumber: string; issuingAuthority: string; licensePlate: string; violationAt: string;
  dueAt: string; amount: string; paymentMode: "CustomerPaysAuthority" | "ReimburseOwner"; ownerPaidAt: string;
};
export const emptyTrafficFineForm: TrafficFineForm = {
  noticeNumber: "", issuingAuthority: "", licensePlate: "", violationAt: "", dueAt: "", amount: "",
  paymentMode: "CustomerPaysAuthority", ownerPaidAt: "",
};
export default function TrafficFineCreateFields({ value, onChange, owner, receipts, onReceipts }: {
  value: TrafficFineForm; onChange: (v: TrafficFineForm) => void; owner: boolean; receipts: File[]; onReceipts: (files: File[]) => void;
}) {
  const field = (key: keyof TrafficFineForm, label: string, type = "text", maxLength?: number) => <label className="block text-sm">{label}
    <input required type={type} value={value[key]} maxLength={maxLength} min={type === "number" ? 1 : undefined} step={type === "number" ? 1 : undefined}
      onChange={e => onChange({ ...value, [key]: e.target.value })} className="mt-1 w-full rounded-md border border-ui-border-strong p-2" /></label>;
  return <fieldset className="space-y-3 rounded-md border border-sky-200 bg-sky-50/40 p-4"><legend className="px-2 font-semibold">Thông tin thông báo phạt nguội</legend>
    <div className="grid gap-3 sm:grid-cols-2">{field("noticeNumber", "Số thông báo / biên bản", "text", 100)}{field("issuingAuthority", "Đơn vị thông báo", "text", 200)}
      {field("licensePlate", "Biển số xe", "text", 32)}{field("amount", "Số tiền phạt (VND)", "number")}
      {field("violationAt", "Thời điểm vi phạm (giờ Việt Nam)", "datetime-local")}{field("dueAt", "Hạn xử lý theo thông báo", "date")}</div>
    <label className="block text-sm">Hình thức xử lý<select value={value.paymentMode} onChange={e => onChange({ ...value, paymentMode: e.target.value as TrafficFineForm["paymentMode"] })} className="mt-1 w-full rounded-md border border-ui-border-strong p-2">
      <option value="CustomerPaysAuthority">Khách tự nộp phạt cho cơ quan xử lý</option>{owner && <option value="ReimburseOwner">Khách hoàn trả khoản chủ xe đã nộp phạt</option>}</select></label>
    {value.paymentMode === "ReimburseOwner" && <>{field("ownerPaidAt", "Thời điểm chủ xe đã nộp phạt (giờ Việt Nam)", "datetime-local")}
      <label className="block text-sm">Biên lai chủ xe đã nộp đầy đủ tiền phạt (1–6 ảnh)<input required type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={e => onReceipts(Array.from(e.target.files ?? []))} className="mt-1 block w-full" /></label>
      <p className="text-xs text-text-muted">{receipts.length} ảnh đã chọn. Mỗi ảnh tối đa 5 MB.</p></>}
    <p className="text-sm text-text-secondary">Bắt buộc đính kèm ảnh thông báo phạt ở phần bằng chứng bên dưới. Hồ sơ chưa xác minh không xác định khách đã vi phạm hoặc đã thanh toán.</p>
  </fieldset>;
}
