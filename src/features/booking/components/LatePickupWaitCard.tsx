import { useState } from "react";
import Button from "@/components/common/Button";
import Modal from "@/components/common/Modal";
import { showToast } from "@/components/common/toastStore";
import { acceptLatePickup } from "../bookingService";
import type { BookingResponse } from "../types";

const ACCEPT_WINDOW_HOURS = 24;

function formatDateTime(dateStr: string) {
  const d = new Date(dateStr);
  return `${d.getDate().toString().padStart(2, "0")}/${(d.getMonth() + 1).toString().padStart(2, "0")}/${d.getFullYear()} ${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;
}

function formatCurrency(n: number) {
  return new Intl.NumberFormat("vi-VN").format(n) + "đ";
}

export default function LatePickupWaitCard({ booking, hasCheckIn, onUpdated }: {
  booking: BookingResponse; hasCheckIn: boolean; onUpdated: (booking: BookingResponse) => void;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const now = Date.now();
  const startMs = new Date(booking.startDate).getTime();
  if (!["Approved", "DepositPaid"].includes(booking.status) || hasCheckIn) return null;
  if (now < startMs - ACCEPT_WINDOW_HOURS * 3600_000) return null;

  async function accept() {
    if (busy) return;
    setBusy(true);
    try {
      onUpdated(await acceptLatePickup(booking.id));
      setOpen(false);
      showToast({ type: "success", title: "Đã đăng ký chờ", message: "Hệ thống sẽ tự kéo dài giờ thuê bằng đúng số giờ trễ khi xe được bàn giao." });
    } catch (error: any) {
      showToast({ type: "error", title: "Chưa thể đăng ký chờ", message: error?.response?.data?.errors?.[0] ?? error?.response?.data?.message ?? "Vui lòng thử lại hoặc liên hệ hỗ trợ." });
    } finally { setBusy(false); }
  }

  if (booking.latePickupCompensatedAt) {
    return <div className="rounded-md border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
      <p className="font-semibold">Đã tự động bù giờ thuê</p>
      <p className="mt-1">Chuyến trước trả muộn nên hệ thống đã kéo dài giờ thuê của bạn thêm <b>{booking.latePickupCompensationHours} giờ</b> (giá trị {formatCurrency(booking.latePickupCompensationAmount)}). Giờ trả mới: <b>{formatDateTime(booking.endDate)}</b>.</p>
    </div>;
  }

  if (booking.latePickupAcceptedAt) {
    return <div className="rounded-md border border-sky-200 bg-sky-50 p-4 text-sm text-sky-800">
      <p className="font-semibold">Đã đăng ký chờ xe</p>
      <p className="mt-1">Bạn đã chấp nhận chờ nếu chuyến trước trả muộn. Khi xe được bàn giao, hệ thống sẽ tự kéo dài giờ thuê bằng đúng số giờ trễ (chi phí lấy từ phí trả muộn của chuyến trước). Nếu tới giờ nhận xe mà xe vẫn chưa sẵn sàng, bạn có thể hủy miễn phí với hoàn 100% tiền cọc.</p>
    </div>;
  }

  return <>
    <div className="space-y-3 rounded-md border border-amber-200 bg-amber-50 p-4">
      <p className="text-sm">Chuyến trước của xe có thể trả muộn, ảnh hưởng tới giờ nhận xe của bạn. Bạn có thể <b>chấp nhận chờ</b> — hệ thống sẽ tự kéo dài giờ thuê đúng bằng số giờ trễ, lấy từ phí trả muộn của chuyến trước. Nếu tới giờ nhận xe mà xe vẫn chưa sẵn sàng, bạn có thể hủy miễn phí với hoàn 100% tiền cọc.</p>
      <Button variant="primary" onClick={() => setOpen(true)}>Chấp nhận chờ — tự bù giờ thuê</Button>
    </div>
    <Modal isOpen={open} onClose={() => { if (!busy) setOpen(false); }} title="Chấp nhận chờ xe">
      <div className="space-y-4">
        <p>Khi bạn chấp nhận chờ: booking của bạn sẽ không bị hệ thống tự hủy trong lúc chờ xe, và ngay khi chuyến trước bàn giao xe, giờ trả xe của bạn sẽ được tự động kéo dài đúng bằng số giờ trễ. Chi phí giờ bù lấy từ phí trả muộn của chuyến trước — bạn không phải trả thêm.</p>
        <p className="text-sm text-text-muted">Nếu tới giờ nhận xe mà xe vẫn chưa sẵn sàng, bạn có thể hủy miễn phí với hoàn 100% tiền cọc.</p>
        <Button variant="primary" onClick={accept} isLoading={busy}>Xác nhận chấp nhận chờ</Button>
      </div>
    </Modal>
  </>;
}
