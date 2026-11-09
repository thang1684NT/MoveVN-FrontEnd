import AdminUserListPage from "./AdminUserListPage";
import { useTranslation } from "react-i18next";

export default function AdminOwnerListPage() {
  const { t } = useTranslation("admin");
  return (
    <AdminUserListPage
      title={t("users.ownerListTitle")}
      subtitle={t("users.ownerListDescription")}
      roleFilter="Owner"
      showRoleColumn={true}
    />
  );
}
