import { useTranslation } from "react-i18next";
import { Construction } from "lucide-react";

export default function UnderDevelopment({
  title,
  description,
}: {
  title?: string;
  description?: string;
}) {
  const { t } = useTranslation("common");
  return (
    <div className="flex flex-col items-center justify-center py-24">
      <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-amber-100">
        <Construction className="h-10 w-10 text-amber-600" />
      </div>
      <h2 className="mb-2 text-xl font-bold text-text-primary">
        {title ?? t("underDevelopmentTitle")}
      </h2>
      <p className="max-w-md text-center text-sm text-text-muted">
        {description ?? t("underDevelopmentDescription")}
      </p>
    </div>
  );
}
