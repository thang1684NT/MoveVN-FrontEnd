import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import OperationsFilterField from "@/components/operations/OperationsFilterField";
import useDialogFocus from "@/hooks/useDialogFocus";
import OperationsHero from "@/components/operations/OperationsHero";
import { useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { useSearchParams } from "react-router-dom";
import { AlertCircle, BarChart3, Check, CheckCircle, ChevronDown, Clock, Eye, FileBadge, FileText, FlaskConical, RefreshCw, Search, ShieldAlert, ThumbsUp, ThumbsDown, X, XCircle } from "lucide-react";
import Button from "@/components/common/Button";
import EmptyState from "@/components/common/EmptyState";
import ImagePreviewModal from "@/components/common/ImagePreviewModal";
import DocumentImage from "@/components/common/DocumentImage";
import { Skeleton } from "@/components/common/Skeleton";
import { showToast } from "@/components/common/toastStore";
import { getApiErrorMessage } from "@/services/apiClient";
import useClickOutside from "@/hooks/useClickOutside";
import {
  driverLicenseStatusLabel,
  formatDriverLicenseFlags,
  translateDriverLicenseMessage,
} from "@/features/driverLicenses/driverLicenseDisplay";
import {
  approveDriverLicenseVerification,
  getDriverLicenseVerificationById,
  getDriverLicenseVerifications,
  rejectDriverLicenseVerification,
  requestMoreDriverLicenseInfo,
  revokeDriverLicenseVerification,
  testDriverLicenseOcr,
  testDriverLicenseOcrUpload,
  type DriverLicenseOcrTestResult,
} from "@/features/driverLicenses/services/driverLicenseService";
import TestOcrModal from "@/components/verification/TestOcrModal";
import LicenseExpiryDetails from "./LicenseExpiryDetails";
import { formatLicenseDate, getLicenseExpiryState } from "../driverLicenseExpiry";
import type { DriverLicenseAiResult, DriverLicenseApproveRequest, DriverLicenseVerificationListItem, DriverLicenseVerificationRequestDto } from "@/features/driverLicenses/types";

type Scope = "staff" | "admin";

const STATUS_LIST = ["Pending", "Verified", "NeedMoreInfo", "Rejected", "Failed", "Revoked"];

const emptyManualForm: DriverLicenseApproveRequest = {
  driverLicenseNumber: "",
  licenseClass: "",
  fullName: "",
  issueDate: "",
  expiryDate: "",
  reason: "",
};

const statusBadge: Record<string, { bg: string; text: string; dot: string }> = {
  Pending: { bg: "bg-amber-50", text: "text-amber-700", dot: "bg-amber-400" },
  Verified: { bg: "bg-emerald-50", text: "text-emerald-700", dot: "bg-emerald-400" },
  NeedMoreInfo: { bg: "bg-blue-50", text: "text-blue-700", dot: "bg-blue-400" },
  Rejected: { bg: "bg-red-50", text: "text-red-700", dot: "bg-red-400" },
  Revoked: { bg: "bg-violet-50", text: "text-violet-700", dot: "bg-violet-400" },
  Failed: { bg: "bg-surface-subtle", text: "text-text-secondary", dot: "bg-slate-400" },
};

const chartColors = ["bg-amber-500", "bg-emerald-500", "bg-blue-500", "bg-red-500", "bg-slate-500", "bg-violet-500"];

function compactNumber(value: number) {
  return value.toLocaleString("vi-VN");
}

function formatDate(value?: string | null) {
  if (!value) return "-";
  return new Date(value).toLocaleString("vi-VN", {
    timeZone: "Asia/Bangkok",
  });
}

function vehicleTypeLabel(t: TFunction, value?: string | null) {
  if (value === "Car") return t("driverLicense.vehicleTypeCar");
  if (value === "Motorbike" || value === "Motorcycle") return t("driverLicense.vehicleTypeMotorbike");
  return value ?? "-";
}

function parseAiResult(raw?: string | null): DriverLicenseAiResult | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as DriverLicenseAiResult;
  } catch {
    return null;
  }
}

