import { apiClient } from "@/services/apiClient";
import type { ApiResponse } from "@/features/auth/types";
import type { PagedResult } from "@/features/admin/types";

export interface EmailNotificationLog {
  id: number;
  emailType: string;
  recipientEmail: string;
  recipientName: string | null;
  subject: string;
  status: string;
  attemptCount: number;
  maxAttempts: number;
  hasContent: boolean;
  lastError: string | null;
  createdAt: string;
  sentAt: string | null;
}

export interface EmailNotificationLogDetail extends EmailNotificationLog {
  contentPreview: string | null;
  updatedAt: string;
  nextAttemptAt: string;
  processingStartedAt: string | null;
}

export interface InAppNotificationLog {
  id: number;
  userId: number;
  recipientName: string;
  recipientEmail: string;
  type: string;
  title: string;
  body: string;
  channel: string;
  isRead: boolean;
  readAt: string | null;
  sentAt: string | null;
  createdAt: string;
}

export interface NotificationLogFilters {
  keyword?: string;
  fromDate?: string;
  toDate?: string;
  page: number;
  pageSize: number;
}

export interface EmailNotificationLogFilters extends NotificationLogFilters {
  status?: string;
  emailType?: string;
}

export interface InAppNotificationLogFilters extends NotificationLogFilters {
  type?: string;
  channel?: string;
  isRead?: boolean;
}

export async function getEmailNotificationLogs(
  params: EmailNotificationLogFilters,
): Promise<PagedResult<EmailNotificationLog>> {
  const res = await apiClient.get<ApiResponse<PagedResult<EmailNotificationLog>>>(
    "/api/admin/notification-logs/emails",
    { params },
  );
  if (!res.data.status || !res.data.data) {
    throw new Error(res.data.message || "Không tải được nhật ký email.");
  }
  return res.data.data;
}

export async function getEmailNotificationLogDetail(id: number): Promise<EmailNotificationLogDetail> {
  const res = await apiClient.get<ApiResponse<EmailNotificationLogDetail>>(
    `/api/admin/notification-logs/emails/${id}`,
  );
  if (!res.data.status || !res.data.data) {
    throw new Error(res.data.message || "Không tải được chi tiết email.");
  }
  return res.data.data;
}

export async function revealEmailNotificationContent(
  id: number,
  pinCode: string,
): Promise<EmailNotificationLogDetail> {
  const res = await apiClient.post<ApiResponse<EmailNotificationLogDetail>>(
    `/api/admin/notification-logs/emails/${id}/content`,
    { pinCode },
  );
  if (!res.data.status || !res.data.data) {
    throw new Error(res.data.message || "Không xác thực được mã PIN.");
  }
  return res.data.data;
}

export async function getInAppNotificationLogs(
  params: InAppNotificationLogFilters,
): Promise<PagedResult<InAppNotificationLog>> {
  const res = await apiClient.get<ApiResponse<PagedResult<InAppNotificationLog>>>(
    "/api/admin/notification-logs/in-app",
    { params },
  );
  if (!res.data.status || !res.data.data) {
    throw new Error(res.data.message || "Không tải được nhật ký thông báo in-app.");
  }
  return res.data.data;
}
