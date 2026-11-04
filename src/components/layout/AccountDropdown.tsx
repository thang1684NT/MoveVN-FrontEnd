import { CalendarDays, LayoutDashboard, LogOut, TicketPercent, UserRound, Wallet, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import UserAvatar from "@/components/common/UserAvatar";
import type { AuthUser, UserRole } from "@/features/auth/types";
import "./accountDropdown.css";

type AccountLink = { to: string; label: string; icon: LucideIcon; tone: "sky" | "emerald" | "orange" | "violet" };

export default function AccountDropdown({ user, dashboardPath, onClose, id }: { user: AuthUser; dashboardPath: string; onClose: () => void; id: string }) {
  const { t } = useTranslation("layout");
  const roleLabels: Record<UserRole, string> = {
    Customer: t("account.roles.Customer"),
    Owner: t("account.roles.Owner"),
    Staff: t("account.roles.Staff"),
    Admin: t("account.roles.Admin"),
  };
  const groups: { label: string; items: AccountLink[] }[] = [
    { label: t("account.groups.trip"), items: [
      ...(user.roles.includes("Customer") ? [{ to: "/customer/bookings", label: t("account.items.myBookings"), icon: CalendarDays, tone: "sky" as const }] : []),
      ...(user.roles.includes("Owner") ? [{ to: "/owner/bookings", label: t("account.items.ownerRequests"), icon: CalendarDays, tone: "sky" as const }] : []),
    ] },
    { label: t("account.groups.walletOffers"), items: [
      { to: "/account/wallet", label: t("account.items.myWallet"), icon: Wallet, tone: "emerald" },
      ...(user.roles.includes("Customer") ? [{ to: "/customer/voucher-wallet", label: t("account.items.voucherWallet"), icon: TicketPercent, tone: "orange" as const }] : []),
    ] },
    { label: t("account.groups.account"), items: [
      { to: dashboardPath, label: t("account.items.myArea"), icon: LayoutDashboard, tone: "violet" },
      { to: "/account", label: t("account.items.myProfile"), icon: UserRound, tone: "violet" },
    ] },
  ];
  return <div id={id} className="account-dropdown" aria-label={t("account.menuLabel")}>
    <div className="account-dropdown-profile">
      <div className="flex items-center gap-3">
        <UserAvatar key={`${user.userId}:${user.avatarUrl}`} fullName={user.fullName} avatarUrl={user.avatarUrl} alt="" className="h-11 w-11 text-base ring-4 ring-white/80 dark:ring-brand-950/50" />
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 break-words text-sm font-bold leading-5 text-text-primary" title={user.fullName}>{user.fullName}</p>
          <p className="mt-1 truncate text-xs text-text-muted" title={user.email}>{user.email}</p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">{user.roles.map(role => <span key={role} className={`account-role account-role--${role.toLowerCase()}`}><span aria-hidden="true" />{roleLabels[role]}</span>)}</div>
    </div>
    <div className="account-dropdown-links custom-scrollbar">
      {groups.filter(group => group.items.length > 0).map(group => <section key={group.label} aria-label={group.label} className="account-dropdown-group">
        <h2>{group.label}</h2>
        {group.items.map(item => {
          const Icon = item.icon;
          return <Link key={item.to} to={item.to} onClick={onClose} className="account-dropdown-link">
            <span className={`account-link-icon account-link-icon--${item.tone}`} aria-hidden="true"><Icon size={16} /></span>
            <span>{item.label}</span>
          </Link>;
        })}
      </section>)}
    </div>
    <div className="account-dropdown-footer"><Link to="/logout" onClick={onClose} className="account-dropdown-link account-dropdown-logout"><span className="account-link-icon" aria-hidden="true"><LogOut size={16} /></span><span>{t("account.items.logout")}</span></Link></div>
  </div>;
}
