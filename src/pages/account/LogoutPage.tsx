import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import PageLoader from "@/components/common/PageLoader";
import { showToast } from "@/components/common/toastStore";
import { clearSession, useAuthStore } from "@/features/auth/hooks/useAuth";
import { logout } from "@/features/auth/services/authService";
import { stopNotificationConnection } from "@/features/notifications/notificationConnection";
import { stopPresenceConnection } from "@/features/presence/presenceConnection";

export default function LogoutPage() {
  const { t } = useTranslation("accountSecurity");
  const navigate = useNavigate();
  const refreshToken = useAuthStore((state) => state.token?.refreshToken);
  const hasRun = useRef(false);

  useEffect(() => {
    if (hasRun.current) {
      return;
    }
    hasRun.current = true;

    async function signOut() {
      try {
        await stopNotificationConnection();
        await stopPresenceConnection();
        if (refreshToken) {
          await logout(refreshToken);
        }
      } finally {
        clearSession();
        showToast({ type: "success", title: t("logout.successTitle"), message: t("logout.successMessage") });
        navigate("/login", { replace: true });
      }
    }

    void signOut();
  }, [navigate, refreshToken]);

  return <PageLoader label={t("logout.loader")} />;
}
