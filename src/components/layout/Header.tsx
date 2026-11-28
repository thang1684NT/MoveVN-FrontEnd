import { ArrowLeftRight, ChevronDown, LogOut, Menu, Moon, Sun, UserRound, Wallet } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate } from "react-router-dom";
import type { UserRole } from "@/features/auth/types";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { getDashboardPath, getRoleFromPath } from "@/features/auth/utils/roleRedirect";
import { usePresenceStore } from "@/features/presence/usePresence";
import useClickOutside from "@/hooks/useClickOutside";
import NotificationMenu from "@/components/layout/NotificationMenu";
import { getMyWallet } from "@/features/wallets/services/walletService";
import BrandLogo from "@/components/common/BrandLogo";
import LanguageSwitcher from "@/components/common/LanguageSwitcher";
import { getFormatLocale } from "@/i18n/formatLocale";

interface HeaderProps {
  darkMode: boolean;
  onToggleTheme: () => void;
  onOpenNavigation: () => void;
  navigationOpen: boolean;
}

export default function Header({ darkMode, onToggleTheme, onOpenNavigation, navigationOpen }: HeaderProps) {
  const { t } = useTranslation("layout");
  const roleSwitchLabels: Record<UserRole, string> = {
    Admin: t("account.roles.Admin"),
    Staff: t("account.roles.Staff"),
    Owner: t("account.roles.Owner"),
    Customer: t("account.roles.Customer"),
  };
  const user = useAuthStore((state) => state.user);
  const activeRole = useAuthStore((state) => state.activeRole);
  const setActiveRole = useAuthStore((state) => state.setActiveRole);
  const selfOnline = usePresenceStore((state) => state.selfOnline);
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useClickOutside(dropdownRef, () => setOpen(false));

  const [walletBalance, setWalletBalance] = useState<number | null>(null);

  useEffect(() => {
    if (!user) return;
    getMyWallet()
      .then((w) => setWalletBalance(Number.isFinite(w.balance) ? w.balance : null))
      .catch(() => {}); // Silently ignore — wallet might not exist yet
  }, [user]);

  const initials = user?.fullName
    ?.split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0])
    .join("")
    .toUpperCase() ?? "U";

  // Nút "Chuyển đến …" đổi sang role còn lại so với role đang dùng theo route
  // hiện tại (vd đang ở /owner/* thì chuyển sang Customer), fallback theo activeRole.
  const location = useLocation();
  const currentRole = getRoleFromPath(location.pathname) ?? activeRole;
  const otherRole = user?.roles.find((role) => role !== currentRole) ?? null;

  function handleSwitchRole() {
    if (!otherRole) return;
    setActiveRole(otherRole);
    setOpen(false);
    navigate(getDashboardPath([otherRole]));
  }

  return (
    <header className="sticky top-0 z-40 border-b border-ui-border bg-surface-card/95 shadow-sm shadow-slate-950/5 backdrop-blur transition-colors duration-300 dark:border-ui-border dark:bg-surface-subtle dark:shadow-sm">
      <div className="flex h-10 items-center sm:h-14">
        <div className="flex min-w-0 shrink-0 items-center px-3 sm:px-4 md:w-60">
          <Link to="/" className="flex items-center rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-500">
            <BrandLogo dark={darkMode} className="w-[72px] min-[360px]:w-[80px] sm:w-[160px]" />
          </Link>
        </div>

        <div className="flex min-w-0 flex-1 items-center justify-end gap-2 px-3 sm:px-4 md:px-6">
          <NotificationMenu variant="dashboard" />

          <LanguageSwitcher className="h-8 w-8 sm:h-9 sm:w-9" />

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={darkMode ? t("theme.toLight") : t("theme.toDark")}
            title={darkMode ? t("theme.light") : t("theme.dark")}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-md border border-ui-border text-text-secondary transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 dark:border-ui-border dark:text-text-secondary dark:hover:border-brand-700 dark:hover:bg-surface-elevated dark:hover:text-white sm:h-9 sm:w-9"
          >
            {darkMode ? <Sun className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> : <Moon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
          </button>

          {walletBalance !== null && (
            <Link
              to="/account/wallet"
              className="hidden h-9 min-w-0 items-center gap-1.5 rounded-md border border-ui-border bg-surface-card px-3 text-sm font-medium text-emerald-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 dark:border-ui-border dark:bg-surface-card dark:text-emerald-400 dark:hover:border-emerald-800 dark:hover:bg-emerald-950/30 lg:inline-flex"
            >
              <Wallet className="h-3.5 w-3.5" />
              <span className="max-w-32 truncate">{new Intl.NumberFormat(getFormatLocale()).format(walletBalance)}{t("account.currencySymbol")}</span>
            </Link>
          )}

          <div className="relative shrink-0" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setOpen((prev) => !prev)}
              className={`hidden h-9 items-center gap-2 rounded-md border px-2.5 text-sm transition-colors sm:flex ${
                open
                  ? "border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-800 dark:bg-brand-950/40 dark:text-brand-200"
                  : "border-transparent text-text-secondary hover:border-ui-border hover:bg-surface-base hover:text-text-primary dark:text-text-secondary dark:hover:border-ui-border dark:hover:bg-surface-elevated dark:hover:text-white"
              }`}
            >
              <span className="relative inline-flex shrink-0">
                <span className="flex h-6 w-6 items-center justify-center overflow-hidden rounded-full bg-brand-700 text-xs font-semibold text-white">
                  {user?.avatarUrl ? (
                    <img src={user.avatarUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <span>{initials}</span>
                  )}
                </span>
                {selfOnline && (
                  <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500 dark:border-surface-base" />
                )}
              </span>
              <span className="max-w-32 truncate">{user?.fullName ?? t("account.fallbackName")}</span>
              <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
            </button>

            {open && (
              <div className="absolute right-0 top-full mt-2 w-56 overflow-hidden rounded-md border border-ui-border bg-surface-card py-1 shadow-xl shadow-slate-950/10 dark:border-ui-border dark:bg-surface-card dark:shadow-black/30">
                <Link
                  to="/account"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2 px-4 py-2 text-sm text-text-secondary transition-colors hover:bg-brand-50 hover:text-brand-700 dark:text-text-secondary dark:hover:bg-brand-950/40 dark:hover:text-brand-200"
                >
                  <UserRound className="h-4 w-4" />
                  {t("account.items.profile")}
                </Link>

                {otherRole && (
                  <button
                    type="button"
                    onClick={handleSwitchRole}
                    className="flex w-full items-center gap-2 px-4 py-2 text-sm text-text-secondary transition-colors hover:bg-brand-50 hover:text-brand-700 dark:text-text-secondary dark:hover:bg-brand-950/40 dark:hover:text-brand-200"
                  >
                    <ArrowLeftRight className="h-4 w-4" />
                    {t("account.switchTo", { role: roleSwitchLabels[otherRole]?.toLowerCase() ?? otherRole })}
                  </button>
                )}

                <span className="my-1 block border-t border-ui-border dark:border-ui-border" />
                <Link
                  to="/logout"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2 px-4 py-2 text-sm text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
                >
                  <LogOut className="h-4 w-4" />
                  {t("account.items.logout")}
                </Link>
              </div>
            )}
          </div>

          <button
            type="button"
            aria-label={t("openMenu")}
            aria-expanded={navigationOpen}
            aria-haspopup="dialog"
            onClick={onOpenNavigation}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-text-secondary hover:bg-surface-subtle dark:text-text-secondary dark:hover:bg-surface-elevated md:hidden sm:h-9 sm:w-9"
          >
            <Menu className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
          </button>
        </div>
      </div>
    </header>
  );
}
