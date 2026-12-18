import { ArrowLeft, Car, Bike, Pencil, AlertCircle, UploadCloud, MapPin, Gauge, FileText, Image as ImageIcon, CheckCircle, XCircle, Eye, Clock, CalendarOff, Plus, Trash2, Loader2, ChevronLeft, ChevronRight, BadgeInfo } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { getVehicleById, toggleVehicleStatus, uploadVehicleDocument, getBlockedDates, createBlockedDate, deleteBlockedDate, deleteVehicle } from "@/features/vehicles/services/vehicleService";
import { getVehicleAvailability } from "@/features/vehicles/services/publicVehicleService";
import type { VehicleResponse } from "@/features/vehicles/types";
import type { BlockedDateResponse } from "@/features/vehicles/services/vehicleService";
import type { BusyPeriod } from "@/features/vehicles/types";
import ActiveToggle from "@/components/common/ActiveToggle";
import VehicleAppealPanel from "@/features/violations/VehicleAppealPanel";
import ImagePreviewModal from "@/components/common/ImagePreviewModal";
import type { ImagePreviewItem } from "@/components/common/ImagePreviewModal";
import Button from "@/components/common/Button";
import { showToast } from "@/components/common/toastStore";
import { Skeleton } from "@/components/common/Skeleton";
import { getVehicleErrorMessage } from "@/features/vehicles/vehicleDisplay";
import { formatTransmission } from "@/features/vehicles/transmission";
import { formatFuelType } from "@/features/vehicles/fuel";
import VehicleVariantFacts from "@/features/vehicles/components/VehicleVariantFacts";
import VehicleLocationMap from "@/features/locations/components/VehicleLocationMap";
import VehicleSurchargeSummary from "@/features/vehicles/components/VehicleSurchargeSummary";

const MONTH_KEYS = [
  "vehicles.detail.months.m1", "vehicles.detail.months.m2", "vehicles.detail.months.m3", "vehicles.detail.months.m4",
  "vehicles.detail.months.m5", "vehicles.detail.months.m6", "vehicles.detail.months.m7", "vehicles.detail.months.m8",
  "vehicles.detail.months.m9", "vehicles.detail.months.m10", "vehicles.detail.months.m11", "vehicles.detail.months.m12",
];

const WEEKDAY_KEYS = [
  "vehicles.detail.weekdays.sun", "vehicles.detail.weekdays.mon", "vehicles.detail.weekdays.tue", "vehicles.detail.weekdays.wed",
  "vehicles.detail.weekdays.thu", "vehicles.detail.weekdays.fri", "vehicles.detail.weekdays.sat",
];

function splitAreaName(areaName: string | null) {
  if (!areaName) return { province: "-", ward: "-" };
  const [province, ...wardParts] = areaName.split(" - ");
  return {
    province: province?.trim() || "-",
    ward: wardParts.join(" - ").trim() || "-",
  };
}

function formatVnd(value: number | null | undefined, currencySuffix: string) {
  return value != null ? `${value.toLocaleString("vi-VN")}${currencySuffix}` : "-";
}

function vehicleVerificationMessage(t: (key: string) => string, message?: string | null) {
  if (!message) return null;
  const normalized = message.toLowerCase();

  if (
    normalized.includes("target machine actively refused") ||
    normalized.includes("connection refused") ||
    normalized.includes("econnrefused") ||
    normalized.includes("127.0.0.1:8001")
  ) {
    return t("vehicles.detail.verificationErrors.connection");
  }

  if (normalized.includes("timed out") || normalized.includes("timeout")) {
    return t("vehicles.detail.verificationErrors.timeout");
  }

  if (normalized.includes("ai vehicle verification returned http")) {
    return t("vehicles.detail.verificationErrors.http");
  }

  return message;
}

const statusConfig: Record<string, { labelKey: string; bg: string; text: string; dot: string }> = {
  Pending: { labelKey: "vehicles.status.pending", bg: "bg-amber-50", text: "text-amber-700", dot: "bg-amber-400" },
  Approved: { labelKey: "vehicles.status.approved", bg: "bg-emerald-50", text: "text-emerald-700", dot: "bg-emerald-400" },
  Rejected: { labelKey: "vehicles.status.rejected", bg: "bg-red-50", text: "text-red-700", dot: "bg-red-400" },
  Hidden: { labelKey: "vehicles.status.hidden", bg: "bg-surface-base", text: "text-text-muted", dot: "bg-slate-400" },
};

const docStatusConfig: Record<string, { labelKey: string; bg: string; text: string; dot: string }> = {
  Pending: { labelKey: "vehicles.detail.documents.status.pending", bg: "bg-amber-50", text: "text-amber-700", dot: "bg-amber-400" },
  Verified: { labelKey: "vehicles.detail.documents.status.verified", bg: "bg-emerald-50", text: "text-emerald-700", dot: "bg-emerald-400" },
  NeedMoreInfo: { labelKey: "vehicles.detail.documents.status.needMoreInfo", bg: "bg-orange-50", text: "text-orange-700", dot: "bg-orange-400" },
  ManualReview: { labelKey: "vehicles.detail.documents.status.manualReview", bg: "bg-blue-50", text: "text-blue-700", dot: "bg-blue-400" },
  Rejected: { labelKey: "vehicles.detail.documents.status.rejected", bg: "bg-red-50", text: "text-red-700", dot: "bg-red-400" },
  Failed: { labelKey: "vehicles.detail.documents.status.failed", bg: "bg-surface-base", text: "text-text-secondary", dot: "bg-slate-400" },
};

function OwnerVehicleDetailSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex items-center gap-3 rounded-xl border border-ui-border bg-surface-card px-4 py-3 shadow-sm">
        <Skeleton className="h-9 w-9 rounded-xl" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-5 w-52" />
          <Skeleton className="h-3 w-28" />
        </div>
        <Skeleton className="h-9 w-24 rounded-xl" />
        <Skeleton className="h-9 w-9 rounded-xl" />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          <div className="rounded-xl border border-ui-border bg-surface-card p-5 shadow-sm">
            <div className="mb-4 flex items-center gap-2">
              <Skeleton className="h-7 w-7 rounded-lg" />
              <Skeleton className="h-4 w-28" />
            </div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-4">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className={index === 5 ? "col-span-2 space-y-2" : "space-y-2"}>
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="h-4 w-full max-w-44" />
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-ui-border bg-surface-card p-5 shadow-sm">
            <div className="mb-4 flex items-center gap-2">
              <Skeleton className="h-7 w-7 rounded-lg" />
              <Skeleton className="h-4 w-24" />
            </div>
            <Skeleton className="h-4 w-full" />
            <Skeleton className="mt-2 h-4 w-3/4" />
          </div>

          <div className="rounded-xl border border-ui-border bg-surface-card p-5 shadow-sm">
            <div className="mb-4 flex items-center gap-2">
              <Skeleton className="h-7 w-7 rounded-lg" />
              <Skeleton className="h-4 w-32" />
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <Skeleton key={index} className="aspect-[4/3] rounded-xl" />
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-5">
          <div className="rounded-xl border border-ui-border bg-surface-card p-5 shadow-sm">
            <Skeleton className="mb-3 h-4 w-24" />
            <Skeleton className="h-8 w-44" />
            <div className="mt-3 flex gap-2">
              <Skeleton className="h-7 w-20 rounded-full" />
              <Skeleton className="h-7 w-16 rounded-full" />
            </div>
          </div>
          <div className="rounded-xl border border-ui-border bg-surface-card p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-2">
              <Skeleton className="h-7 w-7 rounded-lg" />
              <Skeleton className="h-4 w-28" />
            </div>
            <Skeleton className="h-7 w-32 rounded-full" />
            <div className="mt-4 grid grid-cols-2 gap-2">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-12 rounded-lg" />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function OwnerVehicleDetailPage() {
  const { t } = useTranslation("owner");
  const { id } = useParams();
  const navigate = useNavigate();
  const [vehicle, setVehicle] = useState<VehicleResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [toggling, setToggling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blockedDates, setBlockedDates] = useState<BlockedDateResponse[]>([]);
  const [blockedDatesLoading, setBlockedDatesLoading] = useState(false);
  const [busyPeriods, setBusyPeriods] = useState<BusyPeriod[]>([]);
  const [calendarError, setCalendarError] = useState(false);
  const [calendarRefresh, setCalendarRefresh] = useState(0);
  const [showAddBlocked, setShowAddBlocked] = useState(false);
  const [newDateFrom, setNewDateFrom] = useState("");
  const [newDateTo, setNewDateTo] = useState("");
  const [newReason, setNewReason] = useState("");
  const [savingBlocked, setSavingBlocked] = useState(false);
  const [documentFile, setDocumentFile] = useState<File | null>(null);
  const [documentError, setDocumentError] = useState<string | null>(null);
  const [isUploadingDocument, setIsUploadingDocument] = useState(false);
  const [previewImages, setPreviewImages] = useState<ImagePreviewItem[]>([]);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [calMonth, setCalMonth] = useState(() => new Date().getMonth());
  const [calYear, setCalYear] = useState(() => new Date().getFullYear());
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!id) return;
    setIsLoading(true);
    setError(null);
    let active = true;
    getVehicleById(Number(id))
      .then((data) => {
        if (active) setVehicle(data);
      })
      .catch(() => { if (active) setError(t("vehicles.detail.loadError")); })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [id, t]);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setBlockedDatesLoading(true); setCalendarError(false);
    void Promise.all([getBlockedDates(Number(id)), getVehicleAvailability(Number(id))]).then(([blocks, availability]) => {
      if (!active) return;
      setBlockedDates(blocks); setBusyPeriods(availability?.busyPeriods ?? []);
    }).catch(() => { if (active) setCalendarError(true); })
      .finally(() => { if (active) setBlockedDatesLoading(false); });
    return () => { active = false; };
  }, [id, calendarRefresh]);

  async function handleAddBlockedDate() {
    if (!vehicle || !newDateFrom || !newDateTo) return;
    setSavingBlocked(true);
    try {
      const result = await createBlockedDate(vehicle.id, {
        dateFrom: newDateFrom,
        dateTo: newDateTo,
        reason: newReason.trim() || null,
      });
      if (result) setBlockedDates((prev) => [result, ...prev]);
      setShowAddBlocked(false);
      setNewDateFrom("");
      setNewDateTo("");
      setNewReason("");
      showToast({ type: "success", title: t("vehicles.detail.toast.blockedTitle"), message: t("vehicles.detail.blockedDates.added") });
    } catch (err: any) {
      showToast({ type: "error", title: t("vehicles.detail.toast.error"), message: err?.response?.data?.message || t("vehicles.detail.blockedDates.addFailed") });
    } finally {
      setSavingBlocked(false);
    }
  }

  async function handleDeleteBlockedDate(blockedDateId: number) {
    try {
      await deleteBlockedDate(blockedDateId);
      setBlockedDates((prev) => prev.filter((b) => b.id !== blockedDateId));
      showToast({ type: "success", title: t("vehicles.detail.toast.deletedTitle"), message: t("vehicles.detail.blockedDates.removed") });
    } catch {
      showToast({ type: "error", title: t("vehicles.detail.toast.error"), message: t("vehicles.detail.blockedDates.removeFailed") });
    }
  }

  const handleToggleStatus = async () => {
    if (!vehicle) return;
    await toggleVehicleStatus(vehicle.id);
    const updated = await getVehicleById(vehicle.id);
    setVehicle(updated);
  };

  const handleDeleteDetail = async () => {
    if (!vehicle) return;
    setDeleting(true);
    try {
      await deleteVehicle(vehicle.id);
      showToast({ type: "success", title: t("vehicles.detail.toast.deletedTitle"), message: t("vehicles.detail.toast.vehicleDeleted") });
      navigate("/owner/vehicles");
    } catch (err: any) {
      showToast({ type: "error", title: t("vehicles.detail.toast.error"), message: err?.response?.data?.message || t("vehicles.detail.toast.vehicleDeleteFailed") });
    } finally {
      setDeleting(false);
      setShowDeleteConfirm(false);
    }
  };

  const currentDocument = vehicle?.documents.find((doc) => doc.isCurrent) ?? vehicle?.documents[0];
  const canUploadReplacementDocument = !currentDocument
    || ["NeedMoreInfo", "Rejected", "Failed"].includes(currentDocument.verificationStatus);

  const handleDocumentUpload = async () => {
    if (!vehicle || !documentFile) return;
    setIsUploadingDocument(true);
    setDocumentError(null);
    try {
      const updated = await uploadVehicleDocument(vehicle.id, documentFile);
      setVehicle(updated ?? await getVehicleById(vehicle.id));
      setDocumentFile(null);
    } catch (error) {
      setDocumentError(getVehicleErrorMessage(error));
    } finally {
      setIsUploadingDocument(false);
    }
  };

  if (isLoading) return <OwnerVehicleDetailSkeleton />;

  if (error || !vehicle) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-50">
            <AlertCircle className="h-8 w-8 text-red-400" />
          </div>
          <p className="mt-4 text-sm text-red-600">{error ?? t("vehicles.detail.notFound")}</p>
          <button type="button" onClick={() => navigate("/owner/vehicles")} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-brand-700 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-brand-800 hover:shadow-md">
            <ArrowLeft className="h-4 w-4" /> {t("vehicles.common.back")}
          </button>
        </div>
      </div>
    );
  }

  const sc = statusConfig[vehicle.status] ?? statusConfig.Pending;
  const vehicleArea = splitAreaName(vehicle.areaName);
  const displayPrice = vehicle.currentPricePerDay ?? vehicle.pricePerDay;
  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(vehicle.address)}`;
  const vehicleImages = vehicle.images.map((image, index) => ({
    url: image.imageUrl,
    label: image.isPrimary ? t("vehicles.detail.images.primary") : t("vehicles.detail.images.label", { index: index + 1 }),
  }));
  const documentImages = vehicle.documents.map((document, index) => ({
    url: document.fileUrl,
    label: document.isCurrent ? t("vehicles.detail.documents.currentLabel") : t("vehicles.detail.documents.historyLabel", { index: index + 1 }),
  }));

  function openPreview(images: ImagePreviewItem[], index = 0) {
    setPreviewImages(images);
    setPreviewIndex(index);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex items-center gap-3 rounded-xl border border-ui-border bg-surface-card px-4 py-3 shadow-sm">
        <button type="button" onClick={() => navigate("/owner/vehicles")} className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-ui-border text-text-muted transition-all hover:bg-surface-subtle hover:text-text-secondary">
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold text-text-primary truncate">{vehicle.brandName} {vehicle.modelName}</h1>
            <span className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${sc.bg} ${sc.text}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${sc.dot}`} />
              {t(sc.labelKey)}
            </span>
          </div>
          <p className="text-xs text-text-muted">{vehicle.licensePlate}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {!vehicle.isModerationHeld && (vehicle.status === "Approved" || vehicle.status === "Hidden") && (
            <ActiveToggle isActive={vehicle.status === "Approved"} itemName={vehicle.licensePlate} onToggle={handleToggleStatus} />
          )}
          <button type="button" onClick={() => navigate(`/owner/vehicles/${vehicle.id}/edit`)} className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-brand-700 text-white shadow-sm transition-all hover:bg-brand-800 hover:shadow-md" title={t("vehicles.detail.editAction")}>
            <Pencil className="h-4 w-4" />
          </button>
          {vehicle.status !== "Approved" && (
            <button type="button" onClick={() => setShowDeleteConfirm(true)} className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-ui-border text-text-muted shadow-sm transition-all hover:border-red-200 hover:bg-red-50 hover:text-red-500" title={t("vehicles.detail.deleteAction")}>
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <VehicleAppealPanel key={vehicle.id} vehicleId={vehicle.id} held={Boolean(vehicle.isModerationHeld)} />
      {vehicle.rejectionReason && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-gradient-to-r from-red-50 to-rose-50 p-4 shadow-sm">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-red-100">
            <XCircle className="h-4 w-4 text-red-500" />
          </div>
          <div>
            <p className="text-sm font-semibold text-red-800">{vehicle.isModerationHeld ? t("vehicles.detail.moderationRestricted") : t("vehicles.detail.moderationNotice")}</p>
            <p className="mt-1 text-sm text-red-600">{vehicle.rejectionReason}</p>
          </div>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          <div className="rounded-xl border border-brand-100 bg-surface-card p-5 shadow-sm ">
            <div className="flex items-center gap-2 mb-4">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-50">
                  <Car className="h-3.5 w-3.5 text-brand-600" />
                </div>
                <h2 className="text-sm font-bold text-text-primary">{t("vehicles.detail.info.title")}</h2>
              </div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-xs font-medium text-text-muted">{t("vehicles.detail.info.licensePlate")}</label>
                <p className="mt-1 font-semibold text-text-primary">{vehicle.licensePlate}</p>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-xs font-medium text-text-muted">{t("vehicles.detail.info.model")}</label>
                <p className="mt-1 font-medium text-text-primary">{vehicle.brandName} {vehicle.modelName}</p>
                {vehicle.variantName && <p className="text-xs text-text-muted">{vehicle.variantName}</p>}
              </div>
              {vehicle.vehicleType === "Car" && (
                <div>
                  <span className="block text-xs font-medium text-text-muted">{t("common:transmission.label")}</span>
                  <p className="mt-1 font-medium text-text-primary">{formatTransmission(vehicle.transmission)}</p>
                </div>
              )}
              <div>
                <span className="block text-xs font-medium text-text-muted">{t("common:fuel.label")}</span>
                <p className="mt-1 font-medium text-text-primary">{formatFuelType(vehicle.fuelType)}</p>
              </div>
              <VehicleVariantFacts vehicle={vehicle} />
              <div>
                <label className="block text-xs font-medium text-text-muted">{t("vehicles.detail.info.year")}</label>
                <p className="mt-1 font-medium text-text-primary">{vehicle.year}</p>
              </div>
              {vehicle.odometerKm != null && (
                <div>
                  <label className="flex items-center gap-1 text-xs font-medium text-text-muted"><Gauge className="h-3 w-3" /> {t("vehicles.detail.info.odometer")}</label>
                  <p className="mt-1 font-medium text-text-primary">{vehicle.odometerKm.toLocaleString("vi-VN")} km</p>
                </div>
              )}
              {vehicle.description && (
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-text-muted">{t("vehicles.detail.info.description")}</label>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-text-secondary">{vehicle.description}</p>
                </div>
              )}
              {vehicle.descriptionEn && (
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-text-muted">{t("vehicles.detail.info.descriptionEn")}</label>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-text-secondary">{vehicle.descriptionEn}</p>
                </div>
              )}
            </div>
            {vehicle.features.length > 0 && (
              <>
                <hr className="my-4 border-ui-border" />
                <div className="mb-3 flex items-center gap-2">
                  <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-surface-subtle">
                    <BadgeInfo className="h-3 w-3 text-text-muted" />
                  </div>
                  <span className="text-xs font-semibold text-text-primary">{t("vehicles.detail.info.features", { total: vehicle.features.length })}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {vehicle.features.map((f) => (
                    <span key={f.id} className="inline-flex items-center gap-1 rounded-full border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs font-medium text-brand-700">
                      <CheckCircle className="h-3 w-3" /> {f.name}
                    </span>
                  ))}
                </div>
              </>
            )}
          </div>

          <VehicleSurchargeSummary policies={vehicle.surchargePolicies} showInactive />

          <div className="rounded-xl border border-ui-border bg-surface-card p-5 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-surface-subtle">
                <MapPin className="h-3.5 w-3.5 text-text-muted" />
              </div>
              <h2 className="text-sm font-semibold text-text-primary">{t("vehicles.detail.address.title")}</h2>
            </div>
            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-2 text-text-primary">
                <MapPin className="h-4 w-4 shrink-0 text-text-muted" />
                <span>{vehicle.address}</span>
              </div>
              <div className="flex items-center gap-4 text-xs text-text-muted">
                <span>{vehicleArea.province}</span>
                {vehicleArea.ward !== "-" && <span>- {vehicleArea.ward}</span>}
                {vehicle.pricingRegionCode && <span className="rounded bg-surface-subtle px-2 py-0.5">{t("vehicles.detail.address.regionCode", { code: vehicle.pricingRegionCode })}</span>}
              </div>
              <a
                href={googleMapsUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-ui-border px-3 py-2 text-xs font-medium text-text-secondary transition-colors hover:bg-surface-base hover:text-text-primary"
              >
                <MapPin className="h-3.5 w-3.5" />
                {t("vehicles.detail.address.openMaps")}
              </a>
              {vehicle.latitude != null && vehicle.longitude != null && (
                <VehicleLocationMap
                  latitude={Number(vehicle.latitude)}
                  longitude={Number(vehicle.longitude)}
                  address={vehicle.address}
                  title={`${vehicle.brandName} ${vehicle.modelName}`}
                  googleMapsUrl={googleMapsUrl}
                  className="h-80 w-full"
                />
              )}
            </div>
          </div>

          {showAddBlocked && !calendarError && !blockedDatesLoading && (
            <div className="rounded-xl border border-ui-border bg-surface-card p-5 shadow-sm">
              <div className="flex items-center gap-2 mb-4">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-50">
                  <Plus className="h-3.5 w-3.5 text-brand-600" />
                </div>
                <h2 className="text-sm font-semibold text-text-primary">{t("vehicles.detail.blockedDates.addTitle")}</h2>
                <button type="button" onClick={() => { setShowAddBlocked(false); setNewDateFrom(""); setNewDateTo(""); setNewReason(""); }} className="ml-auto text-xs text-text-muted hover:text-text-secondary">✕</button>
              </div>
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-text-secondary">{t("vehicles.detail.blockedDates.from")}</label>
                    <input type="date" value={newDateFrom} onChange={(e) => setNewDateFrom(e.target.value)} className="w-full rounded-lg border border-ui-border-strong px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20" />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-text-secondary">{t("vehicles.detail.blockedDates.to")}</label>
                    <input type="date" value={newDateTo} onChange={(e) => setNewDateTo(e.target.value)} className="w-full rounded-lg border border-ui-border-strong px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20" />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-text-secondary">{t("vehicles.detail.blockedDates.reason")}</label>
                  <input type="text" value={newReason} onChange={(e) => setNewReason(e.target.value)} className="w-full rounded-lg border border-ui-border-strong px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20" placeholder={t("vehicles.detail.blockedDates.reasonPlaceholder")} />
                </div>
                <div className="flex gap-2">
                  <Button type="button" variant="secondary" size="sm" onClick={() => { setShowAddBlocked(false); setNewDateFrom(""); setNewDateTo(""); setNewReason(""); }}>{t("vehicles.common.cancel")}</Button>
                  <Button type="button" size="sm" onClick={handleAddBlockedDate} disabled={savingBlocked || !newDateFrom || !newDateTo}>
                    {savingBlocked ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> {t("vehicles.common.saving")}</> : t("vehicles.detail.blockedDates.confirm")}
                  </Button>
                </div>
              </div>
            </div>
          )}

          <div className="rounded-xl border border-ui-border bg-surface-card p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-surface-subtle">
                  <CalendarOff className="h-3.5 w-3.5 text-text-muted" />
                </div>
                <h2 className="text-sm font-semibold text-text-primary">{t("vehicles.detail.blockedDates.title")}</h2>
              </div>
              {!showAddBlocked && !calendarError && !blockedDatesLoading && (
                <button type="button" onClick={() => setShowAddBlocked(true)} className="inline-flex items-center gap-1 rounded-lg border border-ui-border bg-surface-card px-3 py-1.5 text-xs font-medium text-text-secondary hover:bg-surface-base">
                  <Plus className="h-3.5 w-3.5" /> {t("vehicles.detail.blockedDates.add")}
                </button>
              )}
            </div>

            {calendarError && <div role="alert" className="mb-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-800"><p>{t("vehicles.detail.blockedDates.loadError")}</p><button type="button" className="mt-2 font-semibold underline" onClick={() => setCalendarRefresh(value => value + 1)}>{t("vehicles.list.retry")}</button></div>}
            {!calendarError && !blockedDatesLoading && <div className="mb-3 rounded-lg border border-ui-border bg-surface-base p-3">
              <div className="flex items-center justify-between mb-2">
                <button type="button" onClick={() => { if (calMonth === 0) { setCalMonth(11); setCalYear((y) => y - 1); } else setCalMonth((m) => m - 1); }} className="rounded p-0.5 text-text-muted hover:bg-surface-subtle"><ChevronLeft className="h-3.5 w-3.5" /></button>
                <span className="text-xs font-semibold text-text-secondary">{t(MONTH_KEYS[calMonth])} {calYear}</span>
                <button type="button" onClick={() => { if (calMonth === 11) { setCalMonth(0); setCalYear((y) => y + 1); } else setCalMonth((m) => m + 1); }} className="rounded p-0.5 text-text-muted hover:bg-surface-subtle"><ChevronRight className="h-3.5 w-3.5" /></button>
              </div>
              <div className="grid grid-cols-7 gap-0.5 text-center">
                {WEEKDAY_KEYS.map((d) => (
                  <div key={d} className="text-caption font-medium text-text-muted py-1">{t(d)}</div>
                ))}
                {(() => {
                  const firstDay = new Date(calYear, calMonth, 1).getDay();
                  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
                  const todayStr = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
                  const blockedSet = new Set(blockedDates.flatMap((bd) => {
                    const dates: string[] = [];
                    const start = bd.startDate.slice(0, 10);
                    const end = bd.endDate.slice(0, 10);
                    let [y, m, d] = start.split("-").map(Number);
                    const endStr = end;
                    while (true) {
                      const dateStr = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
                      dates.push(dateStr);
                      if (dateStr >= endStr) break;
                      d++;
                      const daysInMonth = new Date(y, m, 0).getDate();
                      if (d > daysInMonth) { d = 1; m++; if (m > 12) { m = 1; y++; } }
                    }
                    return dates;
                  }));
                  const bookedSet = new Set(busyPeriods.filter((bp) => bp.type === "booking").flatMap((bp) => {
                    const dates: string[] = [];
                    const start = bp.startDate.slice(0, 10);
                    const end = bp.endDate.slice(0, 10);
                    let [y, m, d] = start.split("-").map(Number);
                    const endStr = end;
                    while (true) {
                      const dateStr = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
                      dates.push(dateStr);
                      if (dateStr >= endStr) break;
                      d++;
                      const daysInMonth = new Date(y, m, 0).getDate();
                      if (d > daysInMonth) { d = 1; m++; if (m > 12) { m = 1; y++; } }
                    }
                    return dates;
                  }));
                  const cells: React.ReactNode[] = [];
                  for (let i = 0; i < firstDay; i++) cells.push(<div key={`e-${i}`} />);
                  for (let d = 1; d <= daysInMonth; d++) {
                    const date = new Date(Date.UTC(calYear, calMonth, d));
                    const dateStr = date.toISOString().slice(0, 10);
                    const isBlocked = blockedSet.has(dateStr);
                    const isBooked = bookedSet.has(dateStr);
                    const isPast = dateStr < todayStr;
                    let cls = "text-text-secondary";
                    if (isBlocked) cls = "bg-red-100 text-red-700 font-semibold";
                    else if (isBooked) cls = "bg-amber-100 text-amber-700 font-semibold";
                    else if (isPast) cls = "text-slate-300";
                    cells.push(
                      <div key={d} className={`flex items-center justify-center h-6 text-caption rounded ${cls}`}>
                        {d}
                      </div>
                    );
                  }
                  return cells;
                })()}
              </div>
              <div className="flex items-center gap-4 mt-2 pt-2 border-t border-ui-border text-caption text-text-muted">
                <span className="flex items-center gap-1"><span className="inline-block h-2.5 w-2.5 rounded bg-red-100 border border-red-200" /> {t("vehicles.detail.blockedDates.legendBlocked")}</span>
                <span className="flex items-center gap-1"><span className="inline-block h-2.5 w-2.5 rounded bg-amber-100 border border-amber-200" /> {t("vehicles.detail.blockedDates.legendBooked")}</span>
                <span className="flex items-center gap-1"><span className="inline-block h-2.5 w-2.5 rounded bg-surface-subtle border border-ui-border" /> {t("vehicles.detail.blockedDates.legendAvailable")}</span>
              </div>
              <p className="mt-3 text-xs text-text-secondary">{t("vehicles.detail.blockedDates.bufferNote")}</p>
              <div className="mt-2 max-h-32 space-y-1 overflow-y-auto text-xs text-text-muted">
                {busyPeriods.filter(p => p.endAt && p.unavailableUntil).map((period, index) => <p key={index}>
                  {t("vehicles.detail.blockedDates.preparation", { from: new Date(period.endAt!).toLocaleString("vi-VN"), to: new Date(period.unavailableUntil!).toLocaleString("vi-VN") })}
                </p>)}
              </div>
            </div>}

            {blockedDatesLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : calendarError ? null : blockedDates.length === 0 ? (
              <p className="text-sm text-text-muted">{t("vehicles.detail.blockedDates.empty")}</p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {blockedDates.map((bd) => (
                  <div key={bd.id} className="relative flex items-start gap-3 rounded-lg border border-ui-border bg-surface-card p-3 pl-4 hover:border-ui-border transition-colors">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-text-primary">
                        {new Date(bd.startDate).toLocaleDateString("vi-VN")} - {new Date(bd.endDate).toLocaleDateString("vi-VN")}
                      </p>
                      {bd.reason && <p className="mt-0.5 text-xs text-text-muted">{bd.reason}</p>}
                    </div>
                    <button type="button" onClick={() => handleDeleteBlockedDate(bd.id)} className="shrink-0 rounded-lg p-1.5 text-slate-300 hover:bg-red-50 hover:text-red-500 transition-colors" title={t("vehicles.detail.blockedDates.unblock")}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {vehicle.images.length > 0 && (
            <div className="rounded-xl border border-ui-border bg-app-canvas p-5 shadow-sm">
              <div className="flex items-center gap-2 mb-4">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-surface-subtle">
                  <ImageIcon className="h-3.5 w-3.5 text-text-muted" />
                </div>
                <h2 className="text-sm font-semibold text-text-primary">{t("vehicles.detail.images.title", { total: vehicle.images.length })}</h2>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {vehicle.images.map((img, index) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => openPreview(vehicleImages, index)}
                    className={`group relative overflow-hidden rounded-xl border-2 text-left transition-all hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-brand-500 ${img.isPrimary ? "border-brand-500 ring-2 ring-brand-100" : "border-ui-border"}`}
                  >
                    <img src={img.imageUrl} alt="" className="aspect-[4/3] w-full object-cover transition duration-300 group-hover:scale-105" />
                    {img.isPrimary && <span className="absolute left-2 top-2 rounded-lg bg-brand-600 px-2 py-1 text-caption font-semibold text-white shadow-sm">{t("vehicles.detail.images.primary")}</span>}
                    <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/20">
                      <Eye className="h-6 w-6 text-white opacity-0 transition-opacity group-hover:opacity-100" />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-5 lg:sticky lg:top-5 lg:self-start">
          <div className="rounded-xl border border-ui-border bg-surface-card p-5 shadow-sm ">
            <h2 className="text-sm font-bold text-text-primary mb-3">{t("vehicles.detail.pricing.title")}</h2>
            <p className="text-2xl font-bold text-brand-700">{displayPrice.toLocaleString("vi-VN")}{t("common:currencySymbol")}<span className="text-sm font-normal text-text-muted">{t("vehicles.detail.pricing.perDay")}</span></p>
            <hr className="my-3 border-ui-border" />
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-text-muted">{t("vehicles.detail.pricing.deposit")}</span>
                <span className="font-medium text-text-secondary">{vehicle.depositPercent > 0 ? t("vehicles.common.percentOfRental", { percent: vehicle.depositPercent }) : t("vehicles.common.notRequired")}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-text-muted">{t("vehicles.detail.pricing.delivery")}</span>
                <span className="text-right font-medium text-text-secondary">
                  {vehicle.deliveryMaxRadiusKm != null || vehicle.deliveryFreeRadiusKm != null || vehicle.deliveryFeePerKm != null ? (
                    <>{t("vehicles.detail.pricing.deliveryDetail", { free: vehicle.deliveryFreeRadiusKm ?? "…", fee: (vehicle.deliveryFeePerKm ?? 0).toLocaleString("vi-VN"), max: vehicle.deliveryMaxRadiusKm ?? "…" })}</>
                  ) : (
                    t("vehicles.detail.pricing.deliveryDefault")
                  )}
                </span>
              </div>
              {vehicle.securityRequiresDeposit && (
                <div className="flex items-center justify-between">
                  <span className="text-text-muted">{t("vehicles.detail.pricing.collateral")}</span>
                  <span className="font-medium text-text-secondary">{vehicle.securityDepositAmount > 0 ? `${vehicle.securityDepositAmount.toLocaleString("vi-VN")} ${t("vehicles.common.currencyCode")}` : t("vehicles.common.notRequired")}</span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-text-muted">{t("vehicles.detail.pricing.vehicleType")}</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-surface-subtle px-2 py-0.5 text-xs font-medium text-text-secondary">
                  {vehicle.vehicleType === "Car" ? <Car className="h-3 w-3" /> : <Bike className="h-3 w-3" />}
                  {vehicle.vehicleType === "Car" ? t("vehicles.common.car") : t("vehicles.common.motorbike")}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-text-muted">{t("vehicles.detail.pricing.year")}</span>
                <span className="font-medium text-text-secondary">{vehicle.year}</span>
              </div>
            </div>
            {vehicle.pricingMode === "Auto" ? (
              <div className="mt-3 rounded-lg bg-violet-50 p-3 text-xs text-violet-800">
                <div className="font-semibold">{t("vehicles.detail.pricing.autoTitle")}</div>
                <div className="mt-1">{t("vehicles.detail.pricing.autoRange", { min: formatVnd(vehicle.autoMinPrice, t("common:currencySymbol")), max: formatVnd(vehicle.autoMaxPrice, t("common:currencySymbol")) })}</div>
                <div className="mt-1 text-violet-600">{t("vehicles.detail.pricing.autoSuggestion", { base: formatVnd(vehicle.suggestedBasePrice, t("common:currencySymbol")), min: formatVnd(vehicle.suggestedMinPrice, t("common:currencySymbol")), max: formatVnd(vehicle.suggestedMaxPrice, t("common:currencySymbol")) })}</div>
              </div>
            ) : (
              <div className="mt-3 rounded-lg bg-surface-base p-3 text-xs text-text-secondary">
                {t("vehicles.detail.pricing.fixedPrice", { price: formatVnd(vehicle.fixedPricePerDay ?? vehicle.pricePerDay, t("common:currencySymbol")) })}
              </div>
            )}
          </div>

          {currentDocument && (
            <div className="rounded-xl border border-ui-border bg-surface-card p-5 shadow-sm">
              <div className="flex items-center gap-2 mb-4">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-surface-subtle">
                  <FileText className="h-3.5 w-3.5 text-text-muted" />
                </div>
                <h2 className="text-sm font-semibold text-text-primary">{t("vehicles.detail.documents.title")}</h2>
              </div>
              <div className="flex items-center gap-2 mb-4">
                <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${(docStatusConfig[currentDocument.verificationStatus] ?? docStatusConfig.Pending).bg} ${(docStatusConfig[currentDocument.verificationStatus] ?? docStatusConfig.Pending).text}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${(docStatusConfig[currentDocument.verificationStatus] ?? docStatusConfig.Pending).dot}`} />
                  {t((docStatusConfig[currentDocument.verificationStatus] ?? docStatusConfig.Pending).labelKey)}
                </span>
                <button type="button" onClick={() => openPreview(documentImages, Math.max(0, documentImages.findIndex((image) => image.url === currentDocument.fileUrl)))} className="inline-flex items-center gap-1 rounded-lg border border-ui-border bg-surface-card px-2.5 py-1 text-xs font-medium text-text-secondary transition-colors hover:bg-surface-base">
                  <Eye className="h-3.5 w-3.5" /> {t("vehicles.detail.documents.view")}
                </button>
              </div>
              <div className="space-y-2 rounded-xl bg-surface-base p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-text-muted">{t("vehicles.detail.documents.ocrLicensePlate")}</span>
                  <span className="font-medium text-text-primary">{currentDocument.ocrLicensePlate ?? "-"}</span>
                </div>
                <hr className="border-ui-border" />
                <div className="flex items-center justify-between">
                  <span className="text-text-muted">{t("vehicles.detail.documents.brand")}</span>
                  <span className="font-medium text-text-primary">{currentDocument.ocrBrand ?? "-"}</span>
                </div>
                <hr className="border-ui-border" />
                <div className="flex items-center justify-between">
                  <span className="text-text-muted">{t("vehicles.detail.documents.model")}</span>
                  <span className="font-medium text-text-primary">{currentDocument.ocrModel ?? "-"}</span>
                </div>
                <hr className="border-ui-border" />
                <div className="flex items-center justify-between">
                  <span className="text-text-muted">{t("vehicles.detail.documents.confidence")}</span>
                  <span className="font-medium text-text-primary">{currentDocument.ocrConfidence ?? "-"}</span>
                </div>
              </div>
              {currentDocument.verificationStatus !== "Verified" && currentDocument.decisionReason && (
                <div className="mt-3 flex items-start gap-2 rounded-lg bg-red-50 p-3">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                  <p className="text-xs text-red-700">{vehicleVerificationMessage(t, currentDocument.decisionReason) ?? currentDocument.decisionReason}</p>
                </div>
              )}
            </div>
          )}

          {canUploadReplacementDocument && (
            <div className="rounded-xl border border-orange-200 bg-gradient-to-br from-orange-50 via-amber-50 to-white p-5 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-orange-100">
                  <UploadCloud className="h-5 w-5 text-orange-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <h2 className="text-sm font-semibold text-orange-900">{t("vehicles.detail.documents.reuploadTitle")}</h2>
                  <p className="mt-1 text-xs text-orange-700">
                    {t("vehicles.detail.documents.reuploadHint")}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <label className="cursor-pointer rounded-lg border border-orange-200 bg-surface-card px-3 py-2 text-xs font-medium text-orange-700 shadow-sm transition-colors hover:bg-orange-50">
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(event) => {
                          setDocumentFile(event.target.files?.[0] ?? null);
                          setDocumentError(null);
                        }}
                        className="hidden"
                      />
                      {t("vehicles.detail.documents.chooseImage")}
                    </label>
                    <button
                      type="button"
                      disabled={!documentFile || isUploadingDocument}
                      onClick={handleDocumentUpload}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-3 py-2 text-xs font-medium text-white shadow-sm transition-all hover:bg-orange-700 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <UploadCloud className="h-3.5 w-3.5" />
                      {isUploadingDocument ? t("vehicles.detail.documents.uploading") : t("vehicles.detail.documents.resubmit")}
                    </button>
                  </div>
                  {documentFile && <p className="mt-2 text-xs text-orange-700">{t("vehicles.detail.documents.selected", { name: documentFile.name })}</p>}
                  {documentError && (
                    <div className="mt-2 flex items-start gap-2 rounded-lg bg-red-50 p-2.5">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-500" />
                      <p className="text-xs text-red-700">{documentError}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {vehicle.documents.length > 1 && (
            <div className="rounded-xl border border-ui-border bg-surface-base p-4 shadow-sm">
              <div className="flex items-center gap-2 mb-3">
                <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-surface-subtle">
                  <Clock className="h-3 w-3 text-text-muted" />
                </div>
                <h2 className="text-xs font-semibold text-text-secondary">{t("vehicles.detail.documents.historyTitle")}</h2>
              </div>
              <div className="space-y-2">
                {vehicle.documents
                  .sort((a, b) => (a.isCurrent ? -1 : b.isCurrent ? 1 : 0))
                  .slice(1).map((doc, index) => {
                    const dc = docStatusConfig[doc.verificationStatus] ?? docStatusConfig.Pending;
                    return (
                      <div key={doc.id} className="flex items-center justify-between rounded-lg border border-ui-border bg-surface-card px-3 py-2">
                        <div className="flex items-center gap-2">
                          <FileText className="h-3.5 w-3.5 text-text-muted" />
                          <span className="text-xs text-text-secondary">{t("vehicles.detail.documents.attempt", { index: index + 2 })}</span>
                          <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-caption font-medium ${dc.bg} ${dc.text}`}>{t(dc.labelKey)}</span>
                        </div>
                        <button type="button" onClick={() => openPreview(documentImages, Math.max(0, documentImages.findIndex((image) => image.url === doc.fileUrl)))} className="text-xs font-medium text-brand-700 hover:text-brand-800">
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}
        </div>
      </div>

      <ImagePreviewModal
        images={previewImages}
        index={previewIndex}
        onIndexChange={setPreviewIndex}
        onClose={() => setPreviewImages([])}
      />

      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setShowDeleteConfirm(false)}>
          <div className="w-full max-w-sm rounded-xl bg-surface-card p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3 mb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-50">
                <AlertCircle className="h-5 w-5 text-red-500" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-text-primary">{t("vehicles.detail.deleteTitle")}</h3>
                <p className="text-xs text-text-muted">{t("vehicles.detail.deleteWarning")}</p>
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => setShowDeleteConfirm(false)} className="rounded-lg border border-ui-border px-4 py-2 text-sm font-medium text-text-secondary hover:bg-surface-base">{t("vehicles.common.cancel")}</button>
              <button type="button" onClick={handleDeleteDetail} disabled={deleting} className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60">
                {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                {deleting ? t("vehicles.common.deleting") : t("vehicles.common.delete")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
