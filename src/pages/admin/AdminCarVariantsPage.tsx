import OperationsFilterField from "@/components/operations/OperationsFilterField";
import { OperationsFilterPanel } from "@/components/operations/OperationsPanel";
import OperationsField from "@/components/operations/OperationsField";
import OperationsHero from "@/components/operations/OperationsHero";
import OperationsFilterDropdown from "@/components/operations/OperationsFilterDropdown";
import { ChevronLeft, ChevronRight, Pencil, Plus, Search, SlidersHorizontal } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Alert from "@/components/common/Alert";
import Button from "@/components/common/Button";
import FormDropdown from "@/components/common/FormDropdown";
import ActiveToggle from "@/components/common/ActiveToggle";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Modal from "@/components/common/Modal";
import { getVehicleBrands } from "@/features/vehicleBrands/services/vehicleBrandService";
import { getVehicleModelsByBrand } from "@/features/vehicleModels/services/vehicleModelService";
import { getVehicleModelVariants, createVehicleModelVariant, updateVehicleModelVariant } from "@/features/vehicleModelVariants/services/vehicleModelVariantService";
import { getAllDriverLicenseClasses } from "@/features/driverLicenseClasses/services/driverLicenseClassService";
import { fuelTypeOptions, getFuelTypeLabel } from "@/features/vehicleModelVariants/options";
import type { VehicleModelVariantResponse } from "@/features/vehicleModelVariants/types";
import type { VehicleBrandResponse } from "@/features/vehicleBrands/types";
import type { VehicleModelResponse } from "@/features/vehicleModels/types";
import type { DriverLicenseClassResponse } from "@/features/driverLicenseClasses/types";

const PAGE_SIZE = 10;
const carBodyTypes = ["Sedan", "SUV", "Hatchback", "Coupe", "Convertible", "Pickup", "MPV/Minivan", "Wagon"];
const seatCounts = ["2", "4", "5", "7", "8", "9", "16", "29", "30"];
const transmissionOptions = ["Automatic", "Manual", "CVT", "DCT"];
const transmissionLabelKeys: Record<string, string> = {
  Automatic: "carVariants.transmissionLabels.Automatic",
  Manual: "carVariants.transmissionLabels.Manual",
};
const bodyTypeLabelKeys: Record<string, string> = {
  Convertible: "carVariants.bodyTypeLabels.Convertible",
  Pickup: "carVariants.bodyTypeLabels.Pickup",
};

type CarVariantFormModalProps = {
  isOpen: boolean;
  item: VehicleModelVariantResponse | null;
  brands: VehicleBrandResponse[];
  licenseClasses: DriverLicenseClassResponse[];
  onClose: () => void;
  onSaved: () => void;
};

