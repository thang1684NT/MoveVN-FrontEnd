import { useEffect, useMemo, useState, type ReactNode } from "react";
import { MessageSquareOff } from "lucide-react";
import ProfileReviewCard from "@/features/users/components/ProfileReviewCard";
import ReviewSummary from "@/features/users/components/ReviewSummary";
import { Skeleton } from "@/components/common/Skeleton";
import type { PublicProfileReview, PublicUserProfile } from "@/features/users/services/publicUserProfileService";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { replyReview } from "@/features/review/reviewService";
import { showToast } from "@/components/common/toastStore";

const PAGE_SIZE = 5;

type RatingFilter = "all" | 1 | 2 | 3 | 4 | 5;
type ReviewSort = "recent" | "highest" | "lowest";

const SORT_LABELS: Record<ReviewSort, string> = {
  recent: "Mới nhất",
  highest: "Điểm cao nhất",
  lowest: "Điểm thấp nhất",
};

function sortReviews(reviews: PublicProfileReview[], sort: ReviewSort): PublicProfileReview[] {
  return [...reviews].sort((a, b) => {
    if (sort === "highest" && a.rating !== b.rating) return b.rating - a.rating;
    if (sort === "lowest" && a.rating !== b.rating) return a.rating - b.rating;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

type ProfileReviewsPanelProps = {
  profile: PublicUserProfile;
  description: string;
};

export default function ProfileReviewsPanel({ profile, description }: ProfileReviewsPanelProps) {
  const user = useAuthStore((state) => state.user);
  const [reviews, setReviews] = useState<PublicProfileReview[]>(profile.reviews);
  const [filter, setFilter] = useState<RatingFilter>("all");
  const [sort, setSort] = useState<ReviewSort>("recent");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  useEffect(() => setReviews(profile.reviews), [profile.reviews]);

  const ratingCounts = useMemo(() => {
    const counts = new Map<number, number>();
    for (const review of reviews) {
      counts.set(review.rating, (counts.get(review.rating) ?? 0) + 1);
    }
    return counts;
  }, [reviews]);

  const filtered = useMemo(() => {
    const list = filter === "all" ? reviews : reviews.filter((review) => review.rating === filter);
    return sortReviews(list, sort);
  }, [filter, reviews, sort]);

  async function handleReplyReview(reviewId: number, comment: string, version?: number) {
    const updated = await replyReview(reviewId, comment, version);
    setReviews((current) => current.map((review) => review.id === updated.id ? { ...review, reply: updated.reply } : review));
    showToast({ type: "success", title: "Đã lưu phản hồi", message: "Phản hồi đánh giá đã được cập nhật." });
  }

  const visible = filtered.slice(0, visibleCount);
  const remaining = filtered.length - visible.length;

  function selectFilter(next: RatingFilter) {
    setFilter(next);
    setVisibleCount(PAGE_SIZE);
  }

  function selectSort(next: ReviewSort) {
    setSort(next);
    setVisibleCount(PAGE_SIZE);
  }

  function loadMore() {
    setIsLoadingMore(true);
    // simulate brief delay for skeleton effect
    setTimeout(() => {
      setVisibleCount((count) => count + PAGE_SIZE);
      setIsLoadingMore(false);
    }, 300);
  }

  return (
    <section
      className="rounded-2xl border border-ui-border/80 bg-surface-card p-6 shadow-sm dark:border-ui-border dark:bg-surface-card"
      aria-label="Đánh giá nhận được"
    >
      {/* Header */}
      <div className="flex flex-col gap-1 border-b border-ui-border pb-4 dark:border-ui-border sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-text-primary dark:text-text-primary">Đánh giá nhận được</h2>
          <p className="mt-0.5 text-xs text-text-muted dark:text-text-secondary">{description}</p>
        </div>
        <span className="self-start rounded-lg bg-surface-subtle px-3 py-1 text-xs font-semibold text-text-secondary dark:bg-surface-subtle dark:text-text-secondary sm:self-auto">
          {profile.totalReviewsReceived.toLocaleString("vi-VN")} đánh giá
        </span>
      </div>

      {/* Empty state */}
      {reviews.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-subtle dark:bg-surface-subtle">
            <MessageSquareOff className="h-7 w-7 text-text-muted dark:text-text-muted" />
          </div>
          <p className="mt-3 text-sm font-semibold text-text-secondary dark:text-text-primary">Chưa có đánh giá công khai</p>
          <p className="mt-1 max-w-xs text-xs leading-relaxed text-text-muted dark:text-text-muted">
            Đánh giá công khai sẽ xuất hiện tại đây khi có dữ liệu phù hợp.
          </p>
        </div>
      ) : (
        <>
          {/* Rating summary */}
          <ReviewSummary profile={profile} />

          {/* Filter + Sort bar */}
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="-mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-0.5" role="group" aria-label="Lọc theo số sao">
              <FilterChip active={filter === "all"} onClick={() => selectFilter("all")}>
                Tất cả ({reviews.length})
              </FilterChip>
              {[5, 4, 3, 2, 1].map((star) => {
                const count = ratingCounts.get(star) ?? 0;
                if (count === 0) return null;
                return (
                  <FilterChip key={star} active={filter === star} onClick={() => selectFilter(star as RatingFilter)}>
                    {star} sao ({count})
                  </FilterChip>
                );
              })}
            </div>

            <select
              value={sort}
              onChange={(event) => selectSort(event.target.value as ReviewSort)}
              aria-label="Sắp xếp đánh giá"
              className="h-9 shrink-0 rounded-lg border border-ui-border bg-surface-card px-2.5 text-xs font-medium text-text-secondary transition-colors hover:border-ui-border-strong focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-100 dark:border-ui-border dark:bg-surface-card dark:text-text-secondary dark:focus:border-brand-700 dark:focus:ring-brand-950"
            >
              {(Object.keys(SORT_LABELS) as ReviewSort[]).map((value) => (
                <option key={value} value={value}>
                  {SORT_LABELS[value]}
                </option>
              ))}
            </select>
          </div>

          {/* Filter empty state */}
          {filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-ui-border px-6 py-8 text-center dark:border-ui-border">
              <p className="text-sm font-semibold text-text-secondary dark:text-text-secondary">Không có đánh giá phù hợp</p>
              <button
                type="button"
                onClick={() => selectFilter("all")}
                className="mt-2 text-sm font-semibold text-brand-700 hover:text-brand-800 dark:text-brand-300 dark:hover:text-brand-200"
              >
                Xoá bộ lọc
              </button>
            </div>
          ) : (
            <>
              {/* Review list */}
              <div className="divide-y divide-ui-border dark:divide-ui-border">
                {visible.map((review) => (
                  <ProfileReviewCard
                    key={review.id}
                    review={review}
                    canReply={Boolean(user && (user.roles.includes("Owner") || user.roles.includes("Customer")) && user.userId === profile.userId)}
                    onReply={(comment, version) => handleReplyReview(review.id, comment, version)}
                  />
                ))}
              </div>

              {/* Skeleton placeholders when loading more */}
              {isLoadingMore ? (
                <div className="mt-1 divide-y divide-ui-border dark:divide-ui-border">
                  {Array.from({ length: Math.min(PAGE_SIZE, remaining) }, (_, i) => (
                    <div key={i} className="py-4">
                      <div className="flex items-center gap-3">
                        <Skeleton className="h-10 w-10 rounded-full" />
                        <div className="flex-1 space-y-1.5">
                          <Skeleton className="h-3.5 w-36" />
                          <Skeleton className="h-3 w-20" />
                        </div>
                        <Skeleton className="h-5 w-16 rounded-full" />
                      </div>
                      <Skeleton className="mt-3 h-12 w-full rounded-xl" />
                    </div>
                  ))}
                </div>
              ) : null}

              {/* Load More button */}
              {remaining > 0 && !isLoadingMore ? (
                <div className="mt-5 flex flex-col items-center gap-1">
                  <button
                    type="button"
                    onClick={loadMore}
                    className="inline-flex h-10 items-center gap-2 rounded-xl border border-ui-border px-5 text-sm font-semibold text-text-secondary transition-all hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 dark:border-ui-border dark:text-text-secondary dark:hover:border-brand-700 dark:hover:bg-brand-950/30 dark:hover:text-brand-300"
                  >
                    Xem thêm đánh giá
                    <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-caption font-bold text-text-secondary dark:bg-surface-subtle dark:text-text-muted">
                      +{remaining}
                    </span>
                  </button>
                  <p className="text-caption text-text-muted dark:text-text-disabled">
                    Đang hiển thị {visible.length} / {filtered.length}
                  </p>
                </div>
              ) : null}
            </>
          )}
        </>
      )}
    </section>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition-all ${
        active
          ? "border-brand-600 bg-brand-600 text-white shadow-sm"
          : "border-ui-border bg-surface-card text-text-secondary hover:border-ui-border-strong hover:text-text-primary dark:border-ui-border dark:bg-surface-card dark:text-text-secondary dark:hover:border-ui-border-strong dark:hover:text-text-primary"
      }`}
    >
      {children}
    </button>
  );
}
