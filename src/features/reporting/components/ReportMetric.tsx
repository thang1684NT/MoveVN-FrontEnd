import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

const tones = {
  slate: "bg-surface-subtle text-text-secondary", brand: "bg-brand-50 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300",
  blue: "bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-300", emerald: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300",
  amber: "bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300", rose: "bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-300",
};

export default function ReportMetric({ label, value, icon: Icon, description, tone = "slate", highlight = false }: { label: string; value: ReactNode; icon: LucideIcon; description?: ReactNode; tone?: keyof typeof tones; highlight?: boolean }) {
  return <article aria-label={label} className={`ops-dash-card min-w-0 p-4 ${highlight ? "report-metric-highlight" : ""}`}>
    <div className="flex items-start gap-2.5"><span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${tones[tone]}`}><Icon className="h-4 w-4" aria-hidden="true" /></span><p className="min-w-0 self-center text-xs font-medium leading-5 text-text-secondary">{label}</p></div>
    <div className="mt-3 break-words text-[24px] font-bold leading-tight tabular-nums sm:text-[26px]">{value}</div>
    {description && <div className="mt-2 text-xs leading-5 text-text-secondary">{description}</div>}
  </article>;
}
