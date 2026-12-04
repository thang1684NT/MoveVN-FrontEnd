import { AlertCircle, ArrowLeft, Bike, Car, Check, ChevronLeft, ChevronRight, Save } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import FormDropdown from "@/components/common/FormDropdown";
import { Skeleton } from "@/components/common/Skeleton";
import AddressAutocomplete, { type SelectedAddress } from "@/features/locations/components/AddressAutocomplete";
import PricingModeHelp from "@/features/vehicles/components/PricingModeHelp";
import VehicleDescriptionField from "@/features/vehicles/components/VehicleDescriptionField";
import VehicleDescriptionEnField from "@/features/vehicles/components/VehicleDescriptionEnField";
import VehicleSurchargePolicyEditor, { isSurchargePoliciesValid, normalizeSurchargePolicies } from "@/features/vehicles/components/VehicleSurchargePolicyEditor";
import { getCatalogAreas, getCatalogFeatures, getVehicleById, getVehiclePricing, updateVehicle, updateVehiclePricing } from "@/features/vehicles/services/vehicleService";
import type { CatalogArea, CatalogFeature, VehiclePricingResponse, VehicleResponse, VehicleSurchargePolicy } from "@/features/vehicles/types";
import { formatTransmission } from "@/features/vehicles/transmission";
import { formatFuelType } from "@/features/vehicles/fuel";
import VehicleVariantFacts from "@/features/vehicles/components/VehicleVariantFacts";

const steps = ["vehicles.steps.type", "vehicles.steps.brandModel", "vehicles.steps.info", "vehicles.steps.pricingAddress", "vehicles.steps.features"];

