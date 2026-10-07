import { useState } from "react";
import Button from "@/components/common/Button";
import Modal from "@/components/common/Modal";
import { showToast } from "@/components/common/toastStore";
import { reportOwnerNoShow } from "../bookingService";
import type { BookingResponse } from "../types";

export default function UnavailablePickupCard({ booking, hasCheckIn, onCancelled }: {
  booking: BookingResponse; hasCheckIn: boolean; onCancelled: (booking: BookingResponse) => void;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  if (booking.status !== "DepositPaid" || hasCheckIn || new Date(booking.startDate).getTime() > Date.now()) return null;
  async function cancel() {
    if (busy) return;
    setBusy(true);
    try {
      onCancelled(await reportOwnerNoShow(booking.id));
      setOpen(false);
      showToast({ type: "success", title: "Đã hủy booking", message: "Tiền cọc đã được hoàn vào ví." });
    } catch (error: any) {
      showToast({ type: "error", title: "Chưa thể xử lý", message: error?.response?.data?.message ?? "Vui lòng thử lại hoặc liên hệ hỗ trợ." });
    } finally { setBusy(false); }
  }
  return <>
    <div className="space-y-3 rounded-md border border-amber-200 bg-amber-50 p-4">
      <p className="text-sm">Đã đến giờ nhưng chủ xe chưa giao xe, kể cả do khách trước trả muộn? Bạn có thể liên hệ chủ xe để thống nhất phương án hoặc hủy và nhận lại toàn bộ cọc vào ví.</p>
      <Button variant="secondary" onClick={() => setOpen(true)}>Không được giao xe — yêu cầu hủy và hoàn cọc</Button>
    </div>
    <Modal isOpen={open} onClose={() => { if (!busy) setOpen(false); }} title="Xác nhận chưa được giao xe">
      <div className="space-y-4">
        <p>Bạn xác nhận chưa được giao xe đúng lịch và muốn hủy booking? Thao tác này hủy chuyến đi và hoàn toàn bộ cọc đang giữ vào ví. Nếu bạn muốn chờ xe, hãy liên hệ chủ xe thay vì xác nhận hủy.</p>
        <Button variant="primary" onClick={cancel} isLoading={busy}>Xác nhận hủy và hoàn cọc</Button>
      </div>
    </Modal>
  </>;
}
