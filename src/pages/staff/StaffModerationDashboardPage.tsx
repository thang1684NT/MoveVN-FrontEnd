import OperationsHero from "@/components/operations/OperationsHero";
import { useEffect, useState, type ComponentType } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";
import { getApiErrorMessage } from "@/services/apiClient";
import { Skeleton } from "@/components/common/Skeleton";
import { getDriverLicenseVerifications } from "@/features/driverLicenses/services/driverLicenseService";
import { getStaffVehicleModerationOverview } from "@/features/vehicles/services/vehicleService";
import type { VehicleModerationChartPoint, VehicleModerationOverviewResponse } from "@/features/vehicles/types";
import {
  AlertCircle, BarChart3, CheckCircle, ClipboardList, Clock,
  FileBadge, FileText, Play, ShieldCheck, ArrowRight, ListChecks, XCircle, Activity,
} from "lucide-react";

function compactNumber(value: number) {
  return value.toLocaleString("vi-VN");
}

function MetricCard({ label, value, tone, icon: Icon, subtitle, accent }: { label: string; value: number; tone: string; icon: ComponentType<{ className?: string }>; subtitle?: string; accent?: string }) {
  return (
    <div className="ops-card group relative overflow-hidden rounded-xl border border-ui-border bg-surface-card shadow-sm transition-all hover:shadow-md hover:-translate-y-0.5">
      {accent && <div className={`h-1 w-full ${accent}`} />}
      <div className="absolute right-0 top-0 h-24 w-24 translate-x-6 -translate-y-6 rounded-full opacity-[0.04]" />
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-text-muted">{label}</p>
            <p className="mt-2 text-2xl font-bold text-text-primary">{compactNumber(value)}</p>
            {subtitle && <p className="mt-0.5 text-xs text-text-muted">{subtitle}</p>}
          </div>
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone} transition-transform group-hover:scale-110`}>
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </div>
    </div>
  );
}

function MiniBarChart({ title, data }: { title: string; data: VehicleModerationChartPoint[] }) {
  const { t } = useTranslation("moderation");
  const total = data.reduce((sum, item) => sum + item.value, 0);

  function statusLabel(label: string) {
    const map: Record<string, string> = {
      Pending: "vehicle.status.pending", Approved: "vehicle.status.approved", Rejected: "vehicle.status.rejected",
      Hidden: "vehicle.status.hidden", Verified: "vehicle.doc.verified", NeedMoreInfo: "vehicle.doc.needMoreInfo",
      ManualReview: "vehicle.doc.manualReview", Failed: "vehicle.doc.failed",
    };
    return map[label] ? t(map[label]) : label;
  }

  function chartColor(index: number) {
    return ["bg-brand-500", "bg-emerald-500", "bg-amber-500", "bg-blue-500", "bg-red-500", "bg-slate-500"][index % 6];
  }

  function dotColor(index: number) {
    return ["bg-brand-400", "bg-emerald-400", "bg-amber-400", "bg-blue-400", "bg-red-400", "bg-slate-400"][index % 6];
  }

  return (
    <div className="ops-card rounded-xl border border-ui-border bg-surface-card p-5 shadow-sm transition-all hover:shadow-md">
      <div className="mb-5 flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-slate-50 to-slate-100">
          <BarChart3 className="h-4.5 w-4.5 text-text-muted" />
        </div>
        <div>
          <h2 className="text-sm font-semibold text-text-primary">{title}</h2>
          <p className="text-xs text-text-muted">{t("staffDash.recordCount", { count: total })}</p>
        </div>
      </div>
      <div className="space-y-3.5">
        {data.map((item, index) => {
          const percent = total > 0 ? Math.round((item.value / total) * 100) : 0;
          return (
            <div key={item.label} className="space-y-1.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${dotColor(index)}`} />
                  <span className="text-xs font-medium text-text-secondary">{statusLabel(item.label)}</span>
                </div>
                <span className="text-xs font-semibold text-text-primary">{compactNumber(item.value)}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-surface-subtle">
                <div
                  className={`h-full rounded-full ${chartColor(index)} transition-all duration-500`}
                  style={{ width: `${percent}%` }}
                />
              </div>
            </div>
          );
        })}
        {data.length === 0 && <p className="py-6 text-center text-sm text-text-muted">{t("staffDash.noData")}</p>}
      </div>
    </div>
  );
}

