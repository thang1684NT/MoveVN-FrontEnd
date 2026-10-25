import { BadgeDollarSign, BarChart3, Bike, Bot, Building2, CalendarCheck, Car, ClipboardList, FileBadge, FileText, Flag, FolderTree, IdCard, KeyRound, Landmark, Layers, LayoutDashboard, ListChecks, Mail, Map, MapPinned, Megaphone, MessageSquare, Percent, ReceiptText, Scale, ScrollText, Settings, ShieldCheck, TicketPercent, UserCog, UserRound } from "lucide-react";
import type { ComponentType } from "react";
import { reportSections } from "@/features/reporting/reportNavigation";

export type OperationsNavItem = {
  to: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  end?: boolean;
  activePath?: string;
  tone?: "violet" | "sky" | "emerald" | "teal" | "orange" | "rose" | "blue" | "fuchsia" | "slate";
  children?: OperationsNavItem[];
};
export type OperationsNavSection = { label: string; items: OperationsNavItem[] };

const vehicleCatalogItems = [
  { to: "/admin/vehicle-brands", label: "Hãng xe", icon: Building2 },
  { to: "/admin/vehicle-models", label: "Dòng xe", icon: Layers },
  { to: "/admin/car-variants", label: "Phiên bản ô tô", icon: Car },
  { to: "/admin/motorbike-variants", label: "Phiên bản xe máy", icon: Bike },
  { to: "/admin/vehicle-features", label: "Tính năng xe", icon: ListChecks },
  { to: "/admin/driver-license-classes", label: "Giấy phép lái xe", icon: FileBadge },
];

const vehiclePricingItems = [
  { to: "/admin/pricing-regions", label: "Vùng giá", icon: Map },
  { to: "/admin/vehicle-model-pricings", label: "Khung giá", icon: BadgeDollarSign },
  { to: "/admin/pricing-rules", label: "Quy tắc giá", icon: ReceiptText },
  { to: "/admin/platform-fee-rules", label: "Phí nền tảng", icon: Percent },
  { to: "/admin/promotions", label: "Khuyến mãi", icon: TicketPercent },
  { to: "/admin/areas", label: "Khu vực", icon: MapPinned },
];

const adminModerationItems = [
  { to: "/admin/violations", label: "Báo cáo vi phạm", icon: Flag },
  { to: "/admin/vehicle-documents", label: "Giấy tờ xe", icon: FileBadge },
  { to: "/admin/driver-license-verifications", label: "Xác minh GPLX", icon: FileBadge },
  { to: "/admin/national-id-verifications", label: "Xác minh CCCD", icon: IdCard },
  { to: "/admin/disputes", label: "Tranh chấp", icon: Scale },
];

const adminPostMgmtItems = [
  { to: "/admin/posts", label: "Thống kê tin", icon: BarChart3, end: true },
  { to: "/admin/vehicle-listings", label: "Tin đăng xe", icon: ClipboardList },
  { to: "/admin/posts/owners", label: "Xe của chủ xe", icon: Car },
];

const adminMarketingItems = [
  { to: "/admin/banners", label: "Banners", icon: Megaphone },
  { to: "/admin/cms-pages", label: "Trang CMS", icon: FileText },
];

const adminCommItems = [
  { to: "/admin/support-tickets", label: "Hỗ trợ", icon: MessageSquare },
  { to: "/admin/broadcast", label: "Gửi thông báo", icon: Megaphone },
  { to: "/admin/notification-logs", label: "Nhật ký thông báo", icon: Mail },
];

const staffCommItems = [
  { to: "/staff/support-tickets", label: "Hỗ trợ", icon: MessageSquare },
  { to: "/staff/broadcast", label: "Gửi thông báo", icon: Megaphone },
];

const adminSystemItems = [
  { to: "/admin/system-config", label: "Cấu hình hệ thống", icon: Settings },
  { to: "/admin/audit-logs", label: "Nhật ký hoạt động", icon: ScrollText },
  { to: "/admin/auth-activities", label: "Nhật ký đăng nhập", icon: KeyRound },
  { to: "/admin/ai-system", label: "Hệ thống AI", icon: Bot },
];

