import { isAxiosError } from "axios";
import i18n from "@/i18n";
import { toApiError } from "@/features/auth/services/authService";

export function isVehicleOcrFailure(flags: string[]) {
  return flags.some((flag) => flag === "OCR_ENGINE_UNAVAILABLE" || flag === "OCR_PROCESSING_FAILED");
}

const NS = "owner";
const t = (key: string, defaultValue: string, vars?: Record<string, string>) => i18n.t(key, { ns: NS, defaultValue, ...vars });

export function getVehicleErrorMessage(error: unknown) {
  const apiError = toApiError(error);

  if (apiError.code === "VEHICLE_9008") {
    return t("vehicles.cavetErrors.pendingReview", "Cà vẹt đang chờ nhân viên duyệt. Bạn chưa thể tải ảnh khác lên lúc này.");
  }

  if (apiError.code === "VEHICLE_9009") {
    const lockedUntil = apiError.errors[0];
    if (lockedUntil) {
      const date = new Date(lockedUntil);
      if (!Number.isNaN(date.getTime())) {
        return t("vehicles.cavetErrors.tooManyAttemptsDate", "Bạn đã gửi ảnh không đạt quá nhiều lần. Vui lòng thử lại sau {{date}}.", { date: date.toLocaleString("vi-VN") });
      }
    }

    return t("vehicles.cavetErrors.tooManyAttempts", "Bạn đã gửi ảnh không đạt quá nhiều lần. Vui lòng thử lại sau.");
  }

  if (apiError.code === "VEHICLE_9012") {
    const payload = isAxiosError(error)
      ? error.response?.data as { data?: { recommendation?: string; flags?: string[] } } | undefined
      : undefined;
    if (payload?.data?.flags && isVehicleOcrFailure(payload.data.flags)) {
      return t("vehicles.cavetErrors.ocrUnavailable", "Hệ thống xác thực cà vẹt đang gián đoạn. Vui lòng thử lại sau.");
    }
    if (payload?.data?.recommendation === "NeedMoreInfo") {
      return t("vehicles.cavetErrors.needMoreInfo", "Ảnh cà vẹt thiếu thông tin hoặc chưa đủ rõ. Vui lòng chụp lại và xác thực lại.");
    }
    if (payload?.data?.recommendation === "Reject") {
      return t("vehicles.cavetErrors.mismatch", "Thông tin cà vẹt không khớp với xe. Vui lòng kiểm tra và chọn lại ảnh.");
    }
  }

  if (apiError.code === "VEHICLE_9015") {
    return t("vehicles.cavetErrors.sessionExpired", "Phiên xác thực cà vẹt đã hết hạn hoặc thông tin đã thay đổi. Vui lòng xác thực lại.");
  }

  if (apiError.code === "VEHICLE_9021") {
    return t("vehicles.cavetErrors.licensePlateDuplicated", "Biển số xe này đã được đăng ký trên hệ thống. Vui lòng kiểm tra lại biển số.");
  }

  return apiError.message || t("vehicles.cavetErrors.generic", "Không thể xử lý cà vẹt xe. Vui lòng thử lại.");
}
