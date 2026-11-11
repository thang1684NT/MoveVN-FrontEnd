import AdminUserListPage from "./AdminUserListPage";
import { useTranslation } from "react-i18next";

export default function AdminCustomerListPage() {
  const { t } = useTranslation("admin");
  return (
    <AdminUserListPage
      title={t("users.customerListTitle")}
      subtitle={t("users.customerListDescription")}
      roleFilter="Customer"
      showRoleColumn={false}
    />
  );
}
