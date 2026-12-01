import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeftRight, ChartPie, ChevronRight, ReceiptText, Search, ShieldCheck, TicketPercent, Wallet } from "lucide-react";
import Button from "@/components/common/Button";
import FormDropdown from "@/components/common/FormDropdown";
import Modal from "@/components/common/Modal";
import StatCard from "@/components/dashboard/StatCard";
import { BookingPagination } from "@/features/booking/components/BookingListControls";
import { DonutChart, type ChartSlice } from "@/features/operations/OperationsCharts";
import { getFormatLocale } from "@/i18n/formatLocale";
import AnalyticsPanel from "./AnalyticsPanel";
import OwnerTrendChart from "./OwnerTrendChart";
import OwnerIncomeSummary from "./OwnerIncomeSummary";
import OwnerCashCharts from "./OwnerCashCharts";
import { getOwnerAnalyticsBreakdown } from "./service";
import {
  bookingStatusKeys, money, number, type AnalyticsFilters, type AnalyticsPage, type OwnerAnalytics,
  type OwnerAnalyticsBreakdown, type OwnerAnalyticsBreakdownFilters, type OwnerAnalyticsSection, type OwnerBookingFinancials, type OwnerCashBreakdown,
  type OwnerPromotionFinancials,
} from "./types";

const chartColors = ["var(--chart-primary)", "var(--chart-secondary)", "var(--color-warning)"];
const cell = "px-3 py-3 text-left text-sm";
const amountCell = "whitespace-nowrap px-3 py-3 text-right text-sm tabular-nums";
const bookingAmounts = (booking: OwnerBookingFinancials) => {
  if (booking.revenue) return booking.revenue;
  const surcharge = booking.walletSurcharge + booking.externalSurcharge;
  const beforeFee = booking.tripRevenue ?? booking.totalAmount + surcharge;
  return {
    rental: booking.totalAmount,
    directRental: booking.directPlanned,
    walletSurcharge: booking.walletSurcharge,
    externalSurcharge: booking.externalSurcharge,
    surcharge,
    direct: booking.directPlanned + booking.externalSurcharge,
    beforeFee,
    platformFee: booking.platformFee ?? null,
    afterFee: booking.platformFee === undefined ? null : beforeFee - booking.platformFee,
  };
};
const amountText = (amount: number | null | undefined) => amount == null ? "—" : money(amount);

type AmountRow = { label: string; amount: number | null; hint?: string };
type BreakdownResult = { request: OwnerAnalyticsBreakdownFilters; data?: OwnerAnalyticsBreakdown; error?: string };

function AmountRows({ rows, compact = false }: { rows: AmountRow[]; compact?: boolean }) {
  return <dl className="divide-y divide-ui-border">
    {rows.map(({ label, amount, hint }) => <div key={label} className={`flex flex-wrap items-baseline justify-between gap-2 ${compact ? "py-2" : "py-2.5"}`}>
      <dt className={`${compact ? "text-[13px]" : "text-sm"} text-text-secondary`}>{label}{hint && <span className="mt-0.5 block text-xs text-text-muted">{hint}</span>}</dt>
      <dd className={`${compact ? "text-[13px]" : "text-sm"} font-semibold tabular-nums`}>{amount === null ? "—" : money(amount)}</dd>
    </div>)}
  </dl>;
}

function BookingAmountGroup({ title, rows }: { title: string; rows: AmountRow[] }) {
  return <section className="rounded-lg border border-ui-border px-3 py-2">
    <h3 className="text-sm font-semibold text-brand-700 dark:text-brand-300">{title}</h3>
    <AmountRows rows={rows} compact />
  </section>;
}

function MoneyComposition({ title, description, totalLabel, slices, vertical, total }: {
  title: string; description: string; totalLabel: string; slices: ChartSlice[]; vertical?: boolean; total?: number;
}) {
  const { t } = useTranslation("owner");
  const hasAdjustments = slices.some(slice => slice.value < 0);
  const formatTotal = (value: number) => new Intl.NumberFormat(getFormatLocale(), {
    style: "currency", currency: "VND", notation: "compact", maximumFractionDigits: 1,
  }).format(value);
  return <article>
    <AnalyticsPanel icon={ChartPie} title={title} description={description} className="h-full">
      {total !== undefined && <p className="mb-4 text-center text-2xl font-bold tabular-nums text-brand-700 dark:text-brand-300">{money(total)}</p>}
      {hasAdjustments ? <>
        <AmountRows rows={slices.map(slice => ({ label: slice.label, amount: slice.value }))} />
        <p className="mt-2 text-xs text-text-muted">{t("analytics.cash.signedComposition")}</p>
      </> : <DonutChart data={slices} totalLabel={totalLabel} formatValue={money} formatTotal={formatTotal} vertical={vertical} />}
    </AnalyticsPanel>
  </article>;
}

