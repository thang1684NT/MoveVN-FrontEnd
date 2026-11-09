import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { MessageSquareOff, RotateCw } from "lucide-react";
import ProfileReviewCard from "@/features/users/components/ProfileReviewCard";
import ReviewSummary from "@/features/users/components/ReviewSummary";
import { Skeleton } from "@/components/common/Skeleton";
import {
  getPublicProfileReviews,
  type PublicProfileReview,
  type PublicProfileReviewRole,
  type PublicProfileReviewSort,
  type PublicUserProfile,
} from "@/features/users/services/publicUserProfileService";
import { getApiErrorMessage } from "@/services/apiClient";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { replyReview } from "@/features/review/reviewService";
import { showToast } from "@/components/common/toastStore";

const PAGE_SIZE = 5;

type RatingFilter = "all" | 1 | 2 | 3 | 4 | 5;

const SORT_VALUES: PublicProfileReviewSort[] = ["recent", "highest", "lowest"];

type ProfileReviewsPanelProps = {
  profile: PublicUserProfile;
  description: string;
};

export default function ProfileReviewsPanel({ profile, description }: ProfileReviewsPanelProps) {
  const { t } = useTranslation("profile");
  const user = useAuthStore((state) => state.user);
  const [role, setRole] = useState<PublicProfileReviewRole>(profile.isOwner ? "owner" : "customer");
  const [filter, setFilter] = useState<RatingFilter>("all");
  const [sort, setSort] = useState<PublicProfileReviewSort>("recent");
  const [reviews, setReviews] = useState<PublicProfileReview[]>([]);
  const [total, setTotal] = useState(0);
  const [ratingCounts, setRatingCounts] = useState<Record<string, number>>({});
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const queryKey = `${profile.userId}:${role}:${filter}:${sort}`;
  const activeQueryKey = useRef(queryKey);

  const sortLabels: Record<PublicProfileReviewSort, string> = {
    recent: t("sortRecent"),
    highest: t("sortHighest"),
    lowest: t("sortLowest"),
  };

  const roleStats = useMemo(() => role === "owner"
    ? { count: profile.ownerReviewCount, average: profile.ownerAverageRating }
    : { count: profile.customerReviewCount, average: profile.customerAverageRating }, [
    role,
    profile.ownerReviewCount,
    profile.ownerAverageRating,
    profile.customerReviewCount,
    profile.customerAverageRating,
  ]);

  useEffect(() => {
    let isCurrentRequest = true;
    activeQueryKey.current = queryKey;
    setIsLoadingMore(false);
    setStatus("loading");
    setErrorMessage("");

    void getPublicProfileReviews(
      profile.userId,
      role,
      1,
      filter === "all" ? null : filter,
      sort,
    ).then((result) => {
      if (!isCurrentRequest) return;
      setReviews(result.reviews);
      setTotal(result.total);
      setRatingCounts(result.ratingCounts);
      setLoadMoreError(false);
      setStatus("ready");
    }).catch((error: unknown) => {
      if (!isCurrentRequest) return;
      setErrorMessage(getApiErrorMessage(error, t("loadErrorDefault")));
      setStatus("error");
    });

    return () => {
      isCurrentRequest = false;
    };
  }, [profile.userId, role, filter, sort, retryKey, queryKey]);

  const visibleCount = reviews.length;
  const remaining = Math.max(total - visibleCount, 0);

  async function loadMore() {
    if (isLoadingMore || remaining === 0) return;
    setIsLoadingMore(true);
    setLoadMoreError(false);
    try {
      const nextPage = Math.floor(reviews.length / PAGE_SIZE) + 1;
      const result = await getPublicProfileReviews(
        profile.userId,
        role,
        nextPage,
        filter === "all" ? null : filter,
        sort,
      );
      if (activeQueryKey.current === queryKey) {
        setReviews((current) => [...current, ...result.reviews]);
        setTotal(result.total);
        setRatingCounts(result.ratingCounts);
      }
    } catch {
      if (activeQueryKey.current === queryKey) setLoadMoreError(true);
    } finally {
      setIsLoadingMore(false);
    }
  }

  async function handleReplyReview(reviewId: number, comment: string, version?: number) {
    const updated = await replyReview(reviewId, comment, version);
    setReviews((current) => current.map((review) => review.id === updated.id ? { ...review, reply: updated.reply } : review));
    showToast({ type: "success", title: t("replySavedTitle"), message: t("replySavedMessage") });
  }

  const roleLabel = role === "owner" ? t("roleOwner") : t("roleRenter");

  return (
    <section
      className="rounded-2xl border border-ui-border/80 bg-surface-card p-6 shadow-sm dark:border-ui-border dark:bg-surface-card"
      aria-label={t("reviewsReceived")}
    >
      {/* Header */}
      <div className="flex flex-col gap-1 border-b border-ui-border pb-4 dark:border-ui-border sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-brand-700 dark:text-brand-300">{t("reviewsReceived")}</h2>
          <p className="mt-0.5 text-xs text-text-muted dark:text-text-secondary">{description}</p>
        </div>
        <span className="self-start whitespace-nowrap rounded-full bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 dark:bg-brand-950/40 dark:text-brand-300 sm:self-auto">
          {t("totalReviews", { count: profile.totalReviewsReceived.toLocaleString("vi-VN") })}
        </span>
      </div>

      {/* Role switcher */}
      <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl border border-ui-border bg-surface-base p-1" role="group" aria-label={t("reviewRoleGroupAria")}>
        <RoleButton
          active={role === "owner"}
          count={profile.ownerReviewCount}
          onClick={() => {
            setRole("owner");
            setFilter("all");
          }}
        >
          {t("asOwner")}
        </RoleButton>
        <RoleButton
          active={role === "customer"}
          count={profile.customerReviewCount}
          onClick={() => {
            setRole("customer");
            setFilter("all");
          }}
        >
          {t("asRenter")}
        </RoleButton>
      </div>

      <p className="mb-4 mt-3 text-xs text-text-secondary" aria-live="polite">
        {role === "owner" ? t("ownerReviewsDescription") : t("renterReviewsDescription")}
      </p>

      {roleStats.count > 0 && status === "ready" && <ReviewSummary
        averageRating={roleStats.average}
        totalReviews={roleStats.count}
        ratingCounts={ratingCounts}
      />}

      {/* Filter + Sort bar */}
      {roleStats.count > 0 && <div className="mb-4 flex flex-col gap-3 rounded-xl border border-ui-border bg-surface-base/60 p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5" role="group" aria-label={t("filterByStars")}>
          <FilterChip active={filter === "all"} onClick={() => setFilter("all")}>
            {t("filterAll", { count: roleStats.count })}
          </FilterChip>
          {[5, 4, 3, 2, 1].map((star) => {
            const count = ratingCounts[String(star)] ?? 0;
            if (count === 0) return null;
            return (
              <FilterChip key={star} active={filter === star} onClick={() => setFilter(star as RatingFilter)}>
                {t("filterStars", { star, count })}
              </FilterChip>
            );
          })}
        </div>

        <select
          value={sort}
          onChange={(event) => setSort(event.target.value as PublicProfileReviewSort)}
          aria-label={t("sortReviewsAria")}
          className="h-9 shrink-0 rounded-lg border border-ui-border bg-surface-card px-2.5 text-xs font-medium text-text-secondary transition-colors hover:border-ui-border-strong focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-100 dark:border-ui-border dark:bg-surface-card dark:text-text-secondary dark:focus:border-brand-700 dark:focus:ring-brand-950"
        >
          {SORT_VALUES.map((value) => (
            <option key={value} value={value}>
              {sortLabels[value]}
            </option>
          ))}
        </select>
      </div>}

      {/* Loading skeletons */}
      {status === "loading" ? (
        <div className="divide-y divide-ui-border dark:divide-ui-border" aria-label={t("loadingReviews")} aria-busy="true">
          {Array.from({ length: PAGE_SIZE }, (_, index) => (
            <div key={index} className="py-4 first:pt-1">
              <div className="flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-3.5 w-36" />
                  <Skeleton className="h-3 w-20" />
                </div>
              </div>
              <Skeleton className="mt-3 h-12 w-full rounded-lg" />
            </div>
          ))}
        </div>
      ) : null}

      {/* Error state */}
      {status === "error" ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-5 py-8 text-center dark:border-rose-900/60 dark:bg-rose-950/20">
          <p className="text-sm font-semibold text-rose-800 dark:text-rose-200">{t("loadErrorTitle")}</p>
          <p className="mt-1 text-xs text-rose-700 dark:text-rose-300">{errorMessage}</p>
          <button
            type="button"
            onClick={() => setRetryKey((key) => key + 1)}
            className="mt-3 inline-flex min-h-9 items-center gap-2 rounded-lg border border-rose-300 px-3 text-xs font-semibold text-rose-800 hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 dark:border-rose-800 dark:text-rose-200 dark:hover:bg-rose-900/40"
          >
            <RotateCw className="h-3.5 w-3.5" aria-hidden />
            {t("retry")}
          </button>
        </div>
      ) : null}

      {/* Empty states */}
      {status === "ready" && reviews.length === 0 ? (
        filter === "all" ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-brand-200 bg-brand-50/30 px-4 py-8 text-center dark:border-brand-800 dark:bg-brand-950/20">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-100/60 dark:bg-brand-900/40">
              <MessageSquareOff className="h-6 w-6 text-brand-600 dark:text-brand-300" aria-hidden />
            </div>
            <p className="mt-3 text-sm font-semibold text-text-primary dark:text-text-primary">
              {t("noReviewsForRole", { role: roleLabel })}
            </p>
            <p className="mt-1 max-w-sm text-xs leading-relaxed text-text-muted dark:text-text-muted">
              {t("noReviewsYetDescription")}
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-ui-border px-6 py-8 text-center dark:border-ui-border">
            <p className="text-sm font-semibold text-text-secondary dark:text-text-secondary">{t("noMatchingReviews")}</p>
            <button
              type="button"
              onClick={() => setFilter("all")}
              className="mt-2 text-sm font-semibold text-brand-700 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-300 dark:hover:text-brand-200"
            >
              {t("clearFilters")}
            </button>
          </div>
        )
      ) : null}

      {/* Review list */}
      {status === "ready" && reviews.length > 0 ? (
        <>
          <div className="divide-y divide-ui-border dark:divide-ui-border">
            {reviews.map((review) => (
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
          {remaining > 0 || loadMoreError ? (
            <div className="mt-5 flex flex-col items-center gap-1">
              <button
                type="button"
                onClick={() => void loadMore()}
                disabled={isLoadingMore}
                className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-ui-border px-5 text-sm font-semibold text-text-secondary transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-wait disabled:opacity-60 dark:border-ui-border dark:text-text-secondary dark:hover:border-brand-700 dark:hover:bg-brand-950/30 dark:hover:text-brand-300"
              >
                {isLoadingMore ? t("loadingMore") : loadMoreError ? t("retryLoadMore") : t("showMoreReviews")}
                {!isLoadingMore && !loadMoreError ? (
                  <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-caption font-bold text-text-secondary dark:bg-surface-subtle dark:text-text-muted">
                    +{remaining}
                  </span>
                ) : null}
              </button>
              {loadMoreError ? (
                <p className="text-caption text-rose-700 dark:text-rose-300">{t("loadMoreError")}</p>
              ) : (
                <p className="text-caption text-text-muted dark:text-text-disabled">
                  {t("showingReviews", { visible: visibleCount, total })}
                </p>
              )}
            </div>
          ) : null}
        </>
      ) : null}
    </section>
  );
}

function RoleButton({
  active,
  count,
  onClick,
  children,
}: {
  active: boolean;
  count: number;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex min-h-11 min-w-0 flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-lg border px-2 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 sm:px-3 ${
        active
          ? "border-brand-200 bg-brand-50 text-brand-700 shadow-sm dark:border-brand-800 dark:bg-brand-950/50 dark:text-brand-300"
          : "border-transparent text-text-secondary hover:bg-surface-card hover:text-brand-700 dark:hover:text-brand-300"
      }`}
    >
      {children}
      <span className={`inline-flex min-w-6 items-center justify-center rounded-full px-1.5 py-0.5 text-xs tabular-nums ${active ? "bg-brand-100 text-brand-700 dark:bg-brand-900 dark:text-brand-200" : "bg-surface-card text-text-secondary"}`}>
        {count}
      </span>
    </button>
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
      className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
        active
          ? "border-brand-600 bg-brand-600 text-white shadow-sm"
          : "border-ui-border bg-surface-card text-text-secondary hover:border-ui-border-strong hover:text-text-primary dark:border-ui-border dark:bg-surface-card dark:text-text-secondary dark:hover:border-ui-border-strong dark:hover:text-text-primary"
      }`}
    >
      {children}
    </button>
  );
}
