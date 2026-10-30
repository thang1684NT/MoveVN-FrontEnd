import type { CheckoutPaymentMethod } from "../types";
export default function CheckoutPaymentChoice({ value, onChange, disabled }: { value: CheckoutPaymentMethod | null; onChange: (value: CheckoutPaymentMethod) => void; disabled?: boolean }) {
  return <fieldset disabled={disabled} className="space-y-2 rounded border p-3 text-sm">
    <legend className="px-1 font-semibold">Thanh toán phụ thu</legend>
    <label className="flex items-center gap-2"><input type="radio" name="checkout-payment" checked={value === "Wallet"} onChange={() => onChange("Wallet")} />Qua ví MoveVN trên web/app</label>
    <label className="flex items-center gap-2"><input type="radio" name="checkout-payment" checked={value === "External"} onChange={() => onChange("External")} />Trả trực tiếp cho chủ xe (tiền mặt/chuyển khoản riêng)</label>
    <p className="text-xs text-text-secondary">{!value ? "Bạn cần chọn cách thanh toán phụ thu trước khi xác nhận biên bản. Chưa chọn thì chưa thu tiền." : value === "Wallet" ? "Phụ thu được thu từ ví sau khi bạn đồng ý. Nếu thiếu tiền, nạp thêm rồi thanh toán khoản còn lại." : "Không trừ ví MoveVN. Khoản phí chỉ ghi nhận đã thanh toán sau khi chủ xe xác nhận đã nhận đủ tiền."}</p>
  </fieldset>;
}
