import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { AlertCircle, FileBadge, FlaskConical, ImagePlus, RefreshCw, Trash2, X } from "lucide-react";
import Button from "@/components/common/Button";
import { getApiErrorMessage } from "@/services/apiClient";
import type { DriverLicenseOcrTestResult } from "@/features/driverLicenses/services/driverLicenseService";
import type { NationalIdOcrTestResult } from "@/features/owner/services/nationalIdReviewService";
import type { VehicleDocumentOcrTestResult } from "@/features/vehicles/services/vehicleService";
import LicenseExpiryDetails from "@/features/driverLicenses/components/LicenseExpiryDetails";
import {
  driverLicenseStatusLabel,
  formatDriverLicenseFlags,
} from "@/features/driverLicenses/driverLicenseDisplay";

export type TestOcrMode = "cccd" | "gplx" | "cavet";

type OcrUploadResult = DriverLicenseOcrTestResult | NationalIdOcrTestResult | VehicleDocumentOcrTestResult;

interface TestOcrModalProps {
  open: boolean;
  onClose: () => void;
  mode: TestOcrMode;
  title: string;
  runTest: (file: File) => Promise<OcrUploadResult>;
}

const ACCEPTED_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"];
const ACCEPTED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_SIZE = 5 * 1024 * 1024;

type CccdRawExtracted = {
  nationalIdNumber?: string | null;
  fullName?: string | null;
  dateOfBirth?: string | null;
  sex?: string | null;
  placeOfOrigin?: string | null;
  placeOfResidence?: string | null;
  nationality?: string | null;
};

function parseCccdRaw(rawResponse?: string | null): CccdRawExtracted | null {
  if (!rawResponse) return null;
  try {
    const parsed = JSON.parse(rawResponse) as { extracted?: CccdRawExtracted | null };
    return parsed?.extracted ?? null;
  } catch {
    return null;
  }
}

function vehicleTypeLabel(t: TFunction, value?: string | null) {
  if (!value) return "-";
  return value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      if (part.toLowerCase() === "car") return t("ocr.vehicleTypeCar");
      if (part.toLowerCase() === "motorbike" || part.toLowerCase() === "motorcycle") return t("ocr.vehicleTypeMotorbike");
      return part;
    })
    .join(" / ") || "-";
}

