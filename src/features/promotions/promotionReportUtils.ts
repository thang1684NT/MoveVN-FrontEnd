import type { Promotion } from "./types";
import type { ProgramStatus, PromotionReportMetrics } from "./types/reports";

export function promotionStatus(item: Promotion, now = Date.now()): Exclude<ProgramStatus, ""> {
  if (item.approvalStatus === "Rejected") return "rejected";
  if (item.approvalStatus !== "Approved") return "pending";
  if (item.endAt && Date.parse(item.endAt) < now) return "ended";
  if (!item.isActive) return "paused";
  if (item.usageCount >= item.maxUsageCount) return "full";
  return Date.parse(item.startAt) > now ? "upcoming" : "active";
}
export function promotionScope(item: Promotion) {
  if (item.ownerId != null) return "OwnerSpecific";
  return item.scope ?? (item.whoBears === "Owner" ? "GlobalOwnerCampaign" : item.whoBears === "Shared" ? "GlobalSharedCampaign" : "System");
}
export const isGlobalPromotion = (item: Promotion) => ["GlobalOwnerCampaign", "GlobalSharedCampaign"].includes(promotionScope(item));
export const canAdminReview = (item: Promotion, userId?: number) => userId != null && (
  (item.approvalStatus === "Pending" && item.createdByRole === "Owner") ||
  (item.approvalStatus === "PendingAdmin" && item.createdByUserId !== userId)
);
export function vietnamDate(date = new Date()) {
  return new Date(date.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
export function reportPeriod(days: number, now = new Date()) {
  const to = vietnamDate(now);
  const from = new Date(`${to}T00:00:00Z`);
  from.setUTCDate(from.getUTCDate() - days + 1);
  return { from: from.toISOString().slice(0, 10), to };
}
export const emptyMetrics = (): PromotionReportMetrics => ({ total: 0, held: 0, completed: 0, released: 0, other: 0, discount: 0, systemShare: 0, ownerShare: 0 });
export function sumMetrics(items: PromotionReportMetrics[]): PromotionReportMetrics {
  return items.reduce((sum, item) => {
    (Object.keys(sum) as (keyof PromotionReportMetrics)[]).forEach((key) => { sum[key] += item[key]; });
    return sum;
  }, emptyMetrics());
}
export function promotionCsv(rows: (string | number | null | undefined)[][]) {
  return "\ufeff" + rows.map((row) => row.map((cell) => {
    // Keep untrusted names/codes as text when opened by spreadsheet software.
    const value = String(cell ?? "");
    const safe = typeof cell === "string" && /^[\s]*[=+@\-\t\r]/.test(value) ? `'${value}` : value;
    return `"${safe.replace(/"/g, '""')}"`;
  }).join(",")).join("\r\n");
}
export function downloadPromotionCsv(filename: string, rows: (string | number | null | undefined)[][]) {
  const url = URL.createObjectURL(new Blob([promotionCsv(rows)], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url; link.download = filename; document.body.appendChild(link); link.click(); link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
