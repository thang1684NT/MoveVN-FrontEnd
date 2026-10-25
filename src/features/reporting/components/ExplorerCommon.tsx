import type { ReactNode } from "react";
import Button from "@/components/common/Button";

export const explorerControl = "w-full rounded-md border border-ui-border bg-surface-card px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-500/30";
export const explorerCell = "whitespace-nowrap px-4 py-3 align-top text-sm tabular-nums";
export function ExplorerState({ loading, error, retry }: { loading: boolean; error: string | null; retry: () => void }) {
  if (loading) return <p role="status" className="rounded-md bg-surface-subtle p-5 text-sm text-text-secondary">Đang tải dữ liệu…</p>;
  if (error) return <div role="alert" className="flex flex-wrap items-center gap-3 rounded-md border border-rose-200 p-5 text-sm text-rose-600"><p className="flex-1">{error}</p><Button variant="secondary" onClick={retry}>Thử lại</Button></div>;
  return null;
}
export function ExplorerTable({ headers, children, rightAlignedHeaders = [], centered = false, centeredHeaders = [] }: { headers: string[]; children: ReactNode; rightAlignedHeaders?: string[]; centered?: boolean; centeredHeaders?: string[] }) {
  return <><p className="mb-2 text-xs text-text-secondary sm:hidden">Vuốt ngang để xem đầy đủ bảng.</p><div className="ops-table-scroll overflow-x-auto rounded-md" tabIndex={0} role="region" aria-label={`Bảng ${headers.join(", ")}`}><table className={`w-full ${centered ? "min-w-[1080px] table-fixed text-center" : headers.length <= 2 ? "min-w-[320px]" : "min-w-[640px]"}`}><thead className="bg-surface-subtle"><tr>{headers.map(header => <th key={header} scope="col" className={`whitespace-nowrap px-4 py-3 text-xs font-semibold text-text-secondary ${centered || centeredHeaders.includes(header) ? "text-center" : rightAlignedHeaders.includes(header) ? "text-right" : "text-left"}`}>{header}</th>)}</tr></thead><tbody className="divide-y divide-ui-border">{children}</tbody></table></div></>;
}
export function EmptyExplorerRow({ columns }: { columns: number }) {
  return <tr><td colSpan={columns} className="p-8 text-center text-sm text-text-secondary">Không có dữ liệu phù hợp bộ lọc.</td></tr>;
}
export function ExplorerPagination({ page, pageSize, totalCount, onPage }: { page: number; pageSize: number; totalCount: number; onPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(totalCount / pageSize));
  const start = pages <= 7 || page <= 4 ? 1 : page >= pages - 3 ? pages - 4 : page - 1;
  const end = pages <= 7 ? pages : page <= 4 ? 5 : page >= pages - 3 ? pages : page + 1;
  const pageNumbers: (number | "start-gap" | "end-gap")[] = [
    ...(start > 1 ? [1, "start-gap" as const] : []),
    ...Array.from({ length: end - start + 1 }, (_, index) => start + index),
    ...(end < pages ? ["end-gap" as const, pages] : []),
  ];

  return <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-text-secondary">
    <span>{totalCount} kết quả{totalCount > 0 && ` · Trang ${page}/${pages}`}</span>
    {totalCount > 0 && <nav aria-label="Phân trang báo cáo" className="flex flex-wrap items-center gap-1.5">
      {pageNumbers.map(number => typeof number === "number" ? <Button
        key={number}
        type="button"
        variant={number === page ? "primary" : "outline"}
        size="sm"
        className="min-w-9 tabular-nums"
        aria-label={`Trang ${number}`}
        aria-current={number === page ? "page" : undefined}
        onClick={() => { if (number !== page) onPage(number); }}
      >{number}</Button> : <span key={number} aria-hidden="true" className="px-1">…</span>)}
    </nav>}
  </div>;
}
