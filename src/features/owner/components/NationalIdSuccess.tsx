import { CheckCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";

interface NationalIdSuccessProps {
  onNext: () => void;
}

export default function NationalIdSuccess({ onNext }: NationalIdSuccessProps) {
  const { t } = useTranslation("owner");
  return (
    <div className="mx-auto max-w-lg text-center">
      <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
        <CheckCircle className="h-8 w-8 text-green-600" />
      </div>

      <h1 className="mb-2 text-2xl font-bold text-text-primary">{t("nationalId.success.title")}</h1>
      <p className="mb-8 text-text-secondary">
        {t("nationalId.success.description")}
      </p>

      <Button className="w-full" size="lg" onClick={onNext}>
        {t("nationalId.success.continue")}
      </Button>
    </div>
  );
}
