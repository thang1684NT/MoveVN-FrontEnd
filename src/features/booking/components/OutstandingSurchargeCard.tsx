import { useState } from "react";
import type { BookingResponse, InspectionReportResponse } from "../types";
import { settleCheckoutSurcharges } from "../bookingService";
import { getApiErrorMessage } from "@/services/apiClient";
import Button from "@/components/common/Button";

export default function OutstandingSurchargeCard({ booking, report, role, onUpdated }: {
  booking: BookingResponse; report?: InspectionReportResponse; role?: "Owner" | "Customer"; onUpdated?: () => void | Promise<void>;
}) {
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [note, setNote] = useState("");
  const external = report?.externalPendingSurchargeAmount ?? booking.externalPendingSurchargeAmount ?? 0;
  const amount = Math.max(report?.outstandingSurchargeAmount ?? booking.outstandingSurchargeAmount ?? 0, external);
  async function pay(action: "Wallet" | "External" | "ConfirmExternal") {
    if (busy || !report) return;
    setBusy(true); setError("");
    try {
      const updated = await settleCheckoutSurcharges(booking.id, { action, expectedVersion: report.version ?? 1, ...(action === "ConfirmExternal" ? { note: note.trim() } : {}) });
      await onUpdated?.(); setNote("");
      if (action === "Wallet" && (updated.outstandingSurchargeAmount ?? 0) > 0) setError("Ví chưa đủ thanh toán hết phụ thu. Nạp thêm vào ví hoặc chọn trả trực tiếp phần còn lại.");
    } catch (e) { setError(getApiErrorMessage(e, "Chưa cập nhật được thanh toán. Tải lại để kiểm tra trước khi thử lại.")); }
    finally { setBusy(false); }
  }
  if (amount <= 0 || !["Returned", "Completed"].includes(booking.status)) return null;
  return <section aria-label="Thanh toán phụ thu trả xe" className="space-y-3 rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
    <h3 className="font-bold">{role === "Owner" && external > 0 ? "Xác nhận nhận tiền phụ thu trực tiếp" : "Thanh toán phụ thu trả xe"}</h3>
    <p className="font-semibold">Còn phụ thu chưa thanh toán: {amount.toLocaleString("vi-VN")}đ</p>
    {external > 0 ? <p>Đã chọn trả trực tiếp: {external.toLocaleString("vi-VN")}đ, đang chờ chủ xe xác nhận nhận tiền. Hệ thống không trừ ví cho khoản này.</p> : <p>Khoản đã xác nhận nhưng chưa thu được tiền. Khách có thể thanh toán bằng ví MoveVN hoặc trả trực tiếp cho chủ xe.</p>}
    {role === "Customer" && report ? <div className="flex flex-wrap gap-2">
      <Button onClick={() => pay("Wallet")} isLoading={busy}>Thanh toán qua ví MoveVN</Button>
      <Button variant="secondary" onClick={() => pay("External")} disabled={busy || external >= amount}>Chọn trả trực tiếp</Button>
      <a href="/account/wallet" className="self-center underline">Nạp tiền vào ví</a>
    </div> : null}
    {role === "Owner" && external > 0 && report ? <div className="space-y-2">
      <label className="block">Ghi chú nhận tiền trực tiếp<textarea aria-label="Ghi chú nhận tiền trực tiếp" value={note} maxLength={1000} disabled={busy} onChange={e => setNote(e.target.value)} className="mt-1 w-full rounded border bg-surface-card p-2" placeholder="Ví dụ: Đã nhận đủ tiền mặt/chuyển khoản lúc..." /></label>
      <Button onClick={() => pay("ConfirmExternal")} isLoading={busy} disabled={!note.trim()}>Xác nhận đã nhận đủ tiền phụ thu trực tiếp</Button>
    </div> : null}
    {error ? <p role="alert" className="text-red-700">{error}</p> : null}
  </section>;
}
