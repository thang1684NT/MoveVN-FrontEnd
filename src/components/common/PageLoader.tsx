import { useTranslation } from "react-i18next";
import LoadingSpinner from "@/components/common/LoadingSpinner";

type PageLoaderProps = {
  label?: string;
};

export default function PageLoader({ label }: PageLoaderProps) {
  const { t } = useTranslation("common");
  return (
    <div className="grid min-h-[calc(100vh-96px)] place-items-center">
      <div className="inline-flex items-center gap-3 rounded-md border border-ui-border bg-surface-card px-4 py-3 text-sm font-medium text-text-secondary shadow-sm shadow-slate-950/5">
        <LoadingSpinner variant="inline" className="h-5 w-5 text-brand-500" />
        <span>{label ?? t("loading")}</span>
      </div>
    </div>
  );
}
