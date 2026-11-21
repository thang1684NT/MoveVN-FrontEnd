import { AtSign, BadgeDollarSign, BarChart3, Bike, BookOpenText, Bot, Building2, CalendarCheck, Car, ClipboardList, FileBadge, FileText, Flag, FolderTree, IdCard, KeyRound, Landmark, Layers, LayoutDashboard, ListChecks, Mail, Map, MapPinned, Megaphone, MessageSquare, Percent, ReceiptText, Scale, ScrollText, Settings, ShieldCheck, TicketPercent, UserCog, UserRound } from "lucide-react";
import type { ComponentType } from "react";
import i18n from "@/i18n";
import { reportSections } from "@/features/reporting/reportNavigation";

export type OperationsNavItem = {
  to: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  end?: boolean;
  activePath?: string;
  activeQuery?: "overview" | "ledger" | "escrow";
  tone?: "violet" | "sky" | "emerald" | "teal" | "orange" | "rose" | "blue" | "fuchsia" | "slate";
  children?: OperationsNavItem[];
};
export type OperationsNavSection = { label: string; items: OperationsNavItem[] };

export function operationsSections(role: "Admin" | "Staff", pathname: string, search: string): OperationsNavSection[] {
  const t = (key: string) => i18n.t(key, { ns: "operations" });
  const admin = role === "Admin";
  const root = admin ? "/admin" : "/staff";
  const reportsPath = root + "/reports";
  const reportsSearch = pathname === reportsPath || pathname.startsWith(reportsPath + "/") ? search : "";

  const vehicleCatalogItems = [
    { to: "/admin/vehicle-brands", label: t("vehicleBrands"), icon: Building2 },
    { to: "/admin/vehicle-models", label: t("vehicleModels"), icon: Layers },
    { to: "/admin/car-variants", label: t("carVariants"), icon: Car },
    { to: "/admin/motorbike-variants", label: t("motorbikeVariants"), icon: Bike },
    { to: "/admin/vehicle-features", label: t("vehicleFeatures"), icon: ListChecks },
    { to: "/admin/driver-license-classes", label: t("driverLicenseClasses"), icon: FileBadge },
  ];

  const vehiclePricingItems = [
    { to: "/admin/pricing-regions", label: t("pricingRegions"), icon: Map },
    { to: "/admin/vehicle-model-pricings", label: t("modelPricings"), icon: BadgeDollarSign },
    { to: "/admin/pricing-rules", label: t("pricingRules"), icon: ReceiptText },
    { to: "/admin/platform-fee-rules", label: t("platformFees"), icon: Percent },
    { to: "/admin/promotions", label: t("promotions"), icon: TicketPercent },
    { to: "/admin/areas", label: t("areas"), icon: MapPinned },
  ];

  const adminModerationItems = [
    { to: "/admin/violations", label: t("violations"), icon: Flag },
    { to: "/admin/vehicle-documents", label: t("vehicleDocuments"), icon: FileBadge },
    { to: "/admin/driver-license-verifications", label: t("licenseVerification"), icon: FileBadge },
    { to: "/admin/national-id-verifications", label: t("idVerification"), icon: IdCard },
    { to: "/admin/disputes", label: t("disputes"), icon: Scale },
  ];

  const adminPostMgmtItems = [
    { to: "/admin/posts", label: t("postStats"), icon: BarChart3, end: true },
    { to: "/admin/vehicle-listings", label: t("vehicleListings"), icon: ClipboardList },
    { to: "/admin/posts/owners", label: t("ownerVehicles"), icon: Car },
  ];
  const staffPostMgmtItems = [
    { to: "/staff/posts", label: t("postStats"), icon: BarChart3, end: true },
  ];

  const adminMarketingItems = [
    { to: "/admin/banners", label: "Banners", icon: Megaphone },
    { to: "/admin/cms-pages", label: t("cmsPages"), icon: FileText },
  ];

  const adminCommItems = [
    { to: "/admin/support-tickets", label: t("support"), icon: MessageSquare },
    { to: "/admin/broadcast", label: t("broadcast"), icon: Megaphone },
    { to: "/admin/email-accounts", label: t("emailAccounts"), icon: AtSign },
    { to: "/admin/notification-logs", label: t("notificationLogs"), icon: Mail },
  ];

  const staffCommItems = [
    { to: "/staff/support-tickets", label: t("support"), icon: MessageSquare },
    { to: "/staff/broadcast", label: t("broadcast"), icon: Megaphone },
  ];

  const adminSystemItems = [
    { to: "/admin/system-config", label: t("systemConfig"), icon: Settings },
    { to: "/admin/audit-logs", label: t("auditLogs"), icon: ScrollText },
    { to: "/admin/auth-activities", label: t("authActivities"), icon: KeyRound },
    { to: "/admin/ai-system", label: t("aiSystem"), icon: Bot },
  ];

  const staffModerationItems = [
    { to: "/staff/violations", label: t("violations"), icon: Flag },
    { to: "/staff/vehicle-documents", label: t("staffVehicleDocuments"), icon: FileBadge },
    { to: "/staff/vehicle-listings", label: t("staffVehicleListings"), icon: ClipboardList },
    { to: "/staff/driver-license-verifications", label: t("staffLicenseReview"), icon: FileBadge },
    { to: "/staff/national-id-verifications", label: t("staffIdReview"), icon: IdCard },
    { to: "/staff/disputes", label: t("disputes"), icon: Scale },
  ];

  const adminWalletItems = [
    { to: "/admin/finance", label: t("financeOverview"), icon: LayoutDashboard, activeQuery: "overview" as const },
    { to: "/admin/finance?tab=ledger", label: t("financeLedger"), icon: BookOpenText, activeQuery: "ledger" as const },
    { to: "/admin/finance?tab=escrow", label: t("financeEscrow"), icon: ShieldCheck, activeQuery: "escrow" as const },
    { to: "/admin/wallets", label: t("wallets"), icon: ReceiptText },
    { to: "/admin/withdrawals", label: t("withdrawals"), icon: Landmark },
  ];

  const staffWalletItems = [
    { to: "/staff/finance", label: t("financeOverview"), icon: LayoutDashboard, activeQuery: "overview" as const },
    { to: "/staff/finance?tab=ledger", label: t("financeLedger"), icon: BookOpenText, activeQuery: "ledger" as const },
    { to: "/staff/finance?tab=escrow", label: t("financeEscrow"), icon: ShieldCheck, activeQuery: "escrow" as const },
    { to: "/staff/wallets", label: t("wallets"), icon: ReceiptText },
    { to: "/staff/withdrawals", label: t("withdrawals"), icon: Landmark },
  ];

  const adminUserManagementItems = [
    { to: "/admin/users/customers", label: t("customers"), icon: UserRound },
    { to: "/admin/users/owners", label: t("owners"), icon: Car },
    { to: "/admin/users/staffs", label: t("staffs"), icon: ClipboardList },
  ];

  const staffUserManagementItems = [
    { to: "/staff/users/customers", label: t("customers"), icon: UserRound },
    { to: "/staff/users/owners", label: t("owners"), icon: Car },
  ];

  return [
    { label: t("sectionOverview"), items: [
      { to: root, label: admin ? t("adminHome") : t("staffHome"), icon: admin ? ShieldCheck : ClipboardList, end: true, tone: "violet" },
      { to: reportsPath + reportsSearch, label: t("reports"), icon: BarChart3, end: true, tone: "emerald", children: reportSections.map(section => ({ to: reportsPath + section.path + reportsSearch, label: t(`reportSections.${section.id}`), icon: section.icon, end: true })) },
    ] },
    { label: t("sectionOperations"), items: [
      { to: root + "/bookings", label: t("bookings"), icon: CalendarCheck, tone: "sky" },
      { to: root + "/moderation", label: admin ? t("moderationAdmin") : t("moderationStaff"), icon: ShieldCheck, tone: "orange", children: admin ? adminModerationItems : staffModerationItems },
      { to: root + "/support-tickets", label: t("commSupport"), icon: MessageSquare, end: true, tone: "teal", children: admin ? adminCommItems : staffCommItems },
      { to: root + "/finance", label: t("finance"), icon: Landmark, end: true, tone: "emerald", children: admin ? adminWalletItems : staffWalletItems },
    ] },
    { label: t("sectionData"), items: [
      { to: root + (admin ? "/users" : "/users/customers"), label: t("users"), icon: UserCog, end: true, activePath: root + "/users", tone: "blue", children: admin ? adminUserManagementItems : staffUserManagementItems },
      { to: `${root}/posts`, label: t("posts"), icon: ClipboardList, end: true, tone: "violet", children: admin ? adminPostMgmtItems : staffPostMgmtItems },
      ...(admin ? [
        { to: "/admin/vehicle-catalog", label: t("vehicles"), icon: FolderTree, tone: "sky" as const, children: vehicleCatalogItems },
        { to: "/admin/pricing-regions", label: t("pricing"), icon: BadgeDollarSign, end: true, tone: "orange" as const, children: vehiclePricingItems },
      ] : []),
    ] },
    ...(admin ? [{ label: t("sectionContentSystem"), items: [
      { to: "/admin/banners", label: t("marketing"), icon: Megaphone, end: true, tone: "fuchsia" as const, children: adminMarketingItems },
      { to: "/admin/system-config", label: t("system"), icon: Settings, end: true, tone: "slate" as const, children: adminSystemItems },
    ] }] : []),
  ];
}
