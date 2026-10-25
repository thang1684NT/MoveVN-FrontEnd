import { OperationsFilterPanel } from "@/components/operations/OperationsPanel";
import OperationsField from "@/components/operations/OperationsField";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, CalendarDays, Eye, FileText, History, Scale, Search, UserRound, Wallet } from "lucide-react";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Alert from "@/components/common/Alert";
import Card from "@/components/ui/Card";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import { getAuditLogs, type AuditLogItem } from "@/features/admin/services/auditLogService";
import { auditActionLabels, formatAuditAction, formatAuditEntity, formatAuditRole, getAuditActionFilter } from "@/features/admin/auditLogLabels";
import { getAuditTargetUrl } from "@/features/admin/auditLogNavigation";
import TableTimestamp from "@/components/common/TableTimestamp";
import Pagination from "@/components/common/Pagination";
import AuditLogDetailModal from "@/features/admin/AuditLogDetailModal";

const entityTabs = [
  { value: "", label: "Tất cả" },
  { value: "User", label: "Người dùng" },
  { value: "Contract", label: "Hợp đồng" },
  { value: "Booking", label: "Đơn đặt xe" },
  { value: "Wallet", label: "Ví" },
  { value: "WithdrawalRequest", label: "Rút tiền" },
  { value: "Payment", label: "Thanh toán" },
  { value: "Dispute", label: "Khiếu nại / phạt nguội" },
  { value: "OwnerProfile", label: "Hồ sơ chủ xe" },
  { value: "CustomerProfile", label: "Hồ sơ khách hàng" },
  { value: "SystemConfig", label: "Cấu hình" },
];

const roleTones: Record<string, string> = {
  Admin: "bg-purple-100 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300",
  Staff: "bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300",
  Owner: "bg-brand-100 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300",
  Customer: "bg-cyan-100 text-cyan-700 dark:bg-cyan-950/40 dark:text-cyan-300",
  System: "bg-surface-subtle text-text-secondary dark:bg-surface-elevated dark:text-text-secondary",
};

const skeletonBar = "animate-pulse rounded bg-surface-subtle dark:bg-surface-elevated";

