import { apiClient } from "@/services/apiClient";
import { endpoints } from "@/services/endpoints";
import { AxiosError } from "axios";
import i18n from "@/i18n";
import type { ApiResponse } from "@/features/auth/types";
import type { ContractContent, ContractItem } from "./types";

export async function getContractsByBooking(bookingId: number): Promise<ContractItem[]> {
  const res = await apiClient.get<ApiResponse<ContractItem[]>>(endpoints.contracts.byBooking(bookingId));
  return res.data.data ?? [];
}

export async function createContract(bookingId: number): Promise<ContractItem> {
  const res = await apiClient.post<ApiResponse<ContractItem>>(endpoints.contracts.base, { bookingId });
  return res.data.data!;
}

export async function sendForSigning(contractId: number): Promise<void> {
  await apiClient.post<ApiResponse<object>>(endpoints.contracts.sendForSigning(contractId));
}

export async function requestViewOtp(contractId: number): Promise<void> {
  await apiClient.post<ApiResponse<object>>(endpoints.contracts.requestViewOtp(contractId));
}

export async function verifyViewOtp(contractId: number, otp: string): Promise<ContractContent> {
  const res = await apiClient.post<ApiResponse<ContractContent>>(endpoints.contracts.verifyViewOtp(contractId), { otp });
  return res.data.data!;
}

export async function viewContractContent(contractId: number): Promise<ContractContent> {
  const res = await apiClient.post<ApiResponse<ContractContent>>(endpoints.contracts.viewByGrant(contractId));
  return res.data.data!;
}

export async function verifyViewPin(contractId: number, pinCode: string): Promise<ContractContent> {
  const res = await apiClient.post<ApiResponse<ContractContent>>(endpoints.contracts.verifyViewPin(contractId), { pinCode });
  return res.data.data!;
}

export interface ContractAuditLogItem {
  contractId: number;
  actorId?: number | null;
  actorName?: string | null;
  actorRole?: string | null;
  action: string;
  oldStatus?: string | null;
  newStatus?: string | null;
  note?: string | null;
  timestamp: string;
}

export async function getContractAudit(contractId: number): Promise<ContractAuditLogItem[]> {
  const res = await apiClient.get<ApiResponse<ContractAuditLogItem[]>>(endpoints.contracts.audit(contractId));
  return res.data.data ?? [];
}

export async function getContractContent(contractId: number): Promise<ContractContent> {
  const res = await apiClient.get<ApiResponse<ContractContent>>(endpoints.contracts.byId(contractId));
  return res.data.data!;
}

export async function downloadContractPdf(contractId: number, secret?: string, mode: "get" | "grant" | "otp" | "pin" = "get"): Promise<void> {
  let res;
  try {
    if (mode === "pin") {
      res = await apiClient.post<Blob>(endpoints.contracts.pdfByPin(contractId), { pinCode: secret }, { responseType: "blob" });
    } else if (mode === "otp" || secret) {
      res = await apiClient.post<Blob>(endpoints.contracts.pdf(contractId), { otp: secret }, { responseType: "blob" });
    } else if (mode === "grant") {
      res = await apiClient.post<Blob>(endpoints.contracts.pdfByGrant(contractId), undefined, { responseType: "blob" });
    } else {
      res = await apiClient.get<Blob>(endpoints.contracts.pdf(contractId), { responseType: "blob" });
    }
  } catch (err) {
    throw await decodeBlobApiError(err);
  }

  const contentType = String(res.headers?.["content-type"] ?? "application/pdf");
  const blob = new Blob([res.data as BlobPart], { type: contentType });

  let filename = `hop-dong-${contractId}.pdf`;
  const disposition = String(res.headers?.["content-disposition"] ?? "");
  const match = disposition ? /filename="?(.+?)"?;/.exec(disposition) ?? /filename="?([^"]+)"?$/.exec(disposition) : null;
  if (match?.[1]) {
    filename = decodeURIComponent(match[1].replace(/^["']|["']$/g, ""));
  }

  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(link.href);
}

export async function requestSignOtp(contractId: number): Promise<void> {
  await apiClient.post<ApiResponse<object>>(endpoints.contracts.requestSignOtp(contractId));
}

export async function verifySignOtp(contractId: number, otp: string): Promise<void> {
  await apiClient.post<ApiResponse<object>>(endpoints.contracts.verifySignOtp(contractId), { otp });
}

export async function extendContract(contractId: number, additionalDays: number): Promise<ContractItem> {
  const res = await apiClient.post<ApiResponse<ContractItem>>(endpoints.contracts.extend(contractId), { additionalDays });
  return res.data.data!;
}

export interface ExtensionRequestItem {
  id: number;
  bookingId: number;
  contractId: number;
  customerId: number;
  additionalDays: number;
  note?: string | null;
  status: "Pending" | "Approved" | "Rejected";
  rejectReason?: string | null;
  createdAt: string;
  respondedAt?: string | null;
  newContractId?: number | null;
}

export async function createExtensionRequest(bookingId: number, additionalDays: number, note?: string): Promise<ExtensionRequestItem> {
  const res = await apiClient.post<ApiResponse<ExtensionRequestItem>>(endpoints.extensionRequests.base, { bookingId, additionalDays, note });
  return res.data.data!;
}

export async function getExtensionRequests(bookingId: number): Promise<ExtensionRequestItem[]> {
  const res = await apiClient.get<ApiResponse<ExtensionRequestItem[]>>(endpoints.extensionRequests.byBooking(bookingId));
  return res.data.data ?? [];
}

export async function approveExtensionRequest(id: number): Promise<ExtensionRequestItem> {
  const res = await apiClient.post<ApiResponse<ExtensionRequestItem>>(endpoints.extensionRequests.approve(id));
  return res.data.data!;
}

export async function rejectExtensionRequest(id: number, reason: string): Promise<ExtensionRequestItem> {
  const res = await apiClient.post<ApiResponse<ExtensionRequestItem>>(endpoints.extensionRequests.reject(id), { reason });
  return res.data.data!;
}

async function decodeBlobApiError(error: unknown): Promise<unknown> {
  const axiosError = error as AxiosError;
  if (!axiosError?.response || !(axiosError.response.data instanceof Blob)) {
    return error;
  }
  const text = await axiosError.response.data.text();
  try {
    const payload = JSON.parse(text) as Partial<ApiResponse<unknown>>;
    const message =
      payload?.errors?.filter(Boolean).join(" ") ||
      payload?.message ||
      text ||
      i18n.t("error.downloadFailed", { ns: "contract" });
    return new AxiosError(message, axiosError.code, axiosError.config, axiosError.request, {
      ...axiosError.response,
      data: { message },
    });
  } catch {
    return error;
  }
}
