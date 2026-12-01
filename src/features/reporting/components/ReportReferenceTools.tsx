import { Activity, CircleHelp, Table2 } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import type { StatisticalReport } from "../types";
import { moneyFormat } from "../reportUtils";
import ReportDialogButton from "./ReportDialogButton";

export default function ReportReferenceTools({ report, showSnapshot }: { report: StatisticalReport; showSnapshot: boolean }) {
  const { t } = useTranslation("reporting");
  const columns = ["period", "newBookings", "firstCompletion", "revenue", "newUsers", "newVehicles", "newTickets"];
  return <section aria-label={t("reportUi.referenceTools")} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-ui-border px-4 py-3">
    <p className="flex items-center gap-2 text-xs font-medium text-text-secondary"><CircleHelp className="h-4 w-4" />{t("reportUi.referenceTools")}</p>
    <div className="flex max-w-full flex-wrap gap-2">
      {showSnapshot && <ReportDialogButton title={t("statistical.snapshot.title")} icon={Activity} wide>
        <p className="mb-5 rounded-lg bg-surface-subtle p-3 text-sm leading-6 text-text-secondary">{t("statistical.snapshot.description")}</p>
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[
          [t("statistical.snapshot.activeUsers"), `${report.snapshot.activeUsers}/${report.snapshot.totalUsers}`],
          [t("statistical.snapshot.approvedVehicles"), `${report.snapshot.approvedVehicles}/${report.snapshot.totalVehicles}`],
          [t("statistical.snapshot.pendingVehicles"), report.snapshot.pendingVehicles], [t("statistical.snapshot.pendingBookings"), report.snapshot.pendingBookings],
          [t("statistical.snapshot.activeBookings"), report.snapshot.activeBookings], [t("statistical.snapshot.openTickets"), `${report.snapshot.openTickets}/${report.snapshot.unassignedTickets}`],
          [t("statistical.snapshot.urgentTickets"), report.snapshot.urgentTickets], [t("statistical.snapshot.openDisputes"), report.snapshot.openDisputes],
        ].map(([label, value]) => <div key={label} className="min-w-0 rounded-lg border border-ui-border p-4"><dt className="text-xs text-text-secondary">{label}</dt><dd className="mt-2 break-words text-2xl font-semibold tabular-nums">{value}</dd></div>)}</dl>
      </ReportDialogButton>}
      {showSnapshot && <ReportDialogButton title={t("statistical.detail.title")} icon={Table2} wide>
        <div className="overflow-x-auto"><table className="w-full min-w-[900px]"><thead className="bg-surface-subtle"><tr>{columns.map(key => <th key={key} scope="col" className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold text-text-secondary">{t(`statistical.headers.${key}`)}</th>)}</tr></thead><tbody className="divide-y divide-ui-border">{report.trend.map(point => <tr key={point.period}><td className="whitespace-nowrap px-4 py-3 text-sm">{point.label}</td>{[point.bookingsCreated, point.completionEvents, moneyFormat.format(point.recordedRevenue), point.newUsers, point.newVehicles, point.ticketsCreated].map((value, index) => <td key={index} className="whitespace-nowrap px-4 py-3 text-sm tabular-nums">{value}</td>)}</tr>)}</tbody></table></div>
        {!report.trend.length && <p className="py-6 text-center text-sm text-text-secondary">{t("explorer.empty")}</p>}
      </ReportDialogButton>}
      <ReportDialogButton title={t("statistical.methodology.title")} icon={CircleHelp}>
        <ul className="list-disc space-y-4 pl-5 text-sm leading-6 text-text-secondary">
          <li><Trans t={t} i18nKey="statistical.methodology.methodology1" components={{ strong: <strong /> }} /></li>
          <li><Trans t={t} i18nKey="statistical.methodology.methodology2" components={{ strong: <strong /> }} /></li>
          {([3, 4, 5, 6] as const).map(index => <li key={index}>{t(`statistical.methodology.methodology${index}`)}</li>)}
        </ul>
      </ReportDialogButton>
    </div>
  </section>;
}
