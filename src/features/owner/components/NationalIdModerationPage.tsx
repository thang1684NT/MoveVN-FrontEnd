import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import OperationsFilterField from "@/components/operations/OperationsFilterField";
import useDialogFocus from "@/hooks/useDialogFocus";
import OperationsHero from "@/components/operations/OperationsHero";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AlertCircle, BarChart3, Check, CheckCircle, ChevronDown, Eye, FileText, FlaskConical, RefreshCw, Search, ShieldAlert, X, XCircle } from "lucide-react";
import Button from "@/components/common/Button";
import EmptyState from "@/components/common/EmptyState";
import ImagePreviewModal from "@/components/common/ImagePreviewModal";
import DocumentImage from "@/components/common/DocumentImage";
import { Skeleton } from "@/components/common/Skeleton";
import { showToast } from "@/components/common/toastStore";
import { getApiErrorMessage } from "@/services/apiClient";
import useClickOutside from "@/hooks/useClickOutside";
import { driverLicenseStatusLabel, formatDriverLicenseFlags } from "@/features/driverLicenses/driverLicenseDisplay";
import {
  getNationalIdVerifications,
  getNationalIdVerificationById,
  approveNationalIdVerification,
  rejectNationalIdVerification,
  requestMoreNationalIdInfo,
  revokeNationalIdVerification,
  testNationalIdOcr,
  testNationalIdOcrUpload,
  type NationalIdOcrTestResult,
  type NationalIdVerificationListItem,
  type NationalIdVerificationDetailDto,
} from "@/features/owner/services/nationalIdReviewService";
import TestOcrModal from "@/components/verification/TestOcrModal";

type Scope = "staff" | "admin";

const STATUS_LIST = ["Pending", "Verified", "NeedMoreInfo", "Rejected", "Failed", "Revoked"];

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
  return new Date(value).toLocaleString("vi-VN", { timeZone: "Asia/Bangkok" });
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
        <span className="font-medium">{current?.label ?? t("nationalId.statusAll")}</span>
        <ChevronDown className={`h-3.5 w-3.5 text-text-muted transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="ops-card absolute left-0 top-full z-20 mt-1 max-h-72 w-56 overflow-auto rounded-md border border-ui-border bg-surface-card py-1 shadow-lg">
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => { onChange(option.value); setOpen(false); }}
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

function OverviewMetricCard({ label, value, tone, icon: Icon }: { label: string; value: number; tone: string; icon: React.ComponentType<{ className?: string }> }) {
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

function StatusChart({ overview }: { overview: { pending: number; verified: number; needMoreInfo: number; rejected: number; failed: number; revoked: number } }) {
  const { t } = useTranslation("moderation");
  const entries = [
    { key: "pending", label: t("nationalId.statusPending"), value: overview.pending },
    { key: "verified", label: t("nationalId.statusVerified"), value: overview.verified },
    { key: "needMoreInfo", label: t("nationalId.statusNeedMoreInfo"), value: overview.needMoreInfo },
    { key: "rejected", label: t("nationalId.statusRejected"), value: overview.rejected },
    { key: "failed", label: t("nationalId.statusFailed"), value: overview.failed },
    { key: "revoked", label: t("nationalId.statusRevoked"), value: overview.revoked },
  ];
  const total = entries.reduce((s, e) => s + e.value, 0);
  return (
    <div className="ops-card rounded-xl border border-ui-border bg-surface-card p-5 shadow-sm">
      <div className="mb-5 flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-amber-50 to-amber-100">
          <BarChart3 className="h-4.5 w-4.5 text-amber-600" />
        </div>
        <div>
          <h2 className="text-sm font-semibold text-text-primary">{t("nationalId.chartTitle")}</h2>
          <p className="text-xs text-text-muted">{t("nationalId.recordCount", { count: compactNumber(total) })}</p>
        </div>
      </div>
      <div className="space-y-3.5">
        {entries.map((e, i) => {
          const pct = total > 0 ? Math.max(6, Math.round((e.value / total) * 100)) : 0;
          return (
            <div key={e.key} className="space-y-1.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${chartColors[i % chartColors.length].replace("-500", "-400")}`} />
                  <span className="text-xs font-medium text-text-secondary">{e.label}</span>
                </div>
                <span className="text-xs font-semibold text-text-primary">{compactNumber(e.value)}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-surface-subtle">
                <div className={`h-full rounded-full ${chartColors[i % chartColors.length]} transition-all duration-500`} style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function readableValue(value?: string | null) {
  return typeof value === "string" && value && !/^"?mvn\d+:/.test(value.trim()) ? value : null;
}

