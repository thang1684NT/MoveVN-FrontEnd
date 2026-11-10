import OperationsHero from "@/components/operations/OperationsHero";
import { useEffect, useState, type ComponentType } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import Button from "@/components/common/Button";
import { getApiErrorMessage } from "@/services/apiClient";
import { Skeleton } from "@/components/common/Skeleton";
import { getDriverLicenseVerifications } from "@/features/driverLicenses/services/driverLicenseService";
import { getAdminVehicleModerationOverview } from "@/features/vehicles/services/vehicleService";
import type { VehicleModerationChartPoint, VehicleModerationOverviewResponse } from "@/features/vehicles/types";
import { getFormatLocale } from "@/i18n/formatLocale";
import {
  AlertCircle, BarChart3, CheckCircle, Clock, FileBadge, FileText, ShieldAlert,
  ClipboardList, ArrowRight, Car, TrendingUp, XCircle, Activity,
} from "lucide-react";

function compactNumber(value: number) {
  return value.toLocaleString(getFormatLocale());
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
  const { t } = useTranslation("admin");
  const total = data.reduce((sum, item) => sum + item.value, 0);

  function statusLabel(label: string) {
    const map: Record<string, string> = {
      Pending: t("moderationDashboard.statuses.Pending"),
      Approved: t("moderationDashboard.statuses.Approved"),
      Rejected: t("moderationDashboard.statuses.Rejected"),
      Hidden: t("moderationDashboard.statuses.Hidden"),
      Verified: t("moderationDashboard.statuses.Verified"),
      NeedMoreInfo: t("moderationDashboard.statuses.NeedMoreInfo"),
      ManualReview: t("moderationDashboard.statuses.ManualReview"),
      Failed: t("moderationDashboard.statuses.Failed"),
    };
    return map[label] ?? label;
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
          <p className="text-xs text-text-muted">{t("moderationDashboard.records", { value: compactNumber(total) })}</p>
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
        {data.length === 0 && <p className="py-6 text-center text-sm text-text-muted">{t("ui.noData")}</p>}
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

export default function AdminModerationDashboardPage() {
  const { t } = useTranslation("admin");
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
    getAdminVehicleModerationOverview()
      .then((data) => { if (!cancelled) setOverview(data ?? null); })
      .catch((error) => { if (!cancelled) setLoadError(getApiErrorMessage(error, t("moderationDashboard.loadError"))); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [retryKey, t]);

  useEffect(() => {
    async function load() {
      try {
        const results = await Promise.all(
          DL_STATUS_LIST.map((s) => getDriverLicenseVerifications("admin", { status: s, page: 1, pageSize: 1 }))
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
          <Skeleton className="h-7 w-56" />
          <Skeleton className="mt-2 h-4 w-80" />
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
        </div>
        <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
          <div className="space-y-4">
            <Skeleton className="h-64 rounded-xl" />
            <Skeleton className="h-64 rounded-xl" />
          </div>
          <Skeleton className="h-80 rounded-xl" />
        </div>
      </div>
    );
  }

  if (loadError || !overview) return <section role="alert" className="ui-card space-y-4"><h1 className="ui-page-heading">{t("moderationDashboard.heading")}</h1><p className="text-sm text-text-secondary">{loadError || t("moderationDashboard.noOverview")}</p><Button onClick={() => setRetryKey((key) => key + 1)}>{t("ui.retry")}</Button></section>;

  const docPending = overview.pendingDocuments;
  const docManualReview = overview.manualReviewDocuments;
  const docNeedInfo = overview.needMoreInfoDocuments;
  const docFailed = overview.failedDocuments;
  const docVerified = overview.verifiedDocuments;
  const docRejected = overview.rejectedDocuments;
  const docWorkload = docPending + docManualReview + docNeedInfo + docFailed;
  const listingWorkload = overview.pendingListings;

  const stats = [
    { label: t("moderationDashboard.stats.documentsPending"), value: docWorkload, tone: "bg-amber-50 text-amber-600", icon: FileText, accent: "bg-amber-400", subtitle: t("moderationDashboard.stats.documentsSubtitle", { pending: docPending, manualReview: docManualReview }) },
    { label: t("moderationDashboard.stats.listingsPending"), value: listingWorkload, tone: "bg-blue-50 text-blue-600", icon: Clock, accent: "bg-blue-400", subtitle: overview.approvedListings > 0 ? t("moderationDashboard.stats.approvedSubtitle", { value: overview.approvedListings }) : undefined },
    { label: t("moderationDashboard.stats.needsAttention"), value: overview.overrideCandidates, tone: "bg-red-50 text-red-600", icon: ShieldAlert, accent: "bg-red-400", subtitle: t("moderationDashboard.stats.rejectedSubtitle", { value: overview.rejectedListings }) },
    { label: t("moderationDashboard.stats.resolved"), value: docVerified + overview.approvedListings, tone: "bg-emerald-50 text-emerald-600", icon: CheckCircle, accent: "bg-emerald-400", subtitle: t("moderationDashboard.stats.resolvedSubtitle", { documents: docVerified, listings: overview.approvedListings }) },
  ];

  const dlChartData: VehicleModerationChartPoint[] = dlOverview ? [
    { label: "Pending", value: dlOverview.pending },
    { label: "Verified", value: dlOverview.verified },
    { label: "NeedMoreInfo", value: dlOverview.needMoreInfo },
    { label: "Rejected", value: dlOverview.rejected },
    { label: "Failed", value: dlOverview.failed },
  ] : [];

  const summaryItems = [
    { label: t("moderationDashboard.summary.totalVehicles"), value: overview.totalVehicles, color: "text-text-primary", icon: Car },
    { label: t("moderationDashboard.summary.documentsPending"), value: docPending, color: "text-amber-700" },
    { label: t("moderationDashboard.summary.needsReview"), value: docManualReview, color: "text-orange-700" },
    { label: t("moderationDashboard.summary.needMoreInfo"), value: docNeedInfo, color: "text-amber-700" },
    { label: t("moderationDashboard.summary.failedOrRejected"), value: docFailed + docRejected, color: "text-red-700" },
    { label: t("moderationDashboard.summary.verified"), value: docVerified, color: "text-emerald-700" },
    { label: t("moderationDashboard.summary.listingsPending"), value: listingWorkload, color: "text-blue-700" },
    { label: t("moderationDashboard.summary.listingsApproved"), value: overview.approvedListings, color: "text-emerald-700" },
    { label: t("moderationDashboard.summary.listingsRejected"), value: overview.rejectedListings, color: "text-red-700" },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <OperationsHero>
<div className="min-w-0">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-brand-50 to-brand-100 shadow-sm">
            <Activity className="h-6 w-6 text-brand-600" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-text-primary">{t("moderationDashboard.title")}</h1>
            <p className="mt-0.5 text-sm text-text-muted">{t("moderationDashboard.description")}</p>
          </div>
        </div>
      </div>
      </OperationsHero>

      {/* Vehicle Metric Cards */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => (
          <MetricCard key={s.label} label={s.label} value={s.value} tone={s.tone} icon={s.icon} subtitle={s.subtitle} accent={s.accent} />
        ))}
      </div>

      {/* GPLX Section */}
      <div className="space-y-4">
        <SectionHeader icon={FileBadge} iconBg="bg-amber-50" iconColor="text-amber-600" title={t("moderationDashboard.licenseSection.title")} description={t("moderationDashboard.licenseSection.description")} />

        {dlLoading ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
          </div>
        ) : dlOverview && (
          <>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <MetricCard label={t("moderationDashboard.license.workload")} value={dlOverview.pending + dlOverview.needMoreInfo + dlOverview.failed} tone="bg-amber-50 text-amber-600" icon={FileText} accent="bg-amber-400" subtitle={t("moderationDashboard.license.pendingSubtitle", { value: dlOverview.pending })} />
              <MetricCard label={t("moderationDashboard.license.verified")} value={dlOverview.verified} tone="bg-emerald-50 text-emerald-600" icon={CheckCircle} accent="bg-emerald-400" />
              <MetricCard label={t("moderationDashboard.license.needMoreInfo")} value={dlOverview.needMoreInfo} tone="bg-blue-50 text-blue-600" icon={AlertCircle} accent="bg-blue-400" />
              <MetricCard label={t("moderationDashboard.license.rejectedOrFailed")} value={dlOverview.rejected + dlOverview.failed} tone="bg-red-50 text-red-600" icon={XCircle} accent="bg-red-400" />
            </div>

            <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
              <MiniBarChart title={t("moderationDashboard.charts.licenseStatus")} data={dlChartData} />
              <div className="ops-card rounded-xl border border-ui-border bg-surface-card p-5 shadow-sm transition-all hover:shadow-md">
                <div className="mb-4 flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-amber-50 to-amber-100">
                    <ArrowRight className="h-4.5 w-4.5 text-amber-600" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-text-primary">{t("moderationDashboard.quickNav.title")}</h2>
                    <p className="text-xs text-text-muted">{t("moderationDashboard.quickNav.description")}</p>
                  </div>
                </div>
                <div className="space-y-2.5">
                  <NavButton icon={FileText} iconBg="bg-blue-50" iconColor="text-blue-600" label={t("moderationDashboard.quickNav.documents")} onClick={() => navigate("/admin/vehicle-documents")} />
                  <NavButton icon={ClipboardList} iconBg="bg-orange-50" iconColor="text-orange-600" label={t("moderationDashboard.quickNav.listings")} onClick={() => navigate("/admin/vehicle-listings")} />
                  <NavButton icon={FileBadge} iconBg="bg-amber-50" iconColor="text-amber-600" label={t("moderationDashboard.quickNav.license")} onClick={() => navigate("/admin/driver-license-verifications")} />
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Vehicle Charts + Details */}
      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <MiniBarChart title={t("moderationDashboard.charts.documentStatus")} data={overview.documentStatusChart} />
          <MiniBarChart title={t("moderationDashboard.charts.listingStatus")} data={overview.listingStatusChart} />
        </div>

        <div className="space-y-4">
          <div className="ops-card rounded-xl border border-ui-border bg-surface-card p-5 shadow-sm transition-all hover:shadow-md">
            <div className="mb-4 flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-slate-50 to-slate-100">
                <TrendingUp className="h-4.5 w-4.5 text-text-muted" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-text-primary">{t("moderationDashboard.details.title")}</h2>
                <p className="text-xs text-text-muted">{t("moderationDashboard.details.description")}</p>
              </div>
            </div>
            <div className="space-y-1">
              {summaryItems.map((item, idx) => (
                <div
                  key={item.label}
                  className={`flex items-center justify-between rounded-lg px-3 py-2 transition-colors hover:bg-surface-base ${idx === 0 ? "bg-surface-base" : ""}`}
                >
                  <span className="flex items-center gap-2 text-sm text-text-secondary">
                    {item.icon && <item.icon className="h-3.5 w-3.5 text-text-muted" />}
                    {item.label}
                  </span>
                  <span className={`text-sm font-semibold ${item.color}`}>{compactNumber(item.value)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function NavButton({ icon: Icon, iconBg, iconColor, label, onClick }: { icon: ComponentType<{ className?: string }>; iconBg: string; iconColor: string; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group inline-flex w-full items-center gap-3 rounded-lg border border-ui-border bg-surface-card px-3 py-2.5 text-sm font-medium text-text-secondary shadow-sm transition-all hover:border-ui-border-strong hover:shadow-md hover:-translate-y-0.5"
    >
      <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${iconBg} transition-transform group-hover:scale-110`}>
        <Icon className={`h-4 w-4 ${iconColor}`} />
      </div>
      <span className="flex-1 text-left">{label}</span>
      <ArrowRight className="h-4 w-4 text-slate-300 transition-transform group-hover:translate-x-0.5" />
    </button>
  );
}
