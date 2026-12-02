import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowRight, BarChart3, CalendarDays, Car, ClipboardCheck, Clock3, Plus, RefreshCw, RotateCcw } from "lucide-react";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import { Skeleton } from "@/components/common/Skeleton";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import SectionPanel from "@/components/dashboard/SectionPanel";
import StatCard from "@/components/dashboard/StatCard";
import StatusBadge from "@/components/dashboard/StatusBadge";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { getOwnerBookings, getOwnerFinancialAlerts } from "@/features/booking/bookingService";
import type { OwnerFinancialAlerts } from "@/features/booking/types";
import { bookingStatusLabel } from "@/features/booking/bookingStatus";
import { dateShift, dateTime, vietnamToday, type FleetCalendar } from "@/features/ownerCalendar/calendarModel";
import { getFleetCalendar } from "@/features/ownerCalendar/service";
import { getApiErrorMessage } from "@/services/apiClient";

type BookingPage = Awaited<ReturnType<typeof getOwnerBookings>>;
type Overview = {
  fleet: FleetCalendar | null;
  pending: BookingPage | null;
  returned: BookingPage | null;
  finance: OwnerFinancialAlerts | null;
  errors: Partial<Record<"fleet" | "pending" | "returned" | "finance", string>>;
};
const emptyOverview: Overview = { fleet: null, pending: null, returned: null, finance: null, errors: {} };
const shortcutClass = "flex min-w-0 items-center gap-3 rounded-xl border border-ui-border bg-surface-card p-4 text-sm font-semibold text-text-primary hover:border-brand-300 hover:bg-brand-50/40 dark:hover:bg-brand-950/30";

export default function OwnerHomePage() {
  const userId = useAuthStore((state) => state.user?.userId);
  return <OwnerOverview key={userId} />;
}

