import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { useTranslation } from "react-i18next";

export default function ReportComparison({ current, previous }: { current: number; previous: number }) {
  const { t } = useTranslation("reporting");
  const change = previous === 0 ? null : (current - previous) / Math.abs(previous) * 100;
  const Icon = change === 0 ? Minus : change !== null && change < 0 ? ArrowDownRight : ArrowUpRight;
  return <span className="inline-flex items-start gap-1 text-xs text-text-secondary">{change !== null && <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />}{change === null ? current === 0 ? t("statistical.comparison.none") : t("statistical.comparison.noPrevious") : t("statistical.comparison.change", { change: `${change > 0 ? "+" : ""}${change.toFixed(1)}` })}</span>;
}
