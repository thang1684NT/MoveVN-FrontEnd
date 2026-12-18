import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import Modal from "@/components/common/Modal";
import Button from "@/components/common/Button";
import type { BookingResponse, InspectionReportResponse } from "../types";
import InspectionFinancialSummary from "./InspectionFinancialSummary";
import CheckoutPaymentChoice from "./CheckoutPaymentChoice";

export default function CheckoutConfirmation({ booking, report, busy, onClose, onConfirm }: {
  booking: BookingResponse; report: InspectionReportResponse | null; busy: boolean; onClose: () => void;
  onConfirm: (report: InspectionReportResponse, paymentMethod: "Wallet" | "External") => void;
}) {
  const { t } = useTranslation("booking");
  const [returned, setReturned] = useState(false);
  const [method, setMethod] = useState<"Wallet" | "External" | null>(null);
  useEffect(() => { setReturned(false); setMethod(null); }, [report?.id, report?.version]);
  const hasSurcharges = (report?.pendingSurchargeAmount ?? ((report?.lateReturnFee ?? 0) + (report?.excessMileageFee ?? 0) + (report?.additionalSurcharges ?? []).reduce((sum, fee) => sum + fee.amount, 0))) > 0;
  return <Modal className="handover-confirmation" isOpen={!!report} title={returned ? t("checkout.step2Title") : t("checkout.step1Title")} onClose={() => { if (!busy) onClose(); }}>
    {report && <div className="space-y-4">
      <p className="text-sm text-text-secondary">{t("checkout.reportIntro", { version: report.displayVersion ?? report.version ?? 1 })}</p>
      <InspectionFinancialSummary booking={booking} report={report} />
      {returned && <CheckoutPaymentChoice value={method} onChange={setMethod} disabled={busy} />}
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" disabled={busy} onClick={onClose}>{t("checkout.reviewReport")}</Button>
        {returned ? <Button isLoading={busy} disabled={!method} onClick={() => { if (method) onConfirm(report, method); }}>{t("checkout.agreeAndConfirm")}</Button>
          : <Button disabled={busy} onClick={() => hasSurcharges ? setReturned(true) : onConfirm(report, "Wallet")}>{hasSurcharges ? t("checkout.handoverContinue") : t("checkout.handoverConfirm")}</Button>}
      </div>
      <p className="text-xs text-text-muted">{t("checkout.footerNote")}</p>
    </div>}
  </Modal>;
}
