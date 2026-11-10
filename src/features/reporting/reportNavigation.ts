import i18n from "@/i18n";
import { CalendarCheck, Car, FileSpreadsheet, LayoutDashboard, LifeBuoy, Users } from "lucide-react";

const t = (key: string) => i18n.t(key, { ns: "reporting" });
export const reportSections = [
  { id: "overview", path: "", icon: LayoutDashboard, get label() { return t("navigation.overview.label"); }, get description() { return t("navigation.overview.description"); } },
  { id: "bookings", path: "/bookings", icon: CalendarCheck, get label() { return t("navigation.bookings.label"); }, get description() { return t("navigation.bookings.description"); } },
  { id: "vehicles", path: "/vehicles", icon: Car, get label() { return t("navigation.vehicles.label"); }, get description() { return t("navigation.vehicles.description"); } },
  { id: "vehicleDetails", path: "/vehicle-details", icon: Car, get label() { return t("navigation.vehicleDetails.label"); }, get description() { return t("navigation.vehicleDetails.description"); } },
  { id: "users", path: "/users", icon: Users, get label() { return t("navigation.users.label"); }, get description() { return t("navigation.users.description"); } },
  { id: "operations", path: "/operations", icon: LifeBuoy, get label() { return t("navigation.operations.label"); }, get description() { return t("navigation.operations.description"); } },
  { id: "exports", path: "/exports", icon: FileSpreadsheet, get label() { return t("navigation.exports.label"); }, get description() { return t("navigation.exports.description"); } },
] as const;

export type ReportSection = typeof reportSections[number]["id"];
