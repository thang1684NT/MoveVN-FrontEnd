import { useCallback, useEffect, useMemo, useState } from "react";
import ReportViolationButton from "@/features/violations/ReportViolationButton";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, RotateCw, UserX } from "lucide-react";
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
      setErrorMessage(getApiErrorMessage(error, "Không thể tải hồ sơ. Vui lòng thử lại."));
      setStatus("error");
    }
  }, [numericId]);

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
        <div className="mb-5 flex items-center gap-2 text-sm text-text-muted dark:text-text-secondary">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-1.5 transition-colors hover:text-brand-700 dark:hover:text-brand-300"
          >
            <ArrowLeft className="h-4 w-4" />
            Quay lại
          </button>
          <span className="text-slate-300 dark:text-text-disabled">/</span>
          <span className="font-medium text-text-primary dark:text-text-primary">Hồ sơ người dùng</span>
          {profile ? (
            <ReportViolationButton targetType="User" targetId={profile.userId} targetLabel={profile.fullName} />
          ) : null}
        </div>

        {status === "loading" ? <ProfileSkeleton /> : null}

        {status === "notfound" ? (
          <div className="flex min-h-[40vh] flex-col items-center justify-center text-center">
            <UserX className="h-12 w-12 text-slate-300 dark:text-text-disabled" aria-hidden />
            <h1 className="mt-3 text-lg font-semibold text-text-secondary dark:text-text-primary">Không tìm thấy người dùng</h1>
            <p className="mt-1 text-sm text-text-muted dark:text-text-secondary">
              Người dùng không tồn tại hoặc đã bị vô hiệu hoá.
            </p>
            <Link to="/" className="mt-4 text-sm font-medium text-brand-700 hover:underline dark:text-brand-300">
              Về trang chủ
            </Link>
          </div>
        ) : null}

        {status === "error" ? (
          <div className="flex min-h-[40vh] flex-col items-center justify-center text-center">
            <h1 className="text-lg font-semibold text-text-secondary dark:text-text-primary">Chưa tải được hồ sơ</h1>
            <p className="mt-1 max-w-md text-sm text-text-muted dark:text-text-secondary">{errorMessage}</p>
            <button
              type="button"
              onClick={() => void load()}
              className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
            >
              <RotateCw className="h-4 w-4" />
              Thử lại
            </button>
          </div>
        ) : null}

        {status === "ready" && profile ? (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            <aside className="lg:col-span-4 lg:sticky lg:top-6 lg:self-start">
              <ProfileSidebar
                profile={profile}
                roleLabel={profile.isOwner ? "Chủ xe" : "Khách thuê"}
                stats={stats}
                verifiedNote={profile.isOwner ? "MoveVN đã xác minh hồ sơ của chủ xe này." : undefined}
              />
            </aside>
            <div className="lg:col-span-8">
              {profile.isOwner ? <OwnerProfileMain profile={profile} /> : <CustomerProfileMain profile={profile} />}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
