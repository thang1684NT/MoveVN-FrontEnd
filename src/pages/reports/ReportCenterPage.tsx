import { useEffect, useRef, useState } from "react";
import { NavLink, useLocation, useSearchParams } from "react-router-dom";
import { CalendarClock, CheckCircle2, Clock3, Download, FileSpreadsheet, FolderHeart, Info, Pencil, Plus, RefreshCw, Trash2, X } from "lucide-react";
import Button from "@/components/common/Button";
import Modal from "@/features/reportCenter/components/ReportCenterDialog";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import SectionPanel from "@/components/dashboard/SectionPanel";
import { EmptyExplorerRow, ExplorerPagination, ExplorerState, ExplorerTable, explorerCell as cell, explorerControl as control } from "@/features/reporting/components/ExplorerCommon";
import { formatDate } from "@/features/reporting/reportUtils";
import { reportSections } from "@/features/reporting/reportNavigation";
import ReportDefinitionForm from "@/features/reportCenter/components/ReportDefinitionForm";
import * as api from "@/features/reportCenter/reportCenterService";
import { defaultReportForm, rangeLabels, reportTimestamp, scheduleDescription, statusLabels, validateReportForm } from "@/features/reportCenter/reportCenterUtils";
import type { ReportCatalog, ReportForm, ReportJob, ReportJobs, ReportJobStatus, ReportKindId, ReportSchedule, ReportTemplate, ScheduleForm } from "@/features/reportCenter/types";
import { getApiErrorMessage } from "@/services/apiClient";

type Tab = "create" | "templates" | "schedules" | "history";
const tabs: { id: Tab; label: string; icon: typeof FileSpreadsheet }[] = [
  { id: "create", label: "Tạo báo cáo", icon: FileSpreadsheet }, { id: "templates", label: "Mẫu đã lưu", icon: FolderHeart },
  { id: "schedules", label: "Lịch tự động", icon: CalendarClock }, { id: "history", label: "Lịch sử xuất", icon: Clock3 },
];
const jobTone: Record<ReportJobStatus, string> = {
  Pending: "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
  Processing: "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300",
  Completed: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  Failed: "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
  Cancelled: "bg-surface-subtle text-text-secondary",
};