const staffModerationItems = [
  { to: "/staff/violations", label: "Báo cáo vi phạm", icon: Flag },
  { to: "/staff/vehicle-documents", label: "Duyệt hồ sơ xe", icon: FileBadge },
  { to: "/staff/vehicle-listings", label: "Duyệt bài đăng xe", icon: ClipboardList },
  { to: "/staff/driver-license-verifications", label: "Duyệt GPLX", icon: FileBadge },
  { to: "/staff/national-id-verifications", label: "Duyệt CCCD", icon: IdCard },
  { to: "/staff/disputes", label: "Tranh chấp", icon: Scale },
];

const adminWalletItems = [
  { to: "/admin/finance", label: "Tổng quan", icon: LayoutDashboard },
  { to: "/admin/wallets", label: "Tài khoản & giao dịch", icon: ReceiptText },
  { to: "/admin/withdrawals", label: "Yêu cầu rút tiền", icon: Landmark },
];

const staffWalletItems = [
  { to: "/staff/finance", label: "Tổng quan", icon: LayoutDashboard },
  { to: "/staff/wallets", label: "Tài khoản & giao dịch", icon: ReceiptText },
  { to: "/staff/withdrawals", label: "Yêu cầu rút tiền", icon: Landmark },
];

const adminUserManagementItems = [
  { to: "/admin/users/customers", label: "Khách hàng", icon: UserRound },
  { to: "/admin/users/owners", label: "Chủ xe", icon: Car },
  { to: "/admin/users/staffs", label: "Nhân viên", icon: ClipboardList },
];

const staffUserManagementItems = [
  { to: "/staff/users/customers", label: "Khách hàng", icon: UserRound },
  { to: "/staff/users/owners", label: "Chủ xe", icon: Car },
];

export function operationsSections(role: "Admin" | "Staff", pathname: string, search: string): OperationsNavSection[] {
  const admin = role === "Admin";
  const root = admin ? "/admin" : "/staff";
  const reportsPath = root + "/reports";
  const reportsSearch = pathname === reportsPath || pathname.startsWith(reportsPath + "/") ? search : "";
  return [
    { label: "Tổng quan", items: [
      { to: root, label: admin ? "Quản trị" : "Nhân viên", icon: admin ? ShieldCheck : ClipboardList, end: true, tone: "violet" },
      { to: reportsPath + reportsSearch, label: "Báo cáo thống kê", icon: BarChart3, end: true, tone: "emerald", children: reportSections.map(section => ({ to: reportsPath + section.path + reportsSearch, label: section.label, icon: section.icon, end: true })) },
    ] },
    { label: "Vận hành & hỗ trợ", items: [
      { to: root + "/bookings", label: "Quản lý booking", icon: CalendarCheck, tone: "sky" },
      { to: root + "/moderation", label: admin ? "Giám sát kiểm duyệt" : "Kiểm duyệt", icon: ShieldCheck, tone: "orange", children: admin ? adminModerationItems : staffModerationItems },
      { to: root + "/support-tickets", label: "Thông báo & Hỗ trợ", icon: MessageSquare, end: true, tone: "teal", children: admin ? adminCommItems : staffCommItems },
      { to: root + "/finance", label: "Quản lý tài chính", icon: Landmark, end: true, tone: "emerald", children: admin ? adminWalletItems : staffWalletItems },
    ] },
    { label: "Quản lý dữ liệu", items: [
      { to: root + (admin ? "/users" : "/users/customers"), label: "Người dùng", icon: UserCog, end: true, activePath: root + "/users", tone: "blue", children: admin ? adminUserManagementItems : staffUserManagementItems },
      ...(admin ? [
        { to: "/admin/posts", label: "Quản lý tin", icon: ClipboardList, end: true, tone: "violet" as const, children: adminPostMgmtItems },
        { to: "/admin/vehicle-catalog", label: "Phương tiện", icon: FolderTree, tone: "sky" as const, children: vehicleCatalogItems },
        { to: "/admin/pricing-regions", label: "Giá xe", icon: BadgeDollarSign, end: true, tone: "orange" as const, children: vehiclePricingItems },
      ] : []),
    ] },
    ...(admin ? [{ label: "Nội dung & hệ thống", items: [
      { to: "/admin/banners", label: "Marketing", icon: Megaphone, end: true, tone: "fuchsia" as const, children: adminMarketingItems },
      { to: "/admin/system-config", label: "Hệ thống", icon: Settings, end: true, tone: "slate" as const, children: adminSystemItems },
    ] }] : []),
  ];
}
