import { OperationsFilterPanel } from "@/components/operations/OperationsPanel";
import { useEffect, useMemo, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { NavLink, useLocation, useSearchParams } from "react-router-dom";
import { AlertCircle, CalendarCheck, Car, CheckCircle2, Download, RefreshCw, Ticket, TrendingUp, Users } from "lucide-react";
import Button from "@/components/common/Button";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import SectionPanel from "@/components/dashboard/SectionPanel";
import StatCard from "@/components/dashboard/StatCard";
import { getApiErrorMessage } from "@/services/apiClient";
import { downloadStatisticalReport, getStatisticalReport } from "@/features/reporting/reportService";
import ReportBreakdownPanel from "@/features/reporting/components/ReportBreakdownPanel";
import ReportTrendChart from "@/features/reporting/components/ReportTrendChart";
import BookingsWorkspace from "@/features/reporting/components/BookingsWorkspace";
import VehicleReportTab from "@/features/reporting/components/VehicleReportTab";
import UserReportTab from "@/features/reporting/components/UserReportTab";
import { formatDate, moneyFormat, numberFormat, reportLabels, shiftDate, validateReportFilters, vietnamToday } from "@/features/reporting/reportUtils";
import type { ReportFilters, ReportGranularity, StatisticalReport } from "@/features/reporting/types";
import BookingFinancialSummary from "@/features/reporting/components/BookingFinancialSummary";
import { reportSections, type ReportSection } from "@/features/reporting/reportNavigation";
import { ExplorerPagination } from "@/features/reporting/components/ExplorerCommon";
import ReportExportLink from "@/features/reportCenter/components/ReportExportLink";
import { getFormatLocale } from "@/i18n/formatLocale";

const controlClass = "w-full rounded-md border border-ui-border bg-surface-card px-3 py-2.5 text-sm text-text-primary focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20";
const thClass = "whitespace-nowrap px-4 py-3 text-xs font-semibold text-text-secondary";
const tdClass = "px-4 py-3 text-sm tabular-nums";
function Comparison({ current, previous }: { current: number; previous: number }) {
  const { t } = useTranslation("reporting");
  const change = previous === 0 ? null : (current - previous) / Math.abs(previous) * 100;
  return <span className="text-xs text-text-secondary">{change === null ? current === 0 ? t("statistical.comparison.none") : t("statistical.comparison.noPrevious") : t("statistical.comparison.change", { change: `${change > 0 ? "+" : ""}${change.toFixed(1)}` })}</span>;
}

export default function StatisticalReportsPage({ section = "overview" }: { section?: Exclude<ReportSection, "exports" | "vehicleDetails"> }) {
  const { t } = useTranslation("reporting");
  const reportHeaderClass = (label: string) => `${thClass} ${label === t("statistical.headers.completedValue") || label === t("statistical.headers.revenue") ? "text-right" : "text-left"}`;
  const location = useLocation();
  const reportsPath = location.pathname.startsWith("/staff/") ? "/staff/reports" : "/admin/reports";
  const currentSection = reportSections.find(item => item.id === section)!;
  const [searchParams, setSearchParams] = useSearchParams();
  const fromDateParam = searchParams.get("fromDate");
  const toDateParam = searchParams.get("toDate");
  const granularityParam = searchParams.get("granularity");
  const filters = useMemo<ReportFilters>(() => {
    const today = vietnamToday();
    return { fromDate: fromDateParam ?? shiftDate(today, -29), toDate: toDateParam ?? today, granularity: granularityParam === "week" || granularityParam === "month" ? granularityParam : "day" };
  }, [fromDateParam, toDateParam, granularityParam]);
  const [draft, setDraft] = useState(filters);
  const [report, setReport] = useState<StatisticalReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterError, setFilterError] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [staffPage, setStaffPage] = useState(1);
  const [staffSort, setStaffSort] = useState<"resolvedInPeriod" | "openTickets">("resolvedInPeriod");

  useEffect(() => { setDraft(filters); setFilterError(null); }, [filters]);

  useEffect(() => {
    const controller = new AbortController();
    const invalid = validateReportFilters(filters);
    setReport(null); setError(invalid); setExportError(null); setStaffPage(1);
    if (invalid) { setLoading(false); return () => controller.abort(); }
    setLoading(true);
    void getStatisticalReport(filters, controller.signal).then(data => {
      if (!controller.signal.aborted) setReport(data);
    }).catch(err => {
      if (!controller.signal.aborted) setError(getApiErrorMessage(err, t("statistical.errors.load")));
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [filters, refresh]);

  function apply(next = draft) {
    const invalid = validateReportFilters(next);
    setFilterError(invalid);
    if (invalid) return;
    setDraft(next);
    setSearchParams(previous => {
      const params = new URLSearchParams(previous);
      params.set("fromDate", next.fromDate);
      params.set("toDate", next.toDate);
      params.set("granularity", next.granularity);
      return params;
    }, { replace: true });
  }
  function preset(key: "7" | "30" | "month" | "previousMonth") {
    const today = vietnamToday(); const monthStart = `${today.slice(0, 7)}-01`;
    const end = key === "previousMonth" ? shiftDate(monthStart, -1) : today;
    const start = key === "previousMonth" ? `${end.slice(0, 7)}-01` : key === "month" ? monthStart : shiftDate(today, key === "7" ? -6 : -29);
    apply({ fromDate: start, toDate: end, granularity: draft.granularity });
  }
  async function exportReport() {
    setExporting(true); setExportError(null);
    try { await downloadStatisticalReport(filters); }
    catch { setExportError(t("statistical.errors.export")); }
    finally { setExporting(false); }
  }
  const sortedStaff = useMemo(() => [...(report?.staffPerformance ?? [])].sort((a, b) => b[staffSort] - a[staffSort] || a.staffId - b.staffId), [report, staffSort]);
  const visibleStaff = sortedStaff.slice((staffPage - 1) * 10, staffPage * 10);
  const s = report?.summary; const p = report?.previousSummary;
  const isExplorerSection = section === "bookings" || section === "vehicles" || section === "users";
  const hasActivity = s && (s.bookingsCreated + s.revenueTransactions + s.newUsers + s.newVehicles + s.ticketsCreated + s.ticketsResolved + s.disputesCreated + s.disputesResolved + s.completionEvents > 0);

  // Keep wide report tables from imposing their intrinsic width on the shared flex layout.
  return <div className="reports-compact min-w-0 space-y-5 text-text-primary" style={{ contain: "inline-size" }}>
    <DashboardHeader className="[&>div:first-child]:md:grid-cols-1 [&>div:first-child]:lg:grid-cols-[minmax(0,1fr)_auto] [&>div:first-child>div:last-child]:md:justify-start [&>div:first-child>div:last-child]:lg:justify-end" eyebrow={t("statistical.eyebrow")} title={currentSection.label} description={currentSection.description} actions={<>
      <Button variant="secondary" disabled={loading || exporting} onClick={() => setRefresh(value => value + 1)}><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />{t("statistical.refresh")}</Button>
      {!isExplorerSection && <ReportExportLink kind={section === "operations" ? "operations" : "overview"} filters={filters} />}
      <Button disabled={loading || !report} isLoading={exporting} aria-describedby={isExplorerSection ? "report-csv-scope" : undefined} onClick={() => void exportReport()}><Download className="h-4 w-4" />{isExplorerSection ? t("statistical.overviewCsv") : t("statistical.exportCsv")}</Button>
    </>} />
    <details key={section} className="rounded-md border border-ui-border bg-surface-card p-3 md:hidden">
      <summary className="cursor-pointer text-sm font-semibold">{t("statistical.mobileNavSummary", { section: currentSection.label })}</summary>
      <nav aria-label={t("navigation.sectionsAria")} className="mt-3 space-y-1 border-l border-brand-100 pl-2 dark:border-ui-border">
        {reportSections.map(({ id, path, label, icon: Icon }) => <NavLink key={id} end to={reportsPath + path + location.search} className={({ isActive }) => `flex min-h-10 items-center gap-3 rounded-md px-3 py-2 text-sm ${isActive ? "bg-brand-50 font-semibold text-brand-700 dark:bg-brand-950/50 dark:text-brand-300" : "text-text-secondary hover:bg-surface-subtle"}`}><Icon className="h-4 w-4 shrink-0" />{label}</NavLink>)}
      </nav>
    </details>
    <OperationsFilterPanel title={t("statistical.period.title")} description={t("statistical.period.description")}>
      <form onSubmit={event => { event.preventDefault(); apply(); }} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto]">
        <label className="space-y-1.5 text-sm font-medium">{t("statistical.period.fromDate")}<input type="date" min="2000-01-01" max={vietnamToday()} value={draft.fromDate} onChange={e => setDraft({ ...draft, fromDate: e.target.value })} className={controlClass} required /></label>
        <label className="space-y-1.5 text-sm font-medium">{t("statistical.period.toDate")}<input type="date" min="2000-01-01" max={vietnamToday()} value={draft.toDate} onChange={e => setDraft({ ...draft, toDate: e.target.value })} className={controlClass} required /></label>
        <label className="space-y-1.5 text-sm font-medium">{t("statistical.period.granularity")}<select value={draft.granularity} onChange={e => setDraft({ ...draft, granularity: e.target.value as ReportGranularity })} className={controlClass}><option value="day">{t("statistical.period.day")}</option><option value="week">{t("statistical.period.week")}</option><option value="month">{t("statistical.period.month")}</option></select></label>
        <Button type="submit" disabled={exporting}>{t("statistical.apply")}</Button>
      </form>
      <div className="mt-4 flex flex-wrap gap-2">{([ ["7", t("statistical.presets.days7")], ["30", t("statistical.presets.days30")], ["month", t("statistical.presets.month")], ["previousMonth", t("statistical.presets.previousMonth")] ] as const).map(([key, label]) => <Button key={key} size="sm" variant="outline" disabled={exporting} onClick={() => preset(key)}>{label}</Button>)}</div>
      {filterError && <p role="alert" className="mt-3 text-sm text-rose-600">{filterError}</p>}
    </OperationsFilterPanel>
    {isExplorerSection && <p id="report-csv-scope" className="text-xs text-text-secondary">{t("statistical.csvScope")}</p>}
    {exportError && <p role="alert" className="rounded-md bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">{exportError}</p>}
    {loading && <div role="status" aria-live="polite" className="space-y-4"><p className="flex items-center gap-2 text-sm text-text-secondary"><RefreshCw className="h-4 w-4 animate-spin" />{t("statistical.loading")}</p><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map(key => <div key={key} className="h-36 animate-pulse rounded-lg bg-surface-subtle dark:bg-surface-elevated" />)}</div></div>}
    {!loading && error && <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-rose-200 bg-rose-50 p-5 text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300"><AlertCircle className="h-5 w-5" /><p className="flex-1">{error}</p><Button variant="secondary" onClick={() => setRefresh(value => value + 1)}>{t("statistical.retry")}</Button></div>}
    {!loading && report && s && p && <>
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-text-secondary">
        <p>{t("statistical.viewing")} <strong className="text-text-primary">{formatDate(report.period.fromDate)} – {formatDate(report.period.toDate)}</strong> · {t("statistical.compare")} {formatDate(report.comparisonPeriod.fromDate)} – {formatDate(report.comparisonPeriod.toDate)}</p>
        <p>{t("statistical.updatedAt", { time: new Date(report.generatedAt).toLocaleString(getFormatLocale(), { timeZone: "Asia/Ho_Chi_Minh" }) })}</p>
      </div>
      {!hasActivity && <p role="status" className="rounded-md border border-sky-200 bg-sky-50 p-4 text-sm text-sky-800 dark:border-sky-900 dark:bg-sky-950/30 dark:text-sky-200">{t("statistical.noActivity")}</p>}
      <div id="report-content" role="region" aria-label={currentSection.label} className="space-y-5">
        {section === "overview" ? <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label={t("statistical.metrics.recordedRevenue")} icon={TrendingUp} value={moneyFormat.format(s.recordedRevenue)} tone="emerald" description={<Comparison current={s.recordedRevenue} previous={p.recordedRevenue} />} />
            <StatCard label={t("statistical.metrics.bookingsCreated")} icon={CalendarCheck} value={numberFormat.format(s.bookingsCreated)} tone="blue" description={<Comparison current={s.bookingsCreated} previous={p.bookingsCreated} />} />
            <StatCard label={t("statistical.metrics.newUsers")} icon={Users} value={numberFormat.format(s.newUsers)} description={<Comparison current={s.newUsers} previous={p.newUsers} />} />
            <StatCard label={t("statistical.metrics.newVehicles")} icon={Car} value={numberFormat.format(s.newVehicles)} tone="amber" description={<Comparison current={s.newVehicles} previous={p.newVehicles} />} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label={t("statistical.metrics.completionRate")} icon={CheckCircle2} value={`${s.completionRate}%`} tone="emerald" description={t("statistical.metrics.completionRateDescription", { completed: s.completedBookings, created: s.bookingsCreated })} />
            <StatCard label={t("statistical.metrics.cancellationRate")} icon={AlertCircle} value={`${s.cancellationRate}%`} tone="rose" description={t("statistical.metrics.cancellationRateDescription", { cancelled: s.cancelledBookings, rejected: s.rejectedBookings })} />
            <StatCard label={t("statistical.metrics.bookingValue")} icon={CalendarCheck} value={moneyFormat.format(s.bookingValue)} tone="slate" description={t("statistical.metrics.bookingValueDescription")} />
            <StatCard label={t("statistical.metrics.completionEvents")} icon={CheckCircle2} value={numberFormat.format(s.completionEvents)} tone="blue" description={t("statistical.metrics.completionEventsDescription")} />
          </div>
          <BookingFinancialSummary amounts={report.bookingFinancials} compact />
          <ReportTrendChart key={`business-${filters.granularity}`} points={report.trend} title={t("statistical.charts.businessTrend")} />
          <div className="grid gap-5 lg:grid-cols-2">
            <ReportBreakdownPanel title={t("statistical.breakdowns.bookingStatusesTitle")} description={t("statistical.breakdowns.bookingStatusesDescription")} items={report.bookingStatuses} />
            <ReportBreakdownPanel title={t("statistical.breakdowns.vehicleTypesTitle")} description={t("statistical.breakdowns.vehicleTypesDescription")} items={report.vehicleTypes} />
          </div>
          <SectionPanel title={t("statistical.topVehicles.title")} description={t("statistical.topVehicles.description")}>
            <div className="overflow-x-auto"><table className="w-full min-w-[960px] table-fixed text-center"><thead className="bg-surface-subtle"><tr>{[t("statistical.headers.vehicleId"), t("statistical.headers.vehicle"), t("statistical.headers.vehicleType"), t("statistical.headers.newBookings"), t("statistical.headers.completedBookings"), t("statistical.headers.completedValue")].map(label => <th key={label} scope="col" className={`${thClass} text-center`}>{label}</th>)}</tr></thead><tbody className="divide-y divide-ui-border">{report.topVehicles.map(vehicle => <tr key={vehicle.vehicleId}><td className={`${tdClass} whitespace-nowrap text-center font-mono text-xs`}>#{vehicle.vehicleId}</td><td className={`${tdClass} text-center`}><strong>{vehicle.vehicleName}</strong></td><td className={`${tdClass} text-center`}>{reportLabels[vehicle.vehicleType] ?? vehicle.vehicleType}</td><td className={`${tdClass} text-center`}>{vehicle.bookingsCreated}</td><td className={`${tdClass} text-center`}>{vehicle.completedBookings}</td><td className={`${tdClass} whitespace-nowrap text-center font-semibold`}>{moneyFormat.format(vehicle.completedBookingValue)}</td></tr>)}{!report.topVehicles.length && <tr><td colSpan={6} className="p-8 text-center text-sm text-text-secondary">{t("statistical.topVehicles.empty")}</td></tr>}</tbody></table></div>
          </SectionPanel>
        </> : section === "operations" ? <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label={t("statistical.operations.ticketsCreated")} icon={Ticket} value={s.ticketsCreated} tone="blue" description={<Comparison current={s.ticketsCreated} previous={p.ticketsCreated} />} />
            <StatCard label={t("statistical.operations.ticketsResolved")} icon={CheckCircle2} value={s.ticketsResolved} tone="emerald" description={t("statistical.operations.ticketsResolvedDescription")} />
            <StatCard label={t("statistical.operations.averageResolution")} icon={RefreshCw} value={s.averageResolutionHours === null ? "—" : t("statistical.operations.hours", { value: numberFormat.format(s.averageResolutionHours) })} description={t("statistical.operations.averageResolutionDescription")} />
            <StatCard label={t("statistical.operations.disputesCreated")} icon={AlertCircle} value={s.disputesCreated} tone="rose" description={t("statistical.operations.disputesCreatedDescription", { count: s.disputesResolved })} />
          </div>
          <ReportTrendChart key={`operations-${filters.granularity}`} points={report.trend} title={t("statistical.charts.supportTrend")} metrics={["ticketsCreated", "bookingsCreated"]} />
          <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-4">
            <ReportBreakdownPanel title={t("statistical.operations.ticketStatusesTitle")} description={t("statistical.operations.ticketStatusesDescription")} items={report.ticketStatuses} />
            <ReportBreakdownPanel title={t("statistical.operations.categoriesTitle")} description={t("statistical.operations.categoriesDescription")} items={report.ticketCategories} />
            <ReportBreakdownPanel title={t("statistical.operations.prioritiesTitle")} description={t("statistical.operations.prioritiesDescription")} items={report.ticketPriorities} />
            <ReportBreakdownPanel title={t("statistical.operations.disputesTitle")} description={t("statistical.operations.disputesDescription")} items={report.disputeStatuses} />
          </div>
          <SectionPanel title={t("statistical.operations.staffTitle")} description={t("statistical.operations.staffDescription")} action={<select aria-label={t("statistical.operations.sortAria")} value={staffSort} onChange={e => { setStaffSort(e.target.value as typeof staffSort); setStaffPage(1); }} className={controlClass}><option value="resolvedInPeriod">{t("statistical.operations.sortResolved")}</option><option value="openTickets">{t("statistical.operations.sortOpen")}</option></select>}>
            <div className="overflow-x-auto"><table className="w-full"><thead className="bg-surface-subtle"><tr>{[t("statistical.operations.headers.staff"), t("statistical.operations.headers.assigned"), t("statistical.operations.headers.open"), t("statistical.operations.headers.resolved"), t("statistical.operations.headers.average")].map(label => <th key={label} scope="col" className={reportHeaderClass(label)}>{label}</th>)}</tr></thead><tbody className="divide-y divide-ui-border">{visibleStaff.map(staff => <tr key={staff.staffId}><td className={tdClass}><strong>{staff.staffName}</strong><p className="mt-1 text-xs text-text-secondary">#{staff.staffId}</p></td><td className={tdClass}>{staff.assignedTickets}</td><td className={tdClass}>{staff.openTickets}</td><td className={`${tdClass} font-semibold text-emerald-600`}>{staff.resolvedInPeriod}</td><td className={`${tdClass} whitespace-nowrap`}>{staff.averageResolutionHours === null ? "—" : t("statistical.operations.hours", { value: numberFormat.format(staff.averageResolutionHours) })}</td></tr>)}{!visibleStaff.length && <tr><td colSpan={5} className="p-8 text-center text-sm text-text-secondary">{t("statistical.operations.empty")}</td></tr>}</tbody></table></div>
            <ExplorerPagination page={staffPage} pageSize={10} totalCount={sortedStaff.length} onPage={setStaffPage} />
          </SectionPanel>
        </> : section === "bookings" ? <BookingsWorkspace key={`${filters.fromDate}-${filters.toDate}-${filters.granularity}-${refresh}`} report={report} filters={filters} /> : section === "vehicles" ? <VehicleReportTab key={`${filters.fromDate}-${filters.toDate}-${filters.granularity}-${refresh}`} filters={filters} /> : <UserReportTab key={`${filters.fromDate}-${filters.toDate}-${filters.granularity}-${refresh}`} filters={filters} />}
      </div>
      {!isExplorerSection && <SectionPanel title={t("statistical.snapshot.title")} description={t("statistical.snapshot.description")}>
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[
          [t("statistical.snapshot.activeUsers"), `${report.snapshot.activeUsers}/${report.snapshot.totalUsers}`],
          [t("statistical.snapshot.approvedVehicles"), `${report.snapshot.approvedVehicles}/${report.snapshot.totalVehicles}`],
          [t("statistical.snapshot.pendingVehicles"), report.snapshot.pendingVehicles], [t("statistical.snapshot.pendingBookings"), report.snapshot.pendingBookings],
          [t("statistical.snapshot.activeBookings"), report.snapshot.activeBookings], [t("statistical.snapshot.openTickets"), `${report.snapshot.openTickets}/${report.snapshot.unassignedTickets}`],
          [t("statistical.snapshot.urgentTickets"), report.snapshot.urgentTickets], [t("statistical.snapshot.openDisputes"), report.snapshot.openDisputes],
        ].map(([label, value]) => <div key={label} className="rounded-md bg-surface-subtle p-4"><dt className="text-xs text-text-secondary">{label}</dt><dd className="mt-2 text-xl font-semibold tabular-nums">{value}</dd></div>)}</dl>
      </SectionPanel>}
      {!isExplorerSection && <details className="rounded-md border border-ui-border bg-surface-card p-5">
        <summary className="cursor-pointer text-sm font-semibold">{t("statistical.detail.title")}</summary>
        <div className="mt-4 max-h-96 overflow-auto"><table className="w-full"><thead className="sticky top-0 bg-surface-subtle"><tr>{[t("statistical.headers.period"), t("statistical.headers.newBookings"), t("statistical.headers.firstCompletion"), t("statistical.headers.revenue"), t("statistical.headers.newUsers"), t("statistical.headers.newVehicles"), t("statistical.headers.newTickets")].map(label => <th key={label} scope="col" className={reportHeaderClass(label)}>{label}</th>)}</tr></thead><tbody className="divide-y divide-ui-border">{report.trend.map(point => <tr key={point.period}><td className={`${tdClass} whitespace-nowrap`}>{point.label}</td><td className={tdClass}>{point.bookingsCreated}</td><td className={tdClass}>{point.completionEvents}</td><td className={`${tdClass} whitespace-nowrap text-right`}>{moneyFormat.format(point.recordedRevenue)}</td><td className={tdClass}>{point.newUsers}</td><td className={tdClass}>{point.newVehicles}</td><td className={tdClass}>{point.ticketsCreated}</td></tr>)}</tbody></table></div>
      </details>}
      <details className="rounded-md border border-ui-border bg-surface-card p-5">
        <summary className="cursor-pointer text-sm font-semibold">{t("statistical.methodology.title")}</summary>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 text-text-secondary">
          <li><Trans t={t} i18nKey="statistical.methodology.methodology1" components={{ strong: <strong /> }} /></li>
          <li><Trans t={t} i18nKey="statistical.methodology.methodology2" components={{ strong: <strong /> }} /></li>
          <li>{t("statistical.methodology.methodology3")}</li>
          <li>{t("statistical.methodology.methodology4")}</li>
          <li>{t("statistical.methodology.methodology5")}</li>
          <li>{t("statistical.methodology.methodology6")}</li>
        </ul>
      </details>
    </>}
  </div>;
}
