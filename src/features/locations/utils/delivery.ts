export interface DeliveryCoords {
  lat: number;
  lng: number;
}

export interface DeliveryConfig {
  freeKm: number;
  perKm: number;
  maxKm: number;
}

export interface DeliveryPreview {
  distanceKm: number;
  fee: number;
  overMax: boolean;
}

/** Haversine distance in km. Mirrors backend DeliveryPricing.HaversineKm. */
export function haversineKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Delivery preview from the vehicle position to the pickup point.
 * Returns null when either side has no coordinates.
 * Mirrors backend DeliveryPricing.Calculate (1-decimal km, whole-dong fee).
 */
export function calcDeliveryPreview(
  vehicleLat: number | null | undefined,
  vehicleLng: number | null | undefined,
  pickup: DeliveryCoords | null,
  config: DeliveryConfig,
): DeliveryPreview | null {
  if (vehicleLat == null || vehicleLng == null || !pickup) return null;
  const distanceKm = Math.round(haversineKm(vehicleLat, vehicleLng, pickup.lat, pickup.lng) * 10) / 10;
  if (distanceKm > config.maxKm) return { distanceKm, fee: 0, overMax: true };
  if (distanceKm <= config.freeKm) return { distanceKm, fee: 0, overMax: false };
  return { distanceKm, fee: Math.round((distanceKm - config.freeKm) * config.perKm), overMax: false };
}

/**
 * Vehicle-level settings win; any missing value falls back to the platform default.
 * Mirrors backend DeliveryPricing.EffectivePolicy.
 */
export function effectiveDeliveryConfig(
  vehicle: {
    deliveryFreeRadiusKm?: number | null;
    deliveryFeePerKm?: number | null;
    deliveryMaxRadiusKm?: number | null;
  } | null | undefined,
  fallback: DeliveryConfig,
): DeliveryConfig {
  return {
    freeKm: vehicle?.deliveryFreeRadiusKm ?? fallback.freeKm,
    perKm: vehicle?.deliveryFeePerKm ?? fallback.perKm,
    maxKm: vehicle?.deliveryMaxRadiusKm ?? fallback.maxKm,
  };
}
