import { AlertCircle, ArrowLeft, Bike, Car, Check, ChevronLeft, ChevronRight, ImageIcon, Loader2, Upload, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import FormDropdown from "@/components/common/FormDropdown";
import AddressAutocomplete, { type SelectedAddress } from "@/features/locations/components/AddressAutocomplete";
import PricingModeHelp from "@/features/vehicles/components/PricingModeHelp";
import VehicleDescriptionField from "@/features/vehicles/components/VehicleDescriptionField";
import VehicleDescriptionEnField from "@/features/vehicles/components/VehicleDescriptionEnField";
import VehicleSurchargePolicyEditor, { isSurchargePoliciesValid, normalizeSurchargePolicies } from "@/features/vehicles/components/VehicleSurchargePolicyEditor";
import { completeVehicle, getCatalogAreas, getCatalogBrands, getCatalogFeatures, getCatalogModels, getCatalogVariants, getPricingSuggestion, previewVehicleDocument, uploadVehicleImage } from "@/features/vehicles/services/vehicleService";
import type { CatalogArea, CatalogBrand, CatalogFeature, CatalogModel, CatalogVariant, PricingSuggestionResponse, VehicleSurchargePolicy } from "@/features/vehicles/types";
import { getVehicleErrorMessage, isVehicleOcrFailure } from "@/features/vehicles/vehicleDisplay";
import { formatTransmission } from "@/features/vehicles/transmission";
import { formatFuelType } from "@/features/vehicles/fuel";
import VehicleVariantFacts from "@/features/vehicles/components/VehicleVariantFacts";
import { toApiError } from "@/features/auth/services/authService";

const steps = ["vehicles.steps.type", "vehicles.steps.brandModel", "vehicles.steps.info", "vehicles.steps.pricingAddress", "vehicles.steps.features", "vehicles.steps.images", "vehicles.steps.confirm"];

function vehicleTypeLabel(t: (key: string) => string, value: string) {
  return value === "Car" ? t("vehicles.common.car") : t("vehicles.common.motorbike");
}

export default function OwnerVehicleAddPage() {
  const { t } = useTranslation("owner");
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [vehicleType, setVehicleType] = useState("");
  const [brandId, setBrandId] = useState<number | null>(null);
  const [brands, setBrands] = useState<CatalogBrand[]>([]);
  const [modelId, setModelId] = useState<number | null>(null);
  const [models, setModels] = useState<CatalogModel[]>([]);
  const [variantId, setVariantId] = useState<number | null>(null);
  const [variants, setVariants] = useState<CatalogVariant[]>([]);

  const [year, setYear] = useState("2025");
  const [licensePlate, setLicensePlate] = useState("");
  const [odometerKm, setOdometerKm] = useState("");
  const [description, setDescription] = useState("");
  const [descriptionEn, setDescriptionEn] = useState("");
  const [address, setAddress] = useState("");
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);

  const [areas, setAreas] = useState<CatalogArea[]>([]);
  const [selectedProvince, setSelectedProvince] = useState("");
  const [areaId, setAreaId] = useState<number | null>(null);
  const [pricingSuggestion, setPricingSuggestion] = useState<PricingSuggestionResponse | null>(null);
  const [pricingMode, setPricingMode] = useState<"Fixed" | "Auto">("Fixed");
  const [pricePerDay, setPricePerDay] = useState("");
  const [autoMinPrice, setAutoMinPrice] = useState("");
  const [autoMaxPrice, setAutoMaxPrice] = useState("");
  const [depositPercent, setDepositPercent] = useState(20);
  const [securityRequiresDeposit, setSecurityRequiresDeposit] = useState(false);
  const [securityDepositAmount, setSecurityDepositAmount] = useState("");
  const [deliveryFreeKm, setDeliveryFreeKm] = useState("");
  const [deliveryFeePerKm, setDeliveryFeePerKm] = useState("");
  const [deliveryMaxKm, setDeliveryMaxKm] = useState("");
  const [surchargePolicies, setSurchargePolicies] = useState<VehicleSurchargePolicy[]>([]);

  const [features, setFeatures] = useState<CatalogFeature[]>([]);
  const [selectedFeatureIds, setSelectedFeatureIds] = useState<number[]>([]);
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [featuredImageIndex, setFeaturedImageIndex] = useState(0);
  const [documentFileUrl, setDocumentFileUrl] = useState<string | null>(null);
  const [documentFile, setDocumentFile] = useState<File | null>(null);
  const [verificationResult, setVerificationResult] = useState<{
    file: File;
    vehicleType: string;
    brandId: number;
    modelId: number;
    licensePlate: string;
    recommendation: "Pass" | "ManualReview";
    verificationId: string;
    expiresAt: string;
  } | null>(null);
  const [verificationError, setVerificationError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  const verifiedForCurrentInputs = verificationResult != null
    && verificationResult.file === documentFile
    && verificationResult.vehicleType === vehicleType
    && verificationResult.brandId === brandId
    && verificationResult.modelId === modelId
    && verificationResult.licensePlate === licensePlate.trim()
    && Date.parse(verificationResult.expiresAt) > Date.now();

  useEffect(() => {
    if (!verificationResult) return;
    const remaining = Date.parse(verificationResult.expiresAt) - Date.now();
    const timer = window.setTimeout(() => {
      setVerificationResult(null);
      setVerificationError(t("vehicles.add.errors.verificationExpired"));
    }, Math.max(0, remaining));
    return () => window.clearTimeout(timer);
  }, [verificationResult, t]);

  useEffect(() => () => {
    if (documentFileUrl) URL.revokeObjectURL(documentFileUrl);
  }, [documentFileUrl]);

  useEffect(() => {
    getCatalogAreas().then(setAreas).catch(() => {});
  }, []);

  const provinces = useMemo(() => [...new Set(areas.map((area) => area.province))].sort(), [areas]);
  const provinceAreas = useMemo(
    () => areas.filter((area) => area.province === selectedProvince).sort((a, b) => a.district.localeCompare(b.district)),
    [areas, selectedProvince],
  );
  const descriptionSuggestionRequest = useMemo(() => {
    const vehicleYear = Number(year);
    if (!brandId || !modelId || !vehicleType || !Number.isInteger(vehicleYear) || vehicleYear < 1900) return null;
    return {
      brandId,
      modelId,
      variantId,
      vehicleType,
      year: vehicleYear,
      featureIds: selectedFeatureIds,
    };
  }, [brandId, modelId, selectedFeatureIds, variantId, vehicleType, year]);

  useEffect(() => {
    setBrandId(null);
    setBrands([]);
    setModelId(null);
    setModels([]);
    setVariantId(null);
    setVariants([]);
    setFeatures([]);
    setSelectedFeatureIds([]);
    if (vehicleType) {
      getCatalogBrands(vehicleType).then(setBrands).catch(() => {});
      getCatalogFeatures(vehicleType).then(setFeatures).catch(() => {});
    }
  }, [vehicleType]);

  useEffect(() => {
    setModelId(null);
    setModels([]);
    setVariantId(null);
    setVariants([]);
    if (brandId) getCatalogModels(brandId).then(setModels).catch(() => {});
  }, [brandId]);

  useEffect(() => {
    setVariantId(null);
    setVariants([]);
    if (modelId) getCatalogVariants(modelId, vehicleType).then(setVariants).catch(() => {});
  }, [modelId, vehicleType]);

  useEffect(() => {
    setPricingSuggestion(null);
    if (modelId && areaId) {
      getPricingSuggestion(modelId, areaId).then((result) => setPricingSuggestion(result ?? null)).catch(() => {});
    }
  }, [modelId, areaId]);

  useEffect(() => {
    if (
      pricingMode === "Auto"
      && pricingSuggestion?.hasSuggestion
      && pricingSuggestion.suggestedMinPrice != null
      && pricingSuggestion.suggestedMaxPrice != null
    ) {
      setAutoMinPrice(String(pricingSuggestion.suggestedMinPrice));
      setAutoMaxPrice(String(pricingSuggestion.suggestedMaxPrice));
    }
  }, [pricingMode, pricingSuggestion]);

  function isPriceInSuggestion(value: number) {
    if (!pricingSuggestion?.hasSuggestion || pricingSuggestion.suggestedMinPrice == null || pricingSuggestion.suggestedMaxPrice == null) return true;
    return value >= pricingSuggestion.suggestedMinPrice && value <= pricingSuggestion.suggestedMaxPrice;
  }

  function isPricingValid() {
    if (!areaId) return false;
    if (pricingMode === "Fixed") {
      const fixed = Number(pricePerDay);
      return fixed > 0 && isPriceInSuggestion(fixed);
    }
    const min = Number(autoMinPrice);
    const max = Number(autoMaxPrice);
    return min > 0 && max > 0 && min <= max && isPriceInSuggestion(min) && isPriceInSuggestion(max);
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

  function handleProvinceChange(value: string) {
    setSelectedProvince(value);
    setAreaId(null);
    setPricingSuggestion(null);
    setPricePerDay("");
    setAutoMinPrice("");
    setAutoMaxPrice("");
    setDepositPercent(0);
  }

  function handleAreaChange(value: string) {
    setAreaId(Number(value));
    setPricingSuggestion(null);
    setPricePerDay("");
    setAutoMinPrice("");
    setAutoMaxPrice("");
  }

  function handleAddressSelect(selected: SelectedAddress) {
    setAddress(selected.address);
    setLatitude(selected.latitude);
    setLongitude(selected.longitude);
  }

  function handlePricingModeChange(mode: "Fixed" | "Auto") {
    setPricingMode(mode);
    if (
      mode === "Auto"
      && pricingSuggestion?.hasSuggestion
      && pricingSuggestion.suggestedMinPrice != null
      && pricingSuggestion.suggestedMaxPrice != null
    ) {
      setAutoMinPrice(String(pricingSuggestion.suggestedMinPrice));
      setAutoMaxPrice(String(pricingSuggestion.suggestedMaxPrice));
    }
  }

  function canProceed() {
    switch (step) {
      case 0: return vehicleType !== "";
      case 1: return brandId != null && modelId != null;
      case 2: return year.trim() !== "" && licensePlate.trim() !== "";
      case 3: return address.trim() !== "" && isPricingValid() && isDepositValid() && isDeliveryValid() && isCollateralValid() && isSurchargePoliciesValid(surchargePolicies);
      case 4: return true;
      case 5: return imageUrls.length > 0;
      case 6: return verifiedForCurrentInputs;
      default: return false;
    }
  }

  function toggleFeature(id: number) {
    setSelectedFeatureIds((prev) => prev.includes(id) ? prev.filter((f) => f !== id) : [...prev, id]);
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files) return;
    try {
      const uploadedUrls = (await Promise.all(Array.from(files).map((file) => uploadVehicleImage(file)))).filter(Boolean);
      if (uploadedUrls.length > 0) setImageUrls((prev) => [...prev, ...uploadedUrls]);
    } finally {
      e.target.value = "";
    }
  }

  function removeImage(index: number) {
    setImageUrls((prev) => {
      const next = [...prev];
      next.splice(index, 1);
      return next;
    });
    if (featuredImageIndex >= index && featuredImageIndex > 0) setFeaturedImageIndex((prev) => Math.max(0, prev - 1));
  }

  function handleDocUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const validType = /\.(jpe?g|png|webp)$/i.test(file.name);
    const validSize = file.size <= 10 * 1024 * 1024;
    setDocumentFile(validType && validSize ? file : null);
    setDocumentFileUrl(validType && validSize ? URL.createObjectURL(file) : null);
    setVerificationResult(null);
    setVerificationError(!validType
      ? t("vehicles.add.errors.invalidImageType")
      : !validSize ? t("vehicles.add.errors.imageTooLarge") : null);
    setSubmitError(null);
    e.target.value = "";
  }

  async function handleVerifyDocument() {
    if (!documentFile || !vehicleType || brandId == null || modelId == null || !licensePlate.trim()) return;
    const file = documentFile;
    const expectedVehicleType = vehicleType;
    const expectedBrandId = brandId;
    const expectedModelId = modelId;
    const expectedLicensePlate = licensePlate.trim();
    setIsVerifying(true);
    setVerificationResult(null);
    setVerificationError(null);
    setSubmitError(null);
    try {
      const result = await previewVehicleDocument(file, expectedVehicleType, expectedBrandId, expectedModelId, expectedLicensePlate);
      if ((result?.recommendation === "Pass" || result?.recommendation === "ManualReview")
        && result.verificationId && result.expiresAt) {
        setVerificationResult({
          file,
          vehicleType: expectedVehicleType,
          brandId: expectedBrandId,
          modelId: expectedModelId,
          licensePlate: expectedLicensePlate,
          recommendation: result.recommendation,
          verificationId: result.verificationId,
          expiresAt: result.expiresAt,
        });
      } else {
        setVerificationError(result?.flags && isVehicleOcrFailure(result.flags)
          ? t("vehicles.add.errors.ocrUnavailable")
          : result?.recommendation === "NeedMoreInfo"
          ? t("vehicles.add.errors.needMoreInfo")
          : result?.recommendation === "Reject"
            ? t("vehicles.add.errors.mismatch")
            : result?.message || t("vehicles.add.errors.notEligible"));
      }
    } catch (error) {
      setVerificationError(getVehicleErrorMessage(error));
    } finally {
      setIsVerifying(false);
    }
  }

  async function handleSubmit() {
    if (!canProceed() || isVerifying) return;
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      await completeVehicle({
        brandId: brandId!,
        modelId: modelId!,
        variantId,
        vehicleType,
        year: Number(year),
        licensePlate: licensePlate.trim(),
        odometerKm: odometerKm ? Number(odometerKm) : null,
        description: description.trim() || null,
        descriptionEn: descriptionEn.trim() || null,
        address: address.trim(),
        areaId,
        latitude,
        longitude,
        pricePerDay: pricingMode === "Fixed" ? Number(pricePerDay) : Number(autoMinPrice),
        depositPercent,
        deliveryFreeRadiusKm: deliveryNumberOrNull(deliveryFreeKm),
        deliveryFeePerKm: deliveryNumberOrNull(deliveryFeePerKm),
        deliveryMaxRadiusKm: deliveryNumberOrNull(deliveryMaxKm),
        securityRequiresDeposit,
        securityDepositAmount: securityRequiresDeposit ? Number(securityDepositAmount) : 0,
        pricingMode,
        fixedPricePerDay: pricingMode === "Fixed" ? Number(pricePerDay) : null,
        autoMinPrice: pricingMode === "Auto" ? Number(autoMinPrice) : null,
        autoMaxPrice: pricingMode === "Auto" ? Number(autoMaxPrice) : null,
        featureIds: selectedFeatureIds,
        imageUrls,
        featuredImageIndex,
        documentFileUrl: null,
        surchargePolicies: normalizeSurchargePolicies(surchargePolicies),
      }, documentFile!, verificationResult!.verificationId);
      navigate("/owner/vehicles");
    } catch (error) {
      setVerificationResult(null);
      const message = getVehicleErrorMessage(error);
      setSubmitError(message);
      // Duplicate plate is a data issue in the details step: send the user back there.
      if (toApiError(error).code === "VEHICLE_9021") setStep(2);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-4xl min-w-0 px-3 py-4 sm:px-4 sm:py-6">
      <div className="member-page-banner member-page-banner--inline">
        <button type="button" onClick={() => navigate("/owner/vehicles")} className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-ui-border text-text-muted transition-colors hover:bg-surface-subtle">
          <ArrowLeft className="h-4 w-4" />
        </button>
        <h1 className="text-xl font-bold text-text-primary">{t("vehicles.add.title")}</h1>
      </div>

      <div className="mb-5 md:hidden" aria-label={t("vehicles.add.stepAria", { current: step + 1, total: steps.length, label: t(steps[step]) })}>
        <div className="mb-2 flex items-center justify-between gap-3 text-sm">
          <span className="min-w-0 font-semibold text-text-primary">{t(steps[step])}</span>
          <span className="shrink-0 text-text-muted">{step + 1}/{steps.length}</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-surface-subtle">
          <div className="h-full rounded-full bg-brand-700 transition-all" style={{ width: `${((step + 1) / steps.length) * 100}%` }} />
        </div>
      </div>
      <div className="relative mb-8 hidden md:block">
        <div className="absolute top-1/2 left-0 right-0 h-0.5 -translate-y-1/2 bg-surface-subtle" />
        <div className="relative z-10 flex justify-between">
          {steps.map((label, index) => {
            const isDone = index < step;
            const isCurrent = index === step;
            return (
              <div key={label} className="flex flex-col items-center">
                <div className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold shadow-sm ${isDone ? "bg-green-500 text-white" : isCurrent ? "bg-brand-700 text-white" : "bg-surface-card text-text-muted ring-1 ring-slate-300"}`}>
                  {isDone ? <Check className="h-4 w-4" /> : index + 1}
                </div>
                <span className={`mt-1.5 whitespace-nowrap text-xs font-medium ${isCurrent ? "text-brand-700" : isDone ? "text-green-600" : "text-text-muted"}`}>{t(label)}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-xl border border-ui-border bg-surface-card shadow-sm">
        <div className="min-w-0 p-4 sm:p-6">
          {step === 0 && (
            <div>
              <h2 className="mb-1 text-lg font-semibold text-text-primary">{t("vehicles.add.typeStep.heading")}</h2>
              <p className="mb-5 text-sm text-text-muted">{t("vehicles.add.typeStep.subtitle")}</p>
              <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:gap-5">
                <button type="button" onClick={() => setVehicleType("Car")} className={`relative flex min-w-0 flex-col items-center gap-2 rounded-lg border-2 p-5 text-center transition-all sm:gap-4 sm:p-10 ${vehicleType === "Car" ? "border-brand-500 bg-brand-50 shadow-md" : "border-ui-border hover:border-ui-border-strong hover:shadow"}`}>
                  {vehicleType === "Car" && <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-brand-600 text-white"><Check className="h-3.5 w-3.5" /></span>}
                  <Car className={`h-12 w-12 sm:h-16 sm:w-16 ${vehicleType === "Car" ? "text-brand-600" : "text-text-muted"}`} />
                  <span className={`text-lg font-semibold ${vehicleType === "Car" ? "text-brand-700" : "text-text-secondary"}`}>{t("vehicles.common.car")}</span>
                  <span className="text-xs text-text-muted">{t("vehicles.add.typeStep.carDescription")}</span>
                </button>
                <button type="button" onClick={() => setVehicleType("Motorbike")} className={`relative flex min-w-0 flex-col items-center gap-2 rounded-lg border-2 p-5 text-center transition-all sm:gap-4 sm:p-10 ${vehicleType === "Motorbike" ? "border-brand-500 bg-brand-50 shadow-md" : "border-ui-border hover:border-ui-border-strong hover:shadow"}`}>
                  {vehicleType === "Motorbike" && <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-brand-600 text-white"><Check className="h-3.5 w-3.5" /></span>}
                  <Bike className={`h-12 w-12 sm:h-16 sm:w-16 ${vehicleType === "Motorbike" ? "text-brand-600" : "text-text-muted"}`} />
                  <span className={`text-lg font-semibold ${vehicleType === "Motorbike" ? "text-brand-700" : "text-text-secondary"}`}>{t("vehicles.common.motorbike")}</span>
                  <span className="text-xs text-text-muted">{t("vehicles.add.typeStep.motorbikeDescription")}</span>
                </button>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h2 className="mb-1 text-lg font-semibold text-text-primary">{t("vehicles.add.brandStep.heading")}</h2>
                <p className="mb-5 text-sm text-text-muted">{t("vehicles.add.brandStep.subtitle")}</p>
              </div>
              <div className="space-y-1">
                <label className="block text-sm font-medium text-text-secondary">{t("vehicles.fields.brand")}</label>
                <FormDropdown value={brandId != null ? String(brandId) : ""} onChange={(v) => setBrandId(Number(v))} placeholder={t("vehicles.fields.brandPlaceholder")} options={brands.map((b) => ({ value: String(b.id), label: b.name }))} />
              </div>
              {brandId && (
                <div className="space-y-1">
                  <label className="block text-sm font-medium text-text-secondary">{t("vehicles.fields.model")}</label>
                  <FormDropdown value={modelId != null ? String(modelId) : ""} onChange={(v) => setModelId(Number(v))} placeholder={t("vehicles.fields.modelPlaceholder")} options={models.map((m) => ({ value: String(m.id), label: m.name }))} />
                </div>
              )}
              {modelId && variants.length > 0 && (
                <div className="space-y-1">
                  <label className="block text-sm font-medium text-text-secondary">{t("vehicles.fields.variant")}</label>
                  <FormDropdown value={variantId != null ? String(variantId) : ""} onChange={(v) => setVariantId(Number(v))} placeholder={t("vehicles.fields.variantPlaceholder")} options={variants.map((v) => ({ value: String(v.id), label: [v.name, vehicleType === "Car" ? formatTransmission(v.transmission) : null, formatFuelType(v.fuelType)].filter(Boolean).join(" · ") }))} />
                  {vehicleType === "Car" && variantId != null && (
                    <p className="mt-2 text-sm text-text-secondary">
                      {t("common:transmission.label")}: <span className="font-medium text-text-primary">{formatTransmission(variants.find((v) => v.id === variantId)?.transmission)}</span>
                    </p>
                  )}
                  {variantId != null && (
                    <p className="mt-2 text-sm text-text-secondary">
                      {t("common:fuel.label")}: <span className="font-medium text-text-primary">{formatFuelType(variants.find((v) => v.id === variantId)?.fuelType)}</span>
                    </p>
                  )}
                  {variants.filter((variant) => variant.id === variantId).map((variant) => (
                    <div key={variant.id} className="mt-3 grid grid-cols-2 gap-3 text-sm">
                      <VehicleVariantFacts vehicle={{ ...variant, vehicleType }} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h2 className="mb-1 text-lg font-semibold text-text-primary">{t("vehicles.add.infoStep.heading")}</h2>
                <p className="mb-5 text-sm text-text-muted">{t("vehicles.add.infoStep.subtitle")}</p>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-1">
                  <label className="block text-sm font-medium text-text-secondary">{t("vehicles.fields.year")}</label>
                  <input type="number" value={year} onChange={(e) => setYear(e.target.value)} min={1990} max={2030} className="h-10 w-full rounded-lg border border-ui-border-strong px-3 text-sm outline-none transition-colors focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
                </div>
                <div className="space-y-1">
                  <label className="block text-sm font-medium text-text-secondary">{t("vehicles.fields.licensePlate")}</label>
                  <input value={licensePlate} onChange={(e) => setLicensePlate(e.target.value)} placeholder={t("vehicles.fields.licensePlatePlaceholder")} className="h-10 w-full rounded-lg border border-ui-border-strong px-3 text-sm outline-none transition-colors focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
                  {submitError && step === 2 && (
                    <p className="flex items-start gap-1.5 pt-1 text-xs text-red-600"><AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {submitError}</p>
                  )}
                </div>
                <div className="space-y-1">
                  <label className="block text-sm font-medium text-text-secondary">{t("vehicles.fields.odometer")}</label>
                  <input type="number" value={odometerKm} onChange={(e) => setOdometerKm(e.target.value)} min={0} placeholder={t("vehicles.fields.odometerPlaceholder")} className="h-10 w-full rounded-lg border border-ui-border-strong px-3 text-sm outline-none transition-colors focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="mb-1 text-lg font-semibold text-text-primary">{t("vehicles.add.pricingStep.heading")}</h2>
                <p className="mb-5 text-sm text-text-muted">{t("vehicles.add.pricingStep.subtitle")}</p>
              </div>
              <div className="space-y-1">
                <label className="block text-sm font-medium text-text-secondary">{t("vehicles.fields.province")}</label>
                <FormDropdown value={selectedProvince} onChange={handleProvinceChange} placeholder={t("vehicles.fields.provincePlaceholder")} options={provinces.map((province) => ({ value: province, label: province }))} />
              </div>
              <div className="space-y-1">
                <label className="block text-sm font-medium text-text-secondary">{t("vehicles.fields.ward")}</label>
                <FormDropdown value={areaId != null ? String(areaId) : ""} onChange={handleAreaChange} placeholder={t("vehicles.fields.wardPlaceholder")} disabled={!selectedProvince} options={provinceAreas.map((area) => ({ value: String(area.id), label: `${area.district} (${area.pricingRegionCode})` }))} />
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
                <>
                  {pricingSuggestion && (
                    <div className={`rounded-lg border p-4 text-sm ${pricingSuggestion.hasSuggestion ? "border-blue-200 bg-blue-50 text-blue-800" : "border-amber-200 bg-amber-50 text-amber-800"}`}>
                      <div className="flex items-start gap-2">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <div>
                          {pricingSuggestion.hasSuggestion ? (
                            <>
                              {t("vehicles.pricing.suggestedRangeLabel")} <span className="font-semibold">{pricingSuggestion.suggestedMinPrice?.toLocaleString("vi-VN")}{t("common:currencySymbol")}</span> – <span className="font-semibold">{pricingSuggestion.suggestedMaxPrice?.toLocaleString("vi-VN")}{t("common:currencySymbol")}</span>{t("vehicles.pricing.suggestedRangeSuffix", { base: pricingSuggestion.basePrice?.toLocaleString("vi-VN") })}
                              {pricingSuggestion.dynamicSuggestedPrice != null && (
                                <span className="mt-2 inline-flex items-center rounded-md bg-surface-card px-2.5 py-1 text-xs font-semibold text-blue-700 ring-1 ring-blue-200">
                                  {t("vehicles.common.suggestedPrice", { price: `${pricingSuggestion.dynamicSuggestedPrice.toLocaleString("vi-VN")}${t("common:currencySymbol")}` })}
                                </span>
                              )}
                            </>
                          ) : t("vehicles.pricing.noSuggestionForArea")}
                        </div>
                      </div>
                    </div>
                  )}
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5">
                      <label className="block text-sm font-medium text-text-secondary">{t("vehicles.pricing.modeLabel")}</label>
                      <PricingModeHelp />
                    </div>
                    <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
                      <button type="button" onClick={() => handlePricingModeChange("Fixed")} className={`flex flex-1 items-center justify-center gap-2 rounded-lg border-2 py-3 text-sm font-medium transition-all ${pricingMode === "Fixed" ? "border-brand-500 bg-brand-50 text-brand-700" : "border-ui-border text-text-secondary hover:border-ui-border-strong"}`}>
                        <span className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${pricingMode === "Fixed" ? "border-brand-600 bg-brand-600 text-white" : "border-ui-border-strong"}`}>{pricingMode === "Fixed" && <Check className="h-3 w-3" />}</span>
                        {t("vehicles.pricing.fixedMode")}
                      </button>
                      <button type="button" onClick={() => handlePricingModeChange("Auto")} disabled={!pricingSuggestion?.hasSuggestion} className={`flex flex-1 items-center justify-center gap-2 rounded-lg border-2 py-3 text-sm font-medium transition-all ${pricingMode === "Auto" ? "border-brand-500 bg-brand-50 text-brand-700" : pricingSuggestion?.hasSuggestion ? "border-ui-border text-text-secondary hover:border-ui-border-strong" : "border-ui-border text-text-muted cursor-not-allowed"}`}>
                        <span className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${pricingMode === "Auto" ? "border-brand-600 bg-brand-600 text-white" : "border-ui-border-strong"}`}>{pricingMode === "Auto" && <Check className="h-3 w-3" />}</span>
                        {t("vehicles.pricing.autoMode")}
                      </button>
                    </div>
                    {pricingMode === "Auto" && !pricingSuggestion?.hasSuggestion && <p className="mt-1 text-xs text-amber-600">{t("vehicles.pricing.autoUnavailable")}</p>}
                  </div>
                  {pricingMode === "Fixed" ? (
                    <div className="space-y-1">
                      <label className="block text-sm font-medium text-text-secondary">{t("vehicles.pricing.priceLabel")}</label>
                      <div className="relative">
                        <input type="number" value={pricePerDay} onChange={(e) => setPricePerDay(e.target.value)} placeholder={t("vehicles.pricing.pricePlaceholder")} className="h-10 w-full rounded-lg border border-ui-border-strong px-3 pr-12 text-sm outline-none transition-colors focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
                        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-text-muted">{t("vehicles.pricing.currencyPerDay")}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="space-y-1">
                        <label className="block text-sm font-medium text-text-secondary">{t("vehicles.pricing.minPrice")}</label>
                        <div className="relative">
                          <input type="number" value={autoMinPrice} onChange={(e) => setAutoMinPrice(e.target.value)} readOnly className="h-10 w-full rounded-lg border border-ui-border-strong bg-surface-base px-3 pr-12 text-sm text-text-secondary outline-none" />
                          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-text-muted">{t("vehicles.pricing.currencyPerDay")}</span>
                        </div>
                      </div>
                      <div className="space-y-1">
                        <label className="block text-sm font-medium text-text-secondary">{t("vehicles.pricing.maxPrice")}</label>
                        <div className="relative">
                          <input type="number" value={autoMaxPrice} onChange={(e) => setAutoMaxPrice(e.target.value)} readOnly className="h-10 w-full rounded-lg border border-ui-border-strong bg-surface-base px-3 pr-12 text-sm text-text-secondary outline-none" />
                          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-text-muted">{t("vehicles.pricing.currencyPerDay")}</span>
                        </div>
                      </div>
                    </div>
                  )}
                  {!isPricingValid() && (areaId || pricePerDay || autoMinPrice || autoMaxPrice) && <p className="text-sm text-red-600">{t("vehicles.pricing.invalid")}</p>}
                </>
              )}
              <div className="rounded-lg border border-ui-border bg-surface-base p-4">
                <label className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-text-secondary">{t("vehicles.deposit.label")}
                      {depositPercent > 0 && (
                        <span className="ml-2 text-xs font-normal text-text-muted">
                          {t("vehicles.deposit.inlineNote", { percent: depositPercent })}
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block text-xs text-text-muted">{t("vehicles.deposit.hint")}</span>
                  </span>
                  <div className="flex w-full items-center gap-3 sm:w-auto">
                    <input
                      type="range"
                      min={20}
                      max={50}
                      step={5}
                      value={depositPercent}
                      onChange={(e) => setDepositPercent(Number(e.target.value))}
                      className="h-2 min-w-0 flex-1 cursor-pointer appearance-none rounded-full bg-surface-subtle accent-brand-600 sm:w-32 sm:flex-none"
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
              <VehicleDescriptionField
                value={description}
                onChange={setDescription}
                request={descriptionSuggestionRequest}
                label={t("vehicles.description.addLabel")}
                placeholder={t("vehicles.description.addPlaceholder")}
              />
              <VehicleDescriptionEnField
                value={descriptionEn}
                onChange={setDescriptionEn}
                viText={description}
              />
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

          {step === 5 && (
            <div className="space-y-5">
              <div>
                <h2 className="mb-1 text-lg font-semibold text-text-primary">{t("vehicles.add.imageStep.heading")}</h2>
                <p className="mb-5 text-sm text-text-muted">{t("vehicles.add.imageStep.subtitle")}</p>
              </div>
              <input ref={fileInputRef} type="file" accept="image/*" multiple onChange={handleImageUpload} className="hidden" />
              <button type="button" onClick={() => fileInputRef.current?.click()} className="inline-flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-ui-border-strong px-6 py-4 text-sm text-text-secondary transition-colors hover:border-brand-400 hover:text-brand-600 sm:w-auto">
                <Upload className="h-5 w-5" /> {t("vehicles.add.imageStep.addImages")}
              </button>
              {imageUrls.length === 0 && (
                <div className="flex flex-col items-center gap-2 rounded-lg border-2 border-dashed border-ui-border py-12 text-text-muted">
                  <ImageIcon className="h-10 w-10" />
                  <p className="text-sm">{t("vehicles.add.imageStep.empty")}</p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
                {imageUrls.map((url, index) => (
                  <div key={url} className="group relative">
                    <button type="button" onClick={() => removeImage(index)} aria-label={t("vehicles.add.imageStep.removeAria", { index: index + 1 })} className="absolute right-1.5 top-1.5 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-white transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"><X className="h-4 w-4" /></button>
                    <button type="button" onClick={() => setFeaturedImageIndex(index)} aria-label={t("vehicles.add.imageStep.setFeaturedAria", { index: index + 1 })} className={`block w-full overflow-hidden rounded-lg border-2 transition-all ${index === featuredImageIndex ? "border-brand-500 ring-2 ring-brand-200" : "border-ui-border hover:border-ui-border-strong"}`}>
                      <img src={url} alt="" className="aspect-[4/3] w-full object-cover" />
                    </button>
                    {index === featuredImageIndex && <span className="mt-1 block text-center text-xs font-medium text-brand-600">{t("vehicles.add.imageStep.featured")}</span>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {step === 6 && (
            <div className="space-y-5">
              <div>
                <h2 className="mb-1 text-lg font-semibold text-text-primary">{t("vehicles.add.confirmStep.heading")}</h2>
                <p className="mb-5 text-sm text-text-muted">{t("vehicles.add.confirmStep.subtitle")}</p>
              </div>
              <div className="rounded-lg border border-ui-border bg-surface-base p-3 sm:p-5">
                <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-text-muted">{t("vehicles.add.confirmStep.summaryHeading")}</h3>
                <div className="grid grid-cols-[minmax(0,5.5rem)_minmax(0,1fr)] gap-3 break-words text-sm sm:grid-cols-2">
                  <div className="text-text-muted">{t("vehicles.add.confirmStep.type")}</div><div className="font-medium text-text-primary">{vehicleTypeLabel(t, vehicleType)}</div>
                  <div className="text-text-muted">{t("vehicles.add.confirmStep.brand")}</div><div className="font-medium text-text-primary">{brands.find((b) => b.id === brandId)?.name}</div>
                  <div className="text-text-muted">{t("vehicles.add.confirmStep.model")}</div><div className="font-medium text-text-primary">{models.find((m) => m.id === modelId)?.name}</div>
                  <div className="text-text-muted">{t("vehicles.add.confirmStep.licensePlate")}</div><div className="font-medium text-text-primary">{licensePlate}</div>
                  <div className="text-text-muted">{t("vehicles.add.confirmStep.rentalPrice")}</div><div className="font-medium text-text-primary">{pricingMode === "Fixed" ? Number(pricePerDay).toLocaleString("vi-VN") : `${Number(autoMinPrice).toLocaleString("vi-VN")} - ${Number(autoMaxPrice).toLocaleString("vi-VN")}`}{t("vehicles.add.confirmStep.perDaySuffix")}</div>
                  <div className="text-text-muted">{t("vehicles.add.confirmStep.deposit")}</div><div className="font-medium text-text-primary">{depositPercent > 0 ? t("vehicles.common.percentOfRental", { percent: depositPercent }) : t("vehicles.common.notRequired")}</div>
                  <div className="text-text-muted">{t("vehicles.add.confirmStep.surcharge")}</div><div className="font-medium text-text-primary">{t("vehicles.add.confirmStep.surchargeCount", { total: surchargePolicies.filter((policy) => policy.isActive).length })}</div>
                  {securityRequiresDeposit && (
                    <>
                      <div className="text-text-muted">{t("vehicles.add.confirmStep.collateral")}</div><div className="font-medium text-text-primary">{Number(securityDepositAmount).toLocaleString("vi-VN")} {t("vehicles.common.currencyCode")}</div>
                    </>
                  )}
                </div>
              </div>
              <input ref={docInputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={handleDocUpload} className="hidden" />
              <div className="flex flex-col gap-3 min-[420px]:flex-row min-[420px]:flex-wrap">
                <button type="button" onClick={() => docInputRef.current?.click()} disabled={isVerifying || isSubmitting} className="inline-flex items-center justify-center gap-2 rounded-lg border border-ui-border-strong px-4 py-2 text-sm text-text-secondary transition-colors hover:bg-surface-base disabled:opacity-50"><Upload className="h-4 w-4" /> {t("vehicles.add.confirmStep.chooseDocument")}</button>
                {documentFileUrl && !verifiedForCurrentInputs && (
                  <button type="button" onClick={handleVerifyDocument} disabled={isVerifying || isSubmitting} className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-700 px-4 py-2 text-sm text-white transition-colors hover:bg-brand-800 disabled:opacity-50">
                    {isVerifying ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} {t("vehicles.add.confirmStep.verify")}
                  </button>
                )}
              </div>
              {documentFileUrl && <img src={documentFileUrl} alt={t("vehicles.add.confirmStep.documentAlt")} className="max-h-48 max-w-full rounded-lg border border-ui-border object-contain" />}
              {verifiedForCurrentInputs && (
                <div className={`flex items-center gap-2 rounded-lg border p-3 text-sm ${verificationResult.recommendation === "Pass" ? "border-green-200 bg-green-50 text-green-700" : "border-blue-200 bg-blue-50 text-blue-700"}`}>
                  <Check className="h-4 w-4" /> {verificationResult.recommendation === "Pass" ? t("vehicles.add.confirmStep.verified") : t("vehicles.add.confirmStep.needsReview")}
                </div>
              )}
              {verificationError && (
                <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  <AlertCircle className="h-4 w-4" /> {verificationError}
                </div>
              )}
              {submitError && (
                <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  <AlertCircle className="h-4 w-4" /> {submitError}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-ui-border px-4 py-4 sm:px-6">
          <div>
            {step > 0 && (
              <button type="button" onClick={() => setStep((s) => Math.max(s - 1, 0))} disabled={isVerifying || isSubmitting} className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-ui-border-strong px-2 py-2 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-base disabled:opacity-50 sm:gap-1.5 sm:px-4">
                <ChevronLeft className="h-4 w-4" /> {t("vehicles.common.back")}
              </button>
            )}
          </div>
          {step < steps.length - 1 ? (
            <button type="button" onClick={() => canProceed() && setStep((s) => Math.min(s + 1, steps.length - 1))} disabled={!canProceed()} className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-brand-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-50 sm:px-5">
              {t("vehicles.common.next")} <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <button type="button" onClick={handleSubmit} disabled={isSubmitting || isVerifying || !canProceed()} className="inline-flex min-h-10 min-w-0 items-center justify-center gap-1.5 rounded-lg bg-green-600 px-3 py-2 text-center text-sm font-medium text-white transition-colors hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50 sm:px-6">
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} {t("vehicles.add.submit")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