function Info({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="min-w-0 rounded-md border border-ui-border bg-surface-base px-3 py-2 [overflow-wrap:anywhere]">
      <p className="text-xs text-text-muted">{label}</p>
      <p className="mt-1 font-medium text-text-primary">{readableValue(value) || "-"}</p>
    </div>
  );
}

export default function NationalIdModerationPage({ scope }: { scope: Scope }) {
  const [searchParams] = useSearchParams();
  const requestedId = Number(searchParams.get("requestId"));
  const { t } = useTranslation("moderation");
  const statusOptions = [
    { value: "", label: t("nationalId.statusAll") },
    { value: "Pending", label: t("nationalId.statusPending") },
    { value: "Verified", label: t("nationalId.statusVerified") },
    { value: "NeedMoreInfo", label: t("nationalId.statusNeedMoreInfo") },
    { value: "Rejected", label: t("nationalId.statusRejected") },
    { value: "Revoked", label: t("nationalId.statusRevoked") },
    { value: "Failed", label: t("nationalId.statusFailed") },
  ];
  const statusLabel: Record<string, string> = {
    Pending: t("nationalId.statusPending"),
    Verified: t("nationalId.statusVerified"),
    NeedMoreInfo: t("nationalId.statusNeedMoreInfo"),
    Rejected: t("nationalId.statusRejected"),
    Revoked: t("nationalId.statusRevoked"),
    Failed: t("nationalId.statusFailed"),
  };
  const [items, setItems] = useState<NationalIdVerificationListItem[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("Pending");
  const [keyword, setKeyword] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [detail, setDetail] = useState<NationalIdVerificationDetailDto | null>(null);
  const detailRef = useDialogFocus(!!detail, () => setDetail(null));
  const [imageOpen, setImageOpen] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [actionReason, setActionReason] = useState("");
  const [isActing, setIsActing] = useState(false);
  const [ocrTest, setOcrTest] = useState<NationalIdOcrTestResult | null>(null);
  const [isOcrTesting, setIsOcrTesting] = useState(false);
  const [ocrUploadOpen, setOcrUploadOpen] = useState(false);
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [revokeReason, setRevokeReason] = useState("");
  const [isRevoking, setIsRevoking] = useState(false);
  const [overviewKey, setOverviewKey] = useState(0);
  const [overview, setOverview] = useState<{ pending: number; verified: number; needMoreInfo: number; rejected: number; failed: number; revoked: number } | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);

  useEffect(() => {
    async function loadOverview() {
      setOverviewLoading(true);
      try {
        const results = await Promise.all(
          STATUS_LIST.map((s) => getNationalIdVerifications(scope, { status: s, page: 1, pageSize: 1 }))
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
      const result = await getNationalIdVerifications(scope, {
        status: status || undefined,
        keyword: keyword || undefined,
        page: nextPage,
        pageSize: 10,
      });
      setItems(result.items);
      setTotalPages(result.totalPages || 1);
      setTotalCount(result.totalCount);
      setPage(result.page);
    } catch (error) {
      showToast({ type: "error", title: t("nationalId.toastLoadFailedTitle"), message: error instanceof Error ? error.message : t("nationalId.pleaseRetry") });
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void load(1);
  }, [scope, status]);

  async function openDetail(id: number) {
    try {
      const data = await getNationalIdVerificationById(scope, id);
      setImageFailed(false);
      setImageOpen(false);
      setDetail(data);
      setActionReason("");
      setOcrTest(null);
      setRevokeOpen(false);
      setRevokeReason("");
    } catch (error) {
      showToast({ type: "error", title: t("nationalId.toastLoadDetailFailedTitle"), message: error instanceof Error ? error.message : t("nationalId.pleaseRetry") });
    }
  }

  useEffect(() => {
    if (Number.isSafeInteger(requestedId) && requestedId > 0) void openDetail(requestedId);
    // Open a deep-linked verification once for each URL and role.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedId, scope]);

  async function runAction(kind: "approve" | "reject" | "more") {
    if (!detail) return;
    if (kind !== "approve" && !actionReason.trim()) {
      showToast({ type: "error", title: t("nationalId.toastMissingReasonTitle"), message: t("nationalId.toastMissingReasonMessage") });
      return;
    }
    setIsActing(true);
    try {
      if (kind === "approve") await approveNationalIdVerification(scope, detail.id);
      if (kind === "reject") await rejectNationalIdVerification(scope, detail.id, actionReason);
      if (kind === "more") await requestMoreNationalIdInfo(scope, detail.id, actionReason);
      showToast({ type: "success", title: t("nationalId.toastProcessedTitle"), message: t("nationalId.toastProcessedMessage") });
      setDetail(null);
      await load();
      setOverviewKey((key) => key + 1);
    } catch (error) {
      showToast({ type: "error", title: t("nationalId.toastActionFailedTitle"), message: error instanceof Error ? error.message : t("nationalId.pleaseRetry") });
    } finally {
      setIsActing(false);
    }
  }

  async function runRevoke() {
    if (!detail || isRevoking) return;
    if (!revokeReason.trim()) {
      showToast({ type: "error", title: t("nationalId.toastMissingReasonTitle"), message: t("nationalId.toastMissingRevokeReasonMessage") });
      return;
    }
    setIsRevoking(true);
    try {
      await revokeNationalIdVerification(scope, detail.id, revokeReason.trim());
      showToast({ type: "success", title: t("nationalId.toastRevokedTitle"), message: t("nationalId.toastRevokedMessage") });
      setRevokeOpen(false);
      setRevokeReason("");
      const [refreshed] = await Promise.all([getNationalIdVerificationById(scope, detail.id), load()]);
      setDetail(refreshed);
      setOverviewKey((key) => key + 1);
    } catch (error) {
      showToast({ type: "error", title: t("nationalId.toastActionFailedTitle"), message: error instanceof Error ? error.message : t("nationalId.pleaseRetry") });
    } finally {
      setIsRevoking(false);
    }
  }

  const rawJson = useMemo(() => {
    const json = readableValue(detail?.externalResultJson);
    if (!json) return null;
    try { return JSON.parse(json); } catch { return null; }
  }, [detail]);

  async function runOcrTest() {
    if (!detail || isOcrTesting) return;
    setIsOcrTesting(true);
    try {
      const result = await testNationalIdOcr(scope, detail.id);
      setOcrTest(result);
    } catch (error) {
      showToast({ type: "error", title: t("nationalId.toastOcrTestFailedTitle"), message: getApiErrorMessage(error, t("nationalId.pleaseRetry")) });
    } finally {
      setIsOcrTesting(false);
    }
  }

  const frontImageUrl = readableValue(detail?.frontImageUrl);
  const decisionReason = readableValue(detail?.decisionReason);
  const hasUnreadableData = detail?.hasUnreadableData || [detail?.frontImageUrl, detail?.decisionReason, detail?.rejectionReason, detail?.revocationReason]
    .some(value => !!value && !readableValue(value)) || (!!detail?.externalResultJson && !rawJson);
  const aiFlags: string[] = Array.isArray(rawJson?.flags) ? rawJson.flags.filter((flag: unknown): flag is string => typeof flag === "string" && !!readableValue(flag)) : [];
  const workload = (overview?.pending ?? 0) + (overview?.needMoreInfo ?? 0) + (overview?.failed ?? 0);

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
            <h1 className="text-xl font-bold text-text-primary">{t("nationalId.title")}</h1>
            <p className="mt-0.5 text-sm text-text-muted">{t("nationalId.subtitle")}</p>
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
          <OverviewMetricCard label={t("nationalId.metricWorkload")} value={workload} tone="bg-amber-50 text-amber-600" icon={FileText} />
          <OverviewMetricCard label={t("nationalId.metricVerified")} value={overview.verified} tone="bg-emerald-50 text-emerald-600" icon={CheckCircle} />
          <OverviewMetricCard label={t("nationalId.metricNeedMoreInfo")} value={overview.needMoreInfo} tone="bg-blue-50 text-blue-600" icon={AlertCircle} />
          <OverviewMetricCard label={t("nationalId.metricRejectedFailed")} value={overview.rejected + overview.failed} tone="bg-red-50 text-red-600" icon={XCircle} />
        </div>
      )}

      {/* Status chart */}
      {overview && <StatusChart overview={overview} />}
 
      {/* Filter + table */}
      <div className="ops-card rounded-md border border-ui-border bg-surface-card">
        <div className="flex flex-wrap items-center gap-2 border-b border-ui-border px-4 py-3">
          <OperationsFilterField label={t("nationalId.filterKeyword")}><div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder={t("nationalId.searchPlaceholder")}
              className="h-9 w-full rounded-md border border-ui-border-strong bg-surface-card pl-9 pr-3 text-sm text-text-primary placeholder-text-muted outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
              onKeyDown={(e) => { if (e.key === "Enter") void load(1); }}
            />
          </div></OperationsFilterField>
          <FilterDropdown label={t("nationalId.filterStatus")} value={status} onChange={setStatus} options={statusOptions} />
          <Button type="button" variant="secondary" onClick={() => void load(1)}><RefreshCw className="h-4 w-4" />{t("nationalId.filterButton")}</Button>
          <Button type="button" variant="secondary" onClick={() => setOcrUploadOpen(true)}><FlaskConical className="h-4 w-4" />{t("nationalId.ocrCheckTitle")}</Button>
        </div>

        <div className="flex items-center justify-between border-b border-ui-border px-4 py-2.5">
          <div className="text-sm font-medium text-text-secondary">{t("nationalId.recordsCount", { count: totalCount })}</div>
        </div>

        {isLoading ? (
          <div className="flex min-h-[200px] items-center justify-center">
            <div className="flex items-center gap-2 text-sm text-text-muted">
              <RefreshCw className="h-4 w-4 animate-spin" /> {t("nationalId.loading")}
            </div>
          </div>
        ) : items.length === 0 ? (
          <EmptyState title={t("nationalId.emptyTitle")} description={t("nationalId.emptyDescription")} />
        ) : (
          <div className="ops-table-scroll overflow-x-auto">
            <table className="min-w-[640px] ops-data-table w-full text-left text-sm">
              <thead>
                <tr className="border-b border-ui-border bg-surface-base">
                  <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-text-muted">{t("nationalId.tableUser")}</th>
                  <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-text-muted">{t("nationalId.tableStatus")}</th>
                  <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-text-muted">OCR</th>
                  <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-text-muted">{t("nationalId.tableSubmittedAt")}</th>
                  <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-text-muted text-center">{t("nationalId.tableActions")}</th>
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
                        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${badge.bg} ${badge.text}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} />
                          {statusLabel[item.status] ?? item.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-text-secondary">
                        {item.confidence != null ? `${Math.round(item.confidence * 100)}%` : "-"}
                      </td>
                      <td className="px-4 py-3.5 text-text-secondary">{formatDate(item.createdAt)}</td>
                      <td className="px-4 py-3.5 text-center">
                        <button type="button" onClick={() => void openDetail(item.id)} className="inline-flex items-center gap-1 rounded-lg border border-ui-border bg-surface-card px-2.5 py-1.5 text-xs font-medium text-text-secondary shadow-sm transition-all hover:border-ui-border-strong hover:bg-surface-base">
                          <Eye className="h-3.5 w-3.5" /> {t("nationalId.viewButton")}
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
          <span className="text-sm text-text-muted">{t("nationalId.pageIndicator", { page, totalPages })}</span>
          <div className="flex items-center gap-2">
            <Button type="button" variant="secondary" size="sm" disabled={page <= 1} onClick={() => void load(page - 1)}>{t("nationalId.previous")}</Button>
            <Button type="button" variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => void load(page + 1)}>{t("nationalId.next")}</Button>
          </div>
        </div>
      )}

      {/* Detail modal */}
      {detail && (
        createPortal(<div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4">
          <div ref={detailRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t("nationalId.detailAriaLabel")} className="ops-dialog flex max-h-[90dvh] min-w-0 w-full max-w-4xl flex-col overflow-hidden rounded-xl bg-surface-card shadow-xl">
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-ui-border px-5 py-4">
              <div className="min-w-0 [overflow-wrap:anywhere]">
                <h2 className="font-semibold text-text-primary">{t("nationalId.documentLabel")} #{detail.id}</h2>
                <p className="text-sm text-text-muted">{detail.userFullName} · {detail.userEmail}</p>
              </div>
              <button type="button" aria-label={t("nationalId.closeAriaLabel")} onClick={() => setDetail(null)} className="shrink-0 rounded-md p-2 text-text-muted hover:bg-surface-subtle"><X className="h-5 w-5" /></button>
            </div>
            <div className="grid min-h-0 gap-5 overflow-x-hidden overflow-y-auto p-3 sm:p-5 lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)] [overflow-wrap:anywhere]">
              <div className="min-w-0">
                {frontImageUrl && !imageFailed ? (
                  <button type="button" aria-label={t("nationalId.documentLabel")} onClick={() => setImageOpen(true)} className="block h-60 w-full overflow-hidden rounded-lg border border-ui-border bg-surface-base">
                    <DocumentImage src={frontImageUrl} alt={t("nationalId.documentLabel")} onError={() => setImageFailed(true)} className="h-60 w-full object-contain" />
                  </button>
                ) : (
                  <div className="flex h-60 flex-col items-center justify-center gap-2 rounded-lg border border-ui-border bg-surface-base px-3 text-center text-text-muted">
                    <FileText className="h-10 w-10" />
                    <p className="text-sm">{t(imageFailed ? "nationalId.imageLoadFailed" : "nationalId.imageUnavailable")}</p>
                  </div>
                )}
                <dl className="mt-4 space-y-2 text-sm">
                  <div className="flex justify-between gap-3 rounded-md bg-surface-base px-3 py-2">
                    <dt className="text-text-muted">{t("nationalId.fieldStatus")}</dt>
                    <dd className="font-medium text-text-primary">
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ${(statusBadge[detail.status] ?? statusBadge.Pending).bg} ${(statusBadge[detail.status] ?? statusBadge.Pending).text}`}>
                        {statusLabel[detail.status] ?? detail.status}
                      </span>
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3 rounded-md bg-surface-base px-3 py-2">
                    <dt className="text-text-muted">{t("nationalId.fieldSubmittedAt")}</dt>
                    <dd className="font-medium text-text-primary">{formatDate(detail.createdAt)}</dd>
                  </div>
                  <div className="flex justify-between gap-3 rounded-md bg-surface-base px-3 py-2">
                    <dt className="text-text-muted">{t("nationalId.fieldConfidence")}</dt>
                    <dd className="font-medium text-text-primary">{detail.confidence != null ? `${Math.round(detail.confidence * 100)}%` : "-"}</dd>
                  </div>
                </dl>
              </div>
              <div className="min-w-0 space-y-4">
                {hasUnreadableData && (
                  <div role="status" className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                    {t("nationalId.unreadableData")}
                  </div>
                )}
                <div className="grid gap-3 text-sm sm:grid-cols-2">
                  <Info label={t("nationalId.fieldIdNumber")} value={rawJson?.extracted?.nationalIdNumber} />
                  <Info label={t("nationalId.fieldFullName")} value={rawJson?.extracted?.fullName} />
                  <Info label={t("nationalId.fieldDateOfBirth")} value={rawJson?.extracted?.dateOfBirth} />
                  <Info label={t("nationalId.fieldSex")} value={rawJson?.extracted?.sex} />
                  <Info label={t("nationalId.fieldPlaceOfOrigin")} value={rawJson?.extracted?.placeOfOrigin} />
                  <Info label={t("nationalId.fieldPlaceOfResidence")} value={rawJson?.extracted?.placeOfResidence} />
                  <Info label={t("nationalId.fieldNationality")} value={rawJson?.extracted?.nationality} />
                </div>
                {aiFlags.length > 0 && (
                  <div className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">
                    {t("nationalId.aiFlagsPrefix")}: {aiFlags.join(", ")}
                  </div>
                )}
                {decisionReason && (
                  <div className="rounded-md bg-surface-base p-3 text-sm text-text-secondary">{decisionReason}</div>
                )}
                {detail.status === "Revoked" && (
                  <div className="rounded-md border border-violet-200 bg-violet-50 p-3 text-sm text-violet-800">
                    <p className="font-semibold">{t("nationalId.revokeInfoTitle")}</p>
                    <dl className="mt-2 grid gap-2 sm:grid-cols-2">
                      <div>
                        <dt className="text-xs text-violet-700">{t("nationalId.revokedAt")}</dt>
                        <dd className="mt-0.5 font-medium">{formatDate(detail.revokedAt)}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-violet-700">{t("nationalId.revokedBy")}</dt>
                        <dd className="mt-0.5 font-medium">{detail.revokedByName || "-"}</dd>
                      </div>
                      <div className="sm:col-span-2">
                        <dt className="text-xs text-violet-700">{t("nationalId.revocationReason")}</dt>
                        <dd className="mt-0.5 whitespace-pre-wrap font-medium">{detail.revocationReason || "-"}</dd>
                      </div>
                    </dl>
                  </div>
                )}
                <div className="rounded-md border border-ui-border p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-text-secondary">{t("nationalId.ocrCheckTitle")}</p>
                    <Button type="button" variant="secondary" size="sm" disabled={!frontImageUrl} isLoading={isOcrTesting} onClick={() => void runOcrTest()}>
                      <FlaskConical className="h-4 w-4" />{t("nationalId.ocrCheckTitle")}
                    </Button>
                  </div>
                  <p className="mt-1 text-xs text-text-muted">{t("nationalId.ocrCheckDescription")}</p>
                  {ocrTest && (
                    <div className="mt-3 space-y-2 rounded-md bg-surface-base p-3 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-text-secondary">{t("nationalId.ocrLatestResult")}</span>
                        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${ocrTest.success ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
                          {ocrTest.success ? t("nationalId.ocrSuccess") : t("nationalId.ocrFailed")}
                        </span>
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <Info label={t("nationalId.fieldIdNumber")} value={ocrTest.nationalId} />
                        <Info label={t("nationalId.fieldFullName")} value={ocrTest.fullName} />
                        <Info label={t("nationalId.fieldDateOfBirth")} value={ocrTest.dateOfBirth} />
                        <Info label={t("nationalId.fieldConfidence")} value={`${Math.round(ocrTest.confidence * 100)}%`} />
                      </div>
                      {ocrTest.recommendation && (
                        <p className="text-xs text-text-muted">{t("nationalId.aiAssessment")}: {driverLicenseStatusLabel[ocrTest.recommendation] ?? ocrTest.recommendation}</p>
                      )}
                      {ocrTest.flags.length > 0 && (
                        <p className="text-xs text-amber-800">{t("nationalId.warning")}: {formatDriverLicenseFlags(ocrTest.flags).join(", ")}</p>
                      )}
                    </div>
                  )}
                </div>
                <OperationsFilterField label={t("nationalId.reasonLabel")}><textarea
                  value={actionReason}
                  onChange={(event) => setActionReason(event.target.value)}
                  rows={3}
                  placeholder={t("nationalId.reasonLabel")}
                  className="w-full rounded-md border border-ui-border px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
                /></OperationsFilterField>
                {detail.status === "Verified" && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-violet-200 bg-violet-50 p-3">
                    <p className="max-w-xl text-xs text-violet-800">{t("nationalId.revokeWarning")}</p>
                    <Button type="button" variant="danger" onClick={() => { setRevokeReason(""); setRevokeOpen(true); }}>
                      <ShieldAlert className="h-4 w-4" />{t("nationalId.revoke")}
                    </Button>
                  </div>
                )}
                {detail.status === "Pending" && (
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button type="button" variant="secondary" isLoading={isActing} onClick={() => void runAction("more")}>{t("nationalId.requestMoreInfo")}</Button>
                    <Button type="button" variant="secondary" isLoading={isActing} onClick={() => void runAction("reject")}><X className="h-4 w-4" />{t("nationalId.reject")}</Button>
                    <Button type="button" isLoading={isActing} onClick={() => void runAction("approve")}><Check className="h-4 w-4" />{t("nationalId.approve")}</Button>
                  </div>
                )}
              </div>
            </div>
          </div>
          {frontImageUrl && <ImagePreviewModal isOpen={imageOpen} src={frontImageUrl} title={t("nationalId.documentLabel")} onClose={() => setImageOpen(false)} />}
        </div>, window.document.body)
      )}

      {detail && revokeOpen && createPortal(
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4">
          <div role="dialog" aria-modal="true" aria-label={t("nationalId.revokeTitle")} className="ops-dialog w-full max-w-md rounded-xl bg-surface-card p-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-semibold text-text-primary">{t("nationalId.revokeTitle")}</h3>
              <button type="button" aria-label={t("nationalId.closeAriaLabel")} disabled={isRevoking} onClick={() => setRevokeOpen(false)} className="rounded-md p-1.5 text-text-muted hover:bg-surface-subtle disabled:opacity-50"><X className="h-5 w-5" /></button>
            </div>
            <p className="mt-2 text-sm text-text-secondary">{t("nationalId.revokeWarning")}</p>
            <p className="mt-2 text-xs text-text-muted">{t("nationalId.documentLabel")} #{detail.id} · {detail.userFullName}</p>
            <div className="mt-4">
              <OperationsFilterField label={t("nationalId.revokeReasonLabel")}>
                <textarea
                  value={revokeReason}
                  onChange={(event) => setRevokeReason(event.target.value)}
                  rows={3}
                  placeholder={t("nationalId.revokeReasonPlaceholder")}
                  className="w-full rounded-md border border-ui-border px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
                />
              </OperationsFilterField>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <Button type="button" variant="secondary" disabled={isRevoking} onClick={() => setRevokeOpen(false)}>{t("nationalId.revokeCancel")}</Button>
              <Button type="button" variant="danger" isLoading={isRevoking} disabled={!revokeReason.trim() || isRevoking} onClick={() => void runRevoke()}>{t("nationalId.revokeConfirm")}</Button>
            </div>
          </div>
        </div>, window.document.body
      )}

      <TestOcrModal
        open={ocrUploadOpen}
        onClose={() => setOcrUploadOpen(false)}
        mode="cccd"
        title={`${t("nationalId.ocrCheckTitle")} · ${t("nationalId.documentLabel")}`}
        runTest={(file) => testNationalIdOcrUpload(scope, file)}
      />
    </div>
  );
}
