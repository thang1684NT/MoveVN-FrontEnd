import { useTranslation } from "react-i18next";
import { formatCurrency } from "../bookingStatus";
import type { BookingResponse } from "../types";

export default function BookingCancellationPaymentSummary({ booking }: { booking: BookingResponse }) {
  const { t } = useTranslation("booking");
  const refund = Math.max(booking.cancellationRefundAmount ?? 0, 0);
  const forfeited = Math.max(booking.cancellationForfeitedAmount ?? 0, 0);
  const pending = booking.escrowStatus === "Held";
  const rows = [
    ["detail.cancellationRefunded", refund],
    ["detail.cancellationForfeited", forfeited],
    ["detail.cancellationOwnerCompensation", booking.cancellationOwnerCompensation ?? 0],
    ["detail.cancellationPlatformFee", booking.cancellationPlatformFee ?? 0],
  ] as const;

  return (
    <section aria-label={t("detail.cancellationPaymentTitle")} className="rounded-xl border border-ui-border bg-surface-base p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-text-secondary">{t("detail.cancellationPaymentTitle")}</h3>
        <span className="rounded-full border border-ui-border px-2.5 py-0.5 text-caption font-bold text-text-secondary">
          {refund > 0 ? t(booking.escrowStatus === "Refunded" ? "detail.escrowRefunded" : "detail.cancellationPartiallyRefunded") : t(`status.${booking.status === "Rejected" ? "rejected" : "cancelled"}`)}
        </span>
      </div>
      {rows.filter(([, amount]) => amount > 0).map(([label, amount]) => (
        <div key={label} className="flex justify-between gap-3 text-sm">
          <span className="text-text-secondary">{t(label)}</span>
          <span className="font-semibold text-text-primary">{formatCurrency(amount)}</span>
        </div>
      ))}
      <p className="text-caption text-text-secondary leading-relaxed">
        {t(pending ? "detail.cancellationSettlementPending" : refund > 0 || forfeited > 0
          ? "detail.cancellationSettledHint" : "detail.cancellationUnpaidHint")}
      </p>
    </section>
  );
}
