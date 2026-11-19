import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CheckCircle2, CreditCard, FileBadge, IdCard } from "lucide-react";
import Button from "@/components/common/Button";
import PageLoader from "@/components/common/PageLoader";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import StatusBadge from "@/components/dashboard/StatusBadge";
import { useOwnerApplication } from "@/features/owner/hooks/useOwnerApplication";

export default function BecomeOwnerPage() {
  const navigate = useNavigate();
  const { t } = useTranslation("users");
  const { application, wizardStep, isLoading, error, handleSubmit } = useOwnerApplication(null);

  useEffect(() => {
    if (application?.isOwner || wizardStep === "already-owner" || wizardStep === "owner-success") {
      navigate("/account", { replace: true });
    }
  }, [application?.isOwner, navigate, wizardStep]);

  if (isLoading && !application) return <PageLoader label={t("becomeOwner.verificationLoading")} />;

  const cccdComplete = application?.nationalIdVerified ?? false;
  const driverLicenseComplete = application?.driverLicenseVerified ?? false;
  const bankComplete = application?.bankInfoCompleted ?? false;
  const readyToUpgrade = cccdComplete && driverLicenseComplete && bankComplete;
  const emailVerified = application?.emailVerified ?? false;

  const cards = [
    {
      title: t("becomeOwner.cccdStatus"),
      complete: cccdComplete,
      icon: IdCard,
      action: t(cccdComplete ? "becomeOwner.viewCccd" : "becomeOwner.verifyCccd"),
      to: "/become-owner/cccd",
    },
    {
      title: t("becomeOwner.driverLicenseStatus"),
      complete: driverLicenseComplete,
      icon: FileBadge,
      action: t(driverLicenseComplete ? "becomeOwner.viewDriverLicense" : "becomeOwner.verifyDriverLicense"),
      to: "/account/verification/drivers-license",
    },
    {
      title: t("becomeOwner.bankStatus"),
      complete: bankComplete,
      icon: CreditCard,
      action: t(bankComplete ? "becomeOwner.viewBank" : "becomeOwner.updateBank"),
      to: "/become-owner/bank",
    },
  ];

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <DashboardHeader
        eyebrow={t("becomeOwner.verificationEyebrow")}
        title={t("becomeOwner.verificationTitle")}
        description={t("becomeOwner.verificationDescription")}
      />

      <section aria-label={t("becomeOwner.verificationTitle")} className="space-y-3">
        {cards.map((card) => (
          <Link
            key={card.title}
            to={card.to}
            className="group flex min-h-28 items-center justify-between gap-4 rounded-md border border-ui-border bg-surface-card p-4 shadow-sm shadow-slate-950/5 transition-colors hover:border-brand-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-md ring-1 ${card.complete ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-surface-base text-brand-700 ring-ui-border"}`}>
                <card.icon aria-hidden="true" className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="font-semibold text-text-primary">{card.title}</p>
                <div className="mt-2">
                  <StatusBadge tone={card.complete ? "emerald" : "amber"}>
                    {card.complete ? t("becomeOwner.complete") : t("becomeOwner.incomplete")}
                  </StatusBadge>
                </div>
              </div>
            </div>
            <span className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-brand-700">
              <span className="hidden sm:inline">{card.action}</span>
              <ArrowRight aria-hidden="true" className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </span>
          </Link>
        ))}
      </section>

      {error ? (
        <p role="alert" className="rounded-md border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>
      ) : null}

      {readyToUpgrade ? (
        <div className="space-y-3">
          {!emailVerified ? <p className="text-sm text-text-secondary">{t("becomeOwner.emailRequired")}</p> : null}
          <Button
            size="lg"
            className="w-full"
            disabled={!emailVerified}
            isLoading={isLoading}
            onClick={() => { void handleSubmit().catch(() => undefined); }}
          >
            {!isLoading ? <CheckCircle2 aria-hidden="true" className="h-5 w-5" /> : null}
            {t("becomeOwner.upgradeOwner")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