export default function OwnerAnalyticsBreakdownPanel({ section, report, filters, reload }: {
  section: OwnerAnalyticsSection; report: OwnerAnalytics; filters: AnalyticsFilters; reload: number;
}) {
  const { t } = useTranslation("owner");
  const [params, setParams] = useSearchParams();
  const bookingPage = Math.max(1, Math.min(100000, Math.trunc(Number(params.get("financialPage"))) || 1));
  const keyword = (params.get("financialKeyword") || "").slice(0, 100);
  const status = params.get("financialStatus") || "";
  const promotionId = Number(params.get("financialPromotion")) || undefined;
  const requestedId = Number(params.get("financialBooking"));
  const requestedBookingId = Number.isSafeInteger(requestedId) && requestedId > 0 ? requestedId : undefined;
  const { fromDate, toDate, granularity, vehicleId } = filters;
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<BreakdownResult | null>(null);
  const request = useMemo(() => ({
    section, fromDate, toDate, granularity, vehicleId,
    ...(section === "bookings" ? { bookingPage, bookingKeyword: keyword || undefined, bookingStatus: status || undefined, promotionId } : {}),
  }), [section, fromDate, toDate, granularity, vehicleId, bookingPage, keyword, status, promotionId]);

  useEffect(() => {
    const controller = new AbortController();
    getOwnerAnalyticsBreakdown(request, controller.signal).then(data => {
      if (!controller.signal.aborted) setResult({ request, data });
    }).catch(() => {
      if (!controller.signal.aborted) setResult({ request, error: t("analytics.errors.loadFailed") });
    });
    return () => controller.abort();
  }, [request, reload, retry, t]);

  const current = result?.request === request ? result : null;
  const feedback = !current
    ? <p role="status" className="py-4 text-sm text-text-muted">{t("analytics.period.loading")}</p>
    : current.error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm text-rose-700 dark:text-rose-300">
      {current.error}<Button variant="secondary" onClick={() => { setResult(null); setRetry(value => value + 1); }}>{t("analytics.actions.retry")}</Button>
    </div>;
  function updateBookings(values: Record<string, string>) {
    const next = new URLSearchParams(params);
    next.delete("financialBooking");
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value); else next.delete(key);
    }
    setParams(next);
  }
  function showPromotionBookings(id: number) {
    updateBookings({ tab: "bookings", financialPromotion: String(id), financialPage: "", financialKeyword: "", financialStatus: "" });
  }

  if (section === "bookings") return <OwnerBookingBreakdown report={report} data={current?.data?.bookings}
    keyword={keyword} status={status} promotionId={promotionId} feedback={feedback}
    requestedBookingId={requestedBookingId} onDismissRequested={() => {
      setParams(previous => {
        const next = new URLSearchParams(previous);
        next.delete("financialBooking");
        return next;
      }, { replace: true });
    }}
    onApply={(keyword, status) => updateBookings({ financialKeyword: keyword.trim(), financialStatus: status, financialPage: "" })}
    onPage={page => updateBookings({ financialPage: page > 1 ? String(page) : "" })}
    onClearPromotion={() => updateBookings({ financialPromotion: "", financialPage: "" })} />;

  if (section === "cash" && current?.data?.cash) return <CashBreakdown report={report} cash={current.data.cash} vehicleId={filters.vehicleId} />;
  if (section === "promotions" && current?.data?.promotions) {
    return <PromotionBreakdown rows={current.data.promotions} sponsorIncome={report.summary.sponsorIncome} onSelect={showPromotionBookings} />;
  }
  return <AnalyticsPanel title={t(`analytics.tabs.${section}`)}>{feedback}</AnalyticsPanel>;
}

