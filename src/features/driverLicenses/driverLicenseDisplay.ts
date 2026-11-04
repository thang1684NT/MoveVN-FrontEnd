import i18n from "@/i18n";
import { getFormatLocale } from "@/i18n/formatLocale";

const NS = "accountVerification";

function translate(key: string, options?: Record<string, unknown>) {
  return i18n.t(key, { ns: NS, ...options });
}

// Resolved lazily so a language switch updates labels without a reload. Kept as
// a record so existing callers can keep using bracket access.
export const driverLicenseStatusLabel: Record<string, string> = new Proxy({} as Record<string, string>, {
  get(_target, property) {
    if (typeof property !== "string") return undefined;
    return translate(`driverStatus.${property}`, { defaultValue: property });
  },
});

export function formatDriverLicenseFlags(flags?: string[] | null) {
  return (flags ?? []).map((flag) =>
    translate(`driverFlags.${flag}`, { defaultValue: flag }),
  );
}

function formatVietnamTimeFromUtcText(message: string) {
  const match = message.match(/(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2}:\d{2})\s+UTC/i);
  if (!match) return null;

  const date = new Date(`${match[1]}T${match[2]}Z`);
  if (Number.isNaN(date.getTime())) return null;

  return date.toLocaleString(getFormatLocale(), {
    timeZone: "Asia/Bangkok",
  });
}

export function translateDriverLicenseMessage(message?: string | null, fallback?: string) {
  const fallbackText = fallback ?? translate("driverMessages.default");
  if (!message) return fallbackText;
  const normalized = message.toLowerCase();
  const vietnamLockedUntil = formatVietnamTimeFromUtcText(message);

  if (vietnamLockedUntil && normalized.includes("gplx")) {
    return translate("driverMessages.otpLocked", { time: vietnamLockedUntil });
  }
  if (normalized.includes("gplx") && normalized.includes("a1") && normalized.includes("xác minh")) {
    return translate("driverMessages.a1Mismatch");
  }
  if (normalized.includes("gplx") && normalized.includes("không phù hợp")) {
    return translate("driverMessages.classMismatch");
  }
  if (normalized.includes("no readable text") || normalized.includes("ocr did not return")) {
    return translate("driverMessages.noReadableText");
  }
  if (normalized.includes("markers") || normalized.includes("license class")) {
    return translate("driverMessages.markers");
  }
  if (normalized.includes("ocr.space api key")) {
    return translate("driverMessages.ocrApiKey");
  }
  if (normalized.includes("manual driver license fields can only be used")) {
    return translate("driverMessages.manualFields");
  }
  if (normalized.includes("driver license number and class are required")) {
    return translate("driverMessages.fieldsRequired");
  }
  if (normalized.includes("driver license upload is temporarily locked") || (normalized.includes("gplx") && normalized.includes("quá nhiều"))) {
    return translate("driverMessages.uploadLocked");
  }
  if (normalized.includes("driver license can only be updated") || normalized.includes("cập nhật lại sau")) {
    return translate("driverMessages.updateCooldown");
  }
  if (normalized.includes("driver license verification passed")) {
    return translate("driverMessages.passed");
  }
  if (normalized.includes("requires staff review")) {
    return translate("driverMessages.staffReview");
  }
  return message;
}
