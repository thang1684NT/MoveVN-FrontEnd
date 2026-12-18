import { useState } from "react";
import { ArrowUpRight, Banknote, Landmark, ReceiptText, Wallet } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";
import type { BookingFinancialAmounts } from "../types";
import { moneyFormat } from "../reportUtils";
import FinancialDetailsModal from "./FinancialDetailsModal";

export default function BookingFinancialSummary({ amounts }: { amounts?: BookingFinancialAmounts }) {
  const { t } = useTranslation("reporting");
  const [open, setOpen] = useState(false);
  if (!amounts) return <p role="status" className="rounded-lg border border-ui-border bg-surface-card p-4 text-sm text-text-secondary">{t("financial.unavailable")}</p>;
  const metrics = [
    { key: "depositRequired", icon: ReceiptText, color: "text-blue-600 dark:text-blue-400" },
    { key: "directPaymentPlanned", icon: Banknote, color: "text-amber-600 dark:text-amber-400" },
    { key: "onlineNet", icon: Wallet, color: "text-emerald-600 dark:text-emerald-400" },
    { key: "platformFeeRecorded", icon: Landmark, color: "text-brand-600 dark:text-brand-400" },
  ] as const;
  return <section aria-label={t("financial.title")} data-tone="teal" className="ops-dash-card report-panel min-w-0 overflow-hidden">
    <div className="report-section-heading flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5">
      <div className="flex min-w-0 items-center gap-3"><span className="ops-dash-icon"><Wallet className="h-[18px] w-[18px]" /></span><div className="min-w-0"><h2 className="text-base font-bold">{t("financial.title")}</h2><p className="mt-0.5 text-xs leading-relaxed text-text-muted">{t("reportUi.moneyScope")}</p></div></div>
      <Button size="sm" variant="outline" aria-haspopup="dialog" onClick={event => { event.currentTarget.focus(); setOpen(true); }}>{t("reportUi.moneyDetails")}<ArrowUpRight className="h-4 w-4" /></Button>
    </div>
    <dl className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">{metrics.map(({ key, icon: Icon, color }, index) => <div key={key} className={`min-w-0 px-4 py-4 sm:px-5 ${index ? "border-t border-ui-border xl:border-l xl:border-t-0" : ""} ${index % 2 ? "sm:border-l" : ""} ${index > 1 ? "sm:border-t" : "sm:border-t-0"}`}>
      <dt className="flex items-start gap-2 text-sm font-medium text-text-secondary"><Icon className={`h-4 w-4 shrink-0 ${color}`} aria-hidden="true" />{t(`financial.fields.${key}`)}</dt>
      <dd className="mt-2 break-words text-2xl font-bold tabular-nums">{moneyFormat.format(amounts[key])}</dd>
    </div>)}</dl>
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ui-border bg-surface-base/60 px-4 py-2.5 text-xs sm:px-5">
      <span className="text-text-secondary">{t("financial.fields.bookingValue")} · {t("financial.projectedScope")}</span>
      <strong className="tabular-nums">{moneyFormat.format(amounts.bookingValue)}</strong>
    </div>
    <FinancialDetailsModal amounts={amounts} open={open} onClose={() => setOpen(false)} />
  </section>;
}
