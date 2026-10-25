import {
  ArrowLeftFromLine,
  BarChart3,
  CalendarCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileBadge,
  Flag,
  Home,
  Heart,
  IdCard,
  KeyRound,
  Landmark,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Monitor,
  ReceiptText,
  Scale,
  ShieldCheck,
  TicketPercent,
  UserPlus,
  UserRound,
  Wallet,
} from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { getDashboardPath, getRoleFromPath } from "@/features/auth/utils/roleRedirect";
import type { UserRole } from "@/features/auth/types";
import OperationsNavigation from "./OperationsNavigation";
import MemberNavigation from "./MemberNavigation";

const roleLabels: Record<UserRole, string> = {
  Admin: "Quản trị",
  Staff: "Nhân viên",
  Owner: "Chủ xe",
  Customer: "Khách hàng",
};

const roleIcons = {
  Admin: ShieldCheck,
  Staff: ClipboardList,
  Owner: LayoutDashboard,
  Customer: LayoutDashboard,
};

const navBaseClass = "flex min-h-11 items-center rounded-md py-2 text-sm font-medium leading-5 transition-colors duration-150";
const navActiveClass =
  "bg-primary-subtle text-primary font-semibold";
const navInactiveClass =
  "text-text-secondary hover:bg-surface-base hover:text-text-primary dark:text-text-secondary dark:hover:bg-surface-card/[0.07] dark:hover:text-white";
const nestedNavClass = "ml-4 space-y-1 border-l border-brand-100 pl-2 dark:border-ui-border";
const expandButtonClass =
  "inline-flex h-11 w-11 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-brand-50 hover:text-brand-700 dark:text-text-muted dark:hover:bg-surface-elevated dark:hover:text-brand-200";
const sectionToneClasses = {
  amber: {
    dot: "bg-amber-500 shadow-amber-500/30",
    text: "text-amber-700 dark:text-amber-400",
  },
  brand: {
    dot: "bg-brand-500 ",
    text: "text-brand-700 dark:text-brand-400",
  },
  emerald: {
    dot: "bg-emerald-500 shadow-emerald-500/30",
    text: "text-emerald-700 dark:text-emerald-400",
  },
  rose: {
    dot: "bg-rose-500 shadow-rose-500/30",
    text: "text-rose-700 dark:text-rose-400",
  },
  sky: {
    dot: "bg-sky-500 shadow-sky-500/30",
    text: "text-sky-700 dark:text-sky-400",
  },
} as const;

type SectionTone = keyof typeof sectionToneClasses;

const navIconToneByPath: Record<string, string> = {
  "/customer": "text-brand-600 dark:text-brand-400",
  "/customer/bookings": "text-sky-600 dark:text-sky-400",
  "/customer/favorites": "text-rose-500 dark:text-rose-400",
  "/customer/voucher-hunt": "text-amber-600 dark:text-amber-400",
  "/customer/voucher-wallet": "text-emerald-600 dark:text-emerald-400",
  "/customer/promotions": "text-rose-600 dark:text-rose-400",
  "/chat": "text-blue-600 dark:text-blue-400",
  "/become-owner": "text-orange-600 dark:text-orange-400",
  "/customer/disputes": "text-rose-600 dark:text-rose-400",
  "/customer/support-tickets": "text-teal-600 dark:text-teal-400",
  "/owner/support-tickets": "text-teal-600 dark:text-teal-400",
  "/owner": "text-brand-600 dark:text-brand-400",
  "/owner/statistics": "text-emerald-600 dark:text-emerald-400",
  "/owner/calendar": "text-indigo-600 dark:text-indigo-400",
  "/my-violations": "text-orange-600 dark:text-orange-400",
  "/owner/bookings": "text-sky-600 dark:text-sky-400",
  "/owner/disputes": "text-rose-600 dark:text-rose-400",
  "/owner/promotions": "text-amber-600 dark:text-amber-400",
  "/admin/banners": "text-fuchsia-600 dark:text-fuchsia-400",
  "/owner/vehicles/car": "text-blue-600 dark:text-blue-400",
  "/owner/vehicles/motorbike": "text-emerald-600 dark:text-emerald-400",
  "/": "text-sky-600 dark:text-sky-400",
};

function NavItem({ to, label, icon: Icon, collapsed, end }: { to: string; label: string; icon: React.ComponentType<{ className?: string }>; collapsed: boolean; end?: boolean }) {
  const currentLocation = useLocation();
  const [targetPath, targetQuery] = to.split("?");
  const queryIsActive = targetQuery
    ? currentLocation.pathname === targetPath && [...new URLSearchParams(targetQuery)].every(([key, value]) => new URLSearchParams(currentLocation.search).get(key) === value)
    : null;

  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        [
          navBaseClass,
          collapsed ? "justify-center" : "gap-3 px-3",
          (queryIsActive ?? isActive) ? navActiveClass : navInactiveClass,
        ].join(" ")
      }
      title={label}
    >
      <Icon className={`h-4 w-4 shrink-0 ${navIconToneByPath[to] ?? ""}`} />
      {!collapsed && <span className="min-w-0 flex-1 break-words text-left leading-5">{label}</span>}
    </NavLink>
  );
}

