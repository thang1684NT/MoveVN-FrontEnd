import type { BookingResponse, InspectionReportResponse } from "../types";

const money = (value: number) => `${value.toLocaleString("vi-VN")}đ`;
export default function InspectionFinancialSummary({ booking, report }: { booking: BookingResponse; report: InspectionReportResponse }) {
  const checkout = report.type === "CheckOut";
  const remaining = Math.max(booking.totalAmount - booking.escrowAmount, 0);
  const pending = report.pendingSurchargeAmount ?? (report.isCustomerConfirmed ? 0 : (report.lateReturnFee ?? 0) + (report.excessMileageFee ?? 0) + (report.additionalSurcharges ?? []).reduce((sum, fee) => sum + fee.amount, 0));
  const outstanding = report.outstandingSurchargeAmount ?? booking.outstandingSurchargeAmount ?? 0;
  return <div className="space-y-2 rounded-md border border-slate-200 bg-white p-4 text-sm" aria-label="Đối chiếu thanh toán">
    <p className="font-semibold text-slate-900">Đối chiếu thanh toán</p>
    {checkout && report.initialOdometerKm != null && <p>Đối chiếu công-tơ-mét: nhận {report.initialOdometerKm.toLocaleString("vi-VN")} km → trả {report.odometerKm?.toLocaleString("vi-VN")} km.</p>}
    {checkout && report.travelledKm != null && <p>Đã đi {report.travelledKm.toLocaleString("vi-VN")} km · {report.includedKm != null ? `Hạn mức ${report.includedKm.toLocaleString("vi-VN")} km · Vượt ${report.excessKm?.toLocaleString("vi-VN")} km` : "Chưa có điều khoản thu phí vượt km"}</p>}
    {checkout && report.lateReturnFeeNote ? <p role={report.lateReturnFeeStatus === "MissingPolicy" ? "alert" : undefined} className={report.lateReturnFeeStatus === "MissingPolicy" ? "rounded bg-amber-50 p-3 text-amber-900" : "text-xs text-slate-500"}>{report.lateReturnFeeNote}</p> : null}
    {checkout && (report.externalPendingSurchargeAmount ?? 0) > 0 ? <p className="rounded bg-amber-50 p-2">Đã chọn trả trực tiếp: {money(report.externalPendingSurchargeAmount!)} — chờ chủ xe xác nhận đã nhận tiền, không trừ ví.</p> : null}
    {checkout && (report.externalPaidSurchargeAmount ?? 0) > 0 ? <p>Đã thanh toán trực tiếp, chủ xe xác nhận: {money(report.externalPaidSurchargeAmount!)}.</p> : null}
    <dl className="space-y-2">
      {[
        ["Tổng tiền thuê và phí đặt xe", booking.totalAmount],
        ["Đã thanh toán qua hệ thống", booking.escrowAmount],
        ["Tiền thuê còn thanh toán trực tiếp (*)", remaining],
        ...(checkout ? [
          ["Phụ phí trả trễ", report.lateReturnFee ?? 0],
          ["Phụ phí vượt km", report.excessMileageFee ?? 0],
          ...(report.additionalSurcharges ?? []).map(s => [`${s.name} (${s.quantity} × ${money(s.unitPrice)}) — ${s.note}`, s.amount]),
          ["Phụ phí đã thu", report.paidSurchargeAmount ?? 0],
          ["Phụ phí chưa thanh toán", outstanding],
          ["Phụ phí chờ xác nhận", pending],
          [report.lateReturnFeeStatus === "MissingPolicy" ? "Tạm tính, chưa gồm phí trả trễ (*)" : "Còn thanh toán theo dữ liệu hệ thống (*)", remaining + outstanding + pending],
        ] : []),
      ].map(([label, value]) => <div key={String(label)} className="flex justify-between gap-4"><dt>{label}</dt><dd className="shrink-0 font-semibold">{label === "Phụ phí trả trễ" && report.lateReturnFeeStatus === "MissingPolicy" ? "Chưa đối soát" : money(Number(value))}</dd></div>)}
    </dl>
    <p className="text-xs text-slate-500">(*) Chưa trừ khoản thanh toán trực tiếp vì hệ thống chưa ghi nhận. Hai bên đối chiếu chứng từ để tránh thu trùng. Phụ phí chờ xác nhận chưa được thu.</p>
  </div>;
}
