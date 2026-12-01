import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { NavLink, useLocation, useSearchParams } from "react-router-dom";
import { CalendarClock, CheckCircle2, Clock3, Download, FileSpreadsheet, FolderHeart, Info, Pencil, Plus, RefreshCw, Trash2, X } from "lucide-react";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import FormDropdown from "@/components/common/FormDropdown";
import Modal from "@/features/reportCenter/components/ReportCenterDialog";
import { DashboardMasthead } from "@/features/operations/OperationsDashboardUi";
import ReportPanel from "@/features/reporting/components/ReportPanel";
import { EmptyExplorerRow, ExplorerPagination, ExplorerState, ExplorerTable, explorerCell as cell, explorerControl as control } from "@/features/reporting/components/ExplorerCommon";
import { formatDate } from "@/features/reporting/reportUtils";
import { reportSections } from "@/features/reporting/reportNavigation";
import ReportDefinitionForm from "@/features/reportCenter/components/ReportDefinitionForm";
import * as api from "@/features/reportCenter/reportCenterService";
import { defaultReportForm, rangeLabels, reportTimestamp, scheduleDescription, statusLabels, validateReportForm } from "@/features/reportCenter/reportCenterUtils";
import type { ReportCatalog, ReportForm, ReportJob, ReportJobs, ReportJobStatus, ReportKindId, ReportSchedule, ReportTemplate, ScheduleForm } from "@/features/reportCenter/types";
import { getApiErrorMessage } from "@/services/apiClient";
import { getFormatLocale } from "@/i18n/formatLocale";

type Tab = "create" | "templates" | "schedules" | "history";
const tabs: { id: Tab; labelKey: string; icon: typeof FileSpreadsheet }[] = [
  { id: "create", labelKey: "center.tabs.create", icon: FileSpreadsheet }, { id: "templates", labelKey: "center.tabs.templates", icon: FolderHeart },
  { id: "schedules", labelKey: "center.tabs.schedules", icon: CalendarClock }, { id: "history", labelKey: "center.tabs.history", icon: Clock3 },
];
const jobTone: Record<ReportJobStatus, string> = {
  Pending: "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
  Processing: "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300",
  Completed: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  Failed: "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
  Cancelled: "bg-surface-subtle text-text-secondary",
};

