import { apiClient } from "@/services/apiClient";
import i18n from "@/i18n";
import type { ApiResponse } from "@/features/auth/types";

export interface FinanceOverview {
  cancellationFeeRevenue: number;
  ownerEarnings: number;
  refundsPaid: number;
  cancellationCount: number;
  allHeldAmount: number;
  systemRevenue: number;
  heldAmount: number;
  heldCount: number;
  paidOutAmount: number;
  transactionCount: number;
  transactionVolume: number;
  releasedAmount: number;
  releasedCount: number;
  refundedAmount: number;
  refundedCount: number;
  pendingWithdrawalAmount: number;
  pendingWithdrawalCount: number;
  plannedPlatformFeeAmount: number;
  plannedOwnerAmount: number;
  reconciliationNote: string;
}

export type FinanceGranularity = "day" | "week" | "month" | "quarter" | "year";
export type FinanceDetailKind = "fees" | "held" | "payouts" | "transactions" | "cancellations" | "surcharges" | "owner-earnings" | "refunds";

export interface FinanceEntry {
  id: number;
  occurredAt: string;
  status: string;
  transactionType?: string | null;
  source?: string | null;
  bookingId?: number | null;
  bookingCode?: string | null;
  walletId?: number | null;
  withdrawalId?: number | null;
  userId?: number | null;
  userName?: string | null;
  ownerId?: number | null;
  ownerName?: string | null;
  customerId?: number | null;
  customerName?: string | null;
  amount: number;
  platformFee: number;
  ownerAmount: number;
  refundAmount: number;
  note?: string | null;
  /** Dòng held: trạng thái booking (Completed, InProgress, Returning...). */
  bookingStatus?: string | null;
  bookingEndDate?: string | null;
  /** Dòng held: mốc bắt đầu giữ 48h = CompletedAt ?? biên bản check-out. */
  escrowHoldBaseAt?: string | null;
  hasCheckOutReport?: boolean;
}

export interface FinanceDetails {
  kind: FinanceDetailKind;
  items: FinanceEntry[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalAmount: number;
  totalPlatformFee: number;
  totalOwnerAmount: number;
  totalRefundAmount: number;
  totalPaidAmount?: number;
  totalPendingAmount?: number;
  totalOutstandingAmount?: number;
}

export interface RevenuePoint {
  period: string;
  label: string;
  platformFeeRevenue: number;
  withdrawalsPaid: number;
  plannedPlatformFeeRevenue: number;
}

export interface RevenueReport {
  granularity: string;
  from: string;
  to: string;
  points: RevenuePoint[];
  totalPlatformFeeRevenue: number;
  totalWithdrawalsPaid: number;
}

export interface FinanceAlerts {
  platformWalletConfigured: boolean;
  platformWalletIssue?: string | null;
  completedMissingCheckoutCount: number;
  completedMissingCheckoutAmount: number;
  inProgressOverdueCount: number;
  inProgressOverdueAmount: number;
  returningStuckCount: number;
  returningStuckAmount: number;
  pendingPlatformFeeCount: number;
  messages: string[];
}

export interface FinanceDetailsBatch {
  items: FinanceEntry[];
  totalCount: number;
  truncated: boolean;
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

export async function getFinanceOverview(params?: { from: string; to: string }): Promise<FinanceOverview> {
  const res = await apiClient.get<ApiResponse<FinanceOverview>>(`${BASE_URL}/overview`, { params });
  if (!res.data.status) throw new Error(res.data.message || i18n.t("errors.overview", { ns: "finance" }));
  return res.data.data!;
}

export async function getRevenueReport(params: {
  from: string;
  to: string;
  granularity: FinanceGranularity;
}): Promise<RevenueReport> {
  const res = await apiClient.get<ApiResponse<RevenueReport>>(`${BASE_URL}/revenue`, { params });
  if (!res.data.status) throw new Error(res.data.message || i18n.t("errors.revenue", { ns: "finance" }));
  return res.data.data!;
}

export async function getFinanceDetails(params: {
  kind: FinanceDetailKind; from: string; to: string; page: number; pageSize: number;
  keyword?: string; transactionType?: string;
}): Promise<FinanceDetails> {
  const res = await apiClient.get<ApiResponse<FinanceDetails>>(`${BASE_URL}/details`, { params });
  if (!res.data.status) throw new Error(res.data.message || i18n.t("errors.details", { ns: "finance" }));
  return res.data.data!;
}

export async function getAllFinanceDetails(
  params: { kind: FinanceDetailKind; from: string; to: string; keyword?: string; transactionType?: string },
  maxPages = 5,
): Promise<FinanceDetailsBatch> {
  const first = await getFinanceDetails({ ...params, page: 1, pageSize: 100 });
  const items = [...first.items];
  const pages = Math.min(maxPages, Math.ceil(first.totalCount / 100));
  for (let page = 2; page <= pages; page += 1) {
    try {
      const next = await getFinanceDetails({ ...params, page, pageSize: 100 });
      items.push(...next.items);
    } catch {
      break;
    }
  }
  return { items, totalCount: first.totalCount, truncated: first.totalCount > items.length };
}

export async function getWithdrawalAuditLog(withdrawalId: number): Promise<WithdrawalAuditLogItem[]> {
  const res = await apiClient.get<ApiResponse<WithdrawalAuditLogItem[]>>(`${BASE_URL}/withdrawals/${withdrawalId}/audit`);
  if (!res.data.status) throw new Error(res.data.message || i18n.t("errors.audit", { ns: "finance" }));
  return res.data.data ?? [];
}

export async function getFinanceAlerts(): Promise<FinanceAlerts> {
  const res = await apiClient.get<ApiResponse<FinanceAlerts>>(`${BASE_URL}/alerts`);
  if (!res.data.status) throw new Error(res.data.message || i18n.t("errors.alerts", { ns: "finance" }));
  return res.data.data!;
}
