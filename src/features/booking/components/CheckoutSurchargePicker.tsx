import type { BookingResponse, CheckoutSurchargeSelection } from "../types";
import { selectableSurcharges, surchargeAmount, surchargeUnit } from "../checkoutSurcharges";
export default function CheckoutSurchargePicker({ booking, value, onChange, disabled = false }: {
  booking: BookingResponse; value: CheckoutSurchargeSelection[]; onChange: (value: CheckoutSurchargeSelection[]) => void; disabled?: boolean;
}) {
  const terms = selectableSurcharges(booking);
  const update = (id: number, patch: Partial<CheckoutSurchargeSelection>) => onChange(value.map(s => s.termId === id ? { ...s, ...patch } : s));
  return <fieldset disabled={disabled} className="space-y-3 rounded border p-3">
    <legend className="px-1 font-semibold">Phụ thu phát sinh khi trả xe</legend>
    <p className="text-xs text-text-muted">Chọn khoản thực tế phát sinh theo điều khoản đã chốt. Trả trễ và vượt km được tính tự động; khách kiểm tra rồi đồng ý trước khi thu.</p>
    {!terms.length && <p className="text-sm text-text-muted">Booking chưa lưu điều khoản vệ sinh, khử mùi hoặc phụ thu riêng.</p>}
    {terms.map(term => {
      const selected = value.find(s => s.termId === term.id);
      return <div key={term.id} className="space-y-2">
        <label className="flex items-start gap-2"><input type="checkbox" checked={!!selected} onChange={e => onChange(e.target.checked ? [...value, { termId: term.id, quantity: 1, note: "" }] : value.filter(s => s.termId !== term.id))} /><span>{term.name} · {term.unitPrice.toLocaleString("vi-VN")}đ/{surchargeUnit(term.calculationMethod)}{term.maxAmount != null ? ` · tối đa ${term.maxAmount.toLocaleString("vi-VN")}đ` : ""}</span></label>
        {selected && <div className="ml-5 space-y-2">
          <label className="block">Số lượng ({surchargeUnit(term.calculationMethod)})<input aria-label={`Số lượng ${term.name}`} type="number" min={term.calculationMethod === "Fixed" ? "1" : "0.01"} step={term.calculationMethod === "Fixed" ? "1" : "0.01"} value={Number.isFinite(selected.quantity) ? selected.quantity : ""} onChange={e => update(term.id, { quantity: e.target.value === "" ? NaN : Number(e.target.value) })} className="block w-full rounded border p-2" /></label>
          <label className="block">Lý do phát sinh (bắt buộc)<textarea aria-label={`Lý do ${term.name}`} required maxLength={1000} value={selected.note} onChange={e => update(term.id, { note: e.target.value })} className="block w-full rounded border p-2" /></label>
          <p className="font-semibold">Tạm tính {term.name}: {Number.isFinite(selected.quantity) && selected.quantity > 0 ? surchargeAmount(term, selected.quantity).toLocaleString("vi-VN") : "—"}đ</p>
        </div>}
      </div>;
    })}
  </fieldset>;
}
