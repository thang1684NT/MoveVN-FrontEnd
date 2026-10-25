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

export const authEventLabels: Record<string, string> = {
  LoginSucceeded: "Đăng nhập thành công",
  LoginFailed: "Đăng nhập thất bại",
  GoogleLogin: "Đăng nhập Google",
  Logout: "Đăng xuất",
  RefreshTokenIssued: "Cấp lại phiên đăng nhập",
  RegisterRequested: "Yêu cầu đăng ký",
  OtpVerified: "Xác minh OTP",
  OtpFailed: "Nhập sai OTP",
  PasswordResetRequested: "Yêu cầu đặt lại mật khẩu",
  PasswordResetCompleted: "Đặt lại mật khẩu xong",
  PasswordChanged: "Đổi mật khẩu",
  PasswordForceReset: "Bị bắt buộc đặt lại mật khẩu",
  StaffCreated: "Tạo tài khoản nhân viên",
  OwnerApplicationCreated: "Tạo hồ sơ chủ xe",
  OwnerApplicationBankUpdated: "Cập nhật ngân hàng hồ sơ chủ xe",
  OwnerApplicationSubmitted: "Nộp hồ sơ chủ xe",
  OwnerRoleAssigned: "Gán quyền chủ xe",
  OwnerApplicationApproved: "Duyệt hồ sơ chủ xe",
  OwnerApplicationRejected: "Từ chối hồ sơ chủ xe",
  OwnerApplicationMoreInfoRequested: "Yêu cầu bổ sung hồ sơ chủ xe",
  NationalIdSubmitted: "Nộp CCCD",
  NationalIdVerified: "Duyệt CCCD",
  NationalIdNeedMoreInfo: "Yêu cầu bổ sung CCCD",
  NationalIdRejected: "Từ chối CCCD",
};

const dangerEvents = new Set(["LoginFailed", "OtpFailed", "PasswordForceReset", "NationalIdRejected", "OwnerApplicationRejected"]);
const successEvents = new Set(["LoginSucceeded", "GoogleLogin", "OtpVerified", "PasswordChanged", "PasswordResetCompleted"]);

export function formatAuthEvent(value?: string | null) {
  if (!value) return "—";
  return authEventLabels[value] ?? value;
}

export function authEventTone(value?: string | null) {
  if (value && dangerEvents.has(value)) return "bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300";
  if (value && successEvents.has(value)) return "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300";
  return "bg-slate-200 text-text-secondary dark:bg-white/10 dark:text-text-secondary";
}

export async function getAuthActivities(params: AuthActivityListRequest): Promise<AuthActivityListResponse> {
  const res = await apiClient.get<ApiResponse<AuthActivityListResponse>>("/api/admin/auth-activities", { params });
  if (!res.data.status) throw new Error(res.data.message || "Không tải được nhật ký đăng nhập.");
  return res.data.data!;
}
