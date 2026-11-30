import { useTranslation } from "react-i18next";
import { ReportDropdown as FormDropdown } from "./ReportDropdown";
import { reportLabels } from "../reportUtils";
import type { VehicleScopeFilters as Scope, VehicleScopeOptions } from "../types";

export default function VehicleScopeFilters({ value, options, onChange }: {
  value: Scope; options?: VehicleScopeOptions; onChange: (value: Scope) => void;
}) {
  const { t } = useTranslation("reporting");
  const brands = (options?.brands ?? []).filter(brand => !value.vehicleType || brand.vehicleType === value.vehicleType);
  const models = (options?.models ?? []).filter(model => model.brandId === value.brandId);
  return <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
    <label className="min-w-0 space-y-1.5 text-sm font-medium">{t("vehicleReport.scope.vehicleType")}
      <FormDropdown aria-label={t("vehicleReport.scope.vehicleType")} className="!mt-0" value={value.vehicleType ?? ""} disabled={!options}
        onChange={next => onChange({ ...value, vehicleType: next || undefined, brandId: undefined, modelId: undefined })}
        options={[{ value: "", label: t("vehicleReport.scope.allTypes") },
          ...(value.vehicleType && !options?.vehicleTypes.includes(value.vehicleType) ? [{ value: value.vehicleType, label: reportLabels[value.vehicleType] ?? value.vehicleType }] : []),
          ...(options?.vehicleTypes ?? []).map(type => ({ value: type, label: reportLabels[type] ?? type }))]} />
    </label>
    <label className="min-w-0 space-y-1.5 text-sm font-medium">{t("vehicleReport.scope.brand")}
      <FormDropdown aria-label={t("vehicleReport.scope.brand")} className="!mt-0" value={value.brandId ? String(value.brandId) : ""} disabled={!options}
        onChange={next => onChange({ ...value, brandId: next ? Number(next) : undefined, modelId: undefined })}
        options={[{ value: "", label: t("vehicleReport.scope.allBrands") },
          ...(value.brandId && !brands.some(brand => brand.id === value.brandId) ? [{ value: String(value.brandId), label: `#${value.brandId}` }] : []),
          ...brands.map(brand => ({ value: String(brand.id), label: brand.name }))]} />
    </label>
    <label className="min-w-0 space-y-1.5 text-sm font-medium">{t("vehicleReport.scope.model")}
      <FormDropdown aria-label={t("vehicleReport.scope.model")} className="!mt-0" value={value.modelId ? String(value.modelId) : ""} disabled={!options || !value.brandId}
        onChange={next => onChange({ ...value, modelId: next ? Number(next) : undefined })}
        options={[{ value: "", label: t(value.brandId ? "vehicleReport.scope.allModels" : "vehicleReport.scope.chooseBrand") },
          ...(value.modelId && !models.some(model => model.id === value.modelId) ? [{ value: String(value.modelId), label: `#${value.modelId}` }] : []),
          ...models.map(model => ({ value: String(model.id), label: model.name }))]} />
    </label>
    <label className="min-w-0 space-y-1.5 text-sm font-medium">{t("vehicleReport.scope.city")}
      <FormDropdown aria-label={t("vehicleReport.scope.city")} className="!mt-0" value={value.city ?? ""} disabled={!options}
        onChange={next => onChange({ ...value, city: next || undefined })}
        options={[{ value: "", label: t("vehicleReport.scope.allCities") },
          ...(value.city && !options?.cities.includes(value.city) ? [{ value: value.city, label: value.city }] : []),
          ...(options?.cities ?? []).map(city => ({ value: city, label: city }))]} />
    </label>
  </div>;
}
