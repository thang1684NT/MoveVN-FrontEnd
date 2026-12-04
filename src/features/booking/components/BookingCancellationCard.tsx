import { useState } from "react";
import { XCircle } from "lucide-react";
import Button from "@/components/common/Button";
import Modal from "@/components/common/Modal";
import Card from "@/components/ui/Card";
import { showToast } from "@/components/common/toastStore";
import { cancelBooking, getBookingCancellationQuote } from "@/features/booking/bookingService";
import type { BookingCancellationQuote, BookingResponse } from "@/features/booking/types";
import { useTranslation } from "react-i18next";
import { getFormatLocale } from "@/i18n/formatLocale";

function formatCurrency(amount: number) {
  return new Intl.NumberFormat(getFormatLocale()).format(amount) + "đ";
}

export default function BookingCancellationCard({ booking, onCancelled }: { booking: BookingResponse; onCancelled: (booking: BookingResponse) => void }) {
  const { t } = useTranslation("booking");
  const [quote, setQuote] = useState<BookingCancellationQuote | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [reason, setReason] = useState("");

  const canRequestCancellation = booking.canCancelForRestriction || (
    !(booking.restrictionCode && booking.status === "DepositPaid") && ["Pending", "Approved", "DepositPaid", "Confirmed"].includes(booking.status)
    && new Date(booking.startDate).getTime() > Date.now());
  if (!canRequestCancellation) return null;

  async function openModal() {
    setIsLoading(true);
    try {
      setQuote(await getBookingCancellationQuote(booking.id));
      setIsOpen(true);
    } catch {
      showToast({ type: "error", title: t("cancel.loadPolicyErrorTitle"), message: t("cancel.loadPolicyError") });
    } finally {
      setIsLoading(false);
    }
  }

  async function confirmCancellation() {
    if (!quote?.canCancel) return;
    setIsCancelling(true);
    try {
      const updated = await cancelBooking(booking.id, reason.trim() || undefined, quote);
      onCancelled(updated);
      setIsOpen(false);
      showToast({
        type: "success",
        title: t("cancel.cancelledTitle"),
        message: quote.hasPaidDeposit ? t("cancel.refundedMessage", { amount: formatCurrency(quote.refundAmount) }) : t("cancel.freeMessage"),
      });
    } catch (error: any) {
      const message = error?.response?.data?.errors?.[0] || error?.response?.data?.message || t("cancel.cancelFailed");
      showToast({ type: "error", title: t("cancel.failedTitle"), message });
    } finally {
      setIsCancelling(false);
    }
  }

  return (
    <>
      <Card className="flex flex-col gap-4 rounded-md border border-red-100 bg-red-50/50 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-bold text-text-primary">{t("cancel.wantToCancelTitle")}</h2>
          <p className="mt-1 text-sm text-text-secondary">{t(booking.canCancelForRestriction ? "restriction.refund" : "cancel.wantToCancelDescription")}</p>
        </div>
        <Button variant="secondary" className="border-red-200 text-red-700 hover:bg-red-50" onClick={openModal} isLoading={isLoading}>
          <XCircle className="h-4 w-4" /> {t("cancel.cancelBooking")}
        </Button>
      </Card>

      <Modal isOpen={isOpen} onClose={() => !isCancelling && setIsOpen(false)} title={t("cancel.confirmTitle")}>
        {quote && (
          <div className="space-y-4">
            <div className={`rounded-lg border p-4 ${quote.refundPercent === 100 ? "border-emerald-200 bg-emerald-50" : quote.refundPercent === 50 ? "border-amber-200 bg-amber-50" : "border-red-200 bg-red-50"}`}>
              <p className="text-sm font-semibold text-text-primary">{quote.policyMessage}</p>
              <div className="mt-3 space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-text-secondary">{t("cancel.paidDeposit")}</span><strong>{formatCurrency(quote.paidDepositAmount)}</strong></div>
                <div className="flex justify-between"><span className="text-text-secondary">{t("cancel.refundToWallet", { percent: quote.refundPercent })}</span><strong className="text-emerald-700">{formatCurrency(quote.refundAmount)}</strong></div>
                <div className="flex justify-between"><span className="text-text-secondary">{t("cancel.forfeited")}</span><strong className="text-red-700">{formatCurrency(quote.forfeitedAmount)}</strong></div>
              </div>
            </div>
            {!booking.canCancelForRestriction && (
            <div className="rounded-lg bg-surface-base p-3 text-xs leading-5 text-text-secondary">
              <p>• {t("cancel.policy1")}</p>
              <p>• {t("cancel.policy2")}</p>
              <p>• {t("cancel.policy3")}</p>
            </div>
            )}
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-text-secondary">{t("cancel.reasonLabel")} <span className="font-normal text-text-muted">{t("cancel.optional")}</span></span>
              <textarea value={reason} onChange={(event) => setReason(event.target.value)} rows={3} maxLength={500} placeholder={t("cancel.reasonPlaceholder")} className="w-full rounded-md border border-ui-border-strong px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
            </label>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setIsOpen(false)} disabled={isCancelling}>{t("cancel.back")}</Button>
              <Button className="bg-red-600 hover:bg-red-700" onClick={confirmCancellation} isLoading={isCancelling} disabled={!quote.canCancel}>{t("cancel.confirm")}</Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