function SectionHeader({ icon: Icon, iconBg, iconColor, title, description }: { icon: ComponentType<{ className?: string }>; iconBg: string; iconColor: string; title: string; description: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${iconBg}`}>
        <Icon className={`h-5 w-5 ${iconColor}`} />
      </div>
      <div>
        <h2 className="text-lg font-bold text-text-primary">{title}</h2>
        <p className="text-sm text-text-muted">{description}</p>
      </div>
    </div>
  );
}

const DL_STATUS_LIST = ["Pending", "Verified", "NeedMoreInfo", "Rejected", "Failed"];

export default function StaffModerationDashboardPage() {
  const { t } = useTranslation("moderation");
  const navigate = useNavigate();
  const [overview, setOverview] = useState<VehicleModerationOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [retryKey, setRetryKey] = useState(0);
  const [dlOverview, setDlOverview] = useState<{ pending: number; verified: number; needMoreInfo: number; rejected: number; failed: number } | null>(null);
  const [dlLoading, setDlLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError("");
    getStaffVehicleModerationOverview()
      .then((data) => { if (!cancelled) setOverview(data ?? null); })
      .catch((error) => { if (!cancelled) setLoadError(getApiErrorMessage(error, t("staffDash.loadError"))); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [retryKey, t]);

  useEffect(() => {
    async function load() {
      try {
        const results = await Promise.all(
          DL_STATUS_LIST.map((s) => getDriverLicenseVerifications("staff", { status: s, page: 1, pageSize: 1 }))
        );
        setDlOverview({
          pending: results[0].totalCount,
          verified: results[1].totalCount,
          needMoreInfo: results[2].totalCount,
          rejected: results[3].totalCount,
          failed: results[4].totalCount,
        });
      } catch {
        setDlOverview(null);
      } finally {
        setDlLoading(false);
      }
    }
    void load();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="ops-card rounded-xl border border-ui-border bg-surface-card p-6 shadow-sm">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="mt-2 h-4 w-64" />
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
        </div>
        <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-80 rounded-xl" />
        </div>
      </div>
    );
  }

  if (loadError || !overview) return <section role="alert" className="ui-card space-y-4"><h1 className="ui-page-heading">{t("staffDash.overviewTitle")}</h1><p className="text-sm text-text-secondary">{loadError || t("staffDash.noOverview")}</p><Button onClick={() => setRetryKey((key) => key + 1)}>{t("staffDash.retry")}</Button></section>;

  const docPending = overview.pendingDocuments;
  const docManualReview = overview.manualReviewDocuments;
  const docNeedInfo = overview.needMoreInfoDocuments;
  const docFailed = overview.failedDocuments;
  const docVerified = overview.verifiedDocuments;
  const docRejected = overview.rejectedDocuments;
  const docWorkload = docPending + docManualReview + docNeedInfo + docFailed;

  const taskCards = [
    { label: t("staffDash.docWorkload"), value: docWorkload, tone: "bg-amber-50 text-amber-600", icon: FileText, accent: "bg-amber-400", subtitle: t("staffDash.needReviewCount", { count: docManualReview }) },
    { label: t("staffDash.pendingListings"), value: overview.pendingListings, tone: "bg-blue-50 text-blue-600", icon: Clock, accent: "bg-blue-400", subtitle: t("staffDash.approvedCount", { count: overview.approvedListings }) },
    { label: t("staffDash.needMoreInfo"), value: docNeedInfo, tone: "bg-orange-50 text-orange-600", icon: AlertCircle, accent: "bg-orange-400", subtitle: t("staffDash.failedCount", { count: docFailed }) },
  ];

  const dlChartData: VehicleModerationChartPoint[] = dlOverview ? [
    { label: "Pending", value: dlOverview.pending },
    { label: "Verified", value: dlOverview.verified },
    { label: "NeedMoreInfo", value: dlOverview.needMoreInfo },
    { label: "Rejected", value: dlOverview.rejected },
    { label: "Failed", value: dlOverview.failed },
  ] : [];

  const statsList = [
    { label: t("staffDash.docVerified"), value: docVerified, color: "text-emerald-700" },
    { label: t("staffDash.listingsApproved"), value: overview.approvedListings, color: "text-emerald-700" },
    { label: t("staffDash.docNeedInfo"), value: docNeedInfo, color: "text-amber-700" },
    { label: t("staffDash.rejectedFailed"), value: docRejected + docFailed + overview.rejectedListings, color: "text-red-700" },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <OperationsHero showIcon={false}>
<div className="min-w-0">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-brand-50 to-brand-100 shadow-sm">
            <Activity className="h-6 w-6 text-brand-600" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-text-primary">{t("staffDash.title")}</h1>
            <p className="mt-0.5 text-sm text-text-muted">{t("staffDash.description")}</p>
          </div>
        </div>
      </div>
      </OperationsHero>

      {/* Task Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        {taskCards.map((s) => (
          <MetricCard key={s.label} label={s.label} value={s.value} tone={s.tone} icon={s.icon} subtitle={s.subtitle} accent={s.accent} />
        ))}
      </div>

      {/* GPLX Section */}
      <div className="space-y-4">
        <SectionHeader icon={FileBadge} iconBg="bg-amber-50" iconColor="text-amber-600" title={t("staffDash.dlSectionTitle")} description={t("staffDash.dlSectionDesc")} />

        {dlLoading ? (
          <div className="grid gap-4 md:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
          </div>
        ) : dlOverview && (
          <>
            <div className="grid gap-4 md:grid-cols-3">
              <MetricCard label={t("staffDash.dlWorkload")} value={dlOverview.pending + dlOverview.needMoreInfo + dlOverview.failed} tone="bg-amber-50 text-amber-600" icon={FileText} accent="bg-amber-400" subtitle={t("staffDash.pendingCount", { count: dlOverview.pending })} />
              <MetricCard label={t("staffDash.verified")} value={dlOverview.verified} tone="bg-emerald-50 text-emerald-600" icon={CheckCircle} accent="bg-emerald-400" />
              <MetricCard label={t("staffDash.rejectedFailed")} value={dlOverview.rejected + dlOverview.failed} tone="bg-red-50 text-red-600" icon={XCircle} accent="bg-red-400" />
            </div>

            <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
              <MiniBarChart title={t("staffDash.dlChartTitle")} data={dlChartData} />
              <div className="ops-card rounded-xl border border-ui-border bg-surface-card p-5 shadow-sm transition-all hover:shadow-md">
                <div className="mb-4 flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-amber-50 to-amber-100">
                    <Play className="h-4.5 w-4.5 text-amber-600" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-text-primary">{t("staffDash.startReview")}</h2>
                    <p className="text-xs text-text-muted">{t("staffDash.startReviewDesc")}</p>
                  </div>
                </div>
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => navigate("/staff/vehicle-documents")}
                    className="group inline-flex w-full items-center gap-3 rounded-lg border border-blue-200 bg-blue-50 px-3 py-3 text-sm font-medium text-blue-700 shadow-sm transition-all hover:bg-blue-100 hover:shadow-md hover:-translate-y-0.5"
                  >
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-card shadow-sm transition-transform group-hover:scale-110">
                      <FileText className="h-4 w-4 text-blue-600" />
                    </div>
                    <span className="flex-1 text-left font-semibold">{t("staffDash.reviewDocs")}</span>
                    <ArrowRight className="h-4 w-4 text-blue-400 transition-transform group-hover:translate-x-0.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate("/staff/vehicle-listings")}
                    className="group inline-flex w-full items-center gap-3 rounded-lg border border-orange-200 bg-orange-50 px-3 py-3 text-sm font-medium text-orange-700 shadow-sm transition-all hover:bg-orange-100 hover:shadow-md hover:-translate-y-0.5"
                  >
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-card shadow-sm transition-transform group-hover:scale-110">
                      <ClipboardList className="h-4 w-4 text-orange-600" />
                    </div>
                    <span className="flex-1 text-left font-semibold">{t("staffDash.reviewListings")}</span>
                    <ArrowRight className="h-4 w-4 text-orange-400 transition-transform group-hover:translate-x-0.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate("/staff/driver-license-verifications")}
                    className="group inline-flex w-full items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-3 text-sm font-medium text-amber-700 shadow-sm transition-all hover:bg-amber-100 hover:shadow-md hover:-translate-y-0.5"
                  >
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-card shadow-sm transition-transform group-hover:scale-110">
                      <FileBadge className="h-4 w-4 text-amber-600" />
                    </div>
                    <span className="flex-1 text-left font-semibold">{t("staffDash.reviewDl")}</span>
                    <ArrowRight className="h-4 w-4 text-amber-400 transition-transform group-hover:translate-x-0.5" />
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Vehicle Chart + Stats */}
      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <MiniBarChart title={t("staffDash.docChartTitle")} data={overview.documentStatusChart} />
        <div className="space-y-4">
          <div className="ops-card rounded-xl border border-ui-border bg-surface-card p-5 shadow-sm transition-all hover:shadow-md">
            <div className="mb-4 flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-50 to-emerald-100">
                <ListChecks className="h-4.5 w-4.5 text-emerald-600" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-text-primary">{t("staffDash.statsTitle")}</h2>
                <p className="text-xs text-text-muted">{t("staffDash.statsDesc")}</p>
              </div>
            </div>
            <div className="space-y-1">
              {statsList.map((s) => (
                <div
                  key={s.label}
                  className="flex items-center justify-between rounded-lg px-3 py-2 transition-colors hover:bg-surface-base"
                >
                  <span className="text-sm text-text-secondary">{s.label}</span>
                  <span className={`text-sm font-semibold ${s.color}`}>{compactNumber(s.value)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
