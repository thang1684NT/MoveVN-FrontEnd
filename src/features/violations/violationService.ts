import axios from "axios";
import { apiClient } from "@/services/apiClient";
import type { ApiResponse } from "@/features/auth/types";

export type TargetType = "User" | "Vehicle" | "Booking";
export type ViolationStatus = "Open" | "InReview" | "Resolved" | "Rejected";
export type ViolationReason = { code: string; label: string; targetTypes: TargetType[] };
export type ViolationItem = { id: string; targetType: TargetType; targetId: number; targetLabel: string;
  reason: string; status: ViolationStatus; assignedTo: number | null; assigneeName: string | null; createdAt: string; updatedAt: string };
export type ViolationDetail = ViolationItem & { reporterId: number; reporterName: string | null; targetSnapshot: string | null;
  description: string; evidenceUrls: string[]; decision: string | null; resolution: string | null; closedAt: string | null;
  version: string; allowedActions: string[]; history: { id: number; action: string; note: string; internal: boolean; actorName: string; createdAt: string }[] };
export type ViolationPage = { items: ViolationItem[]; totalCount: number; page: number; pageSize: number; totalPages: number };
const base = "/api/violation-reports";
export const targetLabels: Record<TargetType, string> = { User: "Tài khoản", Vehicle: "Xe", Booking: "Booking" };
export const statusLabels: Record<ViolationStatus, string> = { Open: "Chờ tiếp nhận", InReview: "Đang xác minh", Resolved: "Xác nhận vi phạm", Rejected: "Không đủ căn cứ" };
export const actionLabels: Record<string, string> = { Claim: "Nhận xử lý", Takeover: "Tiếp quản hồ sơ", Release: "Trả về hàng đợi", Reopen: "Mở lại xác minh",
  Note: "Thêm ghi chú nội bộ", Reject: "Không đủ căn cứ vi phạm", ConfirmViolation: "Xác nhận vi phạm, ghi nhận kết luận", HideVehicle: "Xác nhận vi phạm và ẩn xe",
  WarnUser: "Xác nhận vi phạm và cảnh báo", SuspendAccount: "Xác nhận vi phạm và khóa tài khoản", Submitted: "Gửi báo cáo", InternalNote: "Ghi chú nội bộ",
  VehicleHidden: "Đã ẩn tin xe", AccountSuspended: "Đã khóa tài khoản", LiftVehicleRestriction: "Gỡ hạn chế đăng xe sau xác minh" };
export const violationError = (e: unknown, networkMessage = "Không kết nối được máy chủ. Vui lòng thử lại.", genericMessage = "Không thực hiện được thao tác. Vui lòng thử lại.") => axios.isAxiosError(e)
  ? String(e.response?.data?.message || networkMessage) : genericMessage;
export async function reasons(signal?: AbortSignal) { return (await apiClient.get<ApiResponse<ViolationReason[]>>(`${base}/reasons`, { signal })).data.data!; }
export async function listViolations(staff: boolean, params: Record<string, string | number | boolean>, signal?: AbortSignal) {
  return (await apiClient.get<ApiResponse<ViolationPage>>(`${base}/${staff ? "queue" : "my"}`, { params, signal })).data.data!;
}
export async function getViolation(id: string, signal?: AbortSignal) { return (await apiClient.get<ApiResponse<ViolationDetail>>(`${base}/${id}`, { signal })).data.data!; }
export async function createViolation(data: { targetType: TargetType; targetId: number; reason: string; description: string; evidenceUrls: string[] }) {
  return (await apiClient.post<ApiResponse<ViolationDetail>>(base, data)).data.data!;
}
export async function changeViolation(id: string, data: { version: string; action: string; note: string; resolution: string }) {
  return (await apiClient.post<ApiResponse<ViolationDetail>>(`${base}/${id}/actions`, data)).data.data!;
}
export async function uploadEvidence(file: File) {
  const data = new FormData(); data.append("file", file);
  return (await apiClient.post<ApiResponse<{ url: string }>>(`${base}/evidence`, data)).data.data!.url;
}
export function safeEvidence(url: string) { try { const parsed = new URL(url); return parsed.protocol === "https:" && !parsed.username && !parsed.password; } catch { return false; } }
export const fieldClass = "mt-2 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-text-primary shadow-sm transition placeholder:text-text-muted focus:border-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-500/10 disabled:opacity-60 dark:border-ui-border dark:bg-surface-base dark:text-text-primary";
export const panelClass = "rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm shadow-slate-950/[0.02] sm:p-6 dark:border-ui-border dark:bg-surface-elevated";
