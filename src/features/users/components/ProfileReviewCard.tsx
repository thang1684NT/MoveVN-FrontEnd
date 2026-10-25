import { useState } from "react";
import { Link } from "react-router-dom";
import UserAvatar from "@/components/common/UserAvatar";
import type { PublicProfileReview } from "@/features/users/services/publicUserProfileService";
import { relativeTime } from "@/features/users/utils/profileTime";
import Stars from "@/features/users/components/Stars";
import ReviewReplyBox from "@/features/review/components/ReviewReplyBox";

const LONG_COMMENT_LENGTH = 160;

export default function ProfileReviewCard({ review, canReply = false, onReply }: { review: PublicProfileReview; canReply?: boolean; onReply?: (comment: string, version?: number) => Promise<void> }) {
  const [expanded, setExpanded] = useState(false);
  const when = relativeTime(review.createdAt);
  const isLong = Boolean(review.comment && review.comment.length > LONG_COMMENT_LENGTH);

  return (
    <article className="animate-fadeIn py-4 first:pt-0 last:pb-0">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <UserAvatar
            fullName={review.reviewerName}
            avatarUrl={review.reviewerAvatar}
            alt=""
            className="h-10 w-10 shrink-0 text-sm ring-2 ring-white dark:ring-surface-card"
          />
          <div className="min-w-0">
            <Link
              to={`/users/${review.reviewerId}`}
              className="block truncate text-sm font-semibold text-text-primary transition-colors hover:text-brand-700 dark:text-text-primary dark:hover:text-brand-300"
            >
              {review.reviewerName}
            </Link>
            <div className="mt-1 flex items-center gap-2">
              <Stars rating={review.rating} className="h-3.5 w-3.5" />
              <span className="text-xs font-semibold text-amber-500">{review.rating}.0</span>
            </div>
          </div>
        </div>
        {when ? (
          <span className="shrink-0 whitespace-nowrap rounded-full bg-surface-subtle px-2 py-0.5 text-caption font-medium text-text-muted dark:bg-surface-subtle dark:text-text-muted">
            {when}
          </span>
        ) : null}
      </div>

      {review.comment ? (
        <div className="mt-3 rounded-xl border border-ui-border bg-surface-base/70 p-3 dark:border-ui-border dark:bg-surface-subtle">
          <p
            className={`whitespace-pre-line text-sm leading-relaxed text-text-secondary transition-all duration-300 dark:text-text-secondary ${
              isLong && !expanded ? "line-clamp-3" : ""
            }`}
          >
            {review.comment}
          </p>
          {isLong ? (
            <button
              type="button"
              onClick={() => setExpanded((value) => !value)}
              aria-expanded={expanded}
              className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-brand-700 transition-colors hover:text-brand-800 dark:text-brand-300 dark:hover:text-brand-200"
            >
              <span>{expanded ? "Thu gọn ↑" : "Xem thêm ↓"}</span>
            </button>
          ) : null}
        </div>
      ) : (
        <p className="mt-2 text-xs italic text-text-muted dark:text-text-disabled">Không có bình luận.</p>
      )}
      <ReviewReplyBox reply={review.reply} canReply={canReply} onSubmit={onReply} />
    </article>
  );
}
