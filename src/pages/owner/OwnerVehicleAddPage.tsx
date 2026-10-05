import { AlertCircle, ArrowLeft, Bike, Car, Check, ChevronLeft, ChevronRight, ImageIcon, Loader2, Upload, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import FormDropdown from "@/components/common/FormDropdown";
import AddressAutocomplete, { type SelectedAddress } from "@/features/locations/components/AddressAutocomplete";
import PricingModeHelp from "@/features/vehicles/components/PricingModeHelp";
import VehicleDescriptionField from "@/features/vehicles/components/VehicleDescriptionField";
import VehicleSurchargePolicyEditor, { isSurchargePoliciesValid, normalizeSurchargePolicies } from "@/features/vehicles/components/VehicleSurchargePolicyEditor";
import { completeVehicle, getCatalogAreas, getCatalogBrands, getCatalogFeatures, getCatalogModels, getCatalogVariants, getPricingSuggestion, previewVehicleDocument, uploadVehicleImage } from "@/features/vehicles/services/vehicleService";
import type { CatalogArea, CatalogBrand, CatalogFeature, CatalogModel, CatalogVariant, PricingSuggestionResponse, VehicleSurchargePolicy } from "@/features/vehicles/types";
import { getVehicleErrorMessage, isVehicleOcrFailure } from "@/features/vehicles/vehicleDisplay";

const steps = ["Loại xe", "Hãng & dòng xe", "Thông tin", "Giá & địa chỉ", "Tính năng", "Hình ảnh", "Xác nhận"];

function vehicleTypeLabel(value: string) {
  return value === "Car" ? "Ô tô" : "Xe máy";
}

export default function OwnerVehicleAddPage() {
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
      setVerificationError("Phiên xác thực cà vẹt đã hết hạn. Vui lòng xác thực lại.");
    }, Math.max(0, remaining));
    return () => window.clearTimeout(timer);
  }, [verificationResult]);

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
      ? "Chỉ chấp nhận ảnh JPG, PNG hoặc WebP."
      : !validSize ? "Ảnh cà vẹt không được vượt quá 10 MB." : null);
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
          ? "Hệ thống xác thực cà vẹt đang gián đoạn. Vui lòng thử lại sau."
          : result?.recommendation === "NeedMoreInfo"
          ? "Ảnh cà vẹt thiếu thông tin hoặc chưa đủ rõ. Vui lòng chụp lại và xác thực lại."
          : result?.recommendation === "Reject"
            ? "Thông tin cà vẹt không khớp với xe. Vui lòng kiểm tra và chọn lại ảnh."
            : result?.message || "Cà vẹt chưa đạt yêu cầu. Vui lòng kiểm tra và thử lại.");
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
      setSubmitError(getVehicleErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-4xl min-w-0 px-3 py-4 sm:px-4 sm:py-6">
      <div className="flex items-center gap-3 mb-6">
        <button type="button" onClick={() => navigate("/owner/vehicles")} className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:bg-slate-100">
          <ArrowLeft className="h-4 w-4" />
        </button>
        <h1 className="text-xl font-bold text-slate-900">Thêm xe mới</h1>
      </div>

      <div className="mb-5 md:hidden" aria-label={`Bước ${step + 1} trên ${steps.length}: ${steps[step]}`}>
        <div className="mb-2 flex items-center justify-between gap-3 text-sm">
          <span className="min-w-0 font-semibold text-slate-900">{steps[step]}</span>
          <span className="shrink-0 text-slate-500">{step + 1}/{steps.length}</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-200">
          <div className="h-full rounded-full bg-brand-700 transition-all" style={{ width: `${((step + 1) / steps.length) * 100}%` }} />
        </div>
      </div>
      <div className="relative mb-8 hidden md:block">
        <div className="absolute top-1/2 left-0 right-0 h-0.5 -translate-y-1/2 bg-slate-200" />
        <div className="relative z-10 flex justify-between">
          {steps.map((label, index) => {
            const isDone = index < step;
            const isCurrent = index === step;
            return (
              <div key={label} className="flex flex-col items-center">
                <div className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold shadow-sm ${isDone ? "bg-green-500 text-white" : isCurrent ? "bg-brand-700 text-white" : "bg-white text-slate-400 ring-1 ring-slate-300"}`}>
                  {isDone ? <Check className="h-4 w-4" /> : index + 1}
                </div>
                <span className={`mt-1.5 whitespace-nowrap text-xs font-medium ${isCurrent ? "text-brand-700" : isDone ? "text-green-600" : "text-slate-400"}`}>{label}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="min-w-0 p-4 sm:p-6">
          {step === 0 && (
            <div>
              <h2 className="mb-1 text-lg font-semibold text-slate-900">Chọn loại xe</h2>
              <p className="mb-5 text-sm text-slate-500">Bạn muốn cho thuê loại xe nào?</p>
              <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:gap-5">
                <button type="button" onClick={() => setVehicleType("Car")} className={`relative flex min-w-0 flex-col items-center gap-2 rounded-lg border-2 p-5 text-center transition-all sm:gap-4 sm:p-10 ${vehicleType === "Car" ? "border-brand-500 bg-brand-50 shadow-md" : "border-slate-200 hover:border-slate-300 hover:shadow"}`}>
                  {vehicleType === "Car" && <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-brand-600 text-white"><Check className="h-3.5 w-3.5" /></span>}
                  <Car className={`h-12 w-12 sm:h-16 sm:w-16 ${vehicleType === "Car" ? "text-brand-600" : "text-slate-400"}`} />
                  <span className={`text-lg font-semibold ${vehicleType === "Car" ? "text-brand-700" : "text-slate-700"}`}>Ô tô</span>
                  <span className="text-xs text-slate-400">4-7 chỗ, sedan, SUV, hatchback...</span>
                </button>
                <button type="button" onClick={() => setVehicleType("Motorbike")} className={`relative flex min-w-0 flex-col items-center gap-2 rounded-lg border-2 p-5 text-center transition-all sm:gap-4 sm:p-10 ${vehicleType === "Motorbike" ? "border-brand-500 bg-brand-50 shadow-md" : "border-slate-200 hover:border-slate-300 hover:shadow"}`}>
                  {vehicleType === "Motorbike" && <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-brand-600 text-white"><Check className="h-3.5 w-3.5" /></span>}
                  <Bike className={`h-12 w-12 sm:h-16 sm:w-16 ${vehicleType === "Motorbike" ? "text-brand-600" : "text-slate-400"}`} />
                  <span className={`text-lg font-semibold ${vehicleType === "Motorbike" ? "text-brand-700" : "text-slate-700"}`}>Xe máy</span>
                  <span className="text-xs text-slate-400">Tay ga, số, phân khối lớn...</span>
                </button>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h2 className="mb-1 text-lg font-semibold text-slate-900">Hãng & dòng xe</h2>
                <p className="mb-5 text-sm text-slate-500">Chọn thông tin cơ bản của xe.</p>
              </div>
              <div className="space-y-1">
                <label className="block text-sm font-medium text-slate-700">Hãng xe</label>
                <FormDropdown value={brandId != null ? String(brandId) : ""} onChange={(v) => setBrandId(Number(v))} placeholder="Chọn hãng xe" options={brands.map((b) => ({ value: String(b.id), label: b.name }))} />
              </div>
              {brandId && (
                <div className="space-y-1">
                  <label className="block text-sm font-medium text-slate-700">Dòng xe</label>
                  <FormDropdown value={modelId != null ? String(modelId) : ""} onChange={(v) => setModelId(Number(v))} placeholder="Chọn dòng xe" options={models.map((m) => ({ value: String(m.id), label: m.name }))} />
                </div>
              )}
              {modelId && variants.length > 0 && (
                <div className="space-y-1">
                  <label className="block text-sm font-medium text-slate-700">Phiên bản</label>
                  <FormDropdown value={variantId != null ? String(variantId) : ""} onChange={(v) => setVariantId(Number(v))} placeholder="Chọn phiên bản (không bắt buộc)" options={variants.map((v) => ({ value: String(v.id), label: v.name }))} />
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h2 className="mb-1 text-lg font-semibold text-slate-900">Thông tin xe</h2>
                <p className="mb-5 text-sm text-slate-500">Nhập các thông số cơ bản của xe.</p>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-1">
                  <label className="block text-sm font-medium text-slate-700">Năm sản xuất</label>
                  <input type="number" value={year} onChange={(e) => setYear(e.target.value)} min={1990} max={2030} className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none transition-colors focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
                </div>
                <div className="space-y-1">
                  <label className="block text-sm font-medium text-slate-700">Biển số xe</label>
                  <input value={licensePlate} onChange={(e) => setLicensePlate(e.target.value)} placeholder="VD: 51A-12345" className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none transition-colors focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
                </div>
                <div className="space-y-1">
                  <label className="block text-sm font-medium text-slate-700">Số km đã đi</label>
                  <input type="number" value={odometerKm} onChange={(e) => setOdometerKm(e.target.value)} min={0} placeholder="VD: 15000" className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none transition-colors focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="mb-1 text-lg font-semibold text-slate-900">Giá & địa chỉ</h2>
                <p className="mb-5 text-sm text-slate-500">Thiết lập giá cho thuê và thông tin vị trí xe.</p>
              </div>
              <div className="space-y-1">
                <label className="block text-sm font-medium text-slate-700">Tỉnh/Thành phố</label>
                <FormDropdown value={selectedProvince} onChange={handleProvinceChange} placeholder="Chọn tỉnh/thành phố" options={provinces.map((province) => ({ value: province, label: province }))} />
              </div>
              <div className="space-y-1">
                <label className="block text-sm font-medium text-slate-700">Phường/Xã</label>
                <FormDropdown value={areaId != null ? String(areaId) : ""} onChange={handleAreaChange} placeholder="Chọn phường/xã" disabled={!selectedProvince} options={provinceAreas.map((area) => ({ value: String(area.id), label: `${area.district} (${area.pricingRegionCode})` }))} />
              </div>
              <AddressAutocomplete
                value={address}
                onChange={setAddress}
                onSelect={handleAddressSelect}
                onManualChange={() => {
                  setLatitude(null);
                  setLongitude(null);
                }}
                placeholder="VD: Số 123, Đường ABC, Phường XYZ"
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
                              Giá gợi ý dành cho dòng xe này tại khu vực của bạn: <span className="font-semibold">{pricingSuggestion.suggestedMinPrice?.toLocaleString("vi-VN")}đ</span> – <span className="font-semibold">{pricingSuggestion.suggestedMaxPrice?.toLocaleString("vi-VN")}đ</span>/ngày (giá cơ sở: {pricingSuggestion.basePrice?.toLocaleString("vi-VN")}đ).
                              {pricingSuggestion.dynamicSuggestedPrice != null && (
                                <span className="mt-2 inline-flex items-center rounded-md bg-white px-2.5 py-1 text-xs font-semibold text-blue-700 ring-1 ring-blue-200">
                                  Giá đề xuất: {pricingSuggestion.dynamicSuggestedPrice.toLocaleString("vi-VN")}đ
                                </span>
                              )}
                            </>
                          ) : "Chưa có khung giá gợi ý cho dòng xe và khu vực này."}
                        </div>
                      </div>
                    </div>
                  )}
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5">
                      <label className="block text-sm font-medium text-slate-700">Hình thức định giá</label>
                      <PricingModeHelp />
                    </div>
                    <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
                      <button type="button" onClick={() => handlePricingModeChange("Fixed")} className={`flex flex-1 items-center justify-center gap-2 rounded-lg border-2 py-3 text-sm font-medium transition-all ${pricingMode === "Fixed" ? "border-brand-500 bg-brand-50 text-brand-700" : "border-slate-200 text-slate-600 hover:border-slate-300"}`}>
                        <span className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${pricingMode === "Fixed" ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300"}`}>{pricingMode === "Fixed" && <Check className="h-3 w-3" />}</span>
                        Tự nhập giá
                      </button>
                      <button type="button" onClick={() => handlePricingModeChange("Auto")} disabled={!pricingSuggestion?.hasSuggestion} className={`flex flex-1 items-center justify-center gap-2 rounded-lg border-2 py-3 text-sm font-medium transition-all ${pricingMode === "Auto" ? "border-brand-500 bg-brand-50 text-brand-700" : pricingSuggestion?.hasSuggestion ? "border-slate-200 text-slate-600 hover:border-slate-300" : "border-slate-100 text-slate-400 cursor-not-allowed"}`}>
                        <span className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${pricingMode === "Auto" ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300"}`}>{pricingMode === "Auto" && <Check className="h-3 w-3" />}</span>
                        Giá tự động
                      </button>
                    </div>
                    {pricingMode === "Auto" && !pricingSuggestion?.hasSuggestion && <p className="mt-1 text-xs text-amber-600">Chưa có khung giá gợi ý để sử dụng chế độ tự động.</p>}
                  </div>
                  {pricingMode === "Fixed" ? (
                    <div className="space-y-1">
                      <label className="block text-sm font-medium text-slate-700">Giá cho thuê</label>
                      <div className="relative">
                        <input type="number" value={pricePerDay} onChange={(e) => setPricePerDay(e.target.value)} placeholder="VD: 500000" className="h-10 w-full rounded-lg border border-slate-300 px-3 pr-12 text-sm outline-none transition-colors focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
                        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">VNĐ/ngày</span>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="space-y-1">
                        <label className="block text-sm font-medium text-slate-700">Giá tối thiểu</label>
                        <div className="relative">
                          <input type="number" value={autoMinPrice} onChange={(e) => setAutoMinPrice(e.target.value)} readOnly className="h-10 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 pr-12 text-sm text-slate-600 outline-none" />
                          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">VNĐ/ngày</span>
                        </div>
                      </div>
                      <div className="space-y-1">
                        <label className="block text-sm font-medium text-slate-700">Giá tối đa</label>
                        <div className="relative">
                          <input type="number" value={autoMaxPrice} onChange={(e) => setAutoMaxPrice(e.target.value)} readOnly className="h-10 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 pr-12 text-sm text-slate-600 outline-none" />
                          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">VNĐ/ngày</span>
                        </div>
                      </div>
                    </div>
                  )}
                  {!isPricingValid() && (areaId || pricePerDay || autoMinPrice || autoMaxPrice) && <p className="text-sm text-red-600">Giá phải hợp lệ và nằm trong khung min/max nếu có gợi ý.</p>}
                </>
              )}
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <label className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-slate-700">Tiền cọc (%)
                      {depositPercent > 0 && (
                        <span className="ml-2 text-xs font-normal text-slate-400">
                          (= {depositPercent}% tổng tiền thuê, khách trả trước khi nhận xe)
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-500">Phần trăm tiền thuê khách phải trả trước. Tối thiểu 20%, tối đa 50%.</span>
                  </span>
                  <div className="flex w-full items-center gap-3 sm:w-auto">
                    <input
                      type="range"
                      min={20}
                      max={50}
                      step={5}
                      value={depositPercent}
                      onChange={(e) => setDepositPercent(Number(e.target.value))}
                      className="h-2 min-w-0 flex-1 cursor-pointer appearance-none rounded-full bg-slate-200 accent-brand-600 sm:w-32 sm:flex-none"
                    />
                    <span className="min-w-[3rem] text-sm font-semibold text-slate-900">{depositPercent}%</span>
                  </div>
                </label>
                {!isDepositValid() && <p className="text-sm text-red-600">Phần trăm tiền cọc phải từ 20 đến 50%.</p>}
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="block text-sm font-medium text-slate-700">Giao xe tận nơi</p>
                <p className="mt-0.5 block text-xs text-slate-500">Tự đặt bán kính và phí giao xe cho xe này. Để trống một ô để dùng cấu hình chung của sàn.</p>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-slate-600">Miễn phí trong (km)</label>
                    <input type="number" value={deliveryFreeKm} onChange={(e) => setDeliveryFreeKm(e.target.value)} min={0} max={1000} placeholder="VD: 5" className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none transition-colors focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-slate-600">Phí mỗi km vượt (VNĐ)</label>
                    <input type="number" value={deliveryFeePerKm} onChange={(e) => setDeliveryFeePerKm(e.target.value)} min={0} max={1000000} placeholder="VD: 10000" className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none transition-colors focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-slate-600">Tối đa (km)</label>
                    <input type="number" value={deliveryMaxKm} onChange={(e) => setDeliveryMaxKm(e.target.value)} min={1} max={10000} placeholder="VD: 50" className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none transition-colors focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
                  </div>
                </div>
                {!isDeliveryValid() && <p className="mt-2 text-sm text-red-600">Bán kính miễn phí 0–1000 km, phí/km 0–1.000.000đ, tối đa 1–10000 km và phải ≥ bán kính miễn phí.</p>}
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <label className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={securityRequiresDeposit}
                    onChange={(e) => {
                      setSecurityRequiresDeposit(e.target.checked);
                      if (!e.target.checked) setSecurityDepositAmount("");
                    }}
                    className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                  />
                  <span>
                    <span className="block text-sm font-medium text-slate-700">Yêu cầu thế chấp</span>
                    <span className="mt-0.5 block text-xs text-slate-500">Khách đặt một khoản tiền cọc giữ lại làm bảo hiểm. Hoàn lại khi trả xe đúng tình trạng.</span>
                  </span>
                </label>
                {securityRequiresDeposit && (
                  <div className="mt-3 space-y-1">
                    <label className="block text-sm font-medium text-slate-700">Số tiền thế chấp (VNĐ)</label>
                    <input
                      type="number"
                      value={securityDepositAmount}
                      onChange={(e) => setSecurityDepositAmount(e.target.value)}
                      min={0}
                      placeholder="VD: 2000000"
                      className="h-10 w-full rounded-lg border border-slate-300 px-3 pr-12 text-sm outline-none transition-colors focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
                    />
                  </div>
                )}
                {securityRequiresDeposit && !isCollateralValid() && <p className="mt-1 text-sm text-red-600">Số tiền thế chấp phải lớn hơn 0.</p>}
              </div>
              <VehicleSurchargePolicyEditor value={surchargePolicies} onChange={setSurchargePolicies} />
              {!isSurchargePoliciesValid(surchargePolicies) && <p className="text-sm text-red-600">Phụ phí cần có tên, cách tính và đơn giá lớn hơn 0.</p>}
              <VehicleDescriptionField
                value={description}
                onChange={setDescription}
                request={descriptionSuggestionRequest}
                label="Mô tả thêm"
                placeholder="Mô tả thêm về xe của bạn..."
              />
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <div>
                <h2 className="mb-1 text-lg font-semibold text-slate-900">Tính năng</h2>
                <p className="mb-5 text-sm text-slate-500">Chọn các tính năng mà xe của bạn có.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {features.map((feature) => (
                  <button key={feature.id} type="button" onClick={() => toggleFeature(feature.id)} className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm transition-all ${selectedFeatureIds.includes(feature.id) ? "border-brand-300 bg-brand-50 text-brand-700 font-medium" : "border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50"}`}>
                    {selectedFeatureIds.includes(feature.id) ? <Check className="h-3.5 w-3.5" /> : null}{feature.name}
                  </button>
                ))}
                {features.length === 0 && <p className="text-sm text-slate-400">Không có tính năng nào.</p>}
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-5">
              <div>
                <h2 className="mb-1 text-lg font-semibold text-slate-900">Hình ảnh</h2>
                <p className="mb-5 text-sm text-slate-500">Thêm ảnh thực tế của xe. Nhấn vào ảnh để đặt làm ảnh đại diện.</p>
              </div>
              <input ref={fileInputRef} type="file" accept="image/*" multiple onChange={handleImageUpload} className="hidden" />
              <button type="button" onClick={() => fileInputRef.current?.click()} className="inline-flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-slate-300 px-6 py-4 text-sm text-slate-600 transition-colors hover:border-brand-400 hover:text-brand-600 sm:w-auto">
                <Upload className="h-5 w-5" /> Thêm hình ảnh
              </button>
              {imageUrls.length === 0 && (
                <div className="flex flex-col items-center gap-2 rounded-lg border-2 border-dashed border-slate-200 py-12 text-slate-400">
                  <ImageIcon className="h-10 w-10" />
                  <p className="text-sm">Chưa có ảnh nào được chọn</p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
                {imageUrls.map((url, index) => (
                  <div key={url} className="group relative">
                    <button type="button" onClick={() => removeImage(index)} aria-label={`Xóa ảnh ${index + 1}`} className="absolute right-1.5 top-1.5 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-white transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"><X className="h-4 w-4" /></button>
                    <button type="button" onClick={() => setFeaturedImageIndex(index)} aria-label={`Đặt ảnh ${index + 1} làm ảnh đại diện`} className={`block w-full overflow-hidden rounded-lg border-2 transition-all ${index === featuredImageIndex ? "border-brand-500 ring-2 ring-brand-200" : "border-slate-200 hover:border-slate-300"}`}>
                      <img src={url} alt="" className="aspect-[4/3] w-full object-cover" />
                    </button>
                    {index === featuredImageIndex && <span className="mt-1 block text-center text-xs font-medium text-brand-600">Ảnh đại diện</span>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {step === 6 && (
            <div className="space-y-5">
              <div>
                <h2 className="mb-1 text-lg font-semibold text-slate-900">Xác nhận & Cavet</h2>
                <p className="mb-5 text-sm text-slate-500">Tải lên ảnh cavet để xác thực và kiểm tra lại thông tin trước khi hoàn tất.</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 sm:p-5">
                <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Thông tin xe</h3>
                <div className="grid grid-cols-[minmax(0,5.5rem)_minmax(0,1fr)] gap-3 break-words text-sm sm:grid-cols-2">
                  <div className="text-slate-500">Loại xe:</div><div className="font-medium text-slate-900">{vehicleTypeLabel(vehicleType)}</div>
                  <div className="text-slate-500">Hãng:</div><div className="font-medium text-slate-900">{brands.find((b) => b.id === brandId)?.name}</div>
                  <div className="text-slate-500">Dòng xe:</div><div className="font-medium text-slate-900">{models.find((m) => m.id === modelId)?.name}</div>
                  <div className="text-slate-500">Biển số:</div><div className="font-medium text-slate-900">{licensePlate}</div>
                  <div className="text-slate-500">Giá thuê:</div><div className="font-medium text-slate-900">{pricingMode === "Fixed" ? Number(pricePerDay).toLocaleString("vi-VN") : `${Number(autoMinPrice).toLocaleString("vi-VN")} - ${Number(autoMaxPrice).toLocaleString("vi-VN")}`}đ/ngày</div>
                  <div className="text-slate-500">Tiền cọc:</div><div className="font-medium text-slate-900">{depositPercent > 0 ? `${depositPercent}% tổng tiền thuê` : "Không yêu cầu"}</div>
                  <div className="text-slate-500">Phụ phí:</div><div className="font-medium text-slate-900">{surchargePolicies.filter((policy) => policy.isActive).length} khoản</div>
                  {securityRequiresDeposit && (
                    <>
                      <div className="text-slate-500">Thế chấp:</div><div className="font-medium text-slate-900">{Number(securityDepositAmount).toLocaleString("vi-VN")} VNĐ</div>
                    </>
                  )}
                </div>
              </div>
              <input ref={docInputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={handleDocUpload} className="hidden" />
              <div className="flex flex-col gap-3 min-[420px]:flex-row min-[420px]:flex-wrap">
                <button type="button" onClick={() => docInputRef.current?.click()} disabled={isVerifying || isSubmitting} className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-50"><Upload className="h-4 w-4" /> Chọn ảnh cavet</button>
                {documentFileUrl && !verifiedForCurrentInputs && (
                  <button type="button" onClick={handleVerifyDocument} disabled={isVerifying || isSubmitting} className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-700 px-4 py-2 text-sm text-white transition-colors hover:bg-brand-800 disabled:opacity-50">
                    {isVerifying ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Xác thực
                  </button>
                )}
              </div>
              {documentFileUrl && <img src={documentFileUrl} alt="Cavet" className="max-h-48 max-w-full rounded-lg border border-slate-200 object-contain" />}
              {verifiedForCurrentInputs && (
                <div className={`flex items-center gap-2 rounded-lg border p-3 text-sm ${verificationResult.recommendation === "Pass" ? "border-green-200 bg-green-50 text-green-700" : "border-blue-200 bg-blue-50 text-blue-700"}`}>
                  <Check className="h-4 w-4" /> {verificationResult.recommendation === "Pass" ? "Cà vẹt hợp lệ" : "Cà vẹt cần nhân viên kiểm tra"}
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

        <div className="flex items-center justify-between gap-2 border-t border-slate-200 px-4 py-4 sm:px-6">
          <div>
            {step > 0 && (
              <button type="button" onClick={() => setStep((s) => Math.max(s - 1, 0))} disabled={isVerifying || isSubmitting} className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-slate-300 px-2 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-50 sm:gap-1.5 sm:px-4">
                <ChevronLeft className="h-4 w-4" /> Quay lại
              </button>
            )}
          </div>
          {step < steps.length - 1 ? (
            <button type="button" onClick={() => canProceed() && setStep((s) => Math.min(s + 1, steps.length - 1))} disabled={!canProceed()} className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-brand-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-50 sm:px-5">
              Tiếp theo <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <button type="button" onClick={handleSubmit} disabled={isSubmitting || isVerifying || !canProceed()} className="inline-flex min-h-10 min-w-0 items-center justify-center gap-1.5 rounded-lg bg-green-600 px-3 py-2 text-center text-sm font-medium text-white transition-colors hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50 sm:px-6">
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Hoàn tất đăng ký
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
