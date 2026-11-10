import OperationsFilterField from "@/components/operations/OperationsFilterField";
import { OperationsFilterPanel } from "@/components/operations/OperationsPanel";
import OperationsHero from "@/components/operations/OperationsHero";
import { ChevronDown, ChevronLeft, ChevronRight, Search, SlidersHorizontal } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import Alert from "@/components/common/Alert";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import useClickOutside from "@/hooks/useClickOutside";
import { getVehicleBrands } from "@/features/vehicleBrands/services/vehicleBrandService";
import { getVehicleModelsByBrand } from "@/features/vehicleModels/services/vehicleModelService";
import { getVehicleModelVariants } from "@/features/vehicleModelVariants/services/vehicleModelVariantService";
import { getAllDriverLicenseClasses } from "@/features/driverLicenseClasses/services/driverLicenseClassService";
import { fuelTypeOptions, getFuelTypeLabel, getMotorbikeTypeLabel, motorbikeTypeOptions } from "@/features/vehicleModelVariants/options";
import type { VehicleBrandResponse } from "@/features/vehicleBrands/types";
import type { VehicleModelResponse } from "@/features/vehicleModels/types";
import type { VehicleModelVariantResponse } from "@/features/vehicleModelVariants/types";
import type { DriverLicenseClassResponse } from "@/features/driverLicenseClasses/types";

const PAGE_SIZE = 10;

const carBodyTypes = ["Sedan", "SUV", "Hatchback", "Coupe", "Convertible", "Pickup", "MPV/Minivan", "Wagon"];
const seatCounts = ["2", "4", "5", "7", "8", "9", "16", "29", "30"];
const bodyTypeLabelKeys: Record<string, string> = {
  Convertible: "catalog.bodyTypeLabels.Convertible",
  Pickup: "catalog.bodyTypeLabels.Pickup",
};

function normalizeVehicleType(value: string) {
  return value === "Motorcycle" ? "Motorbike" : value;
}

function vehicleTypeKey(value: string) {
  return normalizeVehicleType(value) === "Car" ? "ui.vehicleTypeCar" : "ui.vehicleTypeMotorbike";
}

