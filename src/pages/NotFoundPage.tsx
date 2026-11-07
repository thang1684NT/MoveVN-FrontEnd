import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";

export default function NotFoundPage() {
  const { t } = useTranslation("common");
  return (
    <div className="mx-auto grid max-w-xl gap-4">
      <div>
        <div className="text-sm font-semibold text-brand-700">404</div>
        <h1 className="mt-1 text-2xl font-bold text-text-primary">{t("pages.notFound.title")}</h1>
        <p className="mt-2 text-sm text-text-secondary">{t("pages.notFound.description")}</p>
      </div>
      <Link to="/">
        <Button type="button">{t("pages.notFound.backHome")}</Button>
      </Link>
    </div>
  );
}