function confidenceOf(mode: TestOcrMode, result: OcrUploadResult): number | null {
  if (mode === "gplx") {
    const value = (result as DriverLicenseOcrTestResult).ocrConfidence;
    return typeof value === "number" && Number.isFinite(value) ? value : null;
  }
  if (mode === "cavet") {
    const value = (result as VehicleDocumentOcrTestResult).ocrConfidence;
    return typeof value === "number" && Number.isFinite(value) ? value : null;
  }
  const value = (result as NationalIdOcrTestResult).confidence;
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function Info({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="rounded-md border border-ui-border bg-surface-base px-3 py-2">
      <p className="text-xs text-text-muted">{label}</p>
      <p className="mt-1 font-medium text-text-primary">{value || "-"}</p>
    </div>
  );
}

export default function TestOcrModal({ open, onClose, mode, title, runTest }: TestOcrModalProps) {
  const { t } = useTranslation("moderation");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [result, setResult] = useState<OcrUploadResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setFile(null);
      setResult(null);
      setErrorMessage(null);
      setIsDragging(false);
    }
  }, [open]);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  function pickFile(next: File | undefined) {
    if (!next) return;
    const ext = `.${next.name.split(".").pop()?.toLowerCase() ?? ""}`;
    const mime = (next.type || "").toLowerCase();
    if (!ACCEPTED_EXTENSIONS.includes(ext) || (mime && !ACCEPTED_MIME_TYPES.includes(mime))) {
      setResult(null);
      setErrorMessage(t("ocr.invalidFileType"));
      return;
    }
    if (next.size > MAX_SIZE) {
      setResult(null);
      setErrorMessage(t("ocr.fileTooLarge"));
      return;
    }
    setErrorMessage(null);
    setResult(null);
    setFile(next);
  }

  function removeFile() {
    setFile(null);
    setResult(null);
    setErrorMessage(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function handleRun() {
    if (!file || isTesting) return;
    setIsTesting(true);
    setErrorMessage(null);
    setResult(null);
    try {
      const data = await runTest(file);
      setResult(data);
    } catch (error) {
      setResult(null);
      setErrorMessage(getApiErrorMessage(error, t("ocr.testFailedFallback")));
    } finally {
      setIsTesting(false);
    }
  }

  const confidence = result ? confidenceOf(mode, result) : null;
  const confidenceLabel = confidence != null && confidence > 0 ? `${Math.round(confidence * 100)}%` : "-";
  const cccdExtracted = mode === "cccd" && result ? parseCccdRaw((result as NationalIdOcrTestResult).rawResponse) : null;
  const gplx = mode === "gplx" ? (result as DriverLicenseOcrTestResult | null) : null;
  const cavet = mode === "cavet" ? (result as VehicleDocumentOcrTestResult | null) : null;
  const resultFlags = result?.flags ?? [];

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-xl bg-surface-card shadow-xl">
        <div className="flex items-center justify-between border-b border-ui-border px-5 py-4">
          <div className="flex items-center gap-2">
            <FlaskConical className="h-5 w-5 text-brand-600" />
            <h2 className="font-semibold text-text-primary">{title}</h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-md p-2 text-text-muted hover:bg-surface-subtle" aria-label={t("ocr.closeAriaLabel")}>
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid gap-5 p-5 lg:grid-cols-[360px_1fr]">
          <div>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              onDragOver={(event) => {
                event.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(event) => {
                event.preventDefault();
                setIsDragging(false);
                pickFile(event.dataTransfer.files?.[0]);
              }}
              className={`flex h-60 w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-lg border-2 border-dashed transition-colors ${
                isDragging ? "border-brand-500 bg-brand-50" : "border-ui-border bg-surface-base hover:border-ui-border-strong"
              }`}
            >
              {previewUrl ? (
                <img src={previewUrl} alt={t("ocr.imageAlt")} className="h-full w-full object-contain" />
              ) : (
                <>
                  <ImagePlus className="h-10 w-10 text-text-muted" />
                  <p className="px-4 text-center text-sm text-text-muted">{t("ocr.dropHint")}</p>
                  <p className="text-xs text-text-muted">{t("ocr.dropFormats")}</p>
                </>
              )}
            </button>
            <input
              ref={inputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(event) => {
                pickFile(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
            <p className="mt-2 text-xs text-text-muted">{t("ocr.autoCompressHint")}</p>
            {file && (
              <div className="mt-2 flex items-center justify-between gap-2">
                <p className="min-w-0 truncate text-xs text-text-muted" title={file.name}>
                  {file.name} · {(file.size / 1024).toFixed(0)} KB
                </p>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    className="rounded-md border border-ui-border bg-surface-card px-2 py-1 text-xs font-medium text-text-secondary transition-colors hover:bg-surface-base"
                  >
                    {t("ocr.replaceImage")}
                  </button>
                  <button
                    type="button"
                    onClick={removeFile}
                    className="inline-flex items-center gap-1 rounded-md border border-ui-border bg-surface-card px-2 py-1 text-xs font-medium text-red-600 transition-colors hover:bg-red-50"
                    aria-label={t("ocr.removeImage")}
                  >
                    <Trash2 className="h-3.5 w-3.5" />{t("ocr.removeImage")}
                  </button>
                </div>
              </div>
            )}
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between gap-3 rounded-md bg-surface-base px-3 py-2">
                <dt className="text-text-muted">{t("nationalId.fieldConfidence")}</dt>
                <dd className="font-medium text-text-primary">{confidenceLabel}</dd>
              </div>
            </dl>
            <Button type="button" isLoading={isTesting} disabled={!file} onClick={() => void handleRun()} className="mt-3 w-full">
              <FlaskConical className="h-4 w-4" />{isTesting ? t("ocr.running") : t("ocr.runOcr")}
            </Button>
          </div>

          <div className="space-y-4">
            {errorMessage ? (
              <div role="alert" className="flex h-full min-h-40 flex-col items-center justify-center gap-3 rounded-md border border-red-200 bg-red-50/60 p-5 text-center">
                <AlertCircle className="h-8 w-8 text-red-500" />
                <div>
                  <p className="text-sm font-semibold text-red-700">{t("ocr.errorTitle")}</p>
                  <p className="mt-1 text-sm text-red-600">{errorMessage}</p>
                </div>
                <Button type="button" variant="secondary" size="sm" isLoading={isTesting} disabled={!file} onClick={() => void handleRun()}>
                  <RefreshCw className="h-4 w-4" />{t("ocr.retry")}
                </Button>
              </div>
            ) : !result ? (
              <div className="flex h-full min-h-40 flex-col items-center justify-center gap-2 rounded-md border border-ui-border bg-surface-base/50 text-text-muted">
                <FileBadge className="h-8 w-8" />
                <p className="text-sm">{t("ocr.emptyHint")}</p>
              </div>
            ) : mode === "cccd" ? (
              <div className="space-y-3 text-sm">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Info label={t("ocr.fieldIdNumber")} value={cccdExtracted?.nationalIdNumber} />
                  <Info label={t("ocr.fieldFullName")} value={cccdExtracted?.fullName} />
                  <Info label={t("ocr.fieldDateOfBirth")} value={cccdExtracted?.dateOfBirth} />
                  <Info label={t("ocr.fieldSex")} value={cccdExtracted?.sex} />
                  <Info label={t("ocr.fieldPlaceOfOrigin")} value={cccdExtracted?.placeOfOrigin} />
                  <Info label={t("ocr.fieldPlaceOfResidence")} value={cccdExtracted?.placeOfResidence} />
                  <Info label={t("ocr.fieldNationality")} value={cccdExtracted?.nationality} />
                </div>
                {result.recommendation && (
                  <p className="text-xs text-text-muted">{t("ocr.aiAssessment")}: {driverLicenseStatusLabel[result.recommendation] ?? result.recommendation}</p>
                )}
                {resultFlags.length > 0 && (
                  <p className="text-xs text-amber-800">{t("ocr.warning")}: {formatDriverLicenseFlags(resultFlags).join(", ")}</p>
                )}
              </div>
            ) : mode === "cavet" ? (
              <div className="space-y-3 text-sm">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Info label={t("ocr.fieldCavetPlate")} value={cavet?.extracted?.licensePlate} />
                  <Info label={t("ocr.fieldCavetOwner")} value={cavet?.extracted?.ownerName} />
                  <Info label={t("ocr.fieldCavetBrand")} value={cavet?.extracted?.brand} />
                  <Info label={t("ocr.fieldCavetModel")} value={cavet?.extracted?.model} />
                  <Info label={t("ocr.fieldCavetEngine")} value={cavet?.extracted?.engineNumber} />
                  <Info label={t("ocr.fieldCavetChassis")} value={cavet?.extracted?.chassisNumber} />
                  <Info
                    label={t("ocr.fieldCavetVehicleType")}
                    value={cavet?.extracted?.vehicleType && cavet.extracted.vehicleType !== "Unknown"
                      ? vehicleTypeLabel(t, cavet.extracted.vehicleType)
                      : "-"}
                  />
                </div>
                {cavet?.recommendation && (
                  <p className="text-xs text-text-muted">{t("ocr.aiAssessment")}: {driverLicenseStatusLabel[cavet.recommendation] ?? cavet.recommendation}</p>
                )}
                {cavet?.message && <p className="text-xs text-text-secondary">{cavet.message}</p>}
                {(cavet?.flags?.length ?? 0) > 0 && (
                  <p className="text-xs text-amber-800">{t("ocr.warning")}: {cavet?.flags.join(", ")}</p>
                )}
              </div>
            ) : (
              <div className="space-y-3 text-sm">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Info label={t("ocr.fieldOcrName")} value={gplx?.extracted?.fullName} />
                  <Info label={t("ocr.fieldLicenseNumber")} value={gplx?.extracted?.driverLicenseNumber} />
                  <Info label={t("ocr.fieldLicenseClass")} value={gplx?.extracted?.licenseClass} />
                  <Info label={t("ocr.fieldVerifyFor")} value={vehicleTypeLabel(t, gplx?.licenseVehicleType)} />
                </div>
                <LicenseExpiryDetails license={{ ...gplx?.extracted, ...gplx }} issueDate={gplx?.extracted?.issueDate} />
                {gplx?.recommendation && (
                  <p className="text-xs text-text-muted">{t("ocr.aiAssessment")}: {driverLicenseStatusLabel[gplx.recommendation] ?? gplx.recommendation}</p>
                )}
                {(gplx?.flags?.length ?? 0) > 0 && (
                  <p className="text-xs text-amber-800">{t("ocr.warning")}: {formatDriverLicenseFlags(gplx?.flags ?? []).join(", ")}</p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
