import type { ReactNode } from "react";
import { useMemberScope } from "@/components/dashboard/memberContext";
import { cn } from "@/utils/cn";
import OperationsHero from "@/components/operations/OperationsHero";
import { useOperationsScope } from "@/components/operations/operationsContext";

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
  const operationScope = useOperationsScope();
  const memberScope = useMemberScope();
  const operations = operationScope ?? memberScope;
  if (operations) return <OperationsHero className={className} eyebrow={memberScope ? eyebrow : undefined}>
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0"><h1>{title}</h1><p>{description}</p></div>
      {actions && <div className="flex max-w-full flex-wrap items-center gap-2">{actions}</div>}
    </div>
  </OperationsHero>;
  return (
    <section
      className={cn(
        "min-w-0 border-b border-ui-border pb-6",
        className,
      )}
    >
      <div className={cn("flex flex-wrap items-start justify-between gap-4", compact && "gap-3")}>
        <div className="min-w-0">
          {eyebrow && <p className="text-caption font-medium text-primary">{eyebrow}</p>}
          <h1
            className={
              compact
                ? "mt-1 text-2xl font-semibold text-text-primary"
                : "ui-page-heading mt-2"
            }
          >
            {title}
          </h1>
          <p
            className={
              compact
                ? "mt-1 max-w-3xl text-sm text-text-secondary"
                : "mt-2 max-w-3xl text-sm text-text-secondary"
            }
          >
            {description}
          </p>
        </div>
        {actions ? <div className="flex max-w-full flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </section>
  );
}