function OwnerOverview() {
  const { t } = useTranslation("owner");
  const [data, setData] = useState<Overview>(emptyOverview);
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    const today = vietnamToday();
    void Promise.allSettled([
      getFleetCalendar({ fromDate: today, toDate: dateShift(today, 1), keyword: "", vehicleType: "", state: "", page: 1, pageSize: 1 }, controller.signal),
      getOwnerBookings({ status: "Pending", page: 1, pageSize: 5 }),
      getOwnerBookings({ status: "ReturnQueue", page: 1, pageSize: 5 }),
      getOwnerFinancialAlerts(),
    ]).then(([fleet, pending, returned, finance]) => {
      if (controller.signal.aborted) return;
      setData({
        fleet: fleet.status === "fulfilled" ? fleet.value : null,
        pending: pending.status === "fulfilled" ? pending.value : null,
        returned: returned.status === "fulfilled" ? returned.value : null,
        finance: finance.status === "fulfilled" ? finance.value : null,
        errors: {
          ...(fleet.status === "rejected" ? { fleet: getApiErrorMessage(fleet.reason, t("home.errors.fleet")) } : {}),
          ...(pending.status === "rejected" ? { pending: getApiErrorMessage(pending.reason, t("home.errors.pending")) } : {}),
          ...(returned.status === "rejected" ? { returned: getApiErrorMessage(returned.reason, t("home.errors.returned")) } : {}),
          ...(finance.status === "rejected" ? { finance: getApiErrorMessage(finance.reason, t("home.finance.error")) } : {}),
        },
      });
      setLoading(false);
    });
    return () => controller.abort();
  }, [refresh, t]);

  const summary = data.fleet?.summary;
  const retry = () => setRefresh((value) => value + 1);
  const metrics = [
    { label: t("home.metrics.pending.label"), value: data.pending?.totalCount, icon: ClipboardCheck, tone: "amber", to: "/owner/bookings?status=Pending", description: t("home.metrics.pending.description") },
    { label: t("home.metrics.returns.label"), value: data.returned?.totalCount, icon: RotateCcw, tone: "blue", to: "/owner/bookings?status=ReturnQueue", description: t("home.metrics.returns.description") },
    { label: t("home.metrics.pickups.label"), value: summary?.pickupsNext24Hours, icon: Car, tone: "brand", to: "/owner/calendar", description: t("home.metrics.pickups.description") },
    { label: t("home.metrics.dueReturns.label"), value: summary?.returnsNext24Hours, icon: CalendarDays, tone: "emerald", to: "/owner/calendar", description: t("home.metrics.dueReturns.description") },
  ] as const;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6" aria-busy={loading}>
      <DashboardHeader eyebrow={t("home.header.eyebrow")} title={t("home.header.title")} description={t("home.header.description")}
        actions={<><Button type="button" variant="secondary" disabled={loading} onClick={retry}>{loading ? <LoadingSpinner variant="inline" className="h-4 w-4" /> : <RefreshCw className="h-4 w-4" />}{t("home.actions.refresh")}</Button><Link to="/owner/vehicles/add" className="ui-primary inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold"><Plus className="h-4 w-4" />{t("home.actions.addVehicle")}</Link></>} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((item) => <Link key={item.label} to={item.to} className="block min-w-0 rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"><StatCard className="h-full" label={item.label} value={loading ? "…" : item.value ?? "—"} icon={item.icon} tone={item.tone} description={item.description} /></Link>)}
      </div>

      <SectionPanel title={t("home.fleet.title")} description={t("home.fleet.description")}
        action={<Link to="/owner/calendar" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 dark:text-brand-300">{t("home.fleet.openCalendar")}<ArrowRight className="h-4 w-4" /></Link>}>
        {loading ? <div role="status" aria-label={t("home.fleet.loading")} className="grid min-h-24 grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map(key => <Skeleton key={key} className="h-20" />)}</div>
          : data.errors.fleet ? <LoadError message={data.errors.fleet} onRetry={retry} />
          : summary && <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                { label: t("home.fleet.summary.available"), value: summary.available, color: "text-emerald-700 dark:text-emerald-300" },
                { label: t("home.fleet.summary.rented"), value: summary.rented, color: "text-brand-700 dark:text-brand-300" },
                { label: t("home.fleet.summary.overdue"), value: summary.overdue, color: "text-rose-700 dark:text-rose-300" },
                { label: t("home.fleet.summary.blocked"), value: summary.blocked, color: "text-amber-700 dark:text-amber-300" },
              ].map((item) => <div key={item.label} className="rounded-xl border border-ui-border bg-surface-base/50 p-4"><p className="text-xs font-medium text-text-secondary">{item.label}</p><p className={`mt-2 text-2xl font-bold tabular-nums ${item.color}`}>{item.value}</p></div>)}
            </div>
            {summary.overdue > 0 && <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200"><p className="flex items-center gap-2"><Clock3 className="h-4 w-4 shrink-0" />{t("home.fleet.overdueAlert", { count: summary.overdue })}</p><Link to="/owner/calendar" className="font-semibold underline underline-offset-4">{t("home.fleet.checkCalendar")}</Link></div>}
            <p className="mt-4 text-xs leading-6 text-text-secondary">{t("home.fleet.footer", { count: summary.vehicles, updatedAt: data.fleet ? dateTime(data.fleet.generatedAt) : "" })}</p>
          </>}
      </SectionPanel>

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <BookingWorklist title={t("home.worklists.pending.title")} description={t("home.worklists.pending.description")} status="Pending" data={data.pending} loading={loading} error={data.errors.pending} onRetry={retry} />
        <BookingWorklist title={t("home.worklists.returned.title")} description={t("home.worklists.returned.description")} status="ReturnQueue" data={data.returned} loading={loading} error={data.errors.returned} onRetry={retry} />
      </div>

      <SectionPanel title={t("home.finance.title")} description={t("home.finance.description")}>
        {loading ? <div role="status" aria-label={t("common:loading")} className="grid gap-3 sm:grid-cols-2">{[0, 1, 2].map(key => <Skeleton key={key} className="h-16" />)}</div> : data.errors.finance ? <LoadError message={data.errors.finance} onRetry={retry} /> : data.finance && <div className="grid gap-3 sm:grid-cols-2">{[
          { key: "held", count: data.finance.heldBookings, to: "/owner/bookings?financialStatus=EscrowHeld" },
          { key: "surcharge", count: data.finance.outstandingSurchargeBookings, to: "/owner/bookings?financialStatus=SurchargeOutstanding" },
          { key: "withdrawal", count: data.finance.pendingWithdrawals, to: "/account/wallet?tab=withdrawals" },
        ].map(item => <Link key={item.key} to={item.to} className={shortcutClass}><span className="flex-1">{t(`home.finance.${item.key}`)}</span><strong className="text-lg tabular-nums">{item.count}</strong><ArrowRight className="h-4 w-4" /></Link>)}</div>}
      </SectionPanel>

      <SectionPanel title={t("home.shortcuts.title")} description={t("home.shortcuts.description")}>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { to: "/owner/vehicles", label: t("home.shortcuts.vehicles"), icon: Car },
            { to: "/owner/calendar", label: t("home.shortcuts.calendar"), icon: CalendarDays },
            { to: "/owner/bookings", label: t("home.shortcuts.bookings"), icon: ClipboardCheck },
            { to: "/owner/statistics", label: t("home.shortcuts.statistics"), icon: BarChart3 },
          ].map((item) => <Link key={item.to} to={item.to} className={shortcutClass}><item.icon className="h-5 w-5 shrink-0 text-brand-600" /><span className="min-w-0 flex-1">{item.label}</span><ArrowRight className="h-4 w-4 shrink-0 text-text-muted" /></Link>)}
        </div>
      </SectionPanel>
    </div>
  );
}