function canManualOverrideOcr(ai: DriverLicenseAiResult | null) {
  const flags = ai?.flags ?? [];
  return flags.some((flag) => ["OCR_ENGINE_UNAVAILABLE", "OCR_PROCESSING_FAILED", "NO_TEXT_DETECTED"].includes(flag)) || (ai?.extracted?.rawText?.length ?? 0) === 0;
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
        <span className="font-medium">{current?.label ?? t("driverLicense.statusAll")}</span>
        <ChevronDown className={`h-3.5 w-3.5 text-text-muted transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="ops-card absolute left-0 top-full z-20 mt-1 max-h-72 w-56 overflow-auto rounded-md border border-ui-border bg-surface-card py-1 shadow-lg">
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

function MiniBarChart({ title, data }: { title: string; data: { label: string; value: number }[] }) {
  const { t } = useTranslation("moderation");
  const total = data.reduce((sum, item) => sum + item.value, 0);

  function statusLabel(label: string) {
    return driverLicenseStatusLabel[label] ?? label;
  }

  return (
    <div className="ops-card rounded-xl border border-ui-border bg-surface-card p-5 shadow-sm">
      <div className="mb-5 flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-amber-50 to-amber-100">
          <BarChart3 className="h-4.5 w-4.5 text-amber-600" />
        </div>
        <div>
          <h2 className="text-sm font-semibold text-text-primary">{title}</h2>
          <p className="text-xs text-text-muted">{t("driverLicense.recordCount", { count: compactNumber(total) })}</p>
        </div>
      </div>
      <div className="space-y-3.5">
        {data.map((item, index) => {
          const percent = total > 0 ? Math.max(6, Math.round((item.value / total) * 100)) : 0;
          return (
            <div key={item.label} className="space-y-1.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${chartColors[index % chartColors.length].replace("bg-", "bg-").replace("-500", "-400")}`} />
                  <span className="text-xs font-medium text-text-secondary">{statusLabel(item.label)}</span>
                </div>
                <span className="text-xs font-semibold text-text-primary">{compactNumber(item.value)}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-surface-subtle">
                <div
                  className={`h-full rounded-full ${chartColors[index % chartColors.length]} transition-all duration-500`}
                  style={{ width: `${percent}%` }}
                />
              </div>
            </div>
          );
        })}
        {data.length === 0 && <p className="py-6 text-center text-sm text-text-muted">{t("driverLicense.noData")}</p>}
      </div>
    </div>
  );
}

