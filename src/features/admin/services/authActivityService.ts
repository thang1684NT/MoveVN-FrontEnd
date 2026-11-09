import i18n from "@/i18n";
import { apiClient } from "@/services/apiClient";
import type { ApiResponse } from "@/features/auth/types";

export interface AuthActivityItem {
  id?: string | null;
  userId?: number | null;
  userName?: string | null;
  event: string;
  sessionId?: string | null;
  ipAddress?: string | null;
  deviceType?: string | null;
  timestamp: string;
}

export interface AuthActivityListRequest {
  event?: string;
  userId?: number;
  from?: string;
  to?: string;
  page: number;
  pageSize: number;
}

export interface AuthActivityListResponse {
  items: AuthActivityItem[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export const authEvents = [
  "LoginSucceeded", "LoginFailed", "GoogleLogin", "Logout", "RefreshTokenIssued",
  "RegisterRequested", "OtpVerified", "OtpFailed", "PasswordResetRequested",
  "PasswordResetCompleted", "PasswordChanged", "PasswordForceReset", "StaffCreated",
  "OwnerApplicationCreated", "OwnerApplicationBankUpdated", "OwnerApplicationSubmitted",
  "OwnerRoleAssigned", "OwnerApplicationApproved", "OwnerApplicationRejected",
  "OwnerApplicationMoreInfoRequested", "NationalIdSubmitted", "NationalIdVerified",
  "NationalIdNeedMoreInfo", "NationalIdRejected",
];

const dangerEvents = new Set(["LoginFailed", "OtpFailed", "PasswordForceReset", "NationalIdRejected", "OwnerApplicationRejected"]);
const successEvents = new Set(["LoginSucceeded", "GoogleLogin", "OtpVerified", "PasswordChanged", "PasswordResetCompleted"]);

export function formatAuthEvent(value?: string | null) {
  if (!value) return "—";
  return i18n.t(`admin:authActivity.events.${value}`, { defaultValue: value });
}

export function authEventTone(value?: string | null) {
  if (value && dangerEvents.has(value)) return "bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300";
  if (value && successEvents.has(value)) return "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300";
  return "bg-slate-200 text-text-secondary dark:bg-white/10 dark:text-text-secondary";
}

export async function getAuthActivities(params: AuthActivityListRequest): Promise<AuthActivityListResponse> {
  const res = await apiClient.get<ApiResponse<AuthActivityListResponse>>("/api/admin/auth-activities", { params });
  if (!res.data.status) throw new Error(res.data.message || i18n.t("admin:authActivity.loadError"));
  return res.data.data!;
}
