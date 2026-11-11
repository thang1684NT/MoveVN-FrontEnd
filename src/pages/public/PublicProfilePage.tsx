import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import ReportViolationButton from "@/features/violations/ReportViolationButton";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ChevronRight, RotateCw, UserRound, UserX } from "lucide-react";
import ProfileSkeleton from "@/features/users/components/ProfileSkeleton";
import ProfileSidebar from "@/features/users/components/ProfileSidebar";
import OwnerProfileMain from "@/features/users/components/OwnerProfileMain";
import CustomerProfileMain from "@/features/users/components/CustomerProfileMain";
import { buildCustomerStats, buildOwnerStats } from "@/features/users/utils/profileStats";
import {
  getPublicUserProfile,
  isPublicProfileNotFound,
  type PublicUserProfile,
} from "@/features/users/services/publicUserProfileService";
import { getApiErrorMessage } from "@/services/apiClient";

export default function PublicProfilePage() {
  const { t } = useTranslation("users");
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const numericId = Number(id);

  const [profile, setProfile] = useState<PublicUserProfile | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "notfound" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState("");

  const load = useCallback(async () => {
    if (!Number.isInteger(numericId) || numericId <= 0) {
      setStatus("notfound");
      return;
    }

    setStatus("loading");
    try {
      const data = await getPublicUserProfile(numericId);
      setProfile(data);
      setStatus("ready");
    } catch (error) {
      if (isPublicProfileNotFound(error)) {
        setStatus("notfound");
        return;
      }
      setErrorMessage(getApiErrorMessage(error, t("page.loadErrorMessage")));
      setStatus("error");
    }
  }, [numericId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const stats = useMemo(() => {
    if (!profile) return [];
    return profile.isOwner ? buildOwnerStats(profile) : buildCustomerStats(profile);
  }, [profile]);

  return (
    <div className="min-h-screen bg-surface-base pb-16">
      <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-100 bg-gradient-to-r from-brand-50/80 via-surface-card to-surface-card p-3 shadow-sm dark:border-ui-border dark:from-brand-950/30 sm:px-4">
          <nav aria-label={t("page.navAria")} className="flex min-w-0 flex-wrap items-center gap-2 text-sm">
            <button
              type="button"
              onClick={() => {
                const historyIndex = window.history.state?.idx;
                if (typeof historyIndex === "number" && historyIndex > 0) navigate(-1);
                else navigate("/vehicle");
              }}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-ui-border bg-surface-card px-3 font-semibold text-text-secondary shadow-sm transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden />
              {t("page.back")}
            </button>
            <ChevronRight className="h-4 w-4 text-text-muted" aria-hidden />
            <span aria-current="page" className="inline-flex items-center gap-2 font-semibold text-brand-700 dark:text-brand-300">
              <UserRound className="h-4 w-4" aria-hidden />
              {t("page.current")}
            </span>
          </nav>
          {status === "ready" && profile ? (
            <ReportViolationButton targetType="User" targetId={profile.userId} targetLabel={profile.fullName} />
          ) : null}
        </div>

        {status === "loading" ? <ProfileSkeleton /> : null}

        {status === "notfound" ? (
          <div className="flex min-h-[40vh] flex-col items-center justify-center text-center">
            <UserX className="h-12 w-12 text-slate-300 dark:text-text-disabled" aria-hidden />
            <h1 className="mt-3 text-lg font-semibold text-text-secondary dark:text-text-primary">{t("page.notFoundTitle")}</h1>
            <p className="mt-1 text-sm text-text-muted dark:text-text-secondary">
              {t("page.notFoundDescription")}
            </p>
            <Link to="/" className="mt-4 text-sm font-medium text-brand-700 hover:underline dark:text-brand-300">
              {t("page.backHome")}
            </Link>
          </div>
        ) : null}

        {status === "error" ? (
          <div className="flex min-h-[40vh] flex-col items-center justify-center text-center">
            <h1 className="text-lg font-semibold text-text-secondary dark:text-text-primary">{t("page.loadErrorTitle")}</h1>
            <p className="mt-1 max-w-md text-sm text-text-muted dark:text-text-secondary">{errorMessage}</p>
            <button
              type="button"
              onClick={() => void load()}
              className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
            >
              <RotateCw className="h-4 w-4" />
              {t("page.retry")}
            </button>
          </div>
        ) : null}

        {status === "ready" && profile ? (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            <aside className="min-w-0 lg:col-span-4 lg:sticky lg:top-24 lg:self-start">
              <ProfileSidebar
                profile={profile}
                roleLabel={profile.isOwner ? t("page.roleOwner") : t("page.roleRenter")}
                stats={stats}
                verifiedNote={profile.isOwner ? t("page.verifiedNoteOwner") : undefined}
              />
            </aside>
            <div className="min-w-0 lg:col-span-8">
              {profile.isOwner ? <OwnerProfileMain profile={profile} /> : <CustomerProfileMain profile={profile} />}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
