import OperationsField from "@/components/operations/OperationsField";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X, Upload, Loader2, CheckCircle, AlertCircle, Check, Camera } from "lucide-react";
import FormDropdown from "@/components/common/FormDropdown";
import AddressAutocomplete, { type SelectedAddress } from "@/features/locations/components/AddressAutocomplete";
import { getCatalogBrands, getCatalogModels, getCatalogVariants, getCatalogFeatures, getCatalogAreas, getPricingSuggestion, uploadVehicleImage } from "@/features/vehicles/services/vehicleService";
import { getAdminVehicleDetail, updateAdminVehicle } from "@/features/admin/services/adminPostManagementService";
import type { UpdateAdminVehicleRequest } from "@/features/admin/types";
import type { CatalogArea, PricingSuggestionResponse, VehicleResponse, VehicleSurchargePolicy } from "@/features/vehicles/types";
import PricingModeHelp from "@/features/vehicles/components/PricingModeHelp";
import VehicleDescriptionField from "@/features/vehicles/components/VehicleDescriptionField";
import VehicleDescriptionEnField from "@/features/vehicles/components/VehicleDescriptionEnField";
import VehicleSurchargePolicyEditor, { isSurchargePoliciesValid, normalizeSurchargePolicies } from "@/features/vehicles/components/VehicleSurchargePolicyEditor";

type Props = { vehicleId: number; onClose: () => void; onUpdated: () => void; };

const steps = ["Thông tin xe", "Địa điểm & Giá", "Hình ảnh", "Xác nhận"];

function isRegistrationDocument(docType: string) {
  const normalized = docType.trim().toLowerCase();
  return normalized === "registration" || normalized === "vehicleregistration";
}

function findRegistrationDocument(documents: VehicleResponse["documents"]) {
  return (
    documents.find((doc) => doc.isCurrent && isRegistrationDocument(doc.docType)) ??
    documents.find((doc) => isRegistrationDocument(doc.docType)) ??
    documents.find((doc) => doc.isCurrent) ??
    documents[0]
  );
}

