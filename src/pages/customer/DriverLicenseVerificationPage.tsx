import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  Bike,
  Car,
  CheckCircle2,
  Clock,
  CloudUpload,
  Eye,
  FileBadge,
  Info,
  ListChecks,
  Upload,
  X,
} from "lucide-react";
import DocumentImage from "@/components/common/DocumentImage";
import MaskedDocumentValue from "@/features/pin/components/MaskedDocumentValue";
import Button from "@/components/common/Button";
import ImagePreviewModal from "@/components/common/ImagePreviewModal";
import { Skeleton } from "@/components/common/Skeleton";
import { showToast } from "@/components/common/toastStore";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import SectionPanel from "@/components/dashboard/SectionPanel";
import StatusBadge from "@/components/dashboard/StatusBadge";
import LicenseCompatibilityModal from "@/features/driverLicenseClasses/components/LicenseCompatibilityModal";
import {
  getCatalogDriverLicenseClasses,
  getCatalogDriverLicenseClassCompatibleRequiredClasses,
} from "@/features/driverLicenseClasses/services/driverLicenseClassService";
import type { DriverLicenseClassResponse } from "@/features/driverLicenseClasses/types";
import {
  driverLicenseStatusLabel,
  formatDriverLicenseFlags,
  translateDriverLicenseMessage,
} from "@/features/driverLicenses/driverLicenseDisplay";
import { getMyDriverLicense, submitDriverLicense } from "@/features/driverLicenses/services/driverLicenseService";
import { formatLicenseDate, getLicenseExpiryState } from "@/features/driverLicenses/driverLicenseExpiry";
import LicenseExpiryNotice from "@/features/driverLicenses/components/LicenseExpiryNotice";
import type { DriverLicenseStatusResponse, DriverLicenseSubmitResponse } from "@/features/driverLicenses/types";
import { getFormatLocale } from "@/i18n/formatLocale";

type Translate = ReturnType<typeof useTranslation>["t"];

function formatDate(value?: string | null) {
  if (!value) return "-";
  return new Date(value).toLocaleString(getFormatLocale(), {
    timeZone: "Asia/Bangkok",
  });
}

function formatCooldownDuration(totalSeconds: number, t: Translate): string {
  const normalized = Math.max(0, Math.floor(totalSeconds));
  const days = Math.floor(normalized / 86400);
  const hours = Math.floor((normalized % 86400) / 3600);
  const minutes = Math.floor((normalized % 3600) / 60);
  if (days > 0) {
    return t("driverLicense.durationDays", { days, hours, minutes });
  }
  if (hours > 0) {
    return t("driverLicense.durationHours", { hours, minutes });
  }
  if (minutes > 0) {
    return t("driverLicense.durationMinutes", { minutes });
  }
  return t("driverLicense.durationSeconds", { seconds: normalized });
}

function vehicleTypeLabel(value: string | null | undefined, t: Translate) {
  if (value === "Car") return t("driverLicense.vehicleCar");
  if (value === "Motorbike" || value === "Motorcycle") return t("driverLicense.vehicleMotorbike");
  return value ?? "-";
}

function getStatusTone(status: string) {
  if (status === "Verified" || status === "Pass") return "emerald" as const;
  if (status === "Pending" || status === "Processing" || status === "ManualReview") return "amber" as const;
  if (status === "Rejected" || status === "Failed" || status === "Reject") return "rose" as const;
  return "slate" as const;
}

