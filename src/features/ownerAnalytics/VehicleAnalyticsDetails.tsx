import { useEffect, useState } from "react";
import { CalendarCheck, CarFront, Scale } from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import AnalyticsPanel from "./AnalyticsPanel";
import Button from "@/components/common/Button";
import { BookingPagination } from "@/features/booking/components/BookingListControls";
import { reportLabels } from "@/features/reporting/reportUtils";
import { getOwnerAnalytics } from "./service";
import { money, number, revenueChannels, type AnalyticsFilters, type OwnerAnalytics } from "./types";

const date = (value: string) => new Date(value).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short" });
const cell = "whitespace-nowrap px-4 py-3 text-center text-sm";

export function VehicleAnalyticsDetailPanel({ filters, initialData, system, basePath, vehicle, onBookingPage, onDisputePage }: {
  filters: AnalyticsFilters; initialData?: OwnerAnalytics; system: boolean; basePath: string;
  vehicle?: OwnerAnalytics["vehicleOptions"][number]; onBookingPage: (page: number) => void; onDisputePage: (page: number) => void;
}) {
  const { t } = useTranslation("owner");
  const [data, setData] = useState<OwnerAnalytics | null>(initialData ?? null);
  const [loading, setLoading] = useState(!initialData);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  useEffect(() => {
    if (initialData && (initialData.bookingHistory?.page ?? 1) === filters.bookingPage && (initialData.disputes?.page ?? 1) === filters.disputePage) {
      setData(initialData); setLoading(false); setError("");
      return;
    }
    const controller = new AbortController();
    setLoading(true); setData(null); setError("");
    getOwnerAnalytics(filters, controller.signal, system)
      .then(result => { if (!controller.signal.aborted) setData(result); })
      .catch(() => { if (!controller.signal.aborted) setError(t("analytics.errors.loadFailed")); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [filters, initialData, reload, system, t]);
  return <section aria-label={t("analytics.details.title")} aria-busy={loading} className="space-y-5">
    <AnalyticsPanel icon={CarFront} tone="brand" title={`${t("analytics.details.title")} · ${vehicle?.name ?? `#${filters.vehicleId}`}`} description={vehicle ? `${vehicle.licensePlate} · #${vehicle.vehicleId}` : undefined}>
      {loading && <p role="status" className="py-4 text-sm text-text-secondary">{t("analytics.details.loading")}</p>}
      {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 text-sm text-rose-700"><p>{error}</p><Button variant="secondary" onClick={() => setReload(value => value + 1)}>{t("analytics.actions.retry")}</Button></div>}
      {data && <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[
        [t(system ? "analytics.metrics.totalReceived" : "analytics.income.total"), system ? money(data.summary.totalReceived) : data.summary.revenue ? money(data.summary.revenue.afterFee) : "—"],
        [t(system ? "analytics.metrics.walletIncome" : "analytics.income.wallet"), system ? money(data.summary.walletIncome) : data.summary.revenue ? money(revenueChannels(data.summary.revenue).wallet) : "—"],
        [t("analytics.metrics.confirmedBookings"), number(data.summary.confirmedBookings)], [t("analytics.metrics.completedTrips"), number(data.summary.completedTrips)],
      ].map(([label, value]) => <div key={label}><dt className="text-xs text-text-secondary">{label}</dt><dd className="mt-2 text-lg font-bold tabular-nums">{value}</dd></div>)}</dl>}
    </AnalyticsPanel>
    {data && <VehicleAnalyticsDetails data={data} basePath={basePath} onBookingPage={onBookingPage} onDisputePage={onDisputePage} />}
  </section>;
}

export default function VehicleAnalyticsDetails({ data, basePath, onBookingPage, onDisputePage }: {
  data: OwnerAnalytics; basePath: string; onBookingPage: (page: number) => void; onDisputePage: (page: number) => void;
}) {
  const { t } = useTranslation("owner");
  if (!data.disputes || !data.bookingHistory) return <p role="status" className="rounded-xl border border-ui-border bg-surface-card p-4 text-sm">{t("analytics.details.backendRequired")}</p>;
  return <div className="space-y-5">
    <AnalyticsPanel icon={Scale} tone="amber" title={t("analytics.details.disputes.title")} description={t("analytics.details.disputes.description")}>
      <div className="mb-4 flex flex-wrap gap-2 text-xs"><span className="rounded-lg bg-rose-50 px-3 py-2 font-semibold text-rose-700">{t("analytics.details.disputes.recordsTrips", { records: data.summary.disputesCreated, trips: data.summary.disputedBookings })}</span><span className="rounded-lg bg-amber-50 px-3 py-2 font-semibold text-amber-800">{t("analytics.details.disputes.open", { count: data.summary.openDisputes })}</span><span className="rounded-lg bg-emerald-50 px-3 py-2 font-semibold text-emerald-700">{t("analytics.details.disputes.resolved", { count: data.summary.resolvedDisputes })}</span></div>
      <div className="overflow-x-auto"><table className="w-full"><thead className="bg-surface-subtle"><tr>{["analytics.details.disputes.columns.record", "analytics.details.disputes.columns.bookingCode", "analytics.details.disputes.columns.createdAt", "analytics.details.disputes.columns.type", "analytics.details.disputes.columns.status", "analytics.details.disputes.columns.actions"].map(h => <th key={h} className={cell + " font-semibold"}>{t(h)}</th>)}</tr></thead><tbody className="divide-y divide-ui-border">{data.disputes.items.map(d => <tr key={d.id}><td className={cell}>#{d.id}</td><td className={cell}><Link className="font-semibold text-brand-700" to={`${basePath}/bookings/${d.bookingId}`}>{d.bookingCode}</Link></td><td className={cell}>{date(d.createdAt)}</td><td className={cell}>{d.isTrafficFine ? t("analytics.details.disputes.trafficFine") : t("analytics.details.disputes.bookingDispute")}</td><td className={cell}><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${d.status === "Resolved" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>{d.status === "Resolved" ? t("analytics.details.disputes.statusResolved") : t("analytics.details.disputes.statusOpen")}</span></td><td className={cell}><Link className="font-semibold text-brand-700" to={`${basePath}/disputes?disputeId=${d.id}`}>{t("analytics.details.disputes.viewRecord")}</Link></td></tr>)}{!data.disputes.items.length && <tr><td colSpan={6} className="p-6 text-center text-sm text-text-secondary">{t("analytics.details.disputes.empty")}</td></tr>}</tbody></table></div>
      <div className="mt-4"><BookingPagination page={data.disputes.page} totalPages={Math.max(1, data.disputes.totalPages)} onPageChange={onDisputePage} /></div>
    </AnalyticsPanel>
    <AnalyticsPanel icon={CalendarCheck} tone="sky" title={t("analytics.details.history.title")} description={t("analytics.details.history.description")}>
      <div className="overflow-x-auto"><table className="w-full"><thead className="bg-surface-subtle"><tr>{["analytics.details.history.columns.bookingCode", "analytics.details.history.columns.createdAt", "analytics.details.history.columns.rentalTime", "analytics.details.history.columns.status", "analytics.details.history.columns.total"].map(h => <th key={h} className={cell + " font-semibold"}>{t(h)}</th>)}</tr></thead><tbody className="divide-y divide-ui-border">{data.bookingHistory.items.map(b => <tr key={b.id}><td className={cell}><Link className="font-semibold text-brand-700" to={`${basePath}/bookings/${b.id}`}>{b.bookingCode}</Link></td><td className={cell}>{date(b.createdAt)}</td><td className={cell}>{date(b.startDate)}<span className="mt-1 block text-xs text-text-secondary">→ {date(b.endDate)}</span></td><td className={cell}>{reportLabels[b.status] ?? b.status}</td><td className={cell + " font-semibold tabular-nums"}>{money(b.totalAmount)}</td></tr>)}{!data.bookingHistory.items.length && <tr><td colSpan={5} className="p-6 text-center text-sm text-text-secondary">{t("analytics.details.history.empty")}</td></tr>}</tbody></table></div>
      <div className="mt-4"><BookingPagination page={data.bookingHistory.page} totalPages={Math.max(1, data.bookingHistory.totalPages)} onPageChange={onBookingPage} /></div>
    </AnalyticsPanel>
  </div>;
}
