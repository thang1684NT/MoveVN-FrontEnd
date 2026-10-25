import type { ReactNode } from "react";
import OperationsHero from "@/components/operations/OperationsHero";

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
  description,
  title,
}: DashboardHeaderProps) {
  return <OperationsHero className={className}>
    <div className="ops-page-heading-row">
      <div className="ops-page-heading-copy"><h1>{title}</h1><p>{description}</p></div>
      {actions && <div className="ops-page-heading-actions">{actions}</div>}
    </div>
  </OperationsHero>;
}
