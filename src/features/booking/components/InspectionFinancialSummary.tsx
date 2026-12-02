import type { BookingResponse, InspectionReportResponse } from "../types";
import { useTranslation } from "react-i18next";
import { getFormatLocale } from "@/i18n/formatLocale";

const money = (value: number) => `${new Intl.NumberFormat(getFormatLocale()).format(value)}đ`;
export default function InspectionFinancialSummary({ booking, report }: { booking: BookingResponse; report: InspectionReportResponse }) {
  const { t } = useTranslation("booking");
  const checkout = report.type === "CheckOut";
  const remaining = Math.max(booking.totalAmount - booking.escrowAmount, 0);
  const pending = report.pendingSurchargeAmount ?? (report.isCustomerConfirmed ? 0 : (report.lateReturnFee ?? 0) + (report.excessMileageFee ?? 0) + (report.additionalSurcharges ?? []).reduce((sum, fee) => sum + fee.amount, 0));
  const outstanding = report.outstandingSurchargeAmount ?? booking.outstandingSurchargeAmount ?? 0;
  const fmt = (value: number) => new Intl.NumberFormat(getFormatLocale()).format(value);
  const surchargeRows: [string, number, boolean][] = [
    [t("inspection.summary.lateFee"), report.lateReturnFee ?? 0, true],
    [t("inspection.summary.excessFee"), report.excessMileageFee ?? 0, false],
    ...(report.additionalSurcharges ?? []).map(s => [t("inspection.summary.surchargeRow", { name: s.name, quantity: s.quantity, unitPrice: money(s.unitPrice), note: s.note ?? "" }), s.amount, false] as [string, number, boolean]),
    [t("inspection.summary.paidSurcharge"), report.paidSurchargeAmount ?? 0, false],
    [t("inspection.summary.confirmedUnpaid"), outstanding, false],
    [t("inspection.summary.awaitingConfirm"), pending, false],
    [report.lateReturnFeeStatus === "MissingPolicy" ? t("inspection.summary.remainingEstimated") : t("inspection.summary.remainingTotal"), outstanding + pending, false],
  ];
  return <div className="inspection-financial-summary space-y-2 rounded-md border border-ui-border bg-surface-card p-4 text-sm" aria-label={t("inspection.summary.aria")}>
    <p className="font-semibold text-text-primary">{t("inspection.summary.title")}</p>
    {checkout && report.initialOdometerKm != null && <p>{t("inspection.summary.odometer", { start: fmt(report.initialOdometerKm), end: report.odometerKm == null ? "undefined" : fmt(report.odometerKm) })}</p>}
    {checkout && report.travelledKm != null && <p>{t("inspection.summary.travelled", { travelled: fmt(report.travelledKm) })} · {report.includedKm != null ? t("inspection.summary.included", { included: fmt(report.includedKm), excess: fmt(report.excessKm ?? 0) }) : t("inspection.summary.noExcessPolicy")}</p>}
    {checkout && report.lateReturnFeeNote ? <p role={report.lateReturnFeeStatus === "MissingPolicy" ? "alert" : undefined} className={report.lateReturnFeeStatus === "MissingPolicy" ? "rounded bg-amber-50 p-3 text-amber-900" : "text-xs text-text-muted"}>{report.lateReturnFeeNote}</p> : null}
    <section aria-label={t("inspection.summary.rentalSectionAria")} className="space-y-2 border-b border-ui-border pb-4">
      <h3 className="font-semibold">{t("inspection.summary.rentalSectionTitle")}</h3>
      <dl className="space-y-2">{[
        [t("inspection.summary.rentalTotal"), booking.totalAmount], [t("inspection.summary.paidViaSystem"), booking.escrowAmount], [t("inspection.summary.remainingDirect"), remaining],
      ].map(([label, value]) => <div key={String(label)} className="flex justify-between gap-4"><dt>{label}</dt><dd className="shrink-0 font-semibold">{money(Number(value))}</dd></div>)}</dl>
      <p className="text-xs text-text-muted">{t("inspection.summary.rentalNote")}</p>
    </section>
    {checkout && <section aria-label={t("inspection.summary.surchargeSectionAria")} className="space-y-2 pt-2">
      <h3 className="font-semibold">{t("inspection.summary.surchargeSectionTitle")}</h3>
      <dl className="space-y-2">{surchargeRows.map(([label, value, isLate]) => <div key={label} className="flex justify-between gap-4"><dt>{label}</dt><dd className="shrink-0 font-semibold">{isLate && report.lateReturnFeeStatus === "MissingPolicy" ? t("inspection.summary.notReconciled") : money(value)}</dd></div>)}</dl>
    {checkout && (report.externalPendingSurchargeAmount ?? 0) > 0 ? <p className="rounded bg-amber-50 p-2">{t("inspection.summary.externalPending", { amount: money(report.externalPendingSurchargeAmount!) })}</p> : null}
    {checkout && (report.externalPaidSurchargeAmount ?? 0) > 0 ? <p>{t("inspection.summary.externalPaid", { amount: money(report.externalPaidSurchargeAmount!) })}</p> : null}
      <p className="text-xs text-text-muted">{t("inspection.summary.surchargeNote")}</p>
    </section>}
    <p className="text-xs text-text-muted">{t("inspection.summary.footnote")}</p>
  </div>;
}
