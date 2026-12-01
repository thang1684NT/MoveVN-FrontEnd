import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowUpRight, ChevronDown, ReceiptText } from "lucide-react";
import Button from "@/components/common/Button";
import Modal from "@/components/common/Modal";
import { BookingPagination } from "@/features/booking/components/BookingListControls";
import { getFormatLocale } from "@/i18n/formatLocale";
import { getOwnerAnalyticsBreakdown } from "./service";
import { money, shortDate, type AnalyticsPeriod, type OwnerAnalytics, type OwnerAnalyticsBreakdownFilters, type OwnerCancellationBooking, type OwnerCancellationBreakdown } from "./types";

type Result = { request: OwnerAnalyticsBreakdownFilters; data?: OwnerCancellationBreakdown; failed?: boolean };
export default function OwnerCancellationIncomeModal({ period, vehicle, onClose, cache }: {
  period: AnalyticsPeriod; vehicle?: OwnerAnalytics["vehicleOptions"][number]; onClose: () => void;
  cache: Map<string, OwnerCancellationBreakdown>;
}) {
  const { t } = useTranslation("owner");
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const { fromDate, toDate } = period;
  const vehicleId = vehicle?.vehicleId;
  const request = useMemo<OwnerAnalyticsBreakdownFilters>(() => ({
    section: "cancellations", fromDate, toDate, granularity: "day", vehicleId, bookingPage: page, pageSize: 5,
  }), [fromDate, toDate, vehicleId, page]);
  const cacheKey = JSON.stringify(request);
  useEffect(() => {
    if (cache.has(cacheKey)) return;
    const controller = new AbortController();
    getOwnerAnalyticsBreakdown(request, controller.signal).then(data => {
      if (!controller.signal.aborted) {
        if (cache.size >= 8) cache.delete(cache.keys().next().value!);
        cache.set(cacheKey, data.cancellations!);
        setResult({ request, data: data.cancellations! });
      }
    }).catch(() => { if (!controller.signal.aborted) setResult({ request, failed: true }); });
    return () => controller.abort();
  }, [request, retry, cache, cacheKey]);
  const current = cache.has(cacheKey) ? { data: cache.get(cacheKey), failed: false } : result?.request === request ? result : null;
  // Keep the loaded page mounted during pagination so focus and scrolling stay stable.
  const data = current?.data ?? result?.data;
  return <Modal isOpen onClose={onClose} backdropBlur={false} title={t("analytics.cancellationReport.title")} className="owner-cancellation-dialog !max-w-xl"
    footer={<Button variant="secondary" size="sm" onClick={onClose}>{t("analytics.bookingReport.closeDetails")}</Button>}>
    <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted">
      <span>{shortDate(fromDate)} – {shortDate(toDate)}</span>
      <span>{vehicle ? `${vehicle.name} · ${vehicle.licensePlate}` : t("analytics.period.allVehicles")}</span>
    </div>
    <p className="mb-4 text-xs leading-relaxed text-text-secondary">{t("analytics.cancellationReport.description")}</p>
    {!current && <div role="status" className="space-y-3 py-3">
      <p className="text-sm text-text-muted">{t("analytics.period.loading")}</p>
    </div>}
    {current?.failed && <div role="alert" className="rounded-xl border border-ui-border bg-surface-subtle p-4">
      <p className="mb-3 text-sm text-text-secondary">{t("analytics.errors.loadFailed")}</p>
      <Button size="sm" variant="secondary" onClick={() => { setResult(null); setRetry(value => value + 1); }}>{t("analytics.actions.retry")}</Button>
    </div>}
    {data && <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-brand-50 px-4 py-3 dark:bg-brand-500/10">
        <div><p className="text-xs text-text-secondary">{t("analytics.cancellationReport.periodTotal")}</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-brand-800 dark:text-brand-200">{money(data.totalIncome)}</p></div>
        <span className="rounded-full border border-brand-200 bg-surface-card px-3 py-1 text-xs font-medium text-brand-700 dark:border-brand-500/30 dark:text-brand-300">{t("analytics.cancellationReport.bookingCount", { count: data.bookings.totalCount })}</span>
      </div>
      {data.bookings.items.length ? <>
        <ol className="space-y-3" aria-busy={!current} aria-label={t("analytics.cancellationReport.list")}>
          {data.bookings.items.map(booking => <CancellationBookingRow key={booking.id} booking={booking} />)}
        </ol>
        {data.bookings.totalPages > 1 && <BookingPagination page={data.bookings.page} totalPages={data.bookings.totalPages} onPageChange={setPage} />}
      </> : <div className="py-8 text-center">
        <ReceiptText size={28} aria-hidden="true" className="mx-auto mb-3 text-text-muted" />
        <p className="text-sm font-medium">{t("analytics.cancellationReport.empty")}</p>
        <p className="mt-2 text-xs text-text-muted">{t("analytics.cancellationReport.emptyHint")}</p>
      </div>}
    </>}
  </Modal>;
}

