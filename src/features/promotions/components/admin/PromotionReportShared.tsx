import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { AlertCircle, BadgePercent, Check, ChevronLeft, ChevronRight, Clock3, Coins, type LucideIcon } from "lucide-react";
import Alert from "@/components/common/Alert";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import { getFormatLocale } from "@/i18n/formatLocale";
import { getApiErrorMessage } from "@/services/apiClient";
import type { Promotion } from "../../types";
import type { PromotionReportMetrics, PromotionReportResponse } from "../../types/reports";
import { canAdminReview, promotionStatus } from "../../promotionReportUtils";

export const panelClass = "min-w-0 rounded-2xl border border-ui-border bg-surface-card";
export const inputClass = "h-10 w-full rounded-lg border border-ui-border-strong bg-surface-card px-3 text-sm text-text-primary outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20";
export const toneClasses: Record<string, string> = {
  active: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  upcoming: "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300",
  pending: "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
  rejected: "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
  ended: "bg-surface-subtle text-text-muted", paused: "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
  full: "bg-brand-50 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300",
};
export function usePromotionFormat() {
  const locale = getFormatLocale();
  return {
    number: (n: number) => new Intl.NumberFormat(locale).format(n),
    money: (n: number) => new Intl.NumberFormat(locale, { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(n),
    date: (value?: string | null) => value ? new Intl.DateTimeFormat(locale, { dateStyle: "short", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(value.length === 10 ? `${value}T00:00:00+07:00` : value)) : "—",
  };
}

export function usePromotionQuery<T>(key: string, loader: (signal: AbortSignal) => Promise<T>) {
  const loaderRef = useRef(loader);
  loaderRef.current = loader;
  const [result, setResult] = useState<{ key: string; data: T | null; loading: boolean; error: unknown }>({ key, data: null, loading: true, error: null });
  useEffect(() => {
    const abort = new AbortController();
    setResult({ key, data: null, loading: true, error: null });
    loaderRef.current(abort.signal).then((data) => {
      if (!abort.signal.aborted) setResult({ key, data, loading: false, error: null });
    }).catch((error: unknown) => {
      if (!abort.signal.aborted) setResult({ key, data: null, loading: false, error });
    });
    return () => abort.abort();
  }, [key]);
  return result.key === key ? result : { data: null, loading: true, error: null };
}

export function QueryState({ loading, error, retry }: { loading: boolean; error: unknown; retry?: () => void }) {
  const { t } = useTranslation("promotionAdmin");
  if (loading) return <div role="status" className="flex justify-center gap-3 p-12 text-sm text-text-muted"><LoadingSpinner variant="inline" className="h-5 w-5" />{t("loading")}</div>;
  if (error) return <Alert variant="error"><span>{getApiErrorMessage(error, t("loadError"))}</span>{retry && <button className="ml-3 underline" onClick={retry}>{t("retry")}</button>}</Alert>;
  return null;
}

export function Panel({ title, description, action, children }: { title: string; description?: string; action?: ReactNode; children: ReactNode }) {
  return <section className={panelClass}><div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-4 pt-5"><div><h2 className="font-semibold text-text-primary">{title}</h2>{description && <p className="mt-1 text-xs leading-5 text-text-muted">{description}</p>}</div>{action}</div>{children}</section>;
}
export function Badge({ children, tone = "ended" }: { children: ReactNode; tone?: string }) {
  return <span className={`inline-flex max-w-full items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium ${toneClasses[tone] ?? toneClasses.ended}`}>{children}</span>;
}
export function StatusBadges({ item, userId }: { item: Promotion; userId?: number }) {
  const { t } = useTranslation("promotionAdmin");
  const status = promotionStatus(item);
  return <div className="flex flex-wrap gap-1.5"><Badge tone={status}>{t(`status.${status}`)}</Badge><Badge tone={item.approvalStatus === "Approved" ? "active" : item.approvalStatus === "Rejected" ? "rejected" : "pending"}>{t(`approval.${item.approvalStatus}`)}</Badge>{item.approvalStatus === "PendingAdmin" && !canAdminReview(item, userId) && item.createdByUserId === userId && <span className="w-full text-[11px] text-text-muted">{t("selfReviewHint")}</span>}</div>;
}
export function MetricCard({ label, value, note, icon: Icon = Coins }: { label: string; value: string; note?: string; icon?: LucideIcon }) {
  return <div className={`${panelClass} p-4 sm:p-5`}><div className="flex items-start justify-between gap-2"><p className="text-xs leading-5 text-text-secondary">{label}</p><span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-950/30 dark:text-brand-300"><Icon className="h-4 w-4" /></span></div><p className="mt-3 break-words text-xl font-bold tabular-nums tracking-tight text-text-primary sm:text-2xl">{value}</p>{note && <p className="mt-2 text-[11px] leading-5 text-text-muted">{note}</p>}</div>;
}
export function ReportMetrics({ metrics: m }: { metrics: PromotionReportMetrics }) {
  const { t } = useTranslation("promotionAdmin");
  const { number, money } = usePromotionFormat();
  return <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
    <MetricCard label={t("held")} value={number(m.held)} note={t("heldHelp")} icon={Clock3} />
    <MetricCard label={t("completed")} value={number(m.completed)} note={t("totalApplications", { count: m.total })} icon={Check} />
    <MetricCard label={t("discount")} value={money(m.discount)} note={t("split", { system: money(m.systemShare), owner: money(m.ownerShare) })} />
    <MetricCard label={t("average")} value={money(m.completed ? m.discount / m.completed : 0)} note={t("completedOnly")} icon={BadgePercent} />
  </div>;
}
export function Pagination({ page, pageSize, total, onChange }: { page: number; pageSize: number; total: number; onChange: (page: number) => void }) {
  const { t } = useTranslation("promotionAdmin");
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ui-border px-5 py-4 text-xs text-text-muted"><span>{t("pagination", { from: total ? (page - 1) * pageSize + 1 : 0, to: Math.min(page * pageSize, total), total })}</span><div className="flex items-center gap-3"><button aria-label={t("previous")} className="rounded-lg border border-ui-border p-2 disabled:opacity-40" disabled={page <= 1} onClick={() => onChange(page - 1)}><ChevronLeft className="h-4 w-4" /></button><span>{page} / {pages}</span><button aria-label={t("next")} className="rounded-lg border border-ui-border p-2 disabled:opacity-40" disabled={page >= pages} onClick={() => onChange(page + 1)}><ChevronRight className="h-4 w-4" /></button></div></div>;
}

export function AttributionNote({ other = 0 }: { other?: number }) {
  const { t } = useTranslation("promotionAdmin");
  return <div className="flex gap-2 rounded-xl border border-ui-border bg-surface-card p-4 text-xs leading-6 text-text-muted"><AlertCircle className="mt-1 h-4 w-4 shrink-0" /><div>{t("attributionNote")}{other > 0 && <p className="mt-1 text-amber-700 dark:text-amber-300">{t("otherWarning", { count: other })}</p>}</div></div>;
}

export function UsageTrend({ report }: { report: PromotionReportResponse }) {
  const { t } = useTranslation("promotionAdmin");
  const { number } = usePromotionFormat();
  const points = report.trend;
  const width = Math.max(600, points.length * 14 + 60);
  const max = Math.max(1, ...points.map((p) => p.metrics.completed + p.metrics.held));
  const step = Math.max(1, Math.ceil(points.length / 7));
  const slot = (width - 55) / Math.max(1, points.length);
  return <Panel title={t("trend")} description={t("trendHelp")} action={<Badge tone="upcoming">{t(report.granularity === "Month" ? "monthly" : "daily")}</Badge>}>
    <div className="flex gap-4 px-5 pb-3 text-xs text-text-muted"><span><i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm bg-purple-600" />{t("completedShort")}</span><span><i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm bg-purple-200" />{t("held")}</span></div>
    <div className="overflow-x-auto px-4 pb-5"><svg role="img" aria-label={t("trend")} viewBox={`0 0 ${width} 225`} className="min-w-[540px] w-full text-text-muted"><title>{t("trendHelp")}</title>
      {[0, .5, 1].map((fraction) => <g key={fraction}><line x1="42" x2={width - 10} y1={180 - fraction * 160} y2={180 - fraction * 160} stroke="currentColor" opacity=".15" /><text x="35" y={184 - fraction * 160} textAnchor="end" fill="currentColor" fontSize="10">{number(Math.ceil(max * fraction))}</text></g>)}
      {points.map((p, i) => {
        const x = 44 + i * slot;
        const heldHeight = p.metrics.held / max * 160;
        const completedHeight = p.metrics.completed / max * 160;
        const label = p.period.length === 7 ? p.period.split("-").reverse().join("/") : p.period.slice(5).split("-").reverse().join("/");
        return <g key={p.period}><title>{`${p.period} · ${t("completedShort")}: ${p.metrics.completed} · ${t("held")}: ${p.metrics.held}`}</title><rect x={x} y={180 - heldHeight} width={Math.max(2, slot * .58)} height={heldHeight} fill="#e9d5ff" /><rect x={x} y={180 - heldHeight - completedHeight} width={Math.max(2, slot * .58)} height={completedHeight} rx="1" fill="#9333ea" />{(i % step === 0 || i === points.length - 1) && <text x={x} y="205" fill="currentColor" fontSize="10" textAnchor={i === points.length - 1 ? "end" : "start"}>{label}</text>}</g>;
      })}
    </svg></div>
  </Panel>;
}

export function FundingDonut({ metrics: m }: { metrics: PromotionReportMetrics }) {
  const { t } = useTranslation("promotionAdmin");
  const { money } = usePromotionFormat();
  const total = m.systemShare + m.ownerShare;
  const ratio = total ? m.systemShare / total * 100 : 0;
  return <Panel title={t("fundingSplit")} description={t("completedOnly")}>
    <div className="mx-auto my-4 grid h-44 w-44 place-items-center rounded-full" role="img" aria-label={`${t("funding.System")}: ${money(m.systemShare)}; ${t("funding.Owner")}: ${money(m.ownerShare)}`} style={{ background: total ? `conic-gradient(#9333ea ${ratio}%, #14b8a6 ${ratio}% 100%)` : "var(--color-surface-subtle, #e5e7eb)" }}><div className="grid h-32 w-32 content-center rounded-full bg-surface-card text-center"><span className="text-xs text-text-muted">{t("discount")}</span><strong className="mt-2 px-2 text-lg tabular-nums text-text-primary">{money(m.discount)}</strong></div></div>
    <dl className="space-y-3 px-5 pb-5 text-xs">{[["System", m.systemShare, "bg-purple-600"], ["Owner", m.ownerShare, "bg-teal-500"]].map(([funding, amount, color]) => <div key={String(funding)} className="flex flex-wrap items-center justify-between gap-2"><dt className="text-text-muted"><i className={`mr-1.5 inline-block h-2 w-2 rounded-full ${color}`} />{t(`funding.${funding}`)}</dt><dd className="font-medium tabular-nums text-text-primary">{money(Number(amount))} <span className="ml-1 text-text-muted">{total ? Math.round(Number(amount) / total * 100) : 0}%</span></dd></div>)}</dl>
  </Panel>;
}
