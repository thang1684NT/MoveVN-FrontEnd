import OperationsFilterField from "@/components/operations/OperationsFilterField";
import { OperationsFilterPanel } from "@/components/operations/OperationsPanel";
import OperationsHero from "@/components/operations/OperationsHero";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight, Pencil, Plus, RefreshCw, Search, Trash2 } from "lucide-react";
import Alert from "@/components/common/Alert";
import Button from "@/components/common/Button";
import Modal from "@/components/common/Modal";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import {
  getAdminCmsPages,
  deleteAdminCmsPage,
  indexAdminCmsPage,
  updateAdminCmsPage,
  type CmsPageListItem,
} from "@/features/admin/services/adminCmsService";
import { showToast } from "@/components/common/toastStore";
import { getApiErrorCode, getApiErrorMessage } from "@/services/apiClient";
import { getFormatLocale } from "@/i18n/formatLocale";
import { CATEGORY_LABELS, CATEGORY_OPTIONS, CONTENT_TYPE_LABELS, CONTENT_TYPE_OPTIONS } from "@/features/cms/utils/labels";

const PAGE_SIZE = 10;

const STATUS_META: Record<string, { key: string; className: string }> = {
  PUBLISHED: {
    key: "cmsCommon.statuses.PUBLISHED",
    className: "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-300",
  },
  DRAFT: {
    key: "cmsCommon.statuses.DRAFT",
    className: "bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-300",
  },
};

