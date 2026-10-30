import type { BookingResponse, InspectionReportResponse } from "../types";

const money = (value: number) => `${value.toLocaleString("vi-VN")}đ`;
export default function InspectionFinancialSummary({ booking, report }: { booking: BookingResponse; report: InspectionReportResponse }) {
  const checkout = report.type === "CheckOut";
  const remaining = Math.max(booking.totalAmount - booking.escrowAmount, 0);
  const pending = report.pendingSurchargeAmount ?? (report.isCustomerConfirmed ? 0 : (report.lateReturnFee ?? 0) + (report.excessMileageFee ?? 0) + (report.additionalSurcharges ?? []).reduce((sum, fee) => sum + fee.amount, 0));
  const outstanding = report.outstandingSurchargeAmount ?? booking.outstandingSurchargeAmount ?? 0;
  return <div className="space-y-2 rounded-md border border-ui-border bg-surface-card p-4 text-sm" aria-label="Đối chiếu thanh toán">
    <p className="font-semibold text-text-primary">Đối chiếu thanh toán</p>
    {checkout && report.initialOdometerKm != null && <p>Đối chiếu công-tơ-mét: nhận {report.initialOdometerKm.toLocaleString("vi-VN")} km → trả {report.odometerKm?.toLocaleString("vi-VN")} km.</p>}
    {checkout && report.travelledKm != null && <p>Đã đi {report.travelledKm.toLocaleString("vi-VN")} km · {report.includedKm != null ? `Hạn mức ${report.includedKm.toLocaleString("vi-VN")} km · Vượt ${report.excessKm?.toLocaleString("vi-VN")} km` : "Chưa có điều khoản thu phí vượt km"}</p>}
    {checkout && report.lateReturnFeeNote ? <p role={report.lateReturnFeeStatus === "MissingPolicy" ? "alert" : undefined} className={report.lateReturnFeeStatus === "MissingPolicy" ? "rounded bg-amber-50 p-3 text-amber-900" : "text-xs text-text-muted"}>{report.lateReturnFeeNote}</p> : null}
    <section aria-label="Tiền thuê và thanh toán booking" className="space-y-2 border-b border-ui-border pb-4">
      <h3 className="font-semibold">Tiền thuê và thanh toán booking</h3>
      <dl className="space-y-2">{[
        ["Tổng tiền thuê và phí đặt xe", booking.totalAmount], ["Đã thanh toán qua hệ thống", booking.escrowAmount], ["Tiền thuê đối chiếu trực tiếp", remaining],
      ].map(([label, value]) => <div key={String(label)} className="flex justify-between gap-4"><dt>{label}</dt><dd className="shrink-0 font-semibold">{money(Number(value))}</dd></div>)}</dl>
      <p className="text-xs text-text-muted">Tiền thuê thanh toán riêng với chủ xe, không tính vào phụ thu trả xe. Đối chiếu chứng từ trả trực tiếp để tránh thu trùng.</p>
    </section>
    {checkout && <section aria-label="Phụ thu trả xe" className="space-y-2 pt-2">
      <h3 className="font-semibold">Phụ thu trả xe</h3>
      <dl className="space-y-2">{[
        ["Phụ thu trả trễ", report.lateReturnFee ?? 0], ["Phụ thu vượt km", report.excessMileageFee ?? 0],
        ...(report.additionalSurcharges ?? []).map(s => [`${s.name} (${s.quantity} × ${money(s.unitPrice)}) — ${s.note}`, s.amount]),
        ["Phụ thu đã thanh toán", report.paidSurchargeAmount ?? 0], ["Phụ thu đã xác nhận, chưa thanh toán", outstanding], ["Phụ thu chờ khách xác nhận", pending],
        [report.lateReturnFeeStatus === "MissingPolicy" ? "Tạm tính phụ thu còn lại (chưa gồm trả trễ)" : "Tổng phụ thu còn lại", outstanding + pending],
      ].map(([label, value]) => <div key={String(label)} className="flex justify-between gap-4"><dt>{label}</dt><dd className="shrink-0 font-semibold">{label === "Phụ thu trả trễ" && report.lateReturnFeeStatus === "MissingPolicy" ? "Chưa đối soát" : money(Number(value))}</dd></div>)}</dl>
    {checkout && (report.externalPendingSurchargeAmount ?? 0) > 0 ? <p className="rounded bg-amber-50 p-2">Đã chọn trả trực tiếp: {money(report.externalPendingSurchargeAmount!)} — chờ chủ xe xác nhận đã nhận tiền, không trừ ví.</p> : null}
    {checkout && (report.externalPaidSurchargeAmount ?? 0) > 0 ? <p>Đã thanh toán trực tiếp, chủ xe xác nhận: {money(report.externalPaidSurchargeAmount!)}.</p> : null}
      <p className="text-xs text-text-muted">Chỉ gồm phụ thu khi trả xe, không bao gồm tiền thuê hoặc tiền thế chấp.</p>
    </section>}
    <p className="text-xs text-text-muted">(*) Chưa trừ khoản thanh toán trực tiếp vì hệ thống chưa ghi nhận. Hai bên đối chiếu chứng từ để tránh thu trùng. Phụ phí chờ xác nhận chưa được thu.</p>
  </div>;
}
