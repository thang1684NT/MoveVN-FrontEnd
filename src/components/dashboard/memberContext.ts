import { createContext, useContext } from "react";
import { BarChart3, CalendarCheck, Car, Headphones, Heart, IdCard, Scale, ShieldCheck, TicketPercent, UserRound, Wallet, type LucideIcon } from "lucide-react";

type MemberScope = { role: "Customer" | "Owner"; icon: LucideIcon; label: string; topics: string[] };
export const MemberContext = createContext<MemberScope | null>(null);
export const useMemberScope = () => useContext(MemberContext);

export function memberDomain(path: string): Omit<MemberScope, "role"> {
  if (/violations/.test(path)) return { icon: ShieldCheck, label: "dashboard.memberContext.violations.label", topics: ["dashboard.memberContext.violations.topics.account", "dashboard.memberContext.violations.topics.listings", "dashboard.memberContext.violations.topics.bookings"] };
  if (/support-ticket/.test(path)) return { icon: Headphones, label: "dashboard.memberContext.support.label", topics: ["dashboard.memberContext.support.topics.requests", "dashboard.memberContext.support.topics.conversations", "dashboard.memberContext.support.topics.progress"] };
  if (/dispute/.test(path)) return { icon: Scale, label: "dashboard.memberContext.disputes.label", topics: ["dashboard.memberContext.disputes.topics.records", "dashboard.memberContext.disputes.topics.evidence", "dashboard.memberContext.disputes.topics.resolution"] };
  if (/wallet|bank/.test(path)) return { icon: Wallet, label: "dashboard.memberContext.wallet.label", topics: ["dashboard.memberContext.wallet.topics.account", "dashboard.memberContext.wallet.topics.transactions", "dashboard.memberContext.wallet.topics.paymentDetails"] };
  if (/verification|cccd|license/.test(path)) return { icon: IdCard, label: "dashboard.memberContext.verification.label", topics: ["dashboard.memberContext.verification.topics.personalInfo", "dashboard.memberContext.verification.topics.documents", "dashboard.memberContext.verification.topics.status"] };
  if (/favorites/.test(path)) return { icon: Heart, label: "dashboard.memberContext.favorites.label", topics: ["dashboard.memberContext.favorites.topics.saved", "dashboard.memberContext.favorites.topics.vehicleInfo", "dashboard.memberContext.favorites.topics.planning"] };
  if (/promotion|voucher/.test(path)) return { icon: TicketPercent, label: "dashboard.memberContext.promotions.label", topics: ["dashboard.memberContext.promotions.topics.codes", "dashboard.memberContext.promotions.topics.conditions", "dashboard.memberContext.promotions.topics.validity"] };
  if (/statistics/.test(path) || path === "/owner") return { icon: BarChart3, label: "dashboard.memberContext.ownerOverview.label", topics: ["dashboard.memberContext.ownerOverview.topics.fleet", "dashboard.memberContext.ownerOverview.topics.bookings", "dashboard.memberContext.ownerOverview.topics.performance"] };
  if (/calendar/.test(path)) return { icon: CalendarCheck, label: "dashboard.memberContext.fleetCalendar.label", topics: ["dashboard.memberContext.fleetCalendar.topics.schedule", "dashboard.memberContext.fleetCalendar.topics.handover", "dashboard.memberContext.fleetCalendar.topics.return"] };
  if (/vehicle/.test(path)) return { icon: Car, label: "dashboard.memberContext.vehicles.label", topics: ["dashboard.memberContext.vehicles.topics.vehicleInfo", "dashboard.memberContext.vehicles.topics.records", "dashboard.memberContext.vehicles.topics.listingStatus"] };
  if (/booking/.test(path)) return { icon: CalendarCheck, label: "dashboard.memberContext.bookings.label", topics: ["dashboard.memberContext.bookings.topics.itinerary", "dashboard.memberContext.bookings.topics.vehicleInfo", "dashboard.memberContext.bookings.topics.tripStatus"] };
  if (/account|password/.test(path)) return { icon: UserRound, label: "dashboard.memberContext.account.label", topics: ["dashboard.memberContext.account.topics.profile", "dashboard.memberContext.account.topics.verification", "dashboard.memberContext.account.topics.security"] };
  return { icon: Car, label: "dashboard.memberContext.default.label", topics: ["dashboard.memberContext.default.topics.trips", "dashboard.memberContext.default.topics.favorites", "dashboard.memberContext.default.topics.offers"] };
}
