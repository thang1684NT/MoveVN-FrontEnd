import { CarFront, Check, Clock3, FileSearch, ShieldCheck, UserRound, CalendarDays, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { statusLabels, type TargetType, type ViolationStatus } from "./violationService";

export function TargetIcon({ type, className = "" }: { type: TargetType; className?: string }) {
  const Icon = { User: UserRound, Vehicle: CarFront, Booking: CalendarDays }[type];
  return <span className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 ring-1 ring-inset ring-brand-100 dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-400/20 ${className}`}><Icon size={22} strokeWidth={1.7} aria-hidden="true" /></span>;
}
const statusStyles: Record<ViolationStatus, string> = {
  Open: "bg-amber-50 text-amber-800 ring-amber-200/70 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/20",
  InReview: "bg-blue-50 text-blue-700 ring-blue-200/70 dark:bg-blue-500/10 dark:text-blue-300 dark:ring-blue-400/20",
  Resolved: "bg-rose-50 text-rose-700 ring-rose-200/70 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-400/20",
  Rejected: "bg-surface-subtle text-text-secondary ring-slate-200 dark:bg-surface-elevated dark:text-text-secondary dark:ring-white/10",
};
export function StatusBadge({ status }: { status: ViolationStatus }) {
  const { t } = useTranslation("violations");
  return <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-inset ${statusStyles[status]}`}><span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />{t(`status.${status}`, { defaultValue: statusLabels[status] })}</span>;
}
export function SectionTitle({ icon: Icon, children, extra }: { icon: LucideIcon; children: ReactNode; extra?: ReactNode }) {
  return <div className="flex items-center justify-between gap-3"><h2 className="flex items-center gap-2.5 font-semibold"><Icon size={18} className="shrink-0 text-brand-500 dark:text-brand-300" aria-hidden="true" />{children}</h2>{extra}</div>;
}
export function ReviewProgress({ status }: { status: ViolationStatus }) {
  const { t } = useTranslation("violations");
  const current = status === "Open" ? 0 : status === "InReview" ? 1 : 2;
  return <ol aria-label={t("ui.reviewStepsLabel")} className="grid grid-cols-3 gap-2 border-t border-ui-border pt-5 dark:border-ui-border">{([[Clock3, "ui.stepReceived"], [FileSearch, "ui.stepVerify"], [ShieldCheck, "ui.stepConclusion"]] as [LucideIcon, string][]).map(([Icon, label], index) => <li key={label} aria-current={index === current ? "step" : undefined} className={`flex min-w-0 items-center gap-2 text-xs sm:text-sm ${index <= current ? "text-brand-700 dark:text-brand-300" : "text-text-muted dark:text-text-muted"}`}><span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${index === current ? "bg-brand-600 text-white shadow-sm " : index < current ? "bg-brand-50 dark:bg-brand-500/10" : "bg-surface-subtle dark:bg-surface-elevated"}`}>{index < current ? <Check size={14} /> : <Icon size={14} />}</span><span className={index === current ? "font-semibold" : ""}>{t(label)}</span></li>)}</ol>;
}
export function Notice({ children, danger = false }: { children: ReactNode; danger?: boolean }) {
  return <div className={`flex items-start gap-3 rounded-xl border p-4 text-sm leading-6 ${danger ? "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-200" : "border-amber-200/80 bg-amber-50/80 text-amber-900 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200"}`}><ShieldCheck size={19} className="mt-0.5 shrink-0" aria-hidden="true" /><div className="min-w-0">{children}</div></div>;
}
export function LoadingCards() {
  const { t } = useTranslation("violations");
  return <div role="status" className="space-y-4 rounded-2xl border border-ui-border bg-surface-card p-6 dark:border-ui-border dark:bg-surface-elevated"><span className="text-sm text-text-muted dark:text-text-muted">{t("ui.loading")}</span>{[1, 2, 3].map(n => <div key={n} aria-hidden="true" className="flex animate-pulse gap-4 border-t border-ui-border pt-4 dark:border-ui-border"><div className="h-12 w-12 shrink-0 rounded-xl bg-surface-subtle dark:bg-surface-elevated" /><div className="flex-1 space-y-3 py-1"><div className="h-3 w-2/3 rounded bg-surface-subtle dark:bg-surface-elevated" /><div className="h-3 w-1/3 rounded bg-surface-subtle dark:bg-surface-elevated" /></div></div>)}</div>;
}
export function EvidencePreview({ url, index }: { url: string; index: number }) {
  const { t } = useTranslation("violations");
  return <a href={url} target="_blank" rel="noopener noreferrer" className="group flex min-w-0 items-center gap-3 rounded-xl border border-ui-border p-2 transition hover:border-brand-300 hover:bg-brand-50/40 focus-visible:outline-brand-500 dark:border-ui-border dark:hover:bg-surface-elevated"><span className="relative flex h-14 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface-subtle text-text-muted dark:bg-surface-elevated"><FileSearch size={20} aria-hidden="true" /><img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full object-cover" onError={e => { e.currentTarget.style.display = "none"; }} /></span><span className="min-w-0 text-sm font-medium text-brand-700 dark:text-brand-300">{t("ui.evidenceOpen", { index: index + 1 })}<span className="mt-1 block text-xs font-normal text-text-muted dark:text-text-muted">{t("ui.evidenceOriginal")}</span></span></a>;
}
