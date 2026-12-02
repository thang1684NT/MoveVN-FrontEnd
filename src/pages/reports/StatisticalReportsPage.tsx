import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { NavLink, useLocation, useSearchParams } from "react-router-dom";
import { AlertCircle, CheckCircle2, Clock3, Download, Flag, RefreshCw, Scale, Tags, Ticket, Users } from "lucide-react";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import FormDropdown from "@/components/common/FormDropdown";
import { DashboardMasthead } from "@/features/operations/OperationsDashboardUi";
import ReportPanel from "@/features/reporting/components/ReportPanel";
import StatCard from "@/features/reporting/components/ReportMetric";
import { getApiErrorMessage } from "@/services/apiClient";
import { downloadStatisticalReport, getStatisticalReport } from "@/features/reporting/reportService";
import ReportBreakdownPanel from "@/features/reporting/components/ReportBreakdownPanel";
import ReportTrendChart from "@/features/reporting/components/ReportTrendChart";
import BookingsWorkspace from "@/features/reporting/components/BookingsWorkspace";
import VehiclesWorkspace from "@/features/reporting/components/VehiclesWorkspace";
import UserReportTab from "@/features/reporting/components/UserReportTab";
import { formatDate, numberFormat, shiftDate, validateReportFilters, vietnamToday } from "@/features/reporting/reportUtils";
import type { ReportFilters, StatisticalReport } from "@/features/reporting/types";
import ReportOverview from "@/features/reporting/components/ReportOverview";
import ReportPeriodToolbar from "@/features/reporting/components/ReportPeriodToolbar";
import ReportReferenceTools from "@/features/reporting/components/ReportReferenceTools";
import ReportDialogButton from "@/features/reporting/components/ReportDialogButton";
import Comparison from "@/features/reporting/components/ReportComparison";
import { reportSections, type ReportSection } from "@/features/reporting/reportNavigation";
import { ExplorerPagination } from "@/features/reporting/components/ExplorerCommon";
import ReportExportLink from "@/features/reportCenter/components/ReportExportLink";
import { getFormatLocale } from "@/i18n/formatLocale";

