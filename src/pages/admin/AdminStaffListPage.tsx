import AdminUserListPage from "./AdminUserListPage";
import { useTranslation } from "react-i18next";

export default function AdminStaffListPage() {
  const { t } = useTranslation("admin");
  return (
    <AdminUserListPage
      title={t("users.staffListTitle")}
      subtitle={t("users.staffListDescription")}
      roleFilter="Staff"
      showRoleColumn={false}
    />
  );
}
