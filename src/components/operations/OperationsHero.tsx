import type { ReactNode } from "react";
import { useMemberScope } from "@/components/dashboard/memberContext";
import { Activity } from "lucide-react";
import { cn } from "@/utils/cn";
import { useOperationsScope } from "./operationsContext";

/** The violations page visual pattern, with each module's real domain context. */
export default function OperationsHero({ children, className, eyebrow, footer = true }: { children: ReactNode; className?: string; eyebrow?: string; footer?: boolean }) {
  const operationScope = useOperationsScope();
  const memberScope = useMemberScope();
  const scope = operationScope ?? memberScope;
  if (!scope) return <>{children}</>;
  const Icon = scope?.icon ?? Activity;
  return <header className={cn("ops-hero", className)}>
    <Icon className="ops-hero-watermark" strokeWidth={.8} aria-hidden="true" />
    <div className="ops-hero-body">
      {eyebrow !== "" && <p className="ops-eyebrow"><Icon size={15} aria-hidden="true" />{eyebrow || scope?.label || "Điều hành hệ thống"}</p>}
      {children}
    </div>
    {footer && scope && <div className="ops-hero-topics">{scope.topics.map(topic => <span key={topic}><span aria-hidden="true" />{topic}</span>)}</div>}
  </header>;
}