function CashBreakdown({ report, cash, vehicleId }: { report: OwnerAnalytics; cash: OwnerCashBreakdown; vehicleId?: number }) {
  const { t } = useTranslation("owner");
  const revenue = report.summary.revenue;
  return <>
    <OwnerIncomeSummary summary={report.summary} previousSummary={report.previousSummary} comparisonPeriod={report.comparisonPeriod}
      period={report.period} vehicle={report.vehicleOptions.find(vehicle => vehicle.vehicleId === vehicleId)} />
    <p className="text-xs text-text-secondary">{t("analytics.income.feeNote", { amount: amountText(revenue?.platformFee) })}</p>
    <OwnerTrendChart points={report.trend} />
    <OwnerCashCharts report={report} />
    <details className="rounded-xl border border-ui-border bg-surface-card p-4">
      <summary className="cursor-pointer text-sm font-semibold"><ShieldCheck size={16} className="mr-2 inline" aria-hidden="true" />{t("analytics.cash.depositPaid")}</summary>
      <p className="mt-2 text-xs text-text-secondary">{t("analytics.cash.depositPaidDescription")}</p>
      <p className="mt-2 text-base font-semibold tabular-nums">{money(cash.depositPaid)}</p>
    </details>
  </>;
}

function OwnerBookingBreakdown({ data, report, keyword, status, promotionId, feedback, requestedBookingId, onDismissRequested,
  onPage, onApply, onClearPromotion }: {
  data: AnalyticsPage<OwnerBookingFinancials> | null | undefined; report: OwnerAnalytics;
  keyword: string; status: string; promotionId?: number; feedback: ReactNode;
  requestedBookingId?: number; onDismissRequested: () => void;
  onPage: (page: number) => void; onApply: (keyword: string, status: string) => void; onClearPromotion: () => void;
}) {
  const { t } = useTranslation(["owner", "booking"]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const vehicleName = (id: number) => report.vehicleOptions.find(vehicle => vehicle.vehicleId === id)?.name ?? `#${id}`;
  const selected = data?.items.find(item => item.id === (selectedId ?? requestedBookingId));
  const selectedAmounts = selected ? bookingAmounts(selected) : undefined;
  const statusLabel = (value: string) => t(`booking:status.${bookingStatusKeys[value]}`, { defaultValue: value });
  const columns = ["code", "status", "rental", "deposit", "direct", "surcharge", "platformFee", "details"] as const;
  const date = (value: string) => new Date(value).toLocaleDateString(getFormatLocale(), { timeZone: "Asia/Ho_Chi_Minh" });
  function closeDetails() {
    setSelectedId(null);
    if (requestedBookingId) onDismissRequested();
  }

  return <AnalyticsPanel title={t("analytics.bookingReport.title")} icon={ReceiptText}
    description={t(promotionId ? "analytics.bookingReport.promotionCohort" : "analytics.bookingReport.createdCohort")}>
    <BookingBreakdownFilters key={JSON.stringify([keyword, status])} keyword={keyword} status={status} statusLabel={statusLabel}
      onApply={(keyword, status) => { setSelectedId(null); onApply(keyword, status); }} />
    {promotionId && <Button className="my-3" size="sm" variant="secondary" onClick={() => { setSelectedId(null); onClearPromotion(); }}>{t("analytics.bookingReport.clearPromotion")}</Button>}
    {feedback}
    {requestedBookingId && data && !selected && <div role="status" className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-subtle p-3 text-sm">
      {t("analytics.bookingReport.detailUnavailable")}
      <Button size="sm" variant="secondary" onClick={onDismissRequested}>{t("analytics.bookingReport.closeDetails")}</Button>
    </div>}
    {data && (data.items.length ? <>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-surface-subtle text-text-secondary"><tr>
            {columns.map((key, index) => <th key={key} scope="col" className={`${index < 2 ? cell : amountCell} font-semibold`}>{t(`analytics.bookingReport.columns.${key}`)}</th>)}
          </tr></thead>
          <tbody className="divide-y divide-ui-border">
            {data.items.map(item => {
              const amounts = bookingAmounts(item);
              return <tr key={item.id} className="cursor-pointer hover:bg-surface-subtle focus-within:bg-surface-subtle"
              onClick={event => {
                if (!event.currentTarget.contains(document.activeElement)) event.currentTarget.querySelector("button")?.focus();
                setSelectedId(item.id);
              }}>
              <td className={cell}><button type="button" aria-haspopup="dialog" className="font-semibold text-brand-700 hover:underline dark:text-brand-300">{item.bookingCode}</button>
                <span className="mt-1 block text-xs text-text-muted">{vehicleName(item.vehicleId)} · {date(item.createdAt)}</span></td>
              <td className={cell}>{statusLabel(item.status)}</td>
              <td className={amountCell}>{money(item.totalAmount)}</td>
              <td className={amountCell}>{money(item.depositRequired)}</td>
              <td className={amountCell}>{money(amounts.directRental)}</td>
              <td className={amountCell}>{money(amounts.surcharge)}</td>
              <td className={amountCell}>{amountText(amounts.platformFee)}</td>
              <td className={amountCell}><button type="button" aria-haspopup="dialog" aria-label={t("analytics.bookingReport.viewDetails", { code: item.bookingCode })}
                className="inline-flex min-h-8 items-center gap-1 rounded-md px-2 text-xs font-semibold text-brand-700 hover:bg-brand-50 dark:text-brand-300 dark:hover:bg-brand-500/10">
                {t("analytics.bookingReport.columns.details")}<ChevronRight size={14} aria-hidden="true" />
              </button></td>
            </tr>;
            })}
          </tbody>
        </table>
      </div>
      <BookingPagination page={data.page} totalPages={data.totalPages} onPageChange={page => { setSelectedId(null); onPage(page); }} />
    </> : <p className="py-10 text-center text-sm text-text-muted">{t("analytics.bookingReport.empty")}</p>)}
    {selected && selectedAmounts && <Modal isOpen placement="end" backdropBlur={false} className="[&>div>h2]:!text-sm" title={t("analytics.bookingReport.detailTitle", { code: selected.bookingCode })}
      onClose={closeDetails} footer={<>
        <Link className="inline-flex min-h-9 items-center px-2 text-sm font-semibold text-brand-700 dark:text-brand-300" to={`/owner/bookings/${selected.id}`}>
          {t("analytics.bookingReport.openBooking")}
        </Link>
        <Button size="sm" onClick={closeDetails}>{t("analytics.bookingReport.closeDetails")}</Button>
      </>}>
      <p className="text-[13px] font-semibold">{vehicleName(selected.vehicleId)} · {statusLabel(selected.status)}</p>
      <p className="mb-3 text-xs text-text-muted">{date(selected.startDate)} – {date(selected.endDate)}</p>
      <div className="rounded-lg bg-brand-50 p-3 text-brand-800 dark:bg-brand-500/10 dark:text-brand-200">
        <h3 className="text-sm font-semibold">{t("analytics.income.total")}</h3>
        <p className="mt-1 text-xl font-bold tabular-nums">{amountText(selectedAmounts.afterFee)}</p>
        <p className="mt-1 text-xs">{t("analytics.income.formula")}</p>
        {selected.status !== "Completed" && <p className="mt-2 text-xs">{t("analytics.bookingReport.notCompleted")}</p>}
      </div>
      <div className="mt-3 space-y-3">
        <BookingAmountGroup title={t("analytics.cash.walletDetail")} rows={[
          { label: t("analytics.income.walletRental"), amount: selectedAmounts.platformFee === null ? null : selectedAmounts.rental - selectedAmounts.directRental - selectedAmounts.platformFee },
          { label: t("analytics.revenue.walletSurcharge"), amount: selectedAmounts.walletSurcharge },
          { label: t("analytics.income.wallet"), amount: selectedAmounts.afterFee === null ? null : selectedAmounts.afterFee - selectedAmounts.direct },
        ]} />
        <BookingAmountGroup title={t("analytics.income.direct")} rows={[
          { label: t("analytics.income.directRental"), amount: selectedAmounts.directRental },
          { label: t("analytics.income.externalSurcharge"), amount: selectedAmounts.externalSurcharge },
          { label: t("analytics.income.direct"), amount: selectedAmounts.direct },
        ]} />
        <BookingAmountGroup title={t("analytics.bookingReport.rentalGroup")} rows={[
          { label: t("analytics.bookingReport.totalAmount"), amount: selected.totalAmount },
          { label: t("analytics.revenue.platformFee"), amount: selectedAmounts.platformFee },
          { label: t("analytics.bookingReport.depositRequired"), amount: selected.depositRequired },
          { label: t("analytics.cash.depositPaid"), amount: selected.depositPaid },
          ...(selected.depositHeld > 0 ? [{ label: t("analytics.cash.depositHeld"), amount: selected.depositHeld }] : []),
        ]} />
        {(selected.promotionCode || selected.promotionDiscount > 0) && <BookingAmountGroup title={t("analytics.tabs.promotions")} rows={[
          { label: t("analytics.promotionReport.discount"), amount: selected.promotionDiscount },
          { label: t("analytics.promotionReport.ownerShare"), amount: selected.ownerShare },
          { label: t("analytics.promotionReport.platformShare"), amount: selected.platformShare },
          { label: t("analytics.promotionReport.sponsorIncome"), amount: selected.sponsorIncome },
        ]} />}
      </div>
    </Modal>}
  </AnalyticsPanel>;
}

function BookingBreakdownFilters({ keyword, status, statusLabel, onApply }: {
  keyword: string; status: string; statusLabel: (status: string) => string; onApply: (keyword: string, status: string) => void;
}) {
  const { t } = useTranslation("owner");
  const [draftStatus, setDraftStatus] = useState(status);
  return <form className="mb-3 flex flex-wrap items-end gap-3" onSubmit={event => {
    event.preventDefault();
    onApply(String(new FormData(event.currentTarget).get("keyword") ?? ""), draftStatus);
  }}>
    <label className="min-w-0 flex-1 basis-56 text-xs text-text-secondary">
      {t("analytics.bookingReport.search")}
      <input name="keyword" type="search" maxLength={100} defaultValue={keyword} placeholder={t("analytics.bookingReport.searchHint")}
        className="mt-2 h-10 w-full rounded-md border border-ui-border-strong bg-surface-card px-3 text-sm text-text-primary focus-visible:outline-brand-500" />
    </label>
    <label className="min-w-0 flex-1 basis-40 text-xs text-text-secondary">
      <span className="mb-2 block">{t("analytics.bookingReport.columns.status")}</span>
      <FormDropdown value={draftStatus} onChange={setDraftStatus} triggerClassName="text-xs" menuClassName="reports-compact"
        aria-label={t("analytics.bookingReport.columns.status")}
        options={[{ value: "", label: t("analytics.bookingReport.allStatuses") },
          ...Object.keys(bookingStatusKeys).map(value => ({ value, label: statusLabel(value) }))]} />
    </label>
    <Button type="submit"><Search size={16} aria-hidden="true" />{t("analytics.actions.apply")}</Button>
  </form>;
}

function PromotionBreakdown({ rows, sponsorIncome, onSelect }: {
  rows: OwnerPromotionFinancials[]; sponsorIncome: number; onSelect: (id: number) => void;
}) {
  const { t } = useTranslation("owner");
  const total = rows.reduce((sum, row) => ({
    trips: sum.trips + row.trips, discount: sum.discount + row.discount,
    ownerShare: sum.ownerShare + row.ownerShare, platformShare: sum.platformShare + row.platformShare,
  }), { trips: 0, discount: 0, ownerShare: 0, platformShare: 0 });
  return <>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard icon={TicketPercent} tone="brand" label={t("analytics.promotionReport.trips")} value={number(total.trips)} />
      <StatCard icon={ReceiptText} tone="blue" label={t("analytics.promotionReport.discount")} value={money(total.discount)} />
      <StatCard icon={Wallet} tone="amber" label={t("analytics.promotionReport.ownerShare")} value={money(total.ownerShare)} />
      <StatCard icon={ArrowLeftRight} tone="emerald" label={t("analytics.promotionReport.sponsorIncome")} value={money(sponsorIncome)}
        description={t("analytics.promotionReport.sponsorDescription")} />
    </div>
    <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <AnalyticsPanel title={t("analytics.promotionReport.title")} description={t("analytics.promotionReport.description")} icon={TicketPercent}
        action={<Link className="text-sm font-semibold text-brand-700 dark:text-brand-300" to="/owner/promotions">{t("analytics.promotionReport.manage")}</Link>}>
        {rows.length ? <ul className="divide-y divide-ui-border">{rows.map(row => <li key={row.promotionId}
          className="flex flex-wrap items-center justify-between gap-3 py-3">
          <div className="min-w-0"><p className="break-words text-sm font-semibold">{row.name}</p>
            <p className="text-xs text-text-muted">{row.code} · {t("analytics.promotionReport.tripCount", { count: row.trips })}</p></div>
          <div className="flex flex-wrap items-center gap-3">
            <div><p className="text-sm font-semibold tabular-nums">{money(row.discount)}</p>
              <p className="text-xs text-text-muted">{t("analytics.promotionReport.ownerShare")} · {money(row.ownerShare)}</p></div>
            <Button size="sm" variant="secondary" onClick={() => onSelect(row.promotionId)}>{t("analytics.promotionReport.viewTrips")}</Button>
          </div>
        </li>)}</ul> : <p className="py-8 text-center text-sm text-text-muted">{t("analytics.promotionReport.empty")}</p>}
      </AnalyticsPanel>
      <MoneyComposition title={t("analytics.promotionReport.composition")} description={t("analytics.promotionReport.description")}
        totalLabel={t("analytics.promotionReport.discount")} slices={[
          { key: "platform", label: t("analytics.promotionReport.platformShare"), value: total.platformShare, color: chartColors[0] },
          { key: "owner", label: t("analytics.promotionReport.ownerShare"), value: total.ownerShare, color: chartColors[1] },
        ]} />
    </div>
  </>;
}