export default function ReportCenterPage() {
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
          setForm(current => ({ ...current, name: `Báo cáo ${nextCatalog.kinds.find(x => x.id === current.definition.kind)?.label.toLowerCase() || "booking"}`,
            definition: { ...current.definition, columns: nextCatalog.kinds.find(x => x.id === current.definition.kind)?.columns.map(x => x.id) || [] } }));
        }
      }).catch(err => { if (!controller.signal.aborted) setMetadataError(getApiErrorMessage(err, "Không thể tải mẫu và lịch báo cáo.")); })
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
      } catch (err) { if (!controller.signal.aborted) setJobsError(getApiErrorMessage(err, "Không thể tải lịch sử xuất báo cáo.")); }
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
    catch (err) { if (mounted.current) setError(getApiErrorMessage(err, "Thao tác chưa thành công. Vui lòng thử lại.")); }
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
        setNotice("Đã nhận yêu cầu. File sẽ xuất hiện trong lịch sử khi xử lý xong.");
      } else {
        await api.saveReportTemplate(form, editingTemplate);
        if (!mounted.current) return;
        setEditingTemplate(undefined); selectTab("templates"); setNotice("Đã lưu mẫu báo cáo.");
      }
      setRefresh(value => value + 1);
    });
  }
  function openSchedule(templateId?: string, existing?: ReportSchedule) {
    setEditingSchedule(existing?.id);
    setScheduleEditor(existing ? { name: existing.name, templateId: existing.templateId, frequency: existing.frequency, day: existing.day, hour: existing.hour, enabled: existing.enabled }
      : { name: "Báo cáo định kỳ", templateId: templateId || relativeTemplates[0]?.id || "", frequency: "weekly", day: 1, hour: 8, enabled: true });
    setError(null);
  }
  const relativeTemplates = templates.filter(x => x.definition.rangeMode !== "custom");
  function submitSchedule() {
    if (!scheduleEditor) return;
    if (!scheduleEditor.templateId || !scheduleEditor.name.trim()) { setError("Vui lòng chọn mẫu và nhập tên lịch."); return; }
    void operate(async () => {
      await api.saveReportSchedule(scheduleEditor, editingSchedule);
      if (!mounted.current) return;
      setScheduleEditor(null); selectTab("schedules"); setNotice("Đã lưu lịch báo cáo theo giờ Việt Nam."); setRefresh(value => value + 1);
    });
  }
  function confirmDelete() {
    if (!confirm) return;
    void operate(async () => {
      if (confirm.type === "template") await api.deleteReportTemplate(confirm.id);
      else if (confirm.type === "schedule") await api.deleteReportSchedule(confirm.id);
      else await api.cancelReportExport(confirm.id);
      if (!mounted.current) return;
      setConfirm(null); setNotice(confirm.type === "job" ? "Đã hủy yêu cầu xuất báo cáo." : "Đã xóa."); setRefresh(value => value + 1);
    });
  }
  function runAgain(job: ReportJob) {
    setForm(expandedForm({ name: job.name, definition: { ...job.definition, rangeMode: "custom", fromDate: job.fromDate, toDate: job.toDate } }));
    setEditingTemplate(undefined); selectTab("create");
  }
  const visibleTemplatePage = Math.min(templatePage, Math.max(1, Math.ceil(templates.length / 8)));
  const visibleTemplates = templates.slice((visibleTemplatePage - 1) * 8, visibleTemplatePage * 8);

  return <div className="min-w-0 space-y-5 text-text-primary" style={{ contain: "inline-size" }}>
    <DashboardHeader eyebrow="BÁO CÁO THỐNG KÊ" title="Xuất & lưu báo cáo" description="Tạo file Excel, dùng lại bộ lọc và theo dõi báo cáo định kỳ. Mẫu, lịch và file được lưu riêng theo tài khoản." actions={<Button variant="secondary" disabled={busy || metadataLoading} onClick={() => setRefresh(value => value + 1)}><RefreshCw className="h-4 w-4" />Làm mới</Button>} />
    <details className="rounded-md border border-ui-border bg-surface-card p-3 md:hidden"><summary className="cursor-pointer text-sm font-semibold">Chọn mục báo cáo · Xuất & lưu báo cáo</summary><nav aria-label="Các mục báo cáo" className="mt-3 space-y-1">{reportSections.map(section => <NavLink end key={section.id} to={reportsPath + section.path} className={({ isActive }) => `flex min-h-10 items-center gap-2 rounded-md px-3 py-2 text-sm ${isActive ? "bg-brand-50 font-semibold text-brand-700 dark:bg-brand-950/40 dark:text-brand-300" : "text-text-secondary"}`}><section.icon className="h-4 w-4" />{section.label}</NavLink>)}</nav></details>
    <div className="grid gap-3 sm:grid-cols-3">{[
      { icon: FileSpreadsheet, title: "Xuất Excel chi tiết", description: "Đầy đủ kết quả phù hợp bộ lọc, gồm cả các trang chưa mở." },
      { icon: CalendarClock, title: "Lịch theo giờ Việt Nam", description: "Hàng tuần hoặc hàng tháng; file được lưu trong lịch sử." },
      { icon: Info, title: `Lưu file ${catalog?.retentionDays || 14} ngày`, description: `Tối đa ${(catalog?.maxRows || 20000).toLocaleString("vi-VN")} bản ghi mỗi file. Lịch sử vẫn được giữ sau khi file hết hạn.` },
    ].map(item => <div key={item.title} className="flex items-start gap-3 rounded-lg border border-ui-border bg-surface-card p-4"><item.icon className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" /><div><p className="text-sm font-semibold">{item.title}</p><p className="mt-1 text-xs leading-5 text-text-secondary">{item.description}</p></div></div>)}</div>
    <nav aria-label="Chức năng xuất báo cáo" className="flex flex-wrap gap-2 rounded-lg border border-ui-border bg-surface-card p-2">{tabs.map(item => <Button type="button" key={item.id} variant={tab === item.id ? "primary" : "ghost"} aria-current={tab === item.id ? "page" : undefined} onClick={() => selectTab(item.id)}><item.icon className="h-4 w-4" />{item.label}{item.id === "templates" && <span className="text-xs opacity-75">({templates.length})</span>}{item.id === "schedules" && <span className="text-xs opacity-75">({schedules.length})</span>}</Button>)}</nav>
    {notice && <p role="status" className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />{notice}</p>}
    {error && !scheduleEditor && !confirm && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">{error}</p>}
    {tab !== "history" && <ExplorerState loading={metadataLoading} error={metadataError} retry={() => setRefresh(value => value + 1)} />}
    {tab === "create" && catalog && !metadataLoading && !metadataError && <ReportDefinitionForm form={form} catalog={catalog} setForm={setForm} busy={busy} editing={Boolean(editingTemplate)} onCreate={() => submit("export")} onSave={() => submit("template")} onReset={resetForm} />}
    {tab === "templates" && !metadataLoading && !metadataError && <SectionPanel title="Mẫu báo cáo của tôi" description="Lưu bộ lọc để dùng lại. Khi chỉnh sửa mẫu, các file đã tạo vẫn giữ nguyên dữ liệu.">
      {!templates.length ? <div className="space-y-3 py-8 text-center"><FolderHeart className="mx-auto h-9 w-9 text-text-muted" /><p className="text-sm text-text-secondary">Bạn chưa lưu mẫu báo cáo nào.</p><Button variant="secondary" onClick={() => selectTab("create")}>Tạo mẫu đầu tiên</Button></div> : <div className="grid gap-4 lg:grid-cols-2">{visibleTemplates.map(template => <article key={template.id} className="space-y-3 rounded-lg border border-ui-border p-4"><div><h3 className="break-words font-semibold">{template.name}</h3><p className="mt-1 text-sm text-text-secondary">{catalog?.kinds.find(x => x.id === template.definition.kind)?.label} · {rangeLabels[template.definition.rangeMode]}</p><p className="mt-1 text-xs text-text-secondary">Cập nhật {reportTimestamp(template.updatedAt)}</p></div><div className="flex flex-wrap gap-2"><Button size="sm" onClick={() => applyTemplate(template)}>Dùng mẫu</Button><Button size="sm" variant="secondary" onClick={() => applyTemplate(template, true)}><Pencil className="h-3.5 w-3.5" />Sửa</Button><Button size="sm" variant="outline" disabled={busy || template.definition.rangeMode === "custom"} title={template.definition.rangeMode === "custom" ? "Lịch tự động cần kỳ tương đối" : "Tạo lịch từ mẫu này"} onClick={() => openSchedule(template.id)}><CalendarClock className="h-3.5 w-3.5" />Tạo lịch</Button><Button size="sm" variant="ghost" disabled={busy} onClick={() => { setError(null); setConfirm({ type: "template", id: template.id, name: template.name }); }}><Trash2 className="h-3.5 w-3.5" />Xóa</Button></div></article>)}</div>}
      <ExplorerPagination page={visibleTemplatePage} pageSize={8} totalCount={templates.length} onPage={setTemplatePage} />
    </SectionPanel>}
    {tab === "schedules" && !metadataLoading && !metadataError && <SectionPanel title="Lịch tạo báo cáo" description="Mẫu cần dùng kỳ tương đối. Khi đến lịch, hệ thống tạo file và đưa vào lịch sử xuất." action={<Button size="sm" disabled={busy || !relativeTemplates.length} onClick={() => openSchedule()}><Plus className="h-4 w-4" />Thêm lịch</Button>}>
      {!relativeTemplates.length && <p className="mb-4 rounded-md bg-surface-subtle p-3 text-sm text-text-secondary">Hãy lưu một mẫu với kỳ “Tuần trước”, “Tháng trước” hoặc “Ngày gần nhất” để tạo lịch tự động.</p>}
      <ExplorerTable headers={["Lịch báo cáo", "Trạng thái", "Lần tạo kế tiếp", "Thao tác"]}>{schedules.map(schedule => <tr key={schedule.id}><td className={cell}><strong className="block max-w-72 whitespace-normal break-words">{schedule.name}</strong><p className="mt-1 max-w-72 whitespace-normal text-xs text-text-secondary">Mẫu: {schedule.templateName}</p><p className="mt-1 text-xs text-text-secondary">{scheduleDescription(schedule)}</p></td><td className={cell}><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${schedule.enabled ? jobTone.Completed : jobTone.Cancelled}`}>{schedule.enabled ? "Đang bật" : "Tạm dừng"}</span></td><td className={cell}>{schedule.enabled ? reportTimestamp(schedule.nextRunAt) : "—"}<p className="mt-1 text-xs text-text-secondary">Gần nhất: {reportTimestamp(schedule.lastRunAt)}</p></td><td className={cell}><div className="flex flex-wrap gap-2"><Button size="sm" variant="secondary" disabled={busy} onClick={() => openSchedule(undefined, schedule)}>Sửa</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => void operate(async () => { await api.saveReportSchedule({ ...schedule, enabled: !schedule.enabled }, schedule.id); setNotice(schedule.enabled ? "Đã tạm dừng lịch." : "Đã bật lịch."); setRefresh(value => value + 1); })}>{schedule.enabled ? "Tạm dừng" : "Bật lịch"}</Button><Button size="sm" variant="ghost" disabled={busy} onClick={() => { setError(null); setConfirm({ type: "schedule", id: schedule.id, name: schedule.name }); }}><Trash2 className="h-3.5 w-3.5" />Xóa</Button></div></td></tr>)}{!schedules.length && <EmptyExplorerRow columns={4} />}</ExplorerTable>
    </SectionPanel>}
    {tab === "history" && <SectionPanel title="Lịch sử xuất báo cáo" description="Trạng thái tự cập nhật mỗi 5 giây khi bạn đang xem trang. File thành công giữ nguyên dữ liệu tại thời điểm tạo." action={<label className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap text-sm"><span className="shrink-0">Trạng thái</span><select aria-label="Lọc trạng thái xuất báo cáo" className={`${control} !w-auto min-w-40`} value={jobStatus} onChange={e => { setJobStatus(e.target.value as ReportJobStatus | ""); setPage(1); }}><option value="">Tất cả</option>{Object.entries(statusLabels).map(([status, label]) => <option key={status} value={status}>{label}</option>)}</select></label>}>
      <ExplorerState loading={jobsLoading} error={jobsError} retry={() => setRefresh(value => value + 1)} />
      {!jobsLoading && !jobsError && <><ExplorerTable headers={["Báo cáo / kỳ dữ liệu", "Trạng thái", "Kết quả", "Thao tác"]}>{jobs.items.map(job => <tr key={job.id}><td className={cell}><strong className="block max-w-72 whitespace-normal break-words">{job.name}</strong><p className="mt-1 text-xs text-text-secondary">{formatDate(job.fromDate)} – {formatDate(job.toDate)}</p><p className="mt-1 text-xs text-text-secondary">{(job.scheduleId || job.scheduledFor) ? "Theo lịch" : "Tạo thủ công"} · {reportTimestamp(job.createdAt)}</p><details className="mt-2 max-w-72 whitespace-normal text-xs text-text-secondary"><summary className="cursor-pointer font-medium">Xem bộ lọc</summary><div className="mt-2 space-y-1"><p>Loại: {catalog?.kinds.find(x => x.id === job.kind)?.label || job.kind}</p><p>Từ khóa: {job.definition.keyword || "Không lọc"}</p><p>Trạng thái booking: {job.definition.status || "Tất cả"}</p><p>Chỉ xe chưa có booking: {job.definition.onlyWithoutBookings ? "Có" : "Không"}</p><p>Cột: {job.definition.columns.length ? job.definition.columns.map(id => catalog?.kinds.find(x => x.id === job.kind)?.columns.find(c => c.id === id)?.label || id).join(", ") : "Mặc định"}</p></div></details></td><td className={cell}><span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${jobTone[job.status]}`}>{job.status === "Processing" && <RefreshCw className="h-3 w-3 animate-spin" />}{statusLabels[job.status]}</span>{job.error && <p role="alert" className="mt-2 max-w-64 whitespace-normal text-xs leading-5 text-rose-600 dark:text-rose-300">{job.error}</p>}</td><td className={cell}>{job.rowCount !== null && job.rowCount !== undefined ? <><p>{job.rowCount.toLocaleString("vi-VN")} dòng dữ liệu</p><p className="mt-1 text-xs text-text-secondary">{((job.fileSize || 0) / 1024).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} KB</p><p className="mt-1 text-xs text-text-secondary">{job.canDownload ? `Hết hạn ${reportTimestamp(job.expiresAt)}` : "File đã hết hạn lưu trữ"}</p></> : <p className="text-xs text-text-secondary">{job.status === "Pending" || job.status === "Processing" ? "Đang chuẩn bị file…" : "Chưa có file"}</p>}</td><td className={cell}><div className="flex max-w-64 flex-wrap gap-2">{job.canDownload && <Button size="sm" disabled={busy} onClick={() => void operate(() => api.downloadReportFile(job))}><Download className="h-3.5 w-3.5" />Tải Excel</Button>}{job.status === "Failed" && <Button size="sm" variant="secondary" disabled={busy} onClick={() => void operate(async () => { await api.retryReportExport(job.id); setRefresh(value => value + 1); setNotice("Đã đưa báo cáo vào hàng đợi để thử lại."); })}>Thử lại</Button>}{job.status === "Pending" || job.status === "Processing" ? <Button size="sm" variant="outline" disabled={busy} onClick={() => { setError(null); setConfirm({ type: "job", id: job.id, name: job.name }); }}><X className="h-3.5 w-3.5" />Hủy</Button> : <Button size="sm" variant="outline" disabled={busy} onClick={() => runAgain(job)}>Dùng lại bộ lọc</Button>}</div></td></tr>)}{!jobs.items.length && <EmptyExplorerRow columns={4} />}</ExplorerTable><ExplorerPagination page={page} pageSize={10} totalCount={jobs.totalCount} onPage={setPage} /></>}
    </SectionPanel>}
    <Modal isOpen={Boolean(scheduleEditor)} title={editingSchedule ? "Chỉnh sửa lịch báo cáo" : "Tạo lịch báo cáo"} onClose={() => { if (!busy) { setScheduleEditor(null); setError(null); } }}>
      {scheduleEditor && <form className="space-y-4" onSubmit={e => { e.preventDefault(); submitSchedule(); }}><fieldset disabled={busy} className="space-y-4"><label className="block space-y-2 text-sm font-medium"><span>Tên lịch</span><input className={control} value={scheduleEditor.name} onChange={e => setScheduleEditor({ ...scheduleEditor, name: e.target.value })} maxLength={100} required /></label><label className="block space-y-2 text-sm font-medium"><span>Mẫu báo cáo</span><select className={control} value={scheduleEditor.templateId} onChange={e => setScheduleEditor({ ...scheduleEditor, templateId: e.target.value })} required><option value="">Chọn mẫu có kỳ tương đối</option>{relativeTemplates.map(template => <option value={template.id} key={template.id}>{template.name}</option>)}</select></label><div className="grid grid-cols-2 gap-3"><label className="space-y-2 text-sm font-medium"><span>Tần suất</span><select className={control} value={scheduleEditor.frequency} onChange={e => setScheduleEditor({ ...scheduleEditor, frequency: e.target.value as ScheduleForm["frequency"], day: 1 })}><option value="weekly">Hàng tuần</option><option value="monthly">Hàng tháng</option></select></label><label className="space-y-2 text-sm font-medium"><span>{scheduleEditor.frequency === "weekly" ? "Thứ" : "Ngày trong tháng"}</span><select className={control} value={scheduleEditor.day} onChange={e => setScheduleEditor({ ...scheduleEditor, day: Number(e.target.value) })}>{Array.from({ length: scheduleEditor.frequency === "weekly" ? 7 : 28 }, (_, i) => i + 1).map(day => <option key={day} value={day}>{scheduleEditor.frequency === "weekly" ? day === 7 ? "Chủ nhật" : `Thứ ${day + 1}` : `Ngày ${day}`}</option>)}</select></label></div><label className="block space-y-2 text-sm font-medium"><span>Giờ tạo file (giờ Việt Nam)</span><select className={control} value={scheduleEditor.hour} onChange={e => setScheduleEditor({ ...scheduleEditor, hour: Number(e.target.value) })}>{Array.from({ length: 24 }, (_, hour) => <option value={hour} key={hour}>{String(hour).padStart(2, "0")}:00</option>)}</select></label><label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-violet-600" checked={scheduleEditor.enabled} onChange={e => setScheduleEditor({ ...scheduleEditor, enabled: e.target.checked })} />Bật lịch sau khi lưu</label><p className="rounded-md bg-surface-subtle p-3 text-xs leading-5 text-text-secondary">{scheduleDescription(scheduleEditor)}. Mẫu được đọc khi chạy lịch; file kết quả xuất hiện trong Lịch sử xuất.</p>{error && <p role="alert" className="text-sm text-rose-600">{error}</p>}<div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => { setScheduleEditor(null); setError(null); }}>Đóng</Button><Button type="submit" isLoading={busy}>Lưu lịch</Button></div></fieldset></form>}
    </Modal>
    <Modal isOpen={Boolean(confirm)} title={confirm?.type === "job" ? "Hủy xuất báo cáo" : "Xác nhận xóa"} onClose={() => { if (!busy) { setConfirm(null); setError(null); } }}>
      <p className="break-words text-sm text-text-secondary">{confirm?.type === "job" ? "Hủy yêu cầu" : "Xóa"} <strong className="text-text-primary">{confirm?.name}</strong>?</p>{confirm?.type === "schedule" && <p className="mt-2 text-xs text-text-secondary">Các báo cáo đã tạo được giữ trong lịch sử.</p>}{error && <p role="alert" className="mt-3 text-sm text-rose-600">{error}</p>}<div className="mt-5 flex justify-end gap-2"><Button variant="secondary" disabled={busy} onClick={() => { setConfirm(null); setError(null); }}>Quay lại</Button><Button variant="danger" isLoading={busy} onClick={confirmDelete}>{confirm?.type === "job" ? "Hủy yêu cầu" : "Xóa"}</Button></div>
    </Modal>
  </div>;
}
