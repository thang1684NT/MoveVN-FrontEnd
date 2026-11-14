import { useCallback, useRef, useSyncExternalStore } from "react";
import type { TFunction } from "i18next";
import { getFormatLocale } from "@/i18n/formatLocale";

export type VoucherPhase = "active" | "upcoming" | "ended" | "used";

/** Parse an ISO date string to epoch ms, or null when absent/invalid. */
export function parseVoucherTime(value?: string | null): number | null {
  if (!value) return null;
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? null : ms;
}

export function formatVoucherDate(value?: string | null): string | null {
  const ms = parseVoucherTime(value);
  if (ms === null) return null;
  return new Date(ms).toLocaleDateString(getFormatLocale(), { day: "2-digit", month: "2-digit", year: "numeric" });
}

/** Date + time so an upcoming voucher shows exactly when it becomes effective. */
export function formatVoucherDateTime(value?: string | null): string | null {
  const ms = parseVoucherTime(value);
  if (ms === null) return null;
  return new Date(ms).toLocaleString(getFormatLocale(), {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function voucherDaysLeft(endAt?: string | null): number | null {
  const end = parseVoucherTime(endAt);
  if (end === null) return null;
  const diff = end - Date.now();
  if (diff <= 0) return 0;
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export function isVoucherExpiringSoon(endAt?: string | null): boolean {
  const days = voucherDaysLeft(endAt);
  return days !== null && days > 0 && days <= 3;
}

/**
 * Timing phase derived from the real clock so a card flips upcoming -> active ->
 * ended live while the page stays open. `used` always wins; an explicit used
 * status is honoured even when usedAt is not supplied.
 */
export function resolveVoucherPhase(
  input: { status?: VoucherPhase; startAt?: string | null; endAt?: string | null; usedAt?: string | null },
  nowMs: number,
): VoucherPhase {
  if (input.usedAt || input.status === "used") return "used";
  const end = parseVoucherTime(input.endAt);
  if (end !== null && end < nowMs) return "ended";
  const start = parseVoucherTime(input.startAt);
  if (start !== null && start > nowMs) return "upcoming";
  return "active";
}

export type CountdownParts = { days: number; hours: number; minutes: number; seconds: number };

/** Break a remaining duration into the two largest significant units. */
export function getVoucherCountdownParts(ms: number): CountdownParts {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  return {
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  };
}

/** Localised, humanised duration: "2 ngày 3 giờ" / "2 days 3 hours". */
export function formatVoucherDuration(ms: number, t: TFunction): string {
  const { days, hours, minutes, seconds } = getVoucherCountdownParts(ms);
  const parts: string[] = [];
  if (days > 0) {
    parts.push(t("voucherCard.unit.day", { count: days }));
    if (hours > 0) parts.push(t("voucherCard.unit.hour", { count: hours }));
  } else if (hours > 0) {
    parts.push(t("voucherCard.unit.hour", { count: hours }));
    if (minutes > 0) parts.push(t("voucherCard.unit.minute", { count: minutes }));
  } else if (minutes > 0) {
    parts.push(t("voucherCard.unit.minute", { count: minutes }));
    if (seconds > 0) parts.push(t("voucherCard.unit.second", { count: seconds }));
  } else {
    parts.push(t("voucherCard.unit.second", { count: seconds }));
  }
  return parts.join(" ");
}

export type VoucherTiming = {
  phase: VoucherPhase;
  /** Primary clock-chip text for the current phase. */
  chipLabel: string;
  /** Active voucher close to expiry — render the chip in the warning tone. */
  urgent: boolean;
};

function buildChipLabel(phase: VoucherPhase, startAt: string | null | undefined, endAt: string | null | undefined, nowMs: number, t: TFunction): string {
  if (phase === "upcoming") {
    const date = formatVoucherDate(startAt);
    return date ? t("voucherCard.effectiveFrom", { date }) : t("voucherCard.status.upcoming");
  }
  if (phase === "active") {
    const end = parseVoucherTime(endAt);
    if (end === null) return t("voucherCard.noExpiry");
    return t("voucherCard.expiresIn", { duration: formatVoucherDuration(end - nowMs, t) });
  }
  const endLabel = formatVoucherDate(endAt);
  return endLabel ? t("voucherCard.validUntil", { date: endLabel }) : t("voucherCard.noExpiry");
}

function isUrgent(endAt: string | null | undefined, nowMs: number): boolean {
  const end = parseVoucherTime(endAt);
  if (end === null) return false;
  const remaining = end - nowMs;
  return remaining > 0 && remaining <= 3 * 24 * 60 * 60 * 1000;
}

// One shared 1s clock drives every voucher card on screen. The interval starts
// with the first subscriber and stops with the last, so an idle page holds no
// timer. Cards bail out of re-rendering whenever their displayed text is
// unchanged (see the cached snapshot in useVoucherTiming).
let currentNow = Date.now();
const listeners = new Set<() => void>();
let intervalId: ReturnType<typeof setInterval> | null = null;

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (intervalId === null) {
    currentNow = Date.now();
    intervalId = setInterval(() => {
      currentNow = Date.now();
      for (const notify of listeners) notify();
    }, 1000);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && intervalId !== null) {
      clearInterval(intervalId);
      intervalId = null;
    }
  };
}

/**
 * Live timing for a voucher card. Returns a stable snapshot reference until the
 * phase or the displayed text actually changes, so a day-granularity countdown
 * does not re-render every second.
 */
export function useVoucherTiming(options: {
  status: VoucherPhase;
  startAt?: string | null;
  endAt?: string | null;
  usedAt?: string | null;
  t: TFunction;
}): VoucherTiming {
  const { status, startAt, endAt, usedAt, t } = options;
  const cache = useRef<{ key: string; value: VoucherTiming } | null>(null);

  const getSnapshot = useCallback((): VoucherTiming => {
    const nowMs = currentNow;
    const phase = resolveVoucherPhase({ status, startAt, endAt, usedAt }, nowMs);
    const chipLabel = buildChipLabel(phase, startAt, endAt, nowMs, t);
    const urgent = phase === "active" && isUrgent(endAt, nowMs);
    const key = `${phase}|${chipLabel}|${urgent}`;
    if (!cache.current || cache.current.key !== key) {
      cache.current = { key, value: { phase, chipLabel, urgent } };
    }
    return cache.current.value;
  }, [status, startAt, endAt, usedAt, t]);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}