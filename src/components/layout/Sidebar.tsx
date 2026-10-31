import {
  ArrowLeftFromLine,
  BarChart3,
  BellRing,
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
import { useEffect, useId, useState } from "react";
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

type SectionTone = "amber" | "brand" | "emerald" | "rose" | "sky";
const sectionToneClasses: Record<SectionTone, string> = {
  amber: "orange",
  brand: "violet",
  emerald: "emerald",
  rose: "rose",
  sky: "sky",
};

function NavItem({ to, label, icon: Icon, collapsed, end, nested = false, tone = "slate" }: { to: string; label: string; icon: React.ComponentType<{ className?: string }>; collapsed: boolean; end?: boolean; nested?: boolean; tone?: string }) {
  const currentLocation = useLocation();
  const [targetPath, targetQuery] = to.split("?");
  const queryIsActive = targetQuery
    ? currentLocation.pathname === targetPath && [...new URLSearchParams(targetQuery)].every(([key, value]) => new URLSearchParams(currentLocation.search).get(key) === value)
    : null;

  return (
    <div className={"ops-nav-item" + (nested ? " ops-nav-item--nested" : "")}>
      <NavLink
        to={to}
        end={end}
        className={({ isActive }) => "ops-nav-row" + ((queryIsActive ?? isActive) ? " ops-nav-row--active" : "")}
        title={collapsed ? label : undefined}
        aria-label={collapsed ? label : undefined}
      >
        <span className="ops-nav-link">
          <span className={"ops-nav-icon ops-nav-icon--" + tone} aria-hidden="true"><Icon className="h-4 w-4" /></span>
          {!collapsed && <span className="ops-nav-label">{label}</span>}
        </span>
      </NavLink>
    </div>
  );
}

export default function Sidebar({ collapsed, onToggle, mobile = false, onNavigate }: { collapsed: boolean; onToggle: () => void; mobile?: boolean; onNavigate?: () => void }) {
  const user = useAuthStore((state) => state.user);
  const activeRole = useAuthStore((state) => state.activeRole);
  const location = useLocation();
  const navigate = useNavigate();
  const profileNavigationId = useId();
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
    mainItems.push({ to: "/availability-alerts", label: "Thông báo xe trống", icon: BellRing });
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
    mainItems.push({ to: "/availability-alerts", label: "Thông báo xe trống", icon: BellRing });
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
      className={`${mobile ? "flex min-h-0 w-full flex-1 flex-col" : "hidden md:sticky md:top-14 md:flex md:h-[calc(100dvh-3.5rem)] md:shrink-0 md:flex-col md:self-start"} border-r border-ui-border bg-surface-card ${!mobile ? (collapsed ? "w-[var(--sidebar-collapsed)]" : "w-[var(--sidebar-expanded)]") : ""}`}
    >
      <nav className="flex min-h-0 flex-1 flex-col p-3">
        <div className="sidebar-scrollbar -mr-2 min-h-0 flex-1 space-y-1.5 overflow-y-auto overflow-x-hidden pr-2 pb-3">
          {isOwnerVerificationSection && (
            <div className={`ops-navigation${collapsed ? " ops-navigation--collapsed" : ""}`}>
              {!collapsed && <div className="ops-nav-workspace">
                <span className="ops-nav-workspace-dot" aria-hidden="true" />
                <div><p>TÀI KHOẢN CỦA BẠN</p><strong>Quản lý tài khoản</strong></div>
              </div>}
              <NavItem end collapsed={collapsed} to={backItem!.to} label={backItem!.label} icon={backItem!.icon} />

              <div className="space-y-1">
                {profileGroups.map((group) => {
                  const GroupIcon = group.icon;
                  const toneClass = sectionToneClasses[group.tone as SectionTone];
                  const groupIsOpen = isProfileGroupOpen(group.key);
                  const groupIsActive = group.key === activeProfileGroupKey;

                  return (
                    <div key={group.key} className="ops-nav-item">
                      <button
                        type="button"
                        onClick={() => {
                          if (collapsed) {
                            navigate(group.items[0].to);
                            return;
                          }
                          setProfileGroupsOpen((prev) => ({ ...prev, [group.key]: !groupIsOpen }));
                        }}
                        className={`ops-nav-row w-full text-left${groupIsActive ? " ops-nav-row--active" : ""}`}
                        title={group.heading}
                        aria-label={collapsed ? group.heading : undefined}
                        aria-expanded={!collapsed && groupIsOpen}
                        aria-controls={!collapsed && groupIsOpen ? `${profileNavigationId}-${group.key}` : undefined}
                      >
                        <span className="ops-nav-link">
                          <span className={`ops-nav-icon ops-nav-icon--${toneClass}`} aria-hidden="true"><GroupIcon className="h-4 w-4" /></span>
                          {!collapsed && <span className="ops-nav-label">{group.heading}</span>}
                        </span>
                        {!collapsed && (
                          <span className="ops-nav-toggle" aria-hidden="true">
                            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${groupIsOpen ? "rotate-180" : ""}`} />
                          </span>
                        )}
                      </button>

                      {!collapsed && groupIsOpen && (
                        <div id={`${profileNavigationId}-${group.key}`} className="ops-nav-children space-y-1">
                          {group.items.map((item) => (
                            <NavItem key={item.to} end collapsed={collapsed} nested tone={toneClass} to={item.to} label={item.label} icon={item.icon} />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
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