export function CmsStatusBadge({ status }: { status: string }) {
  const { t } = useTranslation("admin");
  const meta = STATUS_META[status];
  if (!meta) {
    return (
      <span className="inline-flex items-center rounded-full bg-surface-subtle px-2 py-0.5 text-xs font-semibold text-text-secondary ring-1 ring-inset ring-slate-500/20 dark:bg-surface-elevated dark:text-text-muted">
        {status}
      </span>
    );
  }
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${meta.className}`}>
      {t(meta.key)}
    </span>
  );
}

function EnStatusBadge({ state }: { state?: string | null }) {
  const { t } = useTranslation("admin");
  if (state === "ok") {
    return (
      <span
        className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-300"
        title={t("cmsCommon.enState.ok")}
      >
        {t("cmsCommon.enBadge.ok")}
      </span>
    );
  }
  if (state === "stale") {
    return (
      <span
        className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700 ring-1 ring-inset ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-300"
        title={t("cmsCommon.enState.stale")}
      >
        {t("cmsCommon.enBadge.stale")}
      </span>
    );
  }
  return (
    <span className="text-xs text-text-muted" title={t("cmsCommon.enState.missing")}>
      —
    </span>
  );
}

export default function AdminCmsPagesPage() {
  const { t } = useTranslation("admin");
  const navigate = useNavigate();
  const [items, setItems] = useState<CmsPageListItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [keyword, setKeyword] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const [embeddingId, setEmbeddingId] = useState<number | null>(null);

  const load = useCallback(async (p: number, kw: string, st: string, tp: string, cat: string) => {
    setIsLoading(true); setError(null);
    try {
      const result = await getAdminCmsPages(kw || undefined, p, PAGE_SIZE, {
        status: st || undefined,
        contentType: tp || undefined,
        category: cat || undefined,
      });
      setItems(result.items); setTotalCount(result.totalCount); setPage(result.page); setTotalPages(result.totalPages);
    } catch { setError("cmsPages.loadError"); }
    finally { setIsLoading(false); }
  }, []);

  useEffect(() => { void load(1, "", "", "", ""); }, [load]);

  function handleSearch() { setPage(1); void load(1, keyword, statusFilter, typeFilter, categoryFilter); }

  function goToPage(p: number) {
    if (p < 1 || p > totalPages) return;
    setPage(p); void load(p, keyword, statusFilter, typeFilter, categoryFilter);
  }

  function handleToggleActive(item: CmsPageListItem) {
    const newActive = !item.isActive;
    setItems((prev) => prev.map((i) => i.id === item.id ? { ...i, isActive: newActive } : i));
    updateAdminCmsPage(item.id, { title: item.title, content: item.content, isActive: newActive, expectedVersion: item.version })
      .then((updated) => {
        setItems((prev) => prev.map((i) =>
          i.id === item.id
            ? { ...i, isActive: updated.isActive, status: updated.status, version: updated.version }
            : i,
        ));
        showToast({
          type: "success",
          title: newActive ? t("cmsPages.toasts.activated") : t("cmsPages.toasts.deactivated"),
          message: newActive
            ? t("cmsPages.toasts.activatedMessage", { title: item.title })
            : t("cmsPages.toasts.deactivatedMessage", { title: item.title }),
        });
      })
      .catch((err) => {
        if (getApiErrorCode(err) === "CMS_11003") {
          showToast({ type: "error", title: t("cmsPages.toasts.conflict"), message: t("cmsPages.toasts.conflictMessage") });
          void load(page, keyword, statusFilter, typeFilter, categoryFilter);
          return;
        }
        setItems((prev) => prev.map((i) => i.id === item.id ? { ...i, isActive: !newActive } : i));
        showToast({ type: "error", title: t("cmsPages.toasts.failed"), message: t("cmsPages.toasts.toggleFailed") });
      });
  }

  async function handleDelete(id: number) {
    try {
      await deleteAdminCmsPage(id);
      showToast({ type: "success", title: t("cmsPages.toasts.deleted"), message: t("cmsPages.toasts.deletedMessage") });
      setConfirmDelete(null);
      const result = await getAdminCmsPages(keyword || undefined, page, PAGE_SIZE, {
        status: statusFilter || undefined,
        contentType: typeFilter || undefined,
        category: categoryFilter || undefined,
      });
      if (page > result.totalPages && result.totalPages > 0) {
        setPage(result.totalPages);
        void load(result.totalPages, keyword, statusFilter, typeFilter, categoryFilter);
      } else {
        setItems(result.items); setTotalCount(result.totalCount); setPage(result.page); setTotalPages(result.totalPages);
      }
      } catch { showToast({ type: "error", title: t("cmsPages.toasts.deleteFailed"), message: t("cmsPages.toasts.deleteFailedMessage") }); }
  }

  async function handleIndexEmbedding(item: CmsPageListItem) {
    if (embeddingId !== null || item.status !== "PUBLISHED" || !item.isActive) return;
    setEmbeddingId(item.id);
    try {
      await indexAdminCmsPage(item.id);
      showToast({
        type: "success",
        title: t("cmsPages.toasts.embeddingQueuedTitle"),
        message: t("cmsPages.toasts.embeddingQueuedMessage", { title: item.title }),
      });
    } catch (err) {
      showToast({
        type: "error",
        title: t("cmsPages.toasts.embeddingFailedTitle"),
        message: getApiErrorMessage(err, t("cmsPages.toasts.embeddingFailedMessage")),
      });
    } finally {
      setEmbeddingId(null);
    }
  }

  const pageNumbers = useMemo(() => {
    const pages: (number | "...")[] = [];
    if (totalPages <= 7) { for (let i = 1; i <= totalPages; i++) pages.push(i); }
    else {
      pages.push(1);
      if (page > 3) pages.push("...");
      for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) pages.push(i);
      if (page < totalPages - 2) pages.push("...");
      pages.push(totalPages);
    }
    return pages;
  }, [page, totalPages]);

  function optionLabel(map: Record<string, string>, code: string | null | undefined) {
    const key = code ? map[code] : undefined;
    return key ? t(key) : code ?? "-";
  }

  return (
    <div className="space-y-5">
      <OperationsHero>
<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-text-primary">{t("cmsPages.title")}</h1>
          <p className="mt-1 text-sm text-text-muted">{t("cmsPages.description")}</p>
        </div>
        <Button onClick={() => navigate("/admin/cms-pages/create")}><Plus className="h-4 w-4" /> {t("cmsPages.create")}</Button>
      </div>
      </OperationsHero>

      {error && <Alert variant="error">{t(error)}</Alert>}

      <>
      <OperationsFilterPanel title={t("cmsPages.filtersTitle")}>
<div className="flex flex-wrap items-end gap-3  ">
          <OperationsFilterField label={t("ui.keyword")}><div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input
              ref={searchRef}
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              placeholder={t("cmsPages.searchPlaceholder")}
              className="h-9 w-full rounded-md border border-ui-border-strong bg-surface-card pl-9 pr-3 text-sm text-text-primary placeholder-text-muted outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
            />
          </div></OperationsFilterField>
          <button type="button" onClick={handleSearch} className="inline-flex h-9 items-center gap-1.5 rounded-md bg-brand-700 px-4 text-sm font-medium text-white transition-colors hover:bg-brand-800">
            <Search className="h-4 w-4" /> {t("ui.search")}
          </button>
          <OperationsFilterField label={t("cmsPages.status")}><select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); void load(1, keyword, e.target.value, typeFilter, categoryFilter); }}
            className="h-9 rounded-md border border-ui-border-strong bg-surface-card px-2 text-sm text-text-secondary outline-none focus:border-brand-500"
            aria-label={t("cmsPages.status")}
          >
            <option value="">{t("cmsPages.allStatuses")}</option>
            <option value="PUBLISHED">{t("cmsCommon.statuses.PUBLISHED")}</option>
            <option value="DRAFT">{t("cmsCommon.statuses.DRAFT")}</option>
          </select></OperationsFilterField>
          <OperationsFilterField label={t("cmsPages.contentType")}><select
            value={typeFilter}
            onChange={(e) => { setTypeFilter(e.target.value); setPage(1); void load(1, keyword, statusFilter, e.target.value, categoryFilter); }}
            className="h-9 rounded-md border border-ui-border-strong bg-surface-card px-2 text-sm text-text-secondary outline-none focus:border-brand-500"
            aria-label={t("cmsPages.contentType")}
          >
            <option value="">{t("cmsPages.allTypes")}</option>
            {CONTENT_TYPE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{t(o.label)}</option>
            ))}
          </select></OperationsFilterField>
          <OperationsFilterField label={t("cmsPages.category")}><select
            value={categoryFilter}
            onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); void load(1, keyword, statusFilter, typeFilter, e.target.value); }}
            className="h-9 rounded-md border border-ui-border-strong bg-surface-card px-2 text-sm text-text-secondary outline-none focus:border-brand-500"
            aria-label={t("cmsPages.category")}
          >
            <option value="">{t("cmsPages.allCategories")}</option>
            {CATEGORY_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{t(o.label)}</option>
            ))}
          </select></OperationsFilterField>
        </div>
      </OperationsFilterPanel>
<div className="ops-card overflow-hidden rounded-md border border-ui-border bg-surface-card">


        <div className="flex items-center justify-between border-b border-ui-border px-4 py-3">
          <div className="text-sm font-medium text-text-secondary">{t("cmsPages.count", { count: totalCount })}</div>
          {isLoading && <LoadingSpinner variant="inline" className="h-4 w-4" />}
        </div>

        <div className="ops-table-scroll overflow-x-auto">
          <table className="min-w-[960px] ops-data-table w-full table-fixed divide-y divide-ui-border text-sm">
            <thead className="sticky top-0 z-10 bg-surface-base text-left text-xs font-semibold uppercase text-text-muted shadow-[0_1px_0_0_#e2e8f0]">
              <tr>
                <th className="w-[20%] px-4 py-3">{t("cmsPages.columns.title")}</th>
                <th className="w-[17%] px-4 py-3">{t("cmsPages.columns.slug")}</th>
                <th className="w-[9%] px-4 py-3">{t("cmsPages.columns.type")}</th>
                <th className="w-[10%] px-4 py-3">{t("cmsPages.columns.category")}</th>
                <th className="w-[10%] px-4 py-3">{t("cmsPages.columns.status")}</th>
                <th className="w-[8%] px-4 py-3">{t("cmsPages.columns.en")}</th>
                <th className="w-[5%] px-4 py-3">{t("cmsPages.columns.order")}</th>
                <th className="w-[6%] px-4 py-3">{t("cmsPages.columns.active")}</th>
                <th className="w-[8%] px-4 py-3">{t("cmsPages.columns.updated")}</th>
                <th className="w-[7%] px-4 py-3 text-center">{t("cmsPages.columns.actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ui-border">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-surface-base">
                  <td className="truncate px-4 py-3 font-medium text-text-primary" title={item.title}>{item.title}</td>
                  <td className="truncate px-4 py-3 text-text-muted" title={item.slug}>{item.slug}</td>
                  <td className="truncate px-4 py-3 text-text-muted">{optionLabel(CONTENT_TYPE_LABELS, item.contentType)}</td>
                  <td className="truncate px-4 py-3 text-text-muted">{optionLabel(CATEGORY_LABELS, item.category)}</td>
                  <td className="px-4 py-3"><CmsStatusBadge status={item.status} /></td>
                  <td className="px-4 py-3"><EnStatusBadge state={item.enState} /></td>
                  <td className="px-4 py-3 text-text-muted">{item.displayOrder}</td>
                  <td className="px-4 py-3">
                    <button type="button" onClick={() => handleToggleActive(item)} className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-brand-400 focus:ring-offset-2 ${item.isActive ? "bg-brand-600" : "bg-slate-300"}`} role="switch" aria-checked={item.isActive}>
                      <span className={`inline-block h-5 w-5 rounded-full bg-surface-card shadow-sm ring-0 transition-transform ${item.isActive ? "translate-x-5" : "translate-x-0"}`} />
                    </button>
                  </td>
                  <td className="px-4 py-3 text-text-muted">{new Date(item.updatedAt).toLocaleDateString(getFormatLocale())}</td>
                  <td className="px-4 py-3 text-center">
                    <div className="flex gap-1 justify-center">
                      <button type="button" onClick={() => navigate(`/admin/cms-pages/${item.id}/edit`)} title={t("ui.edit")} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-brand-700 transition-colors hover:bg-brand-50 hover:text-brand-800">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleIndexEmbedding(item)}
                        disabled={embeddingId !== null || item.status !== "PUBLISHED" || !item.isActive}
                        title={t("cmsPages.embedding.index")}
                        aria-label={t("cmsPages.embedding.index")}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-violet-700 transition-colors hover:bg-violet-50 hover:text-violet-800 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {embeddingId === item.id ? <LoadingSpinner variant="inline" className="h-4 w-4" /> : <RefreshCw className="h-4 w-4" />}
                      </button>
                      <button type="button" onClick={() => setConfirmDelete(item.id)} title={t("ui.delete")} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-red-600 transition-colors hover:bg-red-50 hover:text-red-700">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!isLoading && items.length === 0 && (
                <tr><td colSpan={10} className="px-4 py-10 text-center text-sm text-text-muted">{t("cmsPages.empty")}</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-ui-border px-4 py-3">
            <div className="text-sm text-text-muted">{t("cmsPages.page", { page, total: totalPages })}</div>
            <div className="flex items-center gap-1">
              <button aria-label={t("ui.previous")} type="button" disabled={page <= 1} onClick={() => goToPage(page - 1)} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeft className="h-4 w-4" /></button>
              {pageNumbers.map((p, i) => p === "..." ? <span key={`e-${i}`} className="flex h-8 w-8 items-center justify-center text-sm text-text-muted">...</span> : (
                <button key={p} type="button" onClick={() => goToPage(p as number)} className={`inline-flex h-8 w-8 items-center justify-center rounded-md text-sm font-medium transition-colors ${p === page ? "bg-brand-700 text-white" : "text-text-secondary hover:bg-surface-subtle"}`}>{p}</button>
              ))}
              <button aria-label={t("ui.next")} type="button" disabled={page >= totalPages} onClick={() => goToPage(page + 1)} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button>
            </div>
          </div>
        )}
      </div>
      </>

      <Modal isOpen={confirmDelete !== null} onClose={() => setConfirmDelete(null)} title={t("ui.deleteTitle")}>
        <p className="text-sm text-text-secondary">{t("cmsPages.deleteMessage")}</p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmDelete(null)}>{t("ui.cancel")}</Button>
          <Button onClick={() => confirmDelete !== null && handleDelete(confirmDelete)} variant="danger">{t("ui.delete")}</Button>
        </div>
      </Modal>
    </div>
  );
}
