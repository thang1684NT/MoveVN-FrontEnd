import { useTranslation } from "react-i18next";
import StaffUserListPage from "./StaffUserListPage";

export default function StaffCustomerListPage() {
  const { t } = useTranslation("staff");
  return (
    <StaffUserListPage
      title={t("users.list.customersTitle")}
      subtitle={t("users.list.customersSubtitle")}
      roleFilter="Customer"
      showRoleColumn={false}
    />
  );
}