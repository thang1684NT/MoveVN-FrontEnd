import { useTranslation } from "react-i18next";
import Stars from "@/features/users/components/Stars";

const STARS = [5, 4, 3, 2, 1];

export default function ReviewSummary({
  averageRating,
  totalReviews,
  ratingCounts,
  mobileHorizontal = false,
}: {
  averageRating: number | null;
  totalReviews: number;
  ratingCounts: Record<string, number>;
  mobileHorizontal?: boolean;
}) {
  const { t } = useTranslation("profile");
  const countOf = (star: number) => ratingCounts[String(star)] ?? 0;
  const percentOf = (star: number) => {
    return totalReviews === 0 ? 0 : Math.round((countOf(star) / totalReviews) * 100);
  };

  return (
    <div className="my-5 overflow-hidden rounded-xl border border-ui-border bg-surface-base dark:border-ui-border dark:bg-surface-subtle">
      <div className={`flex items-stretch gap-0 sm:flex-row ${mobileHorizontal ? "flex-row" : "flex-col"}`}>
        {/* Big score */}
        <div className={`flex flex-col items-center justify-center gap-1.5 py-5 dark:border-ui-border sm:border-b-0 sm:border-r sm:px-6 sm:py-6 ${mobileHorizontal ? "border-r border-ui-border px-3" : "border-b border-ui-border px-6"}`}>
          <div className="text-4xl font-bold tracking-tight text-text-primary dark:text-text-primary">
            {averageRating != null ? averageRating.toFixed(1) : "—"}
          </div>
          {averageRating != null ? (
            <div className="flex justify-center">
            <Stars rating={averageRating} />
            </div>
          ) : null}
          <div className="whitespace-nowrap text-caption font-medium text-text-muted dark:text-text-muted">
            {t("reviewCount", { count: totalReviews.toLocaleString("vi-VN") })}
          </div>
        </div>

        {/* Distribution bars */}
        <div className={`min-w-0 flex-1 py-5 sm:px-5 ${mobileHorizontal ? "px-3" : "px-5"}`}>
          {totalReviews === 0 ? (
            <p className="text-center text-sm text-text-muted dark:text-text-muted">{t("noReviewsYet")}</p>
          ) : (
            <div className="space-y-2 text-xs">
              {STARS.map((star) => {
                const count = countOf(star);
                const percent = percentOf(star);
                return (
                  <div key={star} className="flex items-center gap-2">
                    <span className="w-11 shrink-0 text-right font-semibold text-text-secondary dark:text-text-secondary">
                      {t("starsLabel", { star })}
                    </span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-subtle dark:bg-surface-card">
                      <div
                        className="h-2 rounded-full bg-amber-400 transition-all duration-500"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                    <span className="w-5 shrink-0 text-right font-medium tabular-nums text-text-muted dark:text-text-muted">
                      {count}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
