import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Outlet, useMatch } from "react-router-dom";
import { X } from "lucide-react";
import Header from "@/components/layout/Header";
import Sidebar from "@/components/layout/Sidebar";
import { usePresenceConnection } from "@/features/presence/usePresenceConnection";
import useTheme from "@/hooks/useTheme";
import useDialogFocus from "@/hooks/useDialogFocus";
import OperationsWorkspace, { OperationsProvider } from "@/components/operations/OperationsWorkspace";
import MemberWorkspace from "@/components/dashboard/MemberWorkspace";

export default function MainLayout() {
  const { t } = useTranslation("layout");
  const chatLayout = Boolean(useMatch("/chat/*"));
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [darkMode, setDarkMode] = useTheme();
  const [navigationOpen, setNavigationOpen] = useState(false);
  const drawerRef = useDialogFocus(navigationOpen, () => setNavigationOpen(false));
  usePresenceConnection();

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 768px)");
    const closeOnDesktop = () => { if (desktop.matches) setNavigationOpen(false); };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  return (
    <OperationsProvider>
    <div className={`dashboard-shell bg-surface-base text-text-primary ${chatLayout ? "h-dvh overflow-hidden" : "min-h-screen"}`}>
      <a href="#main-content" className="ui-skip-link">{t("dashboard.skipToContent")}</a>
      <div {...(navigationOpen ? { inert: "" } : {})}>
        <Header darkMode={darkMode} onToggleTheme={() => setDarkMode((current) => !current)} onOpenNavigation={() => setNavigationOpen(true)} navigationOpen={navigationOpen} />
        <div className="flex min-w-0">
          <Sidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed((prev) => !prev)} />
          <main id="main-content" tabIndex={-1} className={`mx-auto w-full min-w-0 max-w-[1440px] flex-1 ${chatLayout ? "px-2 py-2 sm:px-4 sm:py-3 lg:px-5" : "min-h-[calc(100dvh-2.5rem)] px-4 py-4 sm:min-h-[calc(100dvh-3.5rem)] sm:px-6 lg:px-8 lg:py-8"}`}>
            <MemberWorkspace><OperationsWorkspace><Outlet /></OperationsWorkspace></MemberWorkspace>
          </main>
        </div>
      </div>
      {navigationOpen && (
        <div className="fixed inset-0 z-[110] bg-slate-950/50 md:hidden" onClick={() => setNavigationOpen(false)}>
          <div ref={drawerRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="navigation-title" className="flex h-dvh w-[min(288px,calc(100vw-32px))] flex-col bg-surface-card shadow-xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex h-10 shrink-0 items-center justify-between border-b border-ui-border px-4 sm:h-14">
              <h2 id="navigation-title" className="text-sm font-semibold sm:text-base">{t("dashboard.navigationTitle")}</h2>
              <button type="button" className="ui-icon-button" aria-label={t("dashboard.closeMenu")} onClick={() => setNavigationOpen(false)}><X className="h-5 w-5" /></button>
            </div>
            <Sidebar mobile collapsed={false} onToggle={() => setNavigationOpen(false)} onNavigate={() => setNavigationOpen(false)} />
          </div>
        </div>
      )}
    </div>
    </OperationsProvider>
  );
}