export default function EditVehicleModal({ vehicleId, onClose, onUpdated }: Props) {
  const hydratingInitialVehicleRef = useRef(false);
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [cavetFile, setCavetFile] = useState<File | null>(null);
  const [cavetPreview, setCavetPreview] = useState<string | null>(null);
  const [cavetUploading, setCavetUploading] = useState(false);
  const [documentFileUrl, setDocumentFileUrl] = useState<string | null>(null);

  const [vehicleType, setVehicleType] = useState<string>("");
  const [brandId, setBrandId] = useState<number | null>(null);
  const [modelId, setModelId] = useState<number | null>(null);
  const [variantId, setVariantId] = useState<number | null>(null);
  const [year, setYear] = useState<string>("");
  const [licensePlate, setLicensePlate] = useState("");
  const [odometerKm, setOdometerKm] = useState<string>("");
  const [engineNumber, setEngineNumber] = useState("");
  const [chassisNumber, setChassisNumber] = useState("");
  const [description, setDescription] = useState("");
  const [descriptionEn, setDescriptionEn] = useState("");
  const [address, setAddress] = useState("");
  const [areaId, setAreaId] = useState<number | null>(null);
  const [latitude, setLatitude] = useState<number | undefined>(undefined);
  const [longitude, setLongitude] = useState<number | undefined>(undefined);

  const [pricingMode, setPricingMode] = useState<"Fixed" | "Auto">("Fixed");
  const [pricePerDay, setPricePerDay] = useState<string>("");
  const [autoMinPrice, setAutoMinPrice] = useState<string>("");
  const [autoMaxPrice, setAutoMaxPrice] = useState<string>("");
  const [deliveryFreeKm, setDeliveryFreeKm] = useState("");
  const [deliveryFeePerKm, setDeliveryFeePerKm] = useState("");
  const [deliveryMaxKm, setDeliveryMaxKm] = useState("");
  const [depositPercent, setDepositPercent] = useState(20);
  const [securityRequiresDeposit, setSecurityRequiresDeposit] = useState(false);
  const [securityDepositAmount, setSecurityDepositAmount] = useState("");
  const [surchargePolicies, setSurchargePolicies] = useState<VehicleSurchargePolicy[]>([]);
  const [pricingSuggestion, setPricingSuggestion] = useState<PricingSuggestionResponse | null>(null);

  const [featureIds, setFeatureIds] = useState<number[]>([]);
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [featuredImageIndex, setFeaturedImageIndex] = useState(0);

  const [brands, setBrands] = useState<{ id: number; name: string; vehicleType: string }[]>([]);
  const [models, setModels] = useState<{ id: number; name: string; brandId: number }[]>([]);
  const [variants, setVariants] = useState<{ id: number; name: string; modelId: number }[]>([]);
  const [features, setFeatures] = useState<{ id: number; name: string }[]>([]);
  const [areas, setAreas] = useState<CatalogArea[]>([]);
  const [selectedProvince, setSelectedProvince] = useState("");

  const [imageUploading, setImageUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [loadedAreaId, setLoadedAreaId] = useState<number | null>(null);

  useEffect(() => {
    if (step !== 2 || areas.length > 0) return;
    getCatalogAreas().then(setAreas).catch(() => {});
  }, [step, areas.length]);

  useEffect(() => {
    if (!loadedAreaId || areas.length === 0) return;
    const area = areas.find((a) => a.id === loadedAreaId);
    if (area) {
      setSelectedProvince(area.province);
      setAreaId(area.id);
    }
  }, [loadedAreaId, areas]);

  const provinces = useMemo(() => {
    const unique = [...new Set(areas.map((a) => a.province))];
    return unique.map((p) => ({ value: p, label: p }));
  }, [areas]);

  const provinceAreas = useMemo(() => {
    return areas.filter((a) => a.province === selectedProvince);
  }, [areas, selectedProvince]);

  const areaOptions = useMemo(() => {
    return provinceAreas.map((a) => ({ value: String(a.id), label: `${a.district} (${a.pricingRegionCode})` }));
  }, [provinceAreas]);

  const brandOptions = useMemo(() => brands.map((b) => ({ value: String(b.id), label: b.name })), [brands]);
  const modelOptions = useMemo(() => models.map((m) => ({ value: String(m.id), label: m.name })), [models]);
  const variantOptions = useMemo(() => variants.map((v) => ({ value: String(v.id), label: v.name })), [variants]);
  const descriptionSuggestionRequest = useMemo(() => {
    const vehicleYear = Number(year);
    if (!brandId || !modelId || !vehicleType || !Number.isInteger(vehicleYear) || vehicleYear < 1900) return null;
    return {
      brandId,
      modelId,
      variantId,
      vehicleType,
      year: vehicleYear,
      featureIds,
    };
  }, [brandId, featureIds, modelId, variantId, vehicleType, year]);

  useEffect(() => {
    if (!vehicleType) return;
    if (hydratingInitialVehicleRef.current) return;
    setBrandId(null); setModelId(null); setVariantId(null);
    getCatalogBrands(vehicleType).then(setBrands).catch(() => {});
    getCatalogFeatures(vehicleType).then(setFeatures).catch(() => {});
  }, [vehicleType]);

  useEffect(() => {
    if (!brandId) return;
    if (hydratingInitialVehicleRef.current) return;
    setModelId(null); setVariantId(null);
    getCatalogModels(brandId).then(setModels).catch(() => {});
  }, [brandId]);

  useEffect(() => {
    if (!modelId) return;
    if (hydratingInitialVehicleRef.current) return;
    setVariantId(null);
    getCatalogVariants(modelId, vehicleType || undefined).then(setVariants).catch(() => {});
  }, [modelId, vehicleType]);

  useEffect(() => {
    setPricingSuggestion(null);
    if (step === 2 && modelId && areaId) {
      getPricingSuggestion(modelId, areaId).then((result) => setPricingSuggestion(result ?? null)).catch(() => {});
    }
  }, [step, modelId, areaId]);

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

  useEffect(() => {
    let cancelled = false;
    setLoadError(null);
    setLoading(true);
    getAdminVehicleDetail(vehicleId)
      .then((v) => {
        if (cancelled) return;
        if (!v) { setLoadError("Không tìm thấy xe."); return; }
        populateFromVehicle(v);
      })
      .catch((err: any) => {
        if (cancelled) return;
        const msg = err?.response?.data?.message || err?.message || "Lỗi tải thông tin xe.";
        setLoadError(msg);
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [vehicleId]);

  useEffect(() => {
    if (cavetFile) {
      const url = URL.createObjectURL(cavetFile);
      setCavetPreview(url);
      setCavetUploading(true);
      uploadVehicleImage(cavetFile).then((uploadedUrl) => {
        if (uploadedUrl) setDocumentFileUrl(uploadedUrl);
      }).catch(() => {}).finally(() => setCavetUploading(false));
      return () => URL.revokeObjectURL(url);
    }
  }, [cavetFile]);

  function populateFromVehicle(v: VehicleResponse) {
    hydratingInitialVehicleRef.current = true;
    setVehicleType(v.vehicleType);
    setBrands([{ id: v.brandId, name: v.brandName, vehicleType: v.vehicleType }]);
    setModels([{ id: v.modelId, name: v.modelName, brandId: v.brandId }]);
    setVariants(v.variantId ? [{ id: v.variantId, name: v.variantName ?? `#${v.variantId}`, modelId: v.modelId }] : []);
    setBrandId(v.brandId);
    setModelId(v.modelId);
    setVariantId(v.variantId);
    setYear(String(v.year));
    setLicensePlate(v.licensePlate);
    setOdometerKm(v.odometerKm != null ? String(v.odometerKm) : "");
    const doc = findRegistrationDocument(v.documents);
    setCavetFile(null);
    setCavetPreview(doc?.fileUrl ?? null);
    setDocumentFileUrl(null);
    setEngineNumber(doc?.ocrEngineNumber ?? "");
    setChassisNumber(doc?.ocrChassisNumber ?? "");
    setDescription(v.description ?? "");
    setDescriptionEn(v.descriptionEn ?? "");
    setAddress(v.address);
    setLatitude(v.latitude ?? undefined);
    setLongitude(v.longitude ?? undefined);
    setAreaId(v.areaId);
    setLoadedAreaId(v.areaId);
    setDepositPercent(v.depositPercent);
    setDeliveryFreeKm(v.deliveryFreeRadiusKm != null ? String(v.deliveryFreeRadiusKm) : "");
    setDeliveryFeePerKm(v.deliveryFeePerKm != null ? String(v.deliveryFeePerKm) : "");
    setDeliveryMaxKm(v.deliveryMaxRadiusKm != null ? String(v.deliveryMaxRadiusKm) : "");

    setSecurityRequiresDeposit(v.securityRequiresDeposit);
    setSecurityDepositAmount(v.securityRequiresDeposit ? String(v.securityDepositAmount) : "");
    setSurchargePolicies(v.surchargePolicies ?? []);
    setFeatureIds(v.features.map((f) => f.id));
    setImageUrls(v.images.map((i) => i.imageUrl));
    setFeaturedImageIndex(v.images.findIndex((i) => i.isPrimary) >= 0 ? v.images.findIndex((i) => i.isPrimary) : 0);

    if (v.pricingMode === "Auto") {
      setPricingMode("Auto");
      setAutoMinPrice(v.autoMinPrice != null ? String(v.autoMinPrice) : "");
      setAutoMaxPrice(v.autoMaxPrice != null ? String(v.autoMaxPrice) : "");
      setPricePerDay("");
    } else {
      setPricingMode("Fixed");
      setPricePerDay(String(v.fixedPricePerDay ?? v.pricePerDay));
    }

    void Promise.all([
      getCatalogBrands(v.vehicleType),
      getCatalogModels(v.brandId),
      getCatalogVariants(v.modelId, v.vehicleType),
      getCatalogFeatures(v.vehicleType),
    ])
      .then(([brandList, modelList, varList, featureList]) => {
        setBrands(brandList);
        setModels(modelList);
        setVariants(varList);
        setFeatures(featureList);
      })
      .catch(() => {});

    window.setTimeout(() => {
      hydratingInitialVehicleRef.current = false;
    }, 0);
  }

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

  function handleProvinceChange(val: string) {
    setSelectedProvince(val);
    setAreaId(null);
    setPricingSuggestion(null);
  }

  function handleAreaChange(val: string) {
    setAreaId(val ? Number(val) : null);
    setPricingSuggestion(null);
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

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || imageUploading) return;
    setImageUploading(true);
    setError(null);
    try {
      const results = await Promise.allSettled(Array.from(files).map((file) => uploadVehicleImage(file)));
      const uploadedUrls = results.flatMap((result) => result.status === "fulfilled" && result.value ? [result.value] : []);
      if (uploadedUrls.length > 0) setImageUrls((prev) => [...prev, ...uploadedUrls]);
      if (uploadedUrls.length !== results.length) setError("Một số ảnh tải lên thất bại. Vui lòng thử lại.");
    } finally { setImageUploading(false); e.target.value = ""; }
  }

  function toggleFeature(id: number) {
    setFeatureIds((prev) => prev.includes(id) ? prev.filter((f) => f !== id) : [...prev, id]);
  }

  function canNext() {
    if (step === 1) return !!vehicleType && !!brandId && !!modelId && !!year && !!licensePlate;
    if (step === 2) return !!address && !!areaId && isPricingValid() && isDepositValid() && isDeliveryValid() && isCollateralValid() && isSurchargePoliciesValid(surchargePolicies);
    if (step === 3) return imageUrls.length > 0 && !imageUploading;
    return true;
  }

  function validateStep() {
    setError(null);
    if (step === 1) {
      if (!vehicleType || !brandId || !modelId || !year || !licensePlate) {
        setError("Vui lòng điền đầy đủ các trường bắt buộc."); return false;
      }
    }
    if (step === 2) {
      if (!address || !areaId) { setError("Vui lòng chọn khu vực và nhập địa chỉ."); return false; }
      if (!isPricingValid()) { setError("Giá phải hợp lệ và nằm trong khung gợi ý."); return false; }
      if (!isDepositValid()) { setError("Tiền cọc phải từ 20% đến 50%."); return false; }
      if (!isDeliveryValid()) { setError("Bán kính miễn phí 0–1000 km, phí/km 0–1.000.000đ, tối đa 1–10000 km và phải ≥ bán kính miễn phí."); return false; }
      if (!isCollateralValid()) { setError("Số tiền thế chấp phải lớn hơn 0."); return false; }
      if (!isSurchargePoliciesValid(surchargePolicies)) { setError("Phụ phí cần có tên, cách tính và đơn giá lớn hơn 0."); return false; }
    }
    if (step === 3 && imageUrls.length === 0) { setError("Vui lòng thêm ít nhất 1 hình ảnh."); return false; }
    return true;
  }

  function next() {
    if (!validateStep()) return;
    setStep((s) => Math.min(4, s + 1));
  }

  function prev() {
    setError(null);
    setStep((s) => Math.max(1, s - 1));
  }

  async function handleSubmit() {
    if (imageUploading) {
      setError("Vui lòng đợi ảnh tải lên xong.");
      return;
    }
    setSubmitting(true); setError(null);
    try {
      const request: UpdateAdminVehicleRequest = {
        brandId: brandId!, modelId: modelId!, variantId: variantId || undefined,
        vehicleType, year: Number(year) as unknown as number, licensePlate,
        odometerKm: odometerKm ? Number(odometerKm) : undefined,
        engineNumber: engineNumber || undefined,
        chassisNumber: chassisNumber || undefined,
        description: description || undefined,
        descriptionEn: descriptionEn.trim() || null,
        address,
        areaId: areaId!,
        latitude: latitude || undefined,
        longitude: longitude || undefined,
        pricePerDay: pricingMode === "Fixed" ? Number(pricePerDay) : Number(autoMinPrice),
        depositPercent,
        deliveryFreeRadiusKm: deliveryNumberOrNull(deliveryFreeKm),
        deliveryFeePerKm: deliveryNumberOrNull(deliveryFeePerKm),
        deliveryMaxRadiusKm: deliveryNumberOrNull(deliveryMaxKm),

        securityRequiresDeposit,
        securityDepositAmount: securityRequiresDeposit ? Number(securityDepositAmount) : 0,
        pricingMode,
        fixedPricePerDay: pricingMode === "Fixed" ? Number(pricePerDay) : undefined,
        autoMinPrice: pricingMode === "Auto" ? Number(autoMinPrice) : undefined,
        autoMaxPrice: pricingMode === "Auto" ? Number(autoMaxPrice) : undefined,
        featureIds,
        imageUrls,
        featuredImageIndex,
        documentFileUrl: documentFileUrl || undefined,
        useOcr: false,
        surchargePolicies: normalizeSurchargePolicies(surchargePolicies),
      };
      await updateAdminVehicle(vehicleId, request);
      setSuccess(true);
      setTimeout(() => onUpdated(), 1200);
    } catch (err: any) {
      setError(err?.response?.data?.message ?? err?.message ?? "Cập nhật xe thất bại.");
    } finally { setSubmitting(false); }
  }

  if (typeof document === "undefined") return null;

  if (loading) {
    return createPortal(
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45">
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-surface-card p-8 shadow-xl" onClick={(e) => e.stopPropagation()}>
          <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
          <p className="text-sm text-text-muted">Đang tải thông tin xe...</p>
        </div>
      </div>,
      document.body,
    );
  }

  if (loadError) {
    return createPortal(
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45">
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-surface-card p-8 shadow-xl" onClick={(e) => e.stopPropagation()}>
          <AlertCircle className="h-10 w-10 text-red-500" />
          <p className="text-sm text-red-600">{loadError}</p>
          <button type="button" onClick={onClose} className="mt-2 rounded-md border border-ui-border px-4 py-2 text-sm font-medium text-text-secondary hover:bg-surface-base">Đóng</button>
        </div>
      </div>,
      document.body,
    );
  }

  if (success) {
    return createPortal(
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45">
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-surface-card p-8 shadow-xl" onClick={(e) => e.stopPropagation()}>
          <CheckCircle className="h-12 w-12 text-emerald-500" />
          <p className="text-lg font-semibold text-text-primary">Cập nhật xe thành công!</p>
        </div>
      </div>,
      document.body,
    );
  }

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 p-4">
      <div
        className="ops-card w-full max-w-2xl max-h-[calc(100dvh-2rem)] flex flex-col rounded-lg border border-ui-border bg-surface-card shadow-xl [contain:content]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-ui-border px-5 py-4">
          <h2 className="text-base font-semibold text-text-primary">Chỉnh sửa xe</h2>
          <button type="button" onClick={onClose} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-surface-subtle hover:text-text-secondary">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Step Indicator */}
        <div className="grid grid-cols-4 gap-1 px-5 pt-4">
          {steps.map((label, index) => (
            <div key={label} className={`border-b-2 pb-2 text-center text-xs font-medium ${step === index + 1 ? "border-brand-600 text-brand-700" : step > index + 1 ? "border-emerald-400 text-emerald-600" : "border-ui-border text-text-muted"}`}>
              {step > index + 1 ? <Check className="mx-auto h-3.5 w-3.5" /> : index + 1}. {label}
            </div>
          ))}
        </div>

        {/* Content */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 space-y-5">
          {error && (
            <div className="flex items-center gap-2 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" /> {error}
            </div>
          )}

          {/* Step 1: Thông tin xe */}
          {step === 1 && (
            <div className="space-y-5">
              {/* Vehicle Type */}
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-text-primary">Loại xe *</label>
                <div className="flex gap-3">
                  {[{ v: "Car", l: "Ô tô" }, { v: "Motorbike", l: "Xe máy" }].map(({ v, l }) => (
                    <button key={v} type="button" onClick={() => setVehicleType(v)}
                      className={`flex-1 rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors ${vehicleType === v ? "border-brand-500 bg-brand-50 text-brand-700" : "border-ui-border text-text-secondary hover:bg-surface-base"}`}>
                      {l}
                    </button>
                  ))}
                </div>
              </div>

              {/* Brand / Model / Variant */}
              <div className="grid grid-cols-3 gap-3">
                <OperationsField>
                  <label className="mb-1.5 block text-sm font-semibold text-text-primary">Hãng xe *</label>
                  <FormDropdown value={brandId ? String(brandId) : ""} options={brandOptions} onChange={(val) => setBrandId(val ? Number(val) : null)} placeholder="Chọn hãng" />
                </OperationsField>
                <OperationsField>
                  <label className="mb-1.5 block text-sm font-semibold text-text-primary">Dòng xe *</label>
                  <FormDropdown value={modelId ? String(modelId) : ""} options={modelOptions} onChange={(val) => setModelId(val ? Number(val) : null)} placeholder="Chọn dòng" disabled={!brandId} />
                </OperationsField>
                <OperationsField>
                  <label className="mb-1.5 block text-sm font-semibold text-text-primary">Phiên bản</label>
                  <FormDropdown value={variantId ? String(variantId) : ""} options={variantOptions} onChange={(val) => setVariantId(val ? Number(val) : null)} placeholder="Không có" disabled={!modelId || variants.length === 0} />
                </OperationsField>
              </div>

              {/* Year / License Plate / Odometer */}
              <div className="grid grid-cols-3 gap-3">
                <OperationsField>
                  <label className="mb-1.5 block text-sm font-semibold text-text-primary">Năm sản xuất *</label>
                  <input type="number" value={year} onChange={(e) => setYear(e.target.value)} min={1990} max={new Date().getFullYear() + 1}
                    className="h-10 w-full rounded-md border border-ui-border bg-surface-card px-3 text-sm text-text-secondary outline-none transition hover:border-ui-border-strong hover:bg-surface-base focus:border-brand-500 focus:ring-4 focus:ring-brand-100" placeholder="2024" />
                </OperationsField>
                <OperationsField>
                  <label className="mb-1.5 block text-sm font-semibold text-text-primary">Biển số *</label>
                  <input type="text" value={licensePlate} onChange={(e) => setLicensePlate(e.target.value)}
                    className="h-10 w-full rounded-md border border-ui-border bg-surface-card px-3 text-sm text-text-secondary outline-none transition hover:border-ui-border-strong hover:bg-surface-base focus:border-brand-500 focus:ring-4 focus:ring-brand-100" placeholder="30A-12345" />
                </OperationsField>
                <OperationsField>
                  <label className="mb-1.5 block text-sm font-semibold text-text-primary">Số km</label>
                  <input type="number" value={odometerKm} onChange={(e) => setOdometerKm(e.target.value)} min={0}
                    className="h-10 w-full rounded-md border border-ui-border bg-surface-card px-3 text-sm text-text-secondary outline-none transition hover:border-ui-border-strong hover:bg-surface-base focus:border-brand-500 focus:ring-4 focus:ring-brand-100" placeholder="0" />
                </OperationsField>
              </div>

              {/* Engine / Chassis */}
              <div className="grid grid-cols-2 gap-3">
                <OperationsField>
                  <label className="mb-1.5 block text-sm font-semibold text-text-primary">Số máy</label>
                  <input type="text" value={engineNumber} onChange={(e) => setEngineNumber(e.target.value)}
                    className="h-10 w-full rounded-md border border-ui-border bg-surface-card px-3 text-sm text-text-secondary outline-none transition hover:border-ui-border-strong hover:bg-surface-base focus:border-brand-500 focus:ring-4 focus:ring-brand-100" placeholder="Số máy (nếu có)" />
                </OperationsField>
                <OperationsField>
                  <label className="mb-1.5 block text-sm font-semibold text-text-primary">Số khung</label>
                  <input type="text" value={chassisNumber} onChange={(e) => setChassisNumber(e.target.value)}
                    className="h-10 w-full rounded-md border border-ui-border bg-surface-card px-3 text-sm text-text-secondary outline-none transition hover:border-ui-border-strong hover:bg-surface-base focus:border-brand-500 focus:ring-4 focus:ring-brand-100" placeholder="Số khung (nếu có)" />
                </OperationsField>
              </div>

              {/* Document data summary */}
              {(engineNumber || chassisNumber || licensePlate) && (
                <div className="rounded-lg bg-sky-50 px-4 py-3 text-xs text-sky-700">
                  <p className="mb-1 font-medium">Kết quả OCR:</p>
                  <p>Biển số OCR: <strong>{licensePlate}</strong></p>
                  {(() => { const bn = brands.find(b => b.id === brandId)?.name; return bn ? <p>Hãng OCR: <strong>{bn}</strong></p> : null; })()}
                  {(() => { const mn = models.find(m => m.id === modelId)?.name; return mn ? <p>Dòng xe OCR: <strong>{mn}</strong></p> : null; })()}
                  {engineNumber && <p>Số máy OCR: <strong>{engineNumber}</strong></p>}
                  {chassisNumber && <p>Số khung OCR: <strong>{chassisNumber}</strong></p>}
                  <p>Độ tin cậy: <strong>100%</strong></p>
                  <p>Nhà cung cấp: <strong>ADMIN_MANUAL</strong></p>
                </div>
              )}

              {/* Description */}
              <VehicleDescriptionField
                value={description}
                onChange={setDescription}
                request={descriptionSuggestionRequest}
                placeholder="Mô tả xe..."
              />
              <VehicleDescriptionEnField
                value={descriptionEn}
                onChange={setDescriptionEn}
                viText={description}
              />

              {/* Cavet xe */}
              <div className="border-t border-ui-border pt-5">
                <p className="mb-3 text-sm font-semibold text-text-primary">Cavet xe</p>
                <div className="mt-3">
                  <label className="mb-1.5 block text-sm font-semibold text-text-primary">Ảnh cavet xe</label>
                  <div className="flex items-start gap-4">
                    <label className="flex h-32 w-40 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-ui-border-strong text-text-muted hover:border-brand-400 hover:text-brand-500 transition-colors">
                      {cavetUploading ? (
                        <Loader2 className="h-8 w-8 animate-spin" />
                      ) : cavetPreview ? (
                        <img src={cavetPreview} alt="Cavet preview" className="h-full w-full rounded-md object-cover" />
                      ) : (
                        <>
                          <Camera className="h-8 w-8" />
                          <span className="mt-1 text-xs">Chọn ảnh cavet</span>
                        </>
                      )}
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => { setCavetFile(e.target.files?.[0] ?? null); }} />
                    </label>
                    {cavetPreview && !cavetUploading && (
                      <div className="flex flex-col gap-1">
                        <button type="button" onClick={() => { setCavetFile(null); setCavetPreview(null); setDocumentFileUrl(null); }}
                          className="text-xs text-red-500 hover:text-red-700">Xóa ảnh</button>
                        {documentFileUrl && <span className="text-xs text-emerald-600">✓ Đã upload</span>}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Địa điểm & Giá */}
          {step === 2 && (
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-text-primary">Khu vực</label>
                <div className="flex gap-3">
                  <div className="w-1/2">
                    <FormDropdown value={selectedProvince} options={provinces} onChange={handleProvinceChange} placeholder="Tỉnh / Thành phố" />
                  </div>
                  <div className="w-1/2">
                    <FormDropdown value={areaId ? String(areaId) : ""} options={areaOptions} onChange={handleAreaChange} placeholder="Quận / Huyện" disabled={!selectedProvince} />
                  </div>
                </div>
              </div>

              <AddressAutocomplete value={address} onChange={(val) => { setAddress(val); setLatitude(undefined); setLongitude(undefined); }}
                onSelect={(addr: SelectedAddress) => { setAddress(addr.address); setLatitude(addr.latitude ?? undefined); setLongitude(addr.longitude ?? undefined); }} />

              {areaId && pricingSuggestion && (
                <div className={`rounded-lg border p-4 text-sm ${pricingSuggestion.hasSuggestion ? "border-blue-200 bg-blue-50 text-blue-800" : "border-amber-200 bg-amber-50 text-amber-800"}`}>
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      {pricingSuggestion.hasSuggestion ? (
                        <>
                          Giá gợi ý: <span className="font-semibold">{pricingSuggestion.suggestedMinPrice?.toLocaleString("vi-VN")}đ</span> – <span className="font-semibold">{pricingSuggestion.suggestedMaxPrice?.toLocaleString("vi-VN")}đ</span>/ngày (giá cơ sở: {pricingSuggestion.basePrice?.toLocaleString("vi-VN")}đ).
                          {pricingSuggestion.dynamicSuggestedPrice != null && (
                            <span className="ml-2 inline-flex items-center rounded-md bg-surface-card px-2.5 py-1 text-xs font-semibold text-blue-700 ring-1 ring-blue-200">
                              Giá đề xuất: {pricingSuggestion.dynamicSuggestedPrice.toLocaleString("vi-VN")}đ
                            </span>
                          )}
                        </>
                      ) : "Chưa có khung giá gợi ý cho dòng xe và khu vực này."}
                    </div>
                  </div>
                </div>
              )}

              {areaId && (
                <>
                  <div>
                    <div className="mb-1.5 flex items-center gap-1.5">
                      <label className="block text-sm font-semibold text-text-primary">Hình thức định giá</label>
                      <PricingModeHelp />
                    </div>
                    <div className="flex gap-3">
                      <button type="button" onClick={() => handlePricingModeChange("Fixed")}
                        className={`flex flex-1 items-center justify-center gap-2 rounded-lg border-2 py-3 text-sm font-medium transition-all ${pricingMode === "Fixed" ? "border-brand-500 bg-brand-50 text-brand-700" : "border-ui-border text-text-secondary hover:border-ui-border-strong"}`}>
                        <span className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${pricingMode === "Fixed" ? "border-brand-600 bg-brand-600 text-white" : "border-ui-border-strong"}`}>{pricingMode === "Fixed" && <Check className="h-3 w-3" />}</span>
                        Tự nhập giá
                      </button>
                      <button type="button" onClick={() => handlePricingModeChange("Auto")}
                        className={`flex flex-1 items-center justify-center gap-2 rounded-lg border-2 py-3 text-sm font-medium transition-all ${pricingMode === "Auto" ? "border-brand-500 bg-brand-50 text-brand-700" : "border-ui-border text-text-secondary hover:border-ui-border-strong"}`}>
                        <span className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${pricingMode === "Auto" ? "border-brand-600 bg-brand-600 text-white" : "border-ui-border-strong"}`}>{pricingMode === "Auto" && <Check className="h-3 w-3" />}</span>
                        Giá tự động
                      </button>
                    </div>
                    {pricingMode === "Auto" && !pricingSuggestion?.hasSuggestion && (
                      <p className="mt-1 text-xs text-amber-600">Chưa có khung giá gợi ý cho dòng xe và khu vực này.</p>
                    )}
                  </div>

                  {pricingMode === "Fixed" ? (
                    <OperationsField>
                      <label className="mb-1.5 block text-sm font-semibold text-text-primary">Giá cho thuê *</label>
                      <div className="relative">
                        <input type="number" value={pricePerDay} onChange={(e) => setPricePerDay(e.target.value)} min={0} step={10000}
                          className="h-10 w-full rounded-md border border-ui-border bg-surface-card px-3 pr-16 text-sm text-text-secondary outline-none transition hover:border-ui-border-strong hover:bg-surface-base focus:border-brand-500 focus:ring-4 focus:ring-brand-100" placeholder="500000" />
                        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-text-muted">VNĐ/ngày</span>
                      </div>
                      {pricingSuggestion?.hasSuggestion && pricingSuggestion.suggestedMinPrice != null && pricingSuggestion.suggestedMaxPrice != null && (
                        <p className="mt-1.5 text-xs text-blue-600">Khung giá gợi ý: {pricingSuggestion.suggestedMinPrice.toLocaleString("vi-VN")}đ – {pricingSuggestion.suggestedMaxPrice.toLocaleString("vi-VN")}đ/ngày{pricingSuggestion.dynamicSuggestedPrice != null ? ` · Đề xuất: ${pricingSuggestion.dynamicSuggestedPrice.toLocaleString("vi-VN")}đ` : ""}</p>
                      )}
                    </OperationsField>
                  ) : (
                    <div className="grid grid-cols-2 gap-4">
                      <OperationsField>
                        <label className="mb-1.5 block text-sm font-semibold text-text-primary">Giá tối thiểu *</label>
                        <div className="relative">
                          <input type="number" value={autoMinPrice} onChange={(e) => setAutoMinPrice(e.target.value)} min={0} step={10000}
                            className="h-10 w-full rounded-md border border-ui-border bg-surface-card px-3 pr-16 text-sm text-text-secondary outline-none transition hover:border-ui-border-strong hover:bg-surface-base focus:border-brand-500 focus:ring-4 focus:ring-brand-100" placeholder="300000" />
                          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-text-muted">VNĐ/ngày</span>
                        </div>
                      </OperationsField>
                      <OperationsField>
                        <label className="mb-1.5 block text-sm font-semibold text-text-primary">Giá tối đa *</label>
                        <div className="relative">
                          <input type="number" value={autoMaxPrice} onChange={(e) => setAutoMaxPrice(e.target.value)} min={0} step={10000}
                            className="h-10 w-full rounded-md border border-ui-border bg-surface-card px-3 pr-16 text-sm text-text-secondary outline-none transition hover:border-ui-border-strong hover:bg-surface-base focus:border-brand-500 focus:ring-4 focus:ring-brand-100" placeholder="800000" />
                          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-text-muted">VNĐ/ngày</span>
                        </div>
                      </OperationsField>
                    </div>
                  )}

                  {!isPricingValid() && (areaId || pricePerDay || autoMinPrice || autoMaxPrice) && (
                    <p className="text-sm text-red-600">Giá phải hợp lệ và nằm trong khung min/max nếu có gợi ý.</p>
                  )}
                </>
              )}

              <div className="rounded-lg border border-ui-border bg-surface-base p-4">
                <label className="flex items-center justify-between gap-4">
                  <span>
                    <span className="block text-sm font-semibold text-text-primary">Tiền cọc (%)
                      {depositPercent > 0 && (
                        <span className="ml-2 text-xs font-normal text-text-muted">
                          (= {depositPercent}% tổng tiền thuê, khách trả trước khi nhận xe)
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block text-xs text-text-muted">Phần trăm tiền thuê khách phải trả trước. Tối thiểu 20%, tối đa 50%.</span>
                  </span>
                  <div className="flex items-center gap-3">
                    <input type="range" min={20} max={50} step={5} value={depositPercent} onChange={(e) => setDepositPercent(Number(e.target.value))}
                      className="h-2 w-32 cursor-pointer appearance-none rounded-full bg-surface-subtle accent-brand-600" />
                    <span className="min-w-[3rem] text-sm font-semibold text-text-primary">{depositPercent}%</span>
                  </div>
                </label>
                {!isDepositValid() && <p className="text-sm text-red-600">Phần trăm tiền cọc phải từ 20 đến 50%.</p>}
              </div>

              <div className="rounded-lg border border-ui-border bg-surface-base p-4">
                <label className="flex items-center gap-3">
                  <input type="checkbox" checked={securityRequiresDeposit} onChange={(e) => { setSecurityRequiresDeposit(e.target.checked); if (!e.target.checked) setSecurityDepositAmount(""); }}
                    className="h-4 w-4 rounded border-ui-border-strong text-brand-600 focus:ring-brand-500" />
                  <span>
                    <span className="block text-sm font-semibold text-text-primary">Yêu cầu thế chấp</span>
                    <span className="mt-0.5 block text-xs text-text-muted">Khách đặt một khoản tiền cọc giữ lại làm bảo hiểm. Hoàn lại khi trả xe đúng tình trạng.</span>
                  </span>
                </label>
                {securityRequiresDeposit && (
                  <OperationsField className="mt-3 space-y-1">
                    <label className="block text-sm font-semibold text-text-primary">Số tiền thế chấp (VNĐ)</label>
                    <div className="relative">
                      <input type="number" value={securityDepositAmount} onChange={(e) => setSecurityDepositAmount(e.target.value)} min={0} placeholder="VD: 2000000"
                        className="h-10 w-full rounded-md border border-ui-border bg-surface-card px-3 pr-16 text-sm text-text-secondary outline-none transition hover:border-ui-border-strong hover:bg-surface-base focus:border-brand-500 focus:ring-4 focus:ring-brand-100" />
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-text-muted">VNĐ</span>
                    </div>
                  </OperationsField>
                )}
                {securityRequiresDeposit && !isCollateralValid() && <p className="mt-1 text-sm text-red-600">Số tiền thế chấp phải lớn hơn 0.</p>}
              </div>
              <div className="rounded-lg border border-ui-border bg-surface-base p-4">
                <p className="block text-sm font-medium text-text-secondary">Giao xe tận nơi</p>
                <p className="mt-0.5 block text-xs text-text-muted">Tự đặt bán kính và phí giao xe cho xe này. Để trống một ô để dùng cấu hình chung của sàn.</p>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <OperationsField className="space-y-1">
                    <label className="block text-xs font-medium text-text-secondary">Miễn phí trong (km)</label>
                    <input type="number" value={deliveryFreeKm} onChange={(e) => setDeliveryFreeKm(e.target.value)} min={0} max={1000} placeholder="VD: 5" className="h-10 w-full rounded-lg border border-ui-border-strong px-3 text-sm outline-none transition-colors focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
                  </OperationsField>
                  <OperationsField className="space-y-1">
                    <label className="block text-xs font-medium text-text-secondary">Phí mỗi km vượt (VNĐ)</label>
                    <input type="number" value={deliveryFeePerKm} onChange={(e) => setDeliveryFeePerKm(e.target.value)} min={0} max={1000000} placeholder="VD: 10000" className="h-10 w-full rounded-lg border border-ui-border-strong px-3 text-sm outline-none transition-colors focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
                  </OperationsField>
                  <OperationsField className="space-y-1">
                    <label className="block text-xs font-medium text-text-secondary">Tối đa (km)</label>
                    <input type="number" value={deliveryMaxKm} onChange={(e) => setDeliveryMaxKm(e.target.value)} min={1} max={10000} placeholder="VD: 50" className="h-10 w-full rounded-lg border border-ui-border-strong px-3 text-sm outline-none transition-colors focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
                  </OperationsField>
                </div>
                {!isDeliveryValid() && <p className="mt-2 text-sm text-red-600">Bán kính miễn phí 0–1000 km, phí/km 0–1.000.000đ, tối đa 1–10000 km và phải ≥ bán kính miễn phí.</p>}
              </div>
              <VehicleSurchargePolicyEditor value={surchargePolicies} onChange={setSurchargePolicies} />
              {!isSurchargePoliciesValid(surchargePolicies) && <p className="text-sm text-red-600">Phụ phí cần có tên, cách tính và đơn giá lớn hơn 0.</p>}
            </div>
          )}

          {/* Step 3: Hình ảnh & Tính năng */}
          {step === 3 && (
            <div className="space-y-4">
              {features.length > 0 && (
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-text-primary">Tính năng</label>
                  <div className="flex flex-wrap gap-2">
                    {features.map((f) => (
                      <button key={f.id} type="button" onClick={() => toggleFeature(f.id)}
                        className={`rounded-full border px-4 py-1.5 text-xs font-medium transition-colors ${featureIds.includes(f.id) ? "border-brand-500 bg-brand-50 text-brand-700" : "border-ui-border text-text-secondary hover:bg-surface-base"}`}>
                        {featureIds.includes(f.id) && <CheckCircle className="mr-1 inline h-3 w-3" />}
                        {f.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-text-primary">Hình ảnh *</label>
                <div className="flex flex-wrap gap-3">
                  {imageUrls.map((url, i) => (
                    <div key={i} className={`relative h-20 w-20 overflow-hidden rounded-lg border-2 transition-colors cursor-pointer ${featuredImageIndex === i ? "border-brand-500" : "border-ui-border"}`}
                      onClick={() => setFeaturedImageIndex(i)}>
                      <img src={url} alt="" className="h-full w-full object-cover" />
                      <button type="button" onClick={(e) => { e.stopPropagation(); setImageUrls((prev) => prev.filter((_, idx) => idx !== i)); setFeaturedImageIndex((current) => current === i ? 0 : current > i ? current - 1 : current); }}
                        className="absolute top-0.5 right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-white hover:bg-red-600">
                        <X className="h-2.5 w-2.5" />
                      </button>
                      {featuredImageIndex === i && <span className="absolute bottom-0 left-0 right-0 bg-brand-600/80 py-0.5 text-center text-caption font-medium text-white">Ảnh chính</span>}
                    </div>
                  ))}
                  <label className="flex h-20 w-20 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-ui-border-strong text-text-muted hover:border-brand-400 hover:text-brand-500 transition-colors">
                    {imageUploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <><Upload className="h-5 w-5" /><span className="mt-1 text-caption">Thêm ảnh</span></>}
                    <input type="file" accept="image/*" multiple className="hidden" onChange={handleImageUpload} disabled={imageUploading} />
                  </label>
                </div>
                <p className="mt-1 text-xs text-text-muted">Nhấn vào ảnh để chọn làm ảnh chính. Nhấn X để xóa.</p>
              </div>
            </div>
          )}

          {/* Step 4: Xác nhận */}
          {step === 4 && (
            <div className="space-y-3 text-sm text-text-secondary">
              <div className="rounded-md border border-ui-border p-4 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <p><span className="text-text-muted">Loại xe:</span> {vehicleType === "Car" ? "Ô tô" : "Xe máy"}</p>
                  <p><span className="text-text-muted">Hãng:</span> {brands.find((b) => b.id === brandId)?.name || "-"}</p>
                  <p><span className="text-text-muted">Dòng:</span> {models.find((m) => m.id === modelId)?.name || "-"}</p>
                  <p><span className="text-text-muted">Năm:</span> {year}</p>
                  <p><span className="text-text-muted">Biển số OCR:</span> {licensePlate}</p>
                  {engineNumber && <p><span className="text-text-muted">Số máy OCR:</span> {engineNumber}</p>}
                  {chassisNumber && <p><span className="text-text-muted">Số khung OCR:</span> {chassisNumber}</p>}
                  <p><span className="text-text-muted">Khu vực:</span> {areas.find((a) => a.id === areaId)?.district || "-"}</p>
                  <p><span className="text-text-muted">Giá:</span> {pricingMode === "Fixed" ? `${Number(pricePerDay).toLocaleString("vi-VN")}đ/ngày` : `${Number(autoMinPrice).toLocaleString("vi-VN")} - ${Number(autoMaxPrice).toLocaleString("vi-VN")}đ`}</p>
                  <p><span className="text-text-muted">Cọc:</span> {depositPercent}%</p>
                  <p><span className="text-text-muted">Thế chấp:</span> {securityRequiresDeposit ? `${Number(securityDepositAmount).toLocaleString("vi-VN")}đ` : "Không"}</p>
                  <p><span className="text-text-muted">Phụ phí:</span> {surchargePolicies.filter((policy) => policy.isActive).length} khoản</p>
                  <p><span className="text-text-muted">Ảnh:</span> {imageUrls.length} ảnh</p>
                  <p><span className="text-text-muted">Tính năng:</span> {featureIds.length > 0 ? `${featureIds.length} mục` : "Không"}</p>
                  <p><span className="text-text-muted">Độ tin cậy:</span> 100%</p>
                  <p><span className="text-text-muted">Nhà cung cấp:</span> ADMIN_MANUAL</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-between border-t border-ui-border px-5 py-4">
          <button type="button" onClick={step === 1 ? onClose : prev}
            className="rounded-md border border-ui-border px-4 py-2 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-base">
            {step === 1 ? "Hủy" : "Quay lại"}
          </button>
          {step < 4 ? (
            <button type="button" onClick={next} disabled={!canNext()}
              className="inline-flex items-center gap-2 rounded-md bg-brand-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 disabled:opacity-50">
              Tiếp tục
            </button>
          ) : (
            <button type="button" onClick={handleSubmit} disabled={submitting || imageUploading}
              className="inline-flex items-center gap-2 rounded-md bg-brand-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 disabled:opacity-50">
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? "Đang cập nhật..." : "Cập nhật"}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
