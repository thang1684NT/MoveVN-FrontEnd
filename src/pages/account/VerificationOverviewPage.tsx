import { useEffect, useState } from "react";
import type { ComponentType } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AlertCircle, ArrowRight, CheckCircle2, FileBadge, IdCard, Landmark, Mail } from "lucide-react";
import PageLoader from "@/components/common/PageLoader";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import SectionPanel from "@/components/dashboard/SectionPanel";
import StatusBadge from "@/components/dashboard/StatusBadge";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { getCurrentUser } from "@/features/auth/services/authService";
import { getMyDriverLicense } from "@/features/driverLicenses/services/driverLicenseService";
import type { DriverLicenseStatusResponse } from "@/features/driverLicenses/types";
import LicenseExpiryNotice from "@/features/driverLicenses/components/LicenseExpiryNotice";
import { getMyApplication } from "@/features/owner/services/ownerService";
import type { OwnerApplicationDto } from "@/features/owner/types";

type VerificationItem = {
  description: string;
  icon: ComponentType<{ className?: string }>;
  label: string;
  to: string;
  verified: boolean;
};

export default function VerificationOverviewPage() {
  const { t } = useTranslation("accountVerification");
  const user = useAuthStore((state) => state.user);
  const updateUser = useAuthStore((state) => state.updateUser);
  const [isLoading, setIsLoading] = useState(!user);
  const [ownerApp, setOwnerApp] = useState<OwnerApplicationDto | null>(null);
  const [driverLicense, setDriverLicense] = useState<DriverLicenseStatusResponse | null>(null);

  useEffect(() => {
    let ignore = false;

    async function load() {
      try {
        const currentUser = await getCurrentUser();
        if (!ignore) updateUser(currentUser);
      } catch {
        // Keep cached user if refresh fails.
      } finally {
        if (!ignore) setIsLoading(false);
      }
    }

    async function loadOwnerApp() {
      try {
        const app = await getMyApplication();
        if (!ignore && app?.id > 0) setOwnerApp(app);
      } catch {
        // Optional data.
      }
    }

    async function loadDriverLicense() {
      try {
        const data = await getMyDriverLicense();
        if (!ignore) setDriverLicense(data);
      } catch {
        // Optional data.
      }
    }

    void load();
    void loadOwnerApp();
    void loadDriverLicense();
    return () => {
      ignore = true;
    };
  }, [updateUser]);

  if (isLoading) return <PageLoader label={t("overview.loader")} />;

  const items: VerificationItem[] = [
    { icon: Mail, label: t("overview.items.email"), description: user?.email || "-", verified: user?.isEmailVerified ?? false, to: "#" },
    {
      icon: IdCard,
      label: t("overview.items.cccd"),
      description: t("overview.items.cccdDescription"),
      verified: ownerApp?.nationalIdVerified ?? false,
      to: "/account/verification/cccd",
    },
    {
      icon: FileBadge,
      label: t("overview.items.license"),
      description: driverLicense?.licenseClass
        ? t("overview.items.licenseClass", { class: driverLicense.licenseClass })
        : t("overview.items.licenseAll"),
      verified: driverLicense?.verified ?? false,
      to: "/account/verification/drivers-license",
    },
    {
      icon: Landmark,
      label: t("overview.items.bank"),
      description: t("overview.items.bankDescription"),
      verified: ownerApp?.bankInfoCompleted ?? false,
      to: "/account/bank",
    },
  ];

  const verifiedCount = items.filter((item) => item.verified).length;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <DashboardHeader
        eyebrow={t("overview.eyebrow")}
        title={t("overview.title")}
        description={t("overview.description")}
        actions={
          <StatusBadge tone={verifiedCount === items.length ? "emerald" : "amber"}>
            {t("overview.statusBadge", { verified: verifiedCount, total: items.length })}
          </StatusBadge>
        }
      />

      {driverLicense?.licenses.map(license => <LicenseExpiryNotice key={license.vehicleType} license={license} vehicleType={license.vehicleType} />)}

      <SectionPanel title={t("overview.checklistTitle")} description={t("overview.checklistDescription")}>
        <div className="grid gap-3 md:grid-cols-2">
          {items.map((item) => (
            <Link
              key={item.label}
              to={item.to}
              className={`group flex min-h-[120px] items-start justify-between gap-4 rounded-md border p-4 transition hover:-translate-y-0.5 hover:shadow-md hover:shadow-slate-950/10 ${
                item.verified
                  ? "border-emerald-200 bg-emerald-50/40 hover:border-emerald-300"
                  : "border-ui-border bg-surface-card hover:border-brand-200"
              }`}
            >
              <div className="flex min-w-0 gap-3">
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-md ring-1 ${
                    item.verified ? "bg-surface-card text-emerald-700 ring-emerald-200" : "bg-surface-base text-text-secondary ring-slate-200"
                  }`}
                >
                  <item.icon className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="font-semibold text-text-primary">{item.label}</p>
                  <p className="mt-1 truncate text-sm text-text-secondary">{item.description}</p>
                  <div className="mt-3">
                    <StatusBadge tone={item.verified ? "emerald" : "amber"}>
                      {item.verified ? t("overview.verified") : t("overview.unverified")}
                    </StatusBadge>
                  </div>
                </div>
              </div>
              <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-text-muted transition group-hover:translate-x-0.5 group-hover:text-brand-700" />
            </Link>
          ))}
        </div>
      </SectionPanel>

      <div className="rounded-md border border-ui-border bg-surface-card p-4 shadow-sm shadow-slate-950/5">
        <div className="flex items-start gap-3">
          <span className="rounded-md bg-brand-50 p-2 text-brand-700 ring-1 ring-brand-100">
            {verifiedCount === items.length ? <CheckCircle2 className="h-5 w-5" /> : <AlertCircle className="h-5 w-5" />}
          </span>
          <div>
            <p className="font-semibold text-text-primary">
              {verifiedCount === items.length ? t("overview.readyTitle") : t("overview.pendingTitle")}
            </p>
            <p className="mt-1 text-sm leading-6 text-text-secondary">
              {t("overview.footerDescription")}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
