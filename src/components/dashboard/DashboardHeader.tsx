import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

type DashboardHeaderProps = {
  actions?: ReactNode;
  className?: string;
  compact?: boolean;
  description: string;
  eyebrow: string;
  title: string;
};

export default function DashboardHeader({
  actions,
  className = "",
  compact = false,
  description,
  eyebrow,
  title,
}: DashboardHeaderProps) {
  return (
    <section
      className={cn(
        "overflow-hidden rounded-md border border-slate-200 bg-white shadow-sm shadow-slate-950/5 dark:border-ui-border dark:bg-surface-card dark:shadow-none",
        className,
      )}
    >
      <div className={cn("grid gap-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-center", compact ? "p-4" : "p-6")}>
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-700 dark:text-brand-400">{eyebrow}</p>
          <h1
            className={
              compact
                ? "mt-1 max-w-full truncate text-lg font-bold tracking-tight text-slate-950 dark:text-white"
                : "mt-2 max-w-full truncate bg-gradient-to-r from-slate-950 via-brand-800 to-fuchsia-700 bg-clip-text text-2xl font-bold tracking-tight text-transparent dark:from-white dark:via-brand-400 dark:to-fuchsia-400 sm:text-3xl"
            }
          >
            {title}
          </h1>
          <p
            className={
              compact
                ? "mt-0.5 max-w-3xl truncate text-[13px] leading-5 text-slate-500 dark:text-gray-400"
                : "mt-2 max-w-3xl text-sm leading-6 text-slate-700 dark:text-gray-300"
            }
          >
            {description}
          </p>
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2 md:justify-end">{actions}</div> : null}
      </div>
      <div className={cn("bg-gradient-to-r from-brand-700 via-blue-600 to-emerald-500", compact ? "h-0.5" : "h-1")} />
    </section>
  );
}
