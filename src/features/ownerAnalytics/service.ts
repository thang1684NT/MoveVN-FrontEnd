import i18n from "@/i18n";
import { apiClient } from "@/services/apiClient";
import type { ApiResponse } from "@/features/auth/types";
import type { AnalyticsFilters, OwnerAnalytics, OwnerAnalyticsBreakdown, OwnerAnalyticsBreakdownFilters } from "./types";

export async function getOwnerAnalytics(filters: AnalyticsFilters, signal?: AbortSignal, system = false) {
  const response = await apiClient.get<ApiResponse<OwnerAnalytics>>(system ? "/api/admin/vehicle-analytics" : "/api/owner/analytics", { params: filters, signal });
  if (!response.data.status || !response.data.data) throw new Error(response.data.message || i18n.t("analytics.errors.loadFailed", { ns: "owner" }));
  return response.data.data;
}
export async function getOwnerWorkbook(filters: AnalyticsFilters, system = false) {
  const response = await apiClient.get<ArrayBuffer>(system ? "/api/admin/vehicle-analytics/export" : "/api/owner/analytics/export", { params: filters, responseType: "arraybuffer", timeout: 60000 });
  const bytes = new Uint8Array(response.data);
  if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) throw new Error(i18n.t("analytics.errors.invalidExport", { ns: "owner" }));
  return response.data;
}

export async function getOwnerAnalyticsBreakdown(filters: OwnerAnalyticsBreakdownFilters, signal: AbortSignal) {
  const response = await apiClient.get<ApiResponse<OwnerAnalyticsBreakdown>>("/api/owner/analytics/breakdown", { params: filters, signal });
  if (!response.data.status || !response.data.data?.[filters.section]) {
    throw new Error(response.data.message || i18n.t("analytics.errors.loadFailed", { ns: "owner" }));
  }
  return response.data.data;
}
