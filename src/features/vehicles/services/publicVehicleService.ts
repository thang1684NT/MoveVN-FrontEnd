import { bareApiClient } from "@/services/apiClient";
import { endpoints } from "@/services/endpoints";
import type { ApiResponse } from "@/features/auth/types";
import type { PagedResult } from "@/features/admin/types";
import type {
  PricingQuoteResponse,
  PublicVehicleAiSearchRequest,
  PublicVehicleAiSearchResponse,
  VehicleAvailabilityResponse,
  VehicleImageResponse,
  VehicleListItemResponse,
  VehicleResponse,
} from "@/features/vehicles/types";

export async function getPublicVehicles(params: Record<string, string | number | boolean | undefined>, signal?: AbortSignal) {
  const res = await bareApiClient.get<ApiResponse<PagedResult<VehicleListItemResponse>>>(endpoints.publicVehicles.list, { params, signal });
  return res.data.data ?? { items: [], totalCount: 0, page: 1, pageSize: 12, totalPages: 0 };
}

export async function getPublicMapVehicles(params: Record<string, string | number | boolean | undefined>, signal?: AbortSignal) {
  const res = await bareApiClient.get<ApiResponse<PagedResult<VehicleListItemResponse>>>(endpoints.publicVehicles.map, { params, signal });
  return res.data.data ?? { items: [], totalCount: 0, page: 1, pageSize: 300, totalPages: 0 };
}

export async function aiFilterSearchPublicVehicles(request: PublicVehicleAiSearchRequest, signal?: AbortSignal) {
  const res = await bareApiClient.post<ApiResponse<PublicVehicleAiSearchResponse>>(
    endpoints.publicVehicles.aiFilterSearch,
    request,
    { signal },
  );
  return res.data.data;
}

export async function aiFilterMapPublicVehicles(request: PublicVehicleAiSearchRequest, signal?: AbortSignal) {
  const res = await bareApiClient.post<ApiResponse<PublicVehicleAiSearchResponse>>(
    endpoints.publicVehicles.aiFilterMap,
    request,
    { signal },
  );
  return res.data.data;
}

export async function getVehicleAvailability(id: number) {
  const res = await bareApiClient.get<ApiResponse<VehicleAvailabilityResponse>>(endpoints.publicVehicles.availability(id));
  return res.data.data;
}

export async function getPublicVehicleById(id: number) {
  const res = await bareApiClient.get<ApiResponse<VehicleResponse>>(endpoints.publicVehicles.byId(id));
  return res.data.data;
}

export async function getPublicVehicleImages(id: number) {
  const res = await bareApiClient.get<ApiResponse<VehicleImageResponse[]>>(endpoints.publicVehicles.images(id));
  return res.data.data ?? [];
}

export async function createPricingQuote(id: number, startDateTime: string, endDateTime: string) {
  const res = await bareApiClient.post<ApiResponse<PricingQuoteResponse>>(endpoints.publicVehicles.pricingQuote(id), {
    startDateTime,
    endDateTime,
  });
  return res.data.data!;
}
