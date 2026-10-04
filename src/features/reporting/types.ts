export type ReportGranularity = "day" | "week" | "month";
export type ReportFilters = { fromDate: string; toDate: string; granularity: ReportGranularity };
export type ReportMetrics = {
  bookingsCreated: number; completedBookings: number; cancelledBookings: number; rejectedBookings: number;
  completionEvents: number; bookingValue: number; recordedRevenue: number; revenueTransactions: number;
  newUsers: number; newVehicles: number; ticketsCreated: number; ticketsResolved: number;
  averageResolutionHours: number | null; disputesCreated: number; disputesResolved: number;
  completionRate: number; cancellationRate: number;
};
export type ReportBreakdown = { key: string; count: number };
export type ReportTrendPoint = {
  period: string; label: string; bookingsCreated: number; completionEvents: number;
  recordedRevenue: number; newUsers: number; newVehicles: number; ticketsCreated: number;
};
export type StatisticalReport = {
  period: ReportFilters & { days: number }; comparisonPeriod: ReportFilters & { days: number };
  generatedAt: string; timeZone: string; summary: ReportMetrics; previousSummary: ReportMetrics;
  snapshot: {
    totalUsers: number; activeUsers: number; totalVehicles: number; approvedVehicles: number; pendingVehicles: number;
    pendingBookings: number; activeBookings: number; openTickets: number; unassignedTickets: number;
    urgentTickets: number; openDisputes: number;
  };
  trend: ReportTrendPoint[]; bookingStatuses: ReportBreakdown[]; vehicleTypes: ReportBreakdown[];
  ticketStatuses: ReportBreakdown[]; ticketCategories: ReportBreakdown[]; ticketPriorities: ReportBreakdown[];
  disputeStatuses: ReportBreakdown[];
  topVehicles: { vehicleId: number; vehicleName: string; vehicleType: string; bookingsCreated: number; completedBookings: number; completedBookingValue: number }[];
  staffPerformance: { staffId: number; staffName: string; assignedTickets: number; openTickets: number; resolvedInPeriod: number; averageResolutionHours: number | null }[];
};
