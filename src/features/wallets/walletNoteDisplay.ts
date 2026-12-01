import type { useTranslation } from "react-i18next";

type Translate = ReturnType<typeof useTranslation>["t"];

type NoteRule = { pattern: RegExp; key: string; params: string[] };

// Backend sinh note ví bằng tiếng Việt (BookingWalletService / PaymentService);
// bảng này chỉ dịch phần hiển thị, không đụng tới dữ liệu giao dịch.
const NOTE_RULES: NoteRule[] = [
  { pattern: /^Thu nhập từ booking (.+?): \+(.+?) \(Phí nền tảng: (.+?)\)$/, key: "bookingEarning", params: ["code", "amount", "fee"] },
  { pattern: /^Phí nền tảng từ booking (.+?): (.+?) \(Chủ xe nhận: (.+?)\)$/, key: "platformFee", params: ["code", "fee", "ownerAmount"] },
  { pattern: /^Thu phụ phí (.+?) (BK\d+) \(nhận từ (.+)\)$/, key: "surchargeFrom", params: ["name", "code", "person"] },
  { pattern: /^Thu phụ phí (.+?) (BK\d+) \(chuyển cho (.+)\)$/, key: "surchargeTo", params: ["name", "code", "person"] },
  { pattern: /^Thu phụ phí (.+?) (BK\d+)(?: \(surcharge #\d+\))?(?: \((?:trừ|nhận) của \d+\))?$/, key: "surcharge", params: ["name", "code"] },
  { pattern: /^(?:Bồi hoàn|Hoàn đền) do khách hủy.*?booking (BK\d+)$/, key: "cancelCompensation", params: ["code"] },
  { pattern: /^Hoàn (\d+)% tiền cọc booking (.+)$/, key: "depositRefund", params: ["percent", "code"] },
  { pattern: /^Khách hủy booking: hoàn (\d+)% tiền cọc\.$/, key: "cancelRefund", params: ["percent"] },
  { pattern: /^Thanh toán cọc bằng ví cho booking (.+)$/, key: "walletDepositBooking", params: ["code"] },
  { pattern: /^Thanh toán cọc cho booking (.+)$/, key: "depositPayment", params: ["code"] },
  { pattern: /^Chờ thanh toán cọc bổ sung khi gia hạn hợp đồng booking (.+)$/, key: "awaitingExtraDeposit", params: ["code"] },
  { pattern: /^Thanh toán cọc bổ sung khi gia hạn booking (.+)$/, key: "extraDeposit", params: ["code"] },
  { pattern: /^Thanh toán cọc bổ sung (.+?) khi gia hạn hợp đồng \(PayOS\)\.$/, key: "extraDepositPayOS", params: ["amount"] },
  { pattern: /^Đã nhận (.+?) \(dự kiến (.+?)\) nhưng không phân bổ vào escrow; tiền được trả vào ví\.$/, key: "unallocatedRefund", params: ["received", "expected"] },
  { pattern: /^Nạp tiền qua PayOS$/, key: "topUpPayOS", params: [] },
  { pattern: /^Thanh toán cọc bằng ví MoveVN$/, key: "walletDeposit", params: [] },
  { pattern: /^Hệ thống tự động hủy do trùng lịch$/, key: "autoCancelConflict", params: [] },
  { pattern: /^Thay thế bằng thanh toán cọc qua ví MoveVN$/, key: "replaceWithWallet", params: [] },
  { pattern: /^Booking hết hiệu lực hoặc lịch xe không đáp ứng khoảng đệm 60 phút; tiền đã hoàn vào ví khách\.$/, key: "expiredRefund", params: [] },
  { pattern: /^Tiền đã nhận qua PayOS nhưng escrow của booking đã đóng; số tiền đã hoàn vào ví khách\.$/, key: "escrowClosedRefund", params: [] },
];

export function formatWalletNote(note: string | null | undefined, t: Translate): string | null {
  if (!note) return null;
  const text = note.trim();
  for (const rule of NOTE_RULES) {
    const match = rule.pattern.exec(text);
    if (!match) continue;
    const values = Object.fromEntries(rule.params.map((param, index) => [param, match[index + 1]]));
    return t(`notes.${rule.key}`, values);
  }
  // Các giao dịch cũ (trước khi bỏ hậu tố) có thể còn ID kỹ thuật trong note:
  // "(trừ của 8)" / "(nhận của 8)" là ID người trả/người nhận, "(surcharge #23)" là ID phụ phí.
  return text
    .replace(/\s*\(surcharge #\d+\)/g, "")
    .replace(/\s*\((?:trừ|nhận) của \d+\)/g, "")
    .trim();
}
