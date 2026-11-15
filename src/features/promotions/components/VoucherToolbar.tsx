import { Search } from "lucide-react";

export type VoucherToolbarFilter<T extends string> = { value: T; label: string; count: number };
export type VoucherToolbarSort<T extends string> = { value: T; label: string };

type VoucherToolbarProps<TFilter extends string, TSort extends string> = {
  activeFilter: TFilter;
  ariaLabel: string;
  filters: VoucherToolbarFilter<TFilter>[];
  onFilterChange: (value: TFilter) => void;
  onSearchChange: (value: string) => void;
  onSortChange: (value: TSort) => void;
  search: string;
  searchAria: string;
  searchPlaceholder: string;
  sort: TSort;
  sortAria: string;
  sortLabel: string;
  sortOptions: VoucherToolbarSort<TSort>[];
};

/** Thanh tìm kiếm / lọc / sắp xếp dùng chung cho trang săn voucher và ví voucher. */
export default function VoucherToolbar<TFilter extends string, TSort extends string>({
  activeFilter,
  ariaLabel,
  filters,
  onFilterChange,
  onSearchChange,
  onSortChange,
  search,
  searchAria,
  searchPlaceholder,
  sort,
  sortAria,
  sortLabel,
  sortOptions,
}: VoucherToolbarProps<TFilter, TSort>) {
  return (
    <section aria-label={ariaLabel} className="rounded-lg border border-ui-border bg-surface-card p-4 shadow-xs dark:border-ui-border dark:bg-surface-elevated">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <label className="relative block min-w-0 flex-1 xl:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
          <input
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchAria}
            className="h-11 w-full rounded-lg border border-ui-border bg-surface-base pl-10 pr-3 text-sm font-medium text-text-primary outline-none transition placeholder:font-normal placeholder:text-text-muted focus:border-brand-400 focus:bg-surface-card focus:ring-2 focus:ring-brand-100 dark:border-ui-border dark:bg-surface-elevated dark:text-white dark:focus:bg-surface-elevated dark:focus:ring-brand-500/10"
          />
        </label>

        <div className="hide-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {filters.map((item) => {
            const active = activeFilter === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => onFilterChange(item.value)}
                aria-pressed={active}
                className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition ${active ? "bg-brand-700 text-white shadow-sm" : "bg-surface-subtle text-text-secondary hover:bg-surface-subtle dark:bg-surface-elevated dark:text-text-secondary dark:hover:bg-surface-subtle"}`}
              >
                {item.label}
                <span className={active ? "text-brand-100" : "text-text-muted"}>({item.count})</span>
              </button>
            );
          })}
        </div>

        <label className="flex shrink-0 items-center gap-2 text-xs font-semibold text-text-muted dark:text-text-muted">
          <span className="hidden sm:inline">{sortLabel}</span>
          <select
            value={sort}
            onChange={(event) => onSortChange(event.target.value as TSort)}
            aria-label={sortAria}
            className="h-10 rounded-lg border border-ui-border bg-surface-base px-3 text-xs font-semibold text-text-secondary outline-none focus:border-brand-400 dark:border-ui-border dark:bg-surface-elevated dark:text-text-secondary"
          >
            {sortOptions.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </label>
      </div>
    </section>
  );
}
