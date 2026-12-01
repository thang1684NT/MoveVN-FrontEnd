import { CalendarRange, ChevronLeft, ChevronRight, FilterX, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ReactNode } from "react";
import { OperationsFilterPanel } from "@/components/operations/OperationsPanel";
import { useOperationsScope } from "@/components/operations/operationsContext";
import { useMemberScope } from "@/components/dashboard/memberContext";
import Button from "@/components/common/Button";

export interface BookingFilters {
  status: string;
  keyword: string;
  fromDate: string;
  toDate: string;
}

interface FilterProps {
  pageTitle?: string;
  isLoading?: boolean;
  onApply: () => void;
  onChange: (value: BookingFilters) => void;
  onClear: () => void;
  resultCount: number;
  searchPlaceholder: string;
  statusOptions: { value: string; label: string }[];
  statusControl?: ReactNode;
  value: BookingFilters;
}

export function BookingListFilters({
  pageTitle,
  isLoading = false,
  onApply,
  onChange,
  onClear,
  resultCount,
  searchPlaceholder,
  statusOptions,
  statusControl,
  value,
}: FilterProps) {
  const { t } = useTranslation("booking");
  const operations = useOperationsScope();
  const member = useMemberScope();
  const hasFilter = Boolean(value.status || value.keyword || value.fromDate || value.toDate);

  const form = (
    <form
      aria-label={t("list.filterAria")}
      onSubmit={(event) => {
        event.preventDefault();
        onApply();
      }}
      className={operations || member || pageTitle ? "min-w-0" : "rounded-md border border-ui-border bg-surface-card p-4 shadow-sm shadow-slate-950/5 dark:border-ui-border dark:bg-surface-card dark:shadow-none"}
    >
      <div className="grid items-end gap-3 sm:grid-cols-2 2xl:grid-cols-[minmax(200px,1fr)_180px_160px_160px_auto]">
        <label className="relative">
          <span className="mb-1.5 block text-caption text-text-secondary">{t("list.searchLabel")}</span>
          <Search className="pointer-events-none absolute bottom-3.5 left-3 h-4 w-4 text-text-muted dark:text-text-muted" />
          <input
            value={value.keyword}
            onChange={(event) => onChange({ ...value, keyword: event.target.value })}
            placeholder={searchPlaceholder}
            className="h-10 w-full rounded-md border border-ui-border-strong bg-surface-card pl-9 pr-3 text-sm text-text-primary outline-none transition placeholder:text-text-muted focus:border-brand-500 focus:ring-2 focus:ring-brand-100 dark:border-ui-border-strong dark:bg-surface-elevated dark:text-text-primary dark:placeholder:text-text-muted dark:focus:border-brand-500 dark:focus:ring-brand-950"
          />
        </label>

        <label className="grid min-w-0 gap-1.5">
          <span className="text-caption text-text-secondary">{t("list.statusLabel")}</span>
          {statusControl ?? <select
            value={value.status}
            onChange={(event) => onChange({ ...value, status: event.target.value })}
            className="h-10 rounded-md border border-ui-border-strong bg-surface-card px-3 text-sm text-text-secondary outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 dark:border-ui-border-strong dark:bg-surface-elevated dark:text-text-primary dark:[color-scheme:dark] dark:focus:border-brand-500 dark:focus:ring-brand-950"
            aria-label={t("list.filterByStatus")}
          >
            {statusOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>}
        </label>

        <label className="relative">
          <span className="mb-1.5 block text-caption text-text-secondary">{t("list.fromDate")}</span>
          <CalendarRange className="pointer-events-none absolute bottom-3.5 left-3 h-4 w-4 text-text-muted dark:text-text-muted" />
          <input
            type="date"
            value={value.fromDate}
            max={value.toDate || undefined}
            onChange={(event) => onChange({ ...value, fromDate: event.target.value })}
            className="h-10 w-full rounded-md border border-ui-border-strong bg-surface-card pl-9 pr-2 text-sm text-text-secondary outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 dark:border-ui-border-strong dark:bg-surface-elevated dark:text-text-primary dark:[color-scheme:dark] dark:focus:border-brand-500 dark:focus:ring-brand-950"
            title={t("list.fromDate")}
          />
        </label>

        <label>
          <span className="mb-1.5 block text-caption text-text-secondary">{t("list.toDate")}</span>
          <input
            type="date"
            value={value.toDate}
            min={value.fromDate || undefined}
            onChange={(event) => onChange({ ...value, toDate: event.target.value })}
            className="h-10 w-full rounded-md border border-ui-border-strong bg-surface-card px-3 text-sm text-text-secondary outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 dark:border-ui-border-strong dark:bg-surface-elevated dark:text-text-primary dark:[color-scheme:dark] dark:focus:border-brand-500 dark:focus:ring-brand-950"
            title={t("list.toDate")}
          />
        </label>

        <div className="flex gap-2">
          <Button type="submit">{t("list.apply")}</Button>
          {hasFilter ? (
            <button
              type="button"
              onClick={onClear}
              className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-ui-border-strong text-text-muted hover:bg-surface-base dark:border-ui-border-strong dark:text-text-secondary dark:hover:bg-surface-elevated"
              title={t("list.clearFilters")}
              aria-label={t("list.clearFilters")}
            >
              <FilterX className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      </div>
      {!pageTitle && <p className="mt-3 text-sm text-text-muted dark:text-text-muted">
        {t("list.foundResults", { count: resultCount })}
      </p>}
    </form>
  );

  if (!pageTitle) return <OperationsFilterPanel title={t("list.filterPanel")}>{form}</OperationsFilterPanel>;

  return (
    <section className="overflow-hidden rounded-2xl border border-brand-200 bg-surface-card shadow-[0_8px_24px_-16px_rgba(147,51,234,0.35)] dark:border-brand-800">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-purple-100 bg-gradient-to-r from-purple-100 via-violet-50 to-fuchsia-50 px-5 py-4 text-purple-800 sm:px-6 dark:border-purple-900 dark:from-purple-950/60 dark:via-violet-950/40 dark:to-fuchsia-950/30 dark:text-purple-200">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/80 ring-1 ring-inset ring-purple-200/70 dark:bg-purple-900/40 dark:ring-purple-800"><CalendarRange aria-hidden="true" className="h-5 w-5 text-purple-600 dark:text-purple-300" /></span>
          <h1 className="text-xl font-bold text-purple-800 sm:text-2xl dark:text-purple-200">{pageTitle}</h1>
        </div>
        <span role="status" className="rounded-full border border-purple-200/70 bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-purple-700 dark:border-purple-800 dark:bg-purple-900/40 dark:text-purple-200">
          {isLoading ? t("list.loading") : t("list.resultCount", { count: resultCount })}
        </span>
      </header>
      <div className="bg-gradient-to-b from-brand-50/50 to-surface-card p-4 sm:p-5 dark:from-brand-950/20 dark:to-surface-card">{form}</div>
    </section>
  );
}

interface PaginationProps {
  onPageChange: (page: number) => void;
  page: number;
  totalPages: number;
}

export function BookingPagination({ onPageChange, page, totalPages }: PaginationProps) {
  const { t } = useTranslation("booking");
  if (totalPages <= 1) return null;

  const candidates = new Set([1, totalPages, page - 1, page, page + 1]);
  const pages = [...candidates].filter((item) => item >= 1 && item <= totalPages).sort((a, b) => a - b);

  return (
    <nav
      className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-ui-border bg-surface-card px-4 py-3 shadow-sm shadow-slate-950/5 dark:border-ui-border dark:bg-surface-card dark:shadow-none"
      aria-label={t("list.paginationAria")}
    >
      <p className="text-sm text-text-muted dark:text-text-muted">
        {t("list.page")} <span className="font-semibold text-text-primary dark:text-text-primary">{page}</span> / {totalPages}
      </p>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className="inline-flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-md border border-ui-border-strong text-text-secondary hover:bg-surface-base disabled:cursor-not-allowed disabled:opacity-40 dark:border-ui-border-strong dark:text-text-secondary dark:hover:bg-surface-elevated"
          aria-label={t("list.previousPage")}
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        {pages.map((item, index) => (
          <span key={item} className="contents">
            {index > 0 && item - pages[index - 1] > 1 ? <span className="px-1 text-text-muted dark:text-text-muted">...</span> : null}
            <button
              type="button"
              onClick={() => onPageChange(item)}
              aria-current={item === page ? "page" : undefined}
              className={`inline-flex h-11 min-w-11 sm:h-9 sm:min-w-9 items-center justify-center rounded-md px-2 text-sm font-semibold ${
                item === page
                  ? "bg-brand-700 text-white"
                  : "border border-ui-border-strong text-text-secondary hover:bg-surface-base dark:border-ui-border-strong dark:text-text-secondary dark:hover:bg-surface-elevated"
              }`}
            >
              {item}
            </button>
          </span>
        ))}
        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          className="inline-flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-md border border-ui-border-strong text-text-secondary hover:bg-surface-base disabled:cursor-not-allowed disabled:opacity-40 dark:border-ui-border-strong dark:text-text-secondary dark:hover:bg-surface-elevated"
          aria-label={t("list.nextPage")}
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </nav>
  );
}
