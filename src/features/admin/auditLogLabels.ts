// Chỉ đổi nhãn hiển thị; mã nhật ký gốc vẫn dùng để truy vấn API.
import i18n from "@/i18n";
import { getFormatLocale } from "@/i18n/formatLocale";

/** Danh sách mã hành động theo đúng thứ tự hiển thị cũ. */
export const auditActionCodes: string[] = [
  "Vehicle.Update",
  "Vehicle.StatusChanged",
  "Sponsor.ObligationReversed",
  "Wallet.BalanceChanged",
  "Wallet.TransactionRecorded",
  "Wallet.TransactionUpdated",
  "Payment.Created",
  "Payment.Updated",
  "Withdrawal.Created",
  "Withdrawal.Updated",
  "Booking.Updated",
  "Booking.InspectionChanged",
  "Booking.SurchargeChanged",
  "Contract.Updated",
  "TrafficFineVerified",
  "TrafficFineResponsibilityResponded",
  "TrafficFinePaymentProofSubmitted",
  "TrafficFineOwnerReceiptConfirmed",
  "TrafficFinePaymentVerified",
  "TrafficFinePaymentRejected",
  "TrafficFineCaseRejected",
  "DisputeCreated",
  "DisputeInvestigating",
  "DisputeNeedMoreEvidence",
  "DisputeEvidenceSubmitted",
  "DisputeDecisionIssued",
  "DisputeResultAccepted",
  "DisputeReviewRequested",
  "DisputeEscalated",
  "DisputeWithdrawn",
  "DisputeAdminClosed",
  "ExternalSettlementConfirmed",
  "Contract.Create",
  "Contract.SendForSigning",
  "Contract.Sign",
  "Contract.Extend",
  "Contract.Cancel",
  "Contract.Complete",
  "Contract.Terminate",
  "Booking.Create",
  "Booking.Approve",
  "Booking.Reject",
  "Booking.Cancel",
  "Booking.ReturnReported",
  "Booking.CheckInConfirm",
  "Booking.StaffCheckIn",
  "Booking.CheckOutConfirm",
  "Booking.OwnerReceipt",
  "Booking.AutoReceipt",
  "Booking.OwnerNoShow",
  "Booking.RequestSettlement",
  "Booking.SurchargeRetryFailed",
  "Booking.EscrowRelease",
  "Booking.CancellationSettle",
  "Booking.A1GrandfatherAllowed",
  "BookingOwnerCancelled",
  "CheckInOverrideWithoutActiveContract",
  "Wallet.AdminAdjust",
  "Wallet.PlatformFee",
  "Wallet.TransferBetweenUsers",
  "Withdrawal.Approve",
  "Withdrawal.Complete",
  "Withdrawal.Reject",
  "BankAccount.Update",
  "SystemConfig.Update",
  "UpdateInfo",
  "CreateUser",
  // Biến thể snake_case từ log legacy — giữ để hiển thị + tìm kiếm không bị sót.
  "update_user_info",
  "create_user",
  "AssignRole",
  "RemoveRole",
  "SuspendUser",
  "ActivateUser",
  "DeleteUser",
  "RestoreUser",
  "ChangeStatus",
  "RevokeSession",
];

/** Mã hành động chứa dấu chấm nên lưu dạng "__" để i18next không hiểu là key lồng nhau. */
function actionKey(code: string) {
  return code.replace(/\./g, "__");
}

function translate(key: string, fallback: string) {
  const value = i18n.t(key, { ns: "admin" });
  return typeof value === "string" && value !== key ? value : fallback;
}

function translateAction(code: string) {
  return translate(`auditLabels.action.${actionKey(code)}`, code);
}

const FIELD_FALLBACKS: Record<string, string> = {
  compensationtotalamount: "Tổng chi phí",
  customerresponsibilitypercent: "Khách thuê chịu",
  ownerresponsibilitypercent: "Chủ xe chịu",
  contactauthoritiesifunresolved: "Đóng gói gửi cơ quan chức năng",
};

function translateField(field: string) {
  const lower = field.toLowerCase();
  return translate(`auditLabels.field.${lower}`, FIELD_FALLBACKS[lower] ?? field);
}

function hasRoleLabel(value: string) {
  return i18n.exists(`auditLabels.role.${value}`, { ns: "admin" });
}

export function formatAuditRole(value?: string | null) {
  if (!value) return translate("auditLabels.role.System", "Hệ thống");
  return translate(`auditLabels.role.${value}`, value);
}

export function formatAuditEntity(value: string) {
  return translate(`auditLabels.entity.${value}`, value);
}

export function formatAuditAction(value: string) {
  return translateAction(value);
}

/** Dịch trạng thái rút tiền/duyệt (Pending, Approved, NeedsManualReview...) theo ngôn ngữ hiện tại. */
export function formatAuditStatus(value?: string | null) {
  if (!value) return "—";
  return translate(`auditLabels.status.${value}`, value);
}

/** Dịch loại giao dịch ví; giữ nguyên mã lạ để dễ tra cứu. */
export function formatTransactionType(value?: string | null) {
  if (!value) return "—";
  return translate(`auditLabels.transaction.${value}`, value);
}

export function formatAuditDateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(getFormatLocale(), {
    timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
  });
}

function formatStatus(value: string, entityType: string) {
  if (entityType === "Contract" && value === "Active") return translate("auditLabels.special.contractActive", "Đang hiệu lực");
  if (entityType === "Payment" && value === "Pending") return translate("auditLabels.special.paymentPending", "Chờ thanh toán");
  return translate(`auditLabels.status.${value}`, value);
}

