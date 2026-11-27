import { apiClient } from "@/services/apiClient";
import type { ApiResponse } from "@/features/auth/types";
import type {
  PromotionManagementFilter, PromotionManagementResponse, PromotionPage, PromotionReportFilter,
  PromotionReportOwner, PromotionReportResponse, PromotionReportUsage, UsageCategory,
} from "../types/reports";

async function read<T>(path: string, params: object, signal?: AbortSignal): Promise<T> {
  const { data } = await apiClient.get<ApiResponse<T>>(`/api/promotions/${path}`, { params, signal });
  if (!data.status || data.data == null) throw new Error(data.message || "Promotion report unavailable");
  return data.data;
}
export const getPromotionManagement = (filter: PromotionManagementFilter, signal?: AbortSignal) =>
  read<PromotionManagementResponse>("management", filter, signal);
export const getPromotionReport = (filter: PromotionReportFilter, id?: number, signal?: AbortSignal) =>
  read<PromotionReportResponse>(id ? `${id}/report` : "report", filter, signal);
export const getPromotionReportUsages = (id: number, page = 1, category?: UsageCategory | "", signal?: AbortSignal) =>
  read<PromotionPage<PromotionReportUsage>>(`${id}/report/usages`, { page, pageSize: 20, category: category || undefined }, signal);
export const getPromotionReportOwners = (id: number, page = 1, signal?: AbortSignal) =>
  read<PromotionPage<PromotionReportOwner>>(`${id}/report/owners`, { page, pageSize: 20 }, signal);
