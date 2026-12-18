import { useEffect, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowRight, ChevronLeft, ChevronRight, Clock3, Inbox, RefreshCw, Search, SlidersHorizontal, UserRound, X } from "lucide-react";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import { fieldClass, listViolations, panelClass, reasons, statusLabels, targetLabels, violationError, type ViolationPage, type ViolationReason } from "./violationService";
import { LoadingCards, StatusBadge, TargetIcon } from "./ViolationUI";

export default function ViolationListPage({ staff = false }: { staff?: boolean }) {
  const { t } = useTranslation("violations");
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
    listViolations(staff, { page, pageSize: 10, status, targetType, keyword, mine: assigned === "mine",
      unassigned: assigned === "unassigned", pendingAppeal: assigned === "appeal" }, c.signal)
      .then(setData).catch(e => { if (!c.signal.aborted) setError(violationError(e, t("errors.network"), t("errors.generic"))); })
      .finally(() => { if (!c.signal.aborted) setLoading(false); });
    return () => c.abort();
  }, [staff, page, status, targetType, keyword, assigned, reload, t]);
  function filter(key: string, value: string) { const next = new URLSearchParams(params); next.delete("page"); if (value) next.set(key, value); else next.delete(key); setParams(next); }
  return <div className="min-w-0 space-y-6 text-text-primary dark:text-text-primary">
    <DashboardHeader
      eyebrow=""
      title={staff ? t("list.titleStaff") : t("list.titleMine")}
      description={staff ? t("list.descriptionStaff") : t("list.descriptionMine")}
      actions={<Button variant="secondary" className="!rounded-xl" disabled={loading} onClick={() => setReload(x => x + 1)}>{loading ? <LoadingSpinner variant="inline" className="h-4 w-4" /> : <RefreshCw size={15} />}{t("list.refresh")}</Button>}
    />
    <section className={panelClass + " !p-0"} aria-label={t("list.filtersTitle")}><div className="flex flex-wrap items-center justify-between gap-2 border-b border-ui-border px-5 py-4 dark:border-ui-border"><h2 className="flex items-center gap-2 text-sm font-semibold"><SlidersHorizontal size={16} className="text-brand-500" />{t("list.filtersTitle")}</h2>{filtered && <button type="button" onClick={() => { setSearch(""); setParams({}); }} className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline dark:text-brand-300"><X size={13} />{t("list.clearFilters")}</button>}</div>
      <form className={"grid items-end gap-4 p-5 sm:grid-cols-2 " + (staff ? "xl:grid-cols-[1fr_1fr_1fr_1.5fr_auto]" : "xl:grid-cols-[1fr_1fr_1.5fr_auto]")} onSubmit={e => { e.preventDefault(); filter("keyword", search.trim()); }}>
        <label className="min-w-0 text-xs font-medium text-text-muted dark:text-text-secondary">{t("list.target")}<select aria-label={t("list.target")} className={fieldClass} value={targetType} onChange={e => filter("targetType", e.target.value)}><option value="">{t("list.allTargets")}</option>{Object.entries(targetLabels).map(([k, v]) => <option key={k} value={k}>{t(`target.${k}`, { defaultValue: v })}</option>)}</select></label>
        <label className="min-w-0 text-xs font-medium text-text-muted dark:text-text-secondary">{t("list.status")}<select aria-label={t("list.status")} className={fieldClass} value={status} onChange={e => filter("status", e.target.value)}><option value="">{t("list.allStatuses")}</option>{Object.entries(statusLabels).map(([k, v]) => <option key={k} value={k}>{t(`status.${k}`, { defaultValue: v })}</option>)}</select></label>
        {staff && <label className="min-w-0 text-xs font-medium text-text-muted dark:text-text-secondary">{t("list.assignment")}<select aria-label={t("list.assignment")} className={fieldClass} value={assigned} onChange={e => filter("assigned", e.target.value)}><option value="">{t("list.allAssignments")}</option><option value="mine">{t("list.assignedToMe")}</option><option value="unassigned">{t("list.unassigned")}</option><option value="appeal">{t("pendingAppeal")}</option></select></label>}
        <label className="min-w-0 text-xs font-medium text-text-muted dark:text-text-secondary">{t("list.searchLabel")}<input className={fieldClass} value={search} maxLength={100} onChange={e => setSearch(e.target.value)} placeholder={t("list.searchPlaceholder")} /></label><Button type="submit" className="!min-h-11 !rounded-xl"><Search size={16} />{t("list.searchSubmit")}</Button>
      </form>
    </section>
    {loading && <LoadingCards />}
    {error && <div role="alert" className={panelClass + " flex flex-wrap items-center justify-between gap-4 text-sm text-rose-600 dark:text-rose-300"}><p>{error}</p><Button variant="secondary" onClick={() => setReload(x => x + 1)}><RefreshCw size={15} />{t("list.retry")}</Button></div>}
    {data && <section className={panelClass + " !p-0"}><div className="flex flex-wrap items-center justify-between gap-2 border-b border-ui-border px-5 py-4 sm:px-6 dark:border-ui-border"><h2 className="flex items-center gap-2 text-sm font-semibold">{staff ? t("list.sectionStaff") : t("list.sectionMine")}<span className="rounded-md bg-brand-50 px-2 py-0.5 text-xs text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">{data.totalCount}</span></h2><p className="text-xs text-text-muted dark:text-text-muted">{t("list.resultCount", { count: data.totalCount })}</p></div>
      {data.items.length === 0 ? <div className="flex flex-col items-center px-6 py-14 text-center"><span className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-500 dark:bg-brand-500/10"><Inbox size={28} strokeWidth={1.5} /></span><h3 className="font-semibold">{t("list.emptyTitle")}</h3><p className="mt-2 max-w-sm text-sm leading-6 text-text-muted dark:text-text-muted">{filtered ? t("list.emptyFiltered") : t("list.emptyDefault")}</p>{filtered && <Button variant="link" className="mt-3" onClick={() => { setSearch(""); setParams({}); }}>{t("list.clearFilters")}</Button>}</div> : <div className="divide-y divide-ui-border dark:divide-ui-border">{data.items.map(item => <Link key={item.id} to={base + "/" + item.id} className="group flex items-start gap-3 p-5 transition hover:bg-brand-50/40 focus-visible:outline-brand-500 sm:gap-4 sm:px-6 dark:hover:bg-surface-card/[0.03]">
        <TargetIcon type={item.targetType} className="!h-10 !w-10 sm:!h-12 sm:!w-12" /><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center justify-between gap-2"><div className="min-w-0"><p className="mb-1 text-caption font-medium uppercase tracking-wider text-text-muted dark:text-text-muted">{t(`target.${item.targetType}`, { defaultValue: targetLabels[item.targetType] })} · #{item.id.slice(0, 8)}</p><h3 className="break-words font-semibold transition group-hover:text-brand-600 dark:group-hover:text-brand-300">{item.targetLabel}</h3></div><StatusBadge status={item.status} /></div>
          <p className="mt-2 text-sm text-text-secondary dark:text-text-secondary">{options.find(x => x.code === item.reason)?.label ?? item.reason}</p><div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-text-muted dark:text-text-muted"><span className="inline-flex items-center gap-1.5"><Clock3 size={13} />{new Date(item.createdAt).toLocaleString("vi-VN")}</span>{staff && <span className="inline-flex items-center gap-1.5"><UserRound size={13} />{item.assigneeName ?? t("list.noAssignee")}</span>}<span className="ml-auto inline-flex items-center gap-1 font-medium text-brand-600 dark:text-brand-300">{t("list.viewDetail")}<ArrowRight size={14} className="transition group-hover:translate-x-1" /></span></div>
        </div>
      </Link>)}</div>}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ui-border px-5 py-4 dark:border-ui-border"><span className="text-xs text-text-muted dark:text-text-muted">{t("list.pageLabel")} <strong className="text-text-primary dark:text-text-primary">{data.page}</strong> / {Math.max(data.totalPages, 1)}</span><div className="flex gap-2"><Button aria-label={t("list.previousPage")} size="sm" variant="secondary" className="!rounded-lg" disabled={page <= 1} onClick={() => setParams(p => { p.set("page", String(page - 1)); return p; })}><ChevronLeft size={15} /><span className="hidden sm:inline">{t("list.previousPage")}</span></Button><Button aria-label={t("list.nextPage")} size="sm" variant="secondary" className="!rounded-lg" disabled={page >= data.totalPages} onClick={() => setParams(p => { p.set("page", String(page + 1)); return p; })}><span className="hidden sm:inline">{t("list.nextPage")}</span><ChevronRight size={15} /></Button></div></div>
    </section>}
  </div>;
}
