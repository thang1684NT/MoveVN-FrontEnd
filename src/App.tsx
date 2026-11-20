import { BrowserRouter } from "react-router-dom";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { useTranslation } from "react-i18next";
import ToastViewport from "@/components/common/ToastViewport";
import AppRoutes from "@/routes/AppRoutes";
import AssistantWidget from "@/components/chat/AssistantWidget";
import PublicChatDock from "@/components/chat/PublicChatDock";
import BookingTourOverlay from "@/features/onboarding/BookingTourOverlay";
import { useGpsPublisher } from "@/features/tracking/useGpsPublisher";

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

export default function App() {
  const { i18n } = useTranslation();
  // Publish GPS của khách thuê: được kích hoạt khi mở trang chi tiết booking
  // InProgress/Returning, chạy quanh app cho đến khi server từ chối (hết chuyến).
  useGpsPublisher();
  const app = (
    <BrowserRouter>
      <AppRoutes />
      <ToastViewport />
      <PublicChatDock />
      <AssistantWidget />
      <BookingTourOverlay />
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
