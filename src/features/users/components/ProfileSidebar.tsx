import { useState } from "react";
import { useTranslation } from "react-i18next";
import { BadgeCheck, ShieldCheck, Share2 } from "lucide-react";
import Badge from "@/components/ui/Badge";
import UserAvatar from "@/components/common/UserAvatar";
import type { PublicUserProfile } from "@/features/users/services/publicUserProfileService";
import type { ProfileStat } from "@/features/users/utils/profileStats";
import { memberYear, relativeTime } from "@/features/users/utils/profileTime";

type ProfileSidebarProps = {
  profile: PublicUserProfile;
  roleLabel: string;
  stats: ProfileStat[];
  verifiedNote?: string;
};

export default function ProfileSidebar({ profile, roleLabel, stats, verifiedNote }: ProfileSidebarProps) {
  const { t } = useTranslation("profile");
  const [shareState, setShareState] = useState<"idle" | "copied">("idle");
  const year = memberYear(profile.createdAt);

  const presence = profile.isOnline
    ? t("online")
    : profile.lastSeenAt
      ? t("lastSeen", { time: relativeTime(profile.lastSeenAt) })
      : null;

  async function handleShare() {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: profile.fullName, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setShareState("copied");
      window.setTimeout(() => setShareState("idle"), 2000);
    } catch {
      // Sharing was dismissed or unavailable — nothing to surface to the user.
    }
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border border-ui-border/80 bg-surface-card p-6 shadow-sm dark:border-ui-border dark:bg-surface-card">
      <div className="absolute inset-x-0 top-0 h-1.5 bg-brand-600" aria-hidden />

      <div className="flex flex-col items-center text-center">
        <div className="relative">
          <UserAvatar fullName={profile.fullName} avatarUrl={profile.avatarUrl} className="h-24 w-24 text-3xl" />
          {profile.isVerified ? (
            <span
              title={t("verifiedAccount")}
              className="absolute -bottom-0.5 -right-0.5 flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-white ring-2 ring-white dark:ring-surface-card"
            >
              <BadgeCheck className="h-4 w-4" />
            </span>
          ) : null}
        </div>

        <h1 className="mt-4 text-xl font-bold tracking-tight text-text-primary dark:text-text-primary">{profile.fullName}</h1>

        <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
          <Badge variant={profile.isOwner ? "primary" : "default"}>{roleLabel}</Badge>
          {profile.isVerified ? (
            <Badge variant="success">
              <BadgeCheck className="h-3.5 w-3.5" />
              {t("verifiedBadge")}
            </Badge>
          ) : null}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs font-medium text-text-muted dark:text-text-secondary">
          {presence ? (
            <span className="inline-flex items-center gap-1">
              {profile.isOnline ? <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" /> : null}
              {presence}
            </span>
          ) : null}
          {presence && year ? <span className="text-slate-300 dark:text-text-disabled">•</span> : null}
          {year ? <span>{t("memberSince", { year })}</span> : null}
        </div>

        <button
          type="button"
          onClick={handleShare}
          className="mt-5 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-brand-100 bg-brand-50 text-sm font-semibold text-brand-700 transition-colors hover:border-brand-300 hover:bg-brand-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-brand-800 dark:bg-brand-950/30 dark:text-brand-300 dark:hover:bg-brand-900/40"
        >
          <Share2 className="h-4 w-4" aria-hidden />
          {shareState === "copied" ? t("linkCopied") : t("shareProfile")}
        </button>
      </div>

      <hr className="my-5 border-ui-border dark:border-ui-border" />

      <dl className="grid grid-cols-2 gap-3">
        {stats.map((stat, index) => {
          const isLonelyLast = stats.length % 2 === 1 && index === stats.length - 1;
          return (
            <div
              key={stat.label}
              className={`rounded-xl border border-ui-border bg-surface-base/80 p-3 text-center dark:border-ui-border dark:bg-surface-subtle ${
                isLonelyLast ? "col-span-2" : ""
              }`}
            >
              <dd className="flex items-center justify-center gap-1 text-2xl font-bold tracking-tight text-brand-700 dark:text-brand-300">
                {stat.value}
                {stat.star ? <span className="text-sm text-amber-400">★</span> : null}
              </dd>
              <dt className="mt-1 text-xs font-medium leading-5 text-text-secondary">{stat.label}</dt>
            </div>
          );
        })}
      </dl>

      {profile.isVerified && verifiedNote ? (
        <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-brand-100 bg-brand-50/60 p-3 dark:border-brand-900 dark:bg-brand-950/30">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600 dark:text-brand-300" aria-hidden />
          <div>
            <p className="text-xs font-semibold text-brand-900 dark:text-brand-200">{t("identityVerified")}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-brand-800/80 dark:text-brand-300/80">{verifiedNote}</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
