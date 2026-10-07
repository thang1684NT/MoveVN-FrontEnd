import { BrowserRouter } from "react-router-dom";
import { GoogleOAuthProvider } from "@react-oauth/google";
import ToastViewport from "@/components/common/ToastViewport";
import AppRoutes from "@/routes/AppRoutes";
import AssistantWidget from "@/components/chat/AssistantWidget";

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

export default function App() {
  const app = (
    <BrowserRouter>
      <AppRoutes />
      <ToastViewport />
      <AssistantWidget />
    </BrowserRouter>
  );

  if (!googleClientId) {
    return app;
  }

  return (
    <GoogleOAuthProvider clientId={googleClientId} locale="vi">
      {app}
    </GoogleOAuthProvider>
  );
}
