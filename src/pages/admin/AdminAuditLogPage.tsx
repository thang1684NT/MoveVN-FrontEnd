import OperationsField from "@/components/operations/OperationsField";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowUpRight, CalendarDays, Eye, FileText, History, Scale, Search, UserRound, Wallet, X } from "lucide-react";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Alert from "@/components/common/Alert";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import { getAuditLogs, type AuditLogItem } from "@/features/admin/services/auditLogService";
import { auditActionCodes, formatAuditAction, formatAuditEntity, formatAuditRole, getAuditActionFilter } from "@/features/admin/auditLogLabels";
import { getAuditTargetUrl } from "@/features/admin/auditLogNavigation";
import { getFormatLocale } from "@/i18n/formatLocale";
import TableTimestamp from "@/components/common/TableTimestamp";
import Pagination from "@/components/common/Pagination";
import AuditLogDetailModal from "@/features/admin/AuditLogDetailModal";

const entityTabs = [
  { value: "", labelKey: "auditLog.entityTabs.all" },
  { value: "User", labelKey: "auditLog.entityTabs.user" },
  { value: "Vehicle", labelKey: "auditLog.entityTabs.vehicle" },
  { value: "Contract", labelKey: "auditLog.entityTabs.contract" },
  { value: "Booking", labelKey: "auditLog.entityTabs.booking" },
  { value: "Wallet", labelKey: "auditLog.entityTabs.wallet" },
  { value: "WithdrawalRequest", labelKey: "auditLog.entityTabs.withdrawal" },
  { value: "Payment", labelKey: "auditLog.entityTabs.payment" },
  { value: "Dispute", labelKey: "auditLog.entityTabs.dispute" },
  { value: "OwnerProfile", labelKey: "auditLog.entityTabs.ownerProfile" },
  { value: "CustomerProfile", labelKey: "auditLog.entityTabs.customerProfile" },
  { value: "SystemConfig", labelKey: "auditLog.entityTabs.systemConfig" },
];

const roleTones: Record<string, string> = {
  Admin: "bg-purple-100 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300",
  Staff: "bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300",
  Owner: "bg-brand-100 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300",
  Customer: "bg-cyan-100 text-cyan-700 dark:bg-cyan-950/40 dark:text-cyan-300",
  System: "bg-surface-subtle text-text-secondary dark:bg-surface-elevated dark:text-text-secondary",
};

const skeletonBar = "animate-pulse rounded bg-surface-subtle dark:bg-surface-elevated";
const inputClass =
  "h-9 rounded-lg border border-ui-border bg-surface-card px-2.5 text-[13px] text-text-primary outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-100";

