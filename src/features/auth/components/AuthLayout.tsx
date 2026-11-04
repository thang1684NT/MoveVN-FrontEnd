import { useId, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import heroUrl from "@/assets/auth-hero-movevn.png";
import BrandLogo from "@/components/common/BrandLogo";
import LanguageSwitcher from "@/components/common/LanguageSwitcher";
import useTheme from "@/hooks/useTheme";
import useDialogFocus from "@/hooks/useDialogFocus";
import { useAuthModal } from "./AuthModalContext";
import "./authPopup.css";

type AuthLayoutProps = { children: ReactNode; description: string; title: string };

export default function AuthLayout({ children, description, title }: AuthLayoutProps) {
  const { t } = useTranslation("auth");
  const [darkMode] = useTheme();
  const modal = useAuthModal();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const close = () => modal ? modal.onClose() : navigate("/", { replace: true });
  const panelRef = useDialogFocus(true, close);
  const headingId = useId();
  return createPortal(
    <div className="auth-popup-backdrop" onClick={event => { if (event.target === event.currentTarget) close(); }}>
      <div ref={panelRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={headingId} className="auth-popup" data-register={/^\/register/.test(pathname)} data-primary-auth={/^\/(login|register|register-owner)\/?$/.test(pathname)}>
        <section className="auth-popup-main">
          <header className="auth-popup-heading">
            <div className="mb-4 flex items-center justify-between gap-3">
              <BrandLogo dark={darkMode} className="w-[144px] sm:w-[160px]" />
              <div className="flex items-center gap-2">
                <LanguageSwitcher />
                <button type="button" className="auth-popup-close" aria-label={t("closeDialog")} onClick={close}><X size={19} /></button>
              </div>
            </div>
            <h1 id={headingId} className="text-2xl font-bold text-text-primary">{title}</h1>
            <p className="mt-1.5 text-sm text-text-secondary">{description}</p>
          </header>
          <div className="auth-popup-content custom-scrollbar">{children}</div>
        </section>
        <section aria-hidden="true" className="auth-popup-art"><img alt="" className="absolute inset-0 h-full w-full object-cover" draggable={false} src={heroUrl} /></section>
      </div>
    </div>, document.body,
  );
}
