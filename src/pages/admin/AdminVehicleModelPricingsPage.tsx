import OperationsFilterField from "@/components/operations/OperationsFilterField";
import { OperationsFilterPanel } from "@/components/operations/OperationsPanel";
import OperationsHero from "@/components/operations/OperationsHero";
import { ChevronDown, ChevronLeft, ChevronRight, Pencil, Plus, Search, SlidersHorizontal } from "lucide-react";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Alert from "@/components/common/Alert";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Modal from "@/components/common/Modal";
import useClickOutside from "@/hooks/useClickOutside";
import { getVehicleBrands } from "@/features/vehicleBrands/services/vehicleBrandService";
import type { VehicleBrandResponse } from "@/features/vehicleBrands/types";
import { getVehicleModelsByBrand } from "@/features/vehicleModels/services/vehicleModelService";
import type { VehicleModelResponse } from "@/features/vehicleModels/types";
import { createVehicleModelPricing, getRegionPrices, getVehicleModelPricings, updateVehicleModelPricing } from "@/features/vehicleModelPricings/services/vehicleModelPricingService";
import type { RegionPriceResponse, VehicleModelPricingResponse } from "@/features/vehicleModelPricings/types";
import { getFormatLocale } from "@/i18n/formatLocale";

const PAGE_SIZE = 10;

function money(value: number) {
  return value.toLocaleString(getFormatLocale());
}

