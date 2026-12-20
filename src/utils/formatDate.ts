import i18n from "@/i18n";

export const VIETNAM_TIME_ZONE = "Asia/Ho_Chi_Minh";

const ISO_WITHOUT_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/;

export function parseUtcDate(value?: string | number | Date | null): Date | null {
  if (value == null || value === "") return null;
  if (value instanceof Date) return Number.isFinite(value.getTime()) ? value : null;
  if (typeof value === "number") {
    const d = new Date(value);
    return Number.isFinite(d.getTime()) ? d : null;
  }
  const trimmed = value.trim();
  if (!trimmed) return null;
  const normalized = ISO_WITHOUT_TZ.test(trimmed) ? `${trimmed}Z` : trimmed;
  const d = new Date(normalized);
  return Number.isFinite(d.getTime()) ? d : null;
}

function vietnamParts(date: Date): Record<string, string> {
  return Object.fromEntries(
    new Intl.DateTimeFormat("vi-VN", {
      timeZone: VIETNAM_TIME_ZONE,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
}

/** Chuẩn hiển thị thống nhất toàn hệ thống (GMT+7): HH:mm:ss · DD/MM/YYYY */
export function formatVietnamDateTime(value?: string | number | Date | null, fallback = "—"): string {
  const date = parseUtcDate(value);
  if (!date) return fallback;
  const p = vietnamParts(date);
  return `${p.hour}:${p.minute}:${p.second} · ${p.day}/${p.month}/${p.year}`;
}

/** Chỉ ngày theo GMT+7: DD/MM/YYYY */
export function formatVietnamDate(value?: string | number | Date | null, fallback = "—"): string {
  const date = parseUtcDate(value);
  if (!date) return fallback;
  const p = vietnamParts(date);
  return `${p.day}/${p.month}/${p.year}`;
}

/** Chỉ giờ theo GMT+7: HH:mm:ss */
export function formatVietnamTime(value?: string | number | Date | null, fallback = "—"): string {
  const date = parseUtcDate(value);
  if (!date) return fallback;
  const p = vietnamParts(date);
  return `${p.hour}:${p.minute}:${p.second}`;
}

export function formatDate(value: string | number | Date) {
  return formatVietnamDateTime(value);
}

export function formatVietnameseDateTime(value?: string | null) {
  return formatVietnamDateTime(value, i18n.t("common:noTime"));
}
