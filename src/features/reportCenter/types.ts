import type { ReportGranularity, ReportPage, VehicleScopeFilters } from "@/features/reporting/types";

export type ReportKindId = "overview" | "bookings" | "vehicles" | "users" | "operations";
export type ReportRangeMode = "custom" | "last7days" | "last30days" | "previousWeek" | "previousMonth";
export type ReportDefinition = VehicleScopeFilters & {
  kind: ReportKindId; rangeMode: ReportRangeMode; fromDate?: string | null; toDate?: string | null;
  granularity: ReportGranularity; keyword?: string | null; status?: string | null; onlyWithoutBookings: boolean; columns: string[];
};
export type ReportColumn = { id: string; label: string };
export type ReportKind = { id: ReportKindId; label: string; columns: ReportColumn[] };
export type ReportCatalog = { kinds: ReportKind[]; maxRows: number; retentionDays: number; timeZone: string };
export type ReportTemplate = { id: string; name: string; definition: ReportDefinition; createdAt: string; updatedAt: string };
export type ReportForm = { name: string; definition: ReportDefinition };
export type ReportJobStatus = "Pending" | "Processing" | "Completed" | "Failed" | "Cancelled";
export type ReportJob = ReportForm & {
  id: string; kind: ReportKindId; status: ReportJobStatus; fromDate: string; toDate: string; scheduleId?: string | null; scheduledFor?: string | null;
  attempts: number; rowCount?: number | null; fileName?: string | null; fileSize?: number | null; error?: string | null;
  createdAt: string; startedAt?: string | null; completedAt?: string | null; expiresAt?: string | null; canDownload: boolean;
};
export type ReportJobs = ReportPage<ReportJob>;
export type ScheduleForm = { name: string; templateId: string; frequency: "weekly" | "monthly"; day: number; hour: number; enabled: boolean };
export type ReportSchedule = ScheduleForm & { id: string; templateName: string; nextRunAt: string; lastRunAt?: string | null };