function AuditLogSkeleton() {
  return (
    <div className="max-h-[560px] overflow-hidden" role="status" aria-label="Đang tải nhật ký hoạt động">
      <span className="sr-only">Đang tải nhật ký hoạt động…</span>
      <div className="ops-table-scroll" role="region" aria-label="Bảng dữ liệu" tabIndex={0}><table className="ops-data-table w-full min-w-[840px] table-fixed text-left text-sm">
        <caption className="sr-only">Nhật ký hoạt động của hệ thống</caption>
        <colgroup><col className="w-[124px]" /><col className="w-[210px]" /><col className="w-[240px]" /><col className="w-[180px]" /><col className="w-[64px]" /></colgroup>
        <thead className="border-b border-ui-border bg-surface-base text-caption font-semibold uppercase tracking-[0.06em] text-text-muted dark:border-ui-border dark:bg-surface-elevated dark:text-text-secondary">
          <tr>
            <th scope="col" className="whitespace-nowrap px-3 py-3">Thời gian</th>
            <th scope="col" className="whitespace-nowrap px-3 py-3">Người thực hiện</th>
            <th scope="col" className="whitespace-nowrap px-3 py-3">Hành động</th>
            <th scope="col" className="whitespace-nowrap px-3 py-3">Đối tượng</th>
            <th scope="col" className="whitespace-nowrap px-3 py-3 text-center">Thao tác</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-ui-border dark:divide-[#30283d]">
          {Array.from({ length: 10 }).map((_, i) => (
            <tr key={i}>
              <td className="px-3 py-3 align-top">
                <div className={`${skeletonBar} h-4 w-20`} />
                <div className={`${skeletonBar} mt-1.5 h-3 w-16`} />
              </td>
              <td className="px-3 py-3 align-top">
                <div className={`${skeletonBar} h-4 w-28`} />
                <div className={`${skeletonBar} mt-1.5 h-5 w-16 rounded-full`} />
              </td>
              <td className="px-3 py-3 align-top"><div className={`${skeletonBar} h-4 w-36`} /></td>
              <td className="px-3 py-3 align-top"><div className={`${skeletonBar} h-7 w-28 rounded-lg`} /></td>
              <td className="px-3 py-3 align-middle text-center"><div className={`${skeletonBar} mx-auto h-8 w-8 rounded-md`} /></td>
            </tr>
          ))}
        </tbody>
      </table></div>
    </div>
  );
}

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
  const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null);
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
    } finally {
      setIsLoading(false);
    }
  }, [entityType, actionKeyword, fromDate, toDate, page]);

  useEffect(() => { void load(); }, [load]);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  // Lần đầu chưa có dữ liệu thì hiện skeleton; chuyển trang/lọc lại thì giữ bảng cũ + làm mờ.
  const isFirstLoad = isLoading && items.length === 0;

  function applyFilters(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    void load();
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-4">
      <DashboardHeader
        compact
        eyebrow="Nhật ký hệ thống"
        title="Nhật ký hoạt động"
        description="Theo dõi ai đã làm gì trên hệ thống: hợp đồng, đơn đặt xe, ví, rút tiền và hồ sơ người dùng."
      />

      <OperationsFilterPanel title="Bộ lọc nhật ký">
        <div className="mb-4 flex flex-wrap gap-2 border-b border-ui-border pb-3 dark:border-[#30283d]">
          {entityTabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => { setEntityType(tab.value); setPage(1); }}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-bold transition-colors ${
                entityType === tab.value
                  ? "bg-brand-600 text-white shadow-sm"
                  : "bg-surface-subtle text-text-secondary hover:bg-surface-subtle dark:bg-surface-elevated dark:text-text-secondary dark:hover:bg-surface-elevated"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <form onSubmit={applyFilters} className="flex flex-wrap items-end gap-3">
          <OperationsField className="space-y-1">
            <label htmlFor="audit-action" className="block text-xs font-semibold text-text-muted">Hành động</label>
            <input
              id="audit-action"
              list="audit-action-options"
              value={actionKeyword}
              onChange={(e) => setActionKeyword(e.target.value)}
              placeholder="Ví dụ: Ký hợp đồng"
              className="h-10 rounded-md border border-ui-border bg-surface-card px-3 text-sm text-text-primary outline-none focus:border-brand-500 dark:border-ui-border dark:bg-surface-card dark:text-text-primary"
            />
            <datalist id="audit-action-options">
              {Object.entries(auditActionLabels).map(([action, label]) => (
                <option key={action} value={label} />
              ))}
            </datalist>
          </OperationsField>
          <OperationsField className="space-y-1">
            <label htmlFor="audit-from" className="block text-xs font-semibold text-text-muted">Từ ngày</label>
            <input
              id="audit-from"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="h-10 rounded-md border border-ui-border bg-surface-card px-3 text-sm text-text-primary outline-none focus:border-brand-500 dark:border-ui-border dark:bg-surface-card dark:text-text-primary"
            />
          </OperationsField>
          <OperationsField className="space-y-1">
            <label htmlFor="audit-to" className="block text-xs font-semibold text-text-muted">Đến ngày</label>
            <input
              id="audit-to"
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="h-10 rounded-md border border-ui-border bg-surface-card px-3 text-sm text-text-primary outline-none focus:border-brand-500 dark:border-ui-border dark:bg-surface-card dark:text-text-primary"
            />
          </OperationsField>
          <Button type="submit" variant="primary" size="sm" className="h-10" isLoading={isLoading}>
            <Search className="h-4 w-4" />
            Lọc
          </Button>
        </form>
      </OperationsFilterPanel>

      {error && <Alert variant="error" title="Lỗi">{error}</Alert>}
      {!isLoading && !error && pendingAuditCount > 0 && <Alert variant="warning" title="Nhật ký đang đồng bộ">
        Có {pendingAuditCount.toLocaleString("vi-VN")} sự kiện trên toàn hệ thống đang chờ đồng bộ sang nhật ký. Nhấn Lọc để tải lại; danh sách hiện tại chưa bao gồm các sự kiện này.
      </Alert>}

      <Card className="overflow-hidden !p-0">
        <div className="flex items-center justify-between gap-3 border-b border-ui-border px-4 py-3 dark:border-ui-border">
          <div className="flex items-center gap-2 text-sm font-semibold text-text-primary dark:text-text-primary"><History aria-hidden="true" className="h-4 w-4 text-text-muted" />Lịch sử thao tác</div>
          {isLoading && items.length > 0
            ? <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-subtle px-3 py-1 text-xs font-medium text-text-muted dark:bg-surface-elevated dark:text-text-secondary"><LoadingSpinner className="h-3 w-3" />Đang tải…</span>
            : <span className="rounded-full bg-surface-subtle px-3 py-1 text-xs font-medium tabular-nums text-text-muted dark:bg-surface-elevated dark:text-text-secondary">{totalCount.toLocaleString("vi-VN")} bản ghi</span>}
        </div>
        {isFirstLoad ? (
          <AuditLogSkeleton />
        ) : items.length === 0 ? (
          <p className="py-10 text-center text-sm text-text-muted dark:text-text-muted">Chưa có bản ghi nào phù hợp bộ lọc.</p>
        ) : (
          <div className="max-h-[560px] overflow-auto" tabIndex={0} role="region" aria-label="Bảng nhật ký hoạt động" aria-busy={isLoading}>
            <table className={`w-full min-w-[840px] table-fixed text-left text-sm dark:text-text-secondary ${isLoading ? "opacity-60" : ""}`}>
              <caption className="sr-only">Nhật ký hoạt động của hệ thống</caption>
              <colgroup><col className="w-[124px]" /><col className="w-[210px]" /><col className="w-[240px]" /><col className="w-[180px]" /><col className="w-[64px]" /></colgroup>
              <thead className="sticky top-0 z-10 border-b border-ui-border bg-surface-base text-caption font-semibold uppercase tracking-[0.06em] text-text-muted dark:border-ui-border dark:bg-surface-elevated dark:text-text-secondary">
                <tr>
                  <th scope="col" className="whitespace-nowrap px-3 py-3">Thời gian</th>
                  <th scope="col" className="whitespace-nowrap px-3 py-3">Người thực hiện</th>
                  <th scope="col" className="whitespace-nowrap px-3 py-3">Hành động</th>
                  <th scope="col" className="whitespace-nowrap px-3 py-3">Đối tượng</th>
                  <th scope="col" className="sticky right-0 whitespace-nowrap bg-surface-base px-3 py-3 text-center dark:bg-surface-elevated">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ui-border dark:divide-[#30283d]">
                {items.map((item) => {
                  const targetUrl = getAuditTargetUrl(item);
                  const entityLabel = `${formatAuditEntity(item.entityType)}${item.entityId != null ? ` #${item.entityId}` : ""}`;
                  const linkClass = "rounded-sm text-text-primary hover:text-brand-700 hover:underline hover:underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-text-secondary dark:hover:text-brand-300";
                  const EntityIcon = item.entityType === "Booking" ? CalendarDays : item.entityType === "User" ? UserRound : item.entityType === "Wallet" ? Wallet : item.entityType === "Dispute" ? Scale : FileText;
                  const hasActor = item.actorId != null && item.actorId > 0;
                  const actorName = item.actorName?.trim() || (hasActor ? `Người dùng #${item.actorId}`
                    : item.actorRole && item.actorRole !== "System" ? "Không rõ người thực hiện" : "Hệ thống");
                  return (
                  <tr key={item.id} className="hover:bg-brand-50/40 dark:hover:bg-surface-card/[0.04]">
                    <td className="px-3 py-3 align-top"><TableTimestamp value={item.createdAt} /></td>
                    <td className="px-3 py-3 align-top">
                      <div className="flex flex-col items-start gap-1.5">
                        {hasActor ? <Link to={`/admin/users/${item.actorId}`} className={`${linkClass} break-words font-semibold leading-5`} title={`Mở hồ sơ ${actorName}`}>{actorName}</Link>
                          : <span className="font-semibold leading-5 text-text-secondary dark:text-text-secondary">{actorName}</span>}
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-caption font-semibold ${roleTones[item.actorRole ?? ""] ?? roleTones.System}`}>
                            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />{formatAuditRole(item.actorRole)}
                          </span>
                          {hasActor && <span className="text-xs tabular-nums text-text-muted dark:text-text-muted">#{item.actorId}</span>}
                        </div>
                      </div>
                    </td>
                    <td className="break-words px-3 py-3 align-top font-semibold leading-5 text-text-primary dark:text-text-primary">
                      {targetUrl ? <Link to={targetUrl} className={linkClass} title={`Mở ${entityLabel}`}>{formatAuditAction(item.action)}</Link> : formatAuditAction(item.action)}
                    </td>
                    <td className="px-3 py-3 align-top text-text-secondary dark:text-text-secondary">
                      {targetUrl ? <Link to={targetUrl} className={`${linkClass} inline-flex max-w-full items-center gap-1.5 rounded-lg border border-ui-border bg-surface-card px-2 py-1.5 text-xs font-medium hover:border-brand-200 dark:border-ui-border dark:bg-surface-card/[0.03]`} title={`Mở ${entityLabel}`}>
                        <EntityIcon aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-text-muted" /><span className="truncate">{entityLabel}</span><ArrowUpRight aria-hidden="true" className="h-3 w-3 shrink-0 text-text-muted" />
                      </Link> : <span className="text-xs leading-5">{entityLabel}</span>}
                    </td>
                    <td className="sticky right-0 bg-inherit px-3 py-3 text-center align-middle">
                      <button
                        type="button"
                        onClick={() => setSelectedLog(item)}
                        title={`Xem chi tiết nhật ký #${item.id}`}
                        aria-label={`Xem chi tiết nhật ký #${item.id}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-ui-border bg-surface-card text-text-muted hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 dark:border-ui-border dark:bg-surface-card/[0.03] dark:text-text-secondary dark:hover:border-brand-700 dark:hover:text-brand-300"
                      >
                        <Eye aria-hidden="true" className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pagination
          page={page}
          totalPages={totalPages}
          onPageChange={(p) => { if (!isLoading) setPage(p); }}
          label={`Trang ${page}/${totalPages} · ${totalCount.toLocaleString("vi-VN")} bản ghi`}
        />
      </Card>

      <p className="flex items-center gap-1.5 text-xs text-text-muted">
        <History className="h-3.5 w-3.5" />
        Nhấn biểu tượng mắt để xem chi tiết thay đổi; nhấn vào hành động hoặc đối tượng để mở chi tiết liên quan.
      </p>

      <AuditLogDetailModal log={selectedLog} onClose={() => setSelectedLog(null)} />
    </div>
  );
}
