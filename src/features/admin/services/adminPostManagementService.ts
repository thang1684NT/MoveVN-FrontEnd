import { apiClient } from "@/services/apiClient";
import { endpoints } from "@/services/endpoints";
import type { ApiResponse } from "@/features/auth/types";
import type {
  AdminPostStatsResponse,
  AdminOwnerListItem,
  AdminOwnerVehicleListItem,
  CreateAdminVehicleRequest,
  UpdateAdminVehicleRequest,
  AdminVehicleOcrPreviewResponse,
  PagedResult,
} from "@/features/admin/types";
import type { VehicleResponse } from "@/features/vehicles/types";

export async function getPostStats(role: "Admin" | "Staff", params: { days: number; vehicleType?: string }, signal: AbortSignal) {
  const endpoint = role === "Admin" ? endpoints.admin.postStats : endpoints.staff.postStats;
  const res = await apiClient.get<ApiResponse<AdminPostStatsResponse>>(endpoint, { params, signal });
  if (!res.data.data) throw new Error("Missing vehicle post statistics");
  return res.data.data;
}

export async function previewAdminVehicleOcr(formData: FormData) {
  const res = await apiClient.post<ApiResponse<AdminVehicleOcrPreviewResponse>>(
    endpoints.admin.postOcrPreview,
    formData,
    { headers: { "Content-Type": "multipart/form-data" } }
  );
  return res.data.data;
}

export async function createAdminVehicle(request: CreateAdminVehicleRequest) {
  const res = await apiClient.post<ApiResponse<unknown>>(endpoints.admin.postCreateVehicle, request);
  return res.data;
}

export async function getAdminOwnersWithVehicles(params: { keyword?: string; page?: number; pageSize?: number }) {
  const res = await apiClient.get<ApiResponse<PagedResult<AdminOwnerListItem>>>(endpoints.admin.postOwners, { params });
  return res.data.data ?? { items: [], totalCount: 0, page: 1, pageSize: 10, totalPages: 0 };
}

export async function getAdminOwnerVehicles(ownerId: number, params: { vehicleType?: string; page?: number; pageSize?: number }) {
  const res = await apiClient.get<ApiResponse<PagedResult<AdminOwnerVehicleListItem>>>(
    endpoints.admin.postOwnerVehicles(ownerId),
    { params }
  );
  return res.data.data ?? { items: [], totalCount: 0, page: 1, pageSize: 10, totalPages: 0 };
}

export async function getAdminVehicleDetail(vehicleId: number) {
  const res = await apiClient.get<ApiResponse<VehicleResponse>>(endpoints.admin.postVehicleDetail(vehicleId));
  return res.data.data;
}

export async function updateAdminVehicle(vehicleId: number, request: UpdateAdminVehicleRequest) {
  const res = await apiClient.put<ApiResponse<VehicleResponse>>(endpoints.admin.postUpdateVehicle(vehicleId), request);
  return res.data;
}

export async function uploadAdminVehicleDocument(file: File) {
  const form = new FormData();
  form.append("file", file);
  const res = await apiClient.post<ApiResponse<{ ticket: string }>>("/api/admin/posts/documents", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  if (!res.data.data?.ticket) throw new Error("Missing document upload ticket");
  return res.data.data.ticket;
}
