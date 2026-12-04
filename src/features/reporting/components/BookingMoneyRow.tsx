import { Eye, ReceiptText } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";
import type { BookingReportRow } from "../types";
import { bookingReportLabels, moneyFormat, reportDateTime } from "../reportUtils";

export default function BookingMoneyRow({ row, onOpenMoney, onOpenRecord }: { row: BookingReportRow; onOpenMoney: () => void; onOpenRecord: () => void }) {
  const { t } = useTranslation("reporting");
  const cancelled = row.status === "Cancelled" || row.status === "Rejected";
  return <article aria-label={row.bookingCode} className="min-w-0 rounded-xl border border-ui-border bg-surface-card p-4">
    <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
      <div className="min-w-0 flex-1 basis-56"><h3 className="break-words text-sm font-semibold">{row.bookingCode} · {row.vehicleName}</h3><p className="mt-1 break-words text-xs leading-5 text-text-secondary">{row.customerName} · {t("bookingReport.ownerPrefix", { name: row.ownerName })}</p><p className="mt-1 text-xs tabular-nums text-text-muted">{reportDateTime(row.startDate)} – {reportDateTime(row.endDate)}</p></div>
      <span className={`max-w-full rounded-full px-2.5 py-1 text-xs font-medium ${cancelled ? "bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-300" : "bg-surface-subtle text-text-secondary"}`}>{bookingReportLabels[row.status] ?? row.status}</span>
    </div>
    {cancelled && <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">{t("reportUi.cancelledPreview")}</p>}
    {row.financials ? <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-ui-border pt-3 lg:grid-cols-4">{(["bookingValue", "depositRequired", "directPaymentPlanned", "platformFeeRecorded"] as const).map(key => <div key={key} className="min-w-0"><dt className="text-xs leading-5 text-text-secondary">{t(`financial.fields.${key}`)}</dt><dd className="mt-1 break-words text-sm font-semibold tabular-nums">{moneyFormat.format(row.financials![key])}</dd></div>)}</dl> : <p className="mt-3 text-xs text-text-secondary">{t("financial.unavailable")}</p>}
    <div className="mt-3 flex flex-wrap justify-end gap-2">
      {row.financials && <Button size="sm" variant="outline" aria-haspopup="dialog" aria-label={t("reportUi.openMoneyAria", { code: row.bookingCode })} onClick={event => { event.currentTarget.focus(); onOpenMoney(); }}><ReceiptText className="h-4 w-4" />{t("reportUi.openMoney")}</Button>}
      <Button id={`financial-booking-${row.id}`} size="sm" variant="secondary" aria-haspopup="dialog" onClick={event => { event.currentTarget.focus(); onOpenRecord(); }}><Eye className="h-4 w-4" />{t("financial.openBooking")}</Button>
    </div>
  </article>;
}
