import { apiClient } from "@/services/apiClient";
import type { ApiResponse } from "@/features/auth/types";
import i18n from "@/i18n";
import type { BookingExplorerReport, ExplorerQuery, ReportFilters, StatisticalReport, UserExplorerReport, VehicleExplorerReport, VerificationExplorerReport } from "./types";

const reportPath = "/api/reports/statistics";
const serviceLoadError = () => i18n.t("reportUtils.serviceLoadError", { ns: "reporting" });

async function getExplorer<T>(path: string, params: ExplorerQuery, signal?: AbortSignal): Promise<T> {
  const response = await apiClient.get<ApiResponse<T>>(`${reportPath}/${path}`, { params, signal });
  if (!response.data.status || !response.data.data) throw new Error(response.data.message || serviceLoadError());
  return response.data.data;
}
export const getBookingExplorer = (query: ExplorerQuery, signal?: AbortSignal) => getExplorer<BookingExplorerReport>("bookings", query, signal);
export const getVehicleExplorer = (query: ExplorerQuery, signal?: AbortSignal) => getExplorer<VehicleExplorerReport>("vehicles", query, signal);
export const getUserExplorer = (query: ExplorerQuery, signal?: AbortSignal) => getExplorer<UserExplorerReport>("users", query, signal);
export const getVerificationExplorer = (query: ExplorerQuery, signal?: AbortSignal) => getExplorer<VerificationExplorerReport>("verification", query, signal);

export async function getStatisticalReport(filters: ReportFilters, signal?: AbortSignal) {
  const response = await apiClient.get<ApiResponse<StatisticalReport>>(reportPath, { params: filters, signal });
  if (!response.data.status || !response.data.data) throw new Error(response.data.message || serviceLoadError());
  return response.data.data;
}

export async function downloadStatisticalReport(filters: ReportFilters) {
  const response = await apiClient.get<Blob>(`${reportPath}/export`, { params: filters, responseType: "blob" });
  const url = URL.createObjectURL(response.data);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `movevn-report-${filters.fromDate}-${filters.toDate}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
