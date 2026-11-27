import type { TFunction } from "i18next";
import { getFormatLocale } from "@/i18n/formatLocale";

type FeeShape = {
  feeType: string;
  feeValue: number;
  minFee?: number | null;
  maxFee?: number | null;
};

const DAY = 86_400_000;

function numberFormat(options?: Intl.NumberFormatOptions) {
  return new Intl.NumberFormat(getFormatLocale(), { maximumFractionDigits: 1, ...options });
}

export function formatMoney(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return "—";
  return `${numberFormat().format(value)} ₫`;
}

export function formatFeeValue(fee: Pick<FeeShape, "feeType" | "feeValue"> | null | undefined) {
  if (!fee) return null;
  return fee.feeType === "Percentage" ? `${numberFormat().format(fee.feeValue)}%` : formatMoney(fee.feeValue);
}

function hasBound(value: number | null | undefined) {
  return value != null && value > 0;
}

export function formatFeeRange(t: TFunction<"finance">, fee: FeeShape | null | undefined) {
  if (!fee) return t("rules.noLimit");
  const min = hasBound(fee.minFee) ? fee.minFee : null;
  const max = hasBound(fee.maxFee) ? fee.maxFee : null;
  if (min != null || max != null) {
    return `${min != null ? formatMoney(min) : formatMoney(0)} – ${max != null ? formatMoney(max) : t("rules.noLimit")}`;
  }
  return fee.feeType === "Fixed" ? t("rules.perTransaction") : t("rules.noLimit");
}

export function formatShortDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(getFormatLocale(), {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(date);
}

/** Date-only "today" in Vietnam, used for rule validity copy. */
export function vietnamToday() {
  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date());
}

/** Whole days from today until the given date (negative when already expired). */
export function daysUntil(value: string | null | undefined) {
  if (!value) return null;
  const target = Date.parse(`${value.slice(0, 10)}T00:00:00Z`);
  const today = Date.parse(`${vietnamToday()}T00:00:00Z`);
  if (Number.isNaN(target) || Number.isNaN(today)) return null;
  return Math.round((target - today) / DAY);
}
