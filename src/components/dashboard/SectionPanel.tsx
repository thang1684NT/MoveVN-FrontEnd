import type { ReactNode } from "react";
import { useMemberScope } from "@/components/dashboard/memberContext";
import { cn } from "@/utils/cn";
import OperationsPanel from "@/components/operations/OperationsPanel";
import type { LucideIcon } from "lucide-react";
import { useOperationsScope } from "@/components/operations/operationsContext";

type SectionPanelProps = {
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  description?: string;
  title: string;
  icon?: LucideIcon;
};

export default function SectionPanel({
  action,
  children,
  className = "",
  contentClassName = "",
  description,
  title,
  icon: Icon,
}: SectionPanelProps) {
  const operationScope = useOperationsScope();
  const memberScope = useMemberScope();
  const operations = operationScope ?? memberScope;
  if (operations) return <OperationsPanel title={title} description={description} action={action} icon={Icon} className={className} contentClassName={contentClassName}>{children}</OperationsPanel>;
  return (
    <section
      className={cn(
        "min-w-0 rounded-lg border border-ui-border bg-surface-card shadow-xs",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ui-border px-5 py-4 dark:border-ui-border">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-text-primary">{Icon && <Icon className="h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />}{title}</h2>
          {description ? <p className="mt-1 text-sm leading-5 text-text-muted dark:text-text-secondary">{description}</p> : null}
        </div>
        {action ? <div className="flex max-w-full flex-wrap gap-2">{action}</div> : null}
      </div>
      <div className={cn("min-w-0 p-4 sm:p-5", contentClassName)}>{children}</div>
    </section>
  );
}
