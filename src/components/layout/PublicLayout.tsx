import { useEffect, useId, useRef, useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { getCmsPageNavigation } from "@/features/cms/services/cmsService";
import { splitCmsNav } from "@/features/cms/utils/navigation";
import type { CmsPageNavigationItem } from "@/features/cms/types";
import {
  ChevronDown,
  Menu,
  Moon,
  Sun,
  Wallet,
  X,
} from "lucide-react";
import NotificationMenu from "@/components/layout/NotificationMenu";
import AccountDropdown from "@/components/layout/AccountDropdown";
import UserAvatar from "@/components/common/UserAvatar";
import LanguageSwitcher from "@/components/common/LanguageSwitcher";
import { useTranslation } from "react-i18next";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { getDashboardPath } from "@/features/auth/utils/roleRedirect";
import { getMyWallet } from "@/features/wallets/services/walletService";
import useClickOutside from "@/hooks/useClickOutside";
import { usePresenceConnection } from "@/features/presence/usePresenceConnection";
import BrandLogo from "@/components/common/BrandLogo";
import useTheme from "@/hooks/useTheme";
import { getFormatLocale } from "@/i18n/formatLocale";
import "./publicTheme.css";

/** Max links per footer column. Extra links overflow into a title-less column right after. */
const MAX_FOOTER_LINKS = 4;

function chunkLinks<T>(items: T[]): T[][] {
  // Fill 4 link rows in the left sub-column first; only the 5th+ link flows right.
  // (Title row is not counted — 4 means 4 links.)
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += MAX_FOOTER_LINKS) {
    chunks.push(items.slice(i, i + MAX_FOOTER_LINKS));
  }
  return chunks;
}


