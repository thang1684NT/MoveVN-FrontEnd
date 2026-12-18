import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { checkoutPaymentState, checkoutPhases } from "../bookingPhases";
import type { BookingResponse, InspectionReportResponse } from "../types";
import "./bookingPhases.css";

export default function CheckoutPhases({ booking, report, role }: { booking: BookingResponse; report?: InspectionReportResponse; role?: "Owner" | "Customer" }) {
  const { t } = useTranslation("booking");
  const steps = checkoutPhases(booking, report);
  const payment = checkoutPaymentState(booking, report);
  const hint = booking.status === "Completed" && !payment.blocked ? "complete"
    : !report || report.requiresRevision ? "report" : !["Returned", "Completed"].includes(booking.status) ? "customer"
      : payment.blocked ? role === "Owner" && payment.external > 0 ? "receiveMoney" : "payment" : "receipt";
  return <section aria-label={t("phases.checkoutTitle")} className="booking-checkout-phases">
    <h3>{t("phases.checkoutTitle")}</h3>
    <ol>{steps.map((step, index) => <li key={step.id} data-checkout-phase={step.id} data-state={step.state} aria-current={step.state === "current" ? "step" : undefined}><span aria-hidden="true">{step.state === "done" ? <Check /> : index + 1}</span>{t(`phases.checkout.${step.id}`)}</li>)}</ol>
    <p role="status">{t(`phases.checkoutHint.${hint}`)}</p>
  </section>;
}
