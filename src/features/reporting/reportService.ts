import { apiClient } from "@/services/apiClient";
import type { ApiResponse } from "@/features/auth/types";
import type { ReportFilters, StatisticalReport } from "./types";

const reportPath = "/api/reports/statistics";

export async function getStatisticalReport(filters: ReportFilters, signal?: AbortSignal) {
  const response = await apiClient.get<ApiResponse<StatisticalReport>>(reportPath, { params: filters, signal });
  if (!response.data.status || !response.data.data) throw new Error(response.data.message || "Không thể tải báo cáo.");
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
