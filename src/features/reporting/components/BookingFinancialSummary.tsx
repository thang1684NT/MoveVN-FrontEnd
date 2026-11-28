import { Banknote, Landmark, ReceiptText, Wallet } from "lucide-react";
import { useTranslation } from "react-i18next";
import StatCard from "@/components/dashboard/StatCard";
import SectionPanel from "@/components/dashboard/SectionPanel";
import type { BookingFinancialAmounts } from "../types";
import { moneyFormat } from "../reportUtils";

type AmountKey = keyof BookingFinancialAmounts;

export function FinancialAmountList({ amounts, fields }: { amounts: BookingFinancialAmounts; fields: AmountKey[] }) {
  const { t } = useTranslation("reporting");
  return <dl className="divide-y divide-ui-border">
    {fields.map(field => <div key={field} className="flex flex-wrap items-start justify-between gap-x-5 gap-y-1 py-3 first:pt-0 last:pb-0">
      <dt className="min-w-0 flex-1 basis-48 text-sm font-medium">{t(`financial.fields.${field}`)}<span className="mt-1 block text-sm font-normal leading-5 text-text-secondary">{t(`financial.notes.${field}`)}</span></dt>
      <dd className="shrink-0 text-right text-base font-semibold tabular-nums">{moneyFormat.format(amounts[field])}</dd>
    </div>)}
  </dl>;
}

export default function BookingFinancialSummary({ amounts, compact = false }: { amounts?: BookingFinancialAmounts; compact?: boolean }) {
  const { t } = useTranslation("reporting");
  if (!amounts) return <p role="status" className="rounded-lg border border-ui-border bg-surface-card p-5 text-sm text-text-secondary">{t("financial.unavailable")}</p>;
  return <section aria-label={t("financial.title")} className="space-y-4">
    <div><h2 className="text-xl font-semibold">{t("financial.title")}</h2><p className="mt-1 text-sm leading-6 text-text-secondary">{t("financial.scope")}</p></div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label={t("financial.fields.bookingValue")} value={moneyFormat.format(amounts.bookingValue)} icon={ReceiptText} tone="blue" description={t("financial.notes.bookingValue")} />
      <StatCard label={t("financial.fields.onlineNet")} value={moneyFormat.format(amounts.onlineNet)} icon={Wallet} tone="emerald" description={t("financial.notes.onlineNet")} />
      <StatCard label={t("financial.fields.directPaymentPlanned")} value={moneyFormat.format(amounts.directPaymentPlanned)} icon={Banknote} tone="amber" description={t("financial.notes.directPaymentPlanned")} />
      <StatCard label={t("financial.fields.platformFeeRecorded")} value={moneyFormat.format(amounts.platformFeeRecorded)} icon={Landmark} tone="brand" description={t("financial.notes.platformFeeRecorded")} />
    </div>
    <SectionPanel title={t("financial.flowTitle")} description={t("financial.flowDescription")}>
      <div className="grid gap-3 md:grid-cols-3">
        {(["depositRequired", "directPaymentPlanned", "bookingValue"] as const).map((key, index) => <div key={key} className={`rounded-lg border p-4 ${index === 2 ? "border-brand-200 bg-brand-50 dark:border-brand-800 dark:bg-brand-950/30" : "border-ui-border bg-surface-subtle"}`}>
          <p className="text-sm font-medium text-text-secondary">{t(`financial.flow.${key}`)}</p>
          <p className="mt-2 break-words text-xl font-bold tabular-nums">{moneyFormat.format(amounts[key])}</p>
        </div>)}
      </div>
      <p className="mt-4 rounded-lg bg-surface-subtle p-3 text-sm leading-6 text-text-secondary">{t("financial.directNote")}</p>
    </SectionPanel>
    {!compact && <details className="rounded-xl border border-ui-border bg-surface-card p-4 sm:p-5">
      <summary className="cursor-pointer text-base font-semibold text-brand-700 dark:text-brand-300">{t("financial.breakdownTitle")}</summary>
      <div className="mt-4 grid items-start gap-4 xl:grid-cols-2">
      <SectionPanel title={t("financial.customerTitle")} description={t("financial.customerDescription")}>
        <FinancialAmountList amounts={amounts} fields={["onlineCollected", "onlineRefunded", "onlineNet", "securityDeposit", "deliveryFee", "promotionDiscount"]} />
      </SectionPanel>
      <SectionPanel title={t("financial.settlementTitle")} description={t("financial.settlementDescription")}>
        <FinancialAmountList amounts={amounts} fields={["escrowHeld", "platformFeePlanned", "platformFeeRecorded", "ownerWalletNet", "sponsorSubsidy"]} />
      </SectionPanel>
      <SectionPanel title={t("financial.surchargesTitle")} description={t("financial.surchargesDescription")} className="xl:col-span-2">
        <FinancialAmountList amounts={amounts} fields={["surcharges", "surchargesPaid", "surchargesOutstanding"]} />
      </SectionPanel>
      </div>
    </details>}
  </section>;
}
