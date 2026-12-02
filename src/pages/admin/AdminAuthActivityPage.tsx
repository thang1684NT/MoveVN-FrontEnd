import OperationsField from "@/components/operations/OperationsField";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { History, KeyRound, Search, X } from "lucide-react";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Alert from "@/components/common/Alert";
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
const inputClass =
  "h-9 rounded-lg border border-ui-border bg-surface-card px-2.5 text-[13px] text-text-primary outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-100";

function AuthActivitySkeleton() {
  const { t } = useTranslation("admin");
  return (
    <div className="max-h-[560px] overflow-hidden" role="status" aria-label={t("authActivity.loadingAria")}>
      <span className="sr-only">{t("authActivity.loadingAria")}…</span>
      <div className="ops-table-scroll" role="region" aria-label={t("authActivity.dataTable")} tabIndex={0}>
        <table className="ops-data-table ops-data-table--compact w-full min-w-[820px] table-fixed text-left">
          <caption className="sr-only">{t("authActivity.caption")}</caption>
          <colgroup><col className="w-[124px]" /><col className="w-[220px]" /><col className="w-[240px]" /><col className="w-[150px]" /><col /></colgroup>
          <thead className="border-b border-ui-border bg-surface-base text-text-muted dark:border-ui-border dark:bg-surface-elevated dark:text-text-secondary">
            <tr>
              <th scope="col" className="whitespace-nowrap px-3">{t("authActivity.time")}</th>
              <th scope="col" className="whitespace-nowrap px-3">{t("users.user")}</th>
              <th scope="col" className="whitespace-nowrap px-3">{t("authActivity.event")}</th>
              <th scope="col" className="whitespace-nowrap px-3">{t("authActivity.ip")}</th>
              <th scope="col" className="whitespace-nowrap px-3">{t("authActivity.device")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ui-border dark:divide-[#30283d]">
            {Array.from({ length: 10 }).map((_, i) => (
              <tr key={i}>
                <td className="px-3 align-top">
                  <div className={`${skeletonBar} h-3.5 w-20`} />
                  <div className={`${skeletonBar} mt-1.5 h-3 w-16`} />
                </td>
                <td className="px-3 align-top"><div className={`${skeletonBar} h-3.5 w-32`} /></td>
                <td className="px-3 align-top"><div className={`${skeletonBar} h-5 w-36 rounded-full`} /></td>
                <td className="px-3 align-top"><div className={`${skeletonBar} h-3.5 w-24`} /></td>
                <td className="px-3 align-top"><div className={`${skeletonBar} h-3.5 w-40`} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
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
  const hasFilters = Boolean(event || userId.trim() || fromDate || toDate);

  function applyFilters(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    void load();
  }

  function resetFilters() {
    setEvent("");
    setUserId("");
    setFromDate("");
    setToDate("");
    setPage(1);
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-3">
      <DashboardHeader
        compact
        eyebrow={t("authActivity.eyebrow")}
        title={t("authActivity.title")}
        description={t("authActivity.description")}
      />

      <section className="rounded-xl border border-ui-border bg-surface-card p-3 shadow-sm">
        <form onSubmit={applyFilters} className="flex flex-wrap items-end gap-2">
          <OperationsField className="space-y-1">
            <label htmlFor="auth-event" className="block text-[11px] font-medium text-text-muted">{t("authActivity.event")}</label>
            <select
              id="auth-event"
              value={event}
              onChange={(e) => setEvent(e.target.value)}
              className={`${inputClass} w-48`}
            >
              <option value="">{t("authActivity.allEvents")}</option>
              {authEvents.map((value) => (
                <option key={value} value={value}>{formatAuthEvent(value)}</option>
              ))}
            </select>
          </OperationsField>
          <OperationsField className="space-y-1">
            <label htmlFor="auth-user" className="block text-[11px] font-medium text-text-muted">{t("authActivity.userId")}</label>
            <input
              id="auth-user"
              inputMode="numeric"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              placeholder={t("authActivity.userPlaceholder")}
              className={`${inputClass} w-28`}
            />
          </OperationsField>
          <OperationsField className="space-y-1">
            <label htmlFor="auth-from" className="block text-[11px] font-medium text-text-muted">{t("home.fromDate")}</label>
            <input
              id="auth-from"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className={inputClass}
            />
          </OperationsField>
          <OperationsField className="space-y-1">
            <label htmlFor="auth-to" className="block text-[11px] font-medium text-text-muted">{t("home.toDate")}</label>
            <input
              id="auth-to"
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className={inputClass}
            />
          </OperationsField>
          <Button type="submit" size="sm" className="h-9 text-xs" isLoading={isLoading}>
            <Search className="h-3.5 w-3.5" />
            {t("authActivity.filter")}
          </Button>
          {hasFilters ? (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex h-9 items-center gap-1 px-1.5 text-xs font-medium text-text-muted transition-colors hover:text-text-primary"
            >
              <X className="h-3.5 w-3.5" />
              {t("authActivity.clearFilters")}
            </button>
          ) : null}
        </form>
      </section>

      {error && <Alert variant="error" title={t("authActivity.error")}>{t(error)}</Alert>}

      <div className="ops-card overflow-hidden rounded-xl border border-ui-border bg-surface-card shadow-sm">
        <div className="flex items-center justify-between gap-3 border-b border-ui-border px-3 py-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-text-primary">
            <KeyRound aria-hidden="true" className="h-3.5 w-3.5 text-text-muted" />
            {t("authActivity.history")}
          </div>
          {isLoading && items.length > 0
            ? <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-text-muted dark:bg-surface-elevated dark:text-text-secondary"><LoadingSpinner variant="inline" className="h-3 w-3" />{t("authActivity.loading")}</span>
            : <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-[11px] font-medium tabular-nums text-text-muted dark:bg-surface-elevated dark:text-text-secondary">{t("authActivity.count", { value: totalCount.toLocaleString("vi-VN") })}</span>}
        </div>
        {isFirstLoad ? (
          <AuthActivitySkeleton />
        ) : items.length === 0 ? (
          <p className="py-9 text-center text-xs text-text-muted">{t("authActivity.empty")}</p>
        ) : (
          <div className="max-h-[560px] overflow-auto" tabIndex={0} role="region" aria-label={t("authActivity.tableAria")} aria-busy={isLoading}>
            <table className={`ops-data-table ops-data-table--compact w-full min-w-[820px] table-fixed text-left ${isLoading ? "opacity-60" : ""}`}>
              <caption className="sr-only">{t("authActivity.caption")}</caption>
              <colgroup><col className="w-[124px]" /><col className="w-[220px]" /><col className="w-[240px]" /><col className="w-[150px]" /><col /></colgroup>
              <thead className="sticky top-0 z-10 border-b border-ui-border bg-surface-base text-text-muted dark:border-ui-border dark:bg-surface-elevated dark:text-text-secondary">
                <tr>
                  <th scope="col" className="whitespace-nowrap px-3">{t("authActivity.time")}</th>
                  <th scope="col" className="whitespace-nowrap px-3">{t("users.user")}</th>
                  <th scope="col" className="whitespace-nowrap px-3">{t("authActivity.event")}</th>
                  <th scope="col" className="whitespace-nowrap px-3">{t("authActivity.ip")}</th>
                  <th scope="col" className="whitespace-nowrap px-3">{t("authActivity.device")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ui-border dark:divide-[#30283d]">
                {items.map((item, index) => {
                  const hasUser = item.userId != null && item.userId > 0;
                  const userName = item.userName?.trim() || (hasUser ? t("authActivity.userFallback", { id: item.userId }) : t("authActivity.guest"));
                  return (
                    <tr key={item.id ?? `${item.timestamp}-${index}`} className="hover:bg-brand-50/40 dark:hover:bg-surface-card/[0.04]">
                      <td className="px-3 align-top"><TableTimestamp value={item.timestamp} /></td>
                      <td className="px-3 align-top">
                        <div className="flex flex-col items-start gap-1">
                          {hasUser ? <Link to={`/admin/users/${item.userId}`} className="break-words font-semibold leading-5 text-text-primary hover:text-brand-700 hover:underline hover:underline-offset-4 dark:text-text-secondary dark:hover:text-brand-300" title={t("authActivity.openProfile", { name: userName })}>{userName}</Link>
                            : <span className="font-semibold leading-5 text-text-secondary dark:text-text-secondary">{userName}</span>}
                          {hasUser && <span className="text-[11px] tabular-nums text-text-muted dark:text-text-muted">#{item.userId}</span>}
                        </div>
                      </td>
                      <td className="px-3 align-top">
                        <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold ${authEventTone(item.event)}`}>
                          <span aria-hidden="true" className="h-1 w-1 rounded-full bg-current" />{formatAuthEvent(item.event)}
                        </span>
                      </td>
                      <td className="px-3 align-top tabular-nums text-text-secondary dark:text-text-secondary">{item.ipAddress || "—"}</td>
                      <td className="break-words px-3 align-top text-[11px] text-text-muted dark:text-text-muted">{item.deviceType || "—"}</td>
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
      </div>

      <p className="flex items-center gap-1.5 text-[11px] text-text-muted">
        <History className="h-3 w-3" />
        {t("authActivity.hint")}
      </p>
    </div>
  );
}