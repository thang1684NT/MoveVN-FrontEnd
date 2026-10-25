import type { ComponentType, ReactNode } from "react";
import { useMemberScope } from "@/components/dashboard/memberContext";
import { cn } from "@/utils/cn";
import { useOperationsScope } from "@/components/operations/operationsContext";

type StatTone = "amber" | "blue" | "brand" | "emerald" | "rose" | "slate";

type StatCardProps = {
  className?: string;
  description?: ReactNode;
  icon: ComponentType<{ className?: string }>;
  label: string;
  tone?: StatTone;
  value: ReactNode;
};

const toneClasses: Record<StatTone, { accent: string; icon: string; text: string }> = {
  amber: {
    accent: "bg-amber-500",
    icon: "bg-amber-50 text-amber-700 ring-amber-100 dark:bg-amber-950/30 dark:text-amber-400 dark:ring-amber-900/50",
    text: "text-amber-700 dark:text-amber-400",
  },
  blue: {
    accent: "bg-blue-600",
    icon: "bg-blue-50 text-blue-700 ring-blue-100 dark:bg-blue-950/30 dark:text-blue-400 dark:ring-blue-900/50",
    text: "text-blue-700 dark:text-blue-400",
  },
  brand: {
    accent: "bg-brand-700",
    icon: "bg-brand-50 text-brand-700 ring-brand-100 dark:bg-brand-950/30 dark:text-brand-400 dark:ring-brand-900/50",
    text: "text-brand-700 dark:text-brand-400",
  },
  emerald: {
    accent: "bg-emerald-600",
    icon: "bg-emerald-50 text-emerald-700 ring-emerald-100 dark:bg-emerald-950/30 dark:text-emerald-400 dark:ring-emerald-900/50",
    text: "text-emerald-700 dark:text-emerald-400",
  },
  rose: {
    accent: "bg-rose-600",
    icon: "bg-rose-50 text-rose-700 ring-rose-100 dark:bg-rose-950/30 dark:text-rose-400 dark:ring-rose-900/50",
    text: "text-rose-700 dark:text-rose-400",
  },
  slate: {
    accent: "bg-slate-700",
    icon: "bg-surface-subtle text-text-secondary ring-slate-200 dark:bg-surface-elevated dark:text-text-secondary dark:ring-neutral-700",
    text: "text-text-secondary dark:text-text-muted",
  },
};

export default function StatCard({
  className = "",
  description,
  icon: Icon,
  label,
  tone = "slate",
  value,
}: StatCardProps) {
  const toneClass = toneClasses[tone];
  const operationScope = useOperationsScope();
  const memberScope = useMemberScope();
  const operations = operationScope ?? memberScope;

  return (
    <article
      className={cn(
        "min-w-0 rounded-lg border border-ui-border bg-surface-card p-5 shadow-xs",
        operations && "ops-card",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-text-secondary">{label}</p>
          <div className="ui-kpi-value mt-3 text-text-primary">{value}</div>
        </div>
        <div className={cn("shrink-0 rounded-md p-2.5", toneClass.icon)}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
      {description ? <div className="mt-3 text-caption text-text-muted">{description}</div> : null}
    </article>
  );
}
