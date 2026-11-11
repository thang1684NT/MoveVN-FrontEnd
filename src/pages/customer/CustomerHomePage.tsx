import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Activity,
  ArrowRight,
  CalendarCheck,
  Compass,
  DollarSign,
  Eye,
  Home,
  TrendingUp,
} from "lucide-react";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import SectionPanel from "@/components/dashboard/SectionPanel";
import StatCard from "@/components/dashboard/StatCard";
import StatusBadge from "@/components/dashboard/StatusBadge";
import { getMyBookings } from "@/features/booking/bookingService";
import type { BookingResponse } from "@/features/booking/types";
import { getFormatLocale } from "@/i18n/formatLocale";

function formatCurrency(value: number) {
  return new Intl.NumberFormat(getFormatLocale()).format(value) + "đ";
}

function getBookingTone(status: string) {
  if (status === "Completed") return "emerald" as const;
  if (["Confirmed", "InProgress", "Returning", "Returned", "Approved", "DepositPaid"].includes(status)) return "blue" as const;
  if (status === "Pending") return "amber" as const;
  if (["Rejected", "Cancelled"].includes(status)) return "rose" as const;
  return "slate" as const;
}

export default function CustomerHomePage() {
  const { t } = useTranslation("account");
  const [bookings, setBookings] = useState<BookingResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      setIsLoading(true);
      try {
        const bookingsRes = await getMyBookings({ page: 1, pageSize: 100 });
        setBookings(bookingsRes.items ?? []);
      } catch (err) {
        console.error("Failed to load customer bookings:", err);
      } finally {
        setIsLoading(false);
      }
    }

    void loadData();
  }, []);

  const stats = useMemo(() => {
    let totalSpend = 0;
    let pendingCount = 0;
    let activeCount = 0;
    let completedCount = 0;

    bookings.forEach((booking) => {
      if (["Completed", "Confirmed", "InProgress", "Returning", "Returned", "Approved", "DepositPaid"].includes(booking.status)) {
        totalSpend += booking.totalAmount;
      }
      if (booking.status === "Pending") pendingCount++;
      if (["Confirmed", "InProgress", "Returning", "Returned", "Approved", "DepositPaid"].includes(booking.status)) activeCount++;
      if (booking.status === "Completed") completedCount++;
    });

    return {
      activeCount,
      completedCount,
      pendingCount,
      totalSpend,
      totalTrips: bookings.length,
    };
  }, [bookings]);

  const monthlySpendData = useMemo(() => {
    const monthNames = ["T1", "T2", "T3", "T4", "T5", "T6", "T7", "T8", "T9", "T10", "T11", "T12"];
    const monthStats = Array.from({ length: 6 }, (_, index) => {
      const date = new Date();
      date.setMonth(date.getMonth() - (5 - index));
      return {
        label: monthNames[date.getMonth()],
        monthIndex: date.getMonth(),
        value: 0,
      };
    });

    bookings.forEach((booking) => {
      if (["Completed", "Confirmed", "InProgress", "Returning", "Returned", "Approved", "DepositPaid"].includes(booking.status)) {
        const bookingDate = new Date(booking.startDate);
        const match = monthStats.find((month) => month.monthIndex === bookingDate.getMonth());
        if (match) match.value += booking.totalAmount;
      }
    });

    return monthStats;
  }, [bookings]);

  const maxSpendValue = Math.max(...monthlySpendData.map((item) => item.value), 500000);
  const completionRate = bookings.length > 0 ? Math.round((stats.completedCount / bookings.length) * 100) : 0;
  const recentTrips = bookings.slice(0, 5);

  if (isLoading) {
    return (
      <div className="flex min-h-[420px] items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <DashboardHeader
        eyebrow="Customer cockpit"
        title={t("customerHome.title")}
        description={t("customerHome.description")}
        actions={
          <>
            <Link to="/">
              <Button variant="secondary" className="inline-flex items-center gap-2">
                <Home className="h-4 w-4" />
                {t("customerHome.homeButton")}
              </Button>
            </Link>
            <Link to="/vehicle">
              <Button variant="primary" className="inline-flex items-center gap-2">
                <Compass className="h-4 w-4" />
                {t("customerHome.findVehicle")}
              </Button>
            </Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={DollarSign}
          label={t("customerHome.stats.totalSpend")}
          tone="brand"
          value={formatCurrency(stats.totalSpend)}
          description={
            <span className="inline-flex items-center gap-1">
              <TrendingUp className="h-3.5 w-3.5" />
              {t("customerHome.stats.totalSpendHint")}
            </span>
          }
        />
        <StatCard
          icon={CalendarCheck}
          label={t("customerHome.stats.tripsBooked")}
          tone="blue"
          value={t("customerHome.stats.tripsCount", { count: stats.totalTrips })}
          description={t("customerHome.stats.completedTrips", { count: stats.completedCount })}
        />
        <StatCard
          icon={Activity}
          label={t("customerHome.stats.active")}
          tone="emerald"
          value={t("customerHome.stats.tripsCount", { count: stats.activeCount })}
          description={t("customerHome.stats.activeHint")}
        />
        <StatCard
          icon={CalendarCheck}
          label={t("customerHome.stats.pending")}
          tone="amber"
          value={t("customerHome.stats.requestCount", { count: stats.pendingCount })}
          description={t("customerHome.stats.pendingHint")}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
        <SectionPanel
          title={t("customerHome.spending.title")}
          description={t("customerHome.spending.description")}
          action={<span className="text-xs font-semibold text-text-muted dark:text-text-muted">{t("customerHome.spending.last6Months")}</span>}
          contentClassName="pt-6"
        >
          <div className="h-72 w-full">
            <svg viewBox="0 0 520 220" className="h-full w-full" role="img" aria-label={t("customerHome.spending.chartAria")}>
              <line x1="44" y1="36" x2="500" y2="36" stroke="#e2e8f0" strokeDasharray="5 5" className="dark:stroke-[#3b3348]" />
              <line x1="44" y1="88" x2="500" y2="88" stroke="#e2e8f0" strokeDasharray="5 5" className="dark:stroke-[#3b3348]" />
              <line x1="44" y1="140" x2="500" y2="140" stroke="#e2e8f0" strokeDasharray="5 5" className="dark:stroke-[#3b3348]" />
              <line x1="44" y1="178" x2="500" y2="178" stroke="#cbd5e1" className="dark:stroke-[#4a4058]" />
              {monthlySpendData.map((item, index) => {
                const barWidth = 38;
                const x = 58 + index * 76;
                const barHeight = Math.max((item.value / maxSpendValue) * 126, 4);
                const y = 178 - barHeight;

                return (
                  <g key={item.label}>
                    <rect x={x} y={y} width={barWidth} height={barHeight} rx="6" fill="#6d28d9" />
                    <text x={x + barWidth / 2} y={y - 9} textAnchor="middle" className="fill-text-muted text-caption font-semibold dark:fill-text-muted">
                      {item.value > 0 ? `${Math.round(item.value / 1000)}k` : "0"}
                    </text>
                    <text x={x + barWidth / 2} y="202" textAnchor="middle" className="fill-text-muted text-caption font-semibold dark:fill-text-muted">
                      {item.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </SectionPanel>

        <SectionPanel title={t("customerHome.completion.title")} description={t("customerHome.completion.description")}>
          <div className="flex min-h-[272px] flex-col items-center justify-center">
            {bookings.length > 0 ? (
              <>
                <div className="relative grid h-40 w-40 place-items-center rounded-full bg-surface-base ring-1 ring-slate-100 dark:bg-surface-elevated/50 dark:ring-neutral-800">
                  <svg width="150" height="150" viewBox="0 0 36 36" className="absolute inset-1/2 h-[150px] w-[150px] -translate-x-1/2 -translate-y-1/2">
                    <circle cx="18" cy="18" r="15.915" fill="none" stroke="currentColor" className="text-text-primary dark:text-text-muted" strokeWidth="3.8" />
                    <circle
                      cx="18"
                      cy="18"
                      r="15.915"
                      fill="none"
                      stroke="#059669"
                      strokeDasharray={`${completionRate} ${100 - completionRate}`}
                      strokeLinecap="round"
                      strokeWidth="3.8"
                      transform="rotate(-90 18 18)"
                    />
                  </svg>
                  <div className="text-center">
                    <p className="text-3xl font-semibold tracking-tight text-text-primary dark:text-white">{completionRate}%</p>
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-text-muted dark:text-text-muted">{t("customerHome.completion.rateLabel")}</p>
                  </div>
                </div>
                <div className="mt-5 grid w-full gap-2 text-sm">
                  <div className="flex items-center justify-between text-text-secondary dark:text-text-secondary">
                    <span>{t("customerHome.completion.completedLabel")}</span>
                    <span className="font-semibold text-text-primary dark:text-white">{t("customerHome.stats.tripsCount", { count: stats.completedCount })}</span>
                  </div>
                  <div className="flex items-center justify-between text-text-secondary dark:text-text-secondary">
                    <span>{t("customerHome.completion.remainingLabel")}</span>
                    <span className="font-semibold text-text-primary dark:text-white">{t("customerHome.stats.tripsCount", { count: bookings.length - stats.completedCount })}</span>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-sm text-text-muted dark:text-text-muted">{t("customerHome.completion.noData")}</p>
            )}
          </div>
        </SectionPanel>
      </div>

      <SectionPanel
        title={t("customerHome.recent.title")}
        description={t("customerHome.recent.description")}
        action={
          <Link to="/customer/bookings" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:text-brand-800 dark:text-brand-300 dark:hover:text-brand-200">
            {t("customerHome.recent.viewAll")}
            <ArrowRight className="h-4 w-4" />
          </Link>
        }
        contentClassName="p-0"
      >
        {recentTrips.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-text-muted dark:text-text-muted">{t("customerHome.recent.empty")}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-base text-xs font-bold uppercase tracking-[0.12em] text-text-muted dark:bg-surface-elevated dark:text-text-muted">
                <tr>
                  <th className="px-5 py-4">{t("customerHome.recent.colCode")}</th>
                  <th className="px-5 py-4">{t("customerHome.recent.colStart")}</th>
                  <th className="px-5 py-4">{t("customerHome.recent.colEnd")}</th>
                  <th className="px-5 py-4">{t("customerHome.recent.colTotal")}</th>
                  <th className="px-5 py-4">{t("customerHome.recent.colStatus")}</th>
                  <th className="px-5 py-4 text-center">{t("customerHome.recent.colActions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ui-border dark:divide-ui-border">
                {recentTrips.map((booking) => (
                  <tr key={booking.id} className="transition hover:bg-surface-base/70 dark:hover:bg-surface-elevated/50">
                    <td className="px-5 py-4 font-mono text-xs font-bold text-text-primary dark:text-white">{booking.bookingCode}</td>
                    <td className="px-5 py-4 text-text-secondary dark:text-text-secondary">{new Date(booking.startDate).toLocaleDateString("vi-VN")}</td>
                    <td className="px-5 py-4 text-text-secondary dark:text-text-secondary">{new Date(booking.endDate).toLocaleDateString("vi-VN")}</td>
                    <td className="px-5 py-4 font-semibold text-text-primary dark:text-white">{formatCurrency(booking.totalAmount)}</td>
                    <td className="px-5 py-4">
                      <StatusBadge tone={getBookingTone(booking.status)}>{booking.status}</StatusBadge>
                    </td>
                    <td className="px-5 py-4 text-center">
                      <Link to={`/customer/bookings/${booking.id}`}>
                        <Button variant="ghost" size="sm" className="inline-flex items-center gap-1 dark:text-text-secondary dark:hover:text-white">
                          <Eye className="h-3.5 w-3.5" />
                          {t("customerHome.recent.details")}
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionPanel>
    </div>
  );
}
