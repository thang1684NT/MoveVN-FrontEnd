import { useEffect, useState } from "react";
import { apiClient } from "@/services/apiClient";
import { endpoints } from "@/services/endpoints";
import type { ApiResponse } from "@/features/auth/types";

export interface PublicConfigResponse {
  pendingAutoCancelHours: number;
  extTopupPayWindowHours: number;
  deliveryFreeRadiusKm: number;
  deliveryFeePerKm: number;
  deliveryMaxRadiusKm: number;
  withdrawalMinAmount: number;
  withdrawalMaxAmount: number;
  gpsTrackingEnabled: boolean;
}

export interface DeliveryConfig {
  freeKm: number;
  perKm: number;
  maxKm: number;
}

const DELIVERY_DEFAULTS: DeliveryConfig = { freeKm: 5, perKm: 10000, maxKm: 50 };

let cachedConfig: PublicConfigResponse | null = null;

export async function getPublicConfig(): Promise<PublicConfigResponse> {
  if (cachedConfig !== null) {
    return cachedConfig;
  }
  try {
    const res = await apiClient.get<ApiResponse<PublicConfigResponse>>(endpoints.configPublic);
    cachedConfig = {
      pendingAutoCancelHours: 24,
      extTopupPayWindowHours: 24,
      deliveryFreeRadiusKm: DELIVERY_DEFAULTS.freeKm,
      deliveryFeePerKm: DELIVERY_DEFAULTS.perKm,
      deliveryMaxRadiusKm: DELIVERY_DEFAULTS.maxKm,
      withdrawalMinAmount: 5000,
      withdrawalMaxAmount: 100_000_000,
      gpsTrackingEnabled: false,
      ...(res.data.data ?? {}),
    };
  } catch {
    cachedConfig = {
      pendingAutoCancelHours: 24,
      extTopupPayWindowHours: 24,
      deliveryFreeRadiusKm: DELIVERY_DEFAULTS.freeKm,
      deliveryFeePerKm: DELIVERY_DEFAULTS.perKm,
      deliveryMaxRadiusKm: DELIVERY_DEFAULTS.maxKm,
      withdrawalMinAmount: 5000,
      withdrawalMaxAmount: 100_000_000,
      gpsTrackingEnabled: false,
    };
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

export async function getDeliveryConfig(): Promise<DeliveryConfig> {
  const config = await getPublicConfig();
  return {
    freeKm: Math.max(0, config.deliveryFreeRadiusKm ?? DELIVERY_DEFAULTS.freeKm),
    perKm: Math.max(0, config.deliveryFeePerKm ?? DELIVERY_DEFAULTS.perKm),
    maxKm: Math.max(1, config.deliveryMaxRadiusKm ?? DELIVERY_DEFAULTS.maxKm),
  };
}

export async function getWithdrawalLimits(): Promise<{ min: number; max: number }> {
  const config = await getPublicConfig();
  const min = Math.max(0, config.withdrawalMinAmount ?? 5000);
  const max = Math.max(min, config.withdrawalMaxAmount ?? 100_000_000);
  return { min, max };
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

/** null = đang tải cấu hình; false = admin đang tắt chia sẻ vị trí. */
export function useGpsTrackingEnabled(): boolean | null {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  useEffect(() => {
    let active = true;
    getPublicConfig()
      .then((config) => {
        if (active) setEnabled(config.gpsTrackingEnabled === true);
      })
      .catch(() => {
        if (active) setEnabled(false);
      });
    return () => {
      active = false;
    };
  }, []);
  return enabled;
}

export function usePendingAutoCancelHours(): number {
  return usePublicConfigValue((c) => c.pendingAutoCancelHours, 24);
}

export function useExtTopupPayWindowHours(): number {
  return usePublicConfigValue((c) => c.extTopupPayWindowHours, 24);
}