import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { CalendarPlus, CheckCircle2, Clock, XCircle } from "lucide-react";
import Button from "@/components/common/Button";
import { showToast } from "@/components/common/toastStore";
import { getApiErrorMessage } from "@/services/apiClient";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import type { BookingResponse } from "@/features/booking/types";
import {
  approveExtensionRequest,
  createExtensionRequest,
  getExtensionRequests,
  rejectExtensionRequest,
  type ExtensionRequestItem,
} from "@/features/contract/contractService";
import RequestExtensionModal from "@/features/contract/components/RequestExtensionModal";
import RejectExtensionRequestModal from "@/features/contract/components/RejectExtensionRequestModal";

type ExtensionRequestPanelProps = {
  booking: BookingResponse;
  refreshToken?: number;
  onRequestsChanged?: () => void;
  onBookingChanged?: () => void;
};

export default function ExtensionRequestPanel({ booking, refreshToken = 0, onRequestsChanged, onBookingChanged }: ExtensionRequestPanelProps) {
  const { t } = useTranslation("contract");
  const user = useAuthStore((s) => s.user);
  const isOwner = user?.userId === booking.ownerId;
  const isCustomer = user?.userId === booking.customerId;

  const [requests, setRequests] = useState<ExtensionRequestItem[]>([]);
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [rejectTarget, setRejectTarget] = useState<ExtensionRequestItem | null>(null);
  const [isApproving, setIsApproving] = useState(false);

  const loadRequests = useCallback(async () => {
    try {
      setRequests(await getExtensionRequests(booking.id));
    } catch {
      setRequests([]);
    }
  }, [booking.id]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests, refreshToken]);

  if (!isOwner && !isCustomer) return null;

  const pending = requests.find((r) => r.status === "Pending");
  const latest = requests[0];
  const canRequest = isCustomer
    && !pending
    && ["DepositPaid", "InProgress"].includes(booking.status);

  async function handleRequest(additionalDays: number, note?: string) {
    await createExtensionRequest(booking.id, additionalDays, note);
    showToast({ type: "success", title: t("extensionRequest.sentToastTitle"), message: t("extensionRequest.sentToastMessage", { count: additionalDays }) });
    await loadRequests();
  }

  async function handleApprove(request: ExtensionRequestItem) {
    if (isApproving) return;
    setIsApproving(true);
    try {
      const result = await approveExtensionRequest(request.id);
      void result;
      showToast({
        type: "success",
        title: t("extensionRequest.approvedToastTitle"),
        message: t("extensionRequest.approvedToastMessage", { count: request.additionalDays }),
      });
      await loadRequests();
      onRequestsChanged?.();
      onBookingChanged?.();
    } catch (err) {
      showToast({ type: "error", title: t("extensionRequest.approveFailedTitle"), message: getApiErrorMessage(err, t("extensionRequest.approveFailedMessage")) });
      await loadRequests();
    } finally {
      setIsApproving(false);
    }
  }

  async function handleReject(reason: string) {
    if (!rejectTarget) return;
    await rejectExtensionRequest(rejectTarget.id, reason);
    showToast({ type: "success", title: t("extensionRequest.rejectedToastTitle"), message: t("extensionRequest.rejectedToastMessage") });
    await loadRequests();
  }

  return (
    <>
      {isOwner && pending && (
        <div className="mb-4 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950/30 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <p className="text-sm font-semibold text-text-primary">
                {t("extensionRequest.pendingOwner", { count: pending.additionalDays })}
              </p>
              {pending.note ? <p className="mt-1 text-xs text-text-secondary">{t("extensionRequest.note")} {pending.note}</p> : null}
              <p className="mt-1 text-xs text-text-muted">
                {t("extensionRequest.approveHint")}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 gap-2">
            <Button type="button" variant="primary" size="sm" onClick={() => void handleApprove(pending)} isLoading={isApproving}>
              <CheckCircle2 className="h-4 w-4" />
              {t("extensionRequest.approve")}
            </Button>
            <Button type="button" variant="secondary" size="sm" onClick={() => setRejectTarget(pending)} disabled={isApproving}>
              <XCircle className="h-4 w-4" />
              {t("extensionRequest.reject")}
            </Button>
          </div>
        </div>
      )}

      {isCustomer && pending && (
        <div className="mb-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950/30">
          <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="text-sm font-semibold text-text-primary">
              {t("extensionRequest.pendingCustomer", { count: pending.additionalDays })}
            </p>
            {pending.note ? <p className="mt-1 text-xs text-text-secondary">{t("extensionRequest.note")} {pending.note}</p> : null}
          </div>
        </div>
      )}

      {isOwner && !pending && latest && latest.status === "Approved" && (
        <div className="mb-4 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-800 dark:bg-emerald-950/30">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <p className="text-sm text-text-primary">
            {t("extensionRequest.approvedInfo", { count: latest.additionalDays })}
          </p>
        </div>
      )}

      {isCustomer && !pending && latest && latest.status === "Rejected" && (
        <div className="mb-4 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 dark:border-rose-800 dark:bg-rose-950/30">
          <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          <div>
            <p className="text-sm text-text-primary">
              {t("extensionRequest.rejectedInfo", { count: latest.additionalDays })}
            </p>
            {latest.rejectReason ? <p className="mt-1 text-xs text-text-secondary">{t("extensionRequest.reason")} {latest.rejectReason}</p> : null}
          </div>
        </div>
      )}

      {canRequest && (
        <div className="mb-4">
          <Button type="button" variant="primary" size="sm" onClick={() => setShowRequestModal(true)}>
            <CalendarPlus className="h-4 w-4" />
            {t("extensionRequest.requestButton")}
          </Button>
        </div>
      )}

      <RequestExtensionModal open={showRequestModal} onClose={() => setShowRequestModal(false)} onSubmit={handleRequest} />
      <RejectExtensionRequestModal
        open={rejectTarget !== null}
        additionalDays={rejectTarget?.additionalDays ?? 0}
        onClose={() => setRejectTarget(null)}
        onSubmit={handleReject}
      />
    </>
  );
}
