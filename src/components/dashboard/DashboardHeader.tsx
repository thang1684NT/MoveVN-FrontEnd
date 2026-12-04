import type { ReactNode } from "react";
import OperationsHero from "@/components/operations/OperationsHero";
import type { LucideIcon } from "lucide-react";

type DashboardHeaderProps = {
  actions?: ReactNode;
  className?: string;
  compact?: boolean;
  description: string;
  eyebrow: string;
  title: ReactNode;
  icon?: LucideIcon;
};

export default function DashboardHeader({
  actions,
  className = "",
  description,
  title,
  icon,
}: DashboardHeaderProps) {
  return <OperationsHero className={className} icon={icon}>
    <div className="ops-page-heading-row">
      <div className="ops-page-heading-copy"><h1>{title}</h1><p>{description}</p></div>
      {actions && <div className="ops-page-heading-actions">{actions}</div>}
    </div>
  </OperationsHero>;
}
