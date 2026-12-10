import { Camera, CheckCircle2, ClipboardCheck, Clock3, Gauge, Fuel } from "lucide-react";
import { memo } from "react";
import { useTranslation } from "react-i18next";
import InspectionComparison from "@/features/booking/components/InspectionComparison";
import type { InspectionReportResponse } from "@/features/booking/types";
import { getFormatLocale } from "@/i18n/formatLocale";

function DisputeInspectionReview({ reports }: { reports: InspectionReportResponse[] }) {
  const { t } = useTranslation("disputes");
  const latest = (type: string) => reports.filter(report => report.type === type)
    .sort((a, b) => (b.version ?? 1) - (a.version ?? 1) || +new Date(b.createdAt) - +new Date(a.createdAt))[0];
  const before = latest("CheckIn"), after = latest("CheckOut");
  const money = (amount = 0) => `${amount.toLocaleString(getFormatLocale())}đ`;
  const date = (value: string) => new Date(value).toLocaleString(getFormatLocale(), {
    day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
  });

  return <section className="dispute-section dispute-inspections" aria-labelledby="dispute-inspections-title">
    <header className="border-b border-ui-border px-5 py-4">
      <h3 id="dispute-inspections-title" className="flex items-center gap-2 font-semibold text-text-primary"><ClipboardCheck className="h-5 w-5 text-brand-600" />{t("detail.reportsTitle")}</h3>
      <p className="mt-1 text-sm text-text-muted">{t("inspectionReview.hint")}</p>
    </header>
    <div className="space-y-5 p-4 sm:p-5">
      <div className="grid gap-3 sm:grid-cols-2">
        {([before, after] as const).map((report, index) => <article key={index} className="min-w-0 rounded-lg bg-surface-base p-4">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-text-primary">{t(index === 0 ? "detail.reportCheckIn" : "detail.reportCheckOut")}</h4>
          </div>
          {report ? <>
            <p className="mt-1 text-xs text-text-muted">{date(report.createdAt)}</p>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2"><dt className="flex items-center gap-1.5 text-text-muted"><Gauge className="h-4 w-4" />{t("inspectionReview.odometer")}</dt><dd className="font-semibold tabular-nums">{report.odometerKm?.toLocaleString(getFormatLocale()) ?? "—"} km</dd></div>
              <div className="flex items-center justify-between gap-2"><dt className="flex items-center gap-1.5 text-text-muted"><Fuel className="h-4 w-4" />{t("inspectionReview.fuel")}</dt><dd className="font-semibold">{report.fuelLevel || "—"}</dd></div>
              <div><dt className="sr-only">{t("detail.condition")}</dt><dd className={report.damageNoted ? "text-amber-700 dark:text-amber-300" : "text-text-secondary"}>{t(report.damageNoted ? "detail.damageNoted" : "detail.damageNone")}</dd></div>
            </dl>
            {report.damageDescription && <p className="mt-3 whitespace-pre-line break-words text-sm text-text-secondary">{report.damageDescription}</p>}
            {report.actualReturnAt && <p className="mt-3 text-xs text-text-secondary">{t("detail.actualReturnAt")} {date(report.actualReturnAt)}</p>}
            <p className="mt-4 flex items-center gap-1.5 border-t border-ui-border pt-3 text-xs text-text-secondary">{report.isCustomerConfirmed ? <CheckCircle2 className="h-4 w-4 text-brand-600" /> : <Clock3 className="h-4 w-4" />}{t(report.isCustomerConfirmed ? "detail.reportConfirmed" : "detail.reportUnconfirmed")}</p>
          </> : <p className="mt-4 text-sm text-text-muted">{t("inspectionReview.missingReport")}</p>}
        </article>)}
      </div>
      {before?.odometerKm != null && after?.odometerKm != null && after.odometerKm >= before.odometerKm && <p className="rounded-lg border border-ui-border px-4 py-3 text-sm text-text-secondary">{t("inspectionReview.distance", { km: (after.odometerKm - before.odometerKm).toLocaleString(getFormatLocale()) })}</p>}
      {before?.images.length || after?.images.length ? <InspectionComparison before={before?.images ?? []} after={after?.images ?? []} /> : <div className="flex items-center gap-2 rounded-lg bg-surface-base p-4 text-sm text-text-muted"><Camera className="h-5 w-5" />{t("inspectionReview.noPhotos")}</div>}
      {after && <details className="dispute-fees-disclosure">
        <summary>{t("inspectionReview.fees")}</summary>
        <dl className="space-y-2 border-t border-ui-border p-4 text-sm text-text-secondary">
          <div className="flex justify-between gap-3"><dt>{t("detail.lateReturn")}</dt><dd className="tabular-nums">{money(after.lateReturnFee)}</dd></div>
          <div className="flex justify-between gap-3"><dt>{t("detail.excessKm")}</dt><dd className="tabular-nums">{money(after.excessMileageFee)}</dd></div>
          {(after.additionalSurcharges ?? []).map(fee => <div key={fee.termId}><div className="flex justify-between gap-3"><dt>{fee.name}</dt><dd className="tabular-nums">{money(fee.amount)}</dd></div>{fee.note && <p className="text-xs text-text-muted">{fee.note}</p>}</div>)}
          <div className="flex justify-between gap-3 border-t border-ui-border pt-2"><dt>{t("detail.pendingSurcharge")}</dt><dd>{money(after.pendingSurchargeAmount)}</dd></div>
          <div className="flex justify-between gap-3"><dt>{t("detail.paidSurcharge")}</dt><dd>{money(after.paidSurchargeAmount)}</dd></div>
          <div className="flex justify-between gap-3 font-semibold"><dt>{t("detail.outstandingSurcharge")}</dt><dd>{money(after.outstandingSurchargeAmount)}</dd></div>
        </dl>
      </details>}
    </div>
  </section>;
}

export default memo(DisputeInspectionReview);
