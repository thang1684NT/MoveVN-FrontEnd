import { AlertCircle, ArrowUpRight, RefreshCw, type LucideIcon } from "lucide-react";
import { useId, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Skeleton } from "@/components/common/Skeleton";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import { cn } from "@/utils/cn";
import { dashboardButton, formatCount, formatWorkTime } from "./dashboardFormat";
import "./operationsDashboard.css";

export function DashboardMasthead({ title, description, icon: Icon, children }: {
  title: string; description: string; icon: LucideIcon; children: ReactNode;
}) {
  return (
    <header className="ops-dash-masthead">
      <div className="relative flex min-w-0 items-start gap-4">
        <span className="ops-dash-icon !size-11"><Icon size={23} aria-hidden="true" /></span>
        <div className="min-w-0">
          <h1 className="text-2xl font-bold leading-tight text-text-primary">{title}</h1>
          <p className="mt-1 max-w-xl text-sm leading-relaxed text-text-secondary">{description}</p>
        </div>
      </div>
      <div className="relative flex w-full flex-col items-start gap-2 sm:w-auto sm:items-end">{children}</div>
    </header>
  );
}

export function LiveDashboardControls({ connection, updatedAt, busy, error, refresh }: {
  connection: "connecting" | "live" | "periodic"; updatedAt: number | null; busy: boolean; error: boolean; refresh: () => void;
}) {
  const { t } = useTranslation("operationsDashboard");
  const state = error ? "stale" : connection;
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-ui-border bg-surface-card px-3 text-xs font-semibold text-text-secondary" role="status">
          <span className={cn("size-2 rounded-full", state === "live" ? "bg-emerald-500" : "bg-amber-500")} />
          {t(`connection.${state}`)}
        </span>
        <button type="button" onClick={refresh} disabled={busy} className={cn(dashboardButton, "!min-h-9 !text-xs")}>
          {busy ? <LoadingSpinner variant="inline" className="h-3.5 w-3.5" /> : <RefreshCw className="size-3.5" />} {t("refresh")}
        </button>
      </div>
      {updatedAt !== null && <p className="text-xs text-text-muted">{t("updated", { time: formatWorkTime(updatedAt, { hour: "2-digit", minute: "2-digit", second: "2-digit" }) })}</p>}
    </>
  );
}

export function DashboardMetric({ icon: Icon, label, value, detail, tone = "brand", trend, trendLabel, trendDescription, onClick }: {
  icon: LucideIcon; label: string; value: number | string; detail: string; tone?: string;
  trend?: number[]; trendLabel?: string; trendDescription?: string; onClick?: () => void;
}) {
  const gradient = useId();
  const { t } = useTranslation("operationsDashboard");
  const Tag = onClick ? "button" : "div";
  const displayValue = typeof value === "number" ? formatCount(value) : value;
  const metricClass = cn("ops-dash-metric ops-dash-card text-left", onClick && "hover:border-brand-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500");
  if (!trend) return <Tag type={onClick ? "button" : undefined} onClick={onClick} className={metricClass} data-tone={tone}>
    <span className="ops-dash-icon"><Icon size={19} aria-hidden="true" /></span>
    <span className="mt-3 block text-sm font-medium text-text-secondary">{label}</span>
    <strong className="mt-1 block text-3xl font-bold leading-none tabular-nums text-text-primary">{displayValue}</strong>
    <span className="mt-2 block text-xs leading-relaxed text-text-muted">{detail}</span>
  </Tag>;

  const max = Math.max(1, ...trend);
  const points = trend.map((point, index) => `${3 + index * 114 / Math.max(1, trend.length - 1)},${25 - point / max * 21}`);
  const chartLabel = trendDescription ?? t("metrics.trendBasis");
  return (
    <Tag type={onClick ? "button" : undefined} onClick={onClick} className={cn(metricClass, "ops-dash-metric-trend")} data-tone={tone}>
      <span className="flex min-w-0 items-center gap-2.5">
        <span className="ops-dash-icon !size-8 !rounded-lg"><Icon size={16} aria-hidden="true" /></span>
        <span className="min-w-0 flex-1 break-words text-sm font-semibold leading-tight text-text-secondary">{label}</span>
        {onClick && <ArrowUpRight size={14} className="hidden shrink-0 text-text-muted sm:block" aria-hidden="true" />}
      </span>
      <span className="ops-dash-metric-main">
        <span className="min-w-0">
          <strong className="block text-3xl font-bold leading-none tabular-nums text-text-primary">{displayValue}</strong>
          <span className="mt-1.5 block text-xs leading-snug text-text-muted">{detail}</span>
        </span>
        <span className="ops-dash-metric-chart" title={points.length > 1 ? chartLabel : t("noChartData")}>
          {points.length > 1 ? <svg viewBox="0 0 120 28" preserveAspectRatio="none" role="img" aria-label={`${chartLabel}: ${trend.map(formatCount).join(", ")}`}>
            <defs><linearGradient id={gradient} x1="0" y1="0" x2="0" y2="100%"><stop stopColor="currentColor" stopOpacity=".24" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></linearGradient></defs>
            <polygon points={`3,27 ${points.join(" ")} 117,27`} fill={`url(#${gradient})`} />
            <polyline points={points.join(" ")} vectorEffect="non-scaling-stroke" />
          </svg> : <span className="ops-dash-trend-unavailable" aria-hidden="true" />}
          <span className="ops-dash-trend-caption" aria-hidden="true">{trendLabel}</span>
        </span>
      </span>
    </Tag>
  );
}

export function DashboardPanel({ title, subtitle, action, icon: Icon, children, className, tone }: {
  title: string; subtitle?: string; action?: ReactNode; icon: LucideIcon; children: ReactNode; className?: string;
  tone?: "brand" | "teal" | "sky" | "amber" | "rose";
}) {
  return (
    <section className={cn("ops-dash-card min-w-0", className)} data-tone={tone}>
      <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="ops-dash-icon"><Icon size={18} aria-hidden="true" /></span>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-text-primary">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs leading-relaxed text-text-muted">{subtitle}</p>}
          </div>
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

export function DashboardLoading() {
  const { t } = useTranslation("operationsDashboard");
  return <div role="status" aria-label={t("loading")} className="space-y-5">
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-32 rounded-2xl" />)}
    </div>
    <Skeleton className="h-72 rounded-2xl" />
  </div>;
}

export function DashboardError({ retry }: { retry: () => void }) {
  const { t } = useTranslation("operationsDashboard");
  return <div className="ops-dash-card flex min-h-52 flex-col items-center justify-center gap-4 p-6 text-center" role="alert">
    <AlertCircle className="size-6 text-rose-500" />
    <p className="font-semibold text-text-primary">{t("loadError")}</p>
    <button type="button" className={dashboardButton} onClick={retry}>{t("retry")}</button>
  </div>;
}
