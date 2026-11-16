import { Shield, Camera, CheckCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";

interface NationalIdIntroProps {
  onNext: () => void;
}

export default function NationalIdIntro({ onNext }: NationalIdIntroProps) {
  const { t } = useTranslation("owner");
  return (
    <div className="mx-auto max-w-lg text-center">
      <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-brand-100">
        <Shield className="h-8 w-8 text-brand-700" />
      </div>

      <h1 className="mb-2 text-2xl font-bold text-text-primary">{t("nationalId.intro.title")}</h1>
      <p className="mb-8 text-text-secondary">
        {t("nationalId.intro.description")}
      </p>

      <div className="mb-8 space-y-4 text-left">
        <div className="flex items-start gap-3">
          <Camera className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
          <div>
            <p className="font-medium text-text-primary">{t("nationalId.intro.step1Title")}</p>
            <p className="text-sm text-text-muted">{t("nationalId.intro.step1Description")}</p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <CheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
          <div>
            <p className="font-medium text-text-primary">{t("nationalId.intro.step2Title")}</p>
            <p className="text-sm text-text-muted">{t("nationalId.intro.step2Description")}</p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Shield className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
          <div>
            <p className="font-medium text-text-primary">{t("nationalId.intro.step3Title")}</p>
            <p className="text-sm text-text-muted">{t("nationalId.intro.step3Description")}</p>
          </div>
        </div>
      </div>

      <Button className="w-full" size="lg" onClick={onNext}>
        {t("nationalId.intro.start")}
      </Button>
    </div>
  );
}
