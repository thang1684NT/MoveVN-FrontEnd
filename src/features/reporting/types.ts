export type ReportGranularity = "day" | "week" | "month";
export type ReportFilters = { fromDate: string; toDate: string; granularity: ReportGranularity };
export type ReportPage<T> = { items: T[]; totalCount: number; page: number; pageSize: number };
export type VehicleScopeFilters = { vehicleType?: string; brandId?: number | null; modelId?: number | null; city?: string };
export type VehicleScopeOptions = {
  vehicleTypes: string[];
  brands: { id: number; name: string; vehicleType: string }[];
  models: { id: number; brandId: number; name: string }[];
  cities: string[];
};
export type ExplorerQuery = ReportFilters & VehicleScopeFilters & { page: number; pageSize: number; keyword?: string; status?: string; onlyWithoutBookings?: boolean };
export type BookingFinancialAmounts = {
  bookingValue: number; depositRequired: number; directPaymentPlanned: number; securityDeposit: number;
  platformFeePlanned: number; deliveryFee: number; promotionDiscount: number;
  onlineCollected: number; onlineRefunded: number; onlineNet: number; escrowHeld: number;
  platformFeeRecorded: number; ownerWalletNet: number; sponsorSubsidy: number;
  surcharges: number; surchargesPaid: number; surchargesOutstanding: number;
};
export type BookingReportRow = {
  id: number; bookingCode: string; vehicleId: number; vehicleName: string; customerName: string; ownerName: string;
  status: string; createdAt: string; startDate: string; endDate: string; totalAmount: number;
  financials?: BookingFinancialAmounts;
};
export type BookingExplorerReport = {
  financials?: BookingFinancialAmounts;
  summary: { totalCreated: number; statusesInPeriod: { status: string; count: number; percentage: number }[] };
  history: ReportPage<BookingReportRow>;
};
export type VehicleUsageRow = { vehicleId: number; vehicleName: string; licensePlate: string; vehicleType: string; status: string; bookings: number; bookedDays: number };
export type VehicleUsageSummary = {
  key: string; name: string; vehicleCount: number; vehiclesWithBookings: number;
  bookings: number; bookedDays: number; bookingValue: number;
  brandName?: string; modelName?: string;
};
export type VehicleExplorerReport = {
  totalVehicles: number; vehiclesWithBookings: number; vehiclesWithoutBookings: number;
  daily: { date: string; vehiclesWithBookings: number; bookings: number }[];
  vehicles: ReportPage<VehicleUsageRow>;
  brands: VehicleUsageSummary[];
  models: VehicleUsageSummary[];
  variants: VehicleUsageSummary[];
  types: VehicleUsageSummary[];
  filterOptions?: VehicleScopeOptions;
};
export type UserExplorerReport = {
  newAccounts: number; newAccountTrend: { period: string; newAccounts: number }[];
  accounts: ReportPage<{ userId: number; fullName: string; status: string; createdAt: string; roles: string[] }>;
  activity: { available: boolean; totalEvents: number | null; activeUsers: number | null;
    trend: { period: string; events: number; activeUsers: number }[]; eventTypes: { event: string; count: number }[] };
};
export type OtpPurposeReport = { purpose: string; created: number; used: number; unused: number; failedAttempts: number; successfulInPeriod: number };
export type VerificationExplorerReport = {
  snapshotAt: string;
  otp: { created: number; used: number; unused: number; failedAttempts: number; successfulInPeriod: number;
    usedWithoutTimestamp: number; purposes: OtpPurposeReport[] };
  nationalId: { submitted: number; applicants: number; verifiedInPeriod: number; verifiedWithoutTimestamp: number;
    statuses: { status: string; count: number; percentage: number }[] };
};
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
  bookingFinancials?: BookingFinancialAmounts;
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
