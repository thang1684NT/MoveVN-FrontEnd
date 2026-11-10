import i18n from "@/i18n";
import { apiClient } from "@/services/apiClient";
import { AxiosError } from "axios";
import type { ApiResponse } from "@/features/auth/types";
import type { ReportCatalog, ReportForm, ReportJob, ReportJobs, ReportJobStatus, ReportSchedule, ReportTemplate, ScheduleForm } from "./types";

const path = "/api/reports/center";
function unwrap<T>(response: ApiResponse<T>) {
  if (!response.status || response.data === null || response.data === undefined) throw new Error(response.message || i18n.t("reportUtils.serviceLoadError", { ns: "reporting" }));
  return response.data;
}
export const getReportCatalog = async (signal?: AbortSignal) => unwrap((await apiClient.get<ApiResponse<ReportCatalog>>(`${path}/catalog`, { signal })).data);
export const getReportTemplates = async (signal?: AbortSignal) => unwrap((await apiClient.get<ApiResponse<ReportTemplate[]>>(`${path}/templates`, { signal })).data);
export const getReportSchedules = async (signal?: AbortSignal) => unwrap((await apiClient.get<ApiResponse<ReportSchedule[]>>(`${path}/schedules`, { signal })).data);
export const getReportJobs = async (page: number, status: ReportJobStatus | "", signal?: AbortSignal) =>
  unwrap((await apiClient.get<ApiResponse<ReportJobs>>(`${path}/jobs`, { params: { page, pageSize: 10, status: status || undefined }, signal })).data);
export async function saveReportTemplate(form: ReportForm, id?: string) {
  const response = id ? await apiClient.put<ApiResponse<ReportTemplate>>(`${path}/templates/${id}`, form)
    : await apiClient.post<ApiResponse<ReportTemplate>>(`${path}/templates`, form);
  return unwrap(response.data);
}
export const deleteReportTemplate = async (id: string) => { await apiClient.delete(`${path}/templates/${id}`); };
export const createReportExport = async (form: ReportForm) => unwrap((await apiClient.post<ApiResponse<ReportJob>>(`${path}/jobs`, form)).data);
export const retryReportExport = async (id: string) => unwrap((await apiClient.post<ApiResponse<ReportJob>>(`${path}/jobs/${id}/retry`)).data);
export const cancelReportExport = async (id: string) => { await apiClient.post(`${path}/jobs/${id}/cancel`); };
export async function saveReportSchedule(form: ScheduleForm, id?: string) {
  const response = id ? await apiClient.put<ApiResponse<ReportSchedule>>(`${path}/schedules/${id}`, form)
    : await apiClient.post<ApiResponse<ReportSchedule>>(`${path}/schedules`, form);
  return unwrap(response.data);
}
export const deleteReportSchedule = async (id: string) => { await apiClient.delete(`${path}/schedules/${id}`); };
export async function downloadReportFile(job: ReportJob) {
  let response;
  try { response = await apiClient.get<Blob>(`${path}/jobs/${job.id}/download`, { responseType: "blob" }); }
  catch (error) {
    const data = (error as { response?: { data?: unknown } }).response?.data;
    if (data instanceof Blob) {
      let message: string | undefined;
      try { message = (JSON.parse(await data.text()) as { message?: string }).message; } catch { /* Non-JSON server response: use the original error. */ }
      if (message && error instanceof AxiosError && error.response) error.response.data = { message };
    }
    throw error;
  }
  const url = URL.createObjectURL(response.data);
  const link = document.createElement("a");
  link.href = url; link.download = job.fileName || "movevn-report.xlsx";
  document.body.appendChild(link); link.click(); link.remove();
  // Keep the object URL alive briefly for browsers that begin downloads asynchronously.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
