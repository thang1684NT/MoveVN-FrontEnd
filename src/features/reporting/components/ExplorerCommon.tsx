import type { ReactNode } from "react";
import Button from "@/components/common/Button";

export const explorerControl = "w-full rounded-md border border-ui-border bg-surface-card px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-500/30";
export const explorerCell = "whitespace-nowrap px-4 py-3 align-top text-sm tabular-nums";
export function ExplorerState({ loading, error, retry }: { loading: boolean; error: string | null; retry: () => void }) {
  if (loading) return <p role="status" className="rounded-md bg-surface-subtle p-5 text-sm text-text-secondary">Đang tải dữ liệu…</p>;
  if (error) return <div role="alert" className="flex flex-wrap items-center gap-3 rounded-md border border-rose-200 p-5 text-sm text-rose-600"><p className="flex-1">{error}</p><Button variant="secondary" onClick={retry}>Thử lại</Button></div>;
  return null;
}
export function ExplorerTable({ headers, children }: { headers: string[]; children: ReactNode }) {
  return <><p className="mb-2 text-xs text-text-secondary sm:hidden">Vuốt ngang để xem đầy đủ bảng.</p><div className="overflow-x-auto rounded-md" tabIndex={0} role="region" aria-label={`Bảng ${headers.join(", ")}`}><table className={`w-full ${headers.length <= 2 ? "min-w-[320px]" : "min-w-[640px]"}`}><thead className="bg-surface-subtle"><tr>{headers.map(header => <th key={header} scope="col" className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold text-text-secondary">{header}</th>)}</tr></thead><tbody className="divide-y divide-ui-border">{children}</tbody></table></div></>;
}
export function EmptyExplorerRow({ columns }: { columns: number }) {
  return <tr><td colSpan={columns} className="p-8 text-center text-sm text-text-secondary">Không có dữ liệu phù hợp bộ lọc.</td></tr>;
}
export function ExplorerPagination({ page, pageSize, totalCount, onPage }: { page: number; pageSize: number; totalCount: number; onPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(totalCount / pageSize));
  return <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-text-secondary"><span>{totalCount} kết quả · Trang {page}/{pages}</span><div className="flex gap-2"><Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Trước</Button><Button variant="outline" size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Sau</Button></div></div>;
}
