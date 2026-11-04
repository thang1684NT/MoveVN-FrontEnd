import i18n from "@/i18n";
import { AppApiError } from "@/features/auth/services/authService";

/**
 * Maps backend/system error codes to friendly, localized messages.
 * The UI must never show raw backend or English system errors.
 */
const NS = "accountSecurity";

const ERROR_KEY_BY_CODE: Record<string, string> = {
  PIN_1101: "PIN_1101",
  PIN_1102: "PIN_1102",
  PIN_1103: "PIN_1103",
  PIN_1105: "PIN_1105",
  AUTH_1010: "AUTH_1010",
  AUTH_1011: "AUTH_1011",
  AUTH_1012: "AUTH_1012",
  AUTH_1013: "AUTH_1013",
  AUTH_1014: "AUTH_1014",
  "422": "invalid",
  VALIDATION_ERROR: "invalid",
  "429": "tooMany",
  NETWORK: "network",
  "401": "sessionExpired",
  UNAUTHORIZED: "sessionExpired",
  "403": "forbidden",
  FORBIDDEN: "forbidden",
  "404": "notFound",
  NOT_FOUND: "notFound",
  "500": "server",
  INTERNAL_SERVER_ERROR: "server",
};

const GENERIC_ERROR_KEY = "generic";

function translateErrorKey(key: string) {
  return i18n.t(`pin.errors.${key}`, { ns: NS });
}

/**
 * Backend messages already safe to show (curated, may contain
 * dynamic info such as remaining lock minutes).
 */
const TRUSTED_BACKEND_MESSAGE_CODES = new Set(["PIN_1104", "PIN_1106"]);

export function getPinErrorCode(error: unknown): string | undefined {
  return error instanceof AppApiError ? error.code : undefined;
}

const OTP_ERROR_CODES = new Set(["AUTH_1011", "AUTH_1012", "AUTH_1014"]);

export function isOtpErrorCode(code: string | undefined): boolean {
  return code !== undefined && OTP_ERROR_CODES.has(code);
}

export function getFriendlyPinMessage(error: unknown): string {
  if (error instanceof AppApiError) {
    if (TRUSTED_BACKEND_MESSAGE_CODES.has(error.code) && error.message) {
      return error.message;
    }
    const mapped = ERROR_KEY_BY_CODE[error.code];
    if (mapped) {
      return translateErrorKey(mapped);
    }
  }
  return translateErrorKey(GENERIC_ERROR_KEY);
}