function LogItem({ action, user, licenseClass, time, reason }: { action: "approve" | "reject" | "more" | "revoke"; user: string; licenseClass?: string | null; time: string; reason?: string | null }) {
  const { t } = useTranslation("moderation");
  const cfg = {
    approve: { icon: ThumbsUp, bg: "bg-emerald-50", text: "text-emerald-700", dot: "bg-emerald-400", label: t("driverLicense.logApproved") },
    reject: { icon: ThumbsDown, bg: "bg-red-50", text: "text-red-700", dot: "bg-red-400", label: t("driverLicense.logRejected") },
    more: { icon: AlertCircle, bg: "bg-blue-50", text: "text-blue-700", dot: "bg-blue-400", label: t("driverLicense.logMoreInfo") },
    revoke: { icon: ShieldAlert, bg: "bg-violet-50", text: "text-violet-700", dot: "bg-violet-400", label: t("driverLicense.logRevoked") },
  }[action];
  const Icon = cfg.icon;

  return (
    <div className="ops-card flex items-start gap-3 rounded-lg border border-ui-border bg-surface-card p-3 transition-colors hover:bg-surface-base">
      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${cfg.bg}`}>
        <Icon className={`h-3.5 w-3.5 ${cfg.text}`} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-text-primary">{user}</span>
          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${cfg.bg} ${cfg.text}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
            {cfg.label}
          </span>
          {licenseClass && <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-xs text-text-secondary">{licenseClass}</span>}
        </div>
        {reason && <p className="mt-0.5 text-xs text-text-muted">{reason}</p>}
        <p className="mt-0.5 text-xs text-text-muted">{time}</p>
      </div>
    </div>
  );
}

export default function DriverLicenseModerationPage({ scope }: { scope: Scope }) {
  const [searchParams] = useSearchParams();
  const requestedId = Number(searchParams.get("requestId"));
  const { t } = useTranslation("moderation");
  const statusOptions = [
    { value: "", label: t("driverLicense.statusAll") },
    { value: "Pending", label: t("driverLicense.statusPending") },
    { value: "Verified", label: t("driverLicense.statusVerified") },
    { value: "NeedMoreInfo", label: t("driverLicense.statusNeedMoreInfo") },
    { value: "Rejected", label: t("driverLicense.statusRejected") },
    { value: "Revoked", label: t("driverLicense.statusRevoked") },
    { value: "Failed", label: t("driverLicense.statusFailed") },
  ];
  const [items, setItems] = useState<DriverLicenseVerificationListItem[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("Pending");
  const [keyword, setKeyword] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [detail, setDetail] = useState<DriverLicenseVerificationRequestDto | null>(null);
  const detailRef = useDialogFocus(!!detail, () => setDetail(null));
  const [imageOpen, setImageOpen] = useState(false);
  const [actionReason, setActionReason] = useState("");
  const [manualForm, setManualForm] = useState<DriverLicenseApproveRequest>(emptyManualForm);
  const [isActing, setIsActing] = useState(false);
  const [ocrTest, setOcrTest] = useState<DriverLicenseOcrTestResult | null>(null);
  const [isOcrTesting, setIsOcrTesting] = useState(false);
  const [ocrUploadOpen, setOcrUploadOpen] = useState(false);
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [revokeReason, setRevokeReason] = useState("");
  const [isRevoking, setIsRevoking] = useState(false);
  const [overviewKey, setOverviewKey] = useState(0);
  const [overview, setOverview] = useState<{ pending: number; verified: number; needMoreInfo: number; rejected: number; failed: number; revoked: number } | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [allItems, setAllItems] = useState<DriverLicenseVerificationListItem[]>([]);
  const [logLoading, setLogLoading] = useState(true);

  useEffect(() => {
    async function loadOverview() {
      setOverviewLoading(true);
      try {
        const results = await Promise.all(
          STATUS_LIST.map((s) => getDriverLicenseVerifications(scope, { status: s, page: 1, pageSize: 1 }))
        );
        setOverview({
          pending: results[0].totalCount,
          verified: results[1].totalCount,
          needMoreInfo: results[2].totalCount,
          rejected: results[3].totalCount,
          failed: results[4].totalCount,
          revoked: results[5].totalCount,
        });
      } catch {
        setOverview(null);
      } finally {
        setOverviewLoading(false);
      }
    }
    void loadOverview();
  }, [scope, overviewKey]);

  async function load(nextPage = page) {
    setIsLoading(true);
    try {
      const [result, allResult] = await Promise.all([
        getDriverLicenseVerifications(scope, {
          status: status || undefined,
          keyword: keyword || undefined,
          page: nextPage,
          pageSize: 10,
        }),
        getDriverLicenseVerifications(scope, { page: 1, pageSize: 50 }),
      ]);
      setItems(result.items);
      setAllItems(allResult.items);
      setTotalPages(result.totalPages || 1);
      setTotalCount(result.totalCount);
      setPage(result.page);
      setLogLoading(false);
    } catch (error) {
      showToast({ type: "error", title: t("driverLicense.toastLoadFailedTitle"), message: error instanceof Error ? translateDriverLicenseMessage(error.message) : t("driverLicense.pleaseRetry") });
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void load(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope, status]);

  async function openDetail(id: number) {
    try {
      const data = await getDriverLicenseVerificationById(scope, id);
      setDetail(data);
      setActionReason("");
      setManualForm(emptyManualForm);
      setOcrTest(null);
      setRevokeOpen(false);
      setRevokeReason("");
    } catch (error) {
      showToast({ type: "error", title: t("driverLicense.toastLoadDetailFailedTitle"), message: error instanceof Error ? translateDriverLicenseMessage(error.message) : t("driverLicense.pleaseRetry") });
    }
  }

  useEffect(() => {
    if (Number.isSafeInteger(requestedId) && requestedId > 0) void openDetail(requestedId);
    // Open a deep-linked verification once for each URL and role.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedId, scope]);

  async function runOcrTest() {
    if (!detail || isOcrTesting) return;
    setIsOcrTesting(true);
    try {
      const result = await testDriverLicenseOcr(scope, detail.id);
      setOcrTest(result);
    } catch (error) {
      showToast({ type: "error", title: t("driverLicense.toastOcrTestFailedTitle"), message: getApiErrorMessage(error, t("driverLicense.pleaseRetry")) });
    } finally {
      setIsOcrTesting(false);
    }
  }

  async function runAction(kind: "approve" | "reject" | "more") {
    if (!detail) return;
    if (kind !== "approve" && !actionReason.trim()) {
      showToast({ type: "error", title: t("driverLicense.toastMissingReasonTitle"), message: t("driverLicense.toastMissingReasonMessage") });
      return;
    }

    const currentAi = parseAiResult(detail.externalResultJson);
    const allowManualOverride = canManualOverrideOcr(currentAi);
    if (kind === "approve" && allowManualOverride && (!manualForm.driverLicenseNumber?.trim() || !manualForm.licenseClass?.trim())) {
      showToast({ type: "error", title: t("driverLicense.toastMissingInfoTitle"), message: t("driverLicense.toastMissingInfoMessage") });
      return;
    }

    setIsActing(true);
    try {
      if (kind === "approve") {
        await approveDriverLicenseVerification(
          scope,
          detail.id,
          allowManualOverride
            ? {
                ...manualForm,
                reason: manualForm.reason?.trim() || "Nhân viên nhập thay do OCR không đọc được GPLX.",
              }
            : {},
        );
      }
      if (kind === "reject") await rejectDriverLicenseVerification(scope, detail.id, actionReason);
      if (kind === "more") await requestMoreDriverLicenseInfo(scope, detail.id, actionReason);
      showToast({ type: "success", title: t("driverLicense.toastProcessedTitle"), message: t("driverLicense.toastProcessedMessage") });
      setDetail(null);
      await load();
      setOverviewKey((key) => key + 1);
    } catch (error) {
      showToast({ type: "error", title: t("driverLicense.toastActionFailedTitle"), message: error instanceof Error ? translateDriverLicenseMessage(error.message) : t("driverLicense.pleaseRetry") });
    } finally {
      setIsActing(false);
    }
  }

  async function runRevoke() {
    if (!detail || isRevoking) return;
    if (!revokeReason.trim()) {
      showToast({ type: "error", title: t("driverLicense.toastMissingReasonTitle"), message: t("driverLicense.toastMissingRevokeReasonMessage") });
      return;
    }
    setIsRevoking(true);
    try {
      await revokeDriverLicenseVerification(scope, detail.id, revokeReason.trim());
      showToast({ type: "success", title: t("driverLicense.toastRevokedTitle"), message: t("driverLicense.toastRevokedMessage") });
      setRevokeOpen(false);
      setRevokeReason("");
      const [refreshed] = await Promise.all([getDriverLicenseVerificationById(scope, detail.id), load()]);
      setDetail(refreshed);
      setOverviewKey((key) => key + 1);
    } catch (error) {
      showToast({ type: "error", title: t("driverLicense.toastActionFailedTitle"), message: error instanceof Error ? translateDriverLicenseMessage(error.message) : t("driverLicense.pleaseRetry") });
    } finally {
      setIsRevoking(false);
    }
  }

  const ai = useMemo(() => parseAiResult(detail?.externalResultJson), [detail]);
  const aiFlags = formatDriverLicenseFlags(ai?.flags);
  const allowManualOverride = detail?.status === "Pending" && canManualOverrideOcr(ai);

  const workload = (overview?.pending ?? 0) + (overview?.needMoreInfo ?? 0) + (overview?.failed ?? 0);

  // Compute approval rate by license class
  const classStats = useMemo(() => {
    const map = new Map<string, { total: number; approved: number }>();
    for (const item of allItems) {
      const cls = item.licenseClass || t("driverLicense.licenseClassUnknown");
      if (!map.has(cls)) map.set(cls, { total: 0, approved: 0 });
      const s = map.get(cls)!;
      s.total++;
      if (item.status === "Verified") s.approved++;
    }
    return Array.from(map.entries())
      .map(([cls, stats]) => ({ cls, ...stats, rate: stats.total > 0 ? Math.round((stats.approved / stats.total) * 100) : 0 }))
      .sort((a, b) => b.total - a.total);
  }, [allItems, t]);

  // Recent activity log
  const recentLog = useMemo(() => {
    return allItems
      .filter((item) => item.status === "Verified" || item.status === "Rejected" || item.status === "NeedMoreInfo" || item.status === "Revoked")
      .slice(0, 20);
  }, [allItems]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <OperationsHero showIcon={false}>
<div className="min-w-0">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100">
            <ShieldAlert className="h-5 w-5 text-amber-600" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-text-primary">{t("driverLicense.title")}</h1>
            <p className="mt-0.5 text-sm text-text-muted">{t("driverLicense.subtitle")}</p>
          </div>
        </div>
      </div>
      </OperationsHero>

      {/* Overview dashboard */}
      {overviewLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
        </div>
      ) : overview && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <OverviewMetricCard label={t("driverLicense.metricWorkload")} value={workload} tone="bg-amber-50 text-amber-600" icon={FileText} />
          <OverviewMetricCard label={t("driverLicense.metricVerified")} value={overview.verified} tone="bg-emerald-50 text-emerald-600" icon={CheckCircle} />
          <OverviewMetricCard label={t("driverLicense.metricNeedMoreInfo")} value={overview.needMoreInfo} tone="bg-blue-50 text-blue-600" icon={AlertCircle} />
          <OverviewMetricCard label={t("driverLicense.metricRejectedFailed")} value={overview.rejected + overview.failed} tone="bg-red-50 text-red-600" icon={XCircle} />
        </div>
      )}

      {/* Dashboard charts row */}
      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        {/* Status chart */}
        {overview && (
          <MiniBarChart
            title={t("driverLicense.chartStatusTitle")}
            data={[
              { label: "Pending", value: overview.pending },
              { label: "Verified", value: overview.verified },
              { label: "NeedMoreInfo", value: overview.needMoreInfo },
              { label: "Rejected", value: overview.rejected },
              { label: "Failed", value: overview.failed },
              { label: "Revoked", value: overview.revoked },
            ]}
          />
        )}

        {/* Approval rate by license class */}
        <div className="ops-card rounded-xl border border-ui-border bg-surface-card p-5 shadow-sm">
          <div className="mb-5 flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-50 to-emerald-100">
              <ThumbsUp className="h-4.5 w-4.5 text-emerald-600" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-text-primary">{t("driverLicense.approvalRateTitle")}</h2>
              <p className="text-xs text-text-muted">{t("driverLicense.classCount", { count: classStats.length })}</p>
            </div>
          </div>
          {logLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-10 rounded-lg" />)}
            </div>
          ) : classStats.length === 0 ? (
            <p className="py-6 text-center text-sm text-text-muted">{t("driverLicense.noData")}</p>
          ) : (
            <div className="space-y-2">
              {classStats.map((stat) => (
                <div key={stat.cls} className="flex items-center justify-between gap-3 rounded-lg border border-ui-border px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-text-primary">{stat.cls}</span>
                    <span className="text-xs text-text-muted">{t("driverLicense.recordsPerClass", { count: stat.total })}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex h-5 w-16 overflow-hidden rounded-full bg-surface-subtle">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all"
                        style={{ width: `${stat.rate}%` }}
                      />
                    </div>
                    <span className={`text-xs font-semibold ${stat.rate >= 70 ? "text-emerald-700" : stat.rate >= 40 ? "text-amber-700" : "text-red-700"}`}>
                      {stat.rate}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Filter bar + table */}
      <div className="ops-card rounded-md border border-ui-border bg-surface-card">
        <div className="flex flex-wrap items-center gap-2 border-b border-ui-border px-4 py-3">
          <OperationsFilterField label={t("driverLicense.filterKeyword")}><div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder={t("driverLicense.searchPlaceholder")}
              className="h-9 w-full rounded-md border border-ui-border-strong bg-surface-card pl-9 pr-3 text-sm text-text-primary placeholder-text-muted outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
              onKeyDown={(e) => { if (e.key === "Enter") void load(1); }}
            />
          </div></OperationsFilterField>
          <FilterDropdown label={t("driverLicense.filterStatus")} value={status} onChange={setStatus} options={statusOptions} />
          <Button type="button" variant="secondary" onClick={() => void load(1)}><RefreshCw className="h-4 w-4" />{t("driverLicense.filterButton")}</Button>
          <Button type="button" variant="secondary" onClick={() => setOcrUploadOpen(true)}><FlaskConical className="h-4 w-4" />{t("driverLicense.ocrCheckTitle")}</Button>
        </div>

        <div className="flex items-center justify-between border-b border-ui-border px-4 py-2.5">
          <div className="text-sm font-medium text-text-secondary">{t("driverLicense.recordsCount", { count: totalCount })}</div>
        </div>

        {isLoading ? (
          <div className="flex min-h-[200px] items-center justify-center">
            <div className="flex items-center gap-2 text-sm text-text-muted">
              <RefreshCw className="h-4 w-4 animate-spin" /> {t("driverLicense.loading")}
            </div>
          </div>
        ) : items.length === 0 ? (
          <EmptyState title={t("driverLicense.emptyTitle")} description={t("driverLicense.emptyDescription")} />
        ) : (
          <div className="ops-table-scroll overflow-x-auto">
            <table className="min-w-[640px] ops-data-table w-full text-left text-sm">
              <thead>
                <tr className="border-b border-ui-border bg-surface-base">
                  <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-text-muted">{t("driverLicense.tableUser")}</th>
                  <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-text-muted">{t("driverLicense.tableClass")}</th>
                  <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-text-muted">{t("driverLicense.tableVehicleType")}</th>
                  <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-text-muted">{t("driverLicense.tableStatus")}</th>
                  <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-text-muted">{t("accountVerification:licenseExpiry.state")}</th>
                  <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-text-muted">OCR</th>
                  <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-text-muted">{t("driverLicense.tableSubmittedAt")}</th>
                  <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-text-muted text-center">{t("driverLicense.tableActions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ui-border">
                {items.map((item) => {
                  const badge = statusBadge[item.status] ?? statusBadge.Pending;
                  return (
                    <tr key={item.id} className="transition-colors hover:bg-surface-base">
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-text-primary">{item.userFullName}</p>
                        <p className="text-xs text-text-muted">{item.userEmail}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        {item.licenseClass ? (
                          <span className="rounded-full bg-surface-subtle px-2.5 py-1 text-xs font-medium text-text-secondary">{item.licenseClass}</span>
                        ) : (
                          <span className="text-xs text-text-muted">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-text-secondary">{vehicleTypeLabel(t, item.requestedVehicleType)}</td>
                      <td className="px-4 py-3.5">
                        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${badge.bg} ${badge.text}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} />
                          {driverLicenseStatusLabel[item.status] ?? item.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`text-xs font-semibold ${getLicenseExpiryState(item) === "Expired" ? "text-rose-700" : getLicenseExpiryState(item) === "ExpiringSoon" || getLicenseExpiryState(item) === "Unknown" ? "text-amber-700" : "text-emerald-700"}`}>{t(`accountVerification:licenseExpiry.${getLicenseExpiryState(item)}`)}</span>
                        {item.licenseExpiryDate ? <p className="text-xs text-text-muted">{formatLicenseDate(item.licenseExpiryDate)}</p> : null}
                      </td>
                      <td className="px-4 py-3.5 text-text-secondary">{item.confidence != null ? `${Math.round(item.confidence * 100)}%` : "-"}</td>
                      <td className="px-4 py-3.5 text-text-secondary">{formatDate(item.createdAt)}</td>
                      <td className="px-4 py-3.5 text-center">
                        <button type="button" onClick={() => void openDetail(item.id)} className="inline-flex items-center gap-1 rounded-lg border border-ui-border bg-surface-card px-2.5 py-1.5 text-xs font-medium text-text-secondary shadow-sm transition-all hover:border-ui-border-strong hover:bg-surface-base">
                          <Eye className="h-3.5 w-3.5" /> {t("driverLicense.viewButton")}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm text-text-muted">{t("driverLicense.pageIndicator", { page, totalPages })}</span>
          <div className="flex items-center gap-2">
            <Button type="button" variant="secondary" size="sm" disabled={page <= 1} onClick={() => void load(page - 1)}>{t("driverLicense.previous")}</Button>
            <Button type="button" variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => void load(page + 1)}>{t("driverLicense.next")}</Button>
          </div>
        </div>
      )}

      {/* Recent activity log */}
      <div className="ops-card rounded-xl border border-ui-border bg-surface-card p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-slate-50 to-slate-100">
            <Clock className="h-4.5 w-4.5 text-text-muted" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-text-primary">{t("driverLicense.logTitle")}</h2>
            <p className="text-xs text-text-muted">{t("driverLicense.logSubtitle")}</p>
          </div>
        </div>
        {logLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-lg" />)}
          </div>
        ) : recentLog.length === 0 ? (
          <p className="py-6 text-center text-sm text-text-muted">{t("driverLicense.logEmpty")}</p>
        ) : (
          <div className="space-y-2">
            {recentLog.map((item) => (
              <LogItem
                key={item.id}
                action={item.status === "Verified" ? "approve" : item.status === "Rejected" ? "reject" : item.status === "Revoked" ? "revoke" : "more"}
                user={item.userFullName}
                licenseClass={item.licenseClass}
                time={formatDate(item.createdAt)}
                reason={item.decisionReason}
              />
            ))}
          </div>
        )}
      </div>

      {/* Detail modal */}
      {detail && (
        createPortal(<div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4">
          <div ref={detailRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t("driverLicense.detailAriaLabel")} className="ops-dialog max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-xl bg-surface-card shadow-xl">
            <div className="flex items-center justify-between border-b border-ui-border px-5 py-4">
              <div>
                <h2 className="font-semibold text-text-primary">{t("driverLicense.documentLabel")} #{detail.id}</h2>
                <p className="text-sm text-text-muted">{detail.userFullName} · {detail.userEmail}</p>
              </div>
              <button type="button" aria-label={t("driverLicense.closeAriaLabel")} onClick={() => setDetail(null)} className="rounded-md p-2 text-text-muted hover:bg-surface-subtle"><X className="h-5 w-5" /></button>
            </div>
            <div className="grid gap-5 p-5 lg:grid-cols-[360px_1fr]">
              <div>
                {detail.frontImageUrl ? (
                  <button type="button" onClick={() => setImageOpen(true)} className="block overflow-hidden rounded-lg border border-ui-border">
                    <DocumentImage src={detail.frontImageUrl} alt={t("driverLicense.documentLabel")} className="h-60 w-full object-cover" />
                  </button>
                ) : (
                  <div className="flex h-60 items-center justify-center rounded-lg border border-ui-border bg-surface-base text-text-muted"><FileBadge className="h-10 w-10" /></div>
                )}
                <dl className="mt-4 space-y-2 text-sm">
                  <div className="flex justify-between gap-3 rounded-md bg-surface-base px-3 py-2"><dt className="text-text-muted">{t("driverLicense.fieldStatus")}</dt><dd className="font-medium text-text-primary"><span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ${(statusBadge[detail.status] ?? statusBadge.Pending).bg} ${(statusBadge[detail.status] ?? statusBadge.Pending).text}`}>{driverLicenseStatusLabel[detail.status] ?? detail.status}</span></dd></div>
                  <div className="flex justify-between gap-3 rounded-md bg-surface-base px-3 py-2"><dt className="text-text-muted">{t("driverLicense.fieldSubmittedAt")}</dt><dd className="font-medium text-text-primary">{formatDate(detail.createdAt)}</dd></div>
                  <div className="flex justify-between gap-3 rounded-md bg-surface-base px-3 py-2"><dt className="text-text-muted">OCR</dt><dd className="font-medium text-text-primary">{detail.confidence != null ? `${Math.round(detail.confidence * 100)}%` : "-"}</dd></div>
                </dl>
              </div>
              <div className="space-y-4">
                <div className="grid gap-3 text-sm sm:grid-cols-2">
                  <Info label={t("driverLicense.fieldOcrName")} value={ai?.extracted?.fullName} />
                  <Info label={t("driverLicense.fieldLicenseNumber")} value={ai?.extracted?.driverLicenseNumber} />
                  <Info label={t("driverLicense.fieldLicenseClass")} value={ai?.extracted?.licenseClass} />
                  <Info label={t("driverLicense.fieldVerifyFor")} value={vehicleTypeLabel(t, detail.requestedVehicleType)} />
                </div>
                <LicenseExpiryDetails license={{ ...ai?.extracted, ...detail }} issueDate={ai?.extracted?.issueDate} />
                {aiFlags.length > 0 && <div className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">{t("driverLicense.aiFlagsPrefix")}: {aiFlags.join(", ")}</div>}
                {detail.decisionReason && <div className="rounded-md bg-surface-base p-3 text-sm text-text-secondary">{translateDriverLicenseMessage(detail.decisionReason)}</div>}
                {detail.status === "Revoked" && (
                  <div className="rounded-md border border-violet-200 bg-violet-50 p-3 text-sm text-violet-800">
                    <p className="font-semibold">{t("driverLicense.revokeInfoTitle")}</p>
                    <dl className="mt-2 grid gap-2 sm:grid-cols-2">
                      <div>
                        <dt className="text-xs text-violet-700">{t("driverLicense.revokedAt")}</dt>
                        <dd className="mt-0.5 font-medium">{formatDate(detail.revokedAt)}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-violet-700">{t("driverLicense.revokedBy")}</dt>
                        <dd className="mt-0.5 font-medium">{detail.revokedByName || "-"}</dd>
                      </div>
                      <div className="sm:col-span-2">
                        <dt className="text-xs text-violet-700">{t("driverLicense.revocationReason")}</dt>
                        <dd className="mt-0.5 whitespace-pre-wrap font-medium">{detail.revocationReason || "-"}</dd>
                      </div>
                    </dl>
                  </div>
                )}
                <div className="rounded-md border border-ui-border p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-text-secondary">{t("driverLicense.ocrCheckTitle")}</p>
                    <Button type="button" variant="secondary" size="sm" isLoading={isOcrTesting} onClick={() => void runOcrTest()}>
                      <FlaskConical className="h-4 w-4" />{t("driverLicense.ocrCheckTitle")}
                    </Button>
                  </div>
                  <p className="mt-1 text-xs text-text-muted">{t("driverLicense.ocrCheckDescription")}</p>
                  {ocrTest && (
                    <div className="mt-3 space-y-2 rounded-md bg-surface-base p-3 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-text-secondary">{t("driverLicense.ocrLatestResult")}</span>
                        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${ocrTest.valid ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
                          {ocrTest.valid ? t("driverLicense.ocrValid") : t("driverLicense.ocrInvalid")}
                        </span>
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <Info label={t("driverLicense.fieldLicenseNumber")} value={ocrTest.extracted?.driverLicenseNumber} />
                        <Info label={t("driverLicense.fieldOcrName")} value={ocrTest.extracted?.fullName} />
                        <Info label={t("driverLicense.fieldLicenseClass")} value={ocrTest.extracted?.licenseClass} />
                        <Info label={t("driverLicense.fieldConfidence")} value={`${Math.round(ocrTest.ocrConfidence * 100)}%`} />
                      </div>
                      <LicenseExpiryDetails license={{ ...ocrTest.extracted, ...ocrTest }} issueDate={ocrTest.extracted?.issueDate} />
                      {ocrTest.recommendation && (
                        <p className="text-xs text-text-muted">{t("driverLicense.aiAssessment")}: {driverLicenseStatusLabel[ocrTest.recommendation] ?? ocrTest.recommendation}</p>
                      )}
                      {ocrTest.message && (
                        <p className="text-xs text-text-muted">{ocrTest.message}</p>
                      )}
                      {ocrTest.flags.length > 0 && (
                        <p className="text-xs text-amber-800">{t("driverLicense.warning")}: {formatDriverLicenseFlags(ocrTest.flags).join(", ")}</p>
                      )}
                    </div>
                  )}
                </div>
                <OperationsFilterField label={t("driverLicense.reasonLabel")}><textarea value={actionReason} onChange={(event) => setActionReason(event.target.value)} rows={3} placeholder={t("driverLicense.reasonLabel")} className="w-full rounded-md border border-ui-border px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" /></OperationsFilterField>
                {allowManualOverride && (
                  <div className="rounded-md border border-amber-200 bg-amber-50 p-3">
                    <div className="mb-3">
                      <p className="text-sm font-semibold text-amber-900">{t("driverLicense.manualOverrideTitle")}</p>
                      <p className="mt-0.5 text-xs text-amber-800">{t("driverLicense.manualOverrideDescription")}</p>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <OperationsFilterField label={t("driverLicense.manualLicenseNumberLabel")}><input value={manualForm.driverLicenseNumber ?? ""} onChange={(event) => setManualForm((prev) => ({ ...prev, driverLicenseNumber: event.target.value }))} placeholder={t("driverLicense.manualLicenseNumberLabel")} className="rounded-md border border-amber-200 bg-surface-card px-3 py-2 text-sm outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500" /></OperationsFilterField>
                      <OperationsFilterField label={t("driverLicense.manualLicenseClassLabel")}><input value={manualForm.licenseClass ?? ""} onChange={(event) => setManualForm((prev) => ({ ...prev, licenseClass: event.target.value.toUpperCase() }))} placeholder={t("driverLicense.manualLicenseClassLabel")} className="rounded-md border border-amber-200 bg-surface-card px-3 py-2 text-sm outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500" /></OperationsFilterField>
                      <OperationsFilterField label={t("driverLicense.manualFullNameLabel")}><input value={manualForm.fullName ?? ""} onChange={(event) => setManualForm((prev) => ({ ...prev, fullName: event.target.value }))} placeholder={t("driverLicense.manualFullNameLabel")} className="rounded-md border border-amber-200 bg-surface-card px-3 py-2 text-sm outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500" /></OperationsFilterField>
                      <OperationsFilterField label={t("driverLicense.manualExpiryLabel")}><input value={manualForm.expiryDate ?? ""} onChange={(event) => setManualForm((prev) => ({ ...prev, expiryDate: event.target.value }))} placeholder={t("driverLicense.manualExpiryLabel")} className="rounded-md border border-amber-200 bg-surface-card px-3 py-2 text-sm outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500" /></OperationsFilterField>
                    </div>
                    <OperationsFilterField label={t("driverLicense.manualNoteLabel")}><textarea value={manualForm.reason ?? ""} onChange={(event) => setManualForm((prev) => ({ ...prev, reason: event.target.value }))} rows={2} placeholder={t("driverLicense.manualNoteLabel")} className="mt-3 w-full rounded-md border border-amber-200 bg-surface-card px-3 py-2 text-sm outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500" /></OperationsFilterField>
                  </div>
                )}
                {detail.status === "Verified" && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-violet-200 bg-violet-50 p-3">
                    <p className="max-w-xl text-xs text-violet-800">{t("driverLicense.revokeWarning")}</p>
                    <Button type="button" variant="danger" onClick={() => { setRevokeReason(""); setRevokeOpen(true); }}>
                      <ShieldAlert className="h-4 w-4" />{t("driverLicense.revoke")}
                    </Button>
                  </div>
                )}
                {detail.status === "Pending" && (
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button type="button" variant="secondary" isLoading={isActing} onClick={() => void runAction("more")}>{t("driverLicense.requestMoreInfo")}</Button>
                    <Button type="button" variant="secondary" isLoading={isActing} onClick={() => void runAction("reject")}><X className="h-4 w-4" />{t("driverLicense.reject")}</Button>
                    <Button type="button" isLoading={isActing} onClick={() => void runAction("approve")}><Check className="h-4 w-4" />{t("driverLicense.approve")}</Button>
                  </div>
                )}
              </div>
            </div>
          </div>
          {detail.frontImageUrl && <ImagePreviewModal isOpen={imageOpen} src={detail.frontImageUrl} title={t("driverLicense.documentLabel")} onClose={() => setImageOpen(false)} />}
        </div>, window.document.body)
      )}

      {detail && revokeOpen && createPortal(
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4">
          <div role="dialog" aria-modal="true" aria-label={t("driverLicense.revokeTitle")} className="ops-dialog w-full max-w-md rounded-xl bg-surface-card p-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-semibold text-text-primary">{t("driverLicense.revokeTitle")}</h3>
              <button type="button" aria-label={t("driverLicense.closeAriaLabel")} disabled={isRevoking} onClick={() => setRevokeOpen(false)} className="rounded-md p-1.5 text-text-muted hover:bg-surface-subtle disabled:opacity-50"><X className="h-5 w-5" /></button>
            </div>
            <p className="mt-2 text-sm text-text-secondary">{t("driverLicense.revokeWarning")}</p>
            <p className="mt-2 text-xs text-text-muted">{t("driverLicense.documentLabel")} #{detail.id} · {detail.userFullName}</p>
            <div className="mt-4">
              <OperationsFilterField label={t("driverLicense.revokeReasonLabel")}>
                <textarea
                  value={revokeReason}
                  onChange={(event) => setRevokeReason(event.target.value)}
                  rows={3}
                  placeholder={t("driverLicense.revokeReasonPlaceholder")}
                  className="mt-1 w-full rounded-md border border-ui-border px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
                />
              </OperationsFilterField>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <Button type="button" variant="secondary" disabled={isRevoking} onClick={() => setRevokeOpen(false)}>{t("driverLicense.revokeCancel")}</Button>
              <Button type="button" variant="danger" isLoading={isRevoking} disabled={!revokeReason.trim() || isRevoking} onClick={() => void runRevoke()}>{t("driverLicense.revokeConfirm")}</Button>
            </div>
          </div>
        </div>, window.document.body
      )}

      <TestOcrModal
        open={ocrUploadOpen}
        onClose={() => setOcrUploadOpen(false)}
        mode="gplx"
        title={`${t("driverLicense.ocrCheckTitle")} · ${t("driverLicense.documentLabel")}`}
        runTest={(file) => testDriverLicenseOcrUpload(scope, file)}
      />
    </div>
  );
}

function Info({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="rounded-md border border-ui-border bg-surface-base px-3 py-2">
      <p className="text-xs text-text-muted">{label}</p>
      <p className="mt-1 font-medium text-text-primary">{value || "-"}</p>
    </div>
  );
}
