import { QRCodeSVG } from "qrcode.react";
import { ExternalLink, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import Modal from "@/components/common/Modal";
import Button from "@/components/common/Button";
import { showToast } from "@/components/common/toastStore";
import { checkPaymentStatus, type CreatePaymentLinkResponse } from "@/features/payments/services/paymentService";

interface PayOsQrModalProps {
  isOpen: boolean;
  onClose: () => void;
  payment: CreatePaymentLinkResponse | null;
  amount: number;
  description: string;
  onPaid?: () => void;
}

const POLL_INTERVAL_MS = 3000;
const MAX_POLL_ATTEMPTS = 40;

function formatCurrency(n: number) {
  return new Intl.NumberFormat("vi-VN").format(n) + "đ";
}

/** Thanh toán PayOS ngay trên web: hiện QR + tự dò trạng thái, không nhảy sang trang PayOS. */
export default function PayOsQrModal({ isOpen, onClose, payment, amount, description, onPaid }: PayOsQrModalProps) {
  const [checking, setChecking] = useState(false);
  const attemptsRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopPolling = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const verify = async (manual: boolean) => {
    if (!payment) return;
    if (manual) setChecking(true);
    try {
      const res = await checkPaymentStatus(payment.orderCode);
      if (res.isConfirmed) {
        stopPolling();
        showToast({ type: "success", title: "Thành công", message: "Thanh toán qua PayOS đã được xác nhận." });
        onClose();
        onPaid?.();
        return true;
      }
      if (res.status === "Cancelled" || res.status === "Failed" || res.status === "Expired") {
        stopPolling();
        showToast({ type: "info", title: "Thông báo", message: "Giao dịch đã bị hủy hoặc hết hạn. Bạn có thể thử lại." });
        return true;
      }
      if (manual) {
        showToast({ type: "info", title: "Chưa xác nhận", message: "Chưa nhận được thanh toán. Vui lòng thử lại sau vài giây." });
      }
      return false;
    } catch {
      if (manual) {
        showToast({ type: "error", title: "Lỗi", message: "Không thể kiểm tra trạng thái thanh toán lúc này." });
      }
      return false;
    } finally {
      if (manual) setChecking(false);
    }
  };

  useEffect(() => {
    if (!isOpen || !payment) return;
    attemptsRef.current = 0;
    stopPolling();
    let cancelled = false;

    const poll = async () => {
      if (cancelled) return;
      attemptsRef.current++;
      try {
        const res = await checkPaymentStatus(payment.orderCode);
        if (cancelled) return;
        if (res.isConfirmed) {
          showToast({ type: "success", title: "Thành công", message: "Thanh toán qua PayOS đã được xác nhận." });
          onClose();
          onPaid?.();
          return;
        }
        if (res.status === "Cancelled" || res.status === "Failed" || res.status === "Expired") {
          showToast({ type: "info", title: "Thông báo", message: "Giao dịch đã bị hủy hoặc hết hạn. Bạn có thể thử lại." });
          return;
        }
      } catch {
        // Lỗi mạng tạm thời: thử lại ở nhịp sau.
      }
      if (attemptsRef.current < MAX_POLL_ATTEMPTS) {
        timerRef.current = setTimeout(poll, POLL_INTERVAL_MS);
      } else {
        showToast({ type: "info", title: "Hết thời gian dò", message: "Không nhận được xác nhận. Nhấn \"Tôi đã thanh toán xong\" để kiểm tra thủ công." });
      }
    };
    void poll();

    return () => {
      cancelled = true;
      stopPolling();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, payment]);

  let safeCheckout: string | null = null;
  try {
    const url = new URL(payment?.checkoutUrl ?? "");
    if (url.protocol === "https:") safeCheckout = url.href;
  } catch {
    /* link provider không hợp lệ */
  }

  return (
    <Modal isOpen={isOpen} title="Thanh toán qua PayOS" onClose={onClose}>
      <div className="space-y-4">
        <div className="rounded-lg bg-surface-base border border-ui-border p-3">
          <p className="text-sm font-semibold text-text-primary">{description}</p>
          <p className="text-lg font-bold text-brand-600 mt-0.5">{formatCurrency(amount)}</p>
        </div>

        <div className="flex flex-col items-center gap-2 rounded-xl border border-brand-200 bg-brand-50/40 p-4">
          <p className="text-xs font-medium text-text-secondary">
            Quét mã QR bằng ứng dụng ngân hàng hoặc ví điện tử để thanh toán
          </p>
          {(payment?.qrCode || safeCheckout) && (
            <QRCodeSVG
              value={payment?.qrCode || safeCheckout || ""}
              size={200}
              className="rounded-lg border border-ui-border bg-white p-2"
              aria-label="Mã QR thanh toán PayOS"
            />
          )}
          {payment?.orderCode != null && (
            <p className="text-caption text-text-muted">Mã đơn hàng: <span className="font-semibold">{payment.orderCode}</span></p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <Button variant="primary" className="w-full" onClick={() => void verify(true)} isLoading={checking}>
            <RefreshCw className="h-4 w-4 mr-1.5" /> Tôi đã thanh toán xong
          </Button>
          {safeCheckout && (
            <a
              href={safeCheckout}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50 px-4 text-sm font-semibold text-brand-700 hover:bg-brand-100"
            >
              <ExternalLink className="h-4 w-4" /> Mở trang thanh toán PayOS
            </a>
          )}
          <p className="text-center text-caption text-text-muted">
            Giữ trang này mở để hệ thống tự xác nhận khi thanh toán hoàn tất.
          </p>
        </div>
      </div>
    </Modal>
  );
}
