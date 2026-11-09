import i18n from "@/i18n";
import { apiClient } from "@/services/apiClient";
import type { ApiResponse } from "@/features/auth/types";
import type { CalendarFilters, FleetCalendar } from "./calendarModel";

export async function getFleetCalendar(filters: CalendarFilters, signal?: AbortSignal) {
  const response = await apiClient.get<ApiResponse<FleetCalendar>>("/api/owner/calendar", { params: filters, signal });
  if (!response.data.status || !response.data.data) throw new Error(i18n.t("calendar.errors.fetch", { ns: "owner", defaultValue: "Chưa tải được lịch đội xe." }));
  return response.data.data;
}
