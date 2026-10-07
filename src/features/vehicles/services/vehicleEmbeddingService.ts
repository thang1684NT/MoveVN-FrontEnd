import { apiClient } from "@/services/apiClient";
import { endpoints } from "@/services/endpoints";
import type { ApiResponse } from "@/features/auth/types";

export type VehicleReindexResult = {
  ok: boolean;
  vehicle_id: number;
  embedding_model: string;
  content_hash: string | null;
  message: string;
};

export type VehicleBatchReindexResult = {
  total: number;
  indexed: number;
  failed: number;
  items: VehicleReindexResult[];
};

export async function reindexVehicle(vehicleId: number): Promise<VehicleReindexResult> {
  const response = await apiClient.post<ApiResponse<VehicleReindexResult>>(
    endpoints.admin.reindexVehicle(vehicleId),
  );
  if (!response.data.data) throw new Error("Không nhận được kết quả cập nhật embedding.");
  return response.data.data;
}

export async function reindexVehicles(vehicleIds: number[]): Promise<VehicleBatchReindexResult> {
  const response = await apiClient.post<ApiResponse<VehicleBatchReindexResult>>(
    endpoints.admin.reindexVehicles,
    { vehicle_ids: vehicleIds, limit: vehicleIds.length },
  );
  if (!response.data.data) throw new Error("Không nhận được kết quả cập nhật embedding.");
  return response.data.data;
}