function CancellationBookingRow({ booking }: { booking: OwnerCancellationBooking }) {
  const { t, i18n } = useTranslation("owner");
  const [expanded, setExpanded] = useState(false);
  const date = useMemo(() => new Intl.DateTimeFormat(getFormatLocale(), {
    timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short",
  }), [i18n.resolvedLanguage]);
  return <li className="rounded-lg border border-ui-border p-3">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0"><Link to={`/owner/bookings/${booking.id}`} className="inline-flex min-h-8 items-center gap-1 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300">
        {booking.bookingCode}<ArrowUpRight size={13} aria-hidden="true" /><span className="sr-only">{t("analytics.bookingReport.openBooking")}</span>
      </Link><p className="mt-0.5 break-words text-xs text-text-muted">{booking.vehicleName} · {booking.licensePlate}</p></div>
      <p className={`pt-1 text-base font-bold tabular-nums ${booking.totalIncome < 0 ? "text-rose-700 dark:text-rose-300" : "text-text-primary"}`}>{money(booking.totalIncome)}</p>
    </div>
    <dl className="mt-2 space-y-1.5 text-xs">
      {([
        ["compensation", booking.compensation], ["walletSurcharge", booking.walletSurcharge],
        ["externalSurcharge", booking.externalSurcharge], ["adjustments", booking.adjustments],
      ] as const).filter(([, value]) => value !== 0).map(([key, value]) => <div key={key} className="flex items-baseline justify-between gap-3">
        <dt className="text-text-secondary">{t(`analytics.cancellationReport.${key}`)}</dt><dd className="shrink-0 font-medium tabular-nums">{money(value)}</dd>
      </div>)}
    </dl>
    <details className="group mt-2.5 border-t border-ui-border pt-2.5" onToggle={event => setExpanded(event.currentTarget.open)}>
      <summary className="flex cursor-pointer list-none items-center gap-2 text-xs font-medium text-text-muted [&::-webkit-details-marker]:hidden">
        <ReceiptText size={13} aria-hidden="true" />{t("analytics.cancellationReport.transactions", { count: booking.transactions.length })}
        <ChevronDown size={13} aria-hidden="true" className="ml-auto shrink-0 group-open:rotate-180" />
      </summary>
      {expanded && <ul className="mt-3 space-y-3">{booking.transactions.map((entry, index) => <li key={index} className="flex items-start justify-between gap-3 text-xs">
        <div className="min-w-0"><p className="text-text-secondary">{t(`analytics.cancellationReport.types.${entry.type}`, { defaultValue: t("analytics.cancellationReport.adjustments") })}</p><p className="mt-0.5 text-text-muted">{date.format(new Date(entry.recordedAt))}</p></div>
        <span className={`shrink-0 font-medium tabular-nums ${entry.amount < 0 ? "text-rose-700 dark:text-rose-300" : "text-text-primary"}`}>{money(entry.amount)}</span>
      </li>)}</ul>}
    </details>
  </li>;
}
