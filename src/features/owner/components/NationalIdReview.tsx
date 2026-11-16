import { AlertCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";

interface NationalIdReviewProps {
  fullName: string;
  nationalIdNumber: string;
  frontImageUrl?: string;
  backImageUrl?: string;
  onRetake: () => void;
  onAccept: () => void;
}

export default function NationalIdReview({
  fullName,
  nationalIdNumber,
  frontImageUrl,
  backImageUrl,
  onRetake,
  onAccept,
}: NationalIdReviewProps) {
  const { t } = useTranslation("owner");
  return (
    <div className="mx-auto max-w-lg">
      <h1 className="mb-2 text-2xl font-bold text-text-primary">{t("nationalId.review.title")}</h1>
      <p className="mb-6 text-text-secondary">{t("nationalId.review.description")}</p>

      <div className="mb-6 rounded-lg border border-zinc-200 bg-zinc-50 p-4">
        <div className="mb-4 grid gap-3">
          <div>
            <p className="text-xs font-semibold uppercase text-text-muted">{t("nationalId.review.fullName")}</p>
            <p className="text-base font-medium text-text-primary">{fullName}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase text-text-muted">{t("nationalId.review.idNumber")}</p>
            <p className="text-base font-medium text-text-primary">{nationalIdNumber}</p>
          </div>
        </div>

        <div className="flex gap-2 rounded-md bg-amber-50 p-3 text-sm text-amber-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{t("nationalId.review.warning")}</span>
        </div>
      </div>

      {frontImageUrl ? (
        <div className="mb-6 grid gap-4 sm:grid-cols-2">
          <div>
            <p className="mb-1 text-xs font-semibold text-text-muted">{t("nationalId.review.front")}</p>
            <img src={frontImageUrl} alt={t("nationalId.review.frontAlt")} className="rounded-lg border border-zinc-200" />
          </div>
          <div>
            <p className="mb-1 text-xs font-semibold text-text-muted">{t("nationalId.review.back")}</p>
            <img src={backImageUrl} alt={t("nationalId.review.backAlt")} className="rounded-lg border border-zinc-200" />
          </div>
        </div>
      ) : null}

      <div className="flex gap-3">
        <Button className="flex-1" variant="secondary" onClick={onRetake}>
          {t("nationalId.review.retake")}
        </Button>
        <Button className="flex-1" onClick={onAccept}>
          {t("nationalId.review.accept")}
        </Button>
      </div>
    </div>
  );
}
