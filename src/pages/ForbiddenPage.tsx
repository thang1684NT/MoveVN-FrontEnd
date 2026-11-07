import { Link } from "react-router-dom";
import { ShieldX } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";
import EmptyState from "@/components/common/EmptyState";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { getDashboardPath } from "@/features/auth/utils/roleRedirect";

export default function ForbiddenPage() {
  const user = useAuthStore((state) => state.user);
  const { t } = useTranslation("common");

  return (
    <div className="mx-auto max-w-2xl">
      <EmptyState
        title={t("pages.forbidden.title")}
        description={t("pages.forbidden.description")}
        action={
          <Link to={getDashboardPath(user?.roles ?? [])}>
            <Button type="button" className="gap-2">
              <ShieldX className="h-4 w-4" />
              {t("pages.forbidden.backToMyArea")}
            </Button>
          </Link>
        }
      />
    </div>
  );
}
