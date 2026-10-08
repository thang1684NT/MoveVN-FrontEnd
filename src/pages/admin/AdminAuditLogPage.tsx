import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, CalendarDays, FileText, History, Search, UserRound } from "lucide-react";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Alert from "@/components/common/Alert";
import Card from "@/components/ui/Card";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import { getAuditLogs, type AuditLogItem } from "@/features/admin/services/auditLogService";
import { auditActionLabels, formatAuditAction, formatAuditEntity, formatAuditRole, getAuditActionFilter } from "@/features/admin/auditLogLabels";
import { getAuditTargetUrl } from "@/features/admin/auditLogNavigation";
import TableTimestamp from "@/components/common/TableTimestamp";
import AuditLogDetail from "@/features/admin/AuditLogDetail";

const entityTabs = [
  { value: "", label: "Tất cả" },
  { value: "User", label: "Người dùng" },
  { value: "Contract", label: "Hợp đồng" },
  { value: "Booking", label: "Đơn đặt xe" },
  { value: "Wallet", label: "Ví" },
  { value: "WithdrawalRequest", label: "Rút tiền" },
  { value: "Payment", label: "Thanh toán" },
  { value: "Dispute", label: "Khiếu nại / phạt nguội" },
];

const roleTones: Record<string, string> = {
  Admin: "bg-purple-100 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300",
  Staff: "bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300",
  Owner: "bg-brand-100 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300",
  Customer: "bg-cyan-100 text-cyan-700 dark:bg-cyan-950/40 dark:text-cyan-300",
  System: "bg-slate-200 text-slate-600 dark:bg-white/10 dark:text-gray-300",
};

