import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";
import { AlertCircle, CalendarCheck, CheckCircle2, Eye, TrendingUp } from "lucide-react";
import Button from "@/components/common/Button";
import SectionPanel from "@/components/dashboard/SectionPanel";
import StatCard from "@/components/dashboard/StatCard";
import { getAllBookings } from "@/features/booking/bookingService";
import type { BookingResponse } from "@/features/booking/types";
import { moneyFormat, numberFormat, reportDateTime } from "../reportUtils";
import type { StatisticalReport } from "../types";
import ReportTrendChart from "./ReportTrendChart";
import StatusDonutChart from "./StatusDonutChart";
import BookingStageBars from "./BookingStageBars";
import BookingFinancialSummary from "./BookingFinancialSummary";

function Comparison({ current, previous }: { current: number; previous: number }) {
  const { t } = useTranslation("reporting");
  const change = previous === 0 ? null : (current - previous) / Math.abs(previous) * 100;
  return <span className="text-xs text-text-secondary">{change === null ? current === 0 ? t("statistical.comparison.none") : t("statistical.comparison.noPrevious") : t("statistical.comparison.change", { change: `${change > 0 ? "+" : ""}${change.toFixed(1)}` })}</span>;
}

export default function BookingsOverviewTab({ report, onOpenList, onOpenFinancials }: { report: StatisticalReport; onOpenList: (status?: string) => void; onOpenFinancials: () => void }) {
  const { t } = useTranslation("reporting");
  const location = useLocation();
  const basePath = location.pathname.startsWith("/staff") ? "/staff" : "/admin";
  const [pending, setPending] = useState<BookingResponse[]>([]);
  const [pendingLoading, setPendingLoading] = useState(true);
  const [pendingError, setPendingError] = useState(false);
  const s = report.summary;
  const p = report.previousSummary;

  useEffect(() => {
    let cancelled = false;
    setPendingLoading(true);
    getAllBookings({ page: 1, pageSize: 5, status: "Pending" })
      .then(result => { if (!cancelled) { setPending(result.items); setPendingError(false); } })
      .catch(() => { if (!cancelled) setPendingError(true); })
      .finally(() => { if (!cancelled) setPendingLoading(false); });
    return () => { cancelled = true; };
  }, []);

  return <div className="space-y-5">
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label={t("statistical.metrics.bookingsCreated")} icon={CalendarCheck} tone="blue" value={numberFormat.format(s.bookingsCreated)} description={<Comparison current={s.bookingsCreated} previous={p.bookingsCreated} />} />
      <StatCard label={t("statistical.metrics.recordedRevenue")} icon={TrendingUp} tone="emerald" value={moneyFormat.format(s.recordedRevenue)} description={<Comparison current={s.recordedRevenue} previous={p.recordedRevenue} />} />
      <StatCard label={t("statistical.metrics.completionRate")} icon={CheckCircle2} tone="emerald" value={`${s.completionRate}%`} description={t("statistical.metrics.completionRateDescription", { completed: s.completedBookings, created: s.bookingsCreated })} />
      <StatCard label={t("statistical.metrics.cancellationRate")} icon={AlertCircle} tone="rose" value={`${s.cancellationRate}%`} description={t("statistical.metrics.cancellationRateDescription", { cancelled: s.cancelledBookings, rejected: s.rejectedBookings })} />
    </div>

    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-text-secondary">
      <span>{t("bookingsWorkspace.overview.note")}</span>
      <span className="hidden text-ui-border sm:inline" aria-hidden="true">|</span>
      <span>{t("statistical.snapshot.activeBookings")}: <strong className="tabular-nums text-text-primary">{numberFormat.format(report.snapshot.activeBookings)}</strong></span>
      <span>{t("statistical.snapshot.pendingBookings")}: <strong className="tabular-nums text-text-primary">{numberFormat.format(report.snapshot.pendingBookings)}</strong></span>
    </div>

    <BookingFinancialSummary amounts={report.bookingFinancials} compact />
    <Button variant="outline" onClick={onOpenFinancials}>{t("financial.viewDetails")}</Button>
    <div className="grid items-stretch gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(320px,1fr)]">
      <ReportTrendChart key={`booking-trend-${report.period.granularity}`} points={report.trend} title={t("bookingsWorkspace.overview.trendTitle")} metrics={["bookingsCreated", "recordedRevenue", "completionEvents"]} />
      <SectionPanel title={t("bookingsWorkspace.overview.statusTitle")} description={t("bookingsWorkspace.overview.statusDescription")} className="h-full" contentClassName="flex h-full flex-col justify-center">
        <StatusDonutChart items={report.bookingStatuses} onSelect={onOpenList} />
      </SectionPanel>
    </div>

    <div className="grid items-stretch gap-5 xl:grid-cols-2">
      <SectionPanel title={t("bookingsWorkspace.overview.stagesTitle")} description={t("bookingsWorkspace.overview.stagesDescription")} className="h-full">
        <BookingStageBars items={report.bookingStatuses} />
      </SectionPanel>
      <SectionPanel
        title={t("bookingsWorkspace.overview.pendingTitle")}
        description={t("bookingsWorkspace.overview.pendingDescription")}
        className="h-full"
        contentClassName="p-0"
        action={<Button size="sm" variant="outline" onClick={() => onOpenList("Pending")}>{t("bookingsWorkspace.overview.openList")}</Button>}
      >
        {pendingError ? <p className="px-5 py-6 text-sm text-text-secondary">{t("bookingsWorkspace.overview.pendingError")}</p>
          : pendingLoading ? <p className="px-5 py-6 text-sm text-text-secondary">{t("bookingsWorkspace.overview.pendingLoading")}</p>
            : pending.length === 0 ? <p className="px-5 py-6 text-sm text-text-secondary">{t("bookingsWorkspace.overview.pendingEmpty")}</p>
              : <div className="ops-table-scroll overflow-x-auto">
                <table className="w-full min-w-[520px] table-fixed text-center text-xs">
                  <thead className="bg-surface-base text-[11px] font-bold uppercase tracking-[0.12em] text-text-muted">
                    <tr>
                      <th className="w-[22%] px-3 py-2.5">{t("bookingsWorkspace.overview.pendingHeaders.code")}</th>
                      <th className="w-[28%] px-3 py-2.5">{t("bookingsWorkspace.overview.pendingHeaders.customer")}</th>
                      <th className="w-[28%] px-3 py-2.5">{t("bookingsWorkspace.overview.pendingHeaders.period")}</th>
                      <th className="w-[14%] px-3 py-2.5">{t("bookingsWorkspace.overview.pendingHeaders.total")}</th>
                      <th className="w-[8%] px-3 py-2.5"><span className="sr-only">{t("bookingsWorkspace.overview.pendingHeaders.actions")}</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ui-border">
                    {pending.map(item => <tr key={item.id} className="transition hover:bg-surface-base/70">
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] font-bold text-text-primary">{item.bookingCode}</td>
                      <td className="truncate px-3 py-2.5 text-text-secondary">{item.customerName?.trim() || t("bookingsWorkspace.overview.pendingCustomerFallback", { id: item.customerId })}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-text-secondary"><p>{reportDateTime(item.startDate)}</p><p className="mt-0.5 text-text-muted">→ {reportDateTime(item.endDate)}</p></td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-semibold tabular-nums text-text-primary">{moneyFormat.format(item.totalAmount)}</td>
                      <td className="px-3 py-2.5"><Link to={`${basePath}/bookings/${item.id}`} className="inline-flex text-brand-600 hover:text-brand-800" aria-label={t("bookingsWorkspace.overview.pendingOpen", { code: item.bookingCode })}><Eye className="h-4 w-4" /></Link></td>
                    </tr>)}
                  </tbody>
                </table>
              </div>}
      </SectionPanel>
    </div>
  </div>;
}
