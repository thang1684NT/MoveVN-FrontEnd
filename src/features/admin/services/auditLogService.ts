import i18n from "@/i18n";
import { apiClient } from "@/services/apiClient";
import type { ApiResponse } from "@/features/auth/types";

export interface AuditLogItem {
  id: string;
  actorId?: number | null;
  actorName?: string | null;
  actorRole?: string | null;
  action: string;
  entityType: string;
  entityId?: number | null;
  oldValue?: string | null;
  newValue?: string | null;
  ipAddress?: string | null;
  createdAt: string;
  targetUrl?: string | null;
  correlationId?: string | null;
  source?: string | null;
  outcome?: string | null;
  userAgent?: string | null;
}

export interface AuditLogListRequest {
  entityType?: string;
  action?: string;
  from?: string;
  to?: string;
  page: number;
  pageSize: number;
}

export interface AuditLogListResponse {
  pendingAuditCount?: number;
  items: AuditLogItem[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export async function getAuditLogs(params: AuditLogListRequest): Promise<AuditLogListResponse> {
  const res = await apiClient.get<ApiResponse<AuditLogListResponse>>("/api/admin/audit-logs", { params });
  if (!res.data.status) throw new Error(res.data.message || i18n.t("auditLog.errors.loadLogs", { ns: "admin" }));
  return res.data.data!;
}