function AuditLogSkeleton() {
  const { t } = useTranslation("admin");
  return (
    <div className="max-h-[560px] overflow-hidden" role="status" aria-label={t("auditLog.skeletonAria")}>
      <span className="sr-only">{t("auditLog.skeletonText")}</span>
      <div className="ops-table-scroll" role="region" aria-label={t("auditLog.dataTable")} tabIndex={0}>
        <table className="ops-data-table ops-data-table--compact w-full min-w-[820px] table-fixed text-left">
          <caption className="sr-only">{t("auditLog.caption")}</caption>
          <colgroup><col className="w-[124px]" /><col className="w-[210px]" /><col className="w-[240px]" /><col className="w-[180px]" /><col className="w-[64px]" /></colgroup>
          <thead className="border-b border-ui-border bg-surface-base text-text-muted dark:border-ui-border dark:bg-surface-elevated dark:text-text-secondary">
            <tr>
              <th scope="col" className="whitespace-nowrap px-3">{t("auditLog.time")}</th>
              <th scope="col" className="whitespace-nowrap px-3">{t("auditLog.actor")}</th>
              <th scope="col" className="whitespace-nowrap px-3">{t("auditLog.action")}</th>
              <th scope="col" className="whitespace-nowrap px-3">{t("auditLog.entity")}</th>
              <th scope="col" className="whitespace-nowrap px-3 text-center">{t("ui.actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ui-border dark:divide-[#30283d]">
            {Array.from({ length: 10 }).map((_, i) => (
              <tr key={i}>
                <td className="px-3 align-top">
                  <div className={`${skeletonBar} h-3.5 w-20`} />
                  <div className={`${skeletonBar} mt-1.5 h-3 w-16`} />
                </td>
                <td className="px-3 align-top">
                  <div className={`${skeletonBar} h-3.5 w-28`} />
                  <div className={`${skeletonBar} mt-1.5 h-4 w-16 rounded-full`} />
                </td>
                <td className="px-3 align-top"><div className={`${skeletonBar} h-3.5 w-36`} /></td>
                <td className="px-3 align-top"><div className={`${skeletonBar} h-6 w-28 rounded-md`} /></td>
                <td className="px-3 align-middle text-center"><div className={`${skeletonBar} mx-auto h-7 w-7 rounded-md`} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function AdminAuditLogPage() {
  const { t } = useTranslation("admin");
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
      setError("auditLog.loadFailed");
    } finally {
      setIsLoading(false);
    }
  }, [entityType, actionKeyword, fromDate, toDate, page]);

  useEffect(() => { void load(); }, [load]);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  // Lần đầu chưa có dữ liệu thì hiện skeleton; chuyển trang/lọc lại thì giữ bảng cũ + làm mờ.
  const isFirstLoad = isLoading && items.length === 0;
  const hasFilters = Boolean(entityType || actionKeyword || fromDate || toDate);

  function applyFilters(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    void load();
  }

  function resetFilters() {
    setEntityType("");
    setActionKeyword("");
    setFromDate("");
    setToDate("");
    setPage(1);
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-3">
      <DashboardHeader
        compact
        eyebrow={t("auditLog.eyebrow")}
        title={t("auditLog.title")}
        description={t("auditLog.description")}
      />

      <section className="rounded-xl border border-ui-border bg-surface-card p-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t("auditLog.entity")}>
          <span className="mr-0.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-text-muted">
            {t("auditLog.entity")}
          </span>
          {entityTabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              aria-pressed={entityType === tab.value}
              onClick={() => { setEntityType(tab.value); setPage(1); }}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                entityType === tab.value
                  ? "bg-brand-600 text-white shadow-sm"
                  : "bg-surface-subtle text-text-secondary hover:bg-surface-base hover:text-text-primary dark:bg-surface-elevated dark:text-text-secondary dark:hover:text-text-primary"
              }`}
            >
              {t(tab.labelKey)}
            </button>
          ))}
        </div>

        <form onSubmit={applyFilters} className="mt-2.5 flex flex-wrap items-end gap-2 border-t border-ui-border pt-2.5">
          <OperationsField className="space-y-1">
            <label htmlFor="audit-action" className="block text-[11px] font-medium text-text-muted">{t("auditLog.actionLabel")}</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
              <input
                id="audit-action"
                list="audit-action-options"
                value={actionKeyword}
                onChange={(e) => setActionKeyword(e.target.value)}
                placeholder={t("auditLog.actionPlaceholder")}
                className={`${inputClass} w-52 pl-8`}
              />
            </div>
            <datalist id="audit-action-options">
              {auditActionCodes.map((code) => (
                <option key={code} value={formatAuditAction(code)} />
              ))}
            </datalist>
          </OperationsField>
          <OperationsField className="space-y-1">
            <label htmlFor="audit-from" className="block text-[11px] font-medium text-text-muted">{t("auditLog.fromDate")}</label>
            <input
              id="audit-from"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className={inputClass}
            />
          </OperationsField>
          <OperationsField className="space-y-1">
            <label htmlFor="audit-to" className="block text-[11px] font-medium text-text-muted">{t("auditLog.toDate")}</label>
            <input
              id="audit-to"
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className={inputClass}
            />
          </OperationsField>
          <Button type="submit" size="sm" className="h-9 text-xs" isLoading={isLoading}>
            <Search className="h-3.5 w-3.5" />
            {t("auditLog.filterAction")}
          </Button>
          {hasFilters ? (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex h-9 items-center gap-1 px-1.5 text-xs font-medium text-text-muted transition-colors hover:text-text-primary"
            >
              <X className="h-3.5 w-3.5" />
              {t("auditLog.clearFilters")}
            </button>
          ) : null}
        </form>
      </section>

      {error && <Alert variant="error" title={t("auditLog.errorTitle")}>{t(error)}</Alert>}
      {!isLoading && !error && pendingAuditCount > 0 && <Alert variant="warning" title={t("auditLog.syncTitle")}>
        {t("auditLog.syncBody", { value: pendingAuditCount.toLocaleString(getFormatLocale()) })}
      </Alert>}

      <div className="ops-card overflow-hidden rounded-xl border border-ui-border bg-surface-card shadow-sm">
        <div className="flex items-center justify-between gap-3 border-b border-ui-border px-3 py-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-text-primary">
            <History aria-hidden="true" className="h-3.5 w-3.5 text-text-muted" />
            {t("auditLog.historyTitle")}
          </div>
          {isLoading && items.length > 0
            ? <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-text-muted dark:bg-surface-elevated dark:text-text-secondary"><LoadingSpinner variant="inline" className="h-3 w-3" />{t("auditLog.loading")}</span>
            : <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-[11px] font-medium tabular-nums text-text-muted dark:bg-surface-elevated dark:text-text-secondary">{t("auditLog.recordCount", { value: totalCount.toLocaleString(getFormatLocale()) })}</span>}
        </div>
        {isFirstLoad ? (
          <AuditLogSkeleton />
        ) : items.length === 0 ? (
          <p className="py-9 text-center text-xs text-text-muted">{t("auditLog.empty")}</p>
        ) : (
          <div className="max-h-[560px] overflow-auto" tabIndex={0} role="region" aria-label={t("auditLog.tableAria")} aria-busy={isLoading}>
            <table className={`ops-data-table ops-data-table--compact w-full min-w-[820px] table-fixed text-left ${isLoading ? "opacity-60" : ""}`}>
              <caption className="sr-only">{t("auditLog.caption")}</caption>
              <colgroup><col className="w-[124px]" /><col className="w-[210px]" /><col className="w-[240px]" /><col className="w-[180px]" /><col className="w-[64px]" /></colgroup>
              <thead className="sticky top-0 z-10 border-b border-ui-border bg-surface-base text-text-muted dark:border-ui-border dark:bg-surface-elevated dark:text-text-secondary">
                <tr>
                  <th scope="col" className="whitespace-nowrap px-3">{t("auditLog.time")}</th>
                  <th scope="col" className="whitespace-nowrap px-3">{t("auditLog.actor")}</th>
                  <th scope="col" className="whitespace-nowrap px-3">{t("auditLog.actionColumn")}</th>
                  <th scope="col" className="whitespace-nowrap px-3">{t("auditLog.entity")}</th>
                  <th scope="col" className="sticky right-0 whitespace-nowrap bg-surface-base px-3 text-center dark:bg-surface-elevated">{t("ui.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ui-border dark:divide-[#30283d]">
                {items.map((item) => {
                  const targetUrl = getAuditTargetUrl(item);
                  const entityLabel = `${formatAuditEntity(item.entityType)}${item.entityId != null ? ` #${item.entityId}` : ""}`;
                  const linkClass = "rounded-sm text-text-primary hover:text-brand-700 hover:underline hover:underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-text-secondary dark:hover:text-brand-300";
                  const EntityIcon = item.entityType === "Booking" ? CalendarDays : item.entityType === "User" ? UserRound : item.entityType === "Wallet" ? Wallet : item.entityType === "Dispute" ? Scale : FileText;
                  const hasActor = item.actorId != null && item.actorId > 0;
                  const actorName = item.actorName?.trim() || (hasActor ? t("auditLog.actorFallback", { id: item.actorId })
                    : item.actorRole && item.actorRole !== "System" ? t("auditLog.unknownActor") : t("auditLog.systemActor"));
                  return (
                  <tr key={item.id} className="hover:bg-brand-50/40 dark:hover:bg-surface-card/[0.04]">
                    <td className="px-3 align-top"><TableTimestamp value={item.createdAt} /></td>
                    <td className="px-3 align-top">
                      <div className="flex flex-col items-start gap-1">
                        {hasActor ? <Link to={`/admin/users/${item.actorId}`} className={`${linkClass} break-words font-semibold leading-5`} title={t("auditLog.openProfile", { name: actorName })}>{actorName}</Link>
                          : <span className="font-semibold leading-5 text-text-secondary dark:text-text-secondary">{actorName}</span>}
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold ${roleTones[item.actorRole ?? ""] ?? roleTones.System}`}>
                            <span aria-hidden="true" className="h-1 w-1 rounded-full bg-current" />{formatAuditRole(item.actorRole)}
                          </span>
                          {hasActor && <span className="text-[11px] tabular-nums text-text-muted dark:text-text-muted">#{item.actorId}</span>}
                        </div>
                      </div>
                    </td>
                    <td className="break-words px-3 align-top font-semibold leading-5 text-text-primary dark:text-text-primary">
                      {targetUrl ? <Link to={targetUrl} className={linkClass} title={t("auditLog.openEntity", { name: entityLabel })}>{formatAuditAction(item.action)}</Link> : formatAuditAction(item.action)}
                    </td>
                    <td className="px-3 align-top text-text-secondary dark:text-text-secondary">
                      {targetUrl ? <Link to={targetUrl} className={`${linkClass} inline-flex max-w-full items-center gap-1 rounded-md border border-ui-border bg-surface-card px-1.5 py-1 text-[11px] font-medium hover:border-brand-200 dark:border-ui-border dark:bg-surface-card/[0.03]`} title={t("auditLog.openEntity", { name: entityLabel })}>
                        <EntityIcon aria-hidden="true" className="h-3 w-3 shrink-0 text-text-muted" /><span className="truncate">{entityLabel}</span><ArrowUpRight aria-hidden="true" className="h-3 w-3 shrink-0 text-text-muted" />
                      </Link> : <span className="text-[11px] leading-5">{entityLabel}</span>}
                    </td>
                    <td className="sticky right-0 bg-inherit px-3 text-center align-middle">
                      <button
                        type="button"
                        onClick={() => setSelectedLog(item)}
                        title={t("auditLog.openDetail", { id: item.id })}
                        aria-label={t("auditLog.openDetail", { id: item.id })}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-ui-border bg-surface-card text-text-muted hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 dark:border-ui-border dark:bg-surface-card/[0.03] dark:text-text-secondary dark:hover:border-brand-700 dark:hover:text-brand-300"
                      >
                        <Eye aria-hidden="true" className="h-3.5 w-3.5" />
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
          label={t("auditLog.pagination", { page, total: totalPages, value: totalCount.toLocaleString(getFormatLocale()) })}
        />
      </div>

      <p className="flex items-center gap-1.5 text-[11px] text-text-muted">
        <History className="h-3 w-3" />
        {t("auditLog.footerHint")}
      </p>

      <AuditLogDetailModal log={selectedLog} onClose={() => setSelectedLog(null)} />
    </div>
  );
}
