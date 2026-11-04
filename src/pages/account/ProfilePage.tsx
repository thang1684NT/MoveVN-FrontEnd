import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Camera, Loader2, UserPlus } from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";
import PageLoader from "@/components/common/PageLoader";
import Alert from "@/components/common/Alert";
import { showToast } from "@/components/common/toastStore";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { getCurrentUser, updateProfile, uploadAvatar } from "@/features/auth/services/authService";
import { getFriendlyAuthError } from "@/features/auth/utils/authErrors";

export default function ProfilePage() {
  const { t } = useTranslation("accountProfile");
  const user = useAuthStore((state) => state.user);
  const updateUser = useAuthStore((state) => state.updateUser);
  const [isLoading, setIsLoading] = useState(!user);
  const [apiError, setApiError] = useState("");

  const [fullName, setFullName] = useState(user?.fullName ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let ignore = false;
    async function load() {
      try {
        const currentUser = await getCurrentUser();
        if (!ignore) {
          updateUser(currentUser);
          setFullName(currentUser.fullName ?? "");
          setPhone(currentUser.phone ?? "");
        }
      } catch (error) {
        if (!ignore) setApiError(getFriendlyAuthError(error));
      } finally {
        if (!ignore) setIsLoading(false);
      }
    }
    if (!user) void load();
    else setIsLoading(false);
    return () => { ignore = true; };
  }, [user, updateUser]);

  function handleAvatarSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarFile(file);
    const reader = new FileReader();
    reader.onload = () => setAvatarPreview(reader.result as string);
    reader.readAsDataURL(file);
  }

  function handleDragOver(e: React.DragEvent) { e.preventDefault(); e.stopPropagation(); setIsDragOver(true); }
  function handleDragLeave(e: React.DragEvent) { e.preventDefault(); e.stopPropagation(); setIsDragOver(false); }
  function handleDrop(e: React.DragEvent) {
    e.preventDefault(); e.stopPropagation(); setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) {
      setAvatarFile(file);
      const reader = new FileReader();
      reader.onload = () => setAvatarPreview(reader.result as string);
      reader.readAsDataURL(file);
    }
  }

  async function handleSave() {
    if (!fullName.trim()) return;
    setIsSaving(true);
    try {
      const partial = await updateProfile({ fullName: fullName.trim(), phone: phone.trim() || null });
      if (avatarFile) {
        const url = await uploadAvatar(avatarFile);
        partial.avatarUrl = url;
      }
      updateUser({ ...user, ...partial, roles: user?.roles ?? [] } as any);
      showToast({ type: "success", title: t("success.title"), message: t("success.message") });
    } catch (error) {
      showToast({ type: "error", title: t("errorTitle"), message: getFriendlyAuthError(error) });
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading) return <PageLoader label={t("loader")} />;

  return (
    <div className="mx-auto max-w-2xl">
      <Link to="/account" className="mb-4 flex items-center gap-2 text-sm font-medium text-text-muted hover:text-text-primary">
        <ArrowLeft className="h-4 w-4" />
        {t("backOverview")}
      </Link>

      <div className="rounded-xl border border-ui-border bg-surface-card p-6 sm:p-8">
        <h1 className="text-xl font-bold text-text-primary">{t("title")}</h1>
        <p className="mt-1 text-sm text-text-muted">{t("subtitle")}</p>

        {apiError ? <div className="mt-4"><Alert variant="error">{apiError}</Alert></div> : null}

        <div className="mt-8 space-y-8">
          {/* Avatar */}
          <div className="flex flex-col items-center gap-4">
            <div className="relative">
              <div
                onDragOver={handleDragOver}
                onDragEnter={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`flex h-28 w-28 items-center justify-center overflow-hidden rounded-full border-2 border-dashed text-3xl font-bold shadow-md transition ${
                  isDragOver
                    ? "border-brand-500 bg-brand-50 text-brand-700"
                    : "border-ui-border-strong ui-primary"
                }`}
              >
                {avatarPreview ? (
                  <img src={avatarPreview} alt="" className="h-full w-full rounded-full object-cover" />
                ) : user?.avatarUrl ? (
                  <img src={user.avatarUrl} alt="" className="h-full w-full rounded-full object-cover" />
                ) : (
                  user?.fullName?.charAt(0)?.toUpperCase() || "U"
                )}
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-brand-700 text-white shadow-sm transition hover:bg-brand-800"
              >
                <Camera className="h-4 w-4" />
              </button>
              <input ref={fileInputRef} type="file" accept=".jpg,.jpeg,.png,.webp" className="hidden" onChange={handleAvatarSelect} />
            </div>
            <p className="text-xs text-text-muted">{t("avatarHint")}</p>
          </div>

          {/* Form */}
          <div className="space-y-5">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-text-secondary">{t("fullName.label")}</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-lg border border-ui-border-strong px-4 py-2.5 text-sm text-text-primary outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                placeholder={t("fullName.placeholder")}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-text-secondary">{t("phone.label")}</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-lg border border-ui-border-strong px-4 py-2.5 text-sm text-text-primary outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                placeholder={t("phone.placeholder")}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-text-secondary">{t("email.label")}</label>
              <input
                type="email"
                value={user?.email ?? ""}
                readOnly
                className="w-full cursor-not-allowed rounded-lg border border-ui-border bg-surface-base px-4 py-2.5 text-sm text-text-muted"
              />
              <p className="mt-1 text-xs text-text-muted">{t("email.locked")}</p>
            </div>
          </div>

          {!user?.roles?.includes("Owner") && (
            <div className="border-t border-ui-border pt-6">
              <Link to="/become-owner">
                <Button type="button" variant="secondary" className="w-full">
                  <UserPlus className="h-4 w-4" /> {t("becomeOwner")}
                </Button>
              </Link>
            </div>
          )}

          <div className="flex gap-3 border-t border-ui-border pt-6">
            <Link to="/account" className="flex-1">
              <Button type="button" variant="secondary" className="w-full">
                {t("cancel")}
              </Button>
            </Link>
            <Button type="button" className="flex-1" onClick={handleSave} disabled={isSaving || !fullName.trim()}>
              {isSaving ? <><Loader2 className="h-4 w-4 animate-spin" /> {t("saving")}</> : t("save")}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
