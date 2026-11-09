import i18n from "@/i18n";
import { apiClient } from "@/services/apiClient";
import type { ApiResponse } from "@/features/auth/types";
import type { QualityPage, QualityQuery, QualityQueueItem, QualityReport, SlaPolicy, StaffOption, SupportFeedback, TicketQuality } from "./types";

const root = "/api/support-quality";
async function read<T>(path: string, params?: QualityQuery, signal?: AbortSignal): Promise<T> {
  const response = await apiClient.get<ApiResponse<T>>(root + path, { params, signal });
  if (response.data.data == null) throw new Error(i18n.t("ticketQuality.serverDataMissing", { ns: "support", defaultValue: "Máy chủ chưa trả dữ liệu chất lượng hỗ trợ." }));
  return response.data.data;
}
export const getQualityQueue = (params: QualityQuery, signal?: AbortSignal) => read<QualityPage<QualityQueueItem>>("/queue", params, signal);
export const getQualityReport = (params: QualityQuery, signal?: AbortSignal) => read<QualityReport>("/report", params, signal);
export const getQualityStaff = (signal?: AbortSignal) => read<StaffOption[]>("/staff", undefined, signal);
export const getSlaPolicies = (signal?: AbortSignal) => read<SlaPolicy[]>("/policies", undefined, signal);
export const getTicketQuality = (id: number, signal?: AbortSignal) => read<TicketQuality>(`/tickets/${id}`, undefined, signal);
export async function saveSlaPolicy(policy: SlaPolicy) {
  const response = await apiClient.put<ApiResponse<SlaPolicy>>(`${root}/policies/${policy.priority}`, {
    enabled: policy.enabled, responseMinutes: policy.responseMinutes, resolutionMinutes: policy.resolutionMinutes,
    warningMinutes: policy.warningMinutes, version: policy.version,
  });
  return response.data.data!;
}
export async function submitTicketFeedback(id: number, rating: number, comment: string) {
  const response = await apiClient.post<ApiResponse<SupportFeedback>>(`${root}/tickets/${id}/feedback`, { rating, comment });
  return response.data.data!;
}
