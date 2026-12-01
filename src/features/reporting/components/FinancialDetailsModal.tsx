import { Banknote, Info, Landmark, ReceiptText, Wallet } from "lucide-react";
import { useTranslation } from "react-i18next";
import Modal from "@/components/common/Modal";
import ReportPanel from "./ReportPanel";
import type { BookingFinancialAmounts } from "../types";
import { moneyFormat } from "../reportUtils";

export function FinancialAmountList({ amounts, fields }: { amounts: BookingFinancialAmounts; fields: (keyof BookingFinancialAmounts)[] }) {
  const { t } = useTranslation("reporting");
  return <dl className="divide-y divide-ui-border">{fields.map(field => <div key={field} className="flex min-w-0 flex-wrap items-start justify-between gap-x-4 gap-y-1 py-3 first:pt-0 last:pb-0">
    <dt className="min-w-0 flex-1 basis-40 text-sm font-medium"><span className="block">{t(`financial.fields.${field}`)}</span><span className="mt-1 block text-xs font-normal leading-5 text-text-secondary">{t(`financial.notes.${field}`)}</span></dt>
    <dd className="max-w-full break-words text-right text-base font-semibold tabular-nums">{moneyFormat.format(amounts[field])}</dd>
  </div>)}</dl>;
}

export default function FinancialDetailsModal({ amounts, open, onClose, title, cancelled = false }: { amounts: BookingFinancialAmounts; open: boolean; onClose: () => void; title?: string; cancelled?: boolean }) {
  const { t } = useTranslation("reporting");
  return <Modal isOpen={open} onClose={onClose} title={title ?? t("financial.title")} className="report-dialog ops-dash max-w-5xl" backdropBlur={false}>
    <div className="reports-compact space-y-5">
      {cancelled && <p className="rounded-lg bg-amber-50 p-3 text-sm leading-6 text-amber-800 dark:bg-amber-950/30 dark:text-amber-200">{t("financial.cancelledNote")}</p>}
      <p className="text-sm leading-6 text-text-secondary">{t("financial.scope")}</p>
      <section aria-label={t("financial.flowTitle")} className="rounded-xl border border-brand-100 bg-brand-50/50 p-4 dark:border-brand-900 dark:bg-brand-950/20">
        <h3 className="flex items-center gap-2 text-sm font-semibold"><ReceiptText className="h-4 w-4 text-brand-600" />{t("financial.flowTitle")}</h3>
        <p className="mt-1 text-xs leading-5 text-text-secondary">{t("financial.flowDescription")}</p>
        <dl className="mt-4 grid gap-3 sm:grid-cols-3">{(["depositRequired", "directPaymentPlanned", "bookingValue"] as const).map(key => <div key={key} className="min-w-0 rounded-lg border border-ui-border bg-surface-card p-3"><dt className="text-xs text-text-secondary">{t(`financial.flow.${key}`)}</dt><dd className="mt-2 break-words text-lg font-bold tabular-nums">{moneyFormat.format(amounts[key])}</dd></div>)}</dl>
        <p className="mt-3 flex items-start gap-2 text-xs leading-5 text-text-secondary"><Info className="mt-0.5 h-4 w-4 shrink-0" />{t("financial.directNote")}</p>
      </section>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <ReportPanel tone="teal" icon={Wallet} title={t("financial.customerTitle")} description={t("financial.customerDescription")}><FinancialAmountList amounts={amounts} fields={["onlineCollected", "onlineRefunded", "onlineNet", "securityDeposit", "deliveryFee", "promotionDiscount"]} /></ReportPanel>
        <ReportPanel icon={Landmark} title={t("financial.settlementTitle")} description={t("financial.settlementDescription")}><FinancialAmountList amounts={amounts} fields={["escrowHeld", "platformFeePlanned", "platformFeeRecorded", "ownerWalletNet", "sponsorSubsidy"]} /></ReportPanel>
        <ReportPanel tone="amber" icon={Banknote} title={t("financial.surchargesTitle")} description={t("financial.surchargesDescription")} className="lg:col-span-2"><FinancialAmountList amounts={amounts} fields={["surcharges", "surchargesPaid", "surchargesOutstanding"]} /></ReportPanel>
      </div>
    </div>
  </Modal>;
}