function FilterDropdown({ value, label, options, onChange }: { value: string; label: string; options: { value: string; label: string }[]; onChange: (v: string) => void }) {
  const { t } = useTranslation("admin");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useClickOutside(ref, () => setOpen(false));
  const current = options.find((o) => o.value === value);
  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen((prev) => !prev)} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-ui-border-strong bg-surface-card px-2.5 text-sm text-text-secondary transition-colors hover:bg-surface-base">
        <span className="text-xs text-text-muted">{label}:</span>
        <span className="font-medium">{current?.label ?? t("ui.all")}</span>
        <ChevronDown className={`h-3.5 w-3.5 text-text-muted transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="ops-card dropdown-scrollbar absolute left-0 top-full z-20 mt-1 max-h-72 w-52 overflow-auto rounded-md border border-ui-border bg-surface-card py-1 shadow-lg">
          {options.map((opt) => (
            <button key={opt.value} type="button" onClick={() => { onChange(opt.value); setOpen(false); }}
              className={`flex w-full items-center px-3 py-1.5 text-left text-sm transition-colors ${opt.value === value ? "bg-brand-100 font-medium text-brand-700" : "text-text-secondary hover:bg-brand-50 hover:text-brand-700"}`}>{opt.label}</button>
          ))}
        </div>
      )}
    </div>
  );
}

function normalizeVehicleType(value: string) {
  return value === "Motorcycle" ? "Motorbike" : value;
}

export default function AdminVehicleModelPricingsPage() {
  const { t } = useTranslation("admin");
  const [items, setItems] = useState<VehicleModelPricingResponse[]>([]);
  const [brands, setBrands] = useState<VehicleBrandResponse[]>([]);
  const [models, setModels] = useState<VehicleModelResponse[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [keyword, setKeyword] = useState("");
  const [sortBy, setSortBy] = useState("");
  const [vehicleType, setVehicleType] = useState("");
  const [brandId, setBrandId] = useState("");
  const [modelId, setModelId] = useState("");
  const [isActiveFilter, setIsActiveFilter] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [showFilters, setShowFilters] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editItem, setEditItem] = useState<VehicleModelPricingResponse | null>(null);
  const [formBrandId, setFormBrandId] = useState("");
  const [formModelId, setFormModelId] = useState("");
  const [suggestedMinPrice, setSuggestedMinPrice] = useState("");
  const [basePrice, setBasePrice] = useState("");
  const [suggestedMaxPrice, setSuggestedMaxPrice] = useState("");
  const [formIsActive, setFormIsActive] = useState(true);
  const [formError, setFormError] = useState("");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [regionPrices, setRegionPrices] = useState<RegionPriceResponse[]>([]);
  const [loadingRegion, setLoadingRegion] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    getVehicleBrands({ pageSize: 500 }).then((r) => setBrands(r.items)).catch(() => {});
  }, []);

  useEffect(() => {
    const bid = Number(brandId || formBrandId);
    if (!bid) {
      setModels([]);
      return;
    }
    getVehicleModelsByBrand(bid).then(setModels).catch(() => setModels([]));
  }, [brandId, formBrandId]);

  useEffect(() => {
    if (!brandId) setModelId("");
  }, [brandId]);

  const visibleBrands = brands.filter((b) => !vehicleType || normalizeVehicleType(b.vehicleType) === vehicleType);
  const hasActiveFilters = sortBy || vehicleType || brandId || modelId || isActiveFilter || minPrice || maxPrice;

  const load = useCallback(async (nextPage = page) => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await getVehicleModelPricings({
        page: nextPage,
        pageSize: PAGE_SIZE,
        keyword: keyword || undefined,
        sortBy: sortBy || undefined,
        vehicleType: vehicleType || undefined,
        brandId: brandId || undefined,
        modelId: modelId || undefined,
        isActive: isActiveFilter || undefined,
        minPrice: minPrice || undefined,
        maxPrice: maxPrice || undefined,
      });
      setItems(result.items);
      setTotalCount(result.totalCount);
      setPage(result.page);
      setTotalPages(result.totalPages || 1);
    } catch {
      setError("modelPricings.loadError");
    } finally {
      setIsLoading(false);
    }
  }, [keyword, sortBy, vehicleType, brandId, modelId, isActiveFilter, minPrice, maxPrice, page]);

  useEffect(() => { void load(1); }, []);
  useEffect(() => {
    void load(1);
  }, [keyword, sortBy, vehicleType, brandId, modelId, isActiveFilter, minPrice, maxPrice]);

  function resetFilters() {
    setKeyword("");
    setSortBy("");
    setVehicleType("");
    setBrandId("");
    setModelId("");
    setIsActiveFilter("");
    setMinPrice("");
    setMaxPrice("");
    setPage(1);
    if (searchRef.current) searchRef.current.value = "";
  }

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

  async function toggleExpand(modelId: number) {
    if (expandedId === modelId) {
      setExpandedId(null);
      return;
    }
    setExpandedId(modelId);
    setLoadingRegion(true);
    try {
      const data = await getRegionPrices(modelId);
      setRegionPrices(data);
    } catch {
      setRegionPrices([]);
    } finally {
      setLoadingRegion(false);
    }
  }

  function openCreate() {
    setEditItem(null);
    setFormBrandId("");
    setFormModelId("");
    setSuggestedMinPrice("");
    setBasePrice("");
    setSuggestedMaxPrice("");
    setFormIsActive(true);
    setFormError("");
    setModalOpen(true);
  }

  function openEdit(item: VehicleModelPricingResponse) {
    setEditItem(item);
    setFormBrandId(String(item.brandId));
    setFormModelId(String(item.modelId));
    setSuggestedMinPrice(String(item.suggestedMinPrice));
    setBasePrice(String(item.basePrice));
    setSuggestedMaxPrice(String(item.suggestedMaxPrice));
    setFormIsActive(item.isActive);
    setFormError("");
    setModalOpen(true);
  }

  async function handleSave() {
    const min = Number(suggestedMinPrice);
    const base = Number(basePrice);
    const max = Number(suggestedMaxPrice);
    if (!formModelId || min <= 0 || base <= 0 || max <= 0 || min > base || base > max) {
      setFormError("modelPricings.invalidForm");
      return;
    }

    try {
      const data = { modelId: Number(formModelId), suggestedMinPrice: min, basePrice: base, suggestedMaxPrice: max };
      if (editItem) await updateVehicleModelPricing(editItem.id, { ...data, isActive: formIsActive });
      else await createVehicleModelPricing(data);
      setModalOpen(false);
      void load(page);
    } catch {
      setFormError("modelPricings.saveFailed");
    }
  }

  return (
    <div className="space-y-5">
      <OperationsHero>
<div className="flex flex-wrap items-center gap-4">
        <div><h1 className="text-2xl font-semibold text-text-primary">{t("modelPricings.title")}</h1><p className="mt-1 text-sm text-text-muted">{t("modelPricings.description")}</p></div>
        <Button onClick={openCreate}><Plus className="h-4 w-4" /> {t("modelPricings.addNew")}</Button>
      </div>
      </OperationsHero>
      {error && <Alert variant="error">{t(error)}</Alert>}

      <>
      <OperationsFilterPanel title={t("modelPricings.filtersTitle")}>
<div className="flex flex-wrap items-end gap-3  ">
          <OperationsFilterField label={t("ui.keyword")}><div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input ref={searchRef} type="text" value={keyword} onChange={(e) => { setKeyword(e.target.value); setPage(1); }} placeholder={t("modelPricings.searchPlaceholder")} className="h-9 w-full rounded-md border border-ui-border-strong bg-surface-card pl-9 pr-3 text-sm text-text-primary placeholder-text-muted outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
          </div></OperationsFilterField>
          <button type="button" onClick={() => setShowFilters((prev) => !prev)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-sm font-medium transition-colors ${showFilters || hasActiveFilters ? "border-brand-300 bg-brand-50 text-brand-700" : "border-ui-border-strong text-text-secondary hover:bg-surface-base"}`}>
            <SlidersHorizontal className="h-4 w-4" /> {t("ui.filter")}
          </button>
        </div>

        {showFilters && (
          <div className="flex flex-wrap items-center gap-3  bg-surface-base ">
            <FilterDropdown label={t("modelPricings.sortLabel")} value={sortBy} onChange={(v) => { setSortBy(v); setPage(1); }} options={[{ value: "", label: t("modelPricings.sort.newest") }, { value: "price_asc", label: t("modelPricings.sort.priceAsc") }, { value: "price_desc", label: t("modelPricings.sort.priceDesc") }]} />
            <FilterDropdown label={t("modelPricings.vehicleType")} value={vehicleType} onChange={(v) => { setVehicleType(v); setBrandId(""); setModelId(""); setPage(1); }} options={[{ value: "", label: t("ui.all") }, { value: "Car", label: t("ui.vehicleTypeCar") }, { value: "Motorbike", label: t("ui.vehicleTypeMotorbike") }]} />
            <FilterDropdown label={t("modelPricings.brand")} value={brandId} onChange={(v) => { setBrandId(v); setModelId(""); setPage(1); }} options={[{ value: "", label: t("ui.all") }, ...visibleBrands.map((b) => ({ value: String(b.id), label: b.name }))]} />
            <FilterDropdown label={t("modelPricings.model")} value={modelId} onChange={(v) => { setModelId(v); setPage(1); }} options={[{ value: "", label: t("ui.all") }, ...models.map((m) => ({ value: String(m.id), label: m.name }))]} />
            <div className="flex items-center gap-1">
              <span className="text-xs text-text-muted">{t("modelPricings.priceLabel")}</span>
              <OperationsFilterField label={t("modelPricings.from")}><input type="number" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} placeholder={t("modelPricings.from")} className="h-8 w-24 rounded-md border border-ui-border-strong px-2 text-sm outline-none focus:border-brand-500" /></OperationsFilterField>
              <span className="text-xs text-text-muted">-</span>
              <OperationsFilterField label={t("modelPricings.to")}><input type="number" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} placeholder={t("modelPricings.to")} className="h-8 w-24 rounded-md border border-ui-border-strong px-2 text-sm outline-none focus:border-brand-500" /></OperationsFilterField>
            </div>
            <FilterDropdown label={t("ui.status")} value={isActiveFilter} onChange={(v) => { setIsActiveFilter(v); setPage(1); }} options={[{ value: "", label: t("ui.all") }, { value: "true", label: t("ui.active") }, { value: "false", label: t("ui.inactive") }]} />
            {hasActiveFilters && <button type="button" onClick={resetFilters} className="text-xs font-medium text-brand-700 hover:text-brand-800">{t("ui.clearFilters")}</button>}
          </div>
        )}
      </OperationsFilterPanel>
