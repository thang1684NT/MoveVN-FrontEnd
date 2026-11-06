import { useEffect } from "react";
import { useTranslation } from "react-i18next";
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
  checkingMessage,
  extraParams = [],
}: UsePaymentStatusPollingOptions) {
  const { t } = useTranslation("payments");
  const [searchParams, setSearchParams] = useSearchParams();
  const checkingNotice = checkingMessage ?? t("polling.checking");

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
          finishMessage("success", t("toast.successTitle"), successMessage);
          return;
        }
        if (res.status === "Cancelled" || searchParams.get("cancel") === "true" || searchParams.get("status") === "CANCELLED") {
          finishMessage("info", t("toast.noticeTitle"), t("polling.cancelled"));
          return;
        }
        if (res.status === "Expired" || res.status === "Failed") {
          finishMessage("info", t("toast.noticeTitle"), t("polling.expired"));
          return;
        }
        if (attempt >= MAX_ATTEMPTS) {
          finishMessage("info", t("toast.timeoutTitle"), t("polling.noConfirmation"));
          return;
        }
        setTimeout(poll, INTERVAL_MS);
      } catch {
        if (attempt >= MAX_ATTEMPTS) {
          showToast({ type: "error", title: t("toast.errorTitle"), message: t("polling.checkFailed") });
          cleanup();
          return;
        }
        setTimeout(poll, INTERVAL_MS);
      }
    };

    showToast({ type: "info", title: t("toast.confirmTitle"), message: checkingNotice });
    void poll();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, setSearchParams, refresh, successMessage, checkingNotice, extraParams.join(",")]);
}
