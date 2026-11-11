import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, BadgeCheck, Landmark, PartyPopper } from "lucide-react";
import { useOwnerApplication } from "@/features/owner/hooks/useOwnerApplication";
import OwnerReviewSubmit from "@/features/owner/components/OwnerReviewSubmit";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Button from "@/components/common/Button";

export default function BecomeOwnerPage() {
  const navigate = useNavigate();
  const { t } = useTranslation("users");
  const { application, wizardStep, isLoading, error, handleSubmit } =
    useOwnerApplication(null);

  useEffect(() => {
    if (wizardStep === "already-owner") {
      navigate("/account", { replace: true });
    } else if (wizardStep === "manual-review" || wizardStep === "pending") {
      navigate("/become-owner/pending", { replace: true });
    }
  }, [wizardStep, navigate]);

  if (isLoading && !application) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <LoadingSpinner className="h-8 w-8" />
      </div>
    );
  }

  if (wizardStep === "owner-success") {
    return (
      <div className="mx-auto max-w-3xl py-8">
        <div className="flex flex-col items-center gap-6 text-center">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-green-100">
            <PartyPopper className="h-10 w-10 text-green-600" />
          </div>
          <h2 className="text-2xl font-bold text-text-primary">{t("becomeOwner.successTitle")}</h2>
          <p className="text-text-muted">{t("becomeOwner.successMessage")}</p>
          <Button onClick={() => navigate("/account")} className="mt-4">
            {t("becomeOwner.goToAccount")}
          </Button>
        </div>
      </div>
    );
  }

  // Show review/submit when both are done
  if (wizardStep === "review-submit" && application) {
    return (
      <div className="mx-auto max-w-3xl py-8">
        {error && (
          <div className="mb-4 rounded-md bg-rose-50 p-3 text-sm text-rose-700">{error}</div>
        )}
        <OwnerReviewSubmit
          application={application}
          onSubmit={handleSubmit}
          isLoading={isLoading}
        />
      </div>
    );
  }

  const needCccd = !application?.nationalIdVerified;
  const needBank = !application?.bankInfoCompleted;

  let title: string;
  let message: string;
  let buttons: { label: string; kind: "cccd" | "bank"; to?: string; primary?: boolean }[] = [];

  if (needCccd && needBank) {
    title = t("becomeOwner.completeProfileTitle");
    message = t("becomeOwner.completeProfileMessage");
    buttons = [
      { label: t("becomeOwner.verifyCccd"), kind: "cccd", to: "/become-owner/cccd", primary: true },
      { label: t("becomeOwner.updateBank"), kind: "bank", to: "/become-owner/bank" },
    ];
  } else {
    if (needCccd) buttons.push({ label: t("becomeOwner.verifyCccd"), kind: "cccd", to: "/become-owner/cccd", primary: !needBank });
    if (needBank) buttons.push({ label: t("becomeOwner.updateBank"), kind: "bank", to: "/become-owner/bank", primary: !needCccd });
    title = needCccd ? t("becomeOwner.needCccdTitle") : t("becomeOwner.needBankTitle");
    message = needCccd
      ? t("becomeOwner.needCccdMessage")
      : t("becomeOwner.needBankMessage");
  }

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-4">
      {error && (
        <div className="mb-4 rounded-md bg-rose-50 p-3 text-sm text-rose-700">{error}</div>
      )}
      <div className="w-full max-w-md rounded-xl border border-zinc-200 bg-surface-card p-6 shadow-sm text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-100">
          <AlertTriangle className="h-6 w-6 text-amber-600" />
        </div>

        <h2 className="mb-2 text-lg font-semibold text-text-primary">{title}</h2>
        <p className="mb-6 text-sm text-text-secondary">{message}</p>

        <div className="flex flex-col gap-3">
          {buttons.map((btn) => (
            <button
              key={btn.label}
              onClick={() => btn.to && navigate(btn.to)}
              className={`flex items-center justify-center gap-2 rounded-lg px-6 py-3 text-sm font-semibold transition ${
                btn.primary
                  ? "bg-purple-700 text-white shadow hover:bg-purple-800"
                  : "border border-zinc-200 text-text-primary hover:bg-zinc-50"
              }`}
            >
              {btn.kind === "cccd" ? (
                <BadgeCheck className="h-5 w-5" />
              ) : btn.kind === "bank" ? (
                <Landmark className="h-5 w-5" />
              ) : null}
              {btn.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