function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  const { t } = useTranslation("owner");
  return <div role="alert" className="space-y-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200"><p>{message}</p><Button type="button" variant="secondary" size="sm" onClick={onRetry}>{t("home.actions.retry")}</Button></div>;
}

function BookingWorklist({ title, description, status, data, loading, error, onRetry }: {
  title: string; description: string; status: "Pending" | "ReturnQueue"; data: BookingPage | null; loading: boolean; error?: string; onRetry: () => void;
}) {
  const { t } = useTranslation("owner");
  return <SectionPanel title={title} description={description} action={<Link to={`/owner/bookings?status=${status}`} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 dark:text-brand-300">{t("home.worklists.viewAll")}<ArrowRight className="h-3.5 w-3.5" /></Link>}>
    {loading ? <div role="status" aria-label={t("home.worklists.loading", { name: title.toLowerCase() })} className="min-h-32 space-y-4">{[0, 1].map(key => <div key={key} className="flex gap-3"><Skeleton className="h-11 w-14 shrink-0" /><div className="flex-1 space-y-2"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-1/2" /></div></div>)}</div>
      : error ? <LoadError message={error} onRetry={onRetry} />
      : data && data.items.length === 0 ? <div className="rounded-xl bg-surface-base/60 p-6 text-center"><ClipboardCheck className="mx-auto h-7 w-7 text-emerald-600" /><p className="mt-3 text-sm font-semibold text-text-primary">{status === "Pending" ? t("home.worklists.emptyPending") : t("home.worklists.emptyReturned")}</p><p className="mt-1 text-xs leading-6 text-text-secondary">{t("home.worklists.emptyHint")}</p></div>
      : data && <><ul className="divide-y divide-ui-border">
        {data.items.map((booking) => <li key={booking.id}><Link to={`/owner/bookings/${booking.id}`} className="flex min-w-0 items-start gap-3 rounded-lg py-4 hover:bg-brand-50/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 dark:hover:bg-brand-950/30">
          <span className="flex h-11 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface-subtle">{booking.vehicleImage ? <img src={booking.vehicleImage} alt="" loading="lazy" className="h-full w-full object-cover" /> : <Car className="h-5 w-5 text-brand-600" />}</span>
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-text-primary">{booking.vehicleName || t("home.worklists.vehicleFallback", { id: booking.vehicleId })}</p><p className="mt-1 truncate text-xs text-text-secondary">{booking.bookingCode} · {booking.customerName || t("home.worklists.customerFallback", { id: booking.customerId })}</p><p className="mt-1 text-xs leading-6 text-text-secondary">{status === "Pending" ? t("home.worklists.pickupLabel") : t("home.worklists.returnLabel")}{" "}{dateTime(status === "Pending" ? booking.startDate : booking.endDate)}</p><div className="mt-2"><StatusBadge tone={status === "Pending" ? "amber" : "blue"}>{bookingStatusLabel(booking.status)}</StatusBadge></div></div>
          <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-brand-600" />
        </Link></li>)}
      </ul><p className="mt-3 text-xs text-text-secondary">{t("home.worklists.footer", { shown: data.items.length, total: data.totalCount })}</p></>}
  </SectionPanel>;
}