export default function ReportCenterPage() {
  const { t } = useTranslation("reporting");
  const [search, setSearch] = useSearchParams();
  const location = useLocation();
  const reportsPath = location.pathname.startsWith("/staff/") ? "/staff/reports" : "/admin/reports";
  const tabValue = search.get("tab");
  const tab: Tab = tabs.some(x => x.id === tabValue) ? tabValue as Tab : "create";
  const [catalog, setCatalog] = useState<ReportCatalog | null>(null);
  const [templates, setTemplates] = useState<ReportTemplate[]>([]);
  const [schedules, setSchedules] = useState<ReportSchedule[]>([]);
  const [jobs, setJobs] = useState<ReportJobs>({ items: [], totalCount: 0, page: 1, pageSize: 10 });
  const [form, setForm] = useState<ReportForm>(() => {
    const initial = defaultReportForm();
    const kind = search.get("kind");
    if (["overview", "bookings", "vehicles", "users", "operations"].includes(kind || "")) initial.definition.kind = kind as ReportKindId;
    if (search.get("fromDate") && search.get("toDate")) Object.assign(initial.definition, { rangeMode: "custom", fromDate: search.get("fromDate"), toDate: search.get("toDate") });
    const granularity = search.get("granularity");
    if (granularity === "week" || granularity === "month") initial.definition.granularity = granularity;
    initial.definition.keyword = search.get("keyword") || "";
    initial.definition.status = initial.definition.kind === "bookings" ? search.get("status") || "" : "";
    initial.definition.onlyWithoutBookings = initial.definition.kind === "vehicles" && search.get("onlyWithoutBookings") === "true";
    if (initial.definition.kind === "vehicles") Object.assign(initial.definition, {
      vehicleType: search.get("vehicleType") || undefined, brandId: search.get("brandId") ? Number(search.get("brandId")) : undefined,
      modelId: search.get("modelId") ? Number(search.get("modelId")) : undefined, city: search.get("city") || undefined,
    });
    return initial;
  });
  const [editingTemplate, setEditingTemplate] = useState<string | undefined>();
  const [scheduleEditor, setScheduleEditor] = useState<ScheduleForm | null>(null);
  const [editingSchedule, setEditingSchedule] = useState<string | undefined>();
  const [confirm, setConfirm] = useState<{ type: "template" | "schedule" | "job"; id: string; name: string } | null>(null);
  const [page, setPage] = useState(1);
  const [jobStatus, setJobStatus] = useState<ReportJobStatus | "">("");
  const [templatePage, setTemplatePage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [metadataLoading, setMetadataLoading] = useState(true);
  const [jobsLoading, setJobsLoading] = useState(false);
  const [metadataError, setMetadataError] = useState<string | null>(null);
  const [jobsError, setJobsError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const operationLock = useRef(false);
  const initialized = useRef(false);
  const mounted = useRef(true);

  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    const controller = new AbortController();
    setMetadataLoading(true); setMetadataError(null);
    void Promise.all([api.getReportCatalog(controller.signal), api.getReportTemplates(controller.signal), api.getReportSchedules(controller.signal)])
      .then(([nextCatalog, nextTemplates, nextSchedules]) => {
        if (controller.signal.aborted) return;
        setCatalog(nextCatalog); setTemplates(nextTemplates); setSchedules(nextSchedules);
        if (!initialized.current) {
          initialized.current = true;
          setForm(current => ({ ...current, name: t("center.defaultReportName", { kind: nextCatalog.kinds.find(x => x.id === current.definition.kind)?.label.toLowerCase() || t("center.defaultKind") }),
            definition: { ...current.definition, columns: nextCatalog.kinds.find(x => x.id === current.definition.kind)?.columns.map(x => x.id) || [] } }));
        }
      }).catch(err => { if (!controller.signal.aborted) setMetadataError(getApiErrorMessage(err, t("center.errors.metadata"))); })
      .finally(() => { if (!controller.signal.aborted) setMetadataLoading(false); });
    return () => controller.abort();
  }, [refresh]);

  useEffect(() => {
    if (tab !== "history") return;
    const controller = new AbortController();
    let running = false;
    async function load(silent = false) {
      if (running || controller.signal.aborted) return;
      running = true;
      if (!silent) setJobsLoading(true);
      try {
        const data = await api.getReportJobs(page, jobStatus, controller.signal);
        if (!controller.signal.aborted) {
          const lastPage = Math.max(1, Math.ceil(data.totalCount / data.pageSize));
          if (page > lastPage) setPage(lastPage);
          else { setJobs(data); setJobsError(null); }
        }
      } catch (err) { if (!controller.signal.aborted) setJobsError(getApiErrorMessage(err, t("center.errors.jobs"))); }
      finally { running = false; if (!controller.signal.aborted) setJobsLoading(false); }
    }
    void load();
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void load(true); }, 5000);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, [tab, page, jobStatus, refresh]);

  function selectTab(next: Tab) { setSearch(current => { const params = new URLSearchParams(current); params.set("tab", next); return params; }, { replace: true }); setError(null); }
  async function operate(action: () => Promise<void>) {
    if (operationLock.current) return;
    operationLock.current = true; setBusy(true); setError(null); setNotice(null);
    try { await action(); }
    catch (err) { if (mounted.current) setError(getApiErrorMessage(err, t("center.errors.operation"))); }
    finally { operationLock.current = false; if (mounted.current) setBusy(false); }
  }
  function expandedForm(value: ReportForm): ReportForm {
    const columns = value.definition.columns.length ? value.definition.columns : catalog?.kinds.find(x => x.id === value.definition.kind)?.columns.map(x => x.id) || [];
    return { name: value.name, definition: { ...value.definition, columns: [...columns] } };
  }
  function resetForm() {
    setEditingTemplate(undefined);
    setForm(expandedForm(defaultReportForm())); setError(null);
  }
  function applyTemplate(template: ReportTemplate, edit = false) {
    setForm(expandedForm(template)); setEditingTemplate(edit ? template.id : undefined); selectTab("create"); setNotice(null);
  }
  function submit(kind: "export" | "template") {
    if (!catalog) return;
    const invalid = validateReportForm(form, catalog);
    if (invalid) { setError(invalid); return; }
    void operate(async () => {
      if (kind === "export") {
        await api.createReportExport(form);
        if (!mounted.current) return;
        setPage(1); setJobStatus(""); selectTab("history");
        setNotice(t("center.notice.exportQueued"));
      } else {
        await api.saveReportTemplate(form, editingTemplate);
        if (!mounted.current) return;
        setEditingTemplate(undefined); selectTab("templates"); setNotice(t("center.notice.templateSaved"));
      }
      setRefresh(value => value + 1);
    });
  }
  function openSchedule(templateId?: string, existing?: ReportSchedule) {
    setEditingSchedule(existing?.id);
    setScheduleEditor(existing ? { name: existing.name, templateId: existing.templateId, frequency: existing.frequency, day: existing.day, hour: existing.hour, enabled: existing.enabled }
      : { name: t("center.defaultScheduleName"), templateId: templateId || relativeTemplates[0]?.id || "", frequency: "weekly", day: 1, hour: 8, enabled: true });
    setError(null);
  }
  const relativeTemplates = templates.filter(x => x.definition.rangeMode !== "custom");
  function submitSchedule() {
    if (!scheduleEditor) return;
    if (!scheduleEditor.templateId || !scheduleEditor.name.trim()) { setError(t("center.errors.scheduleRequired")); return; }
    void operate(async () => {
      await api.saveReportSchedule(scheduleEditor, editingSchedule);
      if (!mounted.current) return;
      setScheduleEditor(null); selectTab("schedules"); setNotice(t("center.notice.scheduleSaved")); setRefresh(value => value + 1);
    });
  }
  function confirmDelete() {
    if (!confirm) return;
    void operate(async () => {
      if (confirm.type === "template") await api.deleteReportTemplate(confirm.id);
      else if (confirm.type === "schedule") await api.deleteReportSchedule(confirm.id);
      else await api.cancelReportExport(confirm.id);
      if (!mounted.current) return;
      setConfirm(null); setNotice(confirm.type === "job" ? t("center.notice.jobCancelled") : t("center.notice.deleted")); setRefresh(value => value + 1);
    });
  }
  function runAgain(job: ReportJob) {
    setForm(expandedForm({ name: job.name, definition: { ...job.definition, rangeMode: "custom", fromDate: job.fromDate, toDate: job.toDate } }));
    setEditingTemplate(undefined); selectTab("create");
  }
  const visibleTemplatePage = Math.min(templatePage, Math.max(1, Math.ceil(templates.length / 8)));
  const visibleTemplates = templates.slice((visibleTemplatePage - 1) * 8, visibleTemplatePage * 8);

  return <div className="reports-compact reports-workspace ops-dash min-w-0 space-y-5 text-text-primary" style={{ contain: "inline-size" }}>
    <DashboardMasthead icon={FileSpreadsheet} title={t("center.title")} description={t("center.description")}><Button variant="secondary" disabled={busy || metadataLoading} onClick={() => setRefresh(value => value + 1)}><RefreshCw className="h-4 w-4" />{t("center.refresh")}</Button></DashboardMasthead>
    <details className="rounded-md border border-ui-border bg-surface-card p-3 md:hidden"><summary className="cursor-pointer text-sm font-semibold">{t("center.mobileNavSummary", { section: t("center.title") })}</summary><nav aria-label={t("navigation.sectionsAria")} className="mt-3 space-y-1">{reportSections.map(section => <NavLink end key={section.id} to={reportsPath + section.path} className={({ isActive }) => `flex min-h-10 items-center gap-2 rounded-md px-3 py-2 text-sm ${isActive ? "bg-brand-50 font-semibold text-brand-700 dark:bg-brand-950/40 dark:text-brand-300" : "text-text-secondary"}`}><section.icon className="h-4 w-4" />{section.label}</NavLink>)}</nav></details>
    <div className="grid gap-3 sm:grid-cols-3">{[
      { icon: FileSpreadsheet, tone: "brand", title: t("center.features.detailTitle"), description: t("center.features.detailDescription") },
      { icon: CalendarClock, tone: "sky", title: t("center.features.scheduleTitle"), description: t("center.features.scheduleDescription") },
      { icon: Info, tone: "amber", title: t("center.features.retentionTitle", { days: catalog?.retentionDays || 14 }), description: t("center.features.retentionDescription", { rows: (catalog?.maxRows || 20000).toLocaleString(getFormatLocale()) }) },
    ].map(item => <div key={item.title} data-tone={item.tone} className="ops-dash-card flex items-start gap-3 p-4"><span className="ops-dash-icon"><item.icon className="h-[18px] w-[18px]" /></span><div className="min-w-0"><p className="text-sm font-semibold">{item.title}</p><p className="mt-1 text-xs leading-5 text-text-secondary">{item.description}</p></div></div>)}</div>
    <nav aria-label={t("center.tabsAria")} className="flex flex-wrap gap-2 rounded-lg border border-ui-border bg-surface-card p-2">{tabs.map(item => <Button type="button" key={item.id} variant={tab === item.id ? "primary" : "ghost"} aria-current={tab === item.id ? "page" : undefined} onClick={() => selectTab(item.id)}><item.icon className="h-4 w-4" />{t(item.labelKey)}{item.id === "templates" && <span className="text-xs opacity-75">({templates.length})</span>}{item.id === "schedules" && <span className="text-xs opacity-75">({schedules.length})</span>}</Button>)}</nav>
    {notice && <p role="status" className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />{notice}</p>}
    {error && !scheduleEditor && !confirm && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">{error}</p>}
    {tab !== "history" && <ExplorerState loading={metadataLoading} error={metadataError} retry={() => setRefresh(value => value + 1)} />}
    {tab === "create" && catalog && !metadataLoading && !metadataError && <ReportDefinitionForm form={form} catalog={catalog} setForm={setForm} busy={busy} editing={Boolean(editingTemplate)} onCreate={() => submit("export")} onSave={() => submit("template")} onReset={resetForm} />}
    {tab === "templates" && !metadataLoading && !metadataError && <ReportPanel icon={FolderHeart} tone="brand" title={t("center.templates.title")} description={t("center.templates.description")}>
      {!templates.length ? <div className="space-y-3 py-8 text-center"><FolderHeart className="mx-auto h-9 w-9 text-text-muted" /><p className="text-sm text-text-secondary">{t("center.templates.empty")}</p><Button variant="secondary" onClick={() => selectTab("create")}>{t("center.templates.createFirst")}</Button></div> : <div className="grid gap-4 lg:grid-cols-2">{visibleTemplates.map(template => <article key={template.id} className="space-y-3 rounded-lg border border-ui-border p-4"><div><h3 className="break-words font-semibold">{template.name}</h3><p className="mt-1 text-sm text-text-secondary">{catalog?.kinds.find(x => x.id === template.definition.kind)?.label} · {rangeLabels[template.definition.rangeMode]}</p><p className="mt-1 text-xs text-text-secondary">{t("center.templates.updatedAt", { time: reportTimestamp(template.updatedAt) })}</p></div><div className="flex flex-wrap gap-2"><Button size="sm" onClick={() => applyTemplate(template)}>{t("center.templates.use")}</Button><Button size="sm" variant="secondary" onClick={() => applyTemplate(template, true)}><Pencil className="h-3.5 w-3.5" />{t("center.templates.edit")}</Button><Button size="sm" variant="outline" disabled={busy || template.definition.rangeMode === "custom"} title={template.definition.rangeMode === "custom" ? t("center.templates.relativeRequired") : t("center.templates.createScheduleHint")} onClick={() => openSchedule(template.id)}><CalendarClock className="h-3.5 w-3.5" />{t("center.templates.createSchedule")}</Button><Button size="sm" variant="ghost" disabled={busy} onClick={() => { setError(null); setConfirm({ type: "template", id: template.id, name: template.name }); }}><Trash2 className="h-3.5 w-3.5" />{t("center.templates.delete")}</Button></div></article>)}</div>}
      <ExplorerPagination page={visibleTemplatePage} pageSize={8} totalCount={templates.length} onPage={setTemplatePage} />
    </ReportPanel>}
    {tab === "schedules" && !metadataLoading && !metadataError && <ReportPanel icon={CalendarClock} tone="sky" title={t("center.schedules.title")} description={t("center.schedules.description")} action={<Button size="sm" disabled={busy || !relativeTemplates.length} onClick={() => openSchedule()}><Plus className="h-4 w-4" />{t("center.schedules.add")}</Button>}>
      {!relativeTemplates.length && <p className="mb-4 rounded-md bg-surface-subtle p-3 text-sm text-text-secondary">{t("center.schedules.emptyHint")}</p>}
      <ExplorerTable headers={[t("center.schedules.headers.name"), t("center.schedules.headers.status"), t("center.schedules.headers.nextRun"), t("center.schedules.headers.actions")]}>{schedules.map(schedule => <tr key={schedule.id}><td className={cell}><strong className="block max-w-72 whitespace-normal break-words">{schedule.name}</strong><p className="mt-1 max-w-72 whitespace-normal text-xs text-text-secondary">{t("center.schedules.templatePrefix", { name: schedule.templateName })}</p><p className="mt-1 text-xs text-text-secondary">{scheduleDescription(schedule)}</p></td><td className={cell}><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${schedule.enabled ? jobTone.Completed : jobTone.Cancelled}`}>{schedule.enabled ? t("center.schedules.enabled") : t("center.schedules.paused")}</span></td><td className={cell}>{schedule.enabled ? reportTimestamp(schedule.nextRunAt) : "—"}<p className="mt-1 text-xs text-text-secondary">{t("center.schedules.lastRun", { time: reportTimestamp(schedule.lastRunAt) })}</p></td><td className={cell}><div className="flex flex-wrap gap-2"><Button size="sm" variant="secondary" disabled={busy} onClick={() => openSchedule(undefined, schedule)}>{t("center.schedules.edit")}</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => void operate(async () => { await api.saveReportSchedule({ ...schedule, enabled: !schedule.enabled }, schedule.id); setNotice(schedule.enabled ? t("center.notice.schedulePaused") : t("center.notice.scheduleEnabled")); setRefresh(value => value + 1); })}>{schedule.enabled ? t("center.schedules.pause") : t("center.schedules.enable")}</Button><Button size="sm" variant="ghost" disabled={busy} onClick={() => { setError(null); setConfirm({ type: "schedule", id: schedule.id, name: schedule.name }); }}><Trash2 className="h-3.5 w-3.5" />{t("center.schedules.delete")}</Button></div></td></tr>)}{!schedules.length && <EmptyExplorerRow columns={4} />}</ExplorerTable>
    </ReportPanel>}
    {tab === "history" && <ReportPanel icon={Clock3} tone="teal" title={t("center.history.title")} description={t("center.history.description")} action={<div className="flex shrink-0 items-center gap-2 whitespace-nowrap text-sm"><span className="shrink-0">{t("center.history.status")}</span><FormDropdown menuClassName="reports-compact" aria-label={t("center.history.statusAria")} className="mt-0 w-40" value={jobStatus} onChange={value => { setJobStatus(value as ReportJobStatus | ""); setPage(1); }} options={[{ value: "", label: t("center.history.allStatuses") }, ...Object.entries(statusLabels).map(([status, label]) => ({ value: status, label }))]} /></div>}>
      <ExplorerState loading={jobsLoading} error={jobsError} retry={() => setRefresh(value => value + 1)} />
      {!jobsLoading && !jobsError && <><ExplorerTable headers={[t("center.history.headers.reportPeriod"), t("center.history.headers.status"), t("center.history.headers.result"), t("center.history.headers.actions")]}>{jobs.items.map(job => <tr key={job.id}><td className={cell}><strong className="block max-w-72 whitespace-normal break-words">{job.name}</strong><p className="mt-1 text-xs text-text-secondary">{formatDate(job.fromDate)} – {formatDate(job.toDate)}</p><p className="mt-1 text-xs text-text-secondary">{(job.scheduleId || job.scheduledFor) ? t("center.history.scheduled") : t("center.history.manual")} · {reportTimestamp(job.createdAt)}</p><details className="mt-2 max-w-72 whitespace-normal text-xs text-text-secondary"><summary className="cursor-pointer font-medium">{t("center.history.viewFilters")}</summary><div className="mt-2 space-y-1"><p>{t("center.history.kind", { value: catalog?.kinds.find(x => x.id === job.kind)?.label || job.kind })}</p><p>{t("center.history.keyword", { value: job.definition.keyword || t("center.history.noKeyword") })}</p><p>{t("center.history.bookingStatus", { value: job.definition.status || t("center.history.all") })}</p><p>{t("center.history.onlyWithoutBookings", { value: job.definition.onlyWithoutBookings ? t("center.history.yes") : t("center.history.no") })}</p><p>{t("center.history.columns", { value: job.definition.columns.length ? job.definition.columns.map(id => catalog?.kinds.find(x => x.id === job.kind)?.columns.find(c => c.id === id)?.label || id).join(", ") : t("center.history.defaultColumns") })}</p></div></details></td><td className={cell}><span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${jobTone[job.status]}`}>{job.status === "Processing" && <LoadingSpinner variant="inline" className="h-3 w-3" />}{statusLabels[job.status]}</span>{job.error && <p role="alert" className="mt-2 max-w-64 whitespace-normal text-xs leading-5 text-rose-600 dark:text-rose-300">{job.error}</p>}</td><td className={cell}>{job.rowCount !== null && job.rowCount !== undefined ? <><p>{t("center.history.rowCount", { value: job.rowCount.toLocaleString(getFormatLocale()) })}</p><p className="mt-1 text-xs text-text-secondary">{((job.fileSize || 0) / 1024).toLocaleString(getFormatLocale(), { maximumFractionDigits: 1 })} KB</p><p className="mt-1 text-xs text-text-secondary">{job.canDownload ? t("center.history.expiresAt", { time: reportTimestamp(job.expiresAt) }) : t("center.history.expired")}</p></> : <p className="text-xs text-text-secondary">{job.status === "Pending" || job.status === "Processing" ? t("center.history.preparing") : t("center.history.noFile")}</p>}</td><td className={cell}><div className="flex max-w-64 flex-wrap gap-2">{job.canDownload && <Button size="sm" disabled={busy} onClick={() => void operate(() => api.downloadReportFile(job))}><Download className="h-3.5 w-3.5" />{t("center.history.download")}</Button>}{job.status === "Failed" && <Button size="sm" variant="secondary" disabled={busy} onClick={() => void operate(async () => { await api.retryReportExport(job.id); setRefresh(value => value + 1); setNotice(t("center.notice.retryQueued")); })}>{t("center.history.retry")}</Button>}{job.status === "Pending" || job.status === "Processing" ? <Button size="sm" variant="outline" disabled={busy} onClick={() => { setError(null); setConfirm({ type: "job", id: job.id, name: job.name }); }}><X className="h-3.5 w-3.5" />{t("center.history.cancel")}</Button> : <Button size="sm" variant="outline" disabled={busy} onClick={() => runAgain(job)}>{t("center.history.reuseFilters")}</Button>}</div></td></tr>)}{!jobs.items.length && <EmptyExplorerRow columns={4} />}</ExplorerTable><ExplorerPagination page={page} pageSize={10} totalCount={jobs.totalCount} onPage={setPage} /></>}
    </ReportPanel>}
    <Modal icon={CalendarClock} isOpen={Boolean(scheduleEditor)} title={editingSchedule ? t("center.scheduleDialog.editTitle") : t("center.scheduleDialog.createTitle")} onClose={() => { if (!busy) { setScheduleEditor(null); setError(null); } }}>
      {scheduleEditor && <form className="space-y-4" onSubmit={e => { e.preventDefault(); submitSchedule(); }}><fieldset disabled={busy} className="space-y-4"><label className="block space-y-2 text-sm font-medium"><span>{t("center.scheduleDialog.name")}</span><input className={control} value={scheduleEditor.name} onChange={e => setScheduleEditor({ ...scheduleEditor, name: e.target.value })} maxLength={100} required /></label><label className="block space-y-2 text-sm font-medium"><span>{t("center.scheduleDialog.template")}</span><FormDropdown menuClassName="reports-compact" aria-label={t("center.scheduleDialog.template")} className="mt-0 w-full" value={scheduleEditor.templateId} onChange={value => setScheduleEditor({ ...scheduleEditor, templateId: value })} options={[{ value: "", label: t("center.scheduleDialog.templatePlaceholder") }, ...relativeTemplates.map(template => ({ value: template.id, label: template.name }))]} /></label><div className="grid grid-cols-2 gap-3"><label className="space-y-2 text-sm font-medium"><span>{t("center.scheduleDialog.frequency")}</span><FormDropdown menuClassName="reports-compact" aria-label={t("center.scheduleDialog.frequency")} className="mt-0 w-full" value={scheduleEditor.frequency} onChange={value => setScheduleEditor({ ...scheduleEditor, frequency: value as ScheduleForm["frequency"], day: 1 })} options={[{ value: "weekly", label: t("center.scheduleDialog.weekly") }, { value: "monthly", label: t("center.scheduleDialog.monthly") }]} /></label><label className="space-y-2 text-sm font-medium"><span>{scheduleEditor.frequency === "weekly" ? t("center.scheduleDialog.dayOfWeek") : t("center.scheduleDialog.dayOfMonth")}</span><FormDropdown menuClassName="reports-compact" aria-label={scheduleEditor.frequency === "weekly" ? t("center.scheduleDialog.dayOfWeek") : t("center.scheduleDialog.dayOfMonth")} className="mt-0 w-full" value={String(scheduleEditor.day)} onChange={value => setScheduleEditor({ ...scheduleEditor, day: Number(value) })} options={Array.from({ length: scheduleEditor.frequency === "weekly" ? 7 : 28 }, (_, i) => i + 1).map(day => ({ value: String(day), label: scheduleEditor.frequency === "weekly" ? t(`center.scheduleDialog.weekdays.${day}`) : t("center.scheduleDialog.dayOfMonthValue", { day }) }))} /></label></div><label className="block space-y-2 text-sm font-medium"><span>{t("center.scheduleDialog.hour")}</span><FormDropdown menuClassName="reports-compact" aria-label={t("center.scheduleDialog.hour")} className="mt-0 w-full" value={String(scheduleEditor.hour)} onChange={value => setScheduleEditor({ ...scheduleEditor, hour: Number(value) })} options={Array.from({ length: 24 }, (_, hour) => ({ value: String(hour), label: `${String(hour).padStart(2, "0")}:00` }))} /></label><label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-violet-600" checked={scheduleEditor.enabled} onChange={e => setScheduleEditor({ ...scheduleEditor, enabled: e.target.checked })} />{t("center.scheduleDialog.enabled")}</label><p className="rounded-md bg-surface-subtle p-3 text-xs leading-5 text-text-secondary">{t("center.scheduleDialog.hint", { description: scheduleDescription(scheduleEditor) })}</p>{error && <p role="alert" className="text-sm text-rose-600">{error}</p>}<div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => { setScheduleEditor(null); setError(null); }}>{t("center.scheduleDialog.close")}</Button><Button type="submit" isLoading={busy}>{t("center.scheduleDialog.save")}</Button></div></fieldset></form>}
    </Modal>
    <Modal icon={Trash2} isOpen={Boolean(confirm)} title={confirm?.type === "job" ? t("center.confirm.cancelTitle") : t("center.confirm.deleteTitle")} onClose={() => { if (!busy) { setConfirm(null); setError(null); } }}>
      <p className="break-words text-sm text-text-secondary">{confirm?.type === "job" ? t("center.confirm.cancelAction") : t("center.confirm.deleteAction")} <strong className="text-text-primary">{confirm?.name}</strong>?</p>{confirm?.type === "schedule" && <p className="mt-2 text-xs text-text-secondary">{t("center.confirm.scheduleNote")}</p>}{error && <p role="alert" className="mt-3 text-sm text-rose-600">{error}</p>}<div className="mt-5 flex justify-end gap-2"><Button variant="secondary" disabled={busy} onClick={() => { setConfirm(null); setError(null); }}>{t("center.confirm.back")}</Button><Button variant="danger" isLoading={busy} onClick={confirmDelete}>{confirm?.type === "job" ? t("center.confirm.cancelAction") : t("center.confirm.deleteAction")}</Button></div>
    </Modal>
  </div>;
}
