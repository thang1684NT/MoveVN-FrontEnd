import { Bike, Car, FolderTree } from "lucide-react";
import { useTranslation } from "react-i18next";
import { GroupedNavigation } from "./OperationsNavigation";
import type { OperationsNavItem, OperationsNavSection } from "./operationsNavigationConfig";

const tones: Record<string, OperationsNavItem["tone"]> = {
  "/availability-alerts": "violet",
  "/customer": "violet", "/owner": "violet",
  "/customer/bookings": "sky", "/owner/bookings": "sky",
  "/customer/favorites": "rose", "/owner/statistics": "emerald",
  "/owner/calendar": "violet", "/customer/voucher-hunt": "orange",
  "/customer/voucher-wallet": "emerald", "/customer/promotions": "fuchsia",
  "/owner/promotions": "fuchsia", "/chat": "blue",
  "/my-violations": "orange", "/customer/disputes": "rose",
  "/owner/disputes": "rose", "/customer/support-tickets": "teal",
  "/owner/support-tickets": "teal", "/become-owner": "orange", "/": "sky",
};

export default function MemberNavigation({ role, items, collapsed }: { role: "Customer" | "Owner"; items: OperationsNavItem[]; collapsed: boolean }) {
  const { t } = useTranslation("layout");
  const owner = role === "Owner";
  const root = owner ? "/owner" : "/customer";
  const links = items.map(item => ({ ...item, label: owner && item.to === root ? t("dashboard.memberNav.ownerOverview") : item.label, tone: tones[item.to], end: item.to === root || item.to === "/" }));
  const select = (...paths: string[]) => paths.flatMap(path => links.filter(item => item.to === path));
  const connections: OperationsNavSection = {
    label: t("dashboard.memberNav.connections"),
    items: select("/chat", `${root}/support-tickets`, "/my-violations", `${root}/disputes`),
  };
  const sections: OperationsNavSection[] = owner ? [
    { label: t("dashboard.memberNav.overview"), items: select(root, "/owner/statistics") },
    { label: t("dashboard.memberNav.fleet"), items: [
      { to: "/owner/vehicles", label: t("dashboard.memberNav.vehicles"), icon: FolderTree, tone: "sky", children: [
        { to: "/owner/vehicles/car", label: t("dashboard.memberNav.car"), icon: Car, tone: "blue" },
        { to: "/owner/vehicles/motorbike", label: t("dashboard.memberNav.motorbike"), icon: Bike, tone: "emerald" },
      ] },
      ...select("/owner/calendar", "/owner/bookings"),
    ] },
    connections,
    { label: t("dashboard.memberNav.offers"), items: select("/availability-alerts", "/owner/promotions", "/") },
  ] : [
    { label: t("dashboard.memberNav.trips"), items: select(root, "/customer/bookings", "/customer/favorites", "/availability-alerts") },
    { label: t("dashboard.memberNav.vouchers"), items: select("/customer/voucher-hunt", "/customer/voucher-wallet", "/customer/promotions") },
    connections,
    { label: t("dashboard.memberNav.explore"), items: select("/become-owner", "/") },
  ];
  return <GroupedNavigation sections={sections} collapsed={collapsed} eyebrow={owner ? t("dashboard.workspace.ownerEyebrow") : t("dashboard.workspace.accountEyebrow")} title={owner ? t("dashboard.workspace.ownerTitle") : t("dashboard.workspace.customerTitle")} />;
}
