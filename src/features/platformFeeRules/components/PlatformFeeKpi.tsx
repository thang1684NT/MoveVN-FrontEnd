import type { ComponentType, ReactNode } from "react";
import { cn } from "@/utils/cn";

type PlatformFeeKpiProps = {
  label: string;
  value: ReactNode;
  unit?: ReactNode;
  note: ReactNode;
  icon: ComponentType<{ className?: string }>;
  tone: string;
};

export default function PlatformFeeKpi({ label, value, unit, note, icon: Icon, tone }: PlatformFeeKpiProps) {
  return (
    <article className="min-w-0 rounded-xl border border-ui-border bg-surface-card p-3.5 shadow-xs dark:bg-surface-elevated">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-text-secondary">{label}</p>
        <span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-lg", tone)}>
          <Icon className="h-3.5 w-3.5" />
        </span>
      </div>
      <p className="mt-2 text-xl font-bold leading-none tabular-nums text-text-primary">
        {value}
        {unit ? <small className="ml-1 text-xs font-semibold text-text-muted">{unit}</small> : null}
      </p>
      <p className="mt-2 text-[11px] leading-4 text-text-muted">{note}</p>
    </article>
  );
}
