import { Bike, Car, FolderTree } from "lucide-react";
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
  const owner = role === "Owner";
  const root = owner ? "/owner" : "/customer";
  const links = items.map(item => ({ ...item, label: owner && item.to === root ? "Tổng quan chủ xe" : item.label, tone: tones[item.to], end: item.to === root || item.to === "/" }));
  const select = (...paths: string[]) => paths.flatMap(path => links.filter(item => item.to === path));
  const connections: OperationsNavSection = {
    label: "Kết nối & hỗ trợ",
    items: select("/chat", `${root}/support-tickets`, "/my-violations", `${root}/disputes`),
  };
  const sections: OperationsNavSection[] = owner ? [
    { label: "Tổng quan", items: select(root, "/owner/statistics") },
    { label: "Quản lý đội xe", items: [
      { to: "/owner/vehicles", label: "Quản lý xe", icon: FolderTree, tone: "sky", children: [
        { to: "/owner/vehicles/car", label: "Ô tô", icon: Car, tone: "blue" },
        { to: "/owner/vehicles/motorbike", label: "Xe máy", icon: Bike, tone: "emerald" },
      ] },
      ...select("/owner/calendar", "/owner/bookings"),
    ] },
    connections,
    { label: "Ưu đãi & tiện ích", items: select("/availability-alerts", "/owner/promotions", "/") },
  ] : [
    { label: "Chuyến đi của bạn", items: select(root, "/customer/bookings", "/customer/favorites", "/availability-alerts") },
    { label: "Ưu đãi & voucher", items: select("/customer/voucher-hunt", "/customer/voucher-wallet", "/customer/promotions") },
    connections,
    { label: "Khám phá", items: select("/become-owner", "/") },
  ];
  return <GroupedNavigation sections={sections} collapsed={collapsed} eyebrow={owner ? "KHÔNG GIAN CHỦ XE" : "TÀI KHOẢN CỦA BẠN"} title={owner ? "Quản lý cho thuê" : "Đồng hành cùng MoveVN"} />;
}
