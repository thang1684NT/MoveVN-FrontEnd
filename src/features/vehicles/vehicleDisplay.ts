import { isAxiosError } from "axios";
import { toApiError } from "@/features/auth/services/authService";

export function isVehicleOcrFailure(flags: string[]) {
  return flags.some((flag) => flag === "OCR_ENGINE_UNAVAILABLE" || flag === "OCR_PROCESSING_FAILED");
}

export function getVehicleErrorMessage(error: unknown) {
  const apiError = toApiError(error);

  if (apiError.code === "VEHICLE_9008") {
    return "Cà vẹt đang chờ nhân viên duyệt. Bạn chưa thể tải ảnh khác lên lúc này.";
  }

  if (apiError.code === "VEHICLE_9009") {
    const lockedUntil = apiError.errors[0];
    if (lockedUntil) {
      const date = new Date(lockedUntil);
      if (!Number.isNaN(date.getTime())) {
        return `Bạn đã gửi ảnh không đạt quá nhiều lần. Vui lòng thử lại sau ${date.toLocaleString("vi-VN")}.`;
      }
    }

    return "Bạn đã gửi ảnh không đạt quá nhiều lần. Vui lòng thử lại sau.";
  }

  if (apiError.code === "VEHICLE_9012") {
    const payload = isAxiosError(error)
      ? error.response?.data as { data?: { recommendation?: string; flags?: string[] } } | undefined
      : undefined;
    if (payload?.data?.flags && isVehicleOcrFailure(payload.data.flags)) {
      return "Hệ thống xác thực cà vẹt đang gián đoạn. Vui lòng thử lại sau.";
    }
    if (payload?.data?.recommendation === "NeedMoreInfo") {
      return "Ảnh cà vẹt thiếu thông tin hoặc chưa đủ rõ. Vui lòng chụp lại và xác thực lại.";
    }
    if (payload?.data?.recommendation === "Reject") {
      return "Thông tin cà vẹt không khớp với xe. Vui lòng kiểm tra và chọn lại ảnh.";
    }
  }

  if (apiError.code === "VEHICLE_9015") {
    return "Phiên xác thực cà vẹt đã hết hạn hoặc thông tin đã thay đổi. Vui lòng xác thực lại.";
  }

  return apiError.message || "Không thể xử lý cà vẹt xe. Vui lòng thử lại.";
}
