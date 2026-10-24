import Stars from "@/features/users/components/Stars";
import type { PublicUserProfile } from "@/features/users/services/publicUserProfileService";

const STARS = [5, 4, 3, 2, 1];

export default function ReviewSummary({ profile }: { profile: PublicUserProfile }) {
  const canShowDistribution = profile.totalReviewsReceived === profile.reviews.length;
  const ratings = profile.reviews.map((review) => review.rating);
  const totalForCalc = canShowDistribution ? ratings.length : profile.totalReviewsReceived;

  // When we only have a sample, approximate distribution from the sample
  const countOf = (star: number) => ratings.filter((r) => r === star).length;
  const percentOf = (star: number) => {
    const denom = canShowDistribution ? ratings.length : ratings.length;
    return denom === 0 ? 0 : Math.round((countOf(star) / denom) * 100);
  };

  return (
    <div className="my-5 overflow-hidden rounded-xl border border-ui-border bg-surface-base dark:border-ui-border dark:bg-surface-subtle">
      <div className="flex flex-col items-stretch gap-0 sm:flex-row">
        {/* Big score */}
        <div className="flex flex-col items-center justify-center gap-1.5 border-b border-ui-border px-6 py-5 dark:border-ui-border sm:border-b-0 sm:border-r sm:py-6">
          <div className="text-4xl font-bold tracking-tight text-text-primary dark:text-text-primary">
            {profile.averageRating != null ? profile.averageRating.toFixed(1) : "—"}
          </div>
          {profile.averageRating != null ? (
            <div className="flex justify-center">
              <Stars rating={profile.averageRating} />
            </div>
          ) : null}
          <div className="whitespace-nowrap text-caption font-medium text-text-muted dark:text-text-muted">
            {totalForCalc.toLocaleString("vi-VN")} đánh giá
          </div>
        </div>

        {/* Distribution bars */}
        <div className="flex-1 px-5 py-5">
          {ratings.length === 0 ? (
            <p className="text-center text-sm text-text-muted dark:text-text-muted">Chưa có đánh giá nào.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {STARS.map((star) => {
                const count = countOf(star);
                const percent = percentOf(star);
                return (
                  <div key={star} className="flex items-center gap-2">
                    <span className="w-11 shrink-0 text-right font-semibold text-text-secondary dark:text-text-secondary">
                      {star} sao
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
              {!canShowDistribution ? (
                <p className="pt-1 text-caption text-text-muted dark:text-text-disabled">
                  Đang hiển thị {ratings.length} đánh giá gần nhất trong tổng {profile.totalReviewsReceived}.
                </p>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