export default function DriverLicenseVerificationPage() {
  const { t } = useTranslation("accountVerification");
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState<DriverLicenseStatusResponse | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [result, setResult] = useState<DriverLicenseSubmitResponse | null>(null);
  const [requestedVehicleType, setRequestedVehicleType] = useState<"Motorbike" | "Car">(() => searchParams.get("vehicleType") === "Car" ? "Car" : "Motorbike");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [licenseModalOpen, setLicenseModalOpen] = useState(false);
  const [licenseInfo, setLicenseInfo] = useState<DriverLicenseClassResponse | null>(null);
  const [compatibleClasses, setCompatibleClasses] = useState<DriverLicenseClassResponse[]>([]);
  const [isCompatibilityLoading, setIsCompatibilityLoading] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const type = searchParams.get("vehicleType");
    if (type === "Car" || type === "Motorbike") setRequestedVehicleType(type);
  }, [searchParams]);

  useEffect(() => {
    let ignore = false;

    async function load() {
      try {
        const data = await getMyDriverLicense();
        if (!ignore) setStatus(data);
      } catch (error) {
        if (!ignore) {
          showToast({
            type: "error",
            title: t("driverLicense.loadErrorTitle"),
            message: error instanceof Error ? translateDriverLicenseMessage(error.message, t("driverLicense.retry")) : t("driverLicense.retry"),
          });
        }
      } finally {
        if (!ignore) setIsLoading(false);
      }
    }

    void load();
    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }

    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const hasPendingRequest =
    status?.latestRequest?.requestedVehicleType === requestedVehicleType &&
    (status.latestRequest.status === "Pending" || status.latestRequest.status === "Processing");

  const uploadDisabledReason = useMemo(() => {
    const hasPendingForSelectedType =
      status?.latestRequest?.requestedVehicleType === requestedVehicleType &&
      (status.latestRequest.status === "Pending" || status.latestRequest.status === "Processing");
    if (hasPendingForSelectedType) return t("driverLicense.pendingUpload");
    const selected = status?.licenses?.find((license) => license.vehicleType === requestedVehicleType);
    if (selected && !selected.isAllowedToUpdate) return t("driverLicense.cooldownUpload");
    return null;
  }, [requestedVehicleType, status, t]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!file || uploadDisabledReason) return;

    const formData = new FormData();
    formData.append("frontImage", file);
    formData.append("requestedVehicleType", requestedVehicleType);
    setIsSubmitting(true);
    setResult(null);
    try {
      const data = await submitDriverLicense(formData);
      setResult(data);
      const refreshed = await getMyDriverLicense();
      setStatus(refreshed);
      setFile(null);
      showToast({
        type: data.verified ? "success" : data.status === "Pending" ? "info" : "error",
        title: data.verified ? t("driverLicense.verifiedToastTitle") : t("driverLicense.resultToastTitle"),
        message: translateDriverLicenseMessage(
          data.message,
          driverLicenseStatusLabel[data.status] ?? data.status,
        ),
      });
    } catch (error) {
      showToast({
        type: "error",
        title: t("driverLicense.uploadErrorTitle"),
        message: error instanceof Error ? translateDriverLicenseMessage(error.message, t("driverLicense.retry")) : t("driverLicense.retry"),
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl space-y-6">
        <Skeleton className="h-32 rounded-md" />
        <div className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <Skeleton key={item} className="h-24 rounded-md" />
          ))}
        </div>
        <Skeleton className="h-96 rounded-md" />
      </div>
    );
  }

  const resultFlags = formatDriverLicenseFlags(result?.flags);
  const selectedLicense = status?.licenses?.find((license) => license.vehicleType === requestedVehicleType) ?? null;
  const expiryState = getLicenseExpiryState(selectedLicense, new Date(nowMs));
  const selectedTypeVerified =
    Boolean(selectedLicense) || (status?.verifiedVehicleTypes?.some((type) => type === requestedVehicleType) ?? false);
  const selectedTypeHasLatestRequest = status?.latestRequest?.requestedVehicleType === requestedVehicleType;
  const selectedStatus = selectedTypeHasLatestRequest
    ? status?.latestRequest?.status ?? "None"
    : selectedTypeVerified
      ? "Verified"
      : "None";
  const selectedConfidence = selectedLicense?.ocrConfidence ?? (selectedTypeHasLatestRequest ? status?.latestRequest?.confidence : null);
  const selectedDecisionReason = selectedTypeHasLatestRequest ? status?.latestRequest?.decisionReason : null;
  const selectedDriverLicenseNumber = selectedLicense?.driverLicenseNumber ?? (selectedTypeVerified ? status?.driverLicenseNumber : null);
  const selectedLicenseClass = selectedLicense?.licenseClass ?? (selectedTypeVerified ? status?.licenseClass : null);
  const selectedVerifiedAt = selectedLicense?.verifiedAt ?? (selectedTypeVerified ? status?.verifiedAt : null);
  const cooldownTarget =
    selectedLicense && !selectedLicense.isAllowedToUpdate
      ? (selectedLicense.nextAllowedSubmitAt ?? selectedLicense.canUpdateAfter ?? null)
      : null;
  const cooldownRemainingSeconds =
    cooldownTarget != null ? Math.max(0, Math.floor((new Date(cooldownTarget).getTime() - nowMs) / 1000)) : 0;
  const isCooldownActive = cooldownTarget != null && cooldownRemainingSeconds > 0;
  const savedImageUrl = selectedLicense?.frontImageUrl ?? (selectedTypeHasLatestRequest ? status?.latestRequest?.frontImageUrl ?? null : null);
  const displayImageUrl = previewUrl ?? savedImageUrl;

  async function openCompatibility() {
    if (!selectedLicenseClass) {
      showToast({ type: "info", title: t("driverLicense.noClassTitle"), message: t("driverLicense.noClassMessage") });
      return;
    }

    setLicenseModalOpen(true);
    setIsCompatibilityLoading(true);
    try {
      const classes = await getCatalogDriverLicenseClasses();
      const current = classes.find((item) => item.code.toUpperCase() === selectedLicenseClass.toUpperCase()) ?? null;
      setLicenseInfo(current);
      if (current) {
        const compatible = await getCatalogDriverLicenseClassCompatibleRequiredClasses(current.id);
        setCompatibleClasses(compatible);
      } else {
        setCompatibleClasses([]);
      }
    } catch (error) {
      showToast({
        type: "error",
        title: t("driverLicense.classLoadErrorTitle"),
        message: error instanceof Error ? error.message : t("driverLicense.retry"),
      });
    } finally {
      setIsCompatibilityLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <DashboardHeader
        eyebrow={t("driverLicense.eyebrow")}
        title={t("driverLicense.title")}
        description={t("driverLicense.description")}
        actions={<StatusBadge tone={getStatusTone(selectedStatus)}>{driverLicenseStatusLabel[selectedStatus] ?? selectedStatus}</StatusBadge>}
      />

      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-md border border-ui-border bg-surface-card p-4 shadow-sm shadow-slate-950/5">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-text-muted">{t("driverLicense.statVehicleType")}</p>
          <p className="mt-2 text-xl font-semibold text-text-primary">{vehicleTypeLabel(requestedVehicleType, t)}</p>
        </div>
        <div className="rounded-md border border-ui-border bg-surface-card p-4 shadow-sm shadow-slate-950/5">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-text-muted">{t("driverLicense.statClass")}</p>
          <p className="mt-2 text-xl font-semibold text-text-primary">{selectedLicenseClass ?? "-"}</p>
        </div>
        <div className="rounded-md border border-ui-border bg-surface-card p-4 shadow-sm shadow-slate-950/5">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-text-muted">{t("driverLicense.statConfidence")}</p>
          <p className="mt-2 text-xl font-semibold text-text-primary">
            {selectedConfidence != null ? `${Math.round(selectedConfidence * 100)}%` : "-"}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <SectionPanel title={t("driverLicense.statusPanelTitle")} description={t("driverLicense.statusPanelDescription")}>
            <div className="flex items-start gap-4">
              <span
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-md ring-1 ${
                  selectedTypeVerified
                    ? "bg-emerald-50 text-emerald-700 ring-emerald-100"
                    : selectedStatus === "Pending" || selectedStatus === "Processing"
                      ? "bg-amber-50 text-amber-700 ring-amber-100"
                      : "bg-surface-subtle text-text-secondary ring-slate-200"
                }`}
              >
                {selectedTypeVerified ? (
                  <CheckCircle2 className="h-5 w-5" />
                ) : selectedStatus === "Pending" || selectedStatus === "Processing" ? (
                  <Clock className="h-5 w-5" />
                ) : (
                  <FileBadge className="h-5 w-5" />
                )}
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge tone={getStatusTone(selectedStatus)}>
                    {driverLicenseStatusLabel[selectedStatus] ?? selectedStatus}
                  </StatusBadge>
                  {selectedConfidence != null ? <StatusBadge>{`OCR ${Math.round(selectedConfidence * 100)}%`}</StatusBadge> : null}
                  {selectedLicense ? <StatusBadge tone={expiryState === "Expired" ? "rose" : expiryState === "ExpiringSoon" || expiryState === "Unknown" ? "amber" : "emerald"}>{t(`licenseExpiry.${expiryState}`)}</StatusBadge> : null}
                </div>

                <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-text-muted">{t("driverLicense.number")}</dt>
                    <dd className="mt-1 font-semibold text-text-primary">
                      <MaskedDocumentValue
                        key={requestedVehicleType}
                        documentType="GPLX"
                        vehicleType={requestedVehicleType}
                        value={selectedDriverLicenseNumber ?? null}
                        revealDisabled={!selectedTypeVerified}
                        revealDisabledHint={
                          requestedVehicleType === "Car"
                            ? t("driverLicense.revealNoCar")
                            : t("driverLicense.revealNoBike")
                        }
                      />
                    </dd>
                  </div>
                  <div>
                    <dt className="text-text-muted">{t("driverLicense.classLabel")}</dt>
                    <dd className="mt-1 font-semibold text-text-primary">{selectedLicenseClass ?? "-"}</dd>
                  </div>
                  <div>
                    <dt className="text-text-muted">{t("driverLicense.verifiedAt")}</dt>
                    <dd className="mt-1 font-semibold text-text-primary">{formatDate(selectedVerifiedAt)}</dd>
                  </div>
                  <div>
                    <dt className="text-text-muted">{t("licenseExpiry.issueDate")}</dt>
                    <dd className="mt-1 font-semibold text-text-primary">{formatLicenseDate(selectedLicense?.licenseIssueDate)}</dd>
                  </div>
                  <div>
                    <dt className="text-text-muted">{t("licenseExpiry.expiryDate")}</dt>
                    <dd className="mt-1 font-semibold text-text-primary">{expiryState === "Unlimited" ? t("licenseExpiry.Unlimited") : formatLicenseDate(selectedLicense?.licenseExpiryDate)}</dd>
                  </div>
                  <div>
                    <dt className="text-text-muted">{t("driverLicense.updateAt")}</dt>
                    <dd className="mt-1 font-semibold text-text-primary">
                      {isCooldownActive && cooldownTarget ? formatDate(cooldownTarget) : t("driverLicense.canSubmitNow")}
                    </dd>
                  </div>
                </dl>

                {selectedLicenseClass ? (
                  <Button type="button" variant="secondary" size="sm" className="mt-4" onClick={() => void openCompatibility()}>
                    <ListChecks className="h-4 w-4" />
                    {t("driverLicense.viewCompatible")}
                  </Button>
                ) : null}

                {selectedDecisionReason ? (
                  <p className="mt-4 rounded-md border border-ui-border bg-surface-base px-3 py-2 text-sm leading-6 text-text-secondary">
                    {translateDriverLicenseMessage(selectedDecisionReason)}
                  </p>
                ) : null}
              </div>
            </div>
          </SectionPanel>

          <LicenseExpiryNotice license={selectedLicense} vehicleType={requestedVehicleType} showRenew={false} />

          <SectionPanel
            title={t("driverLicense.uploadPanelTitle")}
            description={uploadDisabledReason ?? t("driverLicense.uploadPanelDescription")}
          >
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  { value: "Motorbike" as const, label: t("driverLicense.vehicleMotorbike"), icon: Bike },
                  { value: "Car" as const, label: t("driverLicense.vehicleCar"), icon: Car },
                ].map((option) => {
                  const Icon = option.icon;
                  const active = requestedVehicleType === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      disabled={hasPendingRequest}
                      onClick={() => setRequestedVehicleType(option.value)}
                      className={`flex items-center justify-between rounded-md border px-4 py-3 text-left transition ${
                        active
                          ? "border-brand-300 bg-brand-50 text-brand-700 ring-2 ring-brand-100"
                          : "border-ui-border bg-surface-card text-text-secondary hover:border-ui-border-strong hover:bg-surface-base"
                      } disabled:cursor-not-allowed disabled:opacity-60`}
                    >
                      <span className="flex items-center gap-2 text-sm font-semibold">
                        <Icon className="h-4 w-4" />
                        {option.label}
                      </span>
                      {active ? <CheckCircle2 className="h-4 w-4" /> : null}
                    </button>
                  );
                })}
              </div>

              {isCooldownActive ? (
                <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                  <p className="flex items-start gap-2 font-medium leading-6">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      {t("driverLicense.cooldownPrefix")}{" "}
                      <span className="font-bold tabular-nums">
                        {formatCooldownDuration(cooldownRemainingSeconds, t)}
                      </span>
                      {t("driverLicense.cooldownSuffix")}
                    </span>
                  </p>
                </div>
              ) : null}

              <div className="relative overflow-hidden rounded-md border-2 border-dashed border-ui-border-strong bg-surface-base transition hover:border-brand-400 hover:bg-brand-50/30">
                {displayImageUrl ? (
                  <div className="relative">
                    <DocumentImage src={displayImageUrl} alt={t("driverLicense.previewTitle")} className="h-[320px] w-full object-contain p-3" />
                    <div className="absolute right-3 top-3 flex gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewOpen(true)}
                        title={t("driverLicense.previewLarge")}
                        className="rounded-md bg-slate-950/70 p-2 text-white transition hover:bg-slate-950"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      {!file && !uploadDisabledReason ? (
                        <button
                          type="button"
                          onClick={() => fileRef.current?.click()}
                          title={t("driverLicense.chooseOther")}
                          className="rounded-md bg-slate-950/70 p-2 text-white transition hover:bg-slate-950"
                        >
                          <Upload className="h-4 w-4" />
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => {
                          setFile(null);
                          setPreviewUrl(null);
                        }}
                        title={t("driverLicense.removeSelected")}
                        className="rounded-md bg-slate-950/70 p-2 text-white transition hover:bg-slate-950"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="grid min-h-[300px] w-full place-items-center px-6 text-center disabled:cursor-not-allowed disabled:opacity-60"
                    disabled={Boolean(uploadDisabledReason)}
                  >
                    <span>
                      <CloudUpload className="mx-auto h-12 w-12 text-slate-300" />
                      <span className="mt-4 block text-base font-semibold text-text-secondary">{t("driverLicense.choosePrompt")}</span>
                      <span className="mt-1 block text-sm text-text-muted">{t("driverLicense.supportHint")}</span>
                    </span>
                  </button>
                )}
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  disabled={Boolean(uploadDisabledReason)}
                  onChange={(event) => {
                    const selected = event.target.files?.[0] ?? null;
                    if (selected && selected.size > 5 * 1024 * 1024) {
                      showToast({ type: "error", title: t("driverLicense.fileTooLargeTitle"), message: t("driverLicense.fileTooLargeMessage") });
                      event.target.value = "";
                      return;
                    }
                    setFile(selected);
                  }}
                />
              </div>

              {result && !result.verified && result.status !== "Pending" ? (
                <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                  <div className="flex items-center gap-2 font-semibold">
                    <AlertCircle className="h-4 w-4" />
                    {driverLicenseStatusLabel[result.status] ?? result.status}
                  </div>
                  <p className="mt-1 leading-6">{translateDriverLicenseMessage(result.message)}</p>
                  {resultFlags.length > 0 ? <p className="mt-1 text-xs">{t("driverLicense.reason", { flags: resultFlags.join(", ") })}</p> : null}
                </div>
              ) : null}

              <div className="flex justify-end">
                <Button type="submit" isLoading={isSubmitting} disabled={!file || Boolean(uploadDisabledReason)}>
                  <Upload className="h-4 w-4" />
                  {t("driverLicense.submit")}
                </Button>
              </div>
            </form>
          </SectionPanel>
        </div>

        <SectionPanel title={t("driverLicense.guideTitle")} description={t("driverLicense.guideDescription")}>
          <div className="space-y-3">
            {[
              t("driverLicense.guideItem1"),
              t("driverLicense.guideItem2"),
              t("driverLicense.guideItem3"),
              t("driverLicense.guideItem4"),
            ].map((text) => (
              <div key={text} className="flex items-start gap-2">
                <span className="mt-0.5 rounded-full bg-emerald-50 p-1 text-emerald-700 ring-1 ring-emerald-100">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                </span>
                <p className="text-sm leading-6 text-text-secondary">{text}</p>
              </div>
            ))}
          </div>
          <div className="mt-5 rounded-md border border-ui-border bg-surface-base p-3">
            <p className="flex items-start gap-2 text-sm leading-6 text-text-secondary">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" />
              {t("driverLicense.staffNote")}
            </p>
          </div>
        </SectionPanel>
      </div>

      {displayImageUrl ? (
        <ImagePreviewModal isOpen={previewOpen} src={displayImageUrl} title={t("driverLicense.previewTitle")} onClose={() => setPreviewOpen(false)} />
      ) : null}

      <LicenseCompatibilityModal
        isOpen={licenseModalOpen}
        license={licenseInfo}
        compatibleClasses={compatibleClasses}
        isLoading={isCompatibilityLoading}
        onClose={() => setLicenseModalOpen(false)}
      />
    </div>
  );
}
