import { useContext, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import axios from "axios";
import { Activity, ArrowDownToLine, ArrowLeft, ArrowRight, BarChart3, CalendarCheck, CarFront, CircleHelp, Coins, LayoutDashboard, Plus, ReceiptText, RefreshCw, Scale, SlidersHorizontal, Star, TicketPercent, TrendingUp, Trophy, Wallet, XCircle, type LucideIcon } from "lucide-react";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import FormDropdown from "@/components/common/FormDropdown";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import AnalyticsPanel from "./AnalyticsPanel";
import StatCard from "@/components/dashboard/StatCard";
import { DashboardMasthead } from "@/features/operations/OperationsDashboardUi";
import ReportMetric from "@/features/reporting/components/ReportMetric";
import { AnalyticsReportPresentation } from "./analyticsPresentationContext";
import { BookingPagination } from "@/features/booking/components/BookingListControls";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { getOwnerAnalytics, getOwnerWorkbook } from "./service";
import { comparison, datePreset, defaultFilters, money, number, percent, presetLabels, shortDate, validateDates, vietnamToday, type AnalyticsFilters, type AnalyticsPreset, type OwnerAnalytics, type VehicleAnalytics } from "./types";
import { VehicleAnalyticsDetailPanel } from "./VehicleAnalyticsDetails";
import VehicleAnalyticsTable from "./VehicleAnalyticsTable";
import OwnerTrendChart from "./OwnerTrendChart";
import OwnerAnalyticsBreakdownPanel from "./OwnerAnalyticsBreakdownPanel";
import { OwnerAnalyticsOverview, OwnerRecentBookings } from "./OwnerAnalyticsOverview";

const panel = "rounded-2xl border border-ui-border bg-surface-card p-5 shadow-sm";
const field = "mt-2 w-full min-w-0 rounded-xl border border-ui-border bg-surface-card px-3 py-2.5 text-sm focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-500/10 dark:border-ui-border dark:bg-surface-base";
const message = (e: unknown, fallback: string) => axios.isAxiosError(e) ? String(e.response?.data?.message || fallback) : e instanceof Error ? e.message : fallback;
const presetLabelKeys: Record<string, string> = { "7": "analytics.presets.days7", "30": "analytics.presets.days30", "90": "analytics.presets.days90", month: "analytics.presets.month", previousMonth: "analytics.presets.previousMonth" };
const ownerTabs = [
  { key: "overview", icon: LayoutDashboard },
  { key: "cash", icon: Wallet },
  { key: "bookings", icon: ReceiptText },
  { key: "promotions", icon: TicketPercent },
] as const;

export default function OwnerAnalyticsPage({ system = false }: { system?: boolean }) {
  const userId = useAuthStore(s => s.user?.userId);
  return <AnalyticsReportPresentation.Provider value={system}><OwnerAnalyticsContent key={`${userId}-${system}`} system={system} /></AnalyticsReportPresentation.Provider>;
}

function OwnerAnalyticsContent({ system }: { system: boolean }) {
  const { t } = useTranslation("owner");
  const location = useLocation();
  const basePath = system ? (location.pathname.startsWith("/staff/") ? "/staff" : "/admin") : "/owner";
  const dropdownTypography = { triggerClassName: system ? undefined : "text-xs", menuClassName: "reports-compact" };
  const [params, setParams] = useSearchParams();
  const requestedTab = params.get("tab");
  const tab = system ? "overview" : ownerTabs.find(item => item.key === requestedTab)?.key ?? "overview";
  const ownerOverview = !system && tab === "overview";
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [rankingMetric, setRankingMetric] = useState<"income" | "bookings">("income");
  const defaults = useMemo(defaultFilters, []);
  const fromDate = params.get("fromDate") ?? defaults.fromDate;
  const toDate = params.get("toDate") ?? defaults.toDate;
  const granularity = (params.get("granularity") ?? defaults.granularity) as AnalyticsFilters["granularity"];
  const vehicleId = params.get("vehicleId") ? Number(params.get("vehicleId")) : undefined;
  const sort = (params.get("sort") ?? "income") as AnalyticsFilters["sort"];
  const page = Math.max(1, Number(params.get("page")) || 1);
  const filters: AnalyticsFilters = useMemo(() => ({ fromDate, toDate, granularity, vehicleId, sort, page, pageSize: 10 }), [fromDate, toDate, granularity, vehicleId, sort, page]);
  const detailVehicleId = Number(params.get("detailVehicleId")) || vehicleId;
  const bookingPage = Math.max(1, Number(params.get("bookingPage")) || 1);
  const disputePage = Math.max(1, Number(params.get("disputePage")) || 1);
  const detailFilters = useMemo(() => ({ fromDate, toDate, granularity, vehicleId: detailVehicleId, sort: "income" as const, page: 1, pageSize: 10, bookingPage, disputePage }), [fromDate, toDate, granularity, detailVehicleId, bookingPage, disputePage]);
  const [draft, setDraft] = useState(filters);
  const [data, setData] = useState<OwnerAnalytics | null>(null);
  const [loading, setLoading] = useState(true); const [error, setError] = useState(""); const [formError, setFormError] = useState("");
  const [reload, setReload] = useState(0); const [exporting, setExporting] = useState(false); const [exportError, setExportError] = useState("");
  useEffect(() => { setDraft(filters); setFormError(""); setExportError(""); }, [filters]);
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setData(null); setError("");
    getOwnerAnalytics(filters, controller.signal, system).then(result => { if (!controller.signal.aborted) setData(result); }).catch(e => { if (!controller.signal.aborted) setError(message(e, t("analytics.errors.network"))); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [filters, reload, system, t]);
  function update(values: Partial<AnalyticsFilters>) {
    const resetDetails = ["vehicleId", "fromDate", "toDate"].some(key => key in values);
    const next = { ...filters, ...values }; const query = new URLSearchParams(params);
    if (resetDetails) { query.delete("detailVehicleId"); query.delete("bookingPage"); query.delete("disputePage"); query.delete("financialPage"); query.delete("financialBooking"); }
    query.set("fromDate", next.fromDate); query.set("toDate", next.toDate); query.set("granularity", next.granularity); query.set("sort", next.sort);
    if (next.vehicleId) query.set("vehicleId", String(next.vehicleId)); else query.delete("vehicleId");
    if (next.page > 1) query.set("page", String(next.page)); else query.delete("page");
    setParams(query);
  }
  function selectDetails(id: number) {
    const query = new URLSearchParams(params);
    query.set("detailVehicleId", String(id)); query.delete("bookingPage"); query.delete("disputePage");
    setParams(query);
  }
  function updateDetails(key: "bookingPage" | "disputePage", value: number) {
    const query = new URLSearchParams(params);
    if (value > 1) query.set(key, String(value)); else query.delete(key);
    setParams(query);
  }
  function apply(e: FormEvent) {
    e.preventDefault(); const issue = validateDates(draft.fromDate, draft.toDate); setFormError(issue);
    if (!issue) update({ ...draft, page: 1 });
  }
  async function download() {
    if (exporting || !data) return; setExporting(true); setExportError("");
    try {
      const bytes = await getOwnerWorkbook(filters, system); const url = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
      const link = document.createElement("a"); link.href = url; link.download = `movevn-${system ? "he-thong" : "chu-xe"}-${filters.fromDate}-${filters.toDate}.xlsx`;
      document.body.appendChild(link); link.click(); link.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) { setExportError(message(e, t("analytics.errors.action"))); } finally { setExporting(false); }
  }
  const bookingVehicleId = tab === "bookings" && data?.vehicleOptions.some(vehicle => vehicle.vehicleId === detailVehicleId)
    ? detailVehicleId : undefined;
  const scopeVehicleId = filters.vehicleId ?? bookingVehicleId;
  const selectedVehicle = data?.vehicleOptions.find(v => v.vehicleId === scopeVehicleId);
  const periodPresets = presetLabels.map(({ key }) => ({ key, label: t(presetLabelKeys[key]), ...datePreset(key) }));
  const activePreset = periodPresets.find(p => p.fromDate === fromDate && p.toDate === toDate)?.key ?? "";
  const vehicleOptions = [{ value: "", label: t("analytics.period.allVehicles") },
    ...(data?.vehicleOptions ?? []).map(v => ({ value: String(v.vehicleId), label: `${v.licensePlate} · ${v.name}` }))];
  const recentBookingsQuery = new URLSearchParams(params);
  for (const key of ["detailVehicleId", "financialPage", "financialKeyword", "financialStatus", "financialPromotion", "financialBooking"]) recentBookingsQuery.delete(key);
  recentBookingsQuery.set("tab", "bookings");

  const periodForm = <>
    <form onSubmit={apply} className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_1.4fr_auto]">
      <label className="min-w-0 text-xs text-text-muted dark:text-text-secondary">{t("analytics.period.fromDate")}<input aria-label={t("analytics.period.fromDate")} type="date" required min="2000-01-01" max={vietnamToday()} className={field} value={draft.fromDate} onChange={e => setDraft(d => ({ ...d, fromDate: e.target.value }))} /></label>
      <label className="min-w-0 text-xs text-text-muted dark:text-text-secondary">{t("analytics.period.toDate")}<input aria-label={t("analytics.period.toDate")} type="date" required min="2000-01-01" max={vietnamToday()} className={field} value={draft.toDate} onChange={e => setDraft(d => ({ ...d, toDate: e.target.value }))} /></label>
      <label className="min-w-0 text-xs text-text-muted dark:text-text-secondary"><span className="mb-2 block">{t("analytics.period.granularity")}</span><FormDropdown {...dropdownTypography} aria-label={t("analytics.period.granularity")} className="mt-0 w-full" value={draft.granularity} onChange={value => setDraft(d => ({ ...d, granularity: value as AnalyticsFilters["granularity"] }))} options={[{ value: "day", label: t("analytics.period.granularityDay") }, { value: "week", label: t("analytics.period.granularityWeek") }, { value: "month", label: t("analytics.period.granularityMonth") }]} /></label>
      <label className="min-w-0 text-xs text-text-muted dark:text-text-secondary"><span className="mb-2 block">{t("analytics.period.vehicle")}</span><FormDropdown {...dropdownTypography} aria-label={t("analytics.period.vehicle")} className="mt-0 w-full" value={draft.vehicleId ? String(draft.vehicleId) : ""} onChange={value => setDraft(d => ({ ...d, vehicleId: value ? Number(value) : undefined }))} options={vehicleOptions} /></label>
      <Button type="submit" className="!min-h-11">{t("analytics.actions.apply")}</Button>
    </form>
    {formError && <p role="alert" className="mt-3 text-sm text-rose-600 dark:text-rose-300">{formError}</p>}
  </>;

  return <div className={`${system ? "reports-workspace ops-dash reports-compact " : "max-w-7xl "}mx-auto w-full min-w-0 ${ownerOverview ? "space-y-4" : system ? "space-y-5" : "space-y-6"} text-text-primary dark:text-text-primary`}>
    <AnalyticsHeader
      system={system}
      title={system ? t("analytics.header.titleSystem") : t("analytics.header.titleOwner")}
      description={t(ownerOverview ? "analytics.overview.description" : "analytics.header.description")}
    >
        {system ? <Link to={`${basePath}/reports`} className="text-sm font-semibold text-brand-700">{t("analytics.actions.overview")}</Link> : !ownerOverview && <>
        <Link to="/owner/vehicles/add" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-brand-200 bg-surface-card px-3 text-sm font-semibold text-brand-700 transition-colors hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-brand-800 dark:text-brand-300"><Plus size={16} />{t("analytics.actions.addVehicle")}</Link>
        <Link to="/owner/bookings" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-brand-200 bg-surface-card px-3 text-sm font-semibold text-brand-700 transition-colors hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-brand-800 dark:text-brand-300">{t("analytics.actions.bookings")}<ArrowRight size={16} /></Link>
        </>}
        <Button variant="secondary" disabled={loading} onClick={() => setReload(x => x + 1)} aria-label={t("analytics.actions.refreshAria")}>{loading ? <LoadingSpinner variant="inline" className="h-4 w-4" /> : <RefreshCw size={16} />}{t("analytics.actions.refresh")}</Button>
        <Button disabled={!data || loading} isLoading={exporting} onClick={() => { void download(); }}><ArrowDownToLine size={16} />{t("analytics.actions.export")}</Button>
    </AnalyticsHeader>

    {!system && <nav aria-label={t("analytics.tabs.label")} className="overflow-x-auto pb-1">
      <div className="flex min-w-max gap-1 rounded-lg border border-ui-border bg-surface-card p-1 shadow-xs dark:bg-surface-elevated">
        {ownerTabs.map(({ key, icon: Icon }) => {
          const query = new URLSearchParams(params);
          if (key === "overview") query.delete("tab"); else query.set("tab", key);
          if (key !== "bookings") query.delete("financialBooking");
          return <Link key={key} to={{ search: query.toString() }} aria-current={tab === key ? "page" : undefined}
            className={`inline-flex min-h-9 items-center gap-2 whitespace-nowrap rounded-md px-3 py-2 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${tab === key ? "bg-brand-600 text-white" : "text-text-secondary hover:bg-surface-subtle dark:hover:bg-surface-base"}`}>
            <Icon size={16} aria-hidden="true" />{t(`analytics.tabs.${key}`)}
          </Link>;
        })}
      </div>
    </nav>}

    {ownerOverview ? <section aria-label={t("analytics.scope.aria")} className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <CalendarCheck size={19} className="shrink-0 text-brand-600 dark:text-brand-300" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-sm font-semibold tabular-nums">{shortDate(fromDate)} – {shortDate(toDate)}</p>
            <p className="break-words text-xs text-text-secondary">{selectedVehicle ? `${selectedVehicle.name} · ${selectedVehicle.licensePlate}` : t("analytics.scope.allVehicles")} · {t("analytics.overview.timeZone")}</p>
          </div>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {filters.vehicleId && <Button size="sm" variant="secondary" onClick={() => update({ vehicleId: undefined, page: 1 })}>
            <ArrowLeft size={14} aria-hidden="true" />{t("analytics.scope.backToFleet")}</Button>}
          <FormDropdown {...dropdownTypography} className="mt-0 hidden w-36 sm:block" aria-label={t("analytics.overview.quickPeriod")}
            value={activePreset} options={[...periodPresets.map(p => ({ value: p.key, label: p.label })), { value: "", label: t("analytics.overview.customPeriod") }]}
            onChange={value => value ? update({ ...datePreset(value as AnalyticsPreset), page: 1 }) : setShowAdvancedFilters(true)} />
          <FormDropdown {...dropdownTypography} className="mt-0 hidden w-44 sm:block" aria-label={t("analytics.overview.quickVehicle")}
            value={vehicleId ? String(vehicleId) : ""} options={vehicleOptions} disabled={loading}
            onChange={value => update({ vehicleId: value ? Number(value) : undefined, page: 1 })} />
          <Button type="button" variant="secondary" aria-expanded={showAdvancedFilters} aria-controls="owner-analytics-advanced"
            onClick={() => setShowAdvancedFilters(open => !open)}><SlidersHorizontal size={16} aria-hidden="true" />{t("analytics.overview.filters")}</Button>
        </div>
      </div>
      <div id="owner-analytics-advanced" hidden={!showAdvancedFilters} className="rounded-xl border border-ui-border bg-surface-card p-4">{periodForm}</div>
    </section> : <AnalyticsPanel icon={CalendarCheck} tone="sky" title={t("analytics.period.title")} description={t(system ? "analytics.period.descriptionSystem" : "analytics.period.descriptionOwner")}
      action={<div className="flex flex-wrap gap-1.5">{periodPresets.map(({ key, fromDate, toDate, label }) => <button key={key} type="button"
        aria-pressed={fromDate === filters.fromDate && toDate === filters.toDate} onClick={() => update({ fromDate, toDate, page: 1 })}
        className="rounded-lg bg-surface-base px-3 py-1.5 text-xs font-medium text-text-muted transition hover:bg-brand-50 aria-pressed:bg-brand-600 aria-pressed:text-white dark:bg-surface-elevated dark:text-text-secondary">{label}</button>)}</div>}>
      {periodForm}
    </AnalyticsPanel>}
    {exportError && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{exportError}</p>}
    {loading && <div role="status" className={panel}><p className="text-sm text-text-muted dark:text-text-muted">{t("analytics.period.loading")}</p><div aria-hidden="true" className="mt-5 grid animate-pulse gap-4 sm:grid-cols-3">{[1, 2, 3].map(i => <div key={i} className="h-24 rounded-xl bg-surface-subtle dark:bg-surface-elevated" />)}</div></div>}
    {error && <div role="alert" className={panel + " flex flex-wrap items-center justify-between gap-3 text-sm text-rose-600 dark:text-rose-300"}><p>{error}</p><div className="flex gap-2"><Button variant="secondary" onClick={() => setReload(x => x + 1)}>{t("analytics.actions.retry")}</Button><Button variant="secondary" onClick={() => setParams({})}>{t("analytics.actions.clearFilters")}</Button></div></div>}
    {data && <>
      {!ownerOverview && <section aria-label={t("analytics.scope.aria")} data-tone={system ? "sky" : undefined} className={system ? "ops-dash-card report-panel overflow-hidden" : "overflow-hidden rounded-2xl border border-ui-border bg-surface-card shadow-sm dark:border-brand-500/20 dark:bg-surface-elevated"}>
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <span className={system ? "ops-dash-icon" : "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300"}><CarFront size={system ? 18 : 23} aria-hidden="true" /></span>
            <div className="min-w-0"><p className="text-xs font-medium text-text-muted dark:text-text-muted">{selectedVehicle ? t("analytics.scope.viewingVehicle") : t("analytics.scope.viewingAll")}</p>
              <h2 className="mt-1 break-words text-base font-semibold">{selectedVehicle ? selectedVehicle.name : t("analytics.scope.allVehicles")}</h2>
              {selectedVehicle && <span className="mt-2 inline-flex max-w-full break-all rounded-md border border-brand-100 bg-brand-50 px-2.5 py-1 text-xs font-semibold tracking-wide text-brand-700 dark:border-brand-500/20 dark:bg-brand-500/10 dark:text-brand-300">{selectedVehicle.licensePlate}</span>}
            </div>
          </div>
          {scopeVehicleId && <button type="button" onClick={() => update({ vehicleId: undefined, page: 1 })} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-brand-200 bg-surface-card px-4 py-2.5 text-sm font-semibold text-brand-700 transition hover:border-brand-300 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-300 dark:hover:bg-brand-500/20 dark:focus-visible:ring-offset-surface-elevated"><ArrowLeft size={18} aria-hidden="true" />{t("analytics.scope.backToFleet")}</button>}
        </div>
        <dl className="grid border-t border-brand-100 sm:grid-cols-2 dark:border-brand-500/20">
          <div className="flex items-start gap-3 bg-brand-50/50 px-5 py-4 dark:bg-brand-500/5"><CalendarCheck size={18} className="mt-0.5 shrink-0 text-brand-500 dark:text-brand-300" aria-hidden="true" /><div className="min-w-0"><dt className="text-xs font-medium text-brand-600 dark:text-brand-300">{t("analytics.scope.currentPeriod")}</dt><dd className="mt-1 text-sm font-semibold tabular-nums text-text-primary dark:text-text-primary">{shortDate(data.period.fromDate)} – {shortDate(data.period.toDate)}</dd></div></div>
          <div className="flex items-start gap-3 border-t border-brand-100 bg-surface-base/60 px-5 py-4 sm:border-l sm:border-t-0 sm:px-6 dark:border-brand-500/20 dark:bg-surface-card/[0.02]"><CalendarCheck size={18} className="mt-0.5 shrink-0 text-text-muted dark:text-text-muted" aria-hidden="true" /><div className="min-w-0"><dt className="text-xs font-medium text-text-muted dark:text-text-muted">{t("analytics.scope.comparisonPeriod")}</dt><dd className="mt-1 text-sm font-medium tabular-nums text-text-secondary dark:text-text-secondary">{shortDate(data.comparisonPeriod.fromDate)} – {shortDate(data.comparisonPeriod.toDate)}</dd></div></div>
        </dl>
      </section>}
      {tab === "overview" ? <>
      {ownerOverview ? <OwnerAnalyticsOverview report={data} granularity={granularity} vehicleId={filters.vehicleId} onGranularityChange={granularity => update({ granularity })} /> : <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Metric icon={Coins} title={t("analytics.metrics.totalReceived")} value={money(data.summary.totalReceived)} comparisonText={comparison(data.summary.totalReceived, data.previousSummary.totalReceived)} detail={t("analytics.metrics.totalReceivedDetail")} highlight />
        <Metric icon={CalendarCheck} title={t("analytics.metrics.confirmedBookings")} value={number(data.summary.confirmedBookings)} comparisonText={comparison(data.summary.confirmedBookings, data.previousSummary.confirmedBookings)} detail={t("analytics.metrics.newRequests", { count: data.summary.bookingsCreated })} />
        <Metric icon={Activity} title={t("analytics.metrics.completedTrips")} value={number(data.summary.completedTrips)} comparisonText={comparison(data.summary.completedTrips, data.previousSummary.completedTrips)} detail={t("analytics.metrics.completedTripsDetail")} />
        <Metric icon={BarChart3} title={t("analytics.metrics.bookedDays")} value={percent(data.summary.utilizationRate)} comparisonText={t("analytics.metrics.bookedDaysComparison", { booked: data.summary.bookedDays, fleet: data.summary.fleetDays })} detail={t("analytics.metrics.bookedDaysDetail")} />
        <Metric icon={XCircle} title={t("analytics.metrics.cancellationRate")} value={percent(data.summary.cancellationRate)} comparisonText={t("analytics.metrics.cancellationComparison", { cancelled: data.summary.cancelledBookings, rejected: data.summary.rejectedBookings })} detail={t("analytics.metrics.cancellationDetail")} />
        <Metric icon={Star} title={t("analytics.metrics.rating")} value={data.summary.averageRating === null ? t("analytics.metrics.noRating") : number(data.summary.averageRating) + " / 5"} comparisonText={t("analytics.metrics.ratingComparison", { count: data.summary.reviewCount })} detail={t("analytics.metrics.ratingDetail")} />
      </div>}
      {system && <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[
        [t("analytics.metrics.walletIncome"), data.summary.walletIncome], [t("analytics.breakdown.walletSurcharge"), data.summary.walletSurchargeIncome],
        [t("analytics.breakdown.directRental"), data.summary.directRentalIncome], [t("analytics.breakdown.externalSurcharge"), data.summary.externalSurchargeIncome],
        [t("analytics.breakdown.completedTripValue"), data.summary.completedTripValue], [t("analytics.breakdown.bookingEarnings"), data.summary.bookingEarnings], [t("analytics.breakdown.sponsorIncome"), data.summary.sponsorIncome], [t("analytics.breakdown.incomeReversals"), data.summary.incomeReversals],
      ].map(([label, value]) => <article key={label} className="rounded-xl border border-ui-border bg-surface-base/50 p-4 dark:border-ui-border dark:bg-surface-card/[0.02]"><p className="text-xs text-text-muted dark:text-text-muted">{label}</p><p className="mt-2 break-words text-base font-bold tabular-nums">{money(Number(value))}</p></article>)}</div>}
      {system && <AnalyticsPanel icon={Scale} tone="amber" title={t("analytics.disputes.title")} description={t("analytics.disputes.description")}>
        <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">{[["analytics.disputes.created", data.summary.disputesCreated], ["analytics.disputes.open", data.summary.openDisputes], ["analytics.disputes.resolved", data.summary.resolvedDisputes], ["analytics.disputes.lifetime", data.summary.lifetimeDisputes]].map(([label, value]) => <div key={String(label)} className="rounded-xl border border-rose-100 bg-rose-50/40 p-4"><dt className="text-xs font-medium text-text-secondary">{t(String(label))}</dt><dd className="mt-2 text-2xl font-bold tabular-nums text-rose-700">{value}</dd></div>)}</dl>
        {!filters.vehicleId && <p className="mt-3 text-xs text-text-secondary">{t("analytics.disputes.pickVehicle")}</p>}
      </AnalyticsPanel>}
      {system && <Metric icon={Coins} title={t("analytics.platformRevenue.title")} value={money(data.summary.platformRevenue)} comparisonText={comparison(data.summary.platformRevenue, data.previousSummary.platformRevenue)} detail={t("analytics.platformRevenue.detail")} />}
      {system && <OwnerTrendChart points={data.trend} />}
      {ownerOverview ? <Ranking title={t("analytics.overview.ranking")} description={t(rankingMetric === "income" ? "analytics.income.rankingDescription" : "analytics.ranking.topBookedDescription")}
        items={rankingMetric === "income" ? data.topIncomeVehicles : data.topBookedVehicles} metric={rankingMetric} onSelect={selectDetails}
        action={<FormDropdown {...dropdownTypography} className="mt-0 w-full sm:w-48" aria-label={t("analytics.overview.rankingMetric")}
          value={rankingMetric} onChange={value => setRankingMetric(value as typeof rankingMetric)}
          options={[{ value: "income", label: t("analytics.income.total") }, { value: "bookings", label: t("analytics.metrics.confirmedBookings") }]} />} />
        : <div className="grid gap-6 xl:grid-cols-2"><Ranking title={t("analytics.ranking.topBooked")} description={t("analytics.ranking.topBookedDescription")} items={data.topBookedVehicles} metric="bookings" onSelect={selectDetails} /><Ranking title={t("analytics.ranking.topIncome")} description={t("analytics.ranking.topIncomeDescription")} items={data.topIncomeVehicles} metric="income" onSelect={selectDetails} /></div>}
      {ownerOverview && <OwnerRecentBookings report={data} bookingsQuery={recentBookingsQuery.toString()} />}
      <AnalyticsPanel icon={CarFront} tone="brand" title={t("analytics.vehicles.title")} description={t("analytics.vehicles.description", { count: data.vehicles.totalCount })} action={<FormDropdown {...dropdownTypography} aria-label={t("analytics.vehicles.sortAria")} className="mt-0 w-full sm:w-56" value={filters.sort} onChange={value => update({ sort: value as AnalyticsFilters["sort"], page: 1 })} options={[{ value: "income", label: t("analytics.vehicles.sortIncome") }, { value: "bookings", label: t("analytics.vehicles.sortBookings") }, { value: "disputes", label: t("analytics.vehicles.sortDisputes") }, ...(system ? [{ value: "platformRevenue", label: t("analytics.vehicles.sortPlatformRevenue") }] : []), { value: "utilization", label: t("analytics.vehicles.sortUtilization") }]} />}>
        {data.vehicles.items.length === 0 ? <div className="py-10 text-center"><CarFront size={36} className="mx-auto mb-4 text-brand-400" /><p className="text-sm text-text-muted dark:text-text-muted">{t("analytics.vehicles.empty")}</p>{!system && <Link to="/owner/vehicles/add" className="mt-3 inline-flex text-sm font-semibold text-brand-600 dark:text-brand-300">{t("analytics.vehicles.addVehicle")}<ArrowRight size={16} /></Link>}</div> : <>
          <VehicleAnalyticsTable items={data.vehicles.items} system={system} onSelect={selectDetails} />
        </>}
        <div className="mt-5"><BookingPagination page={data.vehicles.page} totalPages={data.vehicles.totalPages} onPageChange={page => update({ page })} /></div>
      </AnalyticsPanel>
      {detailVehicleId && <VehicleAnalyticsDetailPanel key={detailVehicleId} filters={detailFilters} initialData={detailVehicleId === filters.vehicleId ? data : undefined} system={system} basePath={basePath} vehicle={data.vehicleOptions.find(v => v.vehicleId === detailVehicleId)} onBookingPage={page => updateDetails("bookingPage", page)} onDisputePage={page => updateDetails("disputePage", page)} />}
      {ownerOverview && <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Metric icon={Star} title={t("analytics.metrics.rating")} value={data.summary.averageRating === null ? t("analytics.metrics.noRating") : number(data.summary.averageRating) + " / 5"} comparisonText={t("analytics.metrics.ratingComparison", { count: data.summary.reviewCount })} detail={t("analytics.metrics.ratingDetail")} />
        <AnalyticsPanel icon={Scale} tone="amber" title={t("analytics.disputes.title")} description={t("analytics.disputes.description")}>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[["analytics.disputes.created", data.summary.disputesCreated], ["analytics.disputes.open", data.summary.openDisputes], ["analytics.disputes.resolved", data.summary.resolvedDisputes], ["analytics.disputes.lifetime", data.summary.lifetimeDisputes]].map(([label, value]) => <div key={String(label)}><dt className="text-xs font-medium text-text-secondary">{t(String(label))}</dt><dd className="mt-1 text-lg font-bold tabular-nums">{value}</dd></div>)}</dl>
        </AnalyticsPanel>
      </div>}
      <div className="rounded-2xl border border-brand-100 bg-brand-50/40 p-5 text-sm leading-6 dark:border-brand-500/20 dark:bg-brand-500/5"><h2 className="mb-2 flex items-center gap-2 font-semibold text-brand-800 dark:text-brand-200"><TrendingUp size={17} />{t("analytics.insight.title")}</h2><p className="text-text-secondary dark:text-text-secondary">{data.summary.vehicles === 0 ? t("analytics.insight.noVehicles") : data.summary.vehiclesWithoutBookings > 0 ? t("analytics.insight.missingBookings", { without: data.summary.vehiclesWithoutBookings, total: data.summary.vehicles }) : t("analytics.insight.allHaveBookings")}</p>{data.summary.bookingsCreated >= 5 && data.summary.cancellationRate >= 30 && <p className="mt-2 text-amber-800 dark:text-amber-300">{t("analytics.insight.cancelWarning")}</p>}</div>
      </> : <OwnerAnalyticsBreakdownPanel key={tab} section={tab} report={data} filters={{ ...filters, vehicleId: scopeVehicleId }} reload={reload} />}
      {data.completedWithoutDateCount > 0 && <p className="rounded-xl bg-amber-50 p-4 text-xs leading-6 text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">{t("analytics.completedWithoutDate", { count: data.completedWithoutDateCount })}</p>}
      <details className={panel}><summary className="cursor-pointer text-sm font-semibold marker:text-brand-500"><CircleHelp size={16} className="mr-2 inline text-brand-500" />{t("analytics.definitions.title")}</summary><div className="mt-5 space-y-4">{data.definitions.filter(d => system || !["walletIncome", "directRentalIncome", "externalSurchargeIncome", "totalReceived", "platformRevenue"].includes(d.key)).map(d => <div key={d.key}><h3 className="text-sm font-semibold">{d.label}</h3><p className="mt-1 text-xs leading-6 text-text-muted dark:text-text-secondary">{d.description}</p></div>)}</div></details>
      <p className="text-right text-caption text-text-muted dark:text-text-muted">{t("analytics.footer", { time: new Date(data.generatedAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }) })}</p>
    </>}
  </div>;
}

