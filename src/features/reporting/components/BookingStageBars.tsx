import { useTranslation } from "react-i18next";
import { numberFormat } from "../reportUtils";
import type { ReportBreakdown } from "../types";

const stageGroups = [
  { key: "waiting", statuses: ["Pending", "Approved", "DepositPaid", "Confirmed"], bar: "bg-amber-500" },
  { key: "inProgress", statuses: ["InProgress"], bar: "bg-blue-600" },
  { key: "completed", statuses: ["Completed"], bar: "bg-emerald-500" },
  { key: "cancelled", statuses: ["Cancelled", "Rejected"], bar: "bg-rose-500" },
] as const;

export default function BookingStageBars({ items }: { items: ReportBreakdown[] }) {
  const { t } = useTranslation("reporting");
  const countOf = new Map(items.map(item => [item.key, item.count]));
  const total = items.reduce((sum, item) => sum + item.count, 0);

  return <div className="space-y-4">
    {stageGroups.map(group => {
      const count = group.statuses.reduce((sum, status) => sum + (countOf.get(status) ?? 0), 0);
      const percent = total > 0 ? count / total * 100 : 0;
      const label = t(`bookingsWorkspace.overview.stages.${group.key}`);
      return <div key={group.key}>
        <div className="mb-1.5 flex items-baseline justify-between gap-3 text-xs">
          <span className="text-text-secondary">{label}</span>
          <span className="shrink-0 tabular-nums text-text-primary"><strong className="font-semibold">{numberFormat.format(count)}</strong><span className="ml-2 text-text-muted">{percent.toFixed(1)}%</span></span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-surface-subtle" role="img" aria-label={t("bookingsWorkspace.overview.stageAria", { label, count: numberFormat.format(count), percent: percent.toFixed(1) })}>
          <div className={`h-full rounded-full transition-[width] duration-300 ${group.bar}`} style={{ width: `${percent}%` }} />
        </div>
      </div>;
    })}
    <p className="border-t border-ui-border pt-3 text-xs text-text-secondary">{t("bookingsWorkspace.overview.stagesTotal", { total: numberFormat.format(total) })}</p>
  </div>;
}
