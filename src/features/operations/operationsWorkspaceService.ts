import type { ApiResponse } from "@/features/auth/types";
import { apiClient } from "@/services/apiClient";
import { endpoints } from "@/services/endpoints";

export type QueueKind = "support" | "vehicles" | "documents" | "licenses" | "identity" | "bookings" | "disputes" | "violations" | "withdrawals";
export type QueueScope = "all" | "mine" | "unassigned";

export type OperationsTask = {
  id: number;
  reference: string;
  status: string;
  createdAt: string;
  priority: string;
  dueAt: string | null;
  dueState: "overdue" | "dueSoon" | null;
  externalId?: string | null;
};

export type OperationsQueue = { kind: QueueKind; count: number; items: OperationsTask[]; trend: { date: string; count: number }[] };
export type OperationsActivity = {
  kind: QueueKind;
  id: number;
  reference: string;
  action: "created" | "updated" | "status";
  status: string | null;
  at: string;
  externalId?: string | null;
};

export type OperationsWorkspace = {
  asOf: string;
  overdueTickets: number;
  todayBookings: number;
  queues: OperationsQueue[];
  activity: OperationsActivity[];
  bookingTrend: { date: string; count: number }[];
  overdueTrend: { date: string; count: number }[];
  bookingStatuses: { status: string; count: number }[];
  revenueTrend: { date: string; revenue: number }[] | null;
};

export async function getOperationsWorkspace(scope: QueueScope, signal: AbortSignal) {
  const response = await apiClient.get<ApiResponse<OperationsWorkspace>>(endpoints.admin.dashboardWorkspace, { params: { scope }, signal });
  if (!response.data.data) throw new Error("Missing operations workspace");
  return response.data.data;
}
