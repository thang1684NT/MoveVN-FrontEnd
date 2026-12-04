import { Eye, ReceiptText } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";
import StatusBadge from "@/components/dashboard/StatusBadge";
import type { BookingReportRow } from "../types";
import { bookingReportLabels, moneyFormat, reportDateTime } from "../reportUtils";

const surfaces = {
  amber: "border-amber-200 border-l-amber-400 bg-amber-50/70 dark:border-amber-900/60 dark:border-l-amber-500 dark:bg-amber-950/20",
  blue: "border-blue-200 border-l-blue-400 bg-blue-50/70 dark:border-blue-900/60 dark:border-l-blue-500 dark:bg-blue-950/20",
  brand: "border-brand-200 border-l-brand-400 bg-brand-50/70 dark:border-brand-900/60 dark:border-l-brand-500 dark:bg-brand-950/20",
  emerald: "border-emerald-200 border-l-emerald-400 bg-emerald-50/70 dark:border-emerald-900/60 dark:border-l-emerald-500 dark:bg-emerald-950/20",
  rose: "border-rose-200 border-l-rose-400 bg-rose-50/70 dark:border-rose-900/60 dark:border-l-rose-500 dark:bg-rose-950/20",
  slate: "border-ui-border border-l-slate-300 bg-surface-subtle dark:border-l-slate-600",
} as const;

const statusTones: Record<string, keyof typeof surfaces> = {
  Pending: "amber",
  Approved: "blue",
  DepositPaid: "blue",
  Confirmed: "blue",
  InProgress: "brand",
  Returning: "brand",
  Returned: "emerald",
  Completed: "emerald",
  Cancelled: "rose",
  Rejected: "rose",
};

export default function BookingMoneyRow({ row, onOpenMoney, onOpenRecord }: { row: BookingReportRow; onOpenMoney: () => void; onOpenRecord: () => void }) {
  const { t } = useTranslation("reporting");
  const cancelled = row.status === "Cancelled" || row.status === "Rejected";
  const tone = statusTones[row.status] ?? "slate";
  return <article aria-label={row.bookingCode} className={`min-w-0 rounded-xl border border-l-4 p-4 ${surfaces[tone]}`}>
    <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
      <div className="min-w-0 flex-1 basis-56"><h3 className="break-words text-sm font-semibold">{row.bookingCode} · {row.vehicleName}</h3><p className="mt-1 break-words text-xs leading-5 text-text-secondary">{row.customerName} · {t("bookingReport.ownerPrefix", { name: row.ownerName })}</p><p className="mt-1 text-xs tabular-nums text-text-muted">{reportDateTime(row.startDate)} – {reportDateTime(row.endDate)}</p></div>
      <StatusBadge tone={tone} className="max-w-full">{bookingReportLabels[row.status] ?? row.status}</StatusBadge>
    </div>
    {cancelled && <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">{t("reportUi.cancelledPreview")}</p>}
    {row.financials ? <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-ui-border pt-3 lg:grid-cols-4">{(["bookingValue", "depositRequired", "directPaymentPlanned", "platformFeeRecorded"] as const).map(key => <div key={key} className="min-w-0"><dt className="text-xs leading-5 text-text-secondary">{t(`financial.fields.${key}`)}</dt><dd className="mt-1 break-words text-sm font-semibold tabular-nums">{moneyFormat.format(row.financials![key])}</dd></div>)}</dl> : <p className="mt-3 text-xs text-text-secondary">{t("financial.unavailable")}</p>}
    <div className="mt-3 flex flex-wrap justify-end gap-2">
      {row.financials && <Button size="sm" variant="outline" aria-haspopup="dialog" aria-label={t("reportUi.openMoneyAria", { code: row.bookingCode })} onClick={event => { event.currentTarget.focus(); onOpenMoney(); }}><ReceiptText className="h-4 w-4" />{t("reportUi.openMoney")}</Button>}
      <Button id={`financial-booking-${row.id}`} size="sm" variant="secondary" aria-haspopup="dialog" onClick={event => { event.currentTarget.focus(); onOpenRecord(); }}><Eye className="h-4 w-4" />{t("financial.openBooking")}</Button>
    </div>
  </article>;
}
