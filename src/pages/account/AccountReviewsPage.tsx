import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import AccountReviews from "@/features/review/components/AccountReviews";

export default function AccountReviewsPage() {
  const { t } = useTranslation("accountProfile");
  return (
    <div className="mx-auto max-w-3xl">
      <Link to="/account" className="mb-4 flex items-center gap-2 text-sm font-medium text-text-muted hover:text-text-primary">
        <ArrowLeft className="h-4 w-4" />
        {t("backOverview")}
      </Link>
      <AccountReviews />
    </div>
  );
}
