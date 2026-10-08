import { useState } from "react";
import Button from "@/components/common/Button";
import Modal from "@/components/common/Modal";
import { showToast } from "@/components/common/toastStore";
import { getApiErrorMessage } from "@/services/apiClient";
import { amendCheckout } from "../bookingService";
import type { BookingResponse, InspectionReportResponse } from "../types";

function localTime(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}T${String(date.getHours()).padStart(2,"0")}:${String(date.getMinutes()).padStart(2,"0")}`;
}

export default function CheckoutReportEditor({ booking, report, onSaved }: {
  booking: BookingResponse; report: InspectionReportResponse; onSaved: () => void | Promise<void>;
}) {
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false);
  const [at, setAt] = useState(""), [km, setKm] = useState(""), [fuel, setFuel] = useState("");
  const [damage, setDamage] = useState(false), [description, setDescription] = useState(""), [reason, setReason] = useState("");
  if (booking.status !== "Returning" || report.isCustomerConfirmed) return null;
  function begin() {
    setAt(localTime(report.actualReturnAt)); setKm(report.odometerKm == null ? "" : String(report.odometerKm));
    setFuel(report.fuelLevel ?? ""); setDamage(report.damageNoted); setDescription(report.damageDescription ?? ""); setReason(""); setOpen(true);
  }
  async function save() {
    if (busy || !at || !reason.trim()) return;
    setBusy(true);
    try {
      await amendCheckout(booking.id, { expectedVersion: report.version ?? 1, reason: reason.trim(), actualReturnAt: new Date(at).toISOString(),
        odometerKm: km === "" ? undefined : Number(km), fuelLevel: fuel, damageNoted: damage, damageDescription: description });
      await onSaved(); setOpen(false);
      showToast({ type: "success", title: "Đã sửa biên bản", message: "Khách cần kiểm tra phiên bản và phụ phí mới." });
    } catch (error) { showToast({ type: "error", title: "Không thể sửa", message: getApiErrorMessage(error, "Vui lòng kiểm tra dữ liệu hoặc tải lại phiên bản mới.") }); }
    finally { setBusy(false); }
  }
  return <>
    <Button variant="secondary" onClick={begin}>Sửa biên bản và tính lại phụ phí</Button>
    <Modal isOpen={open} onClose={() => { if (!busy) setOpen(false); }} title="Sửa biên bản trước khi khách xác nhận">
      <div className="space-y-3 text-sm">
        <p>Thay đổi được lưu theo phiên bản, giữ nguyên ảnh gốc. Nếu đang tranh chấp, cần nhân viên xử lý theo quyết định.</p>
        <label className="block">Giờ bàn giao thực tế<input aria-label="Giờ bàn giao sửa" type="datetime-local" value={at} onChange={e => setAt(e.target.value)} className="mt-1 w-full rounded border p-2" /></label>
        <label className="block">Kilomet trả xe<input aria-label="Kilomet trả xe sửa" type="number" min="0" value={km} onChange={e => setKm(e.target.value)} className="mt-1 w-full rounded border p-2" /></label>
        <label className="block">Nhiên liệu<input value={fuel} onChange={e => setFuel(e.target.value)} className="mt-1 w-full rounded border p-2" /></label>
        <label className="flex gap-2"><input type="checkbox" checked={damage} onChange={e => setDamage(e.target.checked)} /> Có hư hỏng</label>
        <label className="block">Mô tả hư hỏng<textarea value={description} onChange={e => setDescription(e.target.value)} className="mt-1 w-full rounded border p-2" /></label>
        <label className="block">Lý do sửa<textarea aria-label="Lý do sửa biên bản" value={reason} onChange={e => setReason(e.target.value)} className="mt-1 w-full rounded border p-2" /></label>
        <Button onClick={save} isLoading={busy} disabled={!reason.trim() || !at || (damage && !description.trim())}>Lưu phiên bản mới</Button>
      </div>
    </Modal>
  </>;
}
