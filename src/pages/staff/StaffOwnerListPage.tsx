import { useTranslation } from "react-i18next";
import StaffUserListPage from "./StaffUserListPage";

export default function StaffOwnerListPage() {
  const { t } = useTranslation("staff");
  return (
    <StaffUserListPage
      title={t("users.list.ownersTitle")}
      subtitle={t("users.list.ownersSubtitle")}
      roleFilter="Owner"
      showRoleColumn={true}
    />
  );
}