function Metric({ icon: Icon, title, value, comparisonText, detail, highlight = false }: { icon: LucideIcon; title: string; value: ReactNode; comparisonText: string; detail: string; highlight?: boolean }) {
  const reportPresentation = useContext(AnalyticsReportPresentation);
  if (reportPresentation) return <ReportMetric label={title} icon={Icon} tone={highlight ? "emerald" : "brand"} value={value} description={<><span className="block font-medium">{comparisonText}</span><span className="mt-1 block leading-5">{detail}</span></>} highlight={highlight} />;
  return <StatCard className={highlight ? "h-full !border-brand-200 dark:!border-brand-500/25" : "h-full"} label={title} icon={Icon} tone="brand" value={<span className={highlight ? "text-brand-700 dark:text-brand-300" : undefined}>{value}</span>} description={<><span className="block font-medium text-text-secondary">{comparisonText}</span><span className="mt-1 block leading-5">{detail}</span></>} />;
}

function AnalyticsHeader({ system, title, description, children }: { system: boolean; title: string; description: string; children: ReactNode }) {
  return system ? <DashboardMasthead icon={CarFront} title={title} description={description}><div className="flex flex-wrap items-center gap-2">{children}</div></DashboardMasthead>
    : <DashboardHeader eyebrow="" title={title} description={description} actions={children} />;
}

