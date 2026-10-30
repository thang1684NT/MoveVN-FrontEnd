import type { BookingResponse } from "../types";

export default function MileageFeePreview({ booking, initialKm, finalKm }: { booking: BookingResponse; initialKm?: number; finalKm: string }) {
  const term = booking.surchargeTerms.find(t => t.feeType === "ExcessMileage");
  if (!term) return <p className="text-xs text-text-muted">Đơn này không có điều khoản thu phí vượt km.</p>;
  const included = (term.includedKm ?? 0) * (term.allowanceScope === "PerDay" ? Math.max(booking.totalDays, 1) : 1);
  if (initialKm == null || !/^\d+$/.test(finalKm) || Number(finalKm) < initialKm)
    return <p className="text-sm text-amber-700">Cần số km nhận và trả xe hợp lệ để tính phí vượt km.</p>;
  const travelled = Number(finalKm) - initialKm;
  const excess = Math.max(travelled - included, 0);
  const fee = Math.round(Math.min(excess * term.unitPrice, term.maxAmount ?? Infinity));
  return <div className="rounded-md bg-amber-50 p-3 text-sm text-amber-900" aria-label="Dự tính phí vượt km">
    <p>Đồng hồ nhận xe: {initialKm.toLocaleString("vi-VN")} km · Đồng hồ trả xe: {Number(finalKm).toLocaleString("vi-VN")} km</p>
    <p>Đã đi: {travelled.toLocaleString("vi-VN")} km · Hạn mức: {included.toLocaleString("vi-VN")} km · Vượt: {excess.toLocaleString("vi-VN")} km</p>
    <p className="font-semibold">Phí vượt km dự tính: {fee.toLocaleString("vi-VN")}đ ({term.unitPrice.toLocaleString("vi-VN")}đ/km)</p>
    <p className="text-xs">Phí được tính lại khi lưu biên bản, chờ khách xác nhận trước khi thu.</p>
  </div>;
}
