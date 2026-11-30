import { useTranslation } from "react-i18next";
import { comparison, money } from "./types";

export default function OwnerIncomeComparison({ current, previous }: { current: number; previous: number }) {
  const { t } = useTranslation("owner");
  const direction = current > previous ? "up" : current < previous ? "down" : "flat";
  // This glyph indicates the period comparison, not the unrelated daily revenue series.
  const rising = [[2, 21], [14, 15], [25, 18], [37, 9], [48, 12], [61, 5], [72, 3]];
  const points = direction === "flat" ? "2,12 72,12" : rising.map(([x, y]) => `${x},${direction === "down" ? 24 - y : y}`).join(" ");
  return <span className={`owner-income__change owner-income__change--${direction}`}>
    <span>{comparison(current, previous)}</span>
    <svg role="img" className="owner-income__comparison-line" width="74" height="24" viewBox="0 0 74 24"
      aria-label={t("analytics.income.comparisonLine", { previous: money(previous), current: money(current) })}>
      <title>{t("analytics.income.comparisonLineHint")}</title>
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </span>;
}
