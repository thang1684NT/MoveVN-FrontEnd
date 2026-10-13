export type SlaState = "Met" | "Late" | "Pending" | "DueSoon" | "Overdue" | "Unanswered";
export interface SlaPolicy {
  priority: string; enabled: boolean; responseMinutes: number; resolutionMinutes: number;
  warningMinutes: number; activatedAt: string; updatedAt: string; updatedBy: number | null; version: string;
}
export interface SlaCycle {
  id: string; number: number; priority: string; startedAt: string; responseDueAt: string;
  resolutionDueAt: string; firstResponseAt: string | null; resolvedAt: string | null;
  responseState: SlaState; resolutionState: SlaState; responseMinutes: number | null; resolutionMinutes: number | null;
}
export interface SupportFeedback { id: string; cycleNumber: number; rating: number; comment: string; createdAt: string }
export interface TicketQuality {
  ticketId: number; generatedAt: string; tracked: boolean; canRate: boolean; cycles: SlaCycle[]; feedback: SupportFeedback[];
}
export interface QualityQueueItem {
  ticketId: number; ticketNumber: string; subject: string; customerName: string; status: string;
  staffId: number | null; staffName: string | null; sla: SlaCycle;
}
export interface QualityQuery {
  page?: number; pageSize?: number; keyword?: string; priority?: string; state?: string;
  staffId?: number; unassigned?: boolean; fromDate?: string; toDate?: string;
}
export interface QualitySummary {
  cycles: number; open: number; dueSoon: number; overdue: number; untrackedTickets: number;
  responses: number; resolutions: number; averageResponseMinutes: number | null;
  averageResolutionMinutes: number | null; responseMetPercent: number | null; resolutionMetPercent: number | null;
  ratings: number; averageRating: number | null;
}
export interface StaffQualityMetric {
  id: number; name: string; assignedOpen: number; responses: number; resolutions: number;
  averageResponseMinutes: number | null; averageResolutionMinutes: number | null;
  responseMetPercent: number | null; resolutionMetPercent: number | null; ratings: number; averageRating: number | null;
}
export interface QualityReport {
  generatedAt: string; fromDate: string; toDate: string; summary: QualitySummary;
  staff: StaffQualityMetric[]; trend: { date: string; started: number; resolved: number; lateResolved: number }[];
}
export interface QualityPage<T> { items: T[]; page: number; pageSize: number; totalCount: number }
export interface StaffOption { id: number; name: string }
