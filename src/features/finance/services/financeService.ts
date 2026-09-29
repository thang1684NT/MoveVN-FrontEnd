import { apiClient } from "@/services/apiClient";
import type { ApiResponse } from "@/features/auth/types";

export interface FinanceOverview {
  systemRevenue: number;
  heldAmount: number;
  heldCount: number;
  paidOutAmount: number;
  transactionCount: number;
  transactionVolume: number;
}

export interface RevenuePoint {
  period: string;
  label: string;
  platformFeeRevenue: number;
  withdrawalsPaid: number;
}

export interface RevenueReport {
  granularity: string;
  from: string;
  to: string;
  points: RevenuePoint[];
  totalPlatformFeeRevenue: number;
  totalWithdrawalsPaid: number;
}

export interface WithdrawalAuditLogItem {
  withdrawalId: number;
  actorId: number;
  actorName: string;
  actorRole: string;
  action: string;
  oldStatus?: string | null;
  newStatus?: string | null;
  note?: string | null;
  timestamp: string;
}

const BASE_URL = "/api/admin/finance";

export async function getFinanceOverview(): Promise<FinanceOverview> {
  const res = await apiClient.get<ApiResponse<FinanceOverview>>(`${BASE_URL}/overview`);
  if (!res.data.status) throw new Error(res.data.message || "Không tải được tổng quan tài chính.");
  return res.data.data!;
}

export async function getRevenueReport(params: {
  from: string;
  to: string;
  granularity: "day" | "week" | "month";
}): Promise<RevenueReport> {
  const res = await apiClient.get<ApiResponse<RevenueReport>>(`${BASE_URL}/revenue`, { params });
  if (!res.data.status) throw new Error(res.data.message || "Không tải được báo cáo doanh thu.");
  return res.data.data!;
}

export async function getWithdrawalAuditLog(withdrawalId: number): Promise<WithdrawalAuditLogItem[]> {
  const res = await apiClient.get<ApiResponse<WithdrawalAuditLogItem[]>>(`${BASE_URL}/withdrawals/${withdrawalId}/audit`);
  if (!res.data.status) throw new Error(res.data.message || "Không tải được lịch sử xử lý.");
  return res.data.data ?? [];
}
