// Pure payload builders for the promotion admin form.
//
// Business conventions (see PromotionService):
// - maxDiscountAmount === null  -> no maximum discount cap.
// - maxDiscountAmount > 0       -> explicit cap (must not exceed MAX_PROMOTION_AMOUNT).
// - maxDiscountAmount <= 0      -> rejected when creating or changing the value.
// - endAt === null              -> no end date (open ended).
// - endAt is an ISO string      -> valid end date.
//
// A blank optional input must never be serialized as 0/"": blank means null.
// Clearing an existing value is signalled through the dedicated *Clear flags
// because a nullable DTO cannot distinguish "omitted" from "set to null".

export const MAX_PROMOTION_AMOUNT = 1_000_000_000;
export const MAX_PROMOTION_CODE_LENGTH = 50;
export const MAX_PROMOTION_NAME_LENGTH = 200;
export const MAX_PROMOTION_DESCRIPTION_LENGTH = 2000;

export interface PromotionFormState {
  code: string;
  name: string;
  description: string;
  discountType: string;
  discountValue: string;
  maxDiscountAmount: string;
  minOrderAmount: string;
  vehicleType: string;
  whoBears: string;
  ownerBearsPercent: string;
  ownerId: string;
  sendToAllOwners: boolean;
  startAt: string;
  endAt: string;
  maxUsageCount: string;
}

export interface CreatePromotionPayload {
  code: string;
  name: string;
  description?: string;
  discountType: string;
  discountValue: number;
  maxDiscountAmount?: number | null;
  minOrderAmount?: number | null;
  vehicleType: string;
  whoBears: string;
  ownerBearsPercent?: number | null;
  ownerId?: number;
  startAt: string;
  endAt?: string | null;
  maxUsageCount: number;
}

export interface UpdatePromotionPayload {
  name: string;
  description: string;
  discountType: string;
  discountValue: number;
  maxDiscountAmount: number | null;
  minOrderAmount: number | null;
  vehicleType: string;
  whoBears: string;
  ownerBearsPercent: number | null;
  startAt: string;
  endAt: string | null;
  maxUsageCount: number;
  clearEndAt: boolean;
  clearMaxDiscountAmount: boolean;
  clearMinOrderAmount: boolean;
}

export function toDatetimeLocal(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso.slice(0, 16);
  const offset = -d.getTimezoneOffset();
  const local = new Date(d.getTime() + offset * 60000);
  return local.toISOString().slice(0, 16);
}

export function toUtcIso(datetimeLocal?: string): string | undefined {
  if (!datetimeLocal) return undefined;
  const d = new Date(datetimeLocal);
  if (isNaN(d.getTime())) return datetimeLocal;
  return d.toISOString();
}

export function parseOptionalAmount(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed === "") return null;
  const parsed = Number(trimmed);
  return Number.isNaN(parsed) ? null : parsed;
}

export function buildCreatePromotionPayload(form: PromotionFormState): CreatePromotionPayload {
  const maxDiscountAmount = parseOptionalAmount(form.maxDiscountAmount);
  const minOrderAmount = parseOptionalAmount(form.minOrderAmount);

  return {
    code: form.code.trim().toUpperCase(),
    name: form.name.trim(),
    description: form.description.trim() || undefined,
    discountType: form.discountType,
    discountValue: Number(form.discountValue),
    maxDiscountAmount: maxDiscountAmount ?? undefined,
    minOrderAmount: minOrderAmount ?? undefined,
    vehicleType: form.vehicleType,
    whoBears: form.whoBears,
    ownerBearsPercent: form.whoBears === "Shared" ? Number(form.ownerBearsPercent) : undefined,
    // Scope and funding are independent: an owner-scoped SYSTEM promotion is a
    // valid combination (platform pays, only that owner's vehicles can use it).
    // Only a global campaign drops the owner id.
    ownerId:
      !form.sendToAllOwners && form.ownerId
        ? Number(form.ownerId)
        : undefined,
    startAt: toUtcIso(form.startAt) ?? form.startAt,
    endAt: toUtcIso(form.endAt) ?? undefined,
    maxUsageCount: Number(form.maxUsageCount),
  };
}

export function buildUpdatePromotionPayload(form: PromotionFormState): UpdatePromotionPayload {
  const maxDiscountAmount = parseOptionalAmount(form.maxDiscountAmount);
  const minOrderAmount = parseOptionalAmount(form.minOrderAmount);
  const endAtIso = toUtcIso(form.endAt);

  return {
    name: form.name.trim(),
    description: form.description.trim(),
    discountType: form.discountType,
    discountValue: Number(form.discountValue),
    maxDiscountAmount,
    minOrderAmount,
    vehicleType: form.vehicleType,
    whoBears: form.whoBears,
    ownerBearsPercent: form.whoBears === "Shared" ? Number(form.ownerBearsPercent) : null,
    startAt: toUtcIso(form.startAt) ?? form.startAt,
    endAt: endAtIso ?? null,
    maxUsageCount: Number(form.maxUsageCount),
    clearEndAt: !endAtIso,
    clearMaxDiscountAmount: maxDiscountAmount === null,
    clearMinOrderAmount: minOrderAmount === null,
  };
}
