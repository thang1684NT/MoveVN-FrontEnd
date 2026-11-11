import OperationsHero from "@/components/operations/OperationsHero";
import { ArrowLeft, ChevronLeft, ChevronRight, Eye, FilterX, Search } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Alert from "@/components/common/Alert";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import { getAdminUserBookings } from "@/features/admin/services/adminUserService";
import type { AdminUserBookings } from "@/features/admin/types";
import { getFormatLocale } from "@/i18n/formatLocale";

const PAGE_SIZE = 10;

type BookingRoleTab = "all" | "customer" | "owner";

const roleTabs: { key: BookingRoleTab; label: string }[] = [
  { key: "all", label: "users.all" },
  { key: "customer", label: "users.roles.Customer" },
  { key: "owner", label: "users.roles.Owner" },
];

const statusOptions = [
  "", "Pending", "Approved", "Confirmed", "DepositPaid", "InProgress",
  "Returning", "Returned", "Completed", "Rejected", "Cancelled",
];

type BookingFilters = {
  fromDate: string;
  keyword: string;
  status: string;
  toDate: string;
};

const emptyFilters: BookingFilters = { fromDate: "", keyword: "", status: "", toDate: "" };

function formatDate(dateStr: string) {
  const date = new Date(dateStr);
  return `${date.getDate().toString().padStart(2, "0")}/${(date.getMonth() + 1).toString().padStart(2, "0")}/${date.getFullYear()}`;
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat(getFormatLocale()).format(value) + "đ";
}

function getStatusDot(status: string) {
  if (status === "Completed") return "bg-emerald-500";
  if (["Approved", "Confirmed", "DepositPaid", "InProgress", "Returning", "Returned"].includes(status)) return "bg-sky-500";
  if (status === "Pending") return "bg-amber-500";
  if (["Rejected", "Cancelled"].includes(status)) return "bg-rose-500";
  return "bg-slate-400";
}

function getRiskDot(score?: number | null) {
  if (score === null || score === undefined || !Number.isFinite(score)) return "bg-slate-300 dark:bg-surface-subtle";
  if (score >= 61) return "bg-rose-500";
  if (score >= 31) return "bg-amber-500";
  return "bg-emerald-500";
}

