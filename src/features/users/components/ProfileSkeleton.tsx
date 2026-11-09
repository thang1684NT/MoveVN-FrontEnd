import { useTranslation } from "react-i18next";
import { Skeleton } from "@/components/common/Skeleton";

export default function ProfileSkeleton() {
  const { t } = useTranslation("profile");

  return (
    <div role="status" aria-label={t("loadingAria")} className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
      {/* Sidebar skeleton */}
      <div className="lg:col-span-4">
        <div className="overflow-hidden rounded-2xl border border-ui-border/80 bg-surface-card shadow-sm dark:border-ui-border dark:bg-surface-card">
          {/* Brand stripe */}
          <div className="h-1.5 w-full bg-surface-subtle dark:bg-surface-subtle" />
          <div className="p-6">
            <div className="flex flex-col items-center">
              <Skeleton className="h-24 w-24 rounded-full" />
              <Skeleton className="mt-4 h-6 w-44" />
              <div className="mt-3 flex gap-2">
                <Skeleton className="h-5 w-16 rounded-full" />
                <Skeleton className="h-5 w-24 rounded-full" />
              </div>
              <Skeleton className="mt-3 h-4 w-52" />
              <Skeleton className="mt-5 h-10 w-full rounded-xl" />
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3">
              {Array.from({ length: 4 }, (_, index) => (
                <div
                  key={index}
                  className="rounded-xl border border-ui-border bg-surface-base/80 p-3 dark:border-ui-border dark:bg-surface-subtle"
                >
                  <Skeleton className="mx-auto h-6 w-12" />
                  <Skeleton className="mx-auto mt-2 h-3 w-20" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Main panel skeleton */}
      <div className="space-y-5 lg:col-span-8">
        {/* Tab bar */}
        <Skeleton className="h-14 w-full rounded-2xl" />

        {/* Search bar */}
        <Skeleton className="h-10 w-full rounded-xl" />

        {/* Filter chips row */}
        <div className="flex items-center gap-2">
          <Skeleton className="h-7 w-24 rounded-full" />
          <Skeleton className="h-7 w-20 rounded-full" />
          <Skeleton className="h-7 w-24 rounded-full" />
          <div className="ml-auto flex gap-2">
            <Skeleton className="h-9 w-28 rounded-lg" />
            <Skeleton className="h-9 w-20 rounded-lg" />
          </div>
        </div>

        {/* Vehicle cards grid */}
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 4 }, (_, index) => (
            <div
              key={index}
              className="overflow-hidden rounded-2xl border border-ui-border/80 bg-surface-card shadow-sm dark:border-ui-border dark:bg-surface-card"
            >
              <Skeleton className="aspect-[16/10] w-full rounded-none" />
              <div className="space-y-2 p-4">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
                <div className="mt-3 border-t border-ui-border pt-3 dark:border-ui-border">
                  <Skeleton className="h-4 w-24" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
