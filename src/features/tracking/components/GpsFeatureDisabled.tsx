import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { MapPinOff } from "lucide-react";
import Card from "@/components/ui/Card";

/** Thay cho bản đồ khi quản trị viên tắt chức năng chia sẻ vị trí. */
export default function GpsFeatureDisabled({ backTo, backLabel }: { backTo: string; backLabel: string }) {
  const { t } = useTranslation("tracking");
  return (
    <div className="mx-auto w-full max-w-3xl p-4 md:p-6">
      <Card className="flex flex-col items-center gap-3 p-10 text-center">
        <span className="grid h-12 w-12 place-items-center rounded-full bg-slate-100 text-slate-500">
          <MapPinOff className="h-6 w-6" />
        </span>
        <h1 className="text-lg font-bold text-text-primary">{t("disabled.title")}</h1>
        <p className="max-w-md text-sm text-text-secondary">{t("disabled.message")}</p>
        <Link
          to={backTo}
          className="mt-1 inline-flex items-center rounded-lg border border-ui-border bg-surface-card px-4 py-2 text-sm font-semibold text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary"
        >
          {backLabel}
        </Link>
      </Card>
    </div>
  );
}
