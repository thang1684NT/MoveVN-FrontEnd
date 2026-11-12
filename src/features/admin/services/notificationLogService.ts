import i18n from "@/i18n";
import { apiClient } from "@/services/apiClient";
import type { ApiResponse } from "@/features/auth/types";
import type { PagedResult } from "@/features/admin/types";

function adminMessage(key: string) {
  return i18n.t(key, { ns: "admin" });
}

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
  emailAccountId: number | null;
  emailAccountCode: string | null;
  fromEmail: string | null;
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
  emailAccountId?: number;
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
    throw new Error(res.data.message || adminMessage("notificationLog.errors.emailLogs"));
  }
  return res.data.data;
}

export async function getEmailNotificationLogDetail(id: number): Promise<EmailNotificationLogDetail> {
  const res = await apiClient.get<ApiResponse<EmailNotificationLogDetail>>(
    `/api/admin/notification-logs/emails/${id}`,
  );
  if (!res.data.status || !res.data.data) {
    throw new Error(res.data.message || adminMessage("notificationLog.errors.emailDetail"));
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
    throw new Error(res.data.message || adminMessage("notificationLog.errors.pinVerify"));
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
    throw new Error(res.data.message || adminMessage("notificationLog.errors.inAppLogs"));
  }
  return res.data.data;
}