function OwnerVehicleEditSkeleton() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <div className="mb-6 flex items-center gap-3">
        <Skeleton className="h-9 w-9 rounded-lg" />
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-4 w-36" />
      </div>

      <div className="relative mb-8">
        <Skeleton className="absolute left-0 right-0 top-1/2 h-0.5 -translate-y-1/2 rounded-none" />
        <div className="relative z-10 flex justify-between">
          {steps.map((label) => (
            <div key={label} className="flex flex-col items-center gap-2">
              <Skeleton className="h-9 w-9 rounded-full" />
              <Skeleton className="h-3 w-16" />
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-ui-border bg-surface-card shadow-sm">
        <div className="space-y-5 p-6">
          <div>
            <Skeleton className="mb-2 h-6 w-40" />
            <Skeleton className="h-4 w-64" />
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-10 w-full rounded-lg" />
              </div>
            ))}
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-24 w-full rounded-lg" />
          </div>
        </div>
        <div className="flex items-center justify-between border-t border-ui-border px-6 py-4">
          <Skeleton className="h-10 w-24 rounded-lg" />
          <div className="flex gap-3">
            <Skeleton className="h-10 w-32 rounded-lg" />
            <Skeleton className="h-10 w-28 rounded-lg" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function OwnerVehicleEditPage() {
  const { t } = useTranslation("owner");
  const { id } = useParams();
  const navigate = useNavigate();
  const detailPath = id ? `/owner/vehicles/${id}` : "/owner/vehicles";

  const [vehicle, setVehicle] = useState<VehicleResponse | null>(null);
  const [pricing, setPricing] = useState<VehiclePricingResponse | null>(null);
  const [areas, setAreas] = useState<CatalogArea[]>([]);
  const [features, setFeatures] = useState<CatalogFeature[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState(2);

  const [year, setYear] = useState(2025);
  const [licensePlate, setLicensePlate] = useState("");
  const [odometerKm, setOdometerKm] = useState("");
  const [description, setDescription] = useState("");
  const [descriptionEn, setDescriptionEn] = useState("");
  const [address, setAddress] = useState("");
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [areaId, setAreaId] = useState<number | null>(null);
  const [selectedProvince, setSelectedProvince] = useState("");
  const [selectedFeatureIds, setSelectedFeatureIds] = useState<number[]>([]);

  const [pricingMode, setPricingMode] = useState<"Fixed" | "Auto">("Fixed");
  const [fixedPricePerDay, setFixedPricePerDay] = useState("");
  const [depositPercent, setDepositPercent] = useState(20);
  const [securityRequiresDeposit, setSecurityRequiresDeposit] = useState(false);
  const [securityDepositAmount, setSecurityDepositAmount] = useState("");
  const [deliveryFreeKm, setDeliveryFreeKm] = useState("");
  const [deliveryFeePerKm, setDeliveryFeePerKm] = useState("");
  const [deliveryMaxKm, setDeliveryMaxKm] = useState("");
  const [surchargePolicies, setSurchargePolicies] = useState<VehicleSurchargePolicy[]>([]);
  const [saving, setSaving] = useState<string | null>(null);

  const suggestion = pricing?.suggestion;
  const suggestedMin = suggestion?.suggestedMinPrice;
  const suggestedMax = suggestion?.suggestedMaxPrice;
  const hasAutoSuggestion = suggestion?.hasSuggestion === true
    && suggestedMin != null && suggestedMax != null && suggestedMin > 0 && suggestedMax >= suggestedMin;
  const savedMin = pricing?.autoMinPrice ?? vehicle?.autoMinPrice;
  const savedMax = pricing?.autoMaxPrice ?? vehicle?.autoMaxPrice;
  const hasSavedRange = savedMin != null && savedMax != null && savedMin > 0 && savedMax >= savedMin
    && (!hasAutoSuggestion || (savedMin >= suggestedMin && savedMax <= suggestedMax));
  const autoMinPrice = hasSavedRange ? savedMin : hasAutoSuggestion ? suggestedMin : null;
  const autoMaxPrice = hasSavedRange ? savedMax : hasAutoSuggestion ? suggestedMax : null;

  const provinces = useMemo(() => [...new Set(areas.map((area) => area.province))].sort(), [areas]);
  const provinceAreas = useMemo(
    () => areas.filter((area) => area.province === selectedProvince).sort((a, b) => a.district.localeCompare(b.district)),
    [areas, selectedProvince],
  );
  const descriptionSuggestionRequest = useMemo(() => {
    if (!vehicle || !Number.isInteger(year) || year < 1900) return null;
    return {
      brandId: vehicle.brandId,
      modelId: vehicle.modelId,
      variantId: vehicle.variantId,
      vehicleType: vehicle.vehicleType,
      year,
      featureIds: selectedFeatureIds,
    };
  }, [selectedFeatureIds, vehicle, year]);

  const loadData = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    setError(null);
    try {
      const vehicleData = await getVehicleById(Number(id));
      const [areaList, featureList, pricingData] = await Promise.all([
        getCatalogAreas(),
        getCatalogFeatures(vehicleData.vehicleType),
        getVehiclePricing(Number(id)),
      ]);

      setVehicle(vehicleData);
      setPricing(pricingData ?? null);
      setAreas(areaList);
      setFeatures(featureList);
      setYear(vehicleData.year);
      setLicensePlate(vehicleData.licensePlate);
      setOdometerKm(vehicleData.odometerKm?.toString() ?? "");
      setDescription(vehicleData.description ?? "");
      setDescriptionEn(vehicleData.descriptionEn ?? "");
      setAddress(vehicleData.address);
      setLatitude(vehicleData.latitude ?? null);
      setLongitude(vehicleData.longitude ?? null);
      setAreaId(vehicleData.areaId);
      setSelectedProvince(areaList.find((area) => area.id === vehicleData.areaId)?.province ?? "");
      setSelectedFeatureIds(vehicleData.features.map((f) => f.id));
      setPricingMode(pricingData?.pricingMode ?? vehicleData.pricingMode ?? "Fixed");
      setFixedPricePerDay((pricingData?.fixedPricePerDay ?? vehicleData.fixedPricePerDay ?? vehicleData.pricePerDay).toString());
      setDepositPercent(Math.max(20, vehicleData.depositPercent ?? 20));
      setDeliveryFreeKm(vehicleData.deliveryFreeRadiusKm != null ? String(vehicleData.deliveryFreeRadiusKm) : "");
      setDeliveryFeePerKm(vehicleData.deliveryFeePerKm != null ? String(vehicleData.deliveryFeePerKm) : "");
      setDeliveryMaxKm(vehicleData.deliveryMaxRadiusKm != null ? String(vehicleData.deliveryMaxRadiusKm) : "");
      setSecurityRequiresDeposit(vehicleData.securityRequiresDeposit ?? false);
      setSecurityDepositAmount(vehicleData.securityDepositAmount ? String(vehicleData.securityDepositAmount) : "");
      setSurchargePolicies(vehicleData.surchargePolicies ?? []);
    } catch {
      setError(t("vehicles.edit.loadError"));
    } finally {
      setIsLoading(false);
    }
  }, [id, t]);

  useEffect(() => { void loadData(); }, [loadData]);

  function isPriceInSuggestion(value: number) {
    const suggestion = pricing?.suggestion;
    if (!suggestion?.hasSuggestion || suggestion.suggestedMinPrice == null || suggestion.suggestedMaxPrice == null) return true;
    return value >= suggestion.suggestedMinPrice && value <= suggestion.suggestedMaxPrice;
  }

  function isPricingValid() {
    if (pricingMode === "Fixed") {
      const fixed = Number(fixedPricePerDay);
      return fixed > 0 && isPriceInSuggestion(fixed);
    }
    return autoMinPrice != null && autoMaxPrice != null
      && isPriceInSuggestion(autoMinPrice) && isPriceInSuggestion(autoMaxPrice);
  }

  function isDepositValid() {
    return depositPercent >= 20 && depositPercent <= 50;
  }

  function deliveryNumberOrNull(value: string): number | null {
    if (value.trim() === "") return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  function isDeliveryValid() {
    const free = deliveryFreeKm.trim() === "" ? null : Number(deliveryFreeKm);
    const perKm = deliveryFeePerKm.trim() === "" ? null : Number(deliveryFeePerKm);
    const max = deliveryMaxKm.trim() === "" ? null : Number(deliveryMaxKm);
    if (free !== null && (!Number.isFinite(free) || free < 0 || free > 1000)) return false;
    if (perKm !== null && (!Number.isFinite(perKm) || perKm < 0 || perKm > 1000000)) return false;
    if (max !== null && (!Number.isFinite(max) || max < 1 || max > 10000)) return false;
    if (free !== null && max !== null && max < free) return false;
    return true;
  }

  function isCollateralValid() {
    return !securityRequiresDeposit || (Number(securityDepositAmount) > 0);
  }

  function toggleFeature(featureId: number) {
    setSelectedFeatureIds((prev) => prev.includes(featureId) ? prev.filter((f) => f !== featureId) : [...prev, featureId]);
  }

  function handleProvinceChange(value: string) {
    setSelectedProvince(value);
    setAreaId(null);
  }

  function handleAddressSelect(selected: SelectedAddress) {
    setAddress(selected.address);
    setLatitude(selected.latitude);
    setLongitude(selected.longitude);
  }

  async function handleSaveInfo() {
    if (!vehicle || !id || !isDepositValid() || !isDeliveryValid() || !isCollateralValid() || !isSurchargePoliciesValid(surchargePolicies)) return;
    setSaving("info");
    setError(null);
    try {
      const updated = await updateVehicle(Number(id), {
        year,
        licensePlate: licensePlate.trim(),
        odometerKm: odometerKm ? Number(odometerKm) : null,
        description: description.trim() || null,
        descriptionEn: descriptionEn.trim() || null,
        address: address.trim(),
        areaId,
        latitude,
        longitude,
        pricePerDay: vehicle.pricePerDay,
        depositPercent,
        deliveryFreeRadiusKm: deliveryNumberOrNull(deliveryFreeKm),
        deliveryFeePerKm: deliveryNumberOrNull(deliveryFeePerKm),
        deliveryMaxRadiusKm: deliveryNumberOrNull(deliveryMaxKm),
        securityRequiresDeposit,
        securityDepositAmount: securityRequiresDeposit ? Number(securityDepositAmount) : 0,
        featureIds: selectedFeatureIds,
        surchargePolicies: normalizeSurchargePolicies(surchargePolicies),
      });
      if (updated) setVehicle(updated);
      navigate(detailPath);
    } catch {
      setError(t("vehicles.edit.errors.info"));
    } finally {
      setSaving(null);
    }
  }

  async function handleSaveFeatures() {
    if (!vehicle || !id || !isDepositValid() || !isDeliveryValid() || !isCollateralValid() || !isSurchargePoliciesValid(surchargePolicies)) return;
    setSaving("features");
    setError(null);
    try {
      const updated = await updateVehicle(Number(id), {
        year,
        licensePlate: licensePlate.trim(),
        odometerKm: odometerKm ? Number(odometerKm) : null,
        description: description.trim() || null,
        descriptionEn: descriptionEn.trim() || null,
        address: address.trim(),
        areaId,
        latitude,
        longitude,
        pricePerDay: vehicle.pricePerDay,
        depositPercent,
        deliveryFreeRadiusKm: deliveryNumberOrNull(deliveryFreeKm),
        deliveryFeePerKm: deliveryNumberOrNull(deliveryFeePerKm),
        deliveryMaxRadiusKm: deliveryNumberOrNull(deliveryMaxKm),
        securityRequiresDeposit,
        securityDepositAmount: securityRequiresDeposit ? Number(securityDepositAmount) : 0,
        featureIds: selectedFeatureIds,
        surchargePolicies: normalizeSurchargePolicies(surchargePolicies),
      });
      if (updated) {
        setVehicle(updated);
        setSelectedFeatureIds(updated.features.map((f) => f.id));
      }
      navigate(detailPath);
    } catch {
      setError(t("vehicles.edit.errors.features"));
    } finally {
      setSaving(null);
    }
  }

  async function handleSavePricing() {
    if (!vehicle || !id || !isPricingValid() || !isDepositValid() || !isDeliveryValid() || !isCollateralValid() || !isSurchargePoliciesValid(surchargePolicies)) return;
    setSaving("pricing");
    setError(null);
    try {
      const updatedVehicle = await updateVehicle(Number(id), {
        year,
        licensePlate: licensePlate.trim(),
        odometerKm: odometerKm ? Number(odometerKm) : null,
        description: description.trim() || null,
        descriptionEn: descriptionEn.trim() || null,
        address: address.trim(),
        areaId,
        latitude,
        longitude,
        pricePerDay: vehicle.pricePerDay,
        depositPercent,
        deliveryFreeRadiusKm: deliveryNumberOrNull(deliveryFreeKm),
        deliveryFeePerKm: deliveryNumberOrNull(deliveryFeePerKm),
        deliveryMaxRadiusKm: deliveryNumberOrNull(deliveryMaxKm),
        securityRequiresDeposit,
        securityDepositAmount: securityRequiresDeposit ? Number(securityDepositAmount) : 0,
        featureIds: selectedFeatureIds,
        surchargePolicies: normalizeSurchargePolicies(surchargePolicies),
      });
      const updated = await updateVehiclePricing(Number(id), {
        pricingMode,
        fixedPricePerDay: pricingMode === "Fixed" ? Number(fixedPricePerDay) : null,
        autoMinPrice: pricingMode === "Auto" ? autoMinPrice : null,
        autoMaxPrice: pricingMode === "Auto" ? autoMaxPrice : null,
      });
      setPricing(updated ?? null);
      if (updatedVehicle) setVehicle(updatedVehicle);
      navigate(detailPath);
    } catch {
      setError(t("vehicles.edit.errors.pricing"));
    } finally {
      setSaving(null);
    }
  }

  if (isLoading) return <OwnerVehicleEditSkeleton />;

  if (error && !vehicle) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="text-center">
          <AlertCircle className="mx-auto h-12 w-12 text-red-400" />
          <p className="mt-3 text-sm text-red-600">{error}</p>
          <button type="button" onClick={() => navigate("/owner/vehicles")} className="mt-3 rounded-lg bg-brand-700 px-4 py-2 text-sm text-white">{t("vehicles.common.back")}</button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <div className="member-page-banner member-page-banner--inline">
        <button type="button" onClick={() => navigate(detailPath)} className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-ui-border text-text-muted transition-colors hover:bg-surface-subtle">
          <ArrowLeft className="h-4 w-4" />
        </button>
        <h1 className="text-xl font-bold text-text-primary">{t("vehicles.edit.title")}</h1>
        <p className="mt-2 text-sm text-text-secondary">{t("booking:restriction.edit")}</p>
        {vehicle && (
          <span className="text-sm text-text-muted">- {vehicle.brandName} {vehicle.modelName}</span>
        )}
      </div>

      <div className="relative mb-8">
        <div className="absolute top-1/2 left-0 right-0 h-0.5 -translate-y-1/2 bg-surface-subtle" />
        <div className="relative z-10 flex justify-between">
          {steps.map((label, index) => {
            const isCurrent = index === step;
            return (
              <button key={label} type="button" onClick={() => setStep(index)} className="flex flex-col items-center group">
                <div className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold shadow-sm transition-all ${isCurrent ? "bg-brand-700 text-white ring-2 ring-brand-200 ring-offset-2" : "bg-surface-card text-text-muted ring-1 ring-slate-300 cursor-pointer group-hover:ring-brand-300 group-hover:text-brand-600"}`}>
                  {index + 1}
                </div>
                <span className={`mt-1.5 whitespace-nowrap text-xs font-medium ${isCurrent ? "text-brand-700" : "text-text-muted group-hover:text-brand-600"}`}>{t(label)}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-xl border border-ui-border bg-surface-card shadow-sm">
          <div className="p-6">
          {error && (
            <div className="mb-5 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" /> {error}
            </div>
          )}

          {step === 0 && (
            <div>
              <h2 className="mb-1 text-lg font-semibold text-text-primary">{t("vehicles.steps.type")}</h2>
              <p className="mb-5 text-sm text-text-muted">{t("vehicles.edit.typeStep.subtitle")}</p>
              <div className="grid grid-cols-2 gap-5">
                <div className={`flex flex-col items-center gap-4 rounded-xl border-2 p-10 ${vehicle?.vehicleType === "Car" ? "border-brand-500 bg-brand-50" : "border-ui-border opacity-60"}`}>
                  <Car className={`h-16 w-16 ${vehicle?.vehicleType === "Car" ? "text-brand-600" : "text-text-muted"}`} />
                  <span className={`text-lg font-semibold ${vehicle?.vehicleType === "Car" ? "text-brand-700" : "text-text-secondary"}`}>{t("vehicles.common.car")}</span>
                </div>
                <div className={`flex flex-col items-center gap-4 rounded-xl border-2 p-10 ${vehicle?.vehicleType === "Motorbike" ? "border-brand-500 bg-brand-50" : "border-ui-border opacity-60"}`}>
                  <Bike className={`h-16 w-16 ${vehicle?.vehicleType === "Motorbike" ? "text-brand-600" : "text-text-muted"}`} />
                  <span className={`text-lg font-semibold ${vehicle?.vehicleType === "Motorbike" ? "text-brand-700" : "text-text-secondary"}`}>{t("vehicles.common.motorbike")}</span>
                </div>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h2 className="mb-1 text-lg font-semibold text-text-primary">{t("vehicles.steps.brandModel")}</h2>
                <p className="mb-5 text-sm text-text-muted">{t("vehicles.edit.brandStep.subtitle")}</p>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="block text-sm font-medium text-text-muted">{t("vehicles.edit.brandStep.brand")}</label>
                  <p className="text-sm font-semibold text-text-primary">{vehicle?.brandName}</p>
                </div>
                <div className="space-y-1">
                  <label className="block text-sm font-medium text-text-muted">{t("vehicles.edit.brandStep.model")}</label>
                  <p className="text-sm font-semibold text-text-primary">{vehicle?.modelName}</p>
                </div>
                <div className="space-y-1">
                  <label className="block text-sm font-medium text-text-muted">{t("vehicles.edit.brandStep.variant")}</label>
                  <p className="text-sm font-semibold text-text-primary">{vehicle?.variantName ?? "-"}</p>
                </div>
                {vehicle?.vehicleType === "Car" && (
                  <div className="space-y-1">
                    <span className="block text-sm font-medium text-text-muted">{t("common:transmission.label")}</span>
                    <p className="text-sm font-semibold text-text-primary">{formatTransmission(vehicle.transmission)}</p>
                  </div>
                )}
                <div className="space-y-1">
                  <span className="block text-sm font-medium text-text-muted">{t("common:fuel.label")}</span>
                  <p className="text-sm font-semibold text-text-primary">{formatFuelType(vehicle?.fuelType)}</p>
                </div>
                {vehicle && <VehicleVariantFacts vehicle={vehicle} />}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h2 className="mb-1 text-lg font-semibold text-text-primary">{t("vehicles.edit.infoStep.heading")}</h2>
                <p className="mb-5 text-sm text-text-muted">{t("vehicles.edit.infoStep.subtitle")}</p>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="block text-sm font-medium text-text-secondary">{t("vehicles.fields.year")}</label>
                  <input type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} min={1990} max={2030} className="h-10 w-full rounded-lg border border-ui-border-strong px-3 text-sm outline-none transition-colors focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
                </div>
                <div className="space-y-1">
                  <label className="block text-sm font-medium text-text-secondary">{t("vehicles.fields.licensePlate")}</label>
                  <input value={licensePlate} readOnly aria-readonly="true" placeholder={t("vehicles.fields.licensePlatePlaceholder")} className="h-10 w-full cursor-not-allowed rounded-lg border border-ui-border-strong bg-surface-subtle px-3 text-sm text-text-muted outline-none" />
                </div>
                <div className="space-y-1">
                  <label className="block text-sm font-medium text-text-secondary">{t("vehicles.fields.odometer")}</label>
                  <input type="number" value={odometerKm} onChange={(e) => setOdometerKm(e.target.value)} min={0} placeholder={t("vehicles.fields.odometerPlaceholder")} className="h-10 w-full rounded-lg border border-ui-border-strong px-3 text-sm outline-none transition-colors focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
                </div>
              </div>
              <VehicleDescriptionField
                value={description}
                onChange={setDescription}
                request={descriptionSuggestionRequest}
                placeholder={t("vehicles.description.editPlaceholder")}
              />
              <VehicleDescriptionEnField
                value={descriptionEn}
                onChange={setDescriptionEn}
                viText={description}
              />
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="mb-1 text-lg font-semibold text-text-primary">{t("vehicles.edit.pricingStep.heading")}</h2>
                <p className="mb-5 text-sm text-text-muted">{t("vehicles.edit.pricingStep.subtitle")}</p>
              </div>
              <div className="space-y-1">
                <label className="block text-sm font-medium text-text-secondary">{t("vehicles.fields.province")}</label>
                <FormDropdown value={selectedProvince} onChange={handleProvinceChange} placeholder={t("vehicles.fields.provincePlaceholder")} options={provinces.map((province) => ({ value: province, label: province }))} />
              </div>
              <div className="space-y-1">
                <label className="block text-sm font-medium text-text-secondary">{t("vehicles.fields.ward")}</label>
                <FormDropdown value={areaId != null ? String(areaId) : ""} onChange={(v) => setAreaId(Number(v))} placeholder={t("vehicles.fields.wardPlaceholder")} disabled={!selectedProvince} options={provinceAreas.map((area) => ({ value: String(area.id), label: `${area.district} (${area.pricingRegionCode})` }))} />
              </div>
              <AddressAutocomplete
                value={address}
                onChange={setAddress}
                onSelect={handleAddressSelect}
                onManualChange={() => {
                  setLatitude(null);
                  setLongitude(null);
                }}
                placeholder={t("vehicles.fields.addressPlaceholder")}
              />
              {areaId && (
                <div className="space-y-1">
                  {pricing?.suggestion && (
                    <div className={`rounded-lg border p-4 text-sm ${pricing.suggestion.hasSuggestion ? "border-blue-200 bg-blue-50 text-blue-800" : "border-amber-200 bg-amber-50 text-amber-800"}`}>
                      <div className="flex items-start gap-2">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <div>
                          {pricing.suggestion.hasSuggestion ? (
                            <>
                              {t("vehicles.pricing.suggestedShortLabel")} <span className="font-semibold">{pricing.suggestion.suggestedMinPrice?.toLocaleString("vi-VN")}{t("common:currencySymbol")}</span> – <span className="font-semibold">{pricing.suggestion.suggestedMaxPrice?.toLocaleString("vi-VN")}{t("common:currencySymbol")}</span>{t("vehicles.pricing.perDaySuffix")}
                              {pricing.suggestion.dynamicSuggestedPrice != null && (
                                <span className="mt-2 inline-flex items-center rounded-md bg-surface-card px-2.5 py-1 text-xs font-semibold text-blue-700 ring-1 ring-blue-200">
                                  {t("vehicles.common.suggestedPrice", { price: `${pricing.suggestion.dynamicSuggestedPrice.toLocaleString("vi-VN")}${t("common:currencySymbol")}` })}
                                </span>
                              )}
                            </>
                          ) : t("vehicles.pricing.noSuggestionShort")}
                        </div>
                      </div>
                    </div>
                  )}
                  <div>
                    <div className="mb-2 flex items-center gap-1.5">
                      <label className="block text-sm font-medium text-text-secondary">{t("vehicles.pricing.modeLabel")}</label>
                      <PricingModeHelp />
                    </div>
                    <div className="flex gap-3">
                      <button type="button" onClick={() => setPricingMode("Fixed")} className={`flex flex-1 items-center justify-center gap-2 rounded-lg border-2 py-3 text-sm font-medium transition-all ${pricingMode === "Fixed" ? "border-brand-500 bg-brand-50 text-brand-700" : "border-ui-border text-text-secondary hover:border-ui-border-strong"}`}>
                        <span className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${pricingMode === "Fixed" ? "border-brand-600 bg-brand-600 text-white" : "border-ui-border-strong"}`}>{pricingMode === "Fixed" && <Check className="h-3 w-3" />}</span>
                        {t("vehicles.pricing.fixedMode")}
                      </button>
                      <button type="button" onClick={() => setPricingMode("Auto")} disabled={!hasAutoSuggestion} className={`flex flex-1 items-center justify-center gap-2 rounded-lg border-2 py-3 text-sm font-medium transition-all ${pricingMode === "Auto" ? "border-brand-500 bg-brand-50 text-brand-700" : hasAutoSuggestion ? "border-ui-border text-text-secondary hover:border-ui-border-strong" : "border-ui-border text-text-muted cursor-not-allowed"}`}>
                        <span className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${pricingMode === "Auto" ? "border-brand-600 bg-brand-600 text-white" : "border-ui-border-strong"}`}>{pricingMode === "Auto" && <Check className="h-3 w-3" />}</span>
                        {t("vehicles.pricing.autoMode")}
                      </button>
                    </div>
                  </div>
                  {pricingMode === "Fixed" ? (
                    <div className="space-y-1">
                      <label className="block text-sm font-medium text-text-secondary">{t("vehicles.pricing.priceLabel")}</label>
                      <div className="relative">
                        <input type="number" value={fixedPricePerDay} onChange={(e) => setFixedPricePerDay(e.target.value)} placeholder={t("vehicles.pricing.pricePlaceholder")} className="h-10 w-full rounded-lg border border-ui-border-strong px-3 pr-16 text-sm outline-none transition-colors focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
                        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-text-muted">{t("vehicles.pricing.currencyPerDay")}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label htmlFor="owner-vehicle-auto-min" className="block text-sm font-medium text-text-secondary">{t("vehicles.pricing.minPrice")}</label>
                        <input id="owner-vehicle-auto-min" type="number" value={autoMinPrice ?? ""} readOnly className="h-10 w-full rounded-lg border border-ui-border-strong bg-surface-base px-3 pr-16 text-sm text-text-secondary outline-none" />
                      </div>
                      <div className="space-y-1">
                        <label htmlFor="owner-vehicle-auto-max" className="block text-sm font-medium text-text-secondary">{t("vehicles.pricing.maxPrice")}</label>
                        <input id="owner-vehicle-auto-max" type="number" value={autoMaxPrice ?? ""} readOnly className="h-10 w-full rounded-lg border border-ui-border-strong bg-surface-base px-3 pr-16 text-sm text-text-secondary outline-none" />
                      </div>
                    </div>
                  )}
                  {!isPricingValid() && <p className="text-sm text-red-600">{t("vehicles.pricing.invalid")}</p>}
                </div>
              )}
              <div className="rounded-lg border border-ui-border bg-surface-base p-4">
                <label className="flex items-center justify-between gap-4">
                  <span>
                    <span className="block text-sm font-medium text-text-secondary">{t("vehicles.deposit.label")}
                      {depositPercent > 0 && (
                        <span className="ml-2 text-xs font-normal text-text-muted">
                          {t("vehicles.deposit.inlineNote", { percent: depositPercent })}
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block text-xs text-text-muted">{t("vehicles.deposit.hint")}</span>
                  </span>
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={20}
                      max={50}
                      step={5}
                      value={depositPercent}
                      onChange={(e) => setDepositPercent(Number(e.target.value))}
                      className="h-2 w-32 cursor-pointer appearance-none rounded-full bg-surface-subtle accent-brand-600"
                    />
                    <span className="min-w-[3rem] text-sm font-semibold text-text-primary">{depositPercent}%</span>
                  </div>
                </label>
                {!isDepositValid() && <p className="text-sm text-red-600">{t("vehicles.deposit.invalid")}</p>}
              </div>
              <div className="rounded-lg border border-ui-border bg-surface-base p-4">
                <p className="block text-sm font-medium text-text-secondary">{t("vehicles.delivery.title")}</p>
                <p className="mt-0.5 block text-xs text-text-muted">{t("vehicles.delivery.hint")}</p>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-text-secondary">{t("vehicles.delivery.freeKm")}</label>
                    <input type="number" value={deliveryFreeKm} onChange={(e) => setDeliveryFreeKm(e.target.value)} min={0} max={1000} placeholder={t("vehicles.delivery.freeKmPlaceholder")} className="h-10 w-full rounded-lg border border-ui-border-strong px-3 text-sm outline-none transition-colors focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-text-secondary">{t("vehicles.delivery.feePerKm")}</label>
                    <input type="number" value={deliveryFeePerKm} onChange={(e) => setDeliveryFeePerKm(e.target.value)} min={0} max={1000000} placeholder={t("vehicles.delivery.feePlaceholder")} className="h-10 w-full rounded-lg border border-ui-border-strong px-3 text-sm outline-none transition-colors focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-text-secondary">{t("vehicles.delivery.maxKm")}</label>
                    <input type="number" value={deliveryMaxKm} onChange={(e) => setDeliveryMaxKm(e.target.value)} min={1} max={10000} placeholder={t("vehicles.delivery.maxPlaceholder")} className="h-10 w-full rounded-lg border border-ui-border-strong px-3 text-sm outline-none transition-colors focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
                  </div>
                </div>
                {!isDeliveryValid() && <p className="mt-2 text-sm text-red-600">{t("vehicles.delivery.invalid")}</p>}
              </div>
              <div className="rounded-lg border border-ui-border bg-surface-base p-4">
                <label className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={securityRequiresDeposit}
                    onChange={(e) => {
                      setSecurityRequiresDeposit(e.target.checked);
                      if (!e.target.checked) setSecurityDepositAmount("");
                    }}
                    className="h-4 w-4 rounded border-ui-border-strong text-brand-600 focus:ring-brand-500"
                  />
                  <span>
                    <span className="block text-sm font-medium text-text-secondary">{t("vehicles.collateral.label")}</span>
                    <span className="mt-0.5 block text-xs text-text-muted">{t("vehicles.collateral.hint")}</span>
                  </span>
                </label>
                {securityRequiresDeposit && (
                  <div className="mt-3 space-y-1">
                    <label className="block text-sm font-medium text-text-secondary">{t("vehicles.collateral.amount")}</label>
                    <input
                      type="number"
                      value={securityDepositAmount}
                      onChange={(e) => setSecurityDepositAmount(e.target.value)}
                      min={0}
                      placeholder={t("vehicles.collateral.amountPlaceholder")}
                      className="h-10 w-full rounded-lg border border-ui-border-strong px-3 pr-12 text-sm outline-none transition-colors focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
                    />
                  </div>
                )}
                {securityRequiresDeposit && !isCollateralValid() && <p className="mt-1 text-sm text-red-600">{t("vehicles.collateral.invalid")}</p>}
              </div>
              <VehicleSurchargePolicyEditor value={surchargePolicies} onChange={setSurchargePolicies} />
              {!isSurchargePoliciesValid(surchargePolicies) && <p className="text-sm text-red-600">{t("vehicles.surchargeInvalid")}</p>}
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <div>
                <h2 className="mb-1 text-lg font-semibold text-text-primary">{t("vehicles.features.heading")}</h2>
                <p className="mb-5 text-sm text-text-muted">{t("vehicles.features.subtitle")}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {features.map((feature) => (
                  <button key={feature.id} type="button" onClick={() => toggleFeature(feature.id)} className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm transition-all ${selectedFeatureIds.includes(feature.id) ? "border-brand-300 bg-brand-50 text-brand-700 font-medium" : "border-ui-border text-text-secondary hover:border-ui-border-strong hover:bg-surface-base"}`}>
                    {selectedFeatureIds.includes(feature.id) ? <Check className="h-3.5 w-3.5" /> : null}{feature.name}
                  </button>
                ))}
                {features.length === 0 && <p className="text-sm text-text-muted">{t("vehicles.features.empty")}</p>}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-ui-border px-6 py-4">
          <div>
            {step > 0 && (
              <button type="button" onClick={() => setStep((s) => Math.max(s - 1, 0))} className="inline-flex items-center gap-1.5 rounded-lg border border-ui-border-strong px-4 py-2 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-base">
                <ChevronLeft className="h-4 w-4" /> {t("vehicles.common.back")}
              </button>
            )}
          </div>
          <div className="flex items-center gap-3">
            {step === 2 && (
              <button type="button" onClick={handleSaveInfo} disabled={saving === "info"} className="inline-flex items-center gap-1.5 rounded-lg bg-brand-700 px-5 py-2 text-sm font-medium text-white shadow-sm transition-all hover:bg-brand-800 disabled:opacity-50 disabled:cursor-not-allowed">
                {saving === "info" ? t("vehicles.common.saving") : <><Save className="h-4 w-4" /> {t("vehicles.edit.saveInfo")}</>}
              </button>
            )}
            {step === 3 && (
              <button type="button" onClick={handleSavePricing} disabled={saving === "pricing" || !isPricingValid() || !isDepositValid() || !isCollateralValid() || !isSurchargePoliciesValid(surchargePolicies)} className="inline-flex items-center gap-1.5 rounded-lg bg-brand-700 px-5 py-2 text-sm font-medium text-white shadow-sm transition-all hover:bg-brand-800 disabled:opacity-50 disabled:cursor-not-allowed">
                {saving === "pricing" ? t("vehicles.common.saving") : <><Save className="h-4 w-4" /> {t("vehicles.edit.savePricing")}</>}
              </button>
            )}
            {step === 4 && (
              <button type="button" onClick={handleSaveFeatures} disabled={saving === "features"} className="inline-flex items-center gap-1.5 rounded-lg bg-brand-700 px-5 py-2 text-sm font-medium text-white shadow-sm transition-all hover:bg-brand-800 disabled:opacity-50 disabled:cursor-not-allowed">
                {saving === "features" ? t("vehicles.common.saving") : <><Save className="h-4 w-4" /> {t("vehicles.edit.saveFeatures")}</>}
              </button>
            )}
            {step < steps.length - 1 && !["info", "pricing", "features"].includes(saving ?? "") && (
              <button type="button" onClick={() => setStep((s) => Math.min(s + 1, steps.length - 1))} className="inline-flex items-center gap-1.5 rounded-lg border border-ui-border-strong px-4 py-2 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-base">
                {t("vehicles.common.next")} <ChevronRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
