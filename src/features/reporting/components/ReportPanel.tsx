import type { ReactNode } from "react";
import { Layers3, type LucideIcon } from "lucide-react";
import { DashboardPanel } from "@/features/operations/OperationsDashboardUi";
import { cn } from "@/utils/cn";
import "../reportPresentation.css";

export type ReportPanelTone = "brand" | "teal" | "sky" | "amber" | "rose";

export default function ReportPanel({ title, description, icon = Layers3, action, children, className, contentClassName, tone = "brand" }: {
  title: string; description?: string; icon?: LucideIcon; action?: ReactNode; children: ReactNode;
  className?: string; contentClassName?: string; tone?: ReportPanelTone;
}) {
  return <DashboardPanel title={title} subtitle={description} icon={icon} tone={tone} className={cn("report-panel", className)}
    action={action && <div className="flex max-w-full flex-wrap items-center gap-2">{action}</div>}>
    <div className={cn("report-panel-body min-w-0 border-t border-ui-border p-4 sm:p-5", contentClassName)}>{children}</div>
  </DashboardPanel>;
}