export default function AdminAuditLogPage() {
  const [items, setItems] = useState<AuditLogItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [pendingAuditCount, setPendingAuditCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [entityType, setEntityType] = useState("");
  const [actionKeyword, setActionKeyword] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await getAuditLogs({
        entityType: entityType || undefined,
        action: getAuditActionFilter(actionKeyword),
        from: fromDate || undefined,
        to: toDate || undefined,
        page,
        pageSize,
      });
      setItems(res.items);
      setTotalCount(res.totalCount);
      setPendingAuditCount(res.pendingAuditCount ?? 0);
    } catch {
      setError("Không tải được nhật ký hoạt động.");
      setItems([]);
      setTotalCount(0);
    } finally {
      setIsLoading(false);
    }
  }, [entityType, actionKeyword, fromDate, toDate, page]);

  useEffect(() => { void load(); }, [load]);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  function applyFilters(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    void load();
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <DashboardHeader
        eyebrow="Nhật ký hệ thống"
        title="Nhật ký hoạt động"
        description="Theo dõi ai đã làm gì trên hệ thống: hợp đồng, đơn đặt xe, ví, rút tiền và hồ sơ người dùng."
      />

      <Card className="p-4">
        <div className="mb-4 flex flex-wrap gap-2 border-b border-slate-100 pb-3 dark:border-[#30283d]">
          {entityTabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => { setEntityType(tab.value); setPage(1); }}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-bold transition-colors ${
                entityType === tab.value
                  ? "bg-brand-600 text-white shadow-sm"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/10 dark:text-gray-300 dark:hover:bg-white/15"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <form onSubmit={applyFilters} className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <label htmlFor="audit-action" className="block text-xs font-semibold text-slate-500">Hành động</label>
            <input
              id="audit-action"
              list="audit-action-options"
              value={actionKeyword}
              onChange={(e) => setActionKeyword(e.target.value)}
              placeholder="Ví dụ: Ký hợp đồng"
              className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-brand-500 dark:border-ui-border dark:bg-surface-card dark:text-gray-100"
            />
            <datalist id="audit-action-options">
              {Object.entries(auditActionLabels).map(([action, label]) => (
                <option key={action} value={label} />
              ))}
            </datalist>
          </div>
          <div className="space-y-1">
            <label htmlFor="audit-from" className="block text-xs font-semibold text-slate-500">Từ ngày</label>
            <input
              id="audit-from"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-brand-500 dark:border-ui-border dark:bg-surface-card dark:text-gray-100"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="audit-to" className="block text-xs font-semibold text-slate-500">Đến ngày</label>
            <input
              id="audit-to"
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-brand-500 dark:border-ui-border dark:bg-surface-card dark:text-gray-100"
            />
          </div>
          <Button type="submit" variant="primary" size="sm" className="h-10">
            <Search className="h-4 w-4" />
            Lọc
          </Button>
        </form>
      </Card>

      {error && <Alert variant="error" title="Lỗi">{error}</Alert>}
      {!isLoading && !error && pendingAuditCount > 0 && <Alert variant="warning" title="Nhật ký đang đồng bộ">
        Có {pendingAuditCount.toLocaleString("vi-VN")} sự kiện trên toàn hệ thống đang chờ đồng bộ sang nhật ký. Nhấn Lọc để tải lại; danh sách hiện tại chưa bao gồm các sự kiện này.
      </Alert>}

      <Card className="overflow-hidden !p-0">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-ui-border">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-gray-100"><History aria-hidden="true" className="h-4 w-4 text-slate-400" />Lịch sử thao tác</div>
          {!isLoading && <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium tabular-nums text-slate-500 dark:bg-white/5 dark:text-gray-300">{totalCount.toLocaleString("vi-VN")} bản ghi</span>}
        </div>
        {isLoading ? (
          <div className="flex min-h-[280px] items-center justify-center">
            <LoadingSpinner />
          </div>
        ) : items.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500 dark:text-gray-400">Chưa có bản ghi nào phù hợp bộ lọc.</p>
        ) : (
          <div className="max-h-[560px] overflow-auto" tabIndex={0} role="region" aria-label="Bảng nhật ký hoạt động">
            <table className="w-full min-w-[1080px] table-fixed text-left text-sm dark:text-gray-200">
              <caption className="sr-only">Nhật ký hoạt động của hệ thống</caption>
              <colgroup><col className="w-[136px]" /><col className="w-[232px]" /><col className="w-[25%]" /><col className="w-[216px]" /><col /></colgroup>
              <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50/95 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500 backdrop-blur dark:border-ui-border dark:bg-surface-elevated dark:text-gray-300">
                <tr>
                  <th scope="col" className="whitespace-nowrap px-4 py-3.5">Thời gian</th>
                  <th scope="col" className="whitespace-nowrap px-4 py-3.5">Người thực hiện</th>
                  <th scope="col" className="whitespace-nowrap px-4 py-3.5">Hành động</th>
                  <th scope="col" className="whitespace-nowrap px-4 py-3.5">Đối tượng</th>
                  <th scope="col" className="whitespace-nowrap px-4 py-3.5">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#30283d]">
                {items.map((item) => {
                  const targetUrl = getAuditTargetUrl(item);
                  const entityLabel = `${formatAuditEntity(item.entityType)}${item.entityId != null ? ` #${item.entityId}` : ""}`;
                  const linkClass = "rounded-sm text-slate-800 transition-colors hover:text-brand-700 hover:underline hover:underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-gray-200 dark:hover:text-brand-300";
                  const EntityIcon = item.entityType === "Booking" ? CalendarDays : item.entityType === "User" ? UserRound : FileText;
                  const hasActor = item.actorId != null && item.actorId > 0;
                  const actorName = item.actorName?.trim() || (hasActor ? `Người dùng #${item.actorId}`
                    : item.actorRole && item.actorRole !== "System" ? "Không rõ người thực hiện" : "Hệ thống");
                  return (
                  <tr key={item.id} className="group transition-colors even:bg-slate-50/40 hover:bg-brand-50/40 dark:even:bg-white/[0.015] dark:hover:bg-white/[0.04]">
                    <td className="px-4 py-4 align-top"><TableTimestamp value={item.createdAt} /></td>
                    <td className="px-4 py-4 align-top">
                      <div className="flex flex-col items-start gap-2">
                        {hasActor ? <Link to={`/admin/users/${item.actorId}`} className={`${linkClass} break-words font-semibold leading-5`} title={`Mở hồ sơ ${actorName}`}>{actorName}</Link>
                          : <span className="font-semibold leading-5 text-slate-700 dark:text-gray-200">{actorName}</span>}
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${roleTones[item.actorRole ?? ""] ?? roleTones.System}`}>
                            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />{formatAuditRole(item.actorRole)}
                          </span>
                          {hasActor && <span className="text-xs tabular-nums text-slate-400 dark:text-gray-400">#{item.actorId}</span>}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 align-top font-semibold leading-6 text-slate-900 dark:text-gray-100">
                      {targetUrl ? <Link to={targetUrl} className={linkClass} title={`Mở ${entityLabel}`}>{formatAuditAction(item.action)}</Link> : formatAuditAction(item.action)}
                    </td>
                    <td className="px-4 py-4 align-top text-slate-600 dark:text-gray-300">
                      {targetUrl ? <Link to={targetUrl} className={`${linkClass} inline-flex max-w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium hover:border-brand-200 dark:border-ui-border dark:bg-white/[0.03]`} title={`Mở ${entityLabel}`}>
                        <EntityIcon aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-slate-400" /><span className="truncate">{entityLabel}</span><ArrowUpRight aria-hidden="true" className="h-3 w-3 shrink-0 text-slate-400" />
                      </Link> : <span className="text-xs leading-5">{entityLabel}</span>}
                    </td>
                    <td className="px-4 py-4 align-top">
                      <AuditLogDetail log={item} />
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {!isLoading && totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-sm dark:border-[#30283d]">
            <span className="text-slate-500">Trang {page}/{totalPages} · {totalCount} bản ghi</span>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                Trước
              </Button>
              <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                Sau
              </Button>
            </div>
          </div>
        )}
      </Card>

      <p className="flex items-center gap-1.5 text-xs text-slate-400">
        <History className="h-3.5 w-3.5" />
        Nhấn vào hành động hoặc đối tượng để mở chi tiết liên quan; nhấn tên người thực hiện để xem hồ sơ.
      </p>
    </div>
  );
}