<div className="ops-card overflow-hidden rounded-md border border-ui-border bg-surface-card">


        <div className="flex items-center justify-between border-b border-ui-border px-4 py-3">
          <div className="text-sm font-medium text-text-secondary">{t("modelPricings.count", { count: totalCount })}</div>
          {isLoading && <LoadingSpinner variant="inline" className="h-4 w-4" />}
        </div>

        <div className="ops-table-scroll overflow-x-auto">
          <table className="min-w-[640px] ops-data-table min-w-full divide-y divide-ui-border text-sm">
            <thead className="bg-surface-base text-left text-xs font-semibold uppercase text-text-muted">
              <tr>
                <th className="px-4 py-3">{t("modelPricings.columns.model")}</th>
                <th className="px-4 py-3">{t("modelPricings.columns.min")}</th>
                <th className="px-4 py-3">{t("modelPricings.columns.base")}</th>
                <th className="px-4 py-3">{t("modelPricings.columns.max")}</th>
                <th className="px-4 py-3">{t("ui.status")}</th>
                <th className="px-4 py-3 text-center">{t("ui.actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ui-border">
              {items.map((item) => (
                <Fragment key={item.id}>
                  <tr onClick={() => toggleExpand(item.modelId)} className="cursor-pointer hover:bg-surface-base">
                    <td className="px-4 py-3 font-medium text-text-primary">{item.brandName} {item.modelName}</td>
                    <td className="px-4 py-3 text-text-secondary">{money(item.suggestedMinPrice)}</td>
                    <td className="px-4 py-3 text-text-secondary">{money(item.basePrice)}</td>
                    <td className="px-4 py-3 text-text-secondary">{money(item.suggestedMaxPrice)}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded px-2 py-1 text-xs font-medium ${item.isActive ? "bg-emerald-100 text-emerald-700" : "bg-surface-subtle text-text-secondary"}`}>{item.isActive ? t("ui.active") : t("ui.inactive")}</span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button aria-label={t("ui.edit")} onClick={(e) => { e.stopPropagation(); openEdit(item); }} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-brand-700 transition-colors hover:bg-brand-50"><Pencil className="h-4 w-4" /></button>
                    </td>
                  </tr>
                  {expandedId === item.modelId && (
                    <tr>
                      <td colSpan={6} className="bg-surface-base px-6 py-4">
                        {loadingRegion ? (
                          <LoadingSpinner variant="inline" className="mx-auto h-5 w-5" />
                        ) : regionPrices.length === 0 ? (
                          <p className="text-center text-sm text-text-muted">{t("modelPricings.regionPrices.empty")}</p>
                        ) : (
                          <div className="ops-table-scroll" role="region" aria-label={t("modelPricings.regionPrices.dataTable")} tabIndex={0}><table className="min-w-[640px] ops-data-table min-w-full text-sm">
                            <thead>
                              <tr className="text-left text-xs font-semibold uppercase text-text-muted">
                                <th className="px-3 py-2">{t("modelPricings.regionPrices.region")}</th>
                                <th className="px-3 py-2">{t("modelPricings.regionPrices.regionName")}</th>
                                <th className="px-3 py-2">{t("modelPricings.regionPrices.coefficient")}</th>
                                <th className="px-3 py-2">{t("modelPricings.regionPrices.min")}</th>
                                <th className="px-3 py-2">{t("modelPricings.regionPrices.base")}</th>
                                <th className="px-3 py-2">{t("modelPricings.regionPrices.max")}</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-ui-border">
                              {regionPrices.map((rp) => (
                                <tr key={rp.regionCode} className="hover:bg-surface-subtle">
                                  <td className="px-3 py-2 font-medium">{rp.regionCode}</td>
                                  <td className="px-3 py-2 text-text-secondary">{rp.regionName}</td>
                                  <td className="px-3 py-2 text-text-secondary">{rp.coefficient.toFixed(2)}</td>
                                  <td className="px-3 py-2 text-text-secondary">{money(rp.calculatedMinPrice)}</td>
                                  <td className="px-3 py-2 text-text-secondary">{money(rp.calculatedBasePrice)}</td>
                                  <td className="px-3 py-2 text-text-secondary">{money(rp.calculatedMaxPrice)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table></div>
                        )}
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
              {!isLoading && items.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-sm text-text-muted">{t("modelPricings.empty")}</td></tr>}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-ui-border px-4 py-3">
            <div className="text-sm text-text-muted">{t("modelPricings.page", { page, total: totalPages })}</div>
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

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editItem ? t("modelPricings.editTitle") : t("modelPricings.createTitle")}>
        <div className="space-y-4">
          <OperationsFilterField label={t("modelPricings.form.brand")}><select value={formBrandId} onChange={(e) => { setFormBrandId(e.target.value); setFormModelId(""); }} className="h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm">
            <option value="">{t("modelPricings.form.brandPlaceholder")}</option>
            {brands.map((b) => <option key={b.id} value={b.id}>{b.name} - {b.vehicleType === "Car" ? t("ui.vehicleTypeCar") : t("ui.vehicleTypeMotorbike")}</option>)}
          </select></OperationsFilterField>
          <OperationsFilterField label={t("modelPricings.form.model")}><select value={formModelId} onChange={(e) => setFormModelId(e.target.value)} className="h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm">
            <option value="">{t("modelPricings.form.modelPlaceholder")}</option>
            {models.filter((m) => !formBrandId || brands.some((b) => b.id === Number(formBrandId))).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select></OperationsFilterField>
          <div className="grid grid-cols-3 gap-3">
            <OperationsFilterField label={t("modelPricings.columns.min")}><input type="number" value={suggestedMinPrice} onChange={(e) => setSuggestedMinPrice(e.target.value)} placeholder={t("modelPricings.columns.min")} className="h-10 rounded-md border border-ui-border-strong px-3 text-sm" /></OperationsFilterField>
            <OperationsFilterField label={t("modelPricings.columns.base")}><input type="number" value={basePrice} onChange={(e) => setBasePrice(e.target.value)} placeholder={t("modelPricings.columns.base")} className="h-10 rounded-md border border-ui-border-strong px-3 text-sm" /></OperationsFilterField>
            <OperationsFilterField label={t("modelPricings.columns.max")}><input type="number" value={suggestedMaxPrice} onChange={(e) => setSuggestedMaxPrice(e.target.value)} placeholder={t("modelPricings.columns.max")} className="h-10 rounded-md border border-ui-border-strong px-3 text-sm" /></OperationsFilterField>
          </div>
          {editItem && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={formIsActive} onChange={(e) => setFormIsActive(e.target.checked)} /> {t("ui.active")}</label>}
          {formError && <p className="text-sm text-red-600">{t(formError)}</p>}
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setModalOpen(false)}>{t("ui.cancel")}</Button><Button onClick={handleSave}>{t("ui.save")}</Button></div>
        </div>
      </Modal>
    </div>
  );
}
