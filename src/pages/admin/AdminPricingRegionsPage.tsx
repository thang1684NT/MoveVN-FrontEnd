import OperationsFilterField from "@/components/operations/OperationsFilterField";
import { OperationsFilterPanel } from "@/components/operations/OperationsPanel";
import OperationsHero from "@/components/operations/OperationsHero";
import { ChevronLeft, ChevronRight, Pencil, Plus, Search } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import Alert from "@/components/common/Alert";
import ActiveToggle from "@/components/common/ActiveToggle";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Modal from "@/components/common/Modal";
import { createPricingRegion, getPricingRegions, updatePricingRegion } from "@/features/pricingRegions/services/pricingRegionService";
import type { PricingRegionResponse } from "@/features/pricingRegions/types";

const PAGE_SIZE = 10;

export default function AdminPricingRegionsPage() {
  const { t } = useTranslation("admin");
  const [items, setItems] = useState<PricingRegionResponse[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [keyword, setKeyword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editItem, setEditItem] = useState<PricingRegionResponse | null>(null);
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [coefficient, setCoefficient] = useState("1.00");
  const [isActive, setIsActive] = useState(true);
  const [formError, setFormError] = useState("");

  const load = useCallback(async (nextPage = page) => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await getPricingRegions({ page: nextPage, pageSize: PAGE_SIZE, keyword: keyword || undefined });
      setItems(result.items);
      setPage(result.page);
      setTotalPages(result.totalPages || 1);
    } catch {
      setError("pricingRegions.loadError");
    } finally {
      setIsLoading(false);
    }
  }, [keyword, page]);

  useEffect(() => { void load(1); }, []);

  function goToPage(nextPage: number) {
    if (nextPage < 1 || nextPage > totalPages) return;
    void load(nextPage);
  }

  const pageNumbers = useMemo(() => {
    const pages: (number | "...")[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (page > 3) pages.push("...");
      for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) pages.push(i);
      if (page < totalPages - 2) pages.push("...");
      pages.push(totalPages);
    }
    return pages;
  }, [page, totalPages]);

  async function handleToggleActive(item: PricingRegionResponse) {
    await updatePricingRegion(item.id, { code: item.code, description: item.description, coefficient: item.coefficient, isActive: !item.isActive });
    void load(page);
  }

  function openCreate() {
    setEditItem(null);
    setCode("");
    setDescription("");
    setCoefficient("1.00");
    setIsActive(true);
    setFormError("");
    setModalOpen(true);
  }

  function openEdit(item: PricingRegionResponse) {
    setEditItem(item);
    setCode(item.code);
    setDescription(item.description ?? "");
    setCoefficient(String(item.coefficient));
    setIsActive(item.isActive);
    setFormError("");
    setModalOpen(true);
  }

  async function handleSave() {
    if (!/^[A-Za-z0-9_-]{1,50}$/.test(code.trim())) {
      setFormError("pricingRegions.invalidCode");
      return;
    }
    const coeff = Number(coefficient);
    if (isNaN(coeff) || coeff <= 0) {
      setFormError("pricingRegions.invalidCoefficient");
      return;
    }

    try {
      if (editItem) {
        await updatePricingRegion(editItem.id, { code: code.trim(), description: description.trim() || null, coefficient: coeff, isActive });
      } else {
        await createPricingRegion({ code: code.trim(), description: description.trim() || null, coefficient: coeff });
      }
      setModalOpen(false);
      void load(page);
    } catch {
      setFormError("pricingRegions.saveFailed");
    }
  }

  return (
    <div className="space-y-5">
      <OperationsHero>
<div className="flex w-full flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-text-primary">{t("pricingRegions.title")}</h1>
          <p className="mt-1 text-sm text-text-muted">{t("pricingRegions.description")}</p>
        </div>
        <Button onClick={openCreate}><Plus className="h-4 w-4" /> {t("pricingRegions.addNew")}</Button>
      </div>
      </OperationsHero>

      {error && <Alert variant="error">{t(error)}</Alert>}

      <>
      <OperationsFilterPanel title={t("pricingRegions.filtersTitle")}>
<div className="flex gap-2  p-4">
          <OperationsFilterField label={t("ui.keyword")}><input value={keyword} onChange={(e) => setKeyword(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void load(1); }} placeholder={t("pricingRegions.searchPlaceholder")} className="h-9 flex-1 rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500" /></OperationsFilterField>
          <Button onClick={() => void load(1)}><Search className="h-4 w-4" /> {t("ui.search")}</Button>
        </div>
      </OperationsFilterPanel>
<div className="ops-card overflow-hidden rounded-md border border-ui-border bg-surface-card">

        <div className="ops-table-scroll" role="region" aria-label={t("pricingRegions.dataTable")} tabIndex={0}><table className="min-w-[640px] ops-data-table min-w-full divide-y divide-ui-border text-sm">
          <thead className="bg-surface-base text-left text-xs font-semibold uppercase text-text-muted">
            <tr><th className="px-4 py-3">{t("pricingRegions.columns.code")}</th><th className="px-4 py-3">{t("pricingRegions.columns.description")}</th><th className="px-4 py-3">{t("pricingRegions.columns.coefficient")}</th><th className="px-4 py-3">{t("ui.status")}</th><th className="px-4 py-3 text-center">{t("ui.actions")}</th></tr>
          </thead>
          <tbody className="divide-y divide-ui-border">
            {items.map((item) => (
              <tr key={item.id}>
                <td className="px-4 py-3 font-medium">{item.code}</td>
                <td className="px-4 py-3 text-text-secondary">{item.description ?? "-"}</td>
                <td className="px-4 py-3 text-text-secondary">{item.coefficient.toFixed(2)}</td>
                <td className="px-4 py-3"><ActiveToggle isActive={item.isActive} itemName={item.code} onToggle={() => handleToggleActive(item)} /></td>
                <td className="px-4 py-3 text-center"><button aria-label={t("ui.edit")} onClick={() => openEdit(item)} className="text-brand-700"><Pencil className="h-4 w-4" /></button></td>
              </tr>
            ))}
            {!isLoading && items.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-text-muted">{t("ui.noData")}</td></tr>}
          </tbody>
        </table></div>
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-ui-border px-4 py-3">
            <div className="text-sm text-text-muted">{t("pricingRegions.page", { page, total: totalPages })}</div>
            {isLoading && <LoadingSpinner variant="inline" className="h-4 w-4" />}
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

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editItem ? t("pricingRegions.editTitle") : t("pricingRegions.createTitle")}>
        <div className="space-y-4">
          <OperationsFilterField label={t("pricingRegions.form.code")}><input value={code} onChange={(e) => setCode(e.target.value)} placeholder={t("pricingRegions.form.codePlaceholder")} className="h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm" /></OperationsFilterField>
          <OperationsFilterField label={t("pricingRegions.form.description")}><textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t("pricingRegions.form.descriptionPlaceholder")} className="w-full rounded-md border border-ui-border-strong px-3 py-2 text-sm" /></OperationsFilterField>
          <div className="space-y-1">
            <OperationsFilterField label={t("pricingRegions.form.coefficient")}><input type="number" step="0.01" min="0" value={coefficient} onChange={(e) => setCoefficient(e.target.value)} placeholder={t("pricingRegions.form.coefficientPlaceholder")} className="h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm" /></OperationsFilterField>
            <span className="text-xs text-text-muted">{t("pricingRegions.form.coefficientHint")}</span>
          </div>
          {editItem && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} /> {t("ui.active")}</label>}
          {formError && <p className="text-sm text-red-600">{t(formError)}</p>}
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setModalOpen(false)}>{t("ui.cancel")}</Button><Button onClick={handleSave}>{t("ui.save")}</Button></div>
        </div>
      </Modal>
    </div>
  );
}
