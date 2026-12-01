import { Activity, ArrowRight, BarChart3, CalendarCheck, ReceiptText, XCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import StatCard from "@/components/dashboard/StatCard";
import { getFormatLocale } from "@/i18n/formatLocale";
import AnalyticsPanel from "./AnalyticsPanel";
import OwnerIncomeSummary from "./OwnerIncomeSummary";
import OwnerTrendChart from "./OwnerTrendChart";
import { bookingStatusKeys, comparison, money, number, percent, type AnalyticsFilters, type OwnerAnalytics } from "./types";

export function OwnerAnalyticsOverview({ report, granularity, onGranularityChange, vehicleId }: {
  report: OwnerAnalytics;
  granularity: AnalyticsFilters["granularity"];
  onGranularityChange: (granularity: AnalyticsFilters["granularity"]) => void;
  vehicleId?: number;
}) {
  const { t } = useTranslation("owner");
  const { summary, previousSummary, comparisonPeriod } = report;
  const indicators = [
    { label: t("analytics.metrics.confirmedBookings"), value: number(summary.confirmedBookings), icon: CalendarCheck,
      tone: "brand", note: comparison(summary.confirmedBookings, previousSummary.confirmedBookings) },
    { label: t("analytics.metrics.completedTrips"), value: number(summary.completedTrips), icon: Activity,
      tone: "emerald", note: comparison(summary.completedTrips, previousSummary.completedTrips) },
    { label: t("analytics.metrics.bookedDays"), value: percent(summary.utilizationRate), icon: BarChart3,
      tone: "blue", note: t("analytics.metrics.bookedDaysComparison", { booked: summary.bookedDays, fleet: summary.fleetDays }) },
    { label: t("analytics.metrics.cancellationRate"), value: percent(summary.cancellationRate), icon: XCircle,
      tone: "amber", note: t("analytics.metrics.cancellationComparison", { cancelled: summary.cancelledBookings, rejected: summary.rejectedBookings }) },
  ] as const;

  return <>
    <OwnerIncomeSummary summary={summary} previousSummary={previousSummary} comparisonPeriod={comparisonPeriod}
      period={report.period} vehicle={report.vehicleOptions.find(vehicle => vehicle.vehicleId === vehicleId)} />
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {indicators.map(({ label, value, icon, tone, note }) => <StatCard key={label} className="h-full !p-3 sm:!p-4"
        label={label} value={value} icon={icon} tone={tone} description={note} />)}
    </div>
    <OwnerTrendChart points={report.trend} overview={{ granularity, onGranularityChange }} />
  </>;
}

export function OwnerRecentBookings({ report, bookingsQuery }: { report: OwnerAnalytics; bookingsQuery: string }) {
  const { t } = useTranslation(["owner", "booking"]);
  const date = new Intl.DateTimeFormat(getFormatLocale(), { timeZone: "Asia/Ho_Chi_Minh" });
  const vehicleNames = new Map(report.vehicleOptions.map(vehicle => [vehicle.vehicleId, vehicle.name]));
  const bookings = report.recentBookings ?? [];
  return <AnalyticsPanel icon={ReceiptText} title={t("analytics.overview.recentBookings")}
    action={<Link to={{ search: bookingsQuery }} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 dark:text-brand-300">
      {t("analytics.overview.allBookings")}<ArrowRight size={14} aria-hidden="true" />
    </Link>}>
    {bookings.length ? <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-text-secondary"><tr>
          {(["analytics.bookingReport.columns.code", "analytics.bookingReport.columns.status", "analytics.bookingReport.columns.rental"] as const).map((column, index) => <th key={column}
            scope="col" className={`px-3 py-2.5 ${index > 1 ? "text-right" : "text-left"}`}>{t(column)}</th>)}
        </tr></thead>
        <tbody className="divide-y divide-ui-border">{bookings.map(booking => {
          const query = new URLSearchParams(bookingsQuery);
          query.set("financialKeyword", booking.bookingCode);
          query.set("financialBooking", String(booking.id));
          return <tr key={booking.id}>
          <td className="px-3 py-2.5"><Link to={{ search: query.toString() }} aria-haspopup="dialog" className="font-semibold text-brand-700 hover:underline dark:text-brand-300">{booking.bookingCode}</Link>
            <span className="mt-1 block text-xs text-text-muted">{vehicleNames.get(booking.vehicleId) ?? `#${booking.vehicleId}`} · {date.format(new Date(booking.createdAt))}</span></td>
          <td className="px-3 py-2.5">{t(`booking:status.${bookingStatusKeys[booking.status]}`, { defaultValue: booking.status })}</td>
          <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">{money(booking.totalAmount)}</td>
        </tr>;
        })}</tbody>
      </table>
    </div> : <p className="py-4 text-sm text-text-muted">{t("analytics.bookingReport.empty")}</p>}
  </AnalyticsPanel>;
}
