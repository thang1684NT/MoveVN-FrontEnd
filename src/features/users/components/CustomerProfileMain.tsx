import { ClipboardList } from "lucide-react";
import ProfileReviewsPanel from "@/features/users/components/ProfileReviewsPanel";
import type { PublicUserProfile } from "@/features/users/services/publicUserProfileService";

export default function CustomerProfileMain({ profile }: { profile: PublicUserProfile }) {
  return (
    <div className="space-y-5">
      {/* Info notice for customer profile */}
      <div className="flex items-start gap-3 rounded-2xl border border-ui-border/80 bg-surface-card p-4 shadow-sm dark:border-ui-border dark:bg-surface-card">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 dark:bg-brand-950/30">
          <ClipboardList className="h-5 w-5 text-brand-600 dark:text-brand-300" />
        </div>
        <div>
          <p className="text-sm font-semibold text-text-primary dark:text-text-primary">Hồ sơ khách thuê</p>
          <p className="mt-0.5 text-xs leading-relaxed text-text-muted dark:text-text-secondary">
            Hồ sơ này hiển thị lịch sử đánh giá mà người dùng nhận được từ các chủ xe sau khi hoàn thành chuyến thuê.
          </p>
        </div>
      </div>

      <ProfileReviewsPanel profile={profile} description="Nhận xét công khai từ các chủ xe." />
    </div>
  );
}
