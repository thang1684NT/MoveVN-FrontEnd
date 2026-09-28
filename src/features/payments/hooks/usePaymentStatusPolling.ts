import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { checkPaymentStatus } from "../services/paymentService";
import { showToast } from "@/components/common/toastStore";

interface UsePaymentStatusPollingOptions {
  refresh: () => void;
  successMessage: string;
  checkingMessage?: string;
  extraParams?: string[];
}

const MAX_ATTEMPTS = 10;
const INTERVAL_MS = 3000;

export function usePaymentStatusPolling({
  refresh,
  successMessage,
  checkingMessage = "Đang kiểm tra kết quả thanh toán từ PayOS...",
  extraParams = [],
}: UsePaymentStatusPollingOptions) {
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    const orderCodeStr = searchParams.get("orderCode");
    if (!orderCodeStr) return;

    const orderCode = Number(orderCodeStr);
    if (Number.isNaN(orderCode)) return;

    let cancelled = false;
    let attempt = 0;

    const cleanup = () => {
      const newParams = new URLSearchParams(searchParams);
      ["orderCode", "status", "cancel", "id", ...extraParams].forEach((key) => newParams.delete(key));
      setSearchParams(newParams, { replace: true });
    };

    const done = () => {
      refresh();
      cleanup();
    };

    const finishMessage = (type: "info" | "error" | "success", title: string, message: string) => {
      showToast({ type, title, message });
      done();
    };

    const poll = async (): Promise<void> => {
      if (cancelled) return;
      attempt++;
      try {
        const res = await checkPaymentStatus(orderCode);
        if (res.isConfirmed) {
          finishMessage("success", "Thành công", successMessage);
          return;
        }
        if (res.status === "Cancelled" || searchParams.get("cancel") === "true" || searchParams.get("status") === "CANCELLED") {
          finishMessage("info", "Thông báo", "Giao dịch thanh toán đã bị hủy.");
          return;
        }
        if (res.status === "Expired" || res.status === "Failed") {
          finishMessage("info", "Thông báo", "Giao dịch đã hết hạn hoặc thất bại.");
          return;
        }
        if (attempt >= MAX_ATTEMPTS) {
          finishMessage("info", "Hết thời gian", "Không nhận được xác nhận. Vui lòng kiểm tra lại sau.");
          return;
        }
        setTimeout(poll, INTERVAL_MS);
      } catch {
        if (attempt >= MAX_ATTEMPTS) {
          showToast({ type: "error", title: "Lỗi", message: "Không thể kiểm tra trạng thái thanh toán." });
          cleanup();
          return;
        }
        setTimeout(poll, INTERVAL_MS);
      }
    };

    showToast({ type: "info", title: "Xác nhận", message: checkingMessage });
    void poll();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, setSearchParams, refresh, successMessage, checkingMessage, extraParams.join(",")]);
}