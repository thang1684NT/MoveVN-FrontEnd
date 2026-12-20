import { useTranslation } from "react-i18next";
import { getFormatLocale } from "@/i18n/formatLocale";
import { formatVietnamDateTime } from "@/utils/formatDate";

export default function CheckoutDecisionSummary({ json, appliedAt }: { json?: string | null; appliedAt?: string | null }) {
  const { t } = useTranslation("booking");
  if (!json) return null;
  let decision: { FinalLateReturnFee?: number; FinalExcessMileageFee?: number; AdditionalSurchargeAdjustments?: { TermId: number; FinalAmount: number }[]; RefundExternalPaymentsToWallet?: boolean; ActualReturnAt?: string };
  try { decision = JSON.parse(json); } catch { return null; }
  const money = (value: number) => new Intl.NumberFormat(getFormatLocale()).format(value) + "đ";
  return <div className="mt-3 rounded-md border border-blue-200 bg-blue-50 p-3 text-sm">
    <p>{t("checkout.finalLateFee", { amount: money(decision.FinalLateReturnFee ?? 0) })}</p>
    {decision.FinalExcessMileageFee != null && <p>{t("checkout.finalExcessFee", { amount: money(decision.FinalExcessMileageFee) })}</p>}
    {(decision.AdditionalSurchargeAdjustments ?? []).map(f => <p key={f.TermId}>{t("checkout.termSurcharge", { id: f.TermId, amount: money(f.FinalAmount) })}</p>)}
    {decision.RefundExternalPaymentsToWallet && <p>{t("checkout.refundExternal")}</p>}
    {decision.ActualReturnAt && <p>{t("checkout.adjustedReturnAt", { time: formatVietnamDateTime(decision.ActualReturnAt) })}</p>}
    <p>{appliedAt ? t("checkout.appliedAt", { time: formatVietnamDateTime(appliedAt) }) : t("checkout.notApplied")}</p>
  </div>;
}
