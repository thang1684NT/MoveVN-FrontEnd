import { apiClient } from "@/services/apiClient";
import { endpoints } from "@/services/endpoints";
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

export async function getContractContent(contractId: number): Promise<ContractContent> {
  const res = await apiClient.get<ApiResponse<ContractContent>>(endpoints.contracts.byId(contractId));
  return res.data.data!;
}

export async function downloadContractPdf(contractId: number, otp?: string): Promise<void> {
  const url = endpoints.contracts.pdf(contractId);
  const res = otp
    ? await apiClient.post<Blob>(url, { otp }, { responseType: "blob" })
    : await apiClient.get<Blob>(url, { responseType: "blob" });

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