function CarVariantFormModal({ isOpen, item, brands, licenseClasses, onClose, onSaved }: CarVariantFormModalProps) {
  const { t } = useTranslation("admin");
  const [brandId, setBrandId] = useState("");
  const [models, setModels] = useState<VehicleModelResponse[]>([]);
  const [modelId, setModelId] = useState("");
  const [name, setName] = useState("");
  const [seatCount, setSeatCount] = useState("");
  const [transmission, setTransmission] = useState("");
  const [fuelType, setFuelType] = useState("");
  const [bodyType, setBodyType] = useState("");
  const [drivetrain, setDrivetrain] = useState("");
  const [requiredLicenseClassId, setRequiredLicenseClassId] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setBrandId(item ? String(item.brandId) : "");
    setModelId(item ? String(item.modelId) : "");
    setName(item?.name ?? "");
    setSeatCount(item?.seatCount != null ? String(item.seatCount) : "");
    setTransmission(item?.transmission ?? "");
    setFuelType(item?.fuelType ?? "");
    setBodyType(item?.bodyType ?? "");
    setDrivetrain(item?.drivetrain ?? "");
    setRequiredLicenseClassId(item?.requiredLicenseClassId != null ? String(item.requiredLicenseClassId) : "");
    setFormError("");
    setModels([]);
    if (!item) return;
    let cancelled = false;
    getVehicleModelsByBrand(item.brandId).then((data) => { if (!cancelled) setModels(data); }).catch(() => { if (!cancelled) setModels([]); });
    return () => { cancelled = true; };
  }, [isOpen, item]);

  async function handleBrandChange(value: string) {
    setBrandId(value);
    setModelId("");
    if (!value) { setModels([]); return; }
    try { setModels(await getVehicleModelsByBrand(Number(value))); } catch { setModels([]); }
  }

  async function handleSave() {
    if (!name.trim() || !modelId) { setFormError("ui.required"); return; }
    setSaving(true); setFormError("");
    try {
      const data = {
        modelId: Number(modelId), name: name.trim(), vehicleType: "Car",
        seatCount: seatCount ? Number(seatCount) : null,
        transmission: transmission || null, fuelType: fuelType || null,
        bodyType: bodyType || null, drivetrain: drivetrain || null,
        bikeType: null, engineCapacity: null,
        requiredLicenseClassId: requiredLicenseClassId ? Number(requiredLicenseClassId) : null,
      };
      if (item) { await updateVehicleModelVariant(item.id, { ...data, isActive: item.isActive }); }
      else { await createVehicleModelVariant(data); }
      onSaved();
    } catch { setFormError("carVariants.saveError"); } finally { setSaving(false); }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} backdropBlur={false} title={item ? t("carVariants.editTitle") : t("carVariants.add")}>
      <div className="space-y-4">
        <OperationsField>
          <label className="block text-sm font-medium text-text-secondary">{t("carVariants.brandLabel")}</label>
          <FormDropdown value={brandId} onChange={(v) => void handleBrandChange(v)} placeholder={t("carVariants.selectPlaceholder")}
            options={brands.filter((b) => b.vehicleType === "Car").map((b) => ({ value: String(b.id), label: b.name }))} />
        </OperationsField>
        <OperationsField>
          <label className="block text-sm font-medium text-text-secondary">{t("carVariants.modelLabel")}</label>
          <FormDropdown value={modelId} onChange={setModelId} placeholder={t("carVariants.selectPlaceholder")}
            options={models.map((m) => ({ value: String(m.id), label: m.name }))} />
        </OperationsField>
        <OperationsField>
          <label className="block text-sm font-medium text-text-secondary">{t("carVariants.nameLabel")}</label>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
        </OperationsField>
        <div className="grid grid-cols-2 gap-4">
          <OperationsField>
            <label className="block text-sm font-medium text-text-secondary">{t("carVariants.seats")}</label>
            <input type="number" min={1} max={99} value={seatCount} onChange={(e) => setSeatCount(e.target.value)} className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
          </OperationsField>
          <OperationsField>
            <label className="block text-sm font-medium text-text-secondary">{t("carVariants.transmission")}</label>
            <FormDropdown value={transmission} onChange={setTransmission} placeholder={t("carVariants.selectPlaceholder")}
              options={transmissionOptions.map((item) => ({ value: item, label: transmissionLabelKeys[item] ? t(transmissionLabelKeys[item]) : item }))} />
          </OperationsField>
          <OperationsField>
            <label className="block text-sm font-medium text-text-secondary">{t("carVariants.fuel")}</label>
            <FormDropdown value={fuelType} onChange={setFuelType} placeholder={t("carVariants.selectPlaceholder")}
              options={fuelTypeOptions} />
          </OperationsField>
          <OperationsField>
            <label className="block text-sm font-medium text-text-secondary">{t("carVariants.bodyTypeLabel")}</label>
            <FormDropdown value={bodyType} onChange={setBodyType} placeholder={t("carVariants.selectPlaceholder")}
              options={carBodyTypes.map((item) => ({ value: item, label: bodyTypeLabelKeys[item] ? t(bodyTypeLabelKeys[item]) : item }))} />
          </OperationsField>
          <OperationsField>
            <label className="block text-sm font-medium text-text-secondary">{t("carVariants.drivetrain")}</label>
            <FormDropdown value={drivetrain} onChange={setDrivetrain} placeholder={t("carVariants.selectPlaceholder")}
              options={[{ value: "FWD", label: "FWD" }, { value: "RWD", label: "RWD" }, { value: "AWD", label: "AWD" }, { value: "4WD", label: "4WD" }]} />
          </OperationsField>
          <OperationsField>
            <label className="block text-sm font-medium text-text-secondary">{t("carVariants.licenseRequired")}</label>
            <FormDropdown value={requiredLicenseClassId} onChange={setRequiredLicenseClassId} placeholder={t("carVariants.noLicense")}
              options={licenseClasses.map((l) => ({ value: String(l.id), label: l.systemVersion === "LegacyBefore2025" ? t("carVariants.licenseOptionLegacy", { code: l.code, name: l.displayName }) : `${l.code} - ${l.displayName}` }))} />
          </OperationsField>
        </div>
        {formError && <p className="text-sm text-red-600">{t(formError)}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>{t("ui.cancel")}</Button>
          <Button onClick={handleSave} isLoading={saving}>{item ? t("carVariants.update") : t("ui.create")}</Button>
        </div>
      </div>
    </Modal>
  );
}