function Ranking({ title, description, items, metric, onSelect, action }: { title: string; description: string; items: VehicleAnalytics[]; metric: "income" | "bookings"; onSelect: (id: number) => void; action?: ReactNode }) {
  const { t } = useTranslation("owner");
  const system = useContext(AnalyticsReportPresentation);
  const value = (v: VehicleAnalytics) => metric === "bookings" ? v.confirmedBookings : system ? v.totalReceived : v.revenue?.afterFee ?? 0;
  const max = Math.max(1, ...items.map(value));
  return <AnalyticsPanel icon={Trophy} tone={metric === "income" ? "teal" : "brand"} title={title} description={description} action={action}>{items.length === 0 ? <p className="py-10 text-center text-sm text-text-muted">{t("analytics.ranking.empty")}</p> : <ol className="space-y-5">{items.map((v, i) => <li key={v.vehicleId}><button type="button" onClick={() => onSelect(v.vehicleId)} className="group flex w-full min-w-0 items-center gap-3 text-left"><span className={"flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold " + (i === 0 ? "bg-brand-600 text-white" : "bg-surface-subtle text-text-muted dark:bg-surface-elevated")}>{i + 1}</span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-start justify-between gap-2 text-sm"><div className="min-w-0"><span className="block break-words font-semibold group-hover:text-brand-600 dark:group-hover:text-brand-300">{v.name}</span><span className="mt-1 block text-xs text-text-muted">{v.licensePlate}</span></div><strong className="whitespace-nowrap text-brand-700 dark:text-brand-300">{metric === "income" ? money(value(v)) : t("analytics.ranking.bookingCount", { count: v.confirmedBookings })}</strong></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-subtle dark:bg-surface-elevated"><div className="h-full rounded-full bg-[var(--chart-primary)]" style={{ width: `${Math.max(0, value(v) / max * 100)}%` }} /></div></div></button></li>)}</ol>}<p className="mt-4 text-caption text-text-muted">{t("analytics.ranking.hint")}</p></AnalyticsPanel>;
}
