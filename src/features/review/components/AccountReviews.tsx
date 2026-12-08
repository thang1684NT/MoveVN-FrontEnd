import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { CarFront, ChevronLeft, ChevronRight, MessageSquare, RefreshCw, Star } from "lucide-react";
import Alert from "@/components/common/Alert";
import Button from "@/components/common/Button";
import FormDropdown from "@/components/common/FormDropdown";
import UserAvatar from "@/components/common/UserAvatar";
import { Skeleton } from "@/components/common/Skeleton";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import Stars from "@/features/users/components/Stars";
import ReviewSummary from "@/features/users/components/ReviewSummary";
import { getApiErrorMessage } from "@/services/apiClient";
import { getMyReviews, replyReview, type AccountReviewDirection, type AccountReviewRole, type AccountReviewResponse } from "../reviewService";
import ReviewReplyBox from "./ReviewReplyBox";

type ReviewPage = Awaited<ReturnType<typeof getMyReviews>>;
type LoadState = { key: string; status: "loading" | "ready" | "error"; result?: ReviewPage; error?: string };

export default function AccountReviews() {
  const { t, i18n } = useTranslation("accountProfile");
  const userId = useAuthStore(state => state.user?.userId);
  const activeRole = useAuthStore(state => state.activeRole);
  const [direction, setDirection] = useState<AccountReviewDirection>("received");
  const [role, setRole] = useState<AccountReviewRole>(activeRole === "Owner" ? "owner" : "customer");
  const [rating, setRating] = useState("");
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [state, setState] = useState<LoadState>({ key: "", status: "loading" });
  const queryKey = `${userId}:${direction}:${role}:${rating}:${page}`;
  const loading = state.key !== queryKey || state.status === "loading";
  const result = !loading && state.status === "ready" ? state.result : undefined;
  const locale = i18n.resolvedLanguage === "en" ? "en-US" : "vi-VN";

  useEffect(() => {
    const controller = new AbortController();
    setState({ key: queryKey, status: "loading" });
    if (userId) {
      void getMyReviews(direction, role, page, rating ? Number(rating) : undefined, controller.signal)
        .then(result => {
          if (!controller.signal.aborted) setState({ key: queryKey, status: "ready", result });
        })
        .catch((error: unknown) => {
          if (!controller.signal.aborted) setState({ key: queryKey, status: "error", error: getApiErrorMessage(error, t("reviews.loadError")) });
        });
    }
    return () => controller.abort();
  }, [userId, direction, role, rating, page, retry, queryKey, t]);

  async function handleReply(reviewId: number, comment: string, version?: number) {
    const updated = await replyReview(reviewId, comment, version);
    setState(current => current.key === queryKey && current.result ? {
      ...current,
      result: { ...current.result, items: current.result.items.map(review => review.id === reviewId ? { ...review, reply: updated.reply } : review) },
    } : current);
  }

  return (
    <section aria-labelledby="account-reviews-title" className="min-w-0 rounded-xl border border-ui-border bg-surface-card p-4 sm:p-8">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300"><Star className="h-5 w-5" aria-hidden="true" /></span>
        <div>
          <h1 id="account-reviews-title" className="text-xl font-bold text-text-primary">{t("reviews.title")}</h1>
          <p className="mt-1 text-sm text-text-muted">{t("reviews.subtitle")}</p>
        </div>
      </div>

      <div role="group" aria-label={t("reviews.directionLabel")} className="mt-4 grid grid-cols-2 gap-1 rounded-lg border border-ui-border bg-surface-base p-1 sm:mt-6">
        {(["received", "written"] as const).map(value => (
          <button key={value} type="button" aria-pressed={direction === value} onClick={() => { setDirection(value); setPage(1); setRating(""); }}
            className={`min-h-11 rounded-md px-2 py-2 text-xs font-semibold transition-colors sm:text-sm ${direction === value ? "bg-surface-card text-brand-700 shadow-sm dark:text-brand-300" : "text-text-muted hover:text-text-primary"}`}>
            {t(`reviews.${value}`)}
          </button>
        ))}
      </div>

      <div role="group" aria-label={t("reviews.roleLabel")} className="mt-3 flex flex-wrap gap-2 sm:mt-5">
        {(["owner", "customer"] as const).map(value => (
          <button key={value} type="button" aria-pressed={role === value} onClick={() => { setRole(value); setPage(1); setRating(""); }}
          className={`min-h-10 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${role === value ? "border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-800 dark:bg-brand-950/40 dark:text-brand-300" : "border-ui-border bg-surface-card text-text-secondary hover:border-ui-border-strong hover:bg-surface-base"}`}>
            {t(`reviews.asRole.${value}`)}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-text-muted sm:mt-3">{t(`reviews.roleDescription.${direction}.${role}`)}</p>

      {result?.ratingCounts ? (
        <section aria-label={t("reviews.summaryLabel")}>
          <ReviewSummary averageRating={result.averageRating} totalReviews={result.totalReviews} ratingCounts={result.ratingCounts} mobileHorizontal />
        </section>
      ) : null}

      <div className="my-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-text-muted" aria-live="polite">{result ? t("reviews.total", { count: result.totalCount }) : t("reviews.newestFirst")}</p>
        <FormDropdown value={rating} onChange={value => { setRating(value); setPage(1); }} aria-label={t("reviews.ratingFilter")}
          className="mt-0 w-36" triggerClassName="min-h-9 text-xs" menuClassName="text-xs"
          options={[{ value: "", label: t("reviews.allRatings") }, ...[5, 4, 3, 2, 1].map(star => ({ value: String(star), label: t("reviews.stars", { count: star }) }))]} />
      </div>

      {loading ? (
        <div aria-busy="true" aria-label={t("reviews.loading")} className="space-y-5">
          {[0, 1, 2].map(index => <div key={index} className="space-y-3"><Skeleton className="h-10 w-44" /><Skeleton className="h-16 w-full" /></div>)}
        </div>
      ) : state.status === "error" ? (
        <div role="alert" className="space-y-3">
          <Alert variant="error">{state.error}</Alert>
          <Button type="button" variant="secondary" size="sm" onClick={() => setRetry(value => value + 1)}><RefreshCw className="h-3.5 w-3.5" />{t("reviews.retry")}</Button>
        </div>
      ) : result?.items.length ? (
        <div className="divide-y divide-ui-border">
          {result.items.map(review => <AccountReviewCard key={`${direction}:${review.id}`} review={review} direction={direction} locale={locale}
            canReply={direction === "received" && review.revieweeId === userId} onReply={(comment, version) => handleReply(review.id, comment, version)} />)}
        </div>
      ) : (
        <div className="flex flex-col items-center rounded-lg border border-dashed border-ui-border bg-surface-base/50 px-4 py-10 text-center">
          <MessageSquare className="h-8 w-8 text-text-muted" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold text-text-primary">{t(rating ? "reviews.noMatchingReviews" : `reviews.empty.${direction}`)}</p>
          <p className="mt-1 max-w-sm text-xs leading-relaxed text-text-muted">{t(rating ? "reviews.clearRatingHint" : `reviews.emptyHint.${direction}`)}</p>
        </div>
      )}

      {result && result.totalPages > 1 ? (
        <nav aria-label={t("reviews.pagination")} className="mt-5 flex items-center justify-between gap-2 border-t border-ui-border pt-4">
          <Button type="button" variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage(value => value - 1)} aria-label={t("reviews.previous")}><ChevronLeft className="h-4 w-4" /></Button>
          <span className="text-xs text-text-muted">{t("reviews.page", { page: result.page, total: result.totalPages })}</span>
          <Button type="button" variant="secondary" size="sm" disabled={page >= result.totalPages} onClick={() => setPage(value => value + 1)} aria-label={t("reviews.next")}><ChevronRight className="h-4 w-4" /></Button>
        </nav>
      ) : null}
    </section>
  );
}

function AccountReviewCard({ review, direction, locale, canReply, onReply }: {
  review: AccountReviewResponse; direction: AccountReviewDirection; locale: string; canReply: boolean;
  onReply: (comment: string, version?: number) => Promise<void>;
}) {
  const { t } = useTranslation("accountProfile");
  const written = direction === "written";
  const person = written ? { id: review.revieweeId, name: review.revieweeName, avatar: review.revieweeAvatar } : { id: review.reviewerId, name: review.reviewerName, avatar: review.reviewerAvatar };
  const bookingPath = `/${review.bookingRole.toLowerCase()}/bookings/${review.bookingId}`;

  return (
    <article className="min-w-0 py-5 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <UserAvatar fullName={person.name} avatarUrl={person.avatar} alt="" className="h-9 w-9 text-sm" />
          <div className="min-w-0">
            <p className="text-caption text-text-muted">{t(written ? "reviews.reviewFor" : "reviews.reviewFrom")}</p>
            <Link to={`/users/${person.id}`} className="break-words text-sm font-semibold text-text-primary hover:text-brand-700">{person.name}</Link>
          </div>
        </div>
        <time dateTime={review.createdAt} className="text-xs text-text-muted">{new Date(review.createdAt).toLocaleDateString(locale, { timeZone: "Asia/Ho_Chi_Minh" })}</time>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Stars rating={review.rating} className="h-3.5 w-3.5" />
        <span className="rounded bg-surface-subtle px-2 py-1 text-caption text-text-secondary">{t(`reviews.asRole.${review.bookingRole === "Owner" ? "owner" : "customer"}`)}</span>
      </div>
      <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-text-secondary">{review.comment || t("reviews.noComment")}</p>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
        <Link to={bookingPath} className="font-semibold text-brand-700 hover:underline dark:text-brand-300">{review.bookingCode}</Link>
        {review.vehicleName ? <span className="inline-flex min-w-0 items-center gap-1.5 text-text-muted"><CarFront className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /><span className="break-words">{review.vehicleName}</span></span> : null}
      </div>
      <ReviewReplyBox reply={review.reply} canReply={canReply} onSubmit={onReply} />
    </article>
  );
}
