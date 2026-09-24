import { useEffect, useState } from "react";
import { apiClient } from "@/services/apiClient";
import { endpoints } from "@/services/endpoints";
import type { ApiResponse } from "@/features/auth/types";

export interface PublicConfigResponse {
  pendingAutoCancelHours: number;
  extTopupPayWindowHours: number;
}

let cachedConfig: PublicConfigResponse | null = null;

export async function getPublicConfig(): Promise<PublicConfigResponse> {
  if (cachedConfig !== null) {
    return cachedConfig;
  }
  try {
    const res = await apiClient.get<ApiResponse<PublicConfigResponse>>(endpoints.configPublic);
    cachedConfig = res.data.data ?? { pendingAutoCancelHours: 24, extTopupPayWindowHours: 24 };
  } catch {
    cachedConfig = { pendingAutoCancelHours: 24, extTopupPayWindowHours: 24 };
  }
  return cachedConfig;
}

export async function getPendingAutoCancelHours(): Promise<number> {
  const config = await getPublicConfig();
  return Math.max(1, config.pendingAutoCancelHours ?? 24);
}

export async function getExtTopupPayWindowHours(): Promise<number> {
  const config = await getPublicConfig();
  return Math.max(1, config.extTopupPayWindowHours ?? 24);
}

function usePublicConfigValue(selector: (c: PublicConfigResponse) => number, fallback: number): number {
  const [value, setValue] = useState(fallback);
  useEffect(() => {
    let active = true;
    getPublicConfig()
      .then((config) => {
        if (active) setValue(Math.max(1, selector(config) || fallback));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [selector, fallback]);
  return value;
}

export function usePendingAutoCancelHours(): number {
  return usePublicConfigValue((c) => c.pendingAutoCancelHours, 24);
}

export function useExtTopupPayWindowHours(): number {
  return usePublicConfigValue((c) => c.extTopupPayWindowHours, 24);
}