function licenseLabel(item: VehicleModelVariantResponse, t: TFunction<"admin">) {
  if (!item.requiredLicenseClassCode) return "-";
  return item.requiredLicenseClassSystemVersion === "LegacyBefore2025"
    ? t("catalog.licenseLegacy", { code: item.requiredLicenseClassCode })
    : item.requiredLicenseClassCode;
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

export default function AdminVehicleCatalogPage() {
  const { t } = useTranslation("admin");
  const [items, setItems] = useState<VehicleModelVariantResponse[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [keyword, setKeyword] = useState("");
  const [sortBy, setSortBy] = useState("");
  const [vehicleType, setVehicleType] = useState("");
  const [brandId, setBrandId] = useState("");
  const [modelId, setModelId] = useState("");
  const [bodyType, setBodyType] = useState("");
  const [seatCount, setSeatCount] = useState("");
  const [fuelType, setFuelType] = useState("");
  const [bikeType, setBikeType] = useState("");
  const [requiredLicenseClassId, setRequiredLicenseClassId] = useState("");
  const [licenseSystemVersion, setLicenseSystemVersion] = useState("");
  const [showFilters, setShowFilters] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [brands, setBrands] = useState<VehicleBrandResponse[]>([]);
  const [models, setModels] = useState<VehicleModelResponse[]>([]);
  const [licenseClasses, setLicenseClasses] = useState<DriverLicenseClassResponse[]>([]);
  const [isActiveFilter, setIsActiveFilter] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    getVehicleBrands({ pageSize: 500 }).then((r) => setBrands(r.items)).catch(() => {});
    getAllDriverLicenseClasses().then(setLicenseClasses).catch(() => {});
  }, []);

  useEffect(() => {
    if (!brandId) {
      setModels([]);
      setModelId("");
      return;
    }

    getVehicleModelsByBrand(Number(brandId)).then((data) => {
      setModels(data);
      setModelId((current) => data.some((model) => String(model.id) === current) ? current : "");
    }).catch(() => setModels([]));
  }, [brandId]);

  const visibleBrands = brands.filter((brand) => !vehicleType || normalizeVehicleType(brand.vehicleType) === vehicleType);
  const visibleLicenses = licenseClasses.filter((license) => !licenseSystemVersion || license.systemVersion === licenseSystemVersion);
  const hasActiveFilters = sortBy || vehicleType || brandId || modelId || bodyType || seatCount || fuelType || bikeType || requiredLicenseClassId || licenseSystemVersion || isActiveFilter;

  const load = useCallback(async (nextPage: number) => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await getVehicleModelVariants({
        page: nextPage,
        pageSize: PAGE_SIZE,
        keyword: keyword || undefined,
        sortBy: sortBy || undefined,
        vehicleType: vehicleType || undefined,
        brandId: brandId || undefined,
        modelId: modelId || undefined,
        bodyType: bodyType || undefined,
        seatCount: seatCount || undefined,
        fuelType: fuelType || undefined,
        bikeType: bikeType || undefined,
        requiredLicenseClassId: requiredLicenseClassId || undefined,
        licenseSystemVersion: licenseSystemVersion || undefined,
        isActive: isActiveFilter || undefined,
      });
      setItems(result.items);
      setTotalCount(result.totalCount);
      setPage(result.page);
      setTotalPages(result.totalPages);
    } catch {
      setError("catalog.loadError");
    } finally {
      setIsLoading(false);
    }
  }, [keyword, sortBy, vehicleType, brandId, modelId, bodyType, seatCount, fuelType, bikeType, requiredLicenseClassId, licenseSystemVersion, isActiveFilter]);

  useEffect(() => { void load(1); }, [load]);

  function resetFilters() {
    setKeyword("");
    setSortBy("");
    setVehicleType("");
    setBrandId("");
    setModelId("");
    setBodyType("");
    setSeatCount("");
    setFuelType("");
    setBikeType("");
    setRequiredLicenseClassId("");
    setLicenseSystemVersion("");
    setIsActiveFilter("");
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

  return (
    <div className="space-y-5">
      <OperationsHero>
<div>
        <h1 className="text-2xl font-semibold text-text-primary">{t("catalog.title")}</h1>
        <p className="mt-1 text-sm text-text-muted">{t("catalog.description")}</p>
      </div>
      </OperationsHero>

      {error && <Alert variant="error">{t(error)}</Alert>}

      <>
      <OperationsFilterPanel title={t("catalog.filtersTitle")}>
<div className="flex flex-wrap items-end gap-3  ">
          <OperationsFilterField label={t("ui.keyword")}><div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input ref={searchRef} type="text" value={keyword} onChange={(e) => { setKeyword(e.target.value); setPage(1); }} placeholder={t("catalog.searchPlaceholder")} className="h-9 w-full rounded-md border border-ui-border-strong bg-surface-card pl-9 pr-3 text-sm text-text-primary placeholder-text-muted outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
          </div></OperationsFilterField>
          <button type="button" onClick={() => setShowFilters((prev) => !prev)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-sm font-medium transition-colors ${showFilters || hasActiveFilters ? "border-brand-300 bg-brand-50 text-brand-700" : "border-ui-border-strong text-text-secondary hover:bg-surface-base"}`}>
            <SlidersHorizontal className="h-4 w-4" /> {t("ui.filter")}
          </button>
        </div>

        {showFilters && (
          <div className="flex flex-wrap items-center gap-3  bg-surface-base ">
            <FilterDropdown label={t("catalog.sortLabel")} value={sortBy} onChange={(v) => { setSortBy(v); setPage(1); }} options={[{ value: "", label: t("catalog.sort.newest") }, { value: "name_asc", label: t("catalog.sort.nameAsc") }, { value: "name_desc", label: t("catalog.sort.nameDesc") }]} />
            <FilterDropdown label={t("catalog.vehicleType")} value={vehicleType} onChange={(v) => { setVehicleType(v); setBrandId(""); setModelId(""); setBodyType(""); setSeatCount(""); setBikeType(""); setPage(1); }} options={[{ value: "", label: t("ui.all") }, { value: "Car", label: t("ui.vehicleTypeCar") }, { value: "Motorbike", label: t("ui.vehicleTypeMotorbike") }]} />
            <FilterDropdown label={t("catalog.brand")} value={brandId} onChange={(v) => { setBrandId(v); setModelId(""); setPage(1); }} options={[{ value: "", label: t("ui.all") }, ...visibleBrands.map((brand) => ({ value: String(brand.id), label: brand.name }))]} />
            <FilterDropdown label={t("catalog.model")} value={modelId} onChange={(v) => { setModelId(v); setPage(1); }} options={[{ value: "", label: t("ui.all") }, ...models.map((model) => ({ value: String(model.id), label: model.name }))]} />
            <FilterDropdown label={t("catalog.fuel")} value={fuelType} onChange={(v) => { setFuelType(v); setPage(1); }} options={[{ value: "", label: t("ui.all") }, ...fuelTypeOptions]} />
            {(vehicleType === "" || vehicleType === "Car") && (
              <>
                <FilterDropdown label={t("catalog.bodyType")} value={bodyType} onChange={(v) => { setBodyType(v); setPage(1); }} options={[{ value: "", label: t("ui.all") }, ...carBodyTypes.map((item) => ({ value: item, label: bodyTypeLabelKeys[item] ? t(bodyTypeLabelKeys[item]) : item }))]} />
                <FilterDropdown label={t("catalog.seatCount")} value={seatCount} onChange={(v) => { setSeatCount(v); setPage(1); }} options={[{ value: "", label: t("ui.all") }, ...seatCounts.map((item) => ({ value: item, label: item }))]} />
              </>
            )}
            {(vehicleType === "" || vehicleType === "Motorbike") && (
              <FilterDropdown label={t("catalog.bikeType")} value={bikeType} onChange={(v) => { setBikeType(v); setPage(1); }} options={[{ value: "", label: t("ui.all") }, ...motorbikeTypeOptions]} />
            )}
            <FilterDropdown label={t("catalog.licenseSystem")} value={licenseSystemVersion} onChange={(v) => { setLicenseSystemVersion(v); setRequiredLicenseClassId(""); setPage(1); }} options={[{ value: "", label: t("ui.all") }, { value: "Current", label: t("catalog.licenseSystemCurrent") }, { value: "LegacyBefore2025", label: t("catalog.licenseSystemLegacy") }]} />
            <FilterDropdown label={t("catalog.license")} value={requiredLicenseClassId} onChange={(v) => { setRequiredLicenseClassId(v); setPage(1); }} options={[{ value: "", label: t("ui.all") }, ...visibleLicenses.map((license) => ({ value: String(license.id), label: `${license.code} - ${license.displayName}` }))]} />
            <FilterDropdown label={t("ui.status")} value={isActiveFilter} onChange={(v) => { setIsActiveFilter(v); setPage(1); }} options={[{ value: "", label: t("ui.all") }, { value: "true", label: t("ui.active") }, { value: "false", label: t("ui.inactive") }]} />
            {hasActiveFilters && <button type="button" onClick={resetFilters} className="text-xs font-medium text-brand-700 hover:text-brand-800">{t("ui.clearFilters")}</button>}
          </div>
        )}
      </OperationsFilterPanel>
<div className="ops-card overflow-hidden rounded-md border border-ui-border bg-surface-card">


        <div className="flex items-center justify-between border-b border-ui-border px-4 py-3">
          <div className="text-sm font-medium text-text-secondary">{t("catalog.count", { count: totalCount })}</div>
          {isLoading && <LoadingSpinner className="h-4 w-4" />}
        </div>

        <div className="ops-table-scroll overflow-x-auto">
          <table className="min-w-[880px] ops-data-table min-w-full divide-y divide-ui-border text-sm">
            <thead className="bg-surface-base text-left text-xs font-semibold uppercase text-text-muted">
              <tr>
                <th className="px-4 py-3">{t("catalog.variant")}</th>
                <th className="px-4 py-3">{t("catalog.type")}</th>
                <th className="px-4 py-3">{t("catalog.brand")}</th>
                <th className="px-4 py-3">{t("catalog.model")}</th>
                <th className="px-4 py-3">{t("catalog.styleOrType")}</th>
                <th className="px-4 py-3">{t("catalog.seatCount")}</th>
                <th className="px-4 py-3">{t("catalog.fuel")}</th>
                <th className="px-4 py-3">{t("catalog.engine")}</th>
                <th className="px-4 py-3">{t("catalog.license")}</th>
                <th className="px-4 py-3">{t("ui.status")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ui-border">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-surface-base">
                  <td className="px-4 py-3 font-medium text-text-primary">{item.name}</td>
                  <td className="px-4 py-3 text-text-secondary">{t(vehicleTypeKey(item.vehicleType))}</td>
                  <td className="px-4 py-3 text-text-secondary">{item.brandName}</td>
                  <td className="px-4 py-3 text-text-secondary">{item.modelName}</td>
                  <td className="px-4 py-3 text-text-secondary">{normalizeVehicleType(item.vehicleType) === "Car" ? item.bodyType ?? "-" : getMotorbikeTypeLabel(item.bikeType)}</td>
                  <td className="px-4 py-3 text-text-secondary">{item.seatCount ?? "-"}</td>
                  <td className="px-4 py-3 text-text-secondary">{getFuelTypeLabel(item.fuelType)}</td>
                  <td className="px-4 py-3 text-text-secondary">{item.engineCapacity ?? item.drivetrain ?? "-"}</td>
                  <td className="px-4 py-3 text-text-secondary">{licenseLabel(item, t)}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded px-2 py-1 text-xs font-medium ${item.isActive ? "bg-emerald-100 text-emerald-700" : "bg-surface-subtle text-text-secondary"}`}>{item.isActive ? t("ui.active") : t("ui.inactive")}</span>
                  </td>
                </tr>
              ))}
              {!isLoading && items.length === 0 && <tr><td colSpan={10} className="px-4 py-10 text-center text-sm text-text-muted">{t("catalog.empty")}</td></tr>}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-ui-border px-4 py-3">
            <div className="text-sm text-text-muted">{t("catalog.page", { page, total: totalPages })}</div>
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
    </div>
  );
}
