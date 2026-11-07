import { useTranslation } from "react-i18next";
import { AlertTriangle, ShieldCheck } from "lucide-react";

type RiskLevel = "Low" | "Medium" | "High" | "Unknown";

type RiskScoreBadgeProps = {
  score?: number | null;
};

function getRiskLevel(score?: number | null): RiskLevel {
  if (score === null || score === undefined || !Number.isFinite(score)) return "Unknown";
  if (score >= 61) return "High";
  if (score >= 31) return "Medium";
  return "Low";
}

const levelStyles: Record<RiskLevel, string> = {
  Low: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  Medium: "bg-amber-50 text-amber-700 ring-amber-200",
  High: "bg-red-50 text-red-700 ring-red-200",
  Unknown: "bg-surface-base text-text-secondary ring-slate-200",
};

export default function RiskScoreBadge({ score }: RiskScoreBadgeProps) {
  const { t } = useTranslation("booking");
  const level = getRiskLevel(score);
  const Icon = level === "Low" ? ShieldCheck : AlertTriangle;
  const label = level === "Unknown" ? t("risk.unrated") : `${Math.round(score!)}/100`;

  return (
    <span
      className={[
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset",
        levelStyles[level],
      ].join(" ")}
      title={level === "Unknown" ? t("risk.unratedTitle") : t("risk.scoreTitle", { label })}
      aria-label={level === "Unknown" ? t("risk.unratedTitle") : t("risk.scoreTitle", { label })}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