export default function Sidebar({ collapsed, onToggle, mobile = false, onNavigate }: { collapsed: boolean; onToggle: () => void; mobile?: boolean; onNavigate?: () => void }) {
  const user = useAuthStore((state) => state.user);
  const activeRole = useAuthStore((state) => state.activeRole);
  const location = useLocation();
  const navigate = useNavigate();
  // Ưu tiên theo route đang xem (vd /customer/* -> trải nghiệm Khách hàng) để
  // tài khoản có nhiều role không bị nhầm sidebar; chỉ dùng activeRole khi ở
  // trang không thuộc khu vực role cụ thể (vd /chat, /account).
  const primaryRole = getRoleFromPath(location.pathname) ?? activeRole ?? user?.roles[0] ?? "Customer";
  const RoleIcon = roleIcons[primaryRole] ?? Home;
  const isAccountSection = location.pathname.startsWith("/account") || location.pathname === "/change-password";
  const isOperations = primaryRole === "Admin" || primaryRole === "Staff";

  const mainItems = [
    { to: getDashboardPath([primaryRole]), label: roleLabels[primaryRole] ?? "Khu vực của tôi", icon: RoleIcon },
  ];

  if (primaryRole === "Customer") {
    mainItems.push({ to: "/my-violations", label: "Báo cáo vi phạm", icon: Flag });
    mainItems.push({ to: "/customer/bookings", label: "Lịch sử thuê xe", icon: CalendarCheck });
    mainItems.push({ to: "/customer/voucher-hunt", label: "Săn mã", icon: TicketPercent });
    mainItems.push({ to: "/customer/voucher-wallet", label: "Ví voucher", icon: Wallet });
    mainItems.push({ to: "/customer/promotions", label: "Khuyến mãi", icon: TicketPercent });
    mainItems.push({ to: "/customer/favorites", label: "Xe yêu thích", icon: Heart });
    mainItems.push({ to: "/chat", label: "Tin nhắn", icon: MessageSquare });
    if (!user?.roles?.includes("Owner")) {
      mainItems.push({ to: "/become-owner", label: "Đăng ký làm chủ xe", icon: UserPlus });
    }
    mainItems.push({ to: "/customer/disputes", label: "Tranh chấp", icon: Scale });
    mainItems.push({ to: "/customer/support-tickets", label: "Hỗ trợ", icon: MessageSquare });
    mainItems.push({ to: "/", label: "Về trang chủ", icon: Home });
  }


  if (primaryRole === "Owner") {
    mainItems.push({ to: "/owner/statistics", label: "Thống kê đội xe", icon: BarChart3 });
    mainItems.push({ to: "/owner/calendar", label: "Lịch đội xe", icon: CalendarCheck });
    mainItems.push({ to: "/my-violations", label: "Báo cáo vi phạm", icon: Flag });
    mainItems.push({ to: "/owner/bookings", label: "Yêu cầu thuê", icon: CalendarCheck });
    mainItems.push({ to: "/chat", label: "Tin nhắn", icon: MessageSquare });
    mainItems.push({ to: "/owner/disputes", label: "Tranh chấp", icon: Scale });
    mainItems.push({ to: "/owner/promotions", label: "Khuyến mãi", icon: TicketPercent });
    mainItems.push({ to: "/owner/support-tickets", label: "Hỗ trợ", icon: MessageSquare });
    mainItems.push({ to: "/", label: "Về trang chủ", icon: Home });
  }

  const profileGroups = [
    {
      key: "account",
      heading: "Tài khoản",
      icon: UserRound,
      tone: "brand",
      items: [
        { to: "/account", label: "Tổng quan", icon: LayoutDashboard },
        { to: "/account/profile", label: "Hồ sơ cá nhân", icon: UserRound },
      ],
    },
    {
      key: "wallet",
      heading: "Ví tiền",
      icon: Wallet,
      tone: "emerald",
      items: [
        { to: "/account/bank", label: "Tài khoản ngân hàng", icon: Landmark },
        { to: "/account/wallet?tab=transactions", label: "Lịch sử giao dịch", icon: ReceiptText },
        ...(primaryRole === "Owner" ? [{ to: "/account/wallet?tab=withdrawals", label: "Yêu cầu rút tiền", icon: Wallet }] : []),
      ],
    },
    {
      key: "verification",
      heading: "Xác minh",
      icon: ShieldCheck,
      tone: "sky",
      items: [
        { to: "/account/verification", label: "Tổng quan xác minh", icon: ShieldCheck },
        { to: "/account/verification/cccd", label: "CCCD / CMND", icon: IdCard },
        { to: "/account/verification/drivers-license", label: "Giấy phép lái xe", icon: FileBadge },
      ],
    },
    {
      key: "security",
      heading: "Bảo mật",
      icon: KeyRound,
      tone: "amber",
      items: [
        { to: "/account/security/password", label: "Mật khẩu", icon: KeyRound },
        { to: "/account/security/sessions", label: "Phiên đăng nhập", icon: Monitor },
      ],
    },
    {
      key: "system",
      heading: "Hệ thống",
      icon: Home,
      tone: "rose",
      items: [
        { to: "/", label: "Về trang chủ", icon: Home },
        { to: "/logout", label: "Đăng xuất", icon: LogOut },
      ],
    },
  ];

  const activeProfileGroupKey = profileGroups.find((group) =>
    group.items.some((item) => location.pathname === item.to.split("?")[0])
  )?.key;
  const [profileGroupsOpen, setProfileGroupsOpen] = useState<Record<string, boolean>>({});
  const isProfileGroupOpen = (key: string) => profileGroupsOpen[key] ?? key === activeProfileGroupKey;

  const isBecomeOwnerPage = location.pathname.startsWith("/become-owner");
  const isOwnerVerificationSection = isAccountSection || isBecomeOwnerPage;

  const items = isOwnerVerificationSection ? [] : mainItems;

  const backItem = isOwnerVerificationSection
    ? { to: getDashboardPath([primaryRole]), label: roleLabels[primaryRole] ?? "Khu vực của tôi", icon: ArrowLeftFromLine }
    : null;

  useEffect(() => {
    if (activeProfileGroupKey) {
      setProfileGroupsOpen((prev) => (prev[activeProfileGroupKey] ? prev : { ...prev, [activeProfileGroupKey]: true }));
    }
  }, [activeProfileGroupKey]);

  return (
    <aside
      aria-label="Điều hướng tài khoản"
      onClick={(event) => { if ((event.target as HTMLElement).closest("a")) onNavigate?.(); }}
      className={`${mobile ? "flex min-h-0 w-full flex-1 flex-col" : "hidden md:sticky md:top-16 md:flex md:h-[calc(100dvh-4rem)] md:shrink-0 md:flex-col md:self-start"} border-r border-ui-border bg-surface-card ${!mobile ? (collapsed ? "w-[var(--sidebar-collapsed)]" : "w-[var(--sidebar-expanded)]") : ""}`}
    >
      <nav className="flex min-h-0 flex-1 flex-col p-3">
        <div className="sidebar-scrollbar -mr-2 min-h-0 flex-1 space-y-1.5 overflow-y-auto overflow-x-hidden pr-2 pb-3">
          {isOwnerVerificationSection && (
            <>
              <NavItem end collapsed={collapsed} to={backItem!.to} label={backItem!.label} icon={backItem!.icon} />

              <div className="mt-2 space-y-1.5">
                {profileGroups.map((group) => {
                  const GroupIcon = group.icon;
                  const toneClass = sectionToneClasses[group.tone as SectionTone];
                  const groupIsOpen = isProfileGroupOpen(group.key);
                  const groupIsActive = group.key === activeProfileGroupKey;

                  return (
                    <div key={group.key}>
                      <button
                        type="button"
                        onClick={() => {
                          if (collapsed) {
                            navigate(group.items[0].to);
                            return;
                          }
                          setProfileGroupsOpen((prev) => ({ ...prev, [group.key]: !groupIsOpen }));
                        }}
                        className={[
                          navBaseClass,
                          "w-full",
                          collapsed ? "justify-center" : "gap-3 px-3",
                          groupIsActive ? navActiveClass : navInactiveClass,
                        ].join(" ")}
                        title={group.heading}
                      >
                        <GroupIcon className={`h-4 w-4 shrink-0 ${groupIsActive ? "" : toneClass.text}`} />
                        {!collapsed && (
                          <>
                            <span className="min-w-0 flex-1 break-words text-left leading-5">{group.heading}</span>
                            <span className={expandButtonClass} aria-hidden="true">
                              <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${groupIsOpen ? "rotate-180" : ""}`} />
                            </span>
                          </>
                        )}
                      </button>

                      {!collapsed && groupIsOpen && (
                        <div className={nestedNavClass}>
                          {group.items.map((item) => (
                            <NavItem key={item.to} end collapsed={collapsed} to={item.to} label={item.label} icon={item.icon} />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {isOperations && !isOwnerVerificationSection && <OperationsNavigation role={primaryRole} collapsed={collapsed} />}
          {!isOperations && !isOwnerVerificationSection && <MemberNavigation role={primaryRole} items={items} collapsed={collapsed} />}

        </div>

        <div className="shrink-0 border-t border-ui-border pt-2 dark:border-ui-border">
          <button
            type="button"
            onClick={onToggle}
            aria-label={mobile ? "Đóng menu" : collapsed ? "Mở rộng thanh điều hướng" : "Thu gọn thanh điều hướng"}
            aria-expanded={!collapsed}
            className="flex h-9 w-full items-center justify-center gap-2 rounded-md text-text-muted transition-colors hover:bg-surface-subtle hover:text-text-secondary active:scale-[0.98] dark:text-text-muted dark:hover:bg-surface-elevated dark:hover:text-white"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            {!collapsed && <span className="text-xs">{mobile ? "Đóng menu" : "Thu gọn menu"}</span>}
          </button>
        </div>
      </nav>
    </aside>
  );
}
