import { useTranslation } from "react-i18next";
import { ClipboardList } from "lucide-react";
import ProfileReviewsPanel from "@/features/users/components/ProfileReviewsPanel";
import type { PublicUserProfile } from "@/features/users/services/publicUserProfileService";

export default function CustomerProfileMain({ profile }: { profile: PublicUserProfile }) {
  const { t } = useTranslation("profile");
  return (
    <div className="space-y-5">
      {/* Info notice for customer profile */}
      <div className="flex items-start gap-3 rounded-2xl border border-brand-100 bg-gradient-to-r from-brand-50/80 to-surface-card p-4 shadow-sm dark:border-ui-border dark:from-brand-950/30">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 dark:bg-brand-950/30">
          <ClipboardList className="h-5 w-5 text-brand-600 dark:text-brand-300" />
        </div>
        <div>
          <p className="text-sm font-semibold text-brand-700 dark:text-brand-300">{t("renterProfileTitle")}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-text-muted dark:text-text-secondary">
            {t("renterProfileDescription")}
          </p>
        </div>
      </div>

      <ProfileReviewsPanel profile={profile} description={t("publicReviewHistory")} />
    </div>
  );
}