const thClass = "whitespace-nowrap px-4 py-3 text-xs font-semibold text-text-secondary";
const tdClass = "px-4 py-3 text-sm tabular-nums";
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
  const [report, setReport] = useState<StatisticalReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [staffPage, setStaffPage] = useState(1);
  const [staffSort, setStaffSort] = useState<"resolvedInPeriod" | "openTickets">("resolvedInPeriod");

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

  function apply(next: ReportFilters) {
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
    apply({ fromDate: start, toDate: end, granularity: filters.granularity });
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
  return <div className="reports-compact reports-workspace ops-dash min-w-0 space-y-5 text-text-primary" style={{ contain: "inline-size" }}>
    <DashboardMasthead icon={currentSection.icon} title={section === "bookings" ? t("reportUi.bookingsTitle") : currentSection.label} description={currentSection.description}>
      <div className="flex flex-wrap items-center gap-2">
      <Button variant="secondary" disabled={loading || exporting} onClick={() => setRefresh(value => value + 1)}>{loading ? <LoadingSpinner variant="inline" className="h-4 w-4" /> : <RefreshCw className="h-4 w-4" />}{t("statistical.refresh")}</Button>
      <ReportDialogButton title={t("reportUi.exportTitle")} label={t("reportUi.exportTitle")} icon={Download}>
        <p className="mb-4 text-sm leading-6 text-text-secondary">{isExplorerSection ? t("statistical.csvScope") : t("reportUi.exportDescription")}</p>
        <p className="mb-5 rounded-lg bg-surface-subtle p-3 text-sm font-semibold tabular-nums">{formatDate(filters.fromDate)} – {formatDate(filters.toDate)}</p>
        <div className="flex flex-wrap gap-3">{!isExplorerSection && <ReportExportLink kind={section === "operations" ? "operations" : "overview"} filters={filters} />}<Button disabled={loading || !report} isLoading={exporting} onClick={() => void exportReport()}><Download className="h-4 w-4" />{isExplorerSection ? t("statistical.overviewCsv") : t("statistical.exportCsv")}</Button></div>
        {exportError && <p role="alert" className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">{exportError}</p>}
      </ReportDialogButton>
      </div>
    </DashboardMasthead>
    <details key={section} className="rounded-md border border-ui-border bg-surface-card p-3 md:hidden">
      <summary className="cursor-pointer text-sm font-semibold">{t("statistical.mobileNavSummary", { section: currentSection.label })}</summary>
      <nav aria-label={t("navigation.sectionsAria")} className="mt-3 space-y-1 border-l border-brand-100 pl-2 dark:border-ui-border">
        {reportSections.map(({ id, path, label, icon: Icon }) => <NavLink key={id} end to={reportsPath + path + location.search} className={({ isActive }) => `flex min-h-10 items-center gap-3 rounded-md px-3 py-2 text-sm ${isActive ? "bg-brand-50 font-semibold text-brand-700 dark:bg-brand-950/50 dark:text-brand-300" : "text-text-secondary hover:bg-surface-subtle"}`}><Icon className="h-4 w-4 shrink-0" />{label}</NavLink>)}
      </nav>
    </details>
    <ReportPeriodToolbar filters={filters} onApply={apply} onPreset={preset} disabled={exporting} />
    {loading && <div role="status" aria-live="polite" className="space-y-4"><p className="flex items-center gap-2 text-sm text-text-secondary"><LoadingSpinner variant="inline" className="h-4 w-4" />{t("statistical.loading")}</p><div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{[0, 1, 2, 3].map(key => <div key={key} className="h-36 animate-pulse rounded-lg bg-surface-subtle dark:bg-surface-elevated" />)}</div></div>}
    {!loading && error && <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-rose-200 bg-rose-50 p-5 text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300"><AlertCircle className="h-5 w-5" /><p className="flex-1">{error}</p><Button variant="secondary" onClick={() => setRefresh(value => value + 1)}>{t("statistical.retry")}</Button></div>}
    {!loading && report && s && p && <>
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-text-secondary">
        <p>{t("statistical.viewing")} <strong className="text-text-primary">{formatDate(report.period.fromDate)} – {formatDate(report.period.toDate)}</strong> · {t("statistical.compare")} {formatDate(report.comparisonPeriod.fromDate)} – {formatDate(report.comparisonPeriod.toDate)}</p>
        <p>{t("statistical.updatedAt", { time: new Date(report.generatedAt).toLocaleString(getFormatLocale(), { timeZone: "Asia/Ho_Chi_Minh" }) })}</p>
      </div>
      {!hasActivity && <p role="status" className="rounded-md border border-sky-200 bg-sky-50 p-4 text-sm text-sky-800 dark:border-sky-900 dark:bg-sky-950/30 dark:text-sky-200">{t("statistical.noActivity")}</p>}
      <div id="report-content" role="region" aria-label={currentSection.label} className="space-y-5">
        {section === "overview" ? <ReportOverview report={report} /> : section === "operations" ? <>
          <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2 xl:grid-cols-4">
            <StatCard label={t("statistical.operations.ticketsCreated")} icon={Ticket} value={s.ticketsCreated} tone="blue" description={<Comparison current={s.ticketsCreated} previous={p.ticketsCreated} />} />
            <StatCard label={t("statistical.operations.ticketsResolved")} icon={CheckCircle2} value={s.ticketsResolved} tone="emerald" description={t("statistical.operations.ticketsResolvedDescription")} />
            <StatCard label={t("statistical.operations.averageResolution")} icon={Clock3} value={s.averageResolutionHours === null ? "—" : t("statistical.operations.hours", { value: numberFormat.format(s.averageResolutionHours) })} description={t("statistical.operations.averageResolutionDescription")} />
            <StatCard label={t("statistical.operations.disputesCreated")} icon={Scale} value={s.disputesCreated} tone="rose" description={t("statistical.operations.disputesCreatedDescription", { count: s.disputesResolved })} />
          </div>
          <ReportTrendChart key={`operations-${filters.granularity}`} points={report.trend} title={t("statistical.charts.supportTrend")} metrics={["ticketsCreated", "bookingsCreated"]} />
          <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-4">
            <ReportBreakdownPanel icon={Ticket} limit={4} title={t("statistical.operations.ticketStatusesTitle")} description={t("statistical.operations.ticketStatusesDescription")} items={report.ticketStatuses} />
            <ReportBreakdownPanel icon={Tags} limit={4} title={t("statistical.operations.categoriesTitle")} description={t("statistical.operations.categoriesDescription")} items={report.ticketCategories} />
            <ReportBreakdownPanel icon={Flag} limit={4} title={t("statistical.operations.prioritiesTitle")} description={t("statistical.operations.prioritiesDescription")} items={report.ticketPriorities} />
            <ReportBreakdownPanel icon={Scale} limit={4} title={t("statistical.operations.disputesTitle")} description={t("statistical.operations.disputesDescription")} items={report.disputeStatuses} />
          </div>
          <ReportPanel icon={Users} title={t("statistical.operations.staffTitle")} description={t("statistical.operations.staffDescription")} action={<FormDropdown menuClassName="reports-compact" aria-label={t("statistical.operations.sortAria")} className="mt-0 w-full sm:w-56" value={staffSort} onChange={value => { setStaffSort(value as typeof staffSort); setStaffPage(1); }} options={[{ value: "resolvedInPeriod", label: t("statistical.operations.sortResolved") }, { value: "openTickets", label: t("statistical.operations.sortOpen") }]} />}>
            <div className="overflow-x-auto"><table className="w-full"><thead className="bg-surface-subtle"><tr>{[t("statistical.operations.headers.staff"), t("statistical.operations.headers.assigned"), t("statistical.operations.headers.open"), t("statistical.operations.headers.resolved"), t("statistical.operations.headers.average")].map(label => <th key={label} scope="col" className={reportHeaderClass(label)}>{label}</th>)}</tr></thead><tbody className="divide-y divide-ui-border">{visibleStaff.map(staff => <tr key={staff.staffId}><td className={tdClass}><strong>{staff.staffName}</strong><p className="mt-1 text-xs text-text-secondary">#{staff.staffId}</p></td><td className={tdClass}>{staff.assignedTickets}</td><td className={tdClass}>{staff.openTickets}</td><td className={`${tdClass} font-semibold text-emerald-600`}>{staff.resolvedInPeriod}</td><td className={`${tdClass} whitespace-nowrap`}>{staff.averageResolutionHours === null ? "—" : t("statistical.operations.hours", { value: numberFormat.format(staff.averageResolutionHours) })}</td></tr>)}{!visibleStaff.length && <tr><td colSpan={5} className="p-8 text-center text-sm text-text-secondary">{t("statistical.operations.empty")}</td></tr>}</tbody></table></div>
            <ExplorerPagination page={staffPage} pageSize={10} totalCount={sortedStaff.length} onPage={setStaffPage} />
          </ReportPanel>
        </> : section === "bookings" ? <BookingsWorkspace key={`${filters.fromDate}-${filters.toDate}-${filters.granularity}-${refresh}`} report={report} filters={filters} /> : section === "vehicles" ? <VehiclesWorkspace key={`${filters.fromDate}-${filters.toDate}-${filters.granularity}-${refresh}`} filters={filters} /> : <UserReportTab key={`${filters.fromDate}-${filters.toDate}-${filters.granularity}-${refresh}`} filters={filters} />}
      </div>
      <ReportReferenceTools report={report} showSnapshot={!isExplorerSection} />
    </>}
  </div>;
}
