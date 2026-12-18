import { createPortal } from "react-dom";
import useDialogFocus from "@/hooks/useDialogFocus";
import OperationsFilterField from "@/components/operations/OperationsFilterField";
import OperationsField from "@/components/operations/OperationsField";
import OperationsHero from "@/components/operations/OperationsHero";
import { formatTransmission } from "@/features/vehicles/transmission";
import { formatFuelType } from "@/features/vehicles/fuel";
import VehicleVariantFacts from "@/features/vehicles/components/VehicleVariantFacts";
import { getVehicleVariantFacts } from "@/features/vehicles/variantSpecifications";
import { ArrowLeft, BarChart3, Car, Check, ChevronDown, ClipboardList, Eye, FileBadge, FileText, FlaskConical, Gauge, Image as ImageIcon, MapPin, RefreshCw, Search, ShieldAlert, SlidersHorizontal, X, CheckCircle, AlertCircle, Clock, XCircle } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from "react";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import ImagePreviewModal from "@/components/common/ImagePreviewModal";
import DocumentImage from "@/components/common/DocumentImage";
import type { ImagePreviewItem } from "@/components/common/ImagePreviewModal";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Modal from "@/components/common/Modal";
import { getApiErrorMessage } from "@/services/apiClient";
import { Skeleton } from "@/components/common/Skeleton";
import { showToast } from "@/components/common/toastStore";
import useClickOutside from "@/hooks/useClickOutside";
import {
  approveVehicleDocument,
  approveVehicleListing,
  getAdminVehicleModerationOverview,
  getCatalogBrands,
  getCatalogModels,
  getModerationVehicleById,
  getModerationVehicles,
  getStaffVehicleModerationOverview,
  rejectVehicleDocument,
  rejectVehicleListing,
  requestVehicleDocumentMoreInfo,
  testVehicleDocumentOcr,
  testVehicleRegistrationOcrUpload,
  type VehicleDocumentOcrTestResult,
} from "@/features/vehicles/services/vehicleService";
import { reindexVehicle, reindexVehicles } from "@/features/vehicles/services/vehicleEmbeddingService";
import TestOcrModal from "@/components/verification/TestOcrModal";
import type { CatalogBrand, CatalogModel, VehicleModerationChartPoint, VehicleModerationDetailResponse, VehicleModerationListItem, VehicleModerationOverviewResponse } from "@/features/vehicles/types";

type Role = "staff" | "admin";
type ModerationMode = "documents" | "listings";

function getModePath(role: Role, mode?: ModerationMode) {
  if (mode === "documents") return `/${role}/vehicle-documents`;
  if (mode === "listings") return `/${role}/vehicle-listings`;
  return `/${role}/vehicles`;
}

function getModeDefaults(mode: ModerationMode | undefined, t: TFunction) {
  if (mode === "documents") {
    return {
      title: t("vehicle.mode.documents.title"),
      description: t("vehicle.mode.documents.description"),
      status: "",
      documentStatus: "",
    };
  }

  if (mode === "listings") {
    return {
      title: t("vehicle.mode.listings.title"),
      description: t("vehicle.mode.listings.description"),
      status: "",
      documentStatus: "",
    };
  }

  return {
    title: t("vehicle.mode.all.title"),
    description: t("vehicle.mode.all.description"),
    status: "",
    documentStatus: "",
  };
}

const modeTheme = {
  documents: { gradient: "from-blue-50 to-white", border: "border-blue-200", icon: FileBadge, iconBg: "bg-blue-100", iconColor: "text-blue-600" },
  listings: { gradient: "from-orange-50 to-white", border: "border-orange-200", icon: ClipboardList, iconBg: "bg-orange-100", iconColor: "text-orange-600" },
  undefined: { gradient: "from-white to-slate-50/50", border: "border-ui-border", icon: Car, iconBg: "bg-surface-subtle", iconColor: "text-text-muted" },
};

function stageCfg(t: TFunction): Record<string, { label: string; bg: string; text: string; dot: string }> {
  return {
    Documents: { label: t("vehicle.stage.documents"), bg: "bg-blue-50", text: "text-blue-700", dot: "bg-blue-400" },
    Listings: { label: t("vehicle.stage.listings"), bg: "bg-orange-50", text: "text-orange-700", dot: "bg-orange-400" },
    Approved: { label: t("vehicle.stage.approved"), bg: "bg-emerald-50", text: "text-emerald-700", dot: "bg-emerald-400" },
    Rejected: { label: t("vehicle.stage.rejected"), bg: "bg-red-50", text: "text-red-700", dot: "bg-red-400" },
  };
}

function getVehicleStage(item: VehicleModerationListItem) {
  if (item.status === "Approved") return "Approved";
  if (item.status === "Rejected") return "Rejected";
  if (item.documentStatus === "Verified") return "Listings";
  return "Documents";
}

function vehicleStatusCfg(t: TFunction): Record<string, { label: string; bg: string; text: string; dot: string }> {
  return {
    Pending: { label: t("vehicle.status.pending"), bg: "bg-amber-50", text: "text-amber-700", dot: "bg-amber-400" },
    Approved: { label: t("vehicle.status.approved"), bg: "bg-emerald-50", text: "text-emerald-700", dot: "bg-emerald-400" },
    Rejected: { label: t("vehicle.status.rejected"), bg: "bg-red-50", text: "text-red-700", dot: "bg-red-400" },
    Hidden: { label: t("vehicle.status.hidden"), bg: "bg-surface-base", text: "text-text-muted", dot: "bg-slate-400" },
  };
}

function docStatusCfg(t: TFunction): Record<string, { label: string; bg: string; text: string; dot: string }> {
  return {
    Pending: { label: t("vehicle.doc.pending"), bg: "bg-amber-50", text: "text-amber-700", dot: "bg-amber-400" },
    Verified: { label: t("vehicle.doc.verified"), bg: "bg-emerald-50", text: "text-emerald-700", dot: "bg-emerald-400" },
    NeedMoreInfo: { label: t("vehicle.doc.needMoreInfo"), bg: "bg-orange-50", text: "text-orange-700", dot: "bg-orange-400" },
    ManualReview: { label: t("vehicle.doc.manualReview"), bg: "bg-blue-50", text: "text-blue-700", dot: "bg-blue-400" },
    Rejected: { label: t("vehicle.doc.rejected"), bg: "bg-red-50", text: "text-red-700", dot: "bg-red-400" },
    Failed: { label: t("vehicle.doc.failed"), bg: "bg-surface-base", text: "text-text-secondary", dot: "bg-slate-400" },
  };
}

function recommendationLabels(t: TFunction): Record<string, string> {
  return {
    Pass: t("vehicle.recommendation.pass"),
    NeedMoreInfo: t("vehicle.recommendation.needMoreInfo"),
    ManualReview: t("vehicle.recommendation.manualReview"),
    Reject: t("vehicle.recommendation.reject"),
  };
}

function flagLabels(t: TFunction): Record<string, string> {
  return {
    IMAGE_TOO_BLURRY: t("vehicle.flag.IMAGE_TOO_BLURRY"),
    IMAGE_TOO_SMALL: t("vehicle.flag.IMAGE_TOO_SMALL"),
    DOCUMENT_NOT_READABLE: t("vehicle.flag.DOCUMENT_NOT_READABLE"),
    NO_TEXT_DETECTED: t("vehicle.flag.NO_TEXT_DETECTED"),
    OCR_ENGINE_UNAVAILABLE: t("vehicle.flag.OCR_ENGINE_UNAVAILABLE"),
    OCR_PROCESSING_FAILED: t("vehicle.flag.OCR_PROCESSING_FAILED"),
    LOW_OCR_CONFIDENCE: t("vehicle.flag.LOW_OCR_CONFIDENCE"),
    LICENSE_PLATE_NOT_FOUND: t("vehicle.flag.LICENSE_PLATE_NOT_FOUND"),
    LICENSE_PLATE_MISMATCH_CLEAR: t("vehicle.flag.LICENSE_PLATE_MISMATCH_CLEAR"),
    BRAND_NOT_FOUND: t("vehicle.flag.BRAND_NOT_FOUND"),
    BRAND_MISMATCH_CLEAR: t("vehicle.flag.BRAND_MISMATCH_CLEAR"),
    MODEL_NOT_FOUND: t("vehicle.flag.MODEL_NOT_FOUND"),
    MODEL_MISMATCH_CLEAR: t("vehicle.flag.MODEL_MISMATCH_CLEAR"),
    VEHICLE_TYPE_UNCERTAIN: t("vehicle.flag.VEHICLE_TYPE_UNCERTAIN"),
    VEHICLE_TYPE_MISMATCH_SIGNAL: t("vehicle.flag.VEHICLE_TYPE_MISMATCH_SIGNAL"),
  };
}

function visibleLogFlags(recommendation?: string | null, flags: string[] = []) {
  if (recommendation === "Pass") return [];
  return flags;
}

function vehicleVerificationMessage(message: string | null | undefined, t: TFunction) {
  if (!message) return null;
  const normalized = message.toLowerCase();

  if (
    normalized.includes("target machine actively refused") ||
    normalized.includes("connection refused") ||
    normalized.includes("econnrefused") ||
    normalized.includes("127.0.0.1:8001")
  ) {
    return t("vehicle.verify.connection");
  }

  if (normalized.includes("timed out") || normalized.includes("timeout")) {
    return t("vehicle.verify.timeout");
  }

  if (normalized.includes("ai vehicle verification returned http")) {
    return t("vehicle.verify.httpError");
  }

  return message;
}

function splitAreaName(areaName: string | null) {
  if (!areaName) return { province: "-", ward: "-" };
  const [province, ...wardParts] = areaName.split(" - ");
  return {
    province: province?.trim() || "-",
    ward: wardParts.join(" - ").trim() || "-",
  };
}

function logText(recommendation: string | null | undefined, flags: string[], message: string | null | undefined, errorMessage: string | null | undefined, t: TFunction) {
  const translatedFlags = visibleLogFlags(recommendation, flags).map((flag) => flagLabels(t)[flag] ?? flag);
  if (translatedFlags.length > 0) return translatedFlags.join(", ");
  if (errorMessage) return vehicleVerificationMessage(errorMessage, t) ?? errorMessage;
  if (recommendation === "Pass") return t("vehicle.log.pass");
  return vehicleVerificationMessage(message, t) ?? "-";
}

function manualLogTitle(action: string | null | undefined, t: TFunction) {
  if (action === "Approve") return t("vehicle.log.manualApprove");
  if (action === "Reject") return t("vehicle.log.manualReject");
  if (action === "RequestMoreInfo") return t("vehicle.log.manualRequestMoreInfo");
  return t("vehicle.log.manualDefault");
}

