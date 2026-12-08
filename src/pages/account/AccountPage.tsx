import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AlertCircle, CheckCircle2, CreditCard, FileBadge, IdCard, KeyRound, Landmark, Mail, Monitor, ShieldCheck, Star } from "lucide-react";
import Alert from "@/components/common/Alert";
import PageLoader from "@/components/common/PageLoader";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { getCurrentUser } from "@/features/auth/services/authService";
import { getFriendlyAuthError } from "@/features/auth/utils/authErrors";
import { getMyDriverLicense } from "@/features/driverLicenses/services/driverLicenseService";
import type { DriverLicenseStatusResponse } from "@/features/driverLicenses/types";
import { getMyApplication } from "@/features/owner/services/ownerService";
import type { OwnerApplicationDto } from "@/features/owner/types";
import PinChangeModal from "@/features/pin/components/PinChangeModal";
import PinForgotModal from "@/features/pin/components/PinForgotModal";
import PinSetupModal from "@/features/pin/components/PinSetupModal";
import { getPinStatus } from "@/features/pin/services/pinService";
import type { VerifyPinResult } from "@/features/pin/hooks/usePinReveal";
import { showToast } from "@/components/common/toastStore";

const roleLabels: Record<string, string> = {
  Admin: "roles.Admin",
  Staff: "roles.Staff",
  Owner: "roles.Owner",
  Customer: "roles.Customer",
};

