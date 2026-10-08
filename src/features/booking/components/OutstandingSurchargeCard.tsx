import type { BookingResponse } from "../types";

export default function OutstandingSurchargeCard({ booking }: { booking: BookingResponse }) {
  const amount = booking.outstandingSurchargeAmount ?? 0;
  if (amount <= 0) return null;
  return <div role="status" className="space-y-2 rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
    <p className="font-semibold">{booking.status === "Completed" ? "Chuyến đi hoàn tất — còn phụ phí chưa thanh toán" : "Còn phụ phí chưa thanh toán"}</p>
    <p>Số tiền còn nợ: {amount.toLocaleString("vi-VN")}đ.</p>
    <p>Khoản này chưa được thu. Nạp đủ ví hoặc liên hệ hỗ trợ để xử lý. Trạng thái hoàn tất chuyến đi không xác nhận đã trả đủ phụ phí.</p>
  </div>;
}
