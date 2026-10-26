import { useEffect, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { ArrowRight, ChevronLeft, ChevronRight, Clock3, Inbox, RefreshCw, Search, SlidersHorizontal, UserRound, X } from "lucide-react";
import Button from "@/components/common/Button";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import { fieldClass, listViolations, panelClass, reasons, statusLabels, targetLabels, violationError, type ViolationPage, type ViolationReason } from "./violationService";
import { LoadingCards, StatusBadge, TargetIcon } from "./ViolationUI";

export default function ViolationListPage({ staff = false }: { staff?: boolean }) {
  const [params, setParams] = useSearchParams(); const location = useLocation();
  const [data, setData] = useState<ViolationPage | null>(null); const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  const [options, setOptions] = useState<ViolationReason[]>([]); const [reload, setReload] = useState(0);
  const page = Math.max(1, Number(params.get("page")) || 1); const status = params.get("status") ?? ""; const targetType = params.get("targetType") ?? "";
  const keyword = params.get("keyword") ?? ""; const assigned = params.get("assigned") ?? "";
  const [search, setSearch] = useState(keyword);
  const filtered = !!(status || targetType || keyword || assigned);
  const base = staff ? (location.pathname.startsWith("/staff") ? "/staff/violations" : "/admin/violations") : "/my-violations";
  useEffect(() => { setSearch(keyword); }, [keyword]);
  useEffect(() => { const c = new AbortController(); reasons(c.signal).then(setOptions).catch(() => {}); return () => c.abort(); }, []);
  useEffect(() => {
    const c = new AbortController(); setLoading(true); setError(""); setData(null);
    listViolations(staff, { page, pageSize: 10, status, targetType, keyword, mine: assigned === "mine", unassigned: assigned === "unassigned" }, c.signal)
      .then(setData).catch(e => { if (!c.signal.aborted) setError(violationError(e)); })
      .finally(() => { if (!c.signal.aborted) setLoading(false); });
    return () => c.abort();
  }, [staff, page, status, targetType, keyword, assigned, reload]);
  function filter(key: string, value: string) { const next = new URLSearchParams(params); next.delete("page"); if (value) next.set(key, value); else next.delete(key); setParams(next); }
  return <div className="min-w-0 space-y-6 text-text-primary dark:text-text-primary">
    <DashboardHeader
      eyebrow=""
      title={staff ? "Xử lý báo cáo vi phạm" : "Báo cáo vi phạm của tôi"}
      description={staff ? "Tiếp nhận, xác minh và theo dõi kết quả xử lý báo cáo vi phạm." : "Theo dõi tiến trình xác minh và kết quả xử lý các phản ánh đã gửi."}
      actions={<Button variant="secondary" className="!rounded-xl" disabled={loading} onClick={() => setReload(x => x + 1)}><RefreshCw size={15} className={loading ? "animate-spin" : ""} />Làm mới</Button>}
    />
    <section className={panelClass + " !p-0"} aria-label="Bộ lọc báo cáo"><div className="flex flex-wrap items-center justify-between gap-2 border-b border-ui-border px-5 py-4 dark:border-ui-border"><h2 className="flex items-center gap-2 text-sm font-semibold"><SlidersHorizontal size={16} className="text-brand-500" />Bộ lọc báo cáo</h2>{filtered && <button type="button" onClick={() => { setSearch(""); setParams({}); }} className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline dark:text-brand-300"><X size={13} />Xóa bộ lọc</button>}</div>
      <form className={"grid items-end gap-4 p-5 sm:grid-cols-2 " + (staff ? "xl:grid-cols-[1fr_1fr_1fr_1.5fr_auto]" : "xl:grid-cols-[1fr_1fr_1.5fr_auto]")} onSubmit={e => { e.preventDefault(); filter("keyword", search.trim()); }}>
        <label className="min-w-0 text-xs font-medium text-text-muted dark:text-text-secondary">Đối tượng<select aria-label="Đối tượng" className={fieldClass} value={targetType} onChange={e => filter("targetType", e.target.value)}><option value="">Tất cả đối tượng</option>{Object.entries(targetLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="min-w-0 text-xs font-medium text-text-muted dark:text-text-secondary">Trạng thái<select aria-label="Trạng thái" className={fieldClass} value={status} onChange={e => filter("status", e.target.value)}><option value="">Tất cả trạng thái</option>{Object.entries(statusLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        {staff && <label className="min-w-0 text-xs font-medium text-text-muted dark:text-text-secondary">Phân công<select aria-label="Phân công" className={fieldClass} value={assigned} onChange={e => filter("assigned", e.target.value)}><option value="">Tất cả hồ sơ</option><option value="mine">Tôi phụ trách</option><option value="unassigned">Chưa tiếp nhận</option></select></label>}
        <label className="min-w-0 text-xs font-medium text-text-muted dark:text-text-secondary">Tên / mã đối tượng<input className={fieldClass} value={search} maxLength={100} onChange={e => setSearch(e.target.value)} placeholder="Tên, biển số, mã booking…" /></label><Button type="submit" className="!min-h-11 !rounded-xl"><Search size={16} />Tìm kiếm</Button>
      </form>
    </section>
    {loading && <LoadingCards />}
    {error && <div role="alert" className={panelClass + " flex flex-wrap items-center justify-between gap-4 text-sm text-rose-600 dark:text-rose-300"}><p>{error}</p><Button variant="secondary" onClick={() => setReload(x => x + 1)}><RefreshCw size={15} />Thử lại</Button></div>}
    {data && <section className={panelClass + " !p-0"}><div className="flex flex-wrap items-center justify-between gap-2 border-b border-ui-border px-5 py-4 sm:px-6 dark:border-ui-border"><h2 className="flex items-center gap-2 text-sm font-semibold">{staff ? "Danh sách hồ sơ" : "Phản ánh đã gửi"}<span className="rounded-md bg-brand-50 px-2 py-0.5 text-xs text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">{data.totalCount}</span></h2><p className="text-xs text-text-muted dark:text-text-muted">{data.totalCount} báo cáo phù hợp</p></div>
      {data.items.length === 0 ? <div className="flex flex-col items-center px-6 py-14 text-center"><span className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-500 dark:bg-brand-500/10"><Inbox size={28} strokeWidth={1.5} /></span><h3 className="font-semibold">Chưa có báo cáo phù hợp</h3><p className="mt-2 max-w-sm text-sm leading-6 text-text-muted dark:text-text-muted">{filtered ? "Thử thay đổi hoặc xóa bộ lọc để tìm hồ sơ bạn cần." : "Bạn có thể gửi báo cáo từ hồ sơ tài khoản, chi tiết xe hoặc booking."}</p>{filtered && <Button variant="link" className="mt-3" onClick={() => { setSearch(""); setParams({}); }}>Xóa bộ lọc</Button>}</div> : <div className="divide-y divide-ui-border dark:divide-ui-border">{data.items.map(item => <Link key={item.id} to={base + "/" + item.id} className="group flex items-start gap-3 p-5 transition hover:bg-brand-50/40 focus-visible:outline-brand-500 sm:gap-4 sm:px-6 dark:hover:bg-surface-card/[0.03]">
        <TargetIcon type={item.targetType} className="!h-10 !w-10 sm:!h-12 sm:!w-12" /><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center justify-between gap-2"><div className="min-w-0"><p className="mb-1 text-caption font-medium uppercase tracking-wider text-text-muted dark:text-text-muted">{targetLabels[item.targetType]} · #{item.id.slice(0, 8)}</p><h3 className="break-words font-semibold transition group-hover:text-brand-600 dark:group-hover:text-brand-300">{item.targetLabel}</h3></div><StatusBadge status={item.status} /></div>
          <p className="mt-2 text-sm text-text-secondary dark:text-text-secondary">{options.find(x => x.code === item.reason)?.label ?? item.reason}</p><div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-text-muted dark:text-text-muted"><span className="inline-flex items-center gap-1.5"><Clock3 size={13} />{new Date(item.createdAt).toLocaleString("vi-VN")}</span>{staff && <span className="inline-flex items-center gap-1.5"><UserRound size={13} />{item.assigneeName ?? "Chưa có người phụ trách"}</span>}<span className="ml-auto inline-flex items-center gap-1 font-medium text-brand-600 dark:text-brand-300">Xem hồ sơ<ArrowRight size={14} className="transition group-hover:translate-x-1" /></span></div>
        </div>
      </Link>)}</div>}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ui-border px-5 py-4 dark:border-ui-border"><span className="text-xs text-text-muted dark:text-text-muted">Trang <strong className="text-text-primary dark:text-text-primary">{data.page}</strong> / {Math.max(data.totalPages, 1)}</span><div className="flex gap-2"><Button aria-label="Trang trước" size="sm" variant="secondary" className="!rounded-lg" disabled={page <= 1} onClick={() => setParams(p => { p.set("page", String(page - 1)); return p; })}><ChevronLeft size={15} /><span className="hidden sm:inline">Trang trước</span></Button><Button aria-label="Trang sau" size="sm" variant="secondary" className="!rounded-lg" disabled={page >= data.totalPages} onClick={() => setParams(p => { p.set("page", String(page + 1)); return p; })}><span className="hidden sm:inline">Trang sau</span><ChevronRight size={15} /></Button></div></div>
    </section>}
  </div>;
}