function statusLabel(label: string, t: TFunction) {
  return vehicleStatusCfg(t)[label]?.label ?? docStatusCfg(t)[label]?.label ?? (label === "Car" ? t("vehicle.type.car") : label === "Motorbike" ? t("vehicle.type.motorbike") : label);
}

function chartColor(index: number) {
  return ["bg-brand-500", "bg-emerald-500", "bg-amber-500", "bg-blue-500", "bg-red-500", "bg-slate-500"][index % 6];
}

function compactNumber(value: number) {
  return value.toLocaleString("vi-VN");
}

function vehicleTypeOptions(t: TFunction) {
  return [
    { value: "", label: t("vehicle.filter.all") },
    { value: "Car", label: t("vehicle.type.car") },
    { value: "Motorbike", label: t("vehicle.type.motorbike") },
  ];
}

function fuelTypeOptions(t: TFunction) {
  return [
    { value: "", label: t("vehicle.filter.all") },
    { value: "Gasoline", label: t("vehicle.filter.fuelGasoline") },
    { value: "Diesel", label: t("vehicle.filter.fuelDiesel") },
    { value: "Electric", label: t("vehicle.filter.fuelElectric") },
    { value: "Hybrid", label: t("vehicle.filter.fuelHybrid") },
  ];
}

function seatCountOptions(t: TFunction) {
  return [
    { value: "", label: t("vehicle.filter.all") },
    ...[2, 4, 5, 7, 8, 9, 16, 29, 30].map((value) => ({ value: String(value), label: t("vehicle.filter.seats", { count: value }) })),
  ];
}

function transmissionOptions(t: TFunction) {
  return [
    { value: "", label: t("vehicle.filter.all") },
    { value: "Automatic", label: t("vehicle.filter.transmissionAutomatic") },
    { value: "Manual", label: t("vehicle.filter.transmissionManual") },
  ];
}

function FilterDropdown({ value, label, options, onChange }: { value: string; label: string; options: { value: string; label: string }[]; onChange: (v: string) => void }) {
  const { t } = useTranslation("moderation");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useClickOutside(ref, () => setOpen(false));
  const current = options.find((option) => option.value === value);

  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen((prev) => !prev)} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-ui-border-strong bg-surface-card px-2.5 text-sm text-text-secondary transition-colors hover:bg-surface-base">
        <span className="text-xs text-text-muted">{label}:</span>
        <span className="font-medium">{current?.label ?? t("vehicle.filter.all")}</span>
        <ChevronDown className={`h-3.5 w-3.5 text-text-muted transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="ops-card dropdown-scrollbar absolute left-0 top-full z-20 mt-1 max-h-72 w-56 overflow-auto rounded-md border border-ui-border bg-surface-card py-1 shadow-lg">
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => {
                onChange(option.value);
                setOpen(false);
              }}
              className={`flex w-full items-center px-3 py-1.5 text-left text-sm transition-colors ${option.value === value ? "bg-brand-100 font-medium text-brand-700" : "text-text-secondary hover:bg-brand-50 hover:text-brand-700"}`}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const REJECT_QUICK_FIELDS = ["cavet", "images", "description", "location", "year", "features"] as const;

function RejectFieldChips({
  value,
  onChange,
  t,
}: {
  value: string;
  onChange: (next: string) => void;
  t: (key: string) => string;
}) {
  const prefix = t("vehicle.reject.quickPrefix");
  const options = REJECT_QUICK_FIELDS.map((key) => ({ key, label: t(`vehicle.reject.field.${key}`) }));
  const firstLine = value.split("\n")[0] ?? "";
  const hasPrefix = firstLine.startsWith(prefix);
  const selectedLabels = hasPrefix
    ? firstLine
        .slice(prefix.length)
        .replace(/\.$/, "")
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean)
    : [];
  const restNote = hasPrefix ? value.split("\n").slice(1).join("\n").trimStart() : value.trim();

  function toggle(label: string) {
    const exists = selectedLabels.includes(label);
    const nextSelected = exists
      ? selectedLabels.filter((item) => item !== label)
      : [...selectedLabels, label];
    if (nextSelected.length === 0) {
      onChange(restNote);
      return;
    }
    const header = `${prefix} ${nextSelected.join(", ")}.`;
    onChange(restNote ? `${header}\n${restNote}` : header);
  }

  return (
    <div className="space-y-1.5">
      <p className="text-xs font-medium text-text-muted">{t("vehicle.reject.quickFieldsLabel")}</p>
      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => {
          const active = selectedLabels.includes(opt.label);
          return (
            <button
              key={opt.key}
              type="button"
              onClick={() => toggle(opt.label)}
              className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                active
                  ? "border-red-500 bg-red-50 text-red-700"
                  : "border-ui-border-strong bg-surface-card text-text-secondary hover:border-red-300 hover:text-red-600"
              }`}
            >
              {active ? `✓ ${opt.label}` : `+ ${opt.label}`}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function VehicleModerationPage({ role, mode }: { role: Role; mode?: ModerationMode }) {
  const { id } = useParams();
  return id ? <VehicleModerationDetail role={role} mode={mode} id={Number(id)} /> : <VehicleModerationList role={role} mode={mode} />;
}

function VehicleModerationDetailSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex min-w-0 flex-wrap items-center gap-3 rounded-xl border border-ui-border bg-gradient-to-r from-white to-slate-50/50 p-4 shadow-sm">
        <Skeleton className="h-9 w-9 rounded-xl" />
        <div className="min-w-0 flex-1 basis-40 space-y-2">
          <Skeleton className="h-5 w-56 max-w-full" />
          <Skeleton className="h-4 w-28" />
        </div>
        <Skeleton className="h-8 w-24 rounded-full" />
        <Skeleton className="h-10 w-28 rounded-xl" />
        <Skeleton className="h-10 w-28 rounded-xl" />
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-5">
          <div className="ops-card rounded-xl border border-ui-border bg-surface-card shadow-sm">
            <div className="flex items-center gap-2 border-b border-ui-border px-5 py-3.5">
              <Skeleton className="h-7 w-7 rounded-lg" />
              <Skeleton className="h-4 w-28" />
            </div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-4 p-5">
              {Array.from({ length: 8 }).map((_, index) => (
                <div key={index} className={index === 6 ? "col-span-2 space-y-2" : "space-y-2"}>
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="h-4 w-full max-w-44" />
                </div>
              ))}
            </div>
          </div>

          <div className="ops-card rounded-xl border border-ui-border bg-surface-card p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <Skeleton className="h-7 w-7 rounded-lg" />
              <Skeleton className="h-4 w-24" />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <Skeleton key={index} className="aspect-[4/3] rounded-xl" />
              ))}
            </div>
          </div>
        </div>

        <div className="min-w-0 space-y-5">
          <div className="ops-card rounded-xl border border-ui-border bg-surface-card shadow-sm">
            <div className="flex items-center justify-between gap-3 border-b border-ui-border px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Skeleton className="h-7 w-7 rounded-lg" />
                <Skeleton className="h-4 w-24" />
              </div>
              <Skeleton className="h-8 w-20 rounded-lg" />
            </div>
            <div className="space-y-4 p-5">
              <div className="flex gap-2">
                <Skeleton className="h-7 w-28 rounded-full" />
                <Skeleton className="h-7 w-24 rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-3 rounded-xl bg-surface-base p-4">
                {Array.from({ length: 4 }).map((_, index) => (
                  <Skeleton key={index} className="h-12 rounded-lg" />
                ))}
              </div>
              <Skeleton className="h-14 w-full rounded-lg" />
              <div className="flex gap-2">
                <Skeleton className="h-9 w-24 rounded-lg" />
                <Skeleton className="h-9 w-20 rounded-lg" />
                <Skeleton className="h-9 w-20 rounded-lg" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function OverviewMetricCard({ label, value, tone, icon: Icon }: { label: string; value: number; tone: string; icon: ComponentType<{ className?: string }> }) {
  return (
    <div className="ops-card rounded-xl border border-ui-border bg-surface-card p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-text-muted">{label}</p>
          <p className="mt-2 text-2xl font-bold text-text-primary">{compactNumber(value)}</p>
        </div>
        <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${tone}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}

function InfoRow({ label, value, mono = false }: { label: string; value: ReactNode; mono?: boolean }) {
  return (
    <div className="rounded-lg border border-ui-border bg-surface-base px-3 py-2.5">
      <p className="text-xs font-medium text-text-muted">{label}</p>
      <p className={`mt-1 text-sm font-semibold text-text-primary ${mono ? "font-mono" : ""}`}>{value || "-"}</p>
    </div>
  );
}

function CavetReviewModal({
  vehicle,
  document,
  onClose,
}: {
  vehicle: VehicleModerationDetailResponse;
  document: VehicleModerationDetailResponse["documents"][number];
  onClose: () => void;
}) {
  const { t } = useTranslation("moderation");
  const cavetRef = useDialogFocus(true, onClose);
  const vehicleTypeLabel = vehicle.vehicleType === "Car" ? t("vehicle.type.car") : vehicle.vehicleType === "Motorbike" ? t("vehicle.type.motorbike") : vehicle.vehicleType;
  const documentStatus = docStatusCfg(t)[document.verificationStatus] ?? docStatusCfg(t).Pending;

  return (
    createPortal(<div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 p-4" onClick={onClose}>
      <div ref={cavetRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t("vehicle.cavet.title")} className="ops-dialog flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl bg-surface-card shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-center justify-between gap-3 border-b border-ui-border px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold text-text-primary">{t("vehicle.cavet.title")}</h2>
            <p className="mt-0.5 text-sm text-text-muted">{vehicle.brandName} {vehicle.modelName} - {vehicle.licensePlate}</p>
          </div>
          <button type="button" aria-label={t("vehicle.cavet.closeAria")} onClick={onClose} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-subtle hover:text-text-secondary">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid min-h-0 flex-1 overflow-hidden lg:grid-cols-[minmax(0,1.35fr)_380px]">
          <div className="min-h-[320px] overflow-auto bg-slate-950 p-4">
            <div className="flex min-h-full items-center justify-center">
              <DocumentImage src={document.fileUrl} alt={t("vehicle.cavet.imageAlt")} className="max-h-[76vh] max-w-full rounded-lg object-contain shadow-xl" />
            </div>
          </div>

          <div className="overflow-y-auto border-t border-ui-border p-5 lg:border-l lg:border-t-0">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${documentStatus.bg} ${documentStatus.text}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${documentStatus.dot}`} />
                {documentStatus.label}
              </span>
              {document.isCurrent && (
                <span className="inline-flex rounded-full bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700">{t("vehicle.cavet.current")}</span>
              )}
            </div>

            <div className="space-y-5">
              <section>
                <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-text-primary">
                  <Car className="h-4 w-4 text-text-muted" /> {t("vehicle.detail.infoTitle")}
                </h3>
                <div className="grid gap-3">
                  <InfoRow label={t("vehicle.type.label")} value={vehicleTypeLabel} />
                  <InfoRow label={t("vehicle.cavet.plateFull")} value={vehicle.licensePlate} mono />
                  <InfoRow label={t("vehicle.cavet.model")} value={`${vehicle.brandName} ${vehicle.modelName}${vehicle.variantName ? ` - ${vehicle.variantName}` : ""}`} />
                  {vehicle.vehicleType === "Car" && <InfoRow label={t("common:transmission.label")} value={formatTransmission(vehicle.transmission)} />}
                  <InfoRow label={t("common:fuel.label")} value={formatFuelType(vehicle.fuelType)} />
                  {getVehicleVariantFacts(vehicle).map((fact) => (
                    <InfoRow key={fact.key} label={fact.label} value={fact.value} />
                  ))}
                </div>
              </section>

              <section>
                <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-text-primary">
                  <FileText className="h-4 w-4 text-text-muted" /> {t("vehicle.cavet.ocrTitle")}
                </h3>
                <div className="grid gap-3">
                  <InfoRow label={t("vehicle.cavet.ocrPlate")} value={document.ocrLicensePlate} mono />
                  <InfoRow label={t("vehicle.cavet.ocrBrand")} value={document.ocrBrand} />
                  <InfoRow label={t("vehicle.cavet.ocrModel")} value={document.ocrModel} />
                  <InfoRow label={t("vehicle.cavet.ocrEngine")} value={document.ocrEngineNumber} mono />
                  <InfoRow label={t("vehicle.cavet.ocrChassis")} value={document.ocrChassisNumber} mono />
                  <InfoRow label={t("vehicle.cavet.confidence")} value={document.ocrConfidence != null ? document.ocrConfidence : "-"} />
                  <InfoRow label={t("vehicle.cavet.provider")} value={document.verificationProvider} />
                  <InfoRow label={t("vehicle.cavet.processedAt")} value={document.processedAt ? new Date(document.processedAt).toLocaleString("vi-VN") : "-"} />
                </div>
              </section>

              {document.decisionReason && (
                <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                  <p className="font-medium">{t("vehicle.cavet.decisionReason")}</p>
                  <p className="mt-1">{vehicleVerificationMessage(document.decisionReason, t) ?? document.decisionReason}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>, window.document.body)
  );
}

function MiniBarChart({ title, data, onSelect }: { title: string; data: VehicleModerationChartPoint[]; onSelect?: (label: string) => void }) {
  const { t } = useTranslation("moderation");
  const total = data.reduce((sum, item) => sum + item.value, 0);

  return (
    <div className="ops-card rounded-xl border border-ui-border bg-surface-card p-4 shadow-sm">
      <div className="mb-4 flex items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-subtle">
          <BarChart3 className="h-4 w-4 text-text-muted" />
        </div>
        <h2 className="text-sm font-semibold text-text-primary">{title}</h2>
      </div>
      <div className="space-y-3">
        {data.map((item, index) => {
          const percent = total > 0 ? Math.max(6, Math.round((item.value / total) * 100)) : 0;
          return (
            <button key={item.label} type="button" onClick={() => onSelect?.(item.label)} className="block w-full space-y-1.5 rounded-lg text-left transition-colors hover:bg-surface-base">
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="font-medium text-text-secondary">{statusLabel(item.label, t)}</span>
                <span className="font-semibold text-text-primary">{compactNumber(item.value)}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-surface-subtle">
                <div className={`h-full rounded-full ${chartColor(index)}`} style={{ width: `${percent}%` }} />
              </div>
            </button>
          );
        })}
        {data.length === 0 && <p className="py-6 text-center text-sm text-text-muted">{t("vehicle.chart.empty")}</p>}
      </div>
    </div>
  );
}

function AdminModerationOverview({ overview, mode, onFilterOverride, onSelectChartStatus }: { overview: VehicleModerationOverviewResponse | null; mode?: ModerationMode; onFilterOverride: () => void; onSelectChartStatus: (label: string) => void }) {
  const { t } = useTranslation("moderation");
  if (!overview) {
    return (
      <div className="grid gap-4 md:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-28 rounded-xl" />
        ))}
      </div>
    );
  }

  const documentWorkload = overview.pendingDocuments + overview.manualReviewDocuments + overview.needMoreInfoDocuments + overview.failedDocuments;
  const listingWorkload = overview.pendingListings;
  const isDocuments = mode === "documents";
  const isListings = mode === "listings";

  return (
    <div className="space-y-4">
      {isDocuments ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <OverviewMetricCard label={t("vehicle.overview.docsPending")} value={documentWorkload} tone="bg-amber-50 text-amber-600" icon={FileText} />
          <OverviewMetricCard label={t("vehicle.overview.verified")} value={overview.verifiedDocuments} tone="bg-emerald-50 text-emerald-600" icon={CheckCircle} />
          <OverviewMetricCard label={t("vehicle.overview.needsReview")} value={overview.manualReviewDocuments} tone="bg-blue-50 text-blue-600" icon={AlertCircle} />
          <OverviewMetricCard label={t("vehicle.overview.rejectedOrFailed")} value={overview.rejectedDocuments + overview.failedDocuments} tone="bg-red-50 text-red-600" icon={XCircle} />
        </div>
      ) : isListings ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <OverviewMetricCard label={t("vehicle.overview.listingsPending")} value={listingWorkload} tone="bg-blue-50 text-blue-600" icon={Clock} />
          <OverviewMetricCard label={t("vehicle.overview.approved")} value={overview.approvedListings} tone="bg-emerald-50 text-emerald-600" icon={CheckCircle} />
          <OverviewMetricCard label={t("vehicle.overview.rejected")} value={overview.rejectedListings} tone="bg-red-50 text-red-600" icon={XCircle} />
          <OverviewMetricCard label={t("vehicle.overview.needsIntervention")} value={overview.overrideCandidates} tone="bg-red-50 text-red-600" icon={ShieldAlert} />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <OverviewMetricCard label={t("vehicle.overview.totalVehicles")} value={overview.totalVehicles} tone="bg-surface-subtle text-text-secondary" icon={Gauge} />
          <OverviewMetricCard label={t("vehicle.overview.docsPending")} value={documentWorkload} tone="bg-amber-50 text-amber-600" icon={FileText} />
          <OverviewMetricCard label={t("vehicle.overview.listingsPending")} value={listingWorkload} tone="bg-blue-50 text-blue-600" icon={Clock} />
          <OverviewMetricCard label={t("vehicle.overview.needsIntervention")} value={overview.overrideCandidates} tone="bg-red-50 text-red-600" icon={ShieldAlert} />
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <MiniBarChart title={isDocuments ? t("vehicle.overview.chartDocs") : t("vehicle.overview.chartListings")} data={isDocuments ? overview.documentStatusChart : overview.listingStatusChart} onSelect={onSelectChartStatus} />
        <div className="ops-card rounded-xl border border-ui-border bg-surface-card p-4 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50">
              <ShieldAlert className="h-4 w-4 text-red-500" />
            </div>
            <h2 className="text-sm font-semibold text-text-primary">{t("vehicle.overview.interventionTitle")}</h2>
          </div>
          <p className="text-sm leading-6 text-text-secondary">
            {t("vehicle.overview.interventionDescription")}
          </p>
          <button
            type="button"
            onClick={onFilterOverride}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700 transition-colors hover:bg-red-100"
          >
            <ShieldAlert className="h-4 w-4" />
            {t("vehicle.overview.interventionAction")}
          </button>
          <div className="mt-4 rounded-lg bg-surface-base p-3 text-xs text-text-muted">
            {isDocuments ? t("vehicle.overview.interventionHintDocs") : t("vehicle.overview.interventionHintListings")}
          </div>
        </div>
      </div>
    </div>
  );
}

function StaffModerationOverview({ overview, mode, onSelectChartStatus }: { overview: VehicleModerationOverviewResponse | null; mode?: ModerationMode; onSelectChartStatus: (label: string) => void }) {
  const { t } = useTranslation("moderation");
  if (!overview) {
    return (
      <div className="grid gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <Skeleton key={index} className="h-28 rounded-xl" />
        ))}
      </div>
    );
  }

  const documentWorkload = overview.pendingDocuments + overview.manualReviewDocuments + overview.needMoreInfoDocuments + overview.failedDocuments;
  const listingWorkload = overview.pendingListings;
  const isDocuments = mode === "documents";
  const isListings = mode === "listings";

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-3">
        {isDocuments ? (
          <>
            <OverviewMetricCard label={t("vehicle.overview.docsPending")} value={documentWorkload} tone="bg-amber-50 text-amber-600" icon={FileText} />
            <OverviewMetricCard label={t("vehicle.overview.verified")} value={overview.verifiedDocuments} tone="bg-emerald-50 text-emerald-600" icon={CheckCircle} />
            <OverviewMetricCard label={t("vehicle.overview.needsReview")} value={overview.manualReviewDocuments} tone="bg-blue-50 text-blue-600" icon={AlertCircle} />
          </>
        ) : isListings ? (
          <>
            <OverviewMetricCard label={t("vehicle.overview.listingsPending")} value={listingWorkload} tone="bg-blue-50 text-blue-600" icon={Clock} />
            <OverviewMetricCard label={t("vehicle.overview.approved")} value={overview.approvedListings} tone="bg-emerald-50 text-emerald-600" icon={CheckCircle} />
            <OverviewMetricCard label={t("vehicle.overview.rejected")} value={overview.rejectedListings} tone="bg-red-50 text-red-600" icon={XCircle} />
          </>
        ) : (
          <>
            <OverviewMetricCard label={t("vehicle.overview.docsPending")} value={documentWorkload} tone="bg-amber-50 text-amber-600" icon={FileText} />
            <OverviewMetricCard label={t("vehicle.overview.listingsPending")} value={listingWorkload} tone="bg-blue-50 text-blue-600" icon={Clock} />
            <OverviewMetricCard label={t("vehicle.overview.verified")} value={overview.verifiedDocuments} tone="bg-emerald-50 text-emerald-600" icon={CheckCircle} />
          </>
        )}
      </div>
      <MiniBarChart
        title={isDocuments ? t("vehicle.overview.chartDocs") : t("vehicle.overview.chartListings")}
        data={isDocuments ? overview.documentStatusChart : overview.listingStatusChart}
        onSelect={onSelectChartStatus}
      />
    </div>
  );
}

function VehicleModerationList({ role, mode }: { role: Role; mode?: ModerationMode }) {
  const { t } = useTranslation("moderation");
  const navigate = useNavigate();
  const location = useLocation();
  const defaults = getModeDefaults(mode, t);
  const query = new URLSearchParams(location.search);
  const requestedStatus = query.get("status") ?? "";
  const requestedType = query.get("vehicleType") ?? "";
  const initialStatus = mode === "listings" && ["Pending", "Approved", "Rejected", "Hidden"].includes(requestedStatus) ? requestedStatus : defaults.status;
  const initialType = mode === "listings" && ["Car", "Motorbike"].includes(requestedType) ? requestedType : "";
  const [items, setItems] = useState<VehicleModerationListItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [selectedVehicleIds, setSelectedVehicleIds] = useState<number[]>([]);
  const [reindexingId, setReindexingId] = useState<number | null>(null);
  const [bulkReindexing, setBulkReindexing] = useState(false);
  const [bulkProgress, setBulkProgress] = useState("");
  const [keyword, setKeyword] = useState("");
  const [status, setStatus] = useState(initialStatus);
  const [documentStatus, setDocumentStatus] = useState(defaults.documentStatus);
  const [vehicleType, setVehicleType] = useState(initialType);
  const [brandId, setBrandId] = useState("");
  const [modelId, setModelId] = useState("");
  const [fuelType, setFuelType] = useState("");
  const [seatCount, setSeatCount] = useState("");
  const [transmission, setTransmission] = useState("");
  const [quickFilter, setQuickFilter] = useState("");
  const [brands, setBrands] = useState<CatalogBrand[]>([]);
  const [models, setModels] = useState<CatalogModel[]>([]);
  const [showFilters, setShowFilters] = useState(true);
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<VehicleModerationOverviewResponse | null>(null);
  const [loadError, setLoadError] = useState("");
  const [overviewError, setOverviewError] = useState("");
  const [retryKey, setRetryKey] = useState(0);
  const [rejectModal, setRejectModal] = useState<{ id: number; name: string } | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [isRejecting, setIsRejecting] = useState(false);
  const [ocrUploadOpen, setOcrUploadOpen] = useState(false);

  useEffect(() => {
    setStatus(initialStatus);
    setDocumentStatus(defaults.documentStatus);
    setVehicleType(initialType);
    setQuickFilter("");
  }, [mode, initialStatus, initialType, defaults.documentStatus]);

  useEffect(() => {
    setPage(1);
    setSelectedVehicleIds([]);
  }, [role, mode, keyword, status, documentStatus, vehicleType, brandId, modelId, fuelType, seatCount, transmission]);

  useEffect(() => {
    getCatalogBrands(vehicleType || undefined)
      .then((data) => {
        setBrands(data);
        setBrandId((current) => (current && data.some((brand) => String(brand.id) === current) ? current : ""));
      })
      .catch(() => setBrands([]));
  }, [vehicleType]);

  useEffect(() => {
    if (!brandId) {
      setModels([]);
      setModelId("");
      return;
    }

    getCatalogModels(Number(brandId))
      .then((data) => {
        setModels(data);
        setModelId((current) => (current && data.some((modelItem) => String(modelItem.id) === current) ? current : ""));
      })
      .catch(() => setModels([]));
  }, [brandId]);

  const listParams = useMemo(() => ({
    keyword,
    status,
    documentStatus,
    vehicleType: vehicleType || undefined,
    brandId: brandId || undefined,
    modelId: modelId || undefined,
    fuelType: fuelType || undefined,
    seatCount: seatCount || undefined,
    transmission: transmission || undefined,
    page,
    pageSize: 20,
  }), [keyword, status, documentStatus, vehicleType, brandId, modelId, fuelType, seatCount, transmission, page]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError("");
    getModerationVehicles(role, listParams)
      .then((data) => {
        if (cancelled) return;
        setItems(data.items);
        setTotalCount(data.totalCount);
      })
      .catch((error) => { if (!cancelled) setLoadError(getApiErrorMessage(error, t("vehicle.list.loadError"))); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [role, listParams, retryKey]);

  useEffect(() => {
    let cancelled = false;
    setOverviewError("");
    const fail = (error: unknown) => { if (!cancelled) setOverviewError(getApiErrorMessage(error, t("vehicle.list.overviewError"))); };
    const done = (data: VehicleModerationOverviewResponse | null) => { if (!cancelled) setOverview(data ?? null); };
    if (role === "admin") {
      getAdminVehicleModerationOverview().then(done).catch(fail);
    } else if (role === "staff") {
      getStaffVehicleModerationOverview().then(done).catch(fail);
    }
    return () => { cancelled = true; };
  }, [role, retryKey]);

  async function reloadOverview() {
    if (role === "admin") {
      const data = await getAdminVehicleModerationOverview();
      setOverview(data ?? null);
    } else if (role === "staff") {
      const data = await getStaffVehicleModerationOverview();
      setOverview(data ?? null);
    }
  }

  function handleFilterOverride() {
    setQuickFilter("override");
    if (mode === "documents") {
      setStatus("");
      setDocumentStatus("Pending,ManualReview,NeedMoreInfo,Failed,Rejected");
      return;
    }

    setStatus("Pending");
    setDocumentStatus("");
  }

  function handleSelectChartStatus(label: string) {
    setQuickFilter("");
    if (mode === "documents") {
      setStatus("");
      setDocumentStatus(label);
      return;
    }

    setStatus(label);
    setDocumentStatus("");
  }

  async function handleApprove(vehicleId: number) {
    await approveVehicleListing(role, vehicleId);
    const data = await getModerationVehicles(role, listParams);
    setItems(data.items);
    setTotalCount(data.totalCount);
    await reloadOverview();
  }

  async function handleReject() {
    if (!rejectModal || !rejectReason.trim()) return;
    setIsRejecting(true);
    try {
      await rejectVehicleListing(role, rejectModal.id, rejectReason.trim());
      setRejectModal(null);
      setRejectReason("");
      const data = await getModerationVehicles(role, listParams);
      setItems(data.items);
      setTotalCount(data.totalCount);
      await reloadOverview();
    } finally {
      setIsRejecting(false);
    }
  }

  const canManageEmbedding = role === "admin" && mode === "listings";
  const reindexBusy = reindexingId !== null || bulkReindexing;
  const visibleApprovedIds = items.filter((item) => item.status === "Approved").map((item) => item.id);
  const allVisibleSelected = visibleApprovedIds.length > 0 && visibleApprovedIds.every((id) => selectedVehicleIds.includes(id));
  const totalPages = Math.max(1, Math.ceil(totalCount / listParams.pageSize));

  function toggleVehicleSelection(vehicleId: number) {
    setSelectedVehicleIds((current) => current.includes(vehicleId)
      ? current.filter((id) => id !== vehicleId)
      : [...current, vehicleId]);
  }

  function toggleVisibleSelection() {
    setSelectedVehicleIds((current) => allVisibleSelected
      ? current.filter((id) => !visibleApprovedIds.includes(id))
      : [...new Set([...current, ...visibleApprovedIds])]);
  }

  async function handleReindexOne(vehicleId: number) {
    if (reindexBusy) return;
    setReindexingId(vehicleId);
    try {
      const result = await reindexVehicle(vehicleId);
      showToast(result.ok
        ? { type: "success", title: t("vehicle.reindex.updatedTitle"), message: t("vehicle.reindex.updatedOne", { id: vehicleId }) }
        : { type: "error", title: t("vehicle.reindex.failedTitle"), message: result.message || t("vehicle.reindex.notIndexedOne", { id: vehicleId }) });
    } catch {
      showToast({ type: "error", title: t("vehicle.reindex.failedTitle"), message: t("vehicle.reindex.failedOne", { id: vehicleId }) });
    } finally {
      setReindexingId(null);
    }
  }

  async function handleReindexSelected() {
    if (reindexBusy || selectedVehicleIds.length === 0) return;
    const ids = [...selectedVehicleIds];
    const failedIds: number[] = [];
    let indexed = 0;
    setBulkReindexing(true);
    try {
      for (let start = 0; start < ids.length; start += 5) {
        const chunk = ids.slice(start, start + 5);
        setBulkProgress(t("vehicle.reindex.progress", { done: Math.min(start + chunk.length, ids.length), total: ids.length }));
        try {
          const result = await reindexVehicles(chunk);
          const successfulIds = new Set(result.items.filter((item) => item.ok).map((item) => item.vehicle_id));
          indexed += successfulIds.size;
          failedIds.push(...chunk.filter((id) => !successfulIds.has(id)));
        } catch {
          failedIds.push(...ids.slice(start));
          break;
        }
      }
      setSelectedVehicleIds(failedIds);
      showToast(failedIds.length === 0
        ? { type: "success", title: t("vehicle.reindex.updatedTitle"), message: t("vehicle.reindex.updatedMany", { count: indexed }) }
        : { type: "error", title: t("vehicle.reindex.partialTitle"), message: t("vehicle.reindex.partialMessage", { success: indexed, failed: failedIds.length }) });
    } finally {
      setBulkProgress("");
      setBulkReindexing(false);
    }
  }

  function resetFilters() {
    setKeyword("");
    setStatus(defaults.status);
    setDocumentStatus(defaults.documentStatus);
    setVehicleType("");
    setBrandId("");
    setModelId("");
    setFuelType("");
    setSeatCount("");
    setTransmission("");
    setQuickFilter("");
  }

  function applyQuickFilter(value: string) {
    setQuickFilter(value);
    if (value === "ready") {
      setStatus("");
      setDocumentStatus("Verified");
      return;
    }

    if (value === "needs-review") {
      setStatus("");
      setDocumentStatus("Pending,ManualReview,NeedMoreInfo,Failed,Rejected");
      return;
    }

    if (value === "override") {
      setStatus("Pending");
      setDocumentStatus("");
      return;
    }

    resetFilters();
  }

  const brandOptions = [{ value: "", label: t("vehicle.filter.all") }, ...brands.map((brand) => ({ value: String(brand.id), label: brand.name }))];
  const modelOptions = [{ value: "", label: t("vehicle.filter.all") }, ...models.map((modelItem) => ({ value: String(modelItem.id), label: modelItem.name }))];
  const hasActiveFilters = Boolean(keyword || status !== defaults.status || documentStatus !== defaults.documentStatus || vehicleType || brandId || modelId || fuelType || seatCount || transmission || quickFilter);

  return (
    <div className="space-y-6">
      {(loadError || overviewError) && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-danger-border bg-danger-surface p-4 text-sm text-danger-foreground"><p>{loadError || overviewError}</p><button type="button" className="ui-control px-4 py-2" onClick={() => setRetryKey((key) => key + 1)}>{t("vehicle.actions.retry")}</button></div>}
      {(() => {
        const tm = mode ? modeTheme[mode] : modeTheme.undefined;
        const Icon = tm.icon;
        return (
          <div>
            <OperationsHero showIcon={false}>
              <div className="flex flex-wrap items-center gap-4">
              <div className={"flex h-10 w-10 items-center justify-center rounded-xl " + tm.iconBg}>
                <Icon className={"h-5 w-5 " + tm.iconColor} />
              </div>
              <div>
                <h1 className="text-xl font-bold text-text-primary">{defaults.title}</h1>
                <p className="mt-0.5 text-sm text-text-muted">{defaults.description}</p>
              </div>
            </div>
      </OperationsHero>
          </div>
        );
      })()}
      {role === "admin" && (
        <AdminModerationOverview overview={overview} mode={mode} onFilterOverride={handleFilterOverride} onSelectChartStatus={handleSelectChartStatus} />
      )}
      {role === "staff" && (
        <StaffModerationOverview overview={overview} mode={mode} onSelectChartStatus={handleSelectChartStatus} />
      )}
      <div className="ops-card rounded-md border border-ui-border bg-surface-card">
        <div className="flex flex-wrap items-center gap-2 border-b border-ui-border px-4 py-3">
          <OperationsFilterField label={t("vehicle.filter.keyword")}><div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder={t("vehicle.filter.keywordPlaceholder")} className="h-9 w-full rounded-md border border-ui-border-strong bg-surface-card pl-9 pr-3 text-sm text-text-primary placeholder-text-muted outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
          </div></OperationsFilterField>
          <button
            type="button"
            onClick={() => setShowFilters((prev) => !prev)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-sm font-medium transition-colors ${showFilters || hasActiveFilters ? "border-brand-300 bg-brand-50 text-brand-700" : "border-ui-border-strong text-text-secondary hover:bg-surface-base"}`}
          >
            <SlidersHorizontal className="h-4 w-4" /> {t("vehicle.filter.toggle")}
          </button>
          {mode === "documents" && (
            <button
              type="button"
              onClick={() => setOcrUploadOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-ui-border-strong bg-surface-card px-3 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-base"
            >
              <FlaskConical className="h-4 w-4" /> {t("vehicle.ocrTool.title")}
            </button>
          )}
        </div>

        {showFilters && (
          <div className="flex flex-wrap items-center gap-3 border-b border-ui-border bg-surface-base px-4 py-3">
            <FilterDropdown
              label={t("vehicle.type.label")}
              value={vehicleType}
              onChange={(value) => {
                setVehicleType(value);
                setBrandId("");
                setModelId("");
                setQuickFilter("");
              }}
              options={vehicleTypeOptions(t)}
            />
            <FilterDropdown
              label={t("vehicle.filter.brand")}
              value={brandId}
              onChange={(value) => {
                setBrandId(value);
                setModelId("");
                setQuickFilter("");
              }}
              options={brandOptions}
            />
            <FilterDropdown
              label={t("vehicle.filter.model")}
              value={modelId}
              onChange={(value) => {
                setModelId(value);
                setQuickFilter("");
              }}
              options={modelOptions}
            />
            <FilterDropdown
              label={t("vehicle.filter.fuel")}
              value={fuelType}
              onChange={(value) => {
                setFuelType(value);
                setQuickFilter("");
              }}
              options={fuelTypeOptions(t)}
            />
            <FilterDropdown
              label={t("vehicle.filter.seatsLabel")}
              value={seatCount}
              onChange={(value) => {
                setSeatCount(value);
                setQuickFilter("");
              }}
              options={seatCountOptions(t)}
            />
            <FilterDropdown
              label={t("vehicle.filter.transmission")}
              value={transmission}
              onChange={(value) => {
                setTransmission(value);
                setQuickFilter("");
              }}
              options={transmissionOptions(t)}
            />
            <FilterDropdown
              label={t("vehicle.filter.listing")}
              value={status}
              onChange={(value) => {
                setStatus(value);
                setQuickFilter("");
              }}
              options={[
                { value: "", label: t("vehicle.filter.all") },
                { value: "Pending,Approved,Rejected", label: t("vehicle.filter.listingMixed") },
                { value: "Pending", label: t("vehicle.status.pending") },
                { value: "Approved", label: t("vehicle.status.approved") },
                { value: "Rejected", label: t("vehicle.status.rejected") },
                { value: "Hidden", label: t("vehicle.status.hidden") },
              ]}
            />
            <FilterDropdown
              label={t("vehicle.filter.documents")}
              value={documentStatus}
              onChange={(value) => {
                setDocumentStatus(value);
                setQuickFilter("");
              }}
              options={[
                { value: "", label: t("vehicle.filter.all") },
                { value: "Pending,ManualReview,NeedMoreInfo,Failed,Rejected", label: t("vehicle.filter.docMixed") },
                { value: "Pending", label: t("vehicle.doc.pending") },
                { value: "Verified", label: t("vehicle.doc.verified") },
                { value: "ManualReview", label: t("vehicle.doc.manualReview") },
                { value: "NeedMoreInfo", label: t("vehicle.doc.needMoreInfo") },
                { value: "Rejected", label: t("vehicle.doc.rejected") },
                { value: "Failed", label: t("vehicle.doc.failed") },
              ]}
            />
            <FilterDropdown
              label={t("vehicle.filter.condition")}
              value={quickFilter}
              onChange={applyQuickFilter}
              options={[
                { value: "", label: t("vehicle.filter.all") },
                { value: "ready", label: t("vehicle.filter.ready") },
                { value: "needs-review", label: t("vehicle.filter.needsReview") },
                { value: "override", label: t("vehicle.overview.needsIntervention") },
              ]}
            />
            {hasActiveFilters && <button type="button" onClick={resetFilters} className="text-xs font-medium text-brand-700 hover:text-brand-800">{t("vehicle.filter.clear")}</button>}
          </div>
        )}

        <div className="flex items-center justify-between border-b border-ui-border px-4 py-3">
          <div className="text-sm font-medium text-text-secondary">{t("vehicle.list.count", { count: totalCount })}</div>
          <div className="flex items-center gap-3">
            {canManageEmbedding && (
              <>
                <span className="text-xs text-text-muted">{t("vehicle.list.selectedApproved", { count: selectedVehicleIds.length })}</span>
                <button
                  type="button"
                  onClick={handleReindexSelected}
                  disabled={selectedVehicleIds.length === 0 || reindexBusy}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${bulkReindexing ? "animate-spin" : ""}`} />
                  {bulkReindexing ? bulkProgress : "embedding"}
                </button>
              </>
            )}
            {loading && <LoadingSpinner variant="inline" className="h-4 w-4" />}
          </div>
        </div>
      </div>
      {loading ? (
        <div className="flex min-h-[calc(100vh-260px)] items-center justify-center">
          <LoadingSpinner className="h-8 w-8 text-violet-300" />
        </div>
      ) : (
        <div className="ops-card overflow-hidden rounded-xl border border-ui-border bg-surface-card shadow-sm">
          <div className="ops-table-scroll" role="region" aria-label={t("vehicle.list.tableAria")} tabIndex={0}><table className="min-w-[960px] ops-data-table w-full text-center text-sm">
            <thead>
              <tr className="border-b border-ui-border bg-surface-base">
                {canManageEmbedding && (
                  <th className="px-4 py-3.5 text-center">
                    <input
                      type="checkbox"
                      aria-label={t("vehicle.list.selectAllAria")}
                      checked={allVisibleSelected}
                      disabled={visibleApprovedIds.length === 0 || reindexBusy}
                      onChange={toggleVisibleSelection}
                      className="h-4 w-4 accent-brand-600"
                    />
                  </th>
                )}
                <th className="whitespace-nowrap px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-text-muted">{t("vehicle.list.col.vehicle")}</th>
                <th className="whitespace-nowrap px-4 py-3.5 text-center text-xs font-semibold uppercase tracking-wider text-text-muted">{t("vehicle.type.label")}</th>
                <th className="whitespace-nowrap px-4 py-3.5 text-center text-xs font-semibold uppercase tracking-wider text-text-muted">{t("vehicle.detail.plate")}</th>
                <th className="whitespace-nowrap px-4 py-3.5 text-center text-xs font-semibold uppercase tracking-wider text-text-muted">{t("vehicle.list.col.stage")}</th>
                <th className="whitespace-nowrap px-4 py-3.5 text-center text-xs font-semibold uppercase tracking-wider text-text-muted">{t("vehicle.filter.listing")}</th>
                <th className="whitespace-nowrap px-4 py-3.5 text-center text-xs font-semibold uppercase tracking-wider text-text-muted">{t("vehicle.filter.documents")}</th>
                <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-text-muted text-center">{t("vehicle.list.col.actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ui-border">
              {items.map((item) => {
                const canApproveListing = item.documentVerified && item.documentStatus === "Verified";
                const showListingActions = mode !== "documents";
                const vsc = vehicleStatusCfg(t);
                const dsc = docStatusCfg(t);
                return (
                <tr key={item.id} className="transition-colors hover:bg-surface-base/50">
                  {canManageEmbedding && (
                    <td className="px-4 py-3.5 text-center">
                      {item.status === "Approved" && (
                        <input
                          type="checkbox"
                          aria-label={t("vehicle.list.selectVehicleAria", { vehicle: `${item.brandName} ${item.modelName} ${item.licensePlate}` })}
                          checked={selectedVehicleIds.includes(item.id)}
                          disabled={reindexBusy}
                          onChange={() => toggleVehicleSelection(item.id)}
                          className="h-4 w-4 accent-brand-600"
                        />
                      )}
                    </td>
                  )}
                  <td className="px-4 py-3.5 text-left">
                    <div className="flex min-w-0 items-center gap-2.5">
                      {item.primaryImageUrl ? (
                        <img src={item.primaryImageUrl} alt={`${item.brandName} ${item.modelName}`} className="h-10 w-14 shrink-0 rounded-lg border border-ui-border object-cover" loading="lazy" />
                      ) : (
                        <div className="flex h-10 w-14 shrink-0 items-center justify-center rounded-lg bg-surface-subtle">
                          <Car className="h-4 w-4 text-text-muted" />
                        </div>
                      )}
                      <span className="max-w-[240px] truncate font-medium text-text-primary" title={`${item.brandName} ${item.modelName}`}>{item.brandName} {item.modelName}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <span className="text-sm text-text-secondary">{item.vehicleType === "Car" ? t("vehicle.type.car") : item.vehicleType === "Motorbike" ? t("vehicle.type.motorbike") : item.vehicleType || "-"}</span>
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <span className="whitespace-nowrap font-mono text-sm font-medium text-text-secondary">{item.licensePlate}</span>
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    {(() => {
                      const st = stageCfg(t)[getVehicleStage(item)];
                      return (
                        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${st.bg} ${st.text}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                          {st.label}
                        </span>
                      );
                    })()}
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${(vsc[item.status] ?? vsc.Pending).bg} ${(vsc[item.status] ?? vsc.Pending).text}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${(vsc[item.status] ?? vsc.Pending).dot}`} />
                      {(vsc[item.status] ?? vsc.Pending).label}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    {item.documentStatus ? (
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${(dsc[item.documentStatus] ?? dsc.Pending).bg} ${(dsc[item.documentStatus] ?? dsc.Pending).text}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${(dsc[item.documentStatus] ?? dsc.Pending).dot}`} />
                        {(dsc[item.documentStatus] ?? dsc.Pending).label}
                      </span>
                    ) : <span className="text-xs text-text-muted">{t("vehicle.list.noDocument")}</span>}
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <div className="flex items-center gap-1.5 justify-center">
                      <button type="button" onClick={() => navigate(`${getModePath(role, mode)}/${item.id}`, { state: { from: location.pathname } })} title={t("vehicle.actions.viewDetail")} aria-label={t("vehicle.actions.viewDetail")} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-ui-border bg-surface-card text-text-secondary shadow-sm transition-all hover:border-ui-border-strong hover:bg-surface-base">
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      {canManageEmbedding && item.status === "Approved" && (
                        <button
                          type="button"
                          onClick={() => handleReindexOne(item.id)}
                          disabled={reindexBusy}
                          title={t("vehicle.actions.reindex")}
                          aria-label={t("vehicle.actions.reindex")}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-brand-200 bg-brand-50 text-brand-700 hover:bg-brand-100 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <RefreshCw className={`h-3.5 w-3.5 ${reindexingId === item.id ? "animate-spin" : ""}`} />
                        </button>
                      )}
                      {showListingActions && item.status === "Pending" && canApproveListing && (
                        <>
                          <button type="button" onClick={() => handleApprove(item.id)} title={t("vehicle.actions.approve")} aria-label={t("vehicle.actions.approve")} className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-sm transition-all hover:bg-emerald-700 hover:shadow">
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" onClick={() => { setRejectModal({ id: item.id, name: `${item.brandName} ${item.modelName}` }); setRejectReason(""); }} title={t("vehicle.actions.reject")} aria-label={t("vehicle.actions.reject")} className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-red-600 text-white shadow-sm transition-all hover:bg-red-700 hover:shadow">
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                      {showListingActions && item.status === "Pending" && !canApproveListing && (
                        <>
                          <button type="button" disabled title={t("vehicle.list.notEligible")} aria-label={t("vehicle.list.notEligible")} className="inline-flex h-8 w-8 cursor-not-allowed items-center justify-center rounded-lg border border-ui-border bg-surface-base text-text-muted">
                            <AlertCircle className="h-3.5 w-3.5" />
                          </button>
                          {role === "admin" && (
                            <button type="button" onClick={() => navigate(`${getModePath(role, mode)}/${item.id}`, { state: { from: location.pathname } })} title={t("vehicle.actions.override")} aria-label={t("vehicle.actions.override")} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-700 transition-colors hover:bg-red-100">
                              <ShieldAlert className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </>
                      )}
                      {showListingActions && role === "admin" && item.status === "Approved" && (
                        <button type="button" onClick={() => { setRejectModal({ id: item.id, name: `${item.brandName} ${item.modelName}` }); setRejectReason(""); }} title={t("vehicle.actions.revoke")} aria-label={t("vehicle.actions.revoke")} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-700 transition-colors hover:bg-red-100">
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {showListingActions && role === "admin" && item.status === "Rejected" && canApproveListing && (
                        <button type="button" onClick={() => handleApprove(item.id)} title={t("vehicle.list.reapprove")} aria-label={t("vehicle.list.reapprove")} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 transition-colors hover:bg-emerald-100">
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
              })}
              {items.length === 0 && !loadError && <tr><td colSpan={canManageEmbedding ? 8 : 7} className="px-4 py-12 text-center text-text-muted">{t("vehicle.list.empty")}</td></tr>}
            </tbody>
          </table></div>
          {canManageEmbedding && totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-ui-border px-4 py-3 text-sm text-text-secondary">
              <span>{t("vehicle.list.pageInfo", { page, totalPages })}</span>
              <div className="flex gap-2">
                <button type="button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page <= 1 || loading} className="rounded-lg border border-ui-border px-3 py-1.5 hover:bg-surface-base disabled:opacity-40">{t("vehicle.list.prev")}</button>
                <button type="button" onClick={() => setPage((current) => Math.min(totalPages, current + 1))} disabled={page >= totalPages || loading} className="rounded-lg border border-ui-border px-3 py-1.5 hover:bg-surface-base disabled:opacity-40">{t("vehicle.list.next")}</button>
              </div>
            </div>
          )}
        </div>
      )}

      <Modal isOpen={!!rejectModal} title={t("vehicle.reject.title")} onClose={() => { setRejectModal(null); setRejectReason(""); }}>
        <div className="space-y-4">
          <p className="text-sm text-text-secondary">{t("vehicle.reject.enterReasonFor")} <strong>{rejectModal?.name}</strong>:</p>
          <RejectFieldChips value={rejectReason} onChange={setRejectReason} t={t} />
          <OperationsField>
            <label className="text-sm font-medium text-text-secondary">{t("vehicle.reject.reason")} <span className="text-red-500">*</span></label>
            <textarea
              value={rejectReason}
              onChange={(event) => setRejectReason(event.target.value)}
              placeholder={t("vehicle.reject.placeholder")}
              rows={4}
              className="mt-1.5 w-full rounded-lg border border-ui-border-strong bg-surface-base p-3 text-sm outline-none transition-all focus:border-red-500 focus:bg-surface-card focus:ring-2 focus:ring-red-100"
            />
          </OperationsField>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => { setRejectModal(null); setRejectReason(""); }} className="rounded-lg border border-ui-border-strong px-4 py-2 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-base">{t("vehicle.actions.cancel")}</button>
            <button
              type="button"
              disabled={!rejectReason.trim() || isRejecting}
              onClick={handleReject}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition-all hover:bg-red-700 hover:shadow disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isRejecting ? t("vehicle.actions.processing") : t("vehicle.reject.confirm")}
            </button>
          </div>
        </div>
      </Modal>

      <TestOcrModal
        open={ocrUploadOpen}
        onClose={() => setOcrUploadOpen(false)}
        mode="cavet"
        title={t("vehicle.ocrTool.title")}
        runTest={(file) => testVehicleRegistrationOcrUpload(role, file)}
      />
    </div>
  );
}

function VehicleModerationDetail({ role, mode, id }: { role: Role; mode?: ModerationMode; id: number }) {
  const { t } = useTranslation("moderation");
  const navigate = useNavigate();
  const location = useLocation();
  const backTo = (location.state as { from?: string } | null)?.from ?? getModePath(role, mode);
  const [vehicle, setVehicle] = useState<VehicleModerationDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [showLogModal, setShowLogModal] = useState(false);
  const logRef = useDialogFocus(showLogModal, () => setShowLogModal(false));
  const [showCavetModal, setShowCavetModal] = useState(false);
  const [previewImages, setPreviewImages] = useState<ImagePreviewItem[]>([]);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [reasonModal, setReasonModal] = useState<{ title: string; confirmLabel: string; confirmColor: "red" | "orange"; action: (reason: string) => Promise<void> } | null>(null);
  const [reasonText, setReasonText] = useState("");
  const [isSubmittingReason, setIsSubmittingReason] = useState(false);
  const [reindexing, setReindexing] = useState(false);
  const [ocrTest, setOcrTest] = useState<VehicleDocumentOcrTestResult | null>(null);
  const [isOcrTesting, setIsOcrTesting] = useState(false);
  const [ocrTestError, setOcrTestError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState("");
  const currentDocument = vehicle?.documents.find((doc) => doc.isCurrent) ?? vehicle?.documents[0];
  const latestLog = vehicle?.verificationLogs[vehicle?.verificationLogs.length - 1];

  async function reload() {
    setLoading(true);
    setLoadError("");
    try {
      const data = await getModerationVehicleById(role, id);
      setVehicle(data ?? null);
      setOcrTest(null);
      setOcrTestError(null);
    } catch (error) {
      setLoadError(getApiErrorMessage(error, t("vehicle.detail.loadError")));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void reload();
  }, [role, id]);

  async function handleConfirmReason() {
    if (!reasonModal || !reasonText.trim()) return;
    setIsSubmittingReason(true);
    try {
      await reasonModal.action(reasonText.trim());
      setReasonModal(null);
      setReasonText("");
      await reload();
    } finally {
      setIsSubmittingReason(false);
    }
  }

  async function handleReindexDetail() {
    if (reindexing) return;
    setReindexing(true);
    try {
      const result = await reindexVehicle(id);
      showToast(result.ok
        ? { type: "success", title: t("vehicle.reindex.updatedTitle"), message: t("vehicle.reindex.updatedOne", { id }) }
        : { type: "error", title: t("vehicle.reindex.failedTitle"), message: result.message || t("vehicle.reindex.notIndexedOne", { id }) });
    } catch {
      showToast({ type: "error", title: t("vehicle.reindex.failedTitle"), message: t("vehicle.reindex.failedOne", { id }) });
    } finally {
      setReindexing(false);
    }
  }

  async function runOcrTest() {
    if (!vehicle || !currentDocument || isOcrTesting) return;
    setIsOcrTesting(true);
    setOcrTestError(null);
    try {
      const result = await testVehicleDocumentOcr(role, vehicle.id, currentDocument.id);
      setOcrTest(result);
    } catch (error) {
      setOcrTestError(getApiErrorMessage(error, t("vehicle.ocr.testFailed")));
    } finally {
      setIsOcrTesting(false);
    }
  }

  if (loading) return <VehicleModerationDetailSkeleton />;
  if (loadError || !vehicle) return <section role="alert" className="ui-card space-y-4"><h1 className="text-xl font-semibold">{loadError ? t("vehicle.detail.loadErrorTitle") : t("vehicle.detail.notFoundTitle")}</h1><p className="text-sm text-text-secondary">{loadError || t("vehicle.detail.notFoundMessage")}</p><div className="flex flex-wrap gap-3"><button type="button" className="ui-primary min-h-11 px-4" onClick={() => void reload()}>{t("vehicle.actions.retry")}</button><button type="button" className="ui-control px-4" onClick={() => navigate(backTo)}>{t("vehicle.detail.backToList")}</button></div></section>;

  const sc = vehicleStatusCfg(t)[vehicle.status] ?? vehicleStatusCfg(t).Pending;
  const vehicleArea = splitAreaName(vehicle.areaName);
  const vehicleImages = vehicle.images.map((image, index) => ({
    url: image.imageUrl,
    label: image.isPrimary ? t("vehicle.detail.primaryImage") : t("vehicle.detail.imageN", { index: index + 1 }),
  }));
  const canApproveListing = currentDocument?.verified === true && currentDocument.verificationStatus === "Verified";

  function openPreview(images: ImagePreviewItem[], index = 0) {
    setPreviewImages(images);
    setPreviewIndex(index);
  }

  return (
    <div className="space-y-6">
      {(() => {
        return (
        <OperationsHero>
      <div className="flex flex-wrap items-center gap-3">
        <button aria-label={t("vehicle.detail.backAria")} type="button" onClick={() => navigate(backTo)} className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-ui-border bg-surface-card text-text-muted transition-all hover:bg-surface-subtle hover:text-text-secondary">
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="text-lg font-bold text-text-primary truncate">{vehicle.brandName} {vehicle.modelName}</h1>
          <p className="text-sm text-text-muted">{vehicle.licensePlate}</p>
        </div>
        <span className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ${sc.bg} ${sc.text}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${sc.dot}`} />
          {sc.label}
        </span>
        {role === "admin" && mode === "listings" && vehicle.status === "Approved" && (
          <button
            type="button"
            onClick={handleReindexDetail}
            disabled={reindexing}
            title="embedding"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50 px-4 py-2.5 text-sm font-medium text-brand-700 hover:bg-brand-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${reindexing ? "animate-spin" : ""}`} />
            embedding
          </button>
        )}
        {vehicle.status === "Approved" ? (
          <button type="button" onClick={() => setReasonModal({ title: t("vehicle.detail.revokeListingTitle"), confirmLabel: t("vehicle.detail.confirmRevoke"), confirmColor: "red", action: (reason) => rejectVehicleListing(role, vehicle.id, reason) })} className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-red-700 hover:shadow-md">
            <X className="h-4 w-4" /> {t("vehicle.detail.revokeListing")}
          </button>
        ) : (
          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
            {canApproveListing ? (
              <button type="button" onClick={async () => { await approveVehicleListing(role, vehicle.id); await reload(); }} className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-emerald-700 hover:shadow-md">
                <Check className="h-4 w-4" /> {t("vehicle.detail.approveListing")}
              </button>
            ) : (
              <button type="button" disabled className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-xl border border-ui-border bg-surface-base px-4 py-2.5 text-sm font-medium text-text-muted">
                <AlertCircle className="h-4 w-4" /> {t("vehicle.list.notEligible")}
              </button>
            )}
            {role === "admin" && !canApproveListing && (
              <button type="button" onClick={async () => { await approveVehicleListing(role, vehicle.id); await reload(); }} className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-medium text-red-700 transition-colors hover:bg-red-100">
                <ShieldAlert className="h-4 w-4" /> {t("vehicle.detail.approveOverride")}
              </button>
            )}
            <button type="button" onClick={() => setReasonModal({ title: t("vehicle.reject.title"), confirmLabel: t("vehicle.actions.reject"), confirmColor: "red", action: (reason) => rejectVehicleListing(role, vehicle.id, reason) })} className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-red-700 hover:shadow-md">
              <X className="h-4 w-4" /> {t("vehicle.detail.rejectListing")}
            </button>
          </div>
        )}
      </div>
      </OperationsHero>);
      })()}

      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-5">
          <div className="ops-card rounded-xl border border-ui-border bg-surface-card shadow-sm transition-shadow hover:shadow-md">
            <div className="flex items-center gap-2 border-b border-ui-border px-5 py-3.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-surface-subtle">
                <Car className="h-3.5 w-3.5 text-text-muted" />
              </div>
              <h2 className="text-sm font-semibold text-text-primary">{t("vehicle.detail.infoTitle")}</h2>
            </div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-4 p-5 text-sm">
              <div>
                <span className="text-xs font-medium text-text-muted">{t("vehicle.type.label")}</span>
                <p className="mt-1 font-medium text-text-primary">{vehicle.vehicleType === "Car" ? t("vehicle.type.car") : t("vehicle.type.motorbike")}</p>
              </div>
              {vehicle.vehicleType === "Car" && (
                <div>
                  <span className="text-xs font-medium text-text-muted">{t("common:transmission.label")}</span>
                  <p className="mt-1 font-medium text-text-primary">{formatTransmission(vehicle.transmission)}</p>
                </div>
              )}
              <div>
                <span className="text-xs font-medium text-text-muted">{t("common:fuel.label")}</span>
                <p className="mt-1 font-medium text-text-primary">{formatFuelType(vehicle.fuelType)}</p>
              </div>
              <VehicleVariantFacts vehicle={vehicle} />
              <div>
                <span className="text-xs font-medium text-text-muted">{t("vehicle.detail.owner")}</span>
                <p className="mt-1">
                  <button
                    type="button"
                    onClick={() => navigate(`/${role}/users/${vehicle.ownerId}`, { state: { from: location.pathname } })}
                    className="font-medium text-brand-700 hover:text-brand-800 hover:underline underline-offset-4"
                    title={t("vehicle.detail.viewUser")}
                  >
                    {vehicle.ownerName || `#${vehicle.ownerId}`}
                  </button>
                </p>
              </div>
              <div>
                <span className="text-xs font-medium text-text-muted">{t("vehicle.detail.pricePerDay")}</span>
                <p className="mt-1 font-semibold text-brand-700">{t("vehicle.detail.priceValue", { price: vehicle.pricePerDay.toLocaleString("vi-VN") })}</p>
              </div>
              <div>
                <span className="text-xs font-medium text-text-muted">{t("vehicle.detail.deposit")}</span>
                <p className="mt-1 font-medium text-text-primary">{Math.max(20, vehicle.depositPercent || 0)}%</p>
              </div>
              <div>
                <span className="text-xs font-medium text-text-muted">{t("vehicle.detail.security")}</span>
                <p className="mt-1 font-medium text-text-primary">{vehicle.securityRequiresDeposit ? t("vehicle.detail.securityAmount", { amount: vehicle.securityDepositAmount.toLocaleString("vi-VN") }) : t("vehicle.detail.no")}</p>
              </div>
              <div>
                <span className="text-xs font-medium text-text-muted">{t("vehicle.detail.province")}</span>
                <p className="mt-1 font-medium text-text-primary">{vehicleArea.province}</p>
              </div>
              <div>
                <span className="text-xs font-medium text-text-muted">{t("vehicle.detail.ward")}</span>
                <p className="mt-1 font-medium text-text-primary">
                  {vehicleArea.ward}
                  {vehicle.pricingRegionCode && <span className="ml-1 text-xs font-normal text-text-muted">({vehicle.pricingRegionCode})</span>}
                </p>
              </div>
              <div>
                <span className="text-xs font-medium text-text-muted">{t("vehicle.detail.plate")}</span>
                <p className="mt-1 font-mono font-medium text-text-primary">{vehicle.licensePlate}</p>
              </div>
              <div className="col-span-2">
                <span className="flex items-center gap-1 text-xs font-medium text-text-muted"><MapPin className="h-3 w-3" /> {t("vehicle.detail.address")}</span>
                <p className="mt-1 text-text-primary">{vehicle.address}</p>
              </div>
              {vehicle.description && (
                <div className="col-span-2">
                  <span className="text-xs font-medium text-text-muted">{t("vehicle.detail.description")}</span>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-text-secondary">{vehicle.description}</p>
                </div>
              )}
              {vehicle.descriptionEn && (
                <div className="col-span-2">
                  <span className="text-xs font-medium text-text-muted">{t("vehicle.detail.descriptionEn")}</span>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-text-secondary">{vehicle.descriptionEn}</p>
                </div>
              )}
            </div>
          </div>

          <div className="ops-card rounded-xl border border-ui-border bg-surface-card p-5 shadow-sm transition-shadow hover:shadow-md">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-surface-subtle">
                <CheckCircle className="h-3.5 w-3.5 text-text-muted" />
              </div>
              <h2 className="text-sm font-semibold text-text-primary">{t("vehicle.detail.featuresTitle", { count: vehicle.features.length })}</h2>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {vehicle.features.map((feature) => (
                <span key={feature.id} className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs font-medium text-brand-700">
                  <CheckCircle className="h-3.5 w-3.5" />
                  {feature.name}
                </span>
              ))}
              {vehicle.features.length === 0 && (
                <p className="text-sm text-text-muted">{t("vehicle.detail.noFeatures")}</p>
              )}
            </div>
          </div>

          <div className="ops-card rounded-xl border border-ui-border bg-surface-card p-5 shadow-sm transition-shadow hover:shadow-md">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-surface-subtle">
                <ImageIcon className="h-3.5 w-3.5 text-text-muted" />
              </div>
              <h2 className="text-sm font-semibold text-text-primary">{t("vehicle.detail.imagesTitle", { count: vehicle.images.length })}</h2>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {vehicle.images.map((image, index) => (
                <button
                  key={image.id}
                  type="button"
                  onClick={() => openPreview(vehicleImages, index)}
                  className="group relative overflow-hidden rounded-xl border border-ui-border transition-all hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
                >
                  <img src={image.imageUrl} alt="" className="aspect-[4/3] w-full object-cover transition duration-300 group-hover:scale-105" />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/20">
                    <Eye className="h-6 w-6 text-white opacity-0 transition-opacity group-hover:opacity-100" />
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-5">
          <div className="ops-card rounded-xl border border-ui-border bg-surface-card shadow-sm transition-shadow hover:shadow-md">
            <div className="flex items-center justify-between gap-3 border-b border-ui-border px-5 py-3.5">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-surface-subtle">
                  <FileText className="h-3.5 w-3.5 text-text-muted" />
                </div>
                <h2 className="text-sm font-semibold text-text-primary">{t("vehicle.detail.documentTitle")}</h2>
              </div>
              <button type="button" onClick={() => setShowLogModal(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs font-medium text-brand-700 transition-colors hover:bg-brand-100">
                <Clock className="h-3.5 w-3.5" /> {t("vehicle.logCount", { count: vehicle.verificationLogs.length })}
              </button>
            </div>
            {currentDocument ? (
              <div className="space-y-4 p-5 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${(docStatusCfg(t)[currentDocument.verificationStatus] ?? docStatusCfg(t).Pending).bg} ${(docStatusCfg(t)[currentDocument.verificationStatus] ?? docStatusCfg(t).Pending).text}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${(docStatusCfg(t)[currentDocument.verificationStatus] ?? docStatusCfg(t).Pending).dot}`} />
                    {(docStatusCfg(t)[currentDocument.verificationStatus] ?? docStatusCfg(t).Pending).label}
                  </span>
                  <button type="button" onClick={() => setShowCavetModal(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700 transition-colors hover:bg-brand-100">
                    <Eye className="h-3.5 w-3.5" /> {t("vehicle.cavet.title")}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3 rounded-xl bg-surface-base p-4">
                  <div><span className="text-xs font-medium text-text-muted">{t("vehicle.cavet.ocrPlate")}</span><p className="mt-0.5 font-medium text-text-primary">{currentDocument.ocrLicensePlate ?? "-"}</p></div>
                  <div><span className="text-xs font-medium text-text-muted">{t("vehicle.cavet.ocrBrand")}</span><p className="mt-0.5 font-medium text-text-primary">{currentDocument.ocrBrand ?? "-"}</p></div>
                  <div><span className="text-xs font-medium text-text-muted">{t("vehicle.cavet.ocrModel")}</span><p className="mt-0.5 font-medium text-text-primary">{currentDocument.ocrModel ?? "-"}</p></div>
                  <div><span className="text-xs font-medium text-text-muted">{t("vehicle.cavet.confidence")}</span><p className="mt-0.5 font-medium text-text-primary">{currentDocument.ocrConfidence ?? "-"}</p></div>
                </div>
                {currentDocument.verificationStatus !== "Verified" && currentDocument.decisionReason && (
                  <div className="flex items-start gap-2 rounded-lg bg-red-50 p-3">
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                    <p className="text-sm text-red-700">{vehicleVerificationMessage(currentDocument.decisionReason, t) ?? currentDocument.decisionReason}</p>
                  </div>
                )}
                {currentDocument.verificationStatus !== "Verified" && latestLog && (
                  <div className="flex items-start gap-2 rounded-lg bg-amber-50 p-3">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                    <p className="text-xs text-amber-700">{logText(latestLog.recommendation, latestLog.flags, latestLog.message, latestLog.errorMessage, t)}</p>
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  {currentDocument.verificationStatus === "Verified" ? (
                    <button type="button" onClick={() => setReasonModal({ title: t("vehicle.cavet.revokeVerificationTitle"), confirmLabel: t("vehicle.detail.confirmRevoke"), confirmColor: "red", action: (reason) => rejectVehicleDocument(role, vehicle.id, currentDocument.id, reason) })} className="rounded-lg bg-red-600 px-3 py-1.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-red-700 hover:shadow">{t("vehicle.cavet.revokeVerification")}</button>
                  ) : (
                    <>
                      <button type="button" onClick={async () => { await approveVehicleDocument(role, vehicle.id, currentDocument.id); await reload(); }} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-emerald-700 hover:shadow">{t("vehicle.detail.approveDocument")}</button>
                      <button type="button" onClick={() => setReasonModal({ title: t("vehicle.cavet.rejectTitle"), confirmLabel: t("vehicle.actions.reject"), confirmColor: "red", action: (reason) => rejectVehicleDocument(role, vehicle.id, currentDocument.id, reason) })} className="rounded-lg bg-red-600 px-3 py-1.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-red-700 hover:shadow">{t("vehicle.actions.reject")}</button>
                      <button type="button" onClick={() => setReasonModal({ title: t("vehicle.cavet.requestMoreInfoTitle"), confirmLabel: t("vehicle.cavet.sendRequest"), confirmColor: "orange", action: (reason) => requestVehicleDocumentMoreInfo(role, vehicle.id, currentDocument.id, reason) })} className="rounded-lg border border-ui-border-strong px-3 py-1.5 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-base">{t("vehicle.cavet.moreInfo")}</button>
                    </>
                  )}
                  {currentDocument.docType === "Registration" && (
                    <button
                      type="button"
                      onClick={() => void runOcrTest()}
                      disabled={isOcrTesting}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-brand-200 bg-brand-50 px-3 py-1.5 text-sm font-medium text-brand-700 transition-colors hover:bg-brand-100 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <FlaskConical className="h-4 w-4" />{isOcrTesting ? t("vehicle.ocr.running") : "Test OCR"}
                    </button>
                  )}
                </div>
                {ocrTestError && (
                  <div className="flex items-start gap-2 rounded-lg bg-red-50 p-3">
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                    <p className="text-sm text-red-700">{ocrTestError}</p>
                  </div>
                )}
                {ocrTest && (
                  <div className="space-y-2 rounded-lg border border-ui-border bg-surface-base p-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium text-text-secondary">{t("vehicle.ocr.latestResult")}</p>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${ocrTest.valid ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
                        {ocrTest.valid ? t("vehicle.ocr.valid") : t("vehicle.ocr.invalid")}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div><span className="text-xs font-medium text-text-muted">{t("vehicle.detail.plate")}</span><p className="mt-0.5 font-medium text-text-primary">{ocrTest.extracted?.licensePlate ?? "-"}</p></div>
                      <div><span className="text-xs font-medium text-text-muted">{t("vehicle.detail.owner")}</span><p className="mt-0.5 font-medium text-text-primary">{ocrTest.extracted?.ownerName ?? "-"}</p></div>
                      <div><span className="text-xs font-medium text-text-muted">{t("vehicle.filter.brand")}</span><p className="mt-0.5 font-medium text-text-primary">{ocrTest.extracted?.brand ?? "-"}</p></div>
                      <div><span className="text-xs font-medium text-text-muted">{t("vehicle.cavet.confidence")}</span><p className="mt-0.5 font-medium text-text-primary">{Math.round(ocrTest.ocrConfidence * 100)}%</p></div>
                    </div>
                    {ocrTest.recommendation && (
                      <p className="text-xs text-text-muted">{t("vehicle.ocr.aiAssessment")}: {recommendationLabels(t)[ocrTest.recommendation] ?? ocrTest.recommendation}</p>
                    )}
                    {ocrTest.message && (
                      <p className="text-xs text-text-muted">{ocrTest.message}</p>
                    )}
                    {visibleLogFlags(ocrTest.recommendation, ocrTest.flags).length > 0 && (
                      <p className="text-xs text-amber-800">
                        {t("vehicle.ocr.warning")}: {visibleLogFlags(ocrTest.recommendation, ocrTest.flags).map((flag) => flagLabels(t)[flag] ?? flag).join(", ")}
                      </p>
                    )}
                    <p className="text-xs text-text-muted">{t("vehicle.ocr.note")}</p>
                  </div>
                )}
              </div>
            ) : <p className="p-5 text-sm text-text-muted">{t("vehicle.cavet.empty")}</p>}
          </div>

          {showLogModal && (
            createPortal(<div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40" onClick={() => setShowLogModal(false)}>
              <div ref={logRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t("vehicle.logModal.ariaLabel")} className="ops-dialog max-h-[80vh] w-full max-w-lg overflow-y-auto rounded-xl bg-surface-card p-5 shadow-2xl" onClick={(event) => event.stopPropagation()}>
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-base font-semibold text-text-primary">
                    <Clock className="h-4 w-4 text-text-muted" /> {t("vehicle.logModal.title")}
                  </h2>
                  <button aria-label={t("vehicle.logModal.closeAria")} type="button" onClick={() => setShowLogModal(false)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-subtle hover:text-text-secondary"><X className="h-4 w-4" /></button>
                </div>
                <div className="space-y-2">
                  {[...vehicle.verificationLogs].reverse().map((log) => (
                    <div key={log.id ?? log.createdAt} className="rounded-lg border border-ui-border bg-surface-base p-3 text-xs text-text-secondary">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-text-primary">
                          {log.provider === "MANUAL_REVIEW"
                            ? manualLogTitle(log.action, t)
                            : recommendationLabels(t)[log.recommendation ?? ""] ?? log.recommendation ?? "Log AI"}
                        </p>
                        <span className="shrink-0 text-text-muted">{new Date(log.createdAt).toLocaleString("vi-VN")}</span>
                      </div>
                      <p className="mt-1">
                        {log.provider === "MANUAL_REVIEW"
                          ? log.message ?? t("vehicle.log.manualUpdated")
                          : logText(log.recommendation, log.flags, log.message, log.errorMessage, t)}
                      </p>
                      {log.provider === "MANUAL_REVIEW" && log.actorUserId && (
                        <p className="mt-1 text-text-muted">{t("vehicle.log.actor", { id: log.actorUserId })}</p>
                      )}
                    </div>
                  ))}
                  {vehicle.verificationLogs.length === 0 && <p className="text-sm text-text-muted">{t("vehicle.logModal.empty")}</p>}
                </div>
              </div>
            </div>, window.document.body)
          )}

          {showCavetModal && currentDocument && (
            <CavetReviewModal vehicle={vehicle} document={currentDocument} onClose={() => setShowCavetModal(false)} />
          )}

          <Modal isOpen={!!reasonModal} title={reasonModal?.title ?? ""} onClose={() => { setReasonModal(null); setReasonText(""); }}>
            <div className="space-y-4">
              {reasonModal?.confirmColor === "red" ? (
                <RejectFieldChips value={reasonText} onChange={setReasonText} t={t} />
              ) : null}
              <OperationsField>
                <label className="text-sm font-medium text-text-secondary">{t("vehicle.reason.label")} <span className="text-red-500">*</span></label>
                <textarea
                  value={reasonText}
                  onChange={(event) => setReasonText(event.target.value)}
                  placeholder={t("vehicle.reason.placeholder")}
                  rows={3}
                  className="mt-1.5 w-full rounded-lg border border-ui-border-strong bg-surface-base p-3 text-sm outline-none transition-all focus:border-brand-500 focus:bg-surface-card focus:ring-2 focus:ring-brand-100"
                />
              </OperationsField>
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => { setReasonModal(null); setReasonText(""); }} className="rounded-lg border border-ui-border-strong px-4 py-2 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-base">{t("vehicle.actions.cancel")}</button>
                <button
                  type="button"
                  disabled={!reasonText.trim() || isSubmittingReason}
                  onClick={handleConfirmReason}
                  className={`rounded-lg px-4 py-2 text-sm font-medium text-white shadow-sm transition-all hover:shadow disabled:cursor-not-allowed disabled:opacity-50 ${reasonModal?.confirmColor === "red" ? "bg-red-600 hover:bg-red-700" : "bg-orange-600 hover:bg-orange-700"}`}
                >
                  {isSubmittingReason ? t("vehicle.actions.processing") : reasonModal?.confirmLabel}
                </button>
              </div>
            </div>
          </Modal>

          <ImagePreviewModal
            images={previewImages}
            index={previewIndex}
            onIndexChange={setPreviewIndex}
            onClose={() => setPreviewImages([])}
          />
        </div>
      </div>
    </div>
  );
}
