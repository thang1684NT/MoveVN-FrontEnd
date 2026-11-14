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
