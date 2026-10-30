import type { ReactNode } from "react";
import { useMemberScope } from "@/components/dashboard/memberContext";
import { Activity } from "lucide-react";
import { cn } from "@/utils/cn";
import { useOperationsScope } from "./operationsContext";

/** Compact page heading shared by all dashboard roles. */
export default function OperationsHero({ children, className, showIcon = true }: { children: ReactNode; className?: string; showIcon?: boolean; eyebrow?: string; footer?: boolean }) {
  const operationScope = useOperationsScope();
  const memberScope = useMemberScope();
  const scope = operationScope ?? memberScope;
  const Icon = scope?.icon ?? Activity;
  return <header className={cn("ops-hero", className)}>
    {showIcon && <span className="ops-hero-icon" aria-hidden="true"><Icon size={20} /></span>}
    <div className="ops-hero-body">
      {children}
    </div>
  </header>;
}
