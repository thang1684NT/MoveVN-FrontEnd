import { useMemo } from "react";
import { useTranslation } from "react-i18next";

interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  label?: string;
}

export default function Pagination({ page, totalPages, onPageChange, label }: PaginationProps) {
  const { t } = useTranslation("common");
  const pageNumbers = useMemo<(number | "...")[]>(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages: (number | "...")[] = [1];
    if (page > 3) pages.push("...");
    for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) {
      pages.push(i);
    }
    if (page < totalPages - 2) pages.push("...");
    pages.push(totalPages);
    return pages;
  }, [page, totalPages]);

  if (totalPages <= 1) return null;

  const goToPage = (p: number) => {
    if (p < 1 || p > totalPages || p === page) return;
    onPageChange(p);
  };

  return (
    <nav aria-label={t("pagination")} className="p-4 border-t border-ui-border dark:border-ui-border flex flex-wrap justify-between items-center gap-3">
      <span className="text-xs text-text-muted">
        {label ?? t("showingPage", { page, totalPages })}
      </span>
      <div className="flex max-w-full flex-wrap items-center gap-1">
        <button
          type="button"
          disabled={page === 1}
          onClick={() => goToPage(page - 1)}
          className="min-h-11 px-3 py-1.5 text-sm sm:min-h-9 font-semibold rounded-lg bg-surface-subtle text-text-secondary hover:bg-surface-subtle disabled:opacity-40 disabled:cursor-not-allowed dark:bg-surface-elevated dark:text-text-secondary dark:hover:bg-surface-subtle"
        >
          {t("previousPage")}
        </button>
        {pageNumbers.map((p, i) =>
          p === "..." ? (
            <span key={`ellipsis-${i}`} className="px-1 text-xs text-text-muted">
              ...
            </span>
          ) : (
            <button
              key={p}
              type="button"
              aria-current={p === page ? "page" : undefined}
              onClick={() => goToPage(p)}
              className={
                p === page
                  ? "min-w-11 h-11 sm:min-w-9 sm:h-9 px-2.5 text-xs font-bold rounded-lg shadow ui-primary"
                  : "min-w-11 h-11 sm:min-w-9 sm:h-9 px-2.5 text-xs font-semibold rounded-lg bg-surface-subtle text-text-secondary hover:bg-surface-subtle dark:bg-surface-elevated dark:text-text-secondary dark:hover:bg-surface-subtle"
              }
            >
              {p}
            </button>
          ),
        )}
        <button
          type="button"
          disabled={page === totalPages}
          onClick={() => goToPage(page + 1)}
          className="min-h-11 px-3 py-1.5 text-sm sm:min-h-9 font-semibold rounded-lg border border-ui-border bg-surface-card text-text-secondary hover:bg-surface-hover disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {t("nextPage")}
        </button>
      </div>
    </nav>
  );
}