export default function AdminUserBookingsPage() {
  const { t } = useTranslation("admin");
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const backTo = (location.state as { from?: string } | null)?.from ?? (id ? `/admin/users/${id}` : "/admin/users");

  const [data, setData] = useState<AdminUserBookings | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [roleTab, setRoleTab] = useState<BookingRoleTab>("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [draftFilters, setDraftFilters] = useState<BookingFilters>(emptyFilters);
  const [appliedFilters, setAppliedFilters] = useState<BookingFilters>(emptyFilters);

  const load = useCallback(async (nextPage: number, filters: BookingFilters, role: BookingRoleTab) => {
    if (!id) return;
    setIsLoading(true);
    setError(null);
    try {
      const result = await getAdminUserBookings(Number(id), {
        role,
        status: filters.status || undefined,
        keyword: filters.keyword.trim() || undefined,
        fromDate: filters.fromDate || undefined,
        toDate: filters.toDate || undefined,
        page: nextPage,
        pageSize: PAGE_SIZE,
      });
      if (!result) {
        setError("bookings.notFound");
        setData(null);
      } else {
        setData(result);
        setPage(result.page);
        setTotalPages(result.totalPages);
      }
    } catch {
      setError("bookings.loadError");
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load(1, appliedFilters, roleTab);
  }, [load, appliedFilters, roleTab]);

  const summary = useMemo(() => data?.summary, [data]);
  const hasFilter = Boolean(
    draftFilters.status || draftFilters.keyword || draftFilters.fromDate || draftFilters.toDate,
  );

  function goToPage(nextPage: number) {
    if (nextPage < 1 || nextPage > totalPages) return;
    void load(nextPage, appliedFilters, roleTab);
  }

  function applyFilters() {
    setPage(1);
    setAppliedFilters({ ...draftFilters });
  }

  function clearFilters() {
    setPage(1);
    setDraftFilters(emptyFilters);
    setAppliedFilters(emptyFilters);
  }

  function changeRole(nextRole: BookingRoleTab) {
    setPage(1);
    setRoleTab(nextRole);
  }

  const pageCandidates = new Set([1, totalPages, page - 1, page, page + 1]);
  const pages = [...pageCandidates].filter((item) => item >= 1 && item <= totalPages).sort((a, b) => a - b);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-4">
      <OperationsHero>
<div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate(backTo)}
            title={t("createOwner.back")}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-ui-border bg-surface-card text-text-muted transition-colors hover:bg-surface-base hover:text-text-secondary dark:border-ui-border dark:bg-surface-card dark:text-text-muted dark:hover:bg-surface-hover"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-1 text-caption text-text-muted dark:text-text-muted">
              <Link to={backTo} className="truncate hover:text-text-primary dark:hover:text-white">
                {t("detail.title")}
              </Link>
              <ChevronRight className="h-3 w-3 shrink-0 text-slate-300 dark:text-text-muted" />
              <span className="shrink-0 font-medium text-brand-700 dark:text-brand-300">{t("bookings.label")}</span>
            </div>
            <h1 className="mt-0.5 truncate text-[15px] font-semibold tracking-tight text-text-primary dark:text-white">
              {t("bookings.title", { name: data?.userFullName ?? t("users.user") })}
            </h1>
          </div>
        </div>
        <span className="rounded-full border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-caption font-medium text-brand-700 dark:border-brand-900/50 dark:bg-brand-950/30 dark:text-brand-300">
          {data ? t("bookings.count", { count: data.totalCount }) : t("authActivity.loading")}
        </span>
      </div>
      </OperationsHero>

      {error && <Alert variant="error">{t(error)}</Alert>}

      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-ui-border bg-surface-subtle dark:border-ui-border dark:bg-ui-border sm:grid-cols-4">
        <StatCell
          accent
          label={t("bookings.total")}
          value={summary?.total ?? 0}
          helper={t("bookings.summary", { completed: summary?.completed ?? 0, cancelled: summary?.cancelled ?? 0 })}
        />
        <StatCell
          label={t("users.roles.Customer")}
          value={summary?.asCustomer ?? 0}
          helper={t("bookings.customerHelp")}
        />
        <StatCell
          label={t("users.roles.Owner")}
          value={summary?.asOwner ?? 0}
          helper={t("bookings.ownerHelp")}
        />
        <StatCell
          label={t("bookings.totalValue")}
          value={formatCurrency(summary?.totalAmount ?? 0)}
          helper={t("bookings.valueHelp")}
        />
      </div>

      <section className="ops-card overflow-hidden rounded-lg border border-ui-border bg-surface-card dark:border-ui-border dark:bg-surface-card">
        <div className="border-b border-ui-border px-3 py-2.5 dark:border-ui-border">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              applyFilters();
            }}
            className="grid gap-2 lg:grid-cols-[minmax(180px,1fr)_150px_150px_150px_auto] lg:items-center"
          >
            <label className="relative">
              <span className="sr-only">{t("bookings.search")}</span>
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted dark:text-text-muted" />
              <input
                value={draftFilters.keyword}
                onChange={(event) => setDraftFilters({ ...draftFilters, keyword: event.target.value })}
                placeholder={t("bookings.searchPlaceholder")}
                className="h-9 !min-h-9 w-full rounded-md border border-ui-border bg-surface-card pl-8 pr-2.5 text-caption text-text-primary outline-none transition-colors placeholder:text-text-muted focus:border-brand-400 focus:ring-2 focus:ring-brand-100 dark:border-ui-border-strong dark:bg-surface-elevated dark:text-text-primary dark:placeholder:text-text-muted dark:focus:border-brand-500 dark:focus:ring-brand-950"
              />
            </label>

            <label>
              <span className="sr-only">{t("bookings.filterStatus")}</span>
              <select
                value={draftFilters.status}
                onChange={(event) => setDraftFilters({ ...draftFilters, status: event.target.value })}
                aria-label={t("bookings.filterStatus")}
                className="h-9 !min-h-9 w-full rounded-md border border-ui-border bg-surface-card px-2 text-caption text-text-secondary outline-none transition-colors focus:border-brand-400 focus:ring-2 focus:ring-brand-100 dark:border-ui-border-strong dark:bg-surface-elevated dark:text-text-primary dark:[color-scheme:dark] dark:focus:border-brand-500 dark:focus:ring-brand-950"
              >
                {statusOptions.map((option) => (
                  <option key={option} value={option}>
                    {option ? t(`bookings.statuses.${option}`) : t("bookings.allStatuses")}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span className="sr-only">{t("home.fromDate")}</span>
              <input
                type="date"
                value={draftFilters.fromDate}
                max={draftFilters.toDate || undefined}
                onChange={(event) => setDraftFilters({ ...draftFilters, fromDate: event.target.value })}
                title={t("home.fromDate")}
                className="h-9 !min-h-9 w-full rounded-md border border-ui-border bg-surface-card px-2 text-caption text-text-secondary outline-none transition-colors focus:border-brand-400 focus:ring-2 focus:ring-brand-100 dark:border-ui-border-strong dark:bg-surface-elevated dark:text-text-primary dark:[color-scheme:dark] dark:focus:border-brand-500 dark:focus:ring-brand-950"
              />
            </label>

            <label>
              <span className="sr-only">{t("home.toDate")}</span>
              <input
                type="date"
                value={draftFilters.toDate}
                min={draftFilters.fromDate || undefined}
                onChange={(event) => setDraftFilters({ ...draftFilters, toDate: event.target.value })}
                title={t("home.toDate")}
                className="h-9 !min-h-9 w-full rounded-md border border-ui-border bg-surface-card px-2 text-caption text-text-secondary outline-none transition-colors focus:border-brand-400 focus:ring-2 focus:ring-brand-100 dark:border-ui-border-strong dark:bg-surface-elevated dark:text-text-primary dark:[color-scheme:dark] dark:focus:border-brand-500 dark:focus:ring-brand-950"
              />
            </label>

            <div className="flex items-center gap-1.5">
              <button
                type="submit"
                className="inline-flex h-9 flex-1 items-center justify-center rounded-md bg-brand-600 px-3 text-caption font-medium text-white shadow-sm transition-colors hover:bg-brand-700 lg:flex-none dark:bg-brand-500 dark:hover:bg-brand-400"
              >
                {t("authActivity.filter")}
              </button>
              {hasFilter && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-ui-border text-text-muted transition-colors hover:bg-surface-base hover:text-text-secondary dark:border-ui-border-strong dark:text-text-muted dark:hover:bg-surface-hover"
                  title={t("users.clearFilters")}
                  aria-label={t("users.clearFilters")}
                >
                  <FilterX className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </form>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-0.5 rounded-md bg-surface-subtle p-0.5 dark:bg-surface-elevated">
              {roleTabs.map((tab) => {
                const active = roleTab === tab.key;
                const count = tab.key === "all"
                  ? summary?.total ?? 0
                  : tab.key === "customer"
                    ? summary?.asCustomer ?? 0
                    : summary?.asOwner ?? 0;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => changeRole(tab.key)}
                    className={`rounded px-2.5 py-1 text-caption font-medium transition-colors ${
                      active
                        ? "bg-surface-card text-brand-700 shadow-sm ring-1 ring-brand-100 dark:bg-brand-950/50 dark:text-brand-300 dark:ring-brand-900/60"
                        : "text-text-muted hover:text-brand-700 dark:text-text-muted dark:hover:text-brand-300"
                    }`}
                  >
                    {t(tab.label)}
                    <span className="ml-1 tabular-nums opacity-60">{count}</span>
                  </button>
                );
              })}
            </div>
            <span className="text-caption text-text-muted dark:text-text-muted">
              <span className="font-medium tabular-nums text-text-secondary dark:text-text-secondary">{data?.totalCount ?? 0}</span> {t("bookings.results")}
            </span>
          </div>
        </div>

        {isLoading ? (
          <div className="flex min-h-[280px] items-center justify-center">
            <LoadingSpinner />
          </div>
        ) : (data?.items.length ?? 0) === 0 ? (
          <div className="px-4 py-14 text-center">
            <p className="text-caption font-medium text-text-secondary dark:text-text-secondary">{t("bookings.empty")}</p>
            <p className="mx-auto mt-1 max-w-md text-caption leading-5 text-text-muted dark:text-text-muted">
              {t("bookings.emptyHint")}
            </p>
          </div>
        ) : (
          <div className="ops-table-scroll overflow-x-auto">
            <table className="ops-data-table w-full min-w-[820px] text-left">
              <thead className="border-b border-ui-border bg-surface-base text-caption font-medium uppercase tracking-[0.08em] text-text-muted dark:border-ui-border dark:bg-surface-elevated dark:text-text-muted">
                <tr>
                  <th className="px-3 py-2">{t("bookings.code")}</th>
                  <th className="px-3 py-2">{t("bookings.counterpart")}</th>
                  <th className="px-3 py-2">{t("bookings.vehicle")}</th>
                  <th className="px-3 py-2">{t("authActivity.time")}</th>
                  <th className="px-3 py-2 text-right">{t("bookings.amount")}</th>
                  <th className="px-3 py-2">{t("bookings.risk")}</th>
                  <th className="px-3 py-2">{t("users.status")}</th>
                  <th className="w-9 px-3 py-2 text-center">
                    <span className="sr-only">{t("users.actions")}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ui-border dark:divide-ui-border">
                {data?.items.map((item) => {
                  const isCustomerSide = item.customerId === data.userId;
                  const counterpartId = isCustomerSide ? item.ownerId : item.customerId;
                  const counterpartName = isCustomerSide
                    ? item.ownerName?.trim() || t("bookings.ownerFallback", { id: item.ownerId })
                    : item.customerName?.trim() || t("bookings.customerFallback", { id: item.customerId });

                  return (
                    <tr key={item.id} className="transition-colors hover:bg-surface-base dark:hover:bg-surface-hover">
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <Link
                          to={`/admin/bookings/${item.id}`}
                          className="font-mono text-caption font-medium text-text-primary underline-offset-2 hover:text-brand-700 hover:underline dark:text-text-primary dark:hover:text-brand-300"
                        >
                          {item.bookingCode}
                        </Link>
                        <span className="mt-0.5 block text-caption text-text-muted dark:text-text-muted">
                          {isCustomerSide ? t("users.roles.Customer") : t("users.roles.Owner")}
                        </span>
                      </td>
                      <td className="max-w-[180px] px-3 py-2.5">
                        <Link
                          to={`/admin/users/${counterpartId}`}
                          className="line-clamp-1 text-caption font-medium text-text-primary underline-offset-2 hover:text-brand-700 hover:underline dark:text-text-primary dark:hover:text-brand-300"
                        >
                          {counterpartName}
                        </Link>
                      </td>
                      <td className="max-w-[160px] px-3 py-2.5">
                        <span className="line-clamp-1 text-caption text-text-secondary dark:text-text-secondary">
                          {item.vehicleName ?? t("bookings.vehicleFallback", { id: item.vehicleId })}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <span className="text-caption tabular-nums text-text-secondary dark:text-text-secondary">
                          {formatDate(item.startDate)}
                          <span className="mx-1 text-slate-300 dark:text-text-muted">→</span>
                          {formatDate(item.endDate)}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right text-caption font-medium tabular-nums text-text-primary dark:text-white">
                        {formatCurrency(item.totalAmount)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <span className="inline-flex items-center gap-1.5 text-caption tabular-nums text-text-secondary dark:text-text-secondary">
                          <span className={`h-1.5 w-1.5 rounded-full ${getRiskDot(item.riskScore)}`} />
                          {item.riskScore != null ? `${Math.round(item.riskScore)}/100` : "—"}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <span className="inline-flex items-center gap-1.5 text-caption text-text-secondary dark:text-text-secondary">
                          <span className={`h-1.5 w-1.5 rounded-full ${getStatusDot(item.status)}`} />
                          {t(`bookings.statuses.${item.status}`, { defaultValue: item.status })}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <Link
                          to={`/admin/bookings/${item.id}`}
                          aria-label={t("bookings.view", { code: item.bookingCode })}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-brand-50 hover:text-brand-700 dark:text-text-muted dark:hover:bg-brand-950/40 dark:hover:text-brand-300"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ui-border px-3 py-2.5 dark:border-ui-border">
            <p className="text-caption text-text-muted dark:text-text-muted">
              {t("bookings.page")} <span className="font-medium tabular-nums text-text-secondary dark:text-text-secondary">{page}</span> / {totalPages}
            </p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => goToPage(page - 1)}
                disabled={page <= 1}
                aria-label={t("users.previous")}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-ui-border text-text-muted transition-colors hover:bg-surface-base disabled:cursor-not-allowed disabled:opacity-40 dark:border-ui-border dark:text-text-muted dark:hover:bg-surface-hover"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              {pages.map((item, index) => (
                <span key={item} className="contents">
                  {index > 0 && item - pages[index - 1] > 1 ? (
                    <span className="px-0.5 text-caption text-text-muted dark:text-text-muted">...</span>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => goToPage(item)}
                    aria-current={item === page ? "page" : undefined}
                    className={`inline-flex h-7 min-w-7 items-center justify-center rounded-md px-1.5 text-caption font-medium tabular-nums transition-colors ${
                      item === page
                        ? "bg-brand-600 text-white shadow-sm dark:bg-brand-500"
                        : "border border-ui-border text-text-secondary hover:bg-brand-50 hover:text-brand-700 dark:border-ui-border dark:text-text-secondary dark:hover:bg-brand-950/40 dark:hover:text-brand-300"
                    }`}
                  >
                    {item}
                  </button>
                </span>
              ))}
              <button
                type="button"
                onClick={() => goToPage(page + 1)}
                disabled={page >= totalPages}
                aria-label={t("users.next")}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-ui-border text-text-muted transition-colors hover:bg-surface-base disabled:cursor-not-allowed disabled:opacity-40 dark:border-ui-border dark:text-text-muted dark:hover:bg-surface-hover"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function StatCell({ accent = false, label, value, helper }: { accent?: boolean; label: string; value: number | string; helper: string }) {
  return (
    <div className="bg-surface-card px-4 py-3 dark:bg-surface-card">
      <p className={`text-caption font-medium uppercase tracking-[0.1em] ${accent ? "text-brand-600 dark:text-brand-400" : "text-text-muted dark:text-text-muted"}`}>{label}</p>
      <p className={`mt-1 truncate text-[15px] font-semibold tabular-nums leading-6 ${accent ? "text-brand-700 dark:text-brand-300" : "text-text-primary dark:text-white"}`}>{value}</p>
      <p className="mt-0.5 truncate text-caption text-text-muted dark:text-text-muted">{helper}</p>
    </div>
  );
}