export default function AdminCarVariantsPage() {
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
  const [brands, setBrands] = useState<VehicleBrandResponse[]>([]);
  const [licenseClasses, setLicenseClasses] = useState<DriverLicenseClassResponse[]>([]);
  const [filterModels, setFilterModels] = useState<VehicleModelResponse[]>([]);
  const [filterBrandId, setFilterBrandId] = useState("");
  const [filterModelId, setFilterModelId] = useState("");
  const [filterSeatCount, setFilterSeatCount] = useState("");
  const [filterTransmission, setFilterTransmission] = useState("");
  const [filterFuelType, setFilterFuelType] = useState("");
  const [filterBodyType, setFilterBodyType] = useState("");
  const [filterRequiredLicenseClassId, setFilterRequiredLicenseClassId] = useState("");
  const [filterIsActive, setFilterIsActive] = useState("");
  const [showFilters, setShowFilters] = useState(false);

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

  const load = useCallback(async (p: number, kw = keyword) => {
    setIsLoading(true); setError(null);
    try {
      const result = await getVehicleModelVariants({
        page: p,
        pageSize: PAGE_SIZE,
        keyword: kw || undefined,
        vehicleType: "Car",
        brandId: filterBrandId || undefined,
        modelId: filterModelId || undefined,
        seatCount: filterSeatCount || undefined,
        transmission: filterTransmission || undefined,
        fuelType: filterFuelType || undefined,
        bodyType: filterBodyType || undefined,
        requiredLicenseClassId: filterRequiredLicenseClassId || undefined,
        isActive: filterIsActive || undefined,
      });
      setItems(result.items); setTotalCount(result.totalCount); setPage(result.page); setTotalPages(result.totalPages);
    } catch { setError("carVariants.loadError"); } finally { setIsLoading(false); }
  }, [keyword, filterBrandId, filterModelId, filterSeatCount, filterTransmission, filterFuelType, filterBodyType, filterRequiredLicenseClassId, filterIsActive]);

  useEffect(() => { void load(1); }, [load]);

  function handleSearch() { setPage(1); void load(1, keyword); }
  function handleKeyDown(e: React.KeyboardEvent) { if (e.key === "Enter") handleSearch(); }
  function goToPage(p: number) { if (p < 1 || p > totalPages) return; setPage(p); void load(p, keyword); }

  function resetFilters() {
    setFilterBrandId("");
    setFilterModelId("");
    setFilterSeatCount("");
    setFilterTransmission("");
    setFilterFuelType("");
    setFilterBodyType("");
    setFilterRequiredLicenseClassId("");
    setFilterIsActive("");
    setPage(1);
  }

  function openCreate() {
    setEditItem(null); setModalOpen(true);
  }
  function openEdit(item: VehicleModelVariantResponse) {
    setEditItem(item); setModalOpen(true);
  }

  async function handleToggleActive(item: VehicleModelVariantResponse) {
    await updateVehicleModelVariant(item.id, {
      modelId: item.modelId, name: item.name, vehicleType: "Car",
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
  const hasActiveFilters = filterBrandId || filterModelId || filterSeatCount || filterTransmission || filterFuelType || filterBodyType || filterRequiredLicenseClassId || filterIsActive;

  return (
    <div className="space-y-5">
      <OperationsHero>
<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div><h1 className="text-2xl font-semibold text-text-primary">{t("carVariants.title")}</h1><p className="mt-1 text-sm text-text-muted">{t("carVariants.description")}</p></div>
        <Button onClick={openCreate}><Plus className="h-4 w-4" /> {t("carVariants.add")}</Button>
      </div>
      </OperationsHero>
      {error && <Alert variant="error">{t(error)}</Alert>}
      <>
      <OperationsFilterPanel title={t("carVariants.filtersTitle")}>
<div className="flex flex-wrap items-end gap-3  ">
          <OperationsFilterField label={t("ui.keyword")}><div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input ref={searchRef} type="text" value={keyword} onChange={(e) => setKeyword(e.target.value)} onKeyDown={handleKeyDown} placeholder={t("carVariants.searchPlaceholder")} className="h-9 w-full rounded-md border border-ui-border-strong bg-surface-card pl-9 pr-3 text-sm text-text-primary placeholder-text-muted outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
          </div></OperationsFilterField>
          <button type="button" onClick={handleSearch} className="inline-flex h-9 items-center gap-1.5 rounded-md bg-brand-700 px-4 text-sm font-medium text-white transition-colors hover:bg-brand-800"><Search className="h-4 w-4" /> {t("ui.search")}</button>
          <button type="button" onClick={() => setShowFilters((prev) => !prev)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-sm font-medium transition-colors ${showFilters || hasActiveFilters ? "border-brand-300 bg-brand-50 text-brand-700" : "border-ui-border-strong text-text-secondary hover:bg-surface-base"}`}>
            <SlidersHorizontal className="h-4 w-4" /> {t("ui.filter")}
          </button>
        </div>
        {showFilters && (
          <div className="flex flex-wrap items-center gap-3  bg-surface-base ">
            <OperationsFilterDropdown label={t("carVariants.brand")} value={filterBrandId} onChange={(v) => { setFilterBrandId(v); setFilterModelId(""); setPage(1); }}
              options={[{ value: "", label: t("carVariants.allBrands") }, ...brands.filter((b) => b.vehicleType === "Car").map((b) => ({ value: String(b.id), label: b.name }))]} />
            <OperationsFilterDropdown label={t("carVariants.model")} value={filterModelId} onChange={(v) => { setFilterModelId(v); setPage(1); }}
              options={[{ value: "", label: !filterBrandId ? t("carVariants.selectBrandFirst") : t("carVariants.allModels") }, ...filterModels.map((m) => ({ value: String(m.id), label: m.name }))]} />
            <OperationsFilterDropdown label={t("carVariants.seatCount")} value={filterSeatCount} onChange={(v) => { setFilterSeatCount(v); setPage(1); }}
              options={[{ value: "", label: t("carVariants.seatCount") }, ...seatCounts.map((item) => ({ value: item, label: t("carVariants.seatsOption", { count: Number(item) }) }))]} />
            <OperationsFilterDropdown label={t("carVariants.fuel")} value={filterFuelType} onChange={(v) => { setFilterFuelType(v); setPage(1); }}
              options={[{ value: "", label: t("carVariants.fuel") }, ...fuelTypeOptions]} />
            <OperationsFilterDropdown label={t("carVariants.bodyType")} value={filterBodyType} onChange={(v) => { setFilterBodyType(v); setPage(1); }}
              options={[{ value: "", label: t("carVariants.bodyType") }, ...carBodyTypes.map((item) => ({ value: item, label: bodyTypeLabelKeys[item] ? t(bodyTypeLabelKeys[item]) : item }))]} />
            <OperationsFilterDropdown label={t("carVariants.transmission")} value={filterTransmission} onChange={(v) => { setFilterTransmission(v); setPage(1); }}
              options={[{ value: "", label: t("carVariants.transmission") }, ...transmissionOptions.map((item) => ({ value: item, label: transmissionLabelKeys[item] ? t(transmissionLabelKeys[item]) : item }))]} />
            <OperationsFilterDropdown label={t("carVariants.license")} value={filterRequiredLicenseClassId} onChange={(v) => { setFilterRequiredLicenseClassId(v); setPage(1); }}
              options={[{ value: "", label: t("carVariants.license") }, ...licenseClasses.map((l) => ({ value: String(l.id), label: `${l.code} - ${l.displayName}` }))]} />
            <OperationsFilterDropdown label={t("ui.status")} value={filterIsActive} onChange={(v) => { setFilterIsActive(v); setPage(1); }}
              options={[{ value: "", label: t("ui.all") }, { value: "true", label: t("ui.active") }, { value: "false", label: t("ui.inactive") }]} />
            {hasActiveFilters && <button type="button" onClick={resetFilters} className="text-xs font-medium text-brand-700 hover:text-brand-800">{t("ui.clearFilters")}</button>}
          </div>
        )}
      </OperationsFilterPanel>
<div className="ops-card overflow-hidden rounded-md border border-ui-border bg-surface-card">

        <div className="flex items-center justify-between border-b border-ui-border px-4 py-3">
          <div className="text-sm font-medium text-text-secondary">{t("carVariants.count", { count: totalCount })}</div>
          {isLoading && <LoadingSpinner variant="inline" className="h-4 w-4" />}
        </div>
        <div className="ops-table-scroll overflow-x-auto">
          <table className="min-w-[880px] ops-data-table min-w-full divide-y divide-ui-border text-sm">
            <thead className="bg-surface-base text-left text-xs font-semibold uppercase text-text-muted">
              <tr><th className="px-4 py-3">{t("carVariants.name")}</th><th className="px-4 py-3">{t("carVariants.modelLabel")}</th><th className="px-4 py-3">{t("carVariants.brand")}</th><th className="px-4 py-3">{t("carVariants.seats")}</th><th className="px-4 py-3">{t("carVariants.transmission")}</th><th className="px-4 py-3">{t("carVariants.fuel")}</th><th className="px-4 py-3">{t("carVariants.license")}</th><th className="px-4 py-3">{t("ui.status")}</th><th className="px-4 py-3 text-center">{t("ui.actions")}</th></tr>
            </thead>
            <tbody className="divide-y divide-ui-border">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-surface-base">
                  <td className="px-4 py-3 font-medium text-text-primary">{item.name}</td>
                  <td className="px-4 py-3 text-text-secondary">{item.modelName}</td>
                  <td className="px-4 py-3 text-text-secondary">{item.brandName}</td>
                  <td className="px-4 py-3 text-text-secondary">{item.seatCount ?? "-"}</td>
                  <td className="px-4 py-3 text-text-secondary">{item.transmission ?? "-"}</td>
                  <td className="px-4 py-3 text-text-secondary">{getFuelTypeLabel(item.fuelType)}</td>
                  <td className="px-4 py-3 text-text-secondary">{item.requiredLicenseClassCode
                    ? (item.requiredLicenseClassSystemVersion === "LegacyBefore2025"
                      ? t("carVariants.licenseLegacy", { code: item.requiredLicenseClassCode })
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
              {!isLoading && items.length === 0 && <tr><td colSpan={9} className="px-4 py-10 text-center text-sm text-text-muted">{t("carVariants.empty")}</td></tr>}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-ui-border px-4 py-3">
            <div className="text-sm text-text-muted">{t("carVariants.page", { page, total: totalPages })}</div>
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

      <CarVariantFormModal
        isOpen={modalOpen}
        item={editItem}
        brands={brands}
        licenseClasses={licenseClasses}
        onClose={() => setModalOpen(false)}
        onSaved={() => { setModalOpen(false); void load(page, keyword); }}
      />
    </div>
  );
}
