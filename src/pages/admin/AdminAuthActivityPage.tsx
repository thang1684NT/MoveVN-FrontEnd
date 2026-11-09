import { OperationsFilterPanel } from "@/components/operations/OperationsPanel";
import OperationsField from "@/components/operations/OperationsField";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { History, KeyRound, Search } from "lucide-react";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Alert from "@/components/common/Alert";
import Card from "@/components/ui/Card";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import TableTimestamp from "@/components/common/TableTimestamp";
import Pagination from "@/components/common/Pagination";
import {
  authEvents,
  authEventTone,
  formatAuthEvent,
  getAuthActivities,
  type AuthActivityItem,
} from "@/features/admin/services/authActivityService";

const skeletonBar = "animate-pulse rounded bg-surface-subtle dark:bg-surface-elevated";

function AuthActivitySkeleton() {
  const { t } = useTranslation("admin");
  return (
    <div className="max-h-[560px] overflow-hidden" role="status" aria-label={t("authActivity.loadingAria")}>
      <span className="sr-only">{t("authActivity.loadingAria")}…</span>
      <div className="ops-table-scroll" role="region" aria-label={t("authActivity.dataTable")} tabIndex={0}><table className="ops-data-table w-full min-w-[840px] table-fixed text-left text-sm">
        <caption className="sr-only">{t("authActivity.caption")}</caption>
        <colgroup><col className="w-[124px]" /><col className="w-[220px]" /><col className="w-[240px]" /><col className="w-[150px]" /><col /></colgroup>
        <thead className="border-b border-ui-border bg-surface-base text-caption font-semibold uppercase tracking-[0.06em] text-text-muted dark:border-ui-border dark:bg-surface-elevated dark:text-text-secondary">
          <tr>
            <th scope="col" className="whitespace-nowrap px-3 py-3">{t("authActivity.time")}</th>
            <th scope="col" className="whitespace-nowrap px-3 py-3">{t("users.user")}</th>
            <th scope="col" className="whitespace-nowrap px-3 py-3">{t("authActivity.event")}</th>
            <th scope="col" className="whitespace-nowrap px-3 py-3">{t("authActivity.ip")}</th>
            <th scope="col" className="whitespace-nowrap px-3 py-3">{t("authActivity.device")}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-ui-border dark:divide-[#30283d]">
          {Array.from({ length: 10 }).map((_, i) => (
            <tr key={i}>
              <td className="px-3 py-3 align-top">
                <div className={`${skeletonBar} h-4 w-20`} />
                <div className={`${skeletonBar} mt-1.5 h-3 w-16`} />
              </td>
              <td className="px-3 py-3 align-top"><div className={`${skeletonBar} h-4 w-32`} /></td>
              <td className="px-3 py-3 align-top"><div className={`${skeletonBar} h-6 w-36 rounded-full`} /></td>
              <td className="px-3 py-3 align-top"><div className={`${skeletonBar} h-4 w-24`} /></td>
              <td className="px-3 py-3 align-top"><div className={`${skeletonBar} h-4 w-40`} /></td>
            </tr>
          ))}
        </tbody>
      </table></div>
    </div>
  );
}

export default function AdminAuthActivityPage() {
  const { t } = useTranslation("admin");
  const [items, setItems] = useState<AuthActivityItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [event, setEvent] = useState("");
  const [userId, setUserId] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const parsedUserId = Number(userId);
      const res = await getAuthActivities({
        event: event || undefined,
        userId: userId.trim() !== "" && Number.isSafeInteger(parsedUserId) && parsedUserId > 0 ? parsedUserId : undefined,
        from: fromDate || undefined,
        to: toDate || undefined,
        page,
        pageSize,
      });
      setItems(res.items);
      setTotalCount(res.totalCount);
    } catch {
      setError("authActivity.loadError");
    } finally {
      setIsLoading(false);
    }
  }, [event, userId, fromDate, toDate, page]);

  useEffect(() => { void load(); }, [load]);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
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
        eyebrow={t("authActivity.eyebrow")}
        title={t("authActivity.title")}
        description={t("authActivity.description")}
      />

      <OperationsFilterPanel title={t("authActivity.filters")}>
        <form onSubmit={applyFilters} className="flex flex-wrap items-end gap-3">
          <OperationsField className="space-y-1">
            <label htmlFor="auth-event" className="block text-xs font-semibold text-text-muted">{t("authActivity.event")}</label>
            <select
              id="auth-event"
              value={event}
              onChange={(e) => setEvent(e.target.value)}
              className="h-10 rounded-md border border-ui-border bg-surface-card px-3 text-sm text-text-primary outline-none focus:border-brand-500 dark:border-ui-border dark:bg-surface-card dark:text-text-primary"
            >
              <option value="">{t("authActivity.allEvents")}</option>
              {authEvents.map((value) => (
                <option key={value} value={value}>{formatAuthEvent(value)}</option>
              ))}
            </select>
          </OperationsField>
          <OperationsField className="space-y-1">
            <label htmlFor="auth-user" className="block text-xs font-semibold text-text-muted">{t("authActivity.userId")}</label>
            <input
              id="auth-user"
              inputMode="numeric"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              placeholder={t("authActivity.userPlaceholder")}
              className="h-10 w-32 rounded-md border border-ui-border bg-surface-card px-3 text-sm text-text-primary outline-none focus:border-brand-500 dark:border-ui-border dark:bg-surface-card dark:text-text-primary"
            />
          </OperationsField>
          <OperationsField className="space-y-1">
            <label htmlFor="auth-from" className="block text-xs font-semibold text-text-muted">{t("home.fromDate")}</label>
            <input
              id="auth-from"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="h-10 rounded-md border border-ui-border bg-surface-card px-3 text-sm text-text-primary outline-none focus:border-brand-500 dark:border-ui-border dark:bg-surface-card dark:text-text-primary"
            />
          </OperationsField>
          <OperationsField className="space-y-1">
            <label htmlFor="auth-to" className="block text-xs font-semibold text-text-muted">{t("home.toDate")}</label>
            <input
              id="auth-to"
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="h-10 rounded-md border border-ui-border bg-surface-card px-3 text-sm text-text-primary outline-none focus:border-brand-500 dark:border-ui-border dark:bg-surface-card dark:text-text-primary"
            />
          </OperationsField>
          <Button type="submit" variant="primary" size="sm" className="h-10" isLoading={isLoading}>
            <Search className="h-4 w-4" />
            {t("authActivity.filter")}
          </Button>
        </form>
      </OperationsFilterPanel>

      {error && <Alert variant="error" title={t("authActivity.error")}>{t(error)}</Alert>}

      <Card className="overflow-hidden !p-0">
        <div className="flex items-center justify-between gap-3 border-b border-ui-border px-4 py-3 dark:border-ui-border">
          <div className="flex items-center gap-2 text-sm font-semibold text-text-primary dark:text-text-primary"><KeyRound aria-hidden="true" className="h-4 w-4 text-text-muted" />{t("authActivity.history")}</div>
          {isLoading && items.length > 0
            ? <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-subtle px-3 py-1 text-xs font-medium text-text-muted dark:bg-surface-elevated dark:text-text-secondary"><LoadingSpinner className="h-3 w-3" />{t("authActivity.loading")}</span>
            : <span className="rounded-full bg-surface-subtle px-3 py-1 text-xs font-medium tabular-nums text-text-muted dark:bg-surface-elevated dark:text-text-secondary">{t("authActivity.count", { value: totalCount.toLocaleString("vi-VN") })}</span>}
        </div>
        {isFirstLoad ? (
          <AuthActivitySkeleton />
        ) : items.length === 0 ? (
          <p className="py-10 text-center text-sm text-text-muted dark:text-text-muted">{t("authActivity.empty")}</p>
        ) : (
          <div className="max-h-[560px] overflow-auto" tabIndex={0} role="region" aria-label={t("authActivity.tableAria")} aria-busy={isLoading}>
            <table className={`w-full min-w-[840px] table-fixed text-left text-sm dark:text-text-secondary ${isLoading ? "opacity-60" : ""}`}>
              <caption className="sr-only">{t("authActivity.caption")}</caption>
              <colgroup><col className="w-[124px]" /><col className="w-[220px]" /><col className="w-[240px]" /><col className="w-[150px]" /><col /></colgroup>
              <thead className="sticky top-0 z-10 border-b border-ui-border bg-surface-base text-caption font-semibold uppercase tracking-[0.06em] text-text-muted dark:border-ui-border dark:bg-surface-elevated dark:text-text-secondary">
                <tr>
                  <th scope="col" className="whitespace-nowrap px-3 py-3">{t("authActivity.time")}</th>
                  <th scope="col" className="whitespace-nowrap px-3 py-3">{t("users.user")}</th>
                  <th scope="col" className="whitespace-nowrap px-3 py-3">{t("authActivity.event")}</th>
                  <th scope="col" className="whitespace-nowrap px-3 py-3">{t("authActivity.ip")}</th>
                  <th scope="col" className="whitespace-nowrap px-3 py-3">{t("authActivity.device")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ui-border dark:divide-[#30283d]">
                {items.map((item, index) => {
                  const hasUser = item.userId != null && item.userId > 0;
                  const userName = item.userName?.trim() || (hasUser ? t("authActivity.userFallback", { id: item.userId }) : t("authActivity.guest"));
                  return (
                    <tr key={item.id ?? `${item.timestamp}-${index}`} className="hover:bg-brand-50/40 dark:hover:bg-surface-card/[0.04]">
                      <td className="px-3 py-3 align-top"><TableTimestamp value={item.timestamp} /></td>
                      <td className="px-3 py-3 align-top">
                        <div className="flex flex-col items-start gap-1.5">
                          {hasUser ? <Link to={`/admin/users/${item.userId}`} className="break-words font-semibold leading-5 text-text-primary hover:text-brand-700 hover:underline hover:underline-offset-4 dark:text-text-secondary dark:hover:text-brand-300" title={t("authActivity.openProfile", { name: userName })}>{userName}</Link>
                            : <span className="font-semibold leading-5 text-text-secondary dark:text-text-secondary">{userName}</span>}
                          {hasUser && <span className="text-xs tabular-nums text-text-muted dark:text-text-muted">#{item.userId}</span>}
                        </div>
                      </td>
                      <td className="px-3 py-3 align-top">
                        <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-caption font-semibold ${authEventTone(item.event)}`}>
                          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />{formatAuthEvent(item.event)}
                        </span>
                      </td>
                      <td className="px-3 py-3 align-top tabular-nums text-text-secondary dark:text-text-secondary">{item.ipAddress || "—"}</td>
                      <td className="break-words px-3 py-3 align-top text-xs text-text-muted dark:text-text-muted">{item.deviceType || "—"}</td>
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
          label={t("authActivity.pagination", { page, total: totalPages, value: totalCount.toLocaleString("vi-VN") })}
        />
      </Card>

      <p className="flex items-center gap-1.5 text-xs text-text-muted">
        <History className="h-3.5 w-3.5" />
        {t("authActivity.hint")}
      </p>
    </div>
  );
}
