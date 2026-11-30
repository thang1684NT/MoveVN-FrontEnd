import { BrowserRouter, useLocation } from "react-router-dom";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { useTranslation } from "react-i18next";
import ToastViewport from "@/components/common/ToastViewport";
import AppRoutes from "@/routes/AppRoutes";
import AssistantWidget from "@/components/chat/AssistantWidget";
import PublicChatDock from "@/components/chat/PublicChatDock";
import { useGpsPublisher } from "@/features/tracking/useGpsPublisher";

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

function ConnectedFeatures() {
  useGpsPublisher();
  return <><PublicChatDock /><AssistantWidget /></>;
}

function RuntimeFeatures() {
  const { pathname } = useLocation();
  // The design sandbox uses local fixtures and must not start connected services.
  return /^\/design\/?$/.test(pathname) ? null : <ConnectedFeatures />;
}

export default function App() {
  const { i18n } = useTranslation();
  const app = (
    <BrowserRouter>
      <AppRoutes />
      <ToastViewport />
      <RuntimeFeatures />
    </BrowserRouter>
  );

  if (!googleClientId) {
    return app;
  }

  return (
    <GoogleOAuthProvider clientId={googleClientId} locale={i18n.resolvedLanguage === "en" ? "en" : "vi"}>
      {app}
    </GoogleOAuthProvider>
  );
}
