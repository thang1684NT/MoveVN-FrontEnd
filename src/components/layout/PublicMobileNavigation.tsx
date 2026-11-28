import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Link, NavLink } from "react-router-dom";
import { Moon, Sun, Wallet, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import BrandLogo from "@/components/common/BrandLogo";
import LanguageSwitcher from "@/components/common/LanguageSwitcher";
import useDialogFocus from "@/hooks/useDialogFocus";
import { getFormatLocale } from "@/i18n/formatLocale";

type Props = {
  open: boolean;
  onClose: () => void;
  darkMode: boolean;
  onToggleTheme: () => void;
  navItems: { href: string; label: string }[];
  isSignedIn: boolean;
  walletBalance: number | null;
  dashboardPath: string;
};

export default function PublicMobileNavigation({ open, onClose, darkMode, onToggleTheme, navItems, isSignedIn, walletBalance, dashboardPath }: Props) {
  const { t } = useTranslation("layout");
  const panelRef = useDialogFocus(open, onClose);

  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia("(min-width: 1280px)");
    const closeOnDesktop = () => { if (desktop.matches) onClose(); };
    closeOnDesktop();
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[110] bg-slate-950/50 xl:hidden" onClick={onClose}>
      <div
        id="public-mobile-navigation"
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="public-mobile-navigation-title"
        tabIndex={-1}
        className="ml-auto flex h-dvh w-full max-w-md flex-col overflow-hidden bg-surface-card text-text-primary shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-ui-border px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <Link to="/" onClick={onClose} aria-label="MoveVN" className="min-w-0">
            <BrandLogo dark={darkMode} className="w-[108px]" />
          </Link>
          <h2 id="public-mobile-navigation-title" className="sr-only">{t("dashboard.navigationTitle")}</h2>
          <div className="flex shrink-0 items-center gap-2">
            <LanguageSwitcher className="h-11 w-11" />
            <button type="button" className="ui-icon-button" aria-label={t("dashboard.closeMenu")} onClick={onClose}>
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">
          <nav aria-label={t("dashboard.navigationTitle")} className="flex flex-col gap-2">
            {navItems.map((item) => (
              <NavLink key={item.href} to={item.href} end={item.href === "/"} onClick={onClose}
                className={({ isActive }) => `flex min-h-11 items-center rounded-lg px-3 py-3 text-sm font-semibold transition ${isActive ? "bg-brand-50 text-brand-700 dark:bg-brand-950/40 dark:text-brand-200" : "text-text-secondary hover:bg-surface-subtle hover:text-brand-700"}`}>
                {item.label}
              </NavLink>
            ))}
          </nav>
          {isSignedIn && walletBalance !== null && (
            <Link to="/account/wallet" onClick={onClose} className="mt-4 flex min-h-11 items-center gap-2 rounded-lg border border-ui-border px-3 py-3 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
              <Wallet className="h-4 w-4 shrink-0" />
              <span className="min-w-0 break-all">{new Intl.NumberFormat(getFormatLocale()).format(walletBalance)}{t("account.currencySymbol")}</span>
            </Link>
          )}
        </div>

        <div className="grid shrink-0 grid-cols-1 gap-3 border-t border-ui-border px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] min-[400px]:grid-cols-2">
          <button type="button" onClick={onToggleTheme} className="inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-lg border border-ui-border px-3 py-2 text-sm font-semibold text-text-secondary" aria-label={darkMode ? t("theme.toLight") : t("theme.toDark")}>
            {darkMode ? <Sun className="h-4 w-4 shrink-0" /> : <Moon className="h-4 w-4 shrink-0" />}
            <span className="min-w-0">{darkMode ? t("theme.light") : t("theme.dark")}</span>
          </button>
          <Link to={isSignedIn ? dashboardPath : "/login"} onClick={onClose} className="ui-primary inline-flex min-h-11 min-w-0 items-center justify-center px-4 py-2 text-center text-sm font-semibold">
            {isSignedIn ? t("myArea") : t("login")}
          </Link>
        </div>
      </div>
    </div>,
    document.body,
  );
}