export default function PublicLayout() {
  const { t, i18n } = useTranslation(["layout", "common"]);
  const language = i18n.resolvedLanguage;
  useEffect(() => {
    document.body.classList.add("public-theme");
    return () => document.body.classList.remove("public-theme");
  }, []);
  usePresenceConnection();
  const token = useAuthStore((state) => state.token);
  const user = useAuthStore((state) => state.user);
  const [darkMode, setDarkMode] = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [cmsNav, setCmsNav] = useState<CmsPageNavigationItem[]>([]);
  const [isScrolled, setIsScrolled] = useState(false);
  const [walletBalance, setWalletBalance] = useState<number | null>(null);

  useEffect(() => {
    if (!user) {
      setWalletBalance(null);
      return;
    }
    getMyWallet()
      .then((w) => setWalletBalance(Number.isFinite(w.balance) ? w.balance : null))
      .catch(() => {}); // Ví chưa tồn tại — bỏ qua lỗi
  }, [user]);


  const navItems = [
    { href: "/", label: t("layout:nav.home") },
    { href: "/vehicle", label: t("layout:nav.vehicles") },
    { href: "/how-it-works", label: t("layout:nav.howItWorks") },
    { href: "/for-owners", label: t("layout:nav.forOwners") },
    { href: "/faq", label: t("layout:nav.support") },
  ];

  useEffect(() => {
    getCmsPageNavigation().then(setCmsNav).catch(() => {});
  }, [language]);

  useEffect(() => {
    const handleScroll = () => {
      const scrolled = window.scrollY > 20;
      setIsScrolled((prev) => (prev !== scrolled ? scrolled : prev));
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);
  const accountRef = useRef<HTMLDivElement>(null);
  const accountMenuId = useId();
  const dashboardPath = getDashboardPath(user?.roles ?? []);
  const isSignedIn = Boolean(token && user);

  const { policyNav, guideNav } = splitCmsNav(cmsNav);
  const policyChunks = chunkLinks(policyNav);
  const guideChunks = chunkLinks(guideNav);

  // Fixed 6-track footer grid: overflow links live INSIDE their parent cell,
  // so the column count never grows and Hỗ trợ can never wrap to a new row.
  // (Full class literals so Tailwind JIT can generate them.)
  const policyWide = policyChunks.length > 1;
  const guideWide = guideChunks.length > 1;
  let footerGridCols = "lg:grid-cols-[1.2fr_1fr_1fr_1fr_1.4fr_1fr]";
  if (policyWide && guideWide) footerGridCols = "lg:grid-cols-[1fr_0.9fr_0.9fr_2fr_2fr_1fr]";
  else if (guideWide) footerGridCols = "lg:grid-cols-[1fr_0.9fr_0.9fr_1fr_2.6fr_1fr]";
  else if (policyWide) footerGridCols = "lg:grid-cols-[1.2fr_1fr_1fr_1.8fr_1.4fr_1fr]";


  useClickOutside(accountRef, () => setAccountOpen(false));

  return (
    <div>
      <a href="#main-content" className="ui-skip-link">{t("common:skipToContent")}</a>
      <div className="flex min-h-screen flex-col bg-surface-card text-text-primary transition-colors duration-300 dark:bg-surface-base dark:text-text-primary">
        <nav className={`sticky top-0 z-40 h-10 border-b transition-all duration-300 transform-gpu sm:h-14 ${
          isScrolled
            ? "border-ui-border/80 bg-surface-card/95 shadow-md backdrop-blur-xl dark:border-ui-border dark:bg-surface-base"
            : "border-ui-border bg-surface-card/90 backdrop-blur-md dark:border-ui-border dark:bg-surface-base"
        }`}>
          <div className="mx-auto flex h-full w-full items-center justify-between px-4 sm:px-6 lg:grid lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-4 lg:px-12 2xl:px-16">
            <Link to="/" className="flex shrink-0 items-center justify-self-start rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-500" aria-label="MoveVN">
              <BrandLogo dark={darkMode} className="w-[80px] min-[360px]:w-[92px] sm:w-[160px]" />
            </Link>

            <div className="hidden items-center justify-self-center gap-4 whitespace-nowrap text-sm font-medium text-text-secondary dark:text-text-secondary lg:flex">
              {navItems.map((item) => (
                <NavLink
                  key={item.href}
                  to={item.href}
                  end={item.href === "/"}
                  className={({ isActive }) =>
                    `relative rounded-md px-2.5 py-2 transition ${
                      isActive
                        ? "bg-brand-50 font-semibold text-brand-700 dark:bg-brand-950/40 dark:text-brand-200"
                        : "hover:bg-surface-base hover:text-brand-600 dark:hover:bg-surface-elevated dark:hover:text-brand-300"
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </div>

            <div className="hidden min-w-0 items-center justify-self-end gap-2.5 lg:flex">
              <LanguageSwitcher />
              <NotificationMenu variant="public" />

              <button
                type="button"
                onClick={() => setDarkMode((value) => !value)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-ui-border text-text-secondary transition hover:border-brand-300 hover:text-brand-700 dark:border-ui-border dark:text-text-secondary dark:hover:border-brand-600 dark:hover:text-brand-200"
                aria-label={darkMode ? t("layout:theme.toLight") : t("layout:theme.toDark")}
                title={darkMode ? t("layout:theme.toLight") : t("layout:theme.toDark")}
              >
                {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>

              {isSignedIn ? (
                <>
                  {walletBalance !== null && (
                    <Link
                      to="/account/wallet"
                      className="inline-flex h-9 items-center gap-1.5 rounded-md border border-ui-border bg-surface-card px-3 text-sm font-medium text-emerald-700 transition hover:border-emerald-300 hover:bg-emerald-50 dark:border-ui-border dark:bg-surface-card dark:text-emerald-400 dark:hover:border-emerald-800 dark:hover:bg-emerald-950/30"
                    >
                      <Wallet className="h-3.5 w-3.5" />
                      <span>{new Intl.NumberFormat(getFormatLocale()).format(walletBalance)}{t("layout:account.currencySymbol")}</span>
                    </Link>
                  )}

                  <div ref={accountRef} className="relative"
                    onBlur={event => { if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) setAccountOpen(false); }}
                    onKeyDown={event => { if (event.key === "Escape" && accountOpen) { event.preventDefault(); event.stopPropagation(); setAccountOpen(false); accountRef.current?.querySelector("button")?.focus(); } }}>
                    <button
                      type="button"
                      onClick={() => setAccountOpen((value) => !value)}
                      aria-label={t("layout:account.myAccount", { name: user?.fullName ?? t("layout:account.fullNameFallback") })}
                      aria-expanded={accountOpen}
                      aria-controls={accountOpen ? accountMenuId : undefined}
                      title={user?.fullName}
                      className="inline-flex h-9 items-center gap-2 rounded-md border border-ui-border bg-surface-card py-1 pl-1 pr-3 text-sm font-semibold text-text-primary shadow-sm transition hover:border-brand-300 dark:border-ui-border dark:bg-surface-base dark:text-text-primary dark:hover:border-brand-600"
                    >
                      <UserAvatar key={`${user?.userId}:${user?.avatarUrl}`} fullName={user?.fullName} avatarUrl={user?.avatarUrl} alt="" className="h-6 w-6 text-xs" />
                      <span className="hidden max-w-32 truncate xl:inline" title={user?.fullName}>{user?.fullName}</span>
                      <ChevronDown className="h-4 w-4 shrink-0" />
                    </button>

                    {accountOpen && user && <AccountDropdown id={accountMenuId} user={user} dashboardPath={dashboardPath} onClose={() => setAccountOpen(false)} />}
                  </div>
                </>
              ) : (
                <Link
                  to="/login"
                  className="inline-flex h-10 items-center rounded-md px-4 text-sm font-bold transition ui-primary"
                >
                  {t("layout:login")}
                </Link>
              )}
            </div>

            <div className="flex items-center gap-2 lg:hidden">
              <LanguageSwitcher className="h-8 w-8 sm:h-9 sm:w-9" />
              {isSignedIn ? <NotificationMenu variant="public" /> : null}
              <button
                type="button"
                onClick={() => setMenuOpen((value) => !value)}
                aria-expanded={menuOpen}
                aria-controls="public-mobile-navigation"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-ui-border text-text-primary dark:border-ui-border dark:text-text-primary sm:h-9 sm:w-9"
                aria-label={t("layout:openMenu")}
              >
                {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>

          {menuOpen ? (
            <div id="public-mobile-navigation" className="max-h-[calc(100dvh-2.5rem)] overflow-y-auto border-t border-ui-border bg-surface-card px-3 py-3 shadow-lg dark:border-ui-border dark:bg-surface-base sm:max-h-[calc(100dvh-3.5rem)] sm:px-4 sm:py-4 lg:hidden">
              <div className="flex flex-col gap-2">
                {navItems.map((item) => (
                  <NavLink
                    key={item.href}
                    to={item.href}
                    end={item.href === "/"}
                    onClick={() => setMenuOpen(false)}
                    className={({ isActive }: { isActive: boolean }) =>
                      `rounded-md px-3 py-2 text-[13px] font-bold transition ${
                        isActive
                          ? "bg-brand-50 text-brand-700 dark:bg-brand-950/40 dark:text-brand-200"
                          : "text-text-secondary hover:bg-brand-50 hover:text-brand-700 dark:text-text-secondary dark:hover:bg-brand-950/40 dark:hover:text-brand-200"
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
              </div>

              {isSignedIn && walletBalance !== null && (
                <Link
                  to="/account/wallet"
                  onClick={() => setMenuOpen(false)}
                  className="inline-flex h-9 items-center justify-center gap-2 rounded-full border border-ui-border text-[13px] font-semibold text-emerald-700 transition hover:bg-emerald-50 dark:border-ui-border dark:text-emerald-400 dark:hover:bg-emerald-950/30"
                >
                  <Wallet className="h-4 w-4" />
                  {new Intl.NumberFormat(getFormatLocale()).format(walletBalance)}{t("layout:account.currencySymbol")}
                </Link>
              )}

              <div className="mt-4 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setDarkMode((value) => !value)}
                  className="inline-flex h-9 items-center justify-center gap-2 rounded-full border border-ui-border text-[13px] font-bold text-text-secondary dark:border-ui-border dark:text-text-secondary"
                >
                  {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                  {darkMode ? t("layout:theme.light") : t("layout:theme.dark")}
                </button>
                {isSignedIn ? (
                  <Link
                    to={dashboardPath}
                    onClick={() => setMenuOpen(false)}
                    className="inline-flex h-9 flex-1 items-center justify-center rounded-full text-[13px] font-bold ui-primary"
                  >
                    {t("layout:myArea")}
                  </Link>
                ) : (
                  <Link
                    to="/login"
                    onClick={() => setMenuOpen(false)}
                    className="inline-flex h-9 flex-1 items-center justify-center rounded-full text-[13px] font-bold ui-primary"
                  >
                    {t("layout:login")}
                  </Link>
                )}
              </div>
            </div>
          ) : null}
        </nav>

        <main id="main-content" tabIndex={-1} className="min-w-0 flex-grow">
          <Outlet />
        </main>

        <footer
          id="contact"
          className="border-t border-ui-border bg-surface-card py-12 text-text-secondary transition-colors duration-300 dark:border-ui-border dark:bg-surface-subtle dark:text-text-secondary dark:shadow-[0_-16px_40px_rgba(0,0,0,0.18)]"
        >
          <div className={`mx-auto grid w-full max-w-[1440px] gap-8 px-4 sm:px-8 md:grid-cols-3 lg:px-10 ${footerGridCols}`}>
            <div>
              <BrandLogo dark={darkMode} className="w-[164px] sm:w-[176px]" />
              <p className="mt-4 text-sm leading-6">
                {t("layout:footer.tagline")}
              </p>
            </div>

            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-text-primary dark:text-white">
                {t("layout:footer.services")}
              </h3>
              <div className="mt-4 flex flex-col gap-3 text-sm">
                <Link to="/vehicle?type=car" className="hover:text-brand-600 dark:hover:text-brand-300">
                  {t("layout:footer.carRental")}
                </Link>
                <Link to="/vehicle?type=motorbike" className="hover:text-brand-600 dark:hover:text-brand-300">
                  {t("layout:footer.motorbikeRental")}
                </Link>
                <Link to="/for-owners" className="hover:text-brand-600 dark:hover:text-brand-300">
                  {t("layout:footer.registerOwner")}
                </Link>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-text-primary dark:text-white">
                {t("layout:footer.movevn")}
              </h3>
              <div className="mt-4 flex flex-col gap-3 text-sm">
                <Link to="/about" className="hover:text-brand-600 dark:hover:text-brand-300">
                  {t("layout:footer.about")}
                </Link>
                <Link to="/how-it-works" className="hover:text-brand-600 dark:hover:text-brand-300">
                  {t("layout:footer.howItWorks")}
                </Link>
                <Link to="/for-owners" className="hover:text-brand-600 dark:hover:text-brand-300">
                  {t("layout:footer.forOwners")}
                </Link>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-text-primary dark:text-white">
                {t("layout:footer.policies")}
              </h3>
              <div className={policyChunks.length > 1 ? "mt-4 grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2" : "mt-4 flex flex-col gap-3 text-sm"}>
                {policyChunks.map((items, chunkIndex) => (
                  <div key={`policy-chunk-${chunkIndex}`} className="flex flex-col gap-3 text-sm">
                    {items.map((item) => (
                      <Link key={item.slug} to={`/policies/${item.slug}`} className="hover:text-brand-600 dark:hover:text-brand-300">
                        {item.title}
                      </Link>
                    ))}
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-text-primary dark:text-white">
                {t("layout:footer.learnMore")}
              </h3>
              <div className={guideChunks.length > 1 ? "mt-4 grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2" : "mt-4 flex flex-col gap-3 text-sm"}>
                {guideChunks.map((items, chunkIndex) => (
                  <div key={`guide-chunk-${chunkIndex}`} className="flex flex-col gap-3 text-sm">
                    {items.map((item) => (
                      <Link key={item.slug} to={`/huong-dan/${item.slug}`} className="hover:text-brand-600 dark:hover:text-brand-300">
                        {item.title}
                      </Link>
                    ))}
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-text-primary dark:text-white">
                {t("layout:footer.support")}
              </h3>
              <div className="mt-4 flex flex-col gap-3 text-sm">
                <Link to="/faq" className="hover:text-brand-600 dark:hover:text-brand-300">
                  {t("layout:footer.qa")}
                </Link>
                <a href="mailto:support@movevn.com" className="hover:text-brand-600 dark:hover:text-brand-300">
                  support@movevn.com
                </a>
                <a href="tel:19006868" className="hover:text-brand-600 dark:hover:text-brand-300">
                  1900 6868
                </a>
                <span>{t("layout:footer.location")}</span>
              </div>
            </div>
          </div>


        </footer>
      </div>
    </div>
  );
}
