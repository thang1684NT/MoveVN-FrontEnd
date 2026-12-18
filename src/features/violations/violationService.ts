import axios from "axios";
import i18n from "@/i18n";
import { apiClient } from "@/services/apiClient";
import type { ApiResponse } from "@/features/auth/types";

const NS = "violations";

// Nhãn UI lấy từ namespace "violations".
const t = (key: string) => i18n.t(key, { ns: NS });
// Getter-based records so labels follow the active language at render time.
function translated<T extends string>(keys: Record<T, string>): Record<T, string> {
  const result = {} as Record<T, string>;
  (Object.entries(keys) as [T, string][]).forEach(([code, key]) => {
    Object.defineProperty(result, code, { get: () => t(key), enumerable: true });
  });
  return result;
}

export type TargetType = "User" | "Vehicle" | "Booking";
export type ViolationStatus = "Open" | "InReview" | "Resolved" | "Rejected";
export type ViolationReason = { code: string; label: string; targetTypes: TargetType[] };
export type VehicleAppeal = { status: "Pending" | "Accepted" | "Declined"; reason: string; evidenceUrls: string[]; requestedAt: string; resolution?: string | null };
export type VehicleRestriction = { reportId: string; version: string; restrictionReason: string | null; isHeld: boolean; appeal?: VehicleAppeal | null };
export type ChatViolationEvidence = { senderId: string; content: string | null; sentAt: string; attachmentCount: number };
export type ViolationItem = { id: string; targetType: TargetType; targetId: number; targetLabel: string;
  reason: string; status: ViolationStatus; assignedTo: number | null; assigneeName: string | null; createdAt: string; updatedAt: string; pendingAppeal?: boolean };
export type ViolationDetail = ViolationItem & { reporterId: number; reporterName: string | null; targetSnapshot: string | null;
  description: string; evidenceUrls: string[]; decision: string | null; resolution: string | null; closedAt: string | null;
  version: string; allowedActions: string[]; appeal?: VehicleAppeal | null; chatEvidence?: ChatViolationEvidence | null;
  history: { id: number; action: string; note: string; internal: boolean; actorName: string; createdAt: string }[] };
export type ViolationPage = { items: ViolationItem[]; totalCount: number; page: number; pageSize: number; totalPages: number };
const base = "/api/violation-reports";
export const targetLabels: Record<TargetType, string> = translated({ User: "target.User", Vehicle: "target.Vehicle", Booking: "target.Booking" });
export const statusLabels: Record<ViolationStatus, string> = translated({ Open: "status.Open", InReview: "status.InReview", Resolved: "status.Resolved", Rejected: "status.Rejected" });
export const actionLabels: Record<string, string> = translated({ Claim: "action.Claim", Takeover: "action.Takeover", Release: "action.Release", Reopen: "action.Reopen",
  Note: "action.Note", Reject: "action.Reject", ConfirmViolation: "action.ConfirmViolation", HideVehicle: "action.HideVehicle",
  WarnUser: "action.WarnUser", SuspendAccount: "action.SuspendAccount", Submitted: "action.Submitted", InternalNote: "action.InternalNote",
  VehicleHidden: "action.VehicleHidden", AccountSuspended: "action.AccountSuspended", LiftVehicleRestriction: "action.LiftVehicleRestriction" });
export const violationError = (e: unknown, networkMessage = t("errors.network"), genericMessage = t("errors.generic")) => axios.isAxiosError(e)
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
export async function reportChatMessage(data: { roomId: string; messageId: string; reason: string; description: string }) {
  return (await apiClient.post<ApiResponse<ViolationDetail>>(`${base}/chat-message`, data)).data.data!;
}
export async function getVehicleRestriction(vehicleId: number, signal?: AbortSignal) {
  return (await apiClient.get<ApiResponse<VehicleRestriction | null>>(`${base}/vehicles/${vehicleId}/restriction`, { signal })).data.data ?? null;
}
export async function submitVehicleAppeal(vehicleId: number, data: { version: string; reason: string; evidenceUrls: string[] }) {
  return (await apiClient.post<ApiResponse<VehicleRestriction>>(`${base}/vehicles/${vehicleId}/appeal`, data)).data.data!;
}
export function getChatEvidenceImage(reportId: string, index: number, signal: AbortSignal) {
  return apiClient.get<Blob>(`${base}/${reportId}/chat-evidence/${index}`, { responseType: "blob", signal });
}
export const fieldClass = "mt-2 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-text-primary shadow-sm transition placeholder:text-text-muted focus:border-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-500/10 disabled:opacity-60 dark:border-ui-border dark:bg-surface-base dark:text-text-primary";
export const panelClass = "rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm shadow-slate-950/[0.02] sm:p-6 dark:border-ui-border dark:bg-surface-elevated";
