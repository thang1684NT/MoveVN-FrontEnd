import OperationsFilterField from "@/components/operations/OperationsFilterField";
import { OperationsFilterPanel } from "@/components/operations/OperationsPanel";
import OperationsField from "@/components/operations/OperationsField";
import OperationsHero from "@/components/operations/OperationsHero";
import { ChevronDown, ChevronLeft, ChevronRight, Pencil, Plus, Search, SlidersHorizontal } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Alert from "@/components/common/Alert";
import Button from "@/components/common/Button";
import FormDropdown from "@/components/common/FormDropdown";
import ActiveToggle from "@/components/common/ActiveToggle";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Modal from "@/components/common/Modal";
import useClickOutside from "@/hooks/useClickOutside";
import { getVehicleBrands } from "@/features/vehicleBrands/services/vehicleBrandService";
import { getVehicleModelsByBrand } from "@/features/vehicleModels/services/vehicleModelService";
import { getVehicleModelVariants, createVehicleModelVariant, updateVehicleModelVariant } from "@/features/vehicleModelVariants/services/vehicleModelVariantService";
import { getAllDriverLicenseClasses } from "@/features/driverLicenseClasses/services/driverLicenseClassService";
import { fuelTypeOptions, getFuelTypeLabel, getMotorbikeTypeLabel, motorbikeTypeOptions } from "@/features/vehicleModelVariants/options";
import type { VehicleModelVariantResponse } from "@/features/vehicleModelVariants/types";
import type { VehicleBrandResponse } from "@/features/vehicleBrands/types";
import type { VehicleModelResponse } from "@/features/vehicleModels/types";
import type { DriverLicenseClassResponse } from "@/features/driverLicenseClasses/types";

