import { createContext, useContext } from "react";
import { Activity, Banknote, BellRing, BookOpenText, Bot, CalendarCheck, CarFront, ChartNoAxesCombined, Coins, FileClock, FileText, IdCard, LifeBuoy, Megaphone, Scale, Settings2, ShieldCheck, TicketPercent, UsersRound, type LucideIcon } from "lucide-react";

export type OperationsScope = { role: "Admin" | "Staff"; label: string; icon: LucideIcon; topics: string[] };
export const OperationsContext = createContext<OperationsScope | null>(null);
export const useOperationsScope = () => useContext(OperationsContext);

// Values are i18n keys of the `operations` namespace; consumers translate them.
export function operationsDomain(path: string): Omit<OperationsScope, "role"> {
  if (path.includes("violations")) return { label: "scopes.trustSafety.label", icon: ShieldCheck, topics: ["scopes.trustSafety.topics.account", "scopes.trustSafety.topics.listings", "scopes.trustSafety.topics.bookings"] };
  if (path.includes("support-tickets")) return { label: "scopes.support.label", icon: LifeBuoy, topics: ["scopes.support.topics.requests", "scopes.support.topics.assignment", "scopes.support.topics.conversations"] };
  if (path.includes("disputes")) return { label: "scopes.disputes.label", icon: Scale, topics: ["scopes.disputes.topics.records", "scopes.disputes.topics.evidence", "scopes.disputes.topics.outcome"] };
  if (path.includes("reports")) return { label: "scopes.reports.label", icon: ChartNoAxesCombined, topics: ["scopes.reports.topics.period", "scopes.reports.topics.scope", "scopes.reports.topics.export"] };
  if (path.includes("bookings")) return { label: "scopes.bookings.label", icon: CalendarCheck, topics: ["scopes.bookings.topics.status", "scopes.bookings.topics.payments", "scopes.bookings.topics.handover"] };
  if (/withdrawals|wallets|finance/.test(path)) return { label: "scopes.finance.label", icon: Banknote, topics: ["scopes.finance.topics.transactions", "scopes.finance.topics.reconciliation", "scopes.finance.topics.history"] };
  if (path.includes("auth-activities")) return { label: "scopes.authActivities.label", icon: ShieldCheck, topics: ["scopes.authActivities.topics.signIns", "scopes.authActivities.topics.sessions", "scopes.authActivities.topics.history"] };
  if (path.includes("audit-logs")) return { label: "scopes.auditLogs.label", icon: FileClock, topics: ["scopes.auditLogs.topics.actor", "scopes.auditLogs.topics.changes", "scopes.auditLogs.topics.timestamps"] };
  if (path.includes("users")) return { label: "scopes.users.label", icon: UsersRound, topics: ["scopes.users.topics.details", "scopes.users.topics.roles", "scopes.users.topics.history"] };
  if (/driver-license-verifications|national-id-verifications/.test(path)) return { label: "scopes.identityVerification.label", icon: IdCard, topics: ["scopes.identityVerification.topics.profile", "scopes.identityVerification.topics.documents", "scopes.identityVerification.topics.outcome"] };
  if (/moderation|vehicle-documents|vehicle-listings/.test(path)) return { label: "scopes.vehicleModeration.label", icon: ShieldCheck, topics: ["scopes.vehicleModeration.topics.records", "scopes.vehicleModeration.topics.listings", "scopes.vehicleModeration.topics.history"] };
  if (/pricing|fee-rules|areas/.test(path)) return { label: "scopes.pricing.label", icon: Coins, topics: ["scopes.pricing.topics.eligibility", "scopes.pricing.topics.rules", "scopes.pricing.topics.effective"] };
  if (path.includes("promotions")) return { label: "scopes.promotions.label", icon: TicketPercent, topics: ["scopes.promotions.topics.conditions", "scopes.promotions.topics.budget", "scopes.promotions.topics.schedule"] };
  if (path.includes("banners")) return { label: "scopes.banners.label", icon: Megaphone, topics: ["scopes.banners.topics.images", "scopes.banners.topics.placement", "scopes.banners.topics.schedule"] };
  if (/broadcast|notification-logs|email-accounts/.test(path)) return { label: "scopes.notifications.label", icon: BellRing, topics: ["scopes.notifications.topics.content", "scopes.notifications.topics.recipients", "scopes.notifications.topics.history"] };
  if (path.includes("cms-pages")) return { label: "scopes.cms.label", icon: BookOpenText, topics: ["scopes.cms.topics.content", "scopes.cms.topics.visibility", "scopes.cms.topics.publishing"] };
  if (path.includes("ai-system")) return { label: "scopes.aiSystem.label", icon: Bot, topics: ["scopes.aiSystem.topics.configuration", "scopes.aiSystem.topics.data", "scopes.aiSystem.topics.activity"] };
  if (path.includes("system-config")) return { label: "scopes.systemConfig.label", icon: Settings2, topics: ["scopes.systemConfig.topics.parameters", "scopes.systemConfig.topics.values", "scopes.systemConfig.topics.save"] };
  if (/vehicles|vehicle-|variants|license-classes|posts/.test(path)) return { label: "scopes.vehicles.label", icon: CarFront, topics: ["scopes.vehicles.topics.details", "scopes.vehicles.topics.catalog", "scopes.vehicles.topics.listingStatus"] };
  if (path.includes("account")) return { label: "scopes.account.label", icon: IdCard, topics: ["scopes.account.topics.personal", "scopes.account.topics.security", "scopes.account.topics.sessions"] };
  if (path.includes("chat")) return { label: "scopes.chat.label", icon: FileText, topics: ["scopes.chat.topics.conversations", "scopes.chat.topics.content", "scopes.chat.topics.context"] };
  return { label: "scopes.default.label", icon: Activity, topics: ["scopes.default.topics.overview", "scopes.default.topics.pending", "scopes.default.topics.recent"] };
}
