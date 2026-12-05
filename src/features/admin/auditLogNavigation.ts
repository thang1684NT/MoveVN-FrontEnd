import type { AuditLogItem } from "./services/auditLogService";

export function getAuditTargetUrl(item: AuditLogItem): string | undefined {
  if (item.entityId == null || !Number.isSafeInteger(item.entityId) || item.entityId <= 0) return undefined;
  if (item.targetUrl?.startsWith("/admin/")) return item.targetUrl;
  // Hỗ trợ các đối tượng có đường dẫn trực tiếp khi API cũ chưa trả targetUrl.
  switch (item.entityType) {
    case "Booking": return `/admin/bookings/${item.entityId}`;
    case "Vehicle": return `/admin/vehicle-listings/${item.entityId}`;
    case "User": return `/admin/users/${item.entityId}`;
    case "WithdrawalRequest": return `/admin/withdrawals?withdrawalId=${item.entityId}`;
    case "Dispute": return `/admin/disputes?disputeId=${item.entityId}`;
    case "SystemConfig": return `/admin/system-config#config-${item.entityId}`;
    default: return undefined;
  }
}
