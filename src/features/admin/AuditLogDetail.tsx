import { ChevronDown } from "lucide-react";
import type { AuditLogItem } from "./services/auditLogService";
import { formatAuditDetail } from "./auditLogLabels";

const sources: Record<string, string> = { Business: "Nghiệp vụ hệ thống", UserManagement: "Quản lý người dùng", ContractHistory: "Lịch sử hợp đồng", WithdrawalHistory: "Lịch sử rút tiền", LegacySQL: "Lịch sử đã đồng bộ" };
export default function AuditLogDetail({ log }: { log: AuditLogItem }) {
  const before = formatAuditDetail(log.oldValue, log.entityType);
  const after = formatAuditDetail(log.newValue, log.entityType);
  return <details className="group/change rounded-md">
    <summary className="cursor-pointer list-none rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 [&::-webkit-details-marker]:hidden">
      <div className="flex items-start gap-2 text-xs leading-5 text-slate-500 dark:text-gray-300"><span className="shrink-0 font-semibold">Trước:</span><p className="min-w-0 flex-1 line-clamp-1 group-open/change:line-clamp-none whitespace-pre-line break-words">{before === "—" ? "Chưa có dữ liệu được ghi nhận" : before}</p></div>
      <div className="mt-1 flex items-start gap-2 text-xs leading-5 text-slate-700 dark:text-gray-200"><span className="shrink-0 font-semibold">Sau:</span><p className="min-w-0 flex-1 line-clamp-1 group-open/change:line-clamp-none whitespace-pre-line break-words">{after}</p></div>
      <span className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-brand-600 dark:text-brand-300"><span className="group-open/change:hidden">Xem chi tiết</span><span className="hidden group-open/change:inline">Thu gọn</span><ChevronDown aria-hidden="true" className="h-3 w-3 group-open/change:rotate-180" /></span>
    </summary>
    <dl className="mt-3 space-y-2 border-t border-slate-100 pt-3 text-xs dark:border-ui-border">
      <div><dt className="text-slate-400">Nguồn nhật ký</dt><dd className="text-slate-700 dark:text-gray-200">{sources[log.source ?? ""] || log.source || "Chưa có thông tin nguồn"}</dd></div>
      {(log.outcome === "Succeeded" || log.outcome === "Failed") && <div><dt className="text-slate-400">Kết quả</dt><dd>{log.outcome === "Succeeded" ? "Đã ghi nhận thành công" : "Thất bại"}</dd></div>}
      {log.correlationId && <div><dt className="text-slate-400">Mã truy vết yêu cầu</dt><dd className="break-all font-mono text-slate-700 dark:text-gray-200">{log.correlationId}</dd></div>}
      {log.ipAddress && <div><dt className="text-slate-400">Địa chỉ IP</dt><dd>{log.ipAddress}</dd></div>}
      {log.userAgent && <div><dt className="text-slate-400">Thông tin trình duyệt</dt><dd className="break-words">{log.userAgent}</dd></div>}
    </dl>
  </details>;
}
