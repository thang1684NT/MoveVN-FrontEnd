import type { Promotion, PromotionUsage } from ".";

export type ProgramStatus = "" | "active" | "upcoming" | "pending" | "paused" | "ended" | "full" | "rejected";
export type UsageCategory = "Completed" | "Held" | "Released" | "Other";
export interface PromotionPage<T> { items: T[]; total: number; page: number; pageSize: number }
export interface PromotionManagementFilter {
  keyword?: string; funding?: string; scope?: string; status?: ProgramStatus; page?: number; pageSize?: number;
}
export interface PromotionManagementResponse {
  programs: PromotionPage<Promotion>;
  summary: { total: number; active: number; upcoming: number; pending: number; nearLimit: number };
}
export interface PromotionReportFilter { from?: string; to?: string; funding?: string; scope?: string; vehicleType?: string }
export interface PromotionReportMetrics {
  total: number; completed: number; held: number; released: number; other: number;
  discount: number; systemShare: number; ownerShare: number;
}
export interface PromotionReportCampaign {
  id: number; code: string; name: string; funding: string; scope: string; discountType: string;
  vehicleType: string; metrics: PromotionReportMetrics;
}
export interface PromotionReportResponse {
  from: string; to: string; granularity: "Day" | "Month"; timeZone: string; generatedAt: string;
  summary: PromotionReportMetrics;
  trend: { period: string; metrics: PromotionReportMetrics }[];
  campaigns: PromotionReportCampaign[];
  bookingStatuses: { status: string; count: number }[];
}
export interface PromotionReportUsage extends PromotionUsage {
  bookingStatus: string; category: UsageCategory; ownerId?: number | null; ownerName?: string | null;
}
export interface PromotionReportOwner {
  ownerId: number; ownerName: string; status: "Pending" | "Accepted" | "Rejected" | "Withdrawn";
  acceptedAt?: string | null; updatedAt?: string | null; metrics: PromotionReportMetrics;
}
