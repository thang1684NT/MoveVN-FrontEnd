import type { VoucherClaimResponse } from "../types";

/** Voucher đã áp dụng cho một booking (dù booking đó đã xong hay chưa). */
export function isUsedVoucher(voucher: VoucherClaimResponse): boolean {
  return Boolean(voucher.usedAt);
}

/** Chiến dịch đã quá hạn (so với đồng hồ thật của client). */
export function isExpiredVoucher(voucher: VoucherClaimResponse): boolean {
  if (!voucher.endAt) return false;
  return new Date(voucher.endAt).getTime() < Date.now();
}

/** Voucher đã hết lượt dùng. */
export function isExhaustedVoucher(voucher: VoucherClaimResponse): boolean {
  return voucher.maxUsageCount > 0 && voucher.usageCount >= voucher.maxUsageCount;
}

/**
 * Tab "Không hợp lệ": voucher chưa dùng nhưng đã hết hạn hoặc hết lượt.
 * Voucher đã dùng luôn nằm ở tab "Đã sử dụng", kể cả khi chiến dịch đã kết thúc.
 */
export function isInvalidVoucher(voucher: VoucherClaimResponse): boolean {
  return !isUsedVoucher(voucher) && (isExpiredVoucher(voucher) || isExhaustedVoucher(voucher));
}

/**
 * Ví chính chỉ hiển thị voucher còn dùng được: chưa dùng, chưa hết hạn và chưa
 * hết lượt. Voucher đã dùng / không hợp lệ chỉ nằm ở trang Lịch sử.
 */
export function isWalletVisibleVoucher(voucher: VoucherClaimResponse): boolean {
  return !isUsedVoucher(voucher) && !isInvalidVoucher(voucher);
}

/**
 * Bộ chọn voucher lúc đặt xe: chỉ hiện voucher dùng được ngay hoặc chưa đến ngày,
 * và không bị chặn cấp chiến dịch (tạm dừng / chưa duyệt / chưa chủ xe nào tham
 * gia). Voucher bị chặn cấp chiến dịch vẫn hiện ở trang ví, chỉ ẩn khỏi đây.
 */
export function isBookingPickerVisibleVoucher(voucher: VoucherClaimResponse): boolean {
  return isWalletVisibleVoucher(voucher) && !voucher.availabilityReasonCode;
}

/** Voucher đã nhận nhưng chưa đến ngày hiệu lực (chưa dùng được). */
export function isUpcomingVoucher(voucher: VoucherClaimResponse): boolean {
  if (!voucher.startAt) return false;
  const start = new Date(voucher.startAt).getTime();
  return !Number.isNaN(start) && start > Date.now();
}

export type VoucherPickerBlockReason = "vehicle" | "upcoming";

/**
 * Lý do voucher chưa áp dụng được cho đơn hiện tại (null = dùng được). Dùng để
 * làm xám lựa chọn trong ví lúc đặt xe. Voucher hết hạn / hết lượt / đã dùng bị
 * ẩn hẳn khỏi ví đặt xe (xem isWalletVisibleVoucher), không nằm trong số này.
 */
export function voucherPickerBlockReason(
  voucher: VoucherClaimResponse,
  vehicleType: string | null | undefined,
): VoucherPickerBlockReason | null {
  if (vehicleType && voucher.vehicleType !== "All" && voucher.vehicleType !== vehicleType) {
    return "vehicle";
  }
  if (isUpcomingVoucher(voucher)) return "upcoming";
  return null;
}