const PAGE_SIZE = 10;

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
        <div className="ops-card dropdown-scrollbar absolute left-0 top-full z-20 mt-1 max-h-72 w-44 overflow-auto rounded-md border border-ui-border bg-surface-card py-1 shadow-lg">
          {options.map((opt) => (
            <button key={opt.value} type="button" onClick={() => { onChange(opt.value); setOpen(false); }}
              className={`flex w-full items-center px-3 py-1.5 text-left text-sm transition-colors ${opt.value === value ? "bg-brand-100 font-medium text-brand-700" : "text-text-secondary hover:bg-brand-50 hover:text-brand-700"}`}>{opt.label}</button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AdminMotorbikeVariantsPage() {
  const { t } = useTranslation("admin");
  const [items, setItems] = useState<VehicleModelVariantResponse[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [keyword, setKeyword] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editItem, setEditItem] = useState<VehicleModelVariantResponse | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [brands, setBrands] = useState<VehicleBrandResponse[]>([]);
  const [licenseClasses, setLicenseClasses] = useState<DriverLicenseClassResponse[]>([]);
  const [models, setModels] = useState<VehicleModelResponse[]>([]);
  const [selectedBrandId, setSelectedBrandId] = useState("");
  const [filterModels, setFilterModels] = useState<VehicleModelResponse[]>([]);
  const [filterBrandId, setFilterBrandId] = useState("");
  const [filterModelId, setFilterModelId] = useState("");
  const [filterBikeType, setFilterBikeType] = useState("");
  const [filterFuelType, setFilterFuelType] = useState("");
  const [filterEngineCapacity, setFilterEngineCapacity] = useState("");
  const [filterRequiredLicenseClassId, setFilterRequiredLicenseClassId] = useState("");
  const [filterIsActive, setFilterIsActive] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [formModelId, setFormModelId] = useState("");
  const [formName, setFormName] = useState("");
  const [formBikeType, setFormBikeType] = useState("");
  const [formEngineCapacity, setFormEngineCapacity] = useState("");
  const [formFuelType, setFormFuelType] = useState("");
  const [formRequiredLicenseClassId, setFormRequiredLicenseClassId] = useState("");

  useEffect(() => { getVehicleBrands({ pageSize: 100 }).then((r) => setBrands(r.items)).catch(() => {}); }, []);
  useEffect(() => { getAllDriverLicenseClasses().then(setLicenseClasses).catch(() => {}); }, []);

  useEffect(() => {
    if (!filterBrandId) {
      setFilterModels([]);
      setFilterModelId("");
      return;
    }

    getVehicleModelsByBrand(Number(filterBrandId)).then((data) => {
      setFilterModels(data);
      setFilterModelId((current) => data.some((model) => String(model.id) === current) ? current : "");
    }).catch(() => setFilterModels([]));
  }, [filterBrandId]);

  async function loadModelsByBrand(brandId: string, nextModelId = "") {
    setSelectedBrandId(brandId);
    if (!brandId) { setModels([]); setFormModelId(""); return; }
    const data = await getVehicleModelsByBrand(Number(brandId));
    setModels(data);
    setFormModelId(nextModelId);
  }

  const load = useCallback(async (p: number, kw = keyword) => {
    setIsLoading(true); setError(null);
    try {
      const result = await getVehicleModelVariants({
        page: p,
        pageSize: PAGE_SIZE,
        keyword: kw || undefined,
        vehicleType: "Motorbike",
        brandId: filterBrandId || undefined,
        modelId: filterModelId || undefined,
        bikeType: filterBikeType || undefined,
        fuelType: filterFuelType || undefined,
        engineCapacity: filterEngineCapacity || undefined,
        requiredLicenseClassId: filterRequiredLicenseClassId || undefined,
        isActive: filterIsActive || undefined,
      });
      setItems(result.items); setTotalCount(result.totalCount); setPage(result.page); setTotalPages(result.totalPages);
    } catch { setError("motorbikeVariants.loadError"); } finally { setIsLoading(false); }
  }, [keyword, filterBrandId, filterModelId, filterBikeType, filterFuelType, filterEngineCapacity, filterRequiredLicenseClassId, filterIsActive]);

  useEffect(() => { void load(1); }, [load]);
  function handleSearch() { setPage(1); void load(1, keyword); }
  function handleKeyDown(e: React.KeyboardEvent) { if (e.key === "Enter") handleSearch(); }
  function goToPage(p: number) { if (p < 1 || p > totalPages) return; setPage(p); void load(p, keyword); }

  function resetFilters() {
    setFilterBrandId("");
    setFilterModelId("");
    setFilterBikeType("");
    setFilterFuelType("");
    setFilterEngineCapacity("");
    setFilterRequiredLicenseClassId("");
    setFilterIsActive("");
    setPage(1);
  }

  function openCreate() {
    setEditItem(null); setSelectedBrandId(""); setModels([]); setFormModelId(""); setFormName(""); setFormBikeType(""); setFormEngineCapacity(""); setFormFuelType(""); setFormRequiredLicenseClassId(""); setFormError(""); setModalOpen(true);
  }
  function openEdit(item: VehicleModelVariantResponse) {
    setEditItem(item); setFormModelId(String(item.modelId)); setFormName(item.name); setFormBikeType(item.bikeType ?? ""); setFormEngineCapacity(item.engineCapacity ?? ""); setFormFuelType(item.fuelType ?? ""); setFormRequiredLicenseClassId(item.requiredLicenseClassId != null ? String(item.requiredLicenseClassId) : ""); setFormError(""); setModalOpen(true);
    void loadModelsByBrand(String(item.brandId), String(item.modelId));
  }

  async function handleSave() {
    if (!formName.trim() || !formModelId) { setFormError("ui.required"); return; }
    setSaving(true); setFormError("");
    try {
      const data = {
        modelId: Number(formModelId), name: formName.trim(), vehicleType: "Motorbike",
        seatCount: 2, transmission: null, fuelType: formFuelType || null, bodyType: null, drivetrain: null,
        bikeType: formBikeType || null, engineCapacity: formEngineCapacity || null,
        requiredLicenseClassId: formRequiredLicenseClassId ? Number(formRequiredLicenseClassId) : null,
      };
      if (editItem) { await updateVehicleModelVariant(editItem.id, { ...data, isActive: editItem.isActive }); }
      else { await createVehicleModelVariant(data); }
      setModalOpen(false); void load(page, keyword);
    } catch { setFormError("motorbikeVariants.saveError"); } finally { setSaving(false); }
  }

  async function handleToggleActive(item: VehicleModelVariantResponse) {
    await updateVehicleModelVariant(item.id, {
      modelId: item.modelId, name: item.name, vehicleType: "Motorbike",
      seatCount: item.seatCount, transmission: item.transmission, fuelType: item.fuelType,
      bodyType: item.bodyType, drivetrain: item.drivetrain, bikeType: item.bikeType,
      engineCapacity: item.engineCapacity, requiredLicenseClassId: item.requiredLicenseClassId,
      isActive: !item.isActive,
    });
    void load(page, keyword);
  }

  const pageNumbers = useMemo(() => {
    const pages: (number | "...")[] = [];
    if (totalPages <= 7) { for (let i = 1; i <= totalPages; i++) pages.push(i); }
    else {
      pages.push(1); if (page > 3) pages.push("...");
      for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) pages.push(i);
      if (page < totalPages - 2) pages.push("..."); pages.push(totalPages);
    }
    return pages;
  }, [page, totalPages]);
  const hasActiveFilters = filterBrandId || filterModelId || filterBikeType || filterFuelType || filterEngineCapacity || filterRequiredLicenseClassId || filterIsActive;

  return (
    <div className="space-y-5">
      <OperationsHero>
<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div><h1 className="text-2xl font-semibold text-text-primary">{t("motorbikeVariants.title")}</h1><p className="mt-1 text-sm text-text-muted">{t("motorbikeVariants.description")}</p></div>
        <Button onClick={openCreate}><Plus className="h-4 w-4" /> {t("motorbikeVariants.add")}</Button>
      </div>
      </OperationsHero>
      {error && <Alert variant="error">{t(error)}</Alert>}
      <>
      <OperationsFilterPanel title={t("motorbikeVariants.filtersTitle")}>
<div className="flex flex-wrap items-end gap-3  ">
          <OperationsFilterField label={t("ui.keyword")}><div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input ref={searchRef} type="text" value={keyword} onChange={(e) => setKeyword(e.target.value)} onKeyDown={handleKeyDown} placeholder={t("motorbikeVariants.searchPlaceholder")} className="h-9 w-full rounded-md border border-ui-border-strong bg-surface-card pl-9 pr-3 text-sm text-text-primary placeholder-text-muted outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
          </div></OperationsFilterField>
          <button type="button" onClick={handleSearch} className="inline-flex h-9 items-center gap-1.5 rounded-md bg-brand-700 px-4 text-sm font-medium text-white transition-colors hover:bg-brand-800"><Search className="h-4 w-4" /> {t("ui.search")}</button>
          <button type="button" onClick={() => setShowFilters((prev) => !prev)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-sm font-medium transition-colors ${showFilters || hasActiveFilters ? "border-brand-300 bg-brand-50 text-brand-700" : "border-ui-border-strong text-text-secondary hover:bg-surface-base"}`}>
            <SlidersHorizontal className="h-4 w-4" /> {t("ui.filter")}
          </button>
        </div>
        {showFilters && (
          <div className="flex flex-wrap items-center gap-3  bg-surface-base ">
            <FilterDropdown label={t("motorbikeVariants.brand")} value={filterBrandId} onChange={(v) => { setFilterBrandId(v); setFilterModelId(""); setPage(1); }}
              options={[{ value: "", label: t("motorbikeVariants.allBrands") }, ...brands.filter((b) => b.vehicleType === "Motorbike" || b.vehicleType === "Motorcycle").map((b) => ({ value: String(b.id), label: b.name }))]} />
            <FilterDropdown label={t("motorbikeVariants.model")} value={filterModelId} onChange={(v) => { setFilterModelId(v); setPage(1); }}
              options={[{ value: "", label: !filterBrandId ? t("motorbikeVariants.selectBrandFirst") : t("motorbikeVariants.allModels") }, ...filterModels.map((m) => ({ value: String(m.id), label: m.name }))]} />
            <FilterDropdown label={t("motorbikeVariants.bikeType")} value={filterBikeType} onChange={(v) => { setFilterBikeType(v); setPage(1); }}
              options={[{ value: "", label: t("motorbikeVariants.allBikeTypes") }, ...motorbikeTypeOptions]} />
            <FilterDropdown label={t("motorbikeVariants.fuel")} value={filterFuelType} onChange={(v) => { setFilterFuelType(v); setPage(1); }}
              options={[{ value: "", label: t("motorbikeVariants.fuel") }, ...fuelTypeOptions.filter((option) => option.value !== "Diesel" && option.value !== "Plug-in Hybrid")]} />
            <OperationsFilterField label={t("motorbikeVariants.engineCapacity")}><input type="text" value={filterEngineCapacity} onChange={(e) => { setFilterEngineCapacity(e.target.value); setPage(1); }} placeholder={t("motorbikeVariants.engineCapacity")} className="h-8 w-32 rounded-md border border-ui-border-strong bg-surface-card px-2.5 text-sm outline-none placeholder:text-text-muted focus:border-brand-500 focus:ring-1 focus:ring-brand-500" /></OperationsFilterField>
            <FilterDropdown label={t("motorbikeVariants.license")} value={filterRequiredLicenseClassId} onChange={(v) => { setFilterRequiredLicenseClassId(v); setPage(1); }}
              options={[{ value: "", label: t("motorbikeVariants.license") }, ...licenseClasses.map((l) => ({ value: String(l.id), label: `${l.code} - ${l.displayName}` }))]} />
            <FilterDropdown label={t("ui.status")} value={filterIsActive} onChange={(v) => { setFilterIsActive(v); setPage(1); }}
              options={[{ value: "", label: t("ui.all") }, { value: "true", label: t("ui.active") }, { value: "false", label: t("ui.inactive") }]} />
            {hasActiveFilters && <button type="button" onClick={resetFilters} className="text-xs font-medium text-brand-700 hover:text-brand-800">{t("ui.clearFilters")}</button>}
          </div>
        )}
      </OperationsFilterPanel>
<div className="ops-card overflow-hidden rounded-md border border-ui-border bg-surface-card">

        <div className="flex items-center justify-between border-b border-ui-border px-4 py-3">
          <div className="text-sm font-medium text-text-secondary">{t("motorbikeVariants.count", { count: totalCount })}</div>
          {isLoading && <LoadingSpinner className="h-4 w-4" />}
        </div>
        <div className="ops-table-scroll overflow-x-auto">
          <table className="min-w-[880px] ops-data-table min-w-full divide-y divide-ui-border text-sm">
            <thead className="bg-surface-base text-left text-xs font-semibold uppercase text-text-muted">
              <tr><th className="px-4 py-3">{t("motorbikeVariants.name")}</th><th className="px-4 py-3">{t("motorbikeVariants.modelLabel")}</th><th className="px-4 py-3">{t("motorbikeVariants.brand")}</th><th className="px-4 py-3">{t("motorbikeVariants.bikeType")}</th><th className="px-4 py-3">{t("motorbikeVariants.engineCapacityLabel")}</th><th className="px-4 py-3">{t("motorbikeVariants.fuel")}</th><th className="px-4 py-3">{t("motorbikeVariants.license")}</th><th className="px-4 py-3">{t("ui.status")}</th><th className="px-4 py-3 text-center">{t("ui.actions")}</th></tr>
            </thead>
            <tbody className="divide-y divide-ui-border">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-surface-base">
                  <td className="px-4 py-3 font-medium text-text-primary">{item.name}</td>
                  <td className="px-4 py-3 text-text-secondary">{item.modelName}</td>
                  <td className="px-4 py-3 text-text-secondary">{item.brandName}</td>
                  <td className="px-4 py-3 text-text-secondary">{getMotorbikeTypeLabel(item.bikeType)}</td>
                  <td className="px-4 py-3 text-text-secondary">{item.engineCapacity ?? "-"}</td>
                  <td className="px-4 py-3 text-text-secondary">{getFuelTypeLabel(item.fuelType)}</td>
                  <td className="px-4 py-3 text-text-secondary">{item.requiredLicenseClassCode
                    ? (item.requiredLicenseClassSystemVersion === "LegacyBefore2025"
                      ? t("motorbikeVariants.licenseLegacy", { code: item.requiredLicenseClassCode })
                      : item.requiredLicenseClassCode)
                    : "-"}</td>
                  <td className="px-4 py-3">
                    <ActiveToggle isActive={item.isActive} itemName={item.name}
                      onToggle={() => handleToggleActive(item)} />
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button type="button" onClick={() => openEdit(item)} title={t("ui.edit")} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-brand-700 transition-colors hover:bg-brand-50 hover:text-brand-800">
                      <Pencil className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {!isLoading && items.length === 0 && <tr><td colSpan={9} className="px-4 py-10 text-center text-sm text-text-muted">{t("motorbikeVariants.empty")}</td></tr>}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-ui-border px-4 py-3">
            <div className="text-sm text-text-muted">{t("motorbikeVariants.page", { page, total: totalPages })}</div>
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

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editItem ? t("motorbikeVariants.editTitle") : t("motorbikeVariants.add")}>
        <div className="hide-scrollbar max-h-[70vh] space-y-4 overflow-y-auto">
          <OperationsField>
            <label className="block text-sm font-medium text-text-secondary">{t("motorbikeVariants.brandLabel")}</label>
            <FormDropdown value={selectedBrandId} onChange={(v) => void loadModelsByBrand(v)} placeholder={t("motorbikeVariants.selectPlaceholder")}
              options={brands.filter((b) => b.vehicleType === "Motorbike" || b.vehicleType === "Motorcycle").map((b) => ({value: String(b.id), label: b.name}))} />
          </OperationsField>
          <OperationsField>
            <label className="block text-sm font-medium text-text-secondary">{t("motorbikeVariants.modelLabel")}</label>
            <FormDropdown value={formModelId} onChange={setFormModelId} placeholder={t("motorbikeVariants.selectPlaceholder")}
              options={models.map((m) => ({value: String(m.id), label: m.name}))} />
          </OperationsField>
          <OperationsField>
            <label className="block text-sm font-medium text-text-secondary">{t("motorbikeVariants.nameLabel")}</label>
            <input type="text" value={formName} onChange={(e) => setFormName(e.target.value)} className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
          </OperationsField>
          <div className="grid grid-cols-2 gap-4">
            <OperationsField>
              <label className="block text-sm font-medium text-text-secondary">{t("motorbikeVariants.bikeTypeLabel")}</label>
              <FormDropdown value={formBikeType} onChange={setFormBikeType} placeholder={t("motorbikeVariants.selectPlaceholder")}
                options={motorbikeTypeOptions} />
            </OperationsField>
            <OperationsField>
              <label className="block text-sm font-medium text-text-secondary">{t("motorbikeVariants.engineCapacityLabel")}</label>
              <input type="text" value={formEngineCapacity} onChange={(e) => setFormEngineCapacity(e.target.value)} placeholder={t("motorbikeVariants.engineCapacityPlaceholder")} className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
            </OperationsField>
            <OperationsField>
              <label className="block text-sm font-medium text-text-secondary">{t("motorbikeVariants.fuel")}</label>
              <FormDropdown value={formFuelType} onChange={setFormFuelType} placeholder={t("motorbikeVariants.selectPlaceholder")}
                options={fuelTypeOptions.filter((option) => option.value !== "Diesel" && option.value !== "Plug-in Hybrid")} />
            </OperationsField>
            <OperationsField>
              <label className="block text-sm font-medium text-text-secondary">{t("motorbikeVariants.licenseRequired")}</label>
              <FormDropdown value={formRequiredLicenseClassId} onChange={setFormRequiredLicenseClassId} placeholder={t("motorbikeVariants.noLicense")}
                options={licenseClasses.map((l) => ({value: String(l.id), label: l.systemVersion === "LegacyBefore2025" ? t("motorbikeVariants.licenseOptionLegacy", { code: l.code, name: l.displayName }) : `${l.code} - ${l.displayName}`}))} />
            </OperationsField>
          </div>
          {formError && <p className="text-sm text-red-600">{t(formError)}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>{t("ui.cancel")}</Button>
            <Button onClick={handleSave} isLoading={saving}>{editItem ? t("motorbikeVariants.update") : t("ui.create")}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
