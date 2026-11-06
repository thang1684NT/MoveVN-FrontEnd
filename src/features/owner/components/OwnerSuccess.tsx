import { PartyPopper, ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";

interface OwnerSuccessProps {
  isApproved: boolean;
}

export default function OwnerSuccess({ isApproved }: OwnerSuccessProps) {
  const { t } = useTranslation("users");
  return (
    <div className="mx-auto max-w-lg text-center">
      <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
        <PartyPopper className="h-8 w-8 text-green-600" />
      </div>

      {isApproved ? (
        <>
          <h1 className="mb-2 text-2xl font-bold text-text-primary">{t("becomeOwner.successTitle")}</h1>
          <p className="mb-8 text-text-secondary">
            {t("becomeOwner.successMessage")}
          </p>
          <Button className="w-full" size="lg" onClick={() => (window.location.href = "/owner")}>
            <ArrowRight className="h-5 w-5" />
            {t("becomeOwner.goToOwnerDashboard")}
          </Button>
        </>
      ) : (
        <>
          <h1 className="mb-2 text-2xl font-bold text-text-primary">{t("becomeOwner.sentTitle")}</h1>
          <p className="mb-8 text-text-secondary">
            {t("becomeOwner.sentMessage")}
          </p>
          <Button className="w-full" size="lg" variant="secondary" onClick={() => (window.location.href = "/customer")}>
            {t("becomeOwner.backHome")}
          </Button>
        </>
      )}
    </div>
  );
}
