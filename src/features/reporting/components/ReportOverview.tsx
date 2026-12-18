import { AlertCircle, CalendarCheck, Car, CheckCircle2, Trophy, TrendingUp, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import ReportPanel from "./ReportPanel";
import type { StatisticalReport } from "../types";
import { moneyFormat, numberFormat, reportLabels } from "../reportUtils";
import BookingFinancialSummary from "./BookingFinancialSummary";
import ReportBreakdownPanel from "./ReportBreakdownPanel";
import ReportComparison from "./ReportComparison";
import ReportDialogButton from "./ReportDialogButton";
import ReportMetric from "./ReportMetric";
import ReportTrendChart from "./ReportTrendChart";

export default function ReportOverview({ report }: { report: StatisticalReport }) {
  const { t } = useTranslation("reporting");
  const s = report.summary, p = report.previousSummary;
  const th = "whitespace-nowrap px-4 py-3 text-left text-xs font-semibold text-text-secondary";
  const td = "px-4 py-3 text-sm tabular-nums";
  return <div className="space-y-4">
    <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2 xl:grid-cols-4" aria-label={t("reportUi.keyMetrics")}>
      <ReportMetric highlight label={t("statistical.metrics.recordedRevenue")} icon={TrendingUp} value={moneyFormat.format(s.recordedRevenue)} tone="brand" description={<ReportComparison current={s.recordedRevenue} previous={p.recordedRevenue} />} />
      <ReportMetric label={t("statistical.metrics.bookingsCreated")} icon={CalendarCheck} value={numberFormat.format(s.bookingsCreated)} tone="blue" description={<ReportComparison current={s.bookingsCreated} previous={p.bookingsCreated} />} />
      <ReportMetric label={t("statistical.metrics.newUsers")} icon={Users} value={numberFormat.format(s.newUsers)} description={<ReportComparison current={s.newUsers} previous={p.newUsers} />} />
      <ReportMetric label={t("statistical.metrics.newVehicles")} icon={Car} value={numberFormat.format(s.newVehicles)} tone="amber" description={<ReportComparison current={s.newVehicles} previous={p.newVehicles} />} />
    </div>
    <dl className="grid grid-cols-2 gap-x-5 gap-y-4 rounded-xl border border-ui-border bg-surface-card px-4 py-3 lg:grid-cols-4">{[
      { label: t("statistical.metrics.completionRate"), value: `${s.completionRate}%`, icon: CheckCircle2 },
      { label: t("statistical.metrics.cancellationRate"), value: `${s.cancellationRate}%`, icon: AlertCircle },
      { label: t("statistical.metrics.bookingValue"), value: moneyFormat.format(s.bookingValue), icon: CalendarCheck, scope: t("statistical.metrics.bookingValueDescription") },
      { label: t("statistical.metrics.completionEvents"), value: numberFormat.format(s.completionEvents), icon: CheckCircle2 },
    ].map(({ label, value, icon: Icon, scope }) => <div key={label} className="flex min-w-0 items-start gap-2"><Icon className="mt-1 h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" /><div className="min-w-0"><dt className="text-xs text-text-secondary">{label}</dt><dd className="mt-1 break-words text-base font-semibold tabular-nums">{value}</dd>{scope && <dd className="text-xs text-text-secondary">{scope}</dd>}</div></div>)}</dl>
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      <ReportTrendChart key={`business-${report.period.granularity}`} points={report.trend} title={t("statistical.charts.businessTrend")} />
      <ReportBreakdownPanel icon={CalendarCheck} limit={4} title={t("statistical.breakdowns.bookingStatusesTitle")} description={t("statistical.breakdowns.bookingStatusesDescription")} items={report.bookingStatuses} />
    </div>
    <BookingFinancialSummary amounts={report.bookingFinancials} />
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      <ReportPanel icon={Trophy} title={t("statistical.topVehicles.title")} description={t("reportUi.topVehiclesPreview")} action={<ReportDialogButton title={t("statistical.topVehicles.title")} label={t("reportUi.viewAll")} icon={Trophy} wide>
        <p className="mb-4 text-sm text-text-secondary">{t("statistical.topVehicles.description")}</p>
        <div className="overflow-x-auto"><table className="w-full min-w-[800px]"><thead className="bg-surface-subtle"><tr>{[t("statistical.headers.vehicleId"), t("statistical.headers.vehicle"), t("statistical.headers.vehicleType"), t("statistical.headers.newBookings"), t("statistical.headers.completedBookings"), t("statistical.headers.completedValue")].map(label => <th key={label} scope="col" className={th}>{label}</th>)}</tr></thead><tbody className="divide-y divide-ui-border">{report.topVehicles.map(vehicle => <tr key={vehicle.vehicleId}><td className={td}>#{vehicle.vehicleId}</td><td className={td}><strong>{vehicle.vehicleName}</strong></td><td className={td}>{reportLabels[vehicle.vehicleType] ?? vehicle.vehicleType}</td><td className={td}>{vehicle.bookingsCreated}</td><td className={td}>{vehicle.completedBookings}</td><td className={`${td} whitespace-nowrap text-right font-semibold`}>{moneyFormat.format(vehicle.completedBookingValue)}</td></tr>)}</tbody></table></div>
        {!report.topVehicles.length && <p className="py-6 text-center text-sm text-text-secondary">{t("statistical.topVehicles.empty")}</p>}
      </ReportDialogButton>}>
        {report.topVehicles.length > 0 && <div className="mb-3 flex justify-between gap-3 border-b border-ui-border pb-2 text-xs text-text-secondary"><span>{t("statistical.headers.vehicle")}</span><span className="text-right">{t("statistical.headers.completedValue")}</span></div>}
        <ol className="divide-y divide-ui-border">{report.topVehicles.slice(0, 3).map((vehicle, index) => <li key={vehicle.vehicleId} className="flex min-w-0 flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-xs font-bold text-brand-700 dark:bg-brand-950/40 dark:text-brand-300">{index + 1}</span><div className="min-w-0 flex-1 basis-32"><p className="break-words text-sm font-semibold">{vehicle.vehicleName}</p><p className="mt-1 text-xs text-text-secondary">{reportLabels[vehicle.vehicleType] ?? vehicle.vehicleType} · {t("reportUi.completedCount", { count: vehicle.completedBookings })}</p></div><strong className="max-w-full break-words text-sm tabular-nums">{moneyFormat.format(vehicle.completedBookingValue)}</strong></li>)}</ol>
        {!report.topVehicles.length && <p className="py-6 text-center text-sm text-text-secondary">{t("statistical.topVehicles.empty")}</p>}
      </ReportPanel>
      <ReportBreakdownPanel icon={Car} tone="sky" title={t("statistical.breakdowns.vehicleTypesTitle")} description={t("statistical.breakdowns.vehicleTypesDescription")} items={report.vehicleTypes} />
    </div>
  </div>;
}