function formatValue(value: unknown, entityType: string, key = ""): string {
  if (value == null) return "—";
  if (typeof value === "boolean") {
    return value
      ? translate("auditLabels.special.booleanTrue", "Có")
      : translate("auditLabels.special.booleanFalse", "Không");
  }
  if (typeof value === "number" && key.endsWith("percent")) return `${value}%`;
  if (typeof value === "number" && (key.includes("amount") || ["balance", "oldbalance", "newbalance", "balanceafter", "balancebefore", "totalearned", "totalspent", "platformfee"].includes(key))) return `${value.toLocaleString(getFormatLocale())}đ`;
  if (Array.isArray(value)) return value.map((item) => formatValue(item, entityType, key)).join(", ");
  if (typeof value === "object") {
    return Object.entries(value).map(([field, item]) =>
      `${translateField(field)}: ${formatValue(item, entityType, field.toLowerCase())}`,
    ).join(" · ");
  }
  if (typeof value === "string") {
    if (key === "note") {
      const structured = parseStructuredNote(value);
      if (structured) return formatValue(structured, entityType);
    }
    if (key === "paymentmode") {
      if (value === "ReimburseOwner") return translate("auditLabels.special.paymentModeReimburseOwner", "Hoàn trả khoản chủ xe đã ứng");
      if (value === "CustomerPaysAuthority") return translate("auditLabels.special.paymentModeCustomerPaysAuthority", "Khách tự nộp phạt");
      return value;
    }
    if (key === "compensationdirection") return translate(`auditLabels.compensation.${value}`, value);
    if (key === "settlementmethod") return translate(`auditLabels.settlement.${value}`, value);
    if (key === "reporttype") return translate(`auditLabels.disputeProblem.${value}`, value);
    if (!key || key.includes("status")) return formatStatus(value, entityType);
    if (key === "role" || key === "roles") return formatAuditRole(value);
    if (["transactiontype", "type", "feetype"].includes(key)) return translate(`auditLabels.transaction.${value}`, value);
    if (key.endsWith("at") && /^\d{4}-\d{2}-\d{2}T/.test(value)) return formatAuditDateTime(value);
  }
  return String(value);
}

// Old contract notes used C# anonymous-object text. Parse only known scalar fields,
// without evaluating code or changing free-form notes that do not match completely.
function parseStructuredNote(value: string): Record<string, unknown> | undefined {
  try {
    const parsed: unknown = JSON.parse(value);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed as Record<string, unknown>;
  } catch { /* Historical notes may not be JSON. */ }
  const trimmed = value.trim();
  if (!trimmed.startsWith("{") || !trimmed.endsWith("}")) return;
  const result: Record<string, string> = {};
  for (const part of trimmed.slice(1, -1).split(",")) {
    const match = /^\s*(ContractNumber|Version|BookingId)\s*=\s*([^{}=,]+?)\s*$/.exec(part);
    if (!match || Object.prototype.hasOwnProperty.call(result, match[1])) return;
    result[match[1]] = match[2];
  }
  return Object.keys(result).length ? result : undefined;
}

export function formatAuditDetail(value: string | null | undefined, entityType: string) {
  if (!value) return "—";
  let parsed: unknown = value;
  try { parsed = JSON.parse(value); } catch { /* Một số nhật ký lưu trạng thái dạng văn bản. */ }
  if (typeof parsed === "string" && entityType === "User" && hasRoleLabel(parsed)) {
    return formatAuditRole(parsed);
  }
  return formatValue(parsed, entityType);
}

export interface AuditDetailEntry {
  /** Nhãn trường (rỗng với giá trị vô danh như chuỗi trạng thái đơn lẻ). */
  label: string;
  value: string;
}

function toDetailEntries(obj: Record<string, unknown>, entityType: string): AuditDetailEntry[] {
  const entries: AuditDetailEntry[] = [];
  for (const [field, item] of Object.entries(obj)) {
    const key = field.toLowerCase();
    // Ghi chú cũ có thể chứa object lồng dạng "{ ContractNumber = ..., Version = ... }".
    // Tách thành từng hàng riêng để dễ đọc thay vì 1 đoạn văn dài.
    if (key === "note" && typeof item === "string") {
      const structured = parseStructuredNote(item);
      if (structured) {
        for (const [subField, subItem] of Object.entries(structured)) {
          entries.push({
            label: translateField(subField),
            value: formatValue(subItem, entityType, subField.toLowerCase()),
          });
        }
        continue;
      }
    }
    entries.push({ label: translateField(field), value: formatValue(item, entityType, key) });
  }
  return entries;
}

/** Tách chi tiết nhật ký thành từng hàng label/value để render dạng danh sách thay vì đoạn văn. */
export function parseAuditDetailEntries(value: string | null | undefined, entityType: string): AuditDetailEntry[] {
  if (!value) return [];
  let parsed: unknown = value;
  try { parsed = JSON.parse(value); } catch { /* Một số nhật ký lưu trạng thái dạng văn bản. */ }
  if (typeof parsed === "string") {
    if (entityType === "User" && hasRoleLabel(parsed)) {
      return [{ label: translateField("role"), value: formatAuditRole(parsed) }];
    }
    return [{ label: "", value: formatValue(parsed, entityType) }];
  }
  if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
    return toDetailEntries(parsed as Record<string, unknown>, entityType);
  }
  return [{ label: "", value: formatValue(parsed, entityType) }];
}

function normalizeKeyword(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function getAuditActionFilter(value: string) {
  const keyword = value.trim();
  if (!keyword) return undefined;
  const normalized = normalizeKeyword(keyword);
  const matches = auditActionCodes
    .filter((action) => normalizeKeyword(translateAction(action)).includes(normalized) || action.toLowerCase().includes(keyword.toLowerCase()))
    .map((action) => escapeRegex(action));
  return matches.length ? `^(?:${matches.join("|")})$` : escapeRegex(keyword);
}
