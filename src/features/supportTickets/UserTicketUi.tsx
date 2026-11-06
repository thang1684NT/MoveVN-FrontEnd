import { AlertCircle, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";
import StatusBadge from "@/components/dashboard/StatusBadge";
import { supportTicketPriorityLabels, supportTicketStatusLabels } from "./supportTicketConstants";

export const ticketControl = "w-full rounded-xl border border-ui-border bg-surface-card px-3 py-2.5 text-sm text-text-primary outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 disabled:opacity-60";
export const ticketLabel = "block space-y-2 text-sm font-semibold text-text-primary";

export function TicketStatus({ status }: { status: string }) {
  const { t } = useTranslation("support");
  const label = t(`status.${status.toLowerCase()}`, { defaultValue: supportTicketStatusLabels[status] ?? status });
  return <StatusBadge tone={status === "Open" ? "amber" : status === "InProgress" ? "blue" : status === "Resolved" || status === "Closed" ? "emerald" : "slate"}>{label}</StatusBadge>;
}
export function TicketPriority({ priority }: { priority: string }) {
  const { t } = useTranslation("support");
  const label = t(`priority.${priority.toLowerCase()}`, { defaultValue: supportTicketPriorityLabels[priority] ?? priority });
  return <StatusBadge tone={priority === "High" || priority === "Urgent" ? "rose" : priority === "Normal" ? "blue" : "slate"}>{label}</StatusBadge>;
}
export function TicketError({ message, retry }: { message: string; retry?: () => void }) {
  const { t } = useTranslation("support");
  return <div role="alert" className="space-y-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">
    <p className="flex items-start gap-2"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{message}</p>
    {retry && <Button variant="secondary" size="sm" onClick={retry}><RefreshCw className="h-4 w-4" />{t("retry")}</Button>}
  </div>;
}