function VerifiedBadge({ verified }: { verified: boolean }) {
  const { t } = useTranslation("account");
  if (verified) {
    return (
      <span className="inline-flex max-w-full items-start gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
        <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0" />
        <span className="min-w-0 break-words">{t("verified")}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex max-w-full items-start gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 ring-1 ring-amber-200">
      <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" />
      <span className="min-w-0 break-words">{t("unverified")}</span>
    </span>
  );
}

export default function AccountPage() {
  const { t } = useTranslation("account");
  const { t: tSecurity } = useTranslation("accountSecurity");
  const user = useAuthStore((state) => state.user);
  const updateUser = useAuthStore((state) => state.updateUser);
  const [apiError, setApiError] = useState("");
  const [isLoading, setIsLoading] = useState(!user);
  const [ownerApp, setOwnerApp] = useState<OwnerApplicationDto | null>(null);
  const [driverLicense, setDriverLicense] = useState<DriverLicenseStatusResponse | null>(null);
  const [isPinSet, setIsPinSet] = useState<boolean | null>(null);
  const [showChangePin, setShowChangePin] = useState(false);
  const [showForgotPin, setShowForgotPin] = useState(false);
  const [showSetupPin, setShowSetupPin] = useState(false);

  useEffect(() => {
    let ignore = false;
    async function load() {
      try {
        const currentUser = await getCurrentUser();
        if (!ignore) updateUser(currentUser);
      } catch (error) {
        if (!ignore) setApiError(getFriendlyAuthError(error));
      } finally {
        if (!ignore) setIsLoading(false);
      }
    }
    async function loadOwnerApp() {
      try {
        const app = await getMyApplication();
        if (!ignore && app?.id > 0) setOwnerApp(app);
      } catch { /* ignore */ }
    }
    async function loadDriverLicense() {
      try {
        const data = await getMyDriverLicense();
        if (!ignore) setDriverLicense(data);
      } catch { /* ignore */ }
    }
    async function loadPinStatus() {
      try {
        const status = await getPinStatus();
        if (!ignore) setIsPinSet(status.isPinSet);
      } catch { /* ignore: fallback mở đổi PIN, backend báo PIN_NOT_SET nếu chưa có */ }
    }
    void load();
    void loadOwnerApp();
    void loadDriverLicense();
    void loadPinStatus();
    return () => { ignore = true; };
  }, [updateUser]);

  async function refreshPinStatus() {
    try {
      const status = await getPinStatus();
      setIsPinSet(status.isPinSet);
    } catch { /* ignore */ }
  }

  function handlePinAction() {
    if (isPinSet === false) {
      setShowSetupPin(true);
    } else {
      setShowChangePin(true);
    }
  }

  async function handleSetupDoneFromAccount(): Promise<VerifyPinResult> {
    setShowSetupPin(false);
    await refreshPinStatus();
    return { ok: true };
  }

  if (isLoading) {
    return <PageLoader label={t("loader")} />;
  }

  return (
    <div className="space-y-6">
      {apiError ? <Alert variant="error">{apiError}</Alert> : null}

      <div className="rounded-xl border border-ui-border bg-surface-card p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5">
          <div className="shrink-0">
            <div className="h-16 w-16 overflow-hidden rounded-full border-2 border-ui-border sm:h-20 sm:w-20">
              {user?.avatarUrl ? (
                <img src={user.avatarUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-surface-subtle text-2xl font-bold text-text-muted">
                  {user?.fullName?.charAt(0)?.toUpperCase() || "?"}
                </div>
              )}
            </div>
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <h1 className="break-words text-xl font-bold text-text-primary sm:text-2xl">{user?.fullName || "-"}</h1>
            <div className="flex flex-wrap items-center gap-2">
              {user?.roles?.map((role) => {
                const colorMap: Record<string, string> = {
                  Customer: "bg-blue-50 text-blue-700 ring-blue-200",
                  Owner: "bg-amber-50 text-amber-700 ring-amber-200",
                  Staff: "bg-cyan-50 text-cyan-700 ring-cyan-200",
                  Admin: "bg-rose-50 text-rose-700 ring-rose-200",
                };
                return (
                  <span key={role} className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${colorMap[role] || "bg-surface-base text-text-secondary ring-slate-200"}`}>
                    {roleLabels[role] ? t(roleLabels[role]) : role}
                  </span>
                );
              })}
            </div>
            <p className="break-all text-sm text-text-muted">{user?.email || "-"}</p>
          </div>
          <Link
            to="/account/profile"
            className="inline-flex items-center gap-2 self-start rounded-lg border border-ui-border bg-surface-card px-4 py-2 text-sm font-semibold text-text-secondary transition hover:bg-surface-base hover:text-brand-700 sm:self-center"
          >
            {t("viewProfile")}
          </Link>
        </div>
      </div>

      <section aria-labelledby="account-identity-title" className="rounded-xl border border-ui-border bg-surface-card p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 id="account-identity-title" className="min-w-0 text-base font-semibold text-text-primary">{t("identityTitle")}</h2>
          <Link to="/account/verification" className="shrink-0 text-sm font-medium text-brand-700 hover:text-brand-800">
            {t("details")}
          </Link>
        </div>
        <div role="list" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {[
            { icon: Mail, label: t("items.email"), verified: user?.isEmailVerified ?? false },
            { icon: IdCard, label: t("items.cccd"), verified: ownerApp?.nationalIdVerified ?? false },
            { icon: FileBadge, label: t("items.license"), verified: driverLicense?.verified ?? false },
            { icon: Landmark, label: t("items.bank"), verified: ownerApp?.bankInfoCompleted ?? false },
          ].map((item) => (
            <div key={item.label} role="listitem" className="flex min-w-0 flex-wrap items-center gap-3 rounded-lg border border-ui-border bg-surface-base/50 p-3">
              <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${item.verified ? "bg-emerald-100" : "bg-surface-subtle"}`}>
                <item.icon className={`h-4 w-4 ${item.verified ? "text-emerald-600" : "text-text-muted"}`} />
              </div>
              <div className="min-w-0 flex-1 basis-28">
                <p className="text-xs font-medium text-text-muted">{item.label}</p>
                <VerifiedBadge verified={item.verified} />
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <QuickLink to="/account/reviews" icon={Star} title={t("quickLinks.reviews.title")} description={t("quickLinks.reviews.description")} color="purple" />
        <QuickLink to="/account/wallet" icon={CreditCard} title={t("quickLinks.wallet.title")} description={t("quickLinks.wallet.description")} color="emerald" />
        <QuickLink to="/account/security/password" icon={KeyRound} title={t("quickLinks.password.title")} description={t("quickLinks.password.description")} color="orange" />
        <QuickLink
          icon={ShieldCheck}
          title={t("quickLinks.pin.title")}
          description={t("quickLinks.pin.description")}
          color="purple"
          badge={isPinSet === false ? t("quickLinks.pin.notSet") : undefined}
          onClick={handlePinAction}
        />
        <QuickLink to="/account/security/sessions" icon={Monitor} title={t("quickLinks.sessions.title")} description={t("quickLinks.sessions.description")} color="blue" />
        <QuickLink to="/account/verification/cccd" icon={IdCard} title={t("quickLinks.cccd.title")} description={t("quickLinks.cccd.description")} color="purple" />
        <QuickLink to="/account/bank" icon={Landmark} title={t("quickLinks.bank.title")} description={t("quickLinks.bank.description")} color="emerald" />
      </div>

      <PinChangeModal
        isOpen={showChangePin}
        onClose={() => setShowChangePin(false)}
        onSuccess={() => void refreshPinStatus()}
        onForgotPin={() => {
          setShowChangePin(false);
          setShowForgotPin(true);
        }}
      />
      <PinForgotModal
        open={showForgotPin}
        onClose={() => setShowForgotPin(false)}
        onResetDone={() => {
          setShowForgotPin(false);
          void refreshPinStatus();
          showToast({
            type: "success",
            title: tSecurity("pin.forgot.title"),
            message: tSecurity("pin.forgot.success"),
          });
        }}
      />
      <PinSetupModal
        documentType="CCCD"
        open={showSetupPin}
        onClose={() => setShowSetupPin(false)}
        onSetupDone={handleSetupDoneFromAccount}
      />
    </div>
  );
}

function QuickLink({
  badge,
  color,
  description,
  icon: Icon,
  title,
  to,
  onClick,
}: {
  badge?: string;
  color: "orange" | "blue" | "purple" | "emerald";
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  to?: string;
  onClick?: () => void;
}) {
  const colors = {
    orange: "bg-orange-100 text-orange-600",
    blue: "bg-blue-100 text-blue-600",
    purple: "bg-purple-100 text-purple-600",
    emerald: "bg-emerald-100 text-emerald-600",
  };
  const className =
    "group flex min-w-0 items-center gap-4 rounded-xl border border-ui-border bg-surface-card p-4 text-left transition hover:border-brand-200 hover:shadow-sm";
  const content = (
    <>
      <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${colors[color]}`}>
        <Icon className="h-6 w-6" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold text-text-primary group-hover:text-brand-700">
          <span className="min-w-0 break-words">{title}</span>
          {badge ? (
            <span className="inline-flex max-w-full rounded-full bg-amber-50 px-2 py-0.5 text-caption font-semibold text-amber-700 ring-1 ring-amber-200">
              {badge}
            </span>
          ) : null}
        </p>
        <p className="break-words text-sm text-text-muted">{description}</p>
      </div>
    </>
  );
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={`${className} w-full`}>
        {content}
      </button>
    );
  }
  return (
    <Link to={to ?? "#"} className={className}>
      {content}
    </Link>
  );
}
