import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useMemberScope } from "@/components/dashboard/memberContext";
import { Layers3, SlidersHorizontal, type LucideIcon } from "lucide-react";
import { cn } from "@/utils/cn";
import { useOperationsScope } from "./operationsContext";

export default function OperationsPanel({ title, description, action, children, className, contentClassName, icon: Icon = Layers3 }: { title: ReactNode; description?: string; action?: ReactNode; children: ReactNode; className?: string; contentClassName?: string; icon?: LucideIcon }) {
  return <section className={cn("ops-panel", className)}>
    <div className="ops-panel-heading"><div className="min-w-0"><h2><Icon size={17} aria-hidden="true" />{title}</h2>{description && <p>{description}</p>}</div>{action && <div className="ops-panel-actions">{action}</div>}</div>
    <div className={cn("ops-panel-body", contentClassName)}>{children}</div>
  </section>;
}

export function OperationsFilterPanel({ children, title, description, action, className }: { children: ReactNode; title?: string; description?: string; action?: ReactNode; className?: string }) {
  const { t } = useTranslation("common");
  const operationScope = useOperationsScope();
  const memberScope = useMemberScope();
  const operations = operationScope ?? memberScope;
  if (!operations) return <>{children}</>;
  return <OperationsPanel title={title ?? t("filters.title")} description={description} action={action} icon={SlidersHorizontal} className={cn("ops-filter-panel", className)}>{children}</OperationsPanel>;
}
