import type { UserRole } from "@/features/auth/types";
import type { BookingResponse } from "@/features/booking/types";
import type { VehicleSurchargePolicy } from "@/features/vehicles/types";

export type AdminUserListItem = {
  userId: number;
  fullName: string;
  email: string;
  phone?: string | null;
  avatarUrl?: string | null;
  authProvider?: string | null;
  status: string;
  isOnline: boolean;
  lastSeenAt: string | null;
  createdAt: string;
  roles: UserRole[];
};

export type AdminUserDetail = {
  userId: number;
  fullName: string;
  email: string;
  phone?: string | null;
  avatarUrl?: string | null;
  status: string;
  isEmailVerified: boolean;
  isOnline: boolean;
  lastSeenAt: string | null;
  createdAt: string;
  updatedAt: string;
  roles: UserRole[];
  totalBookingCount: number;
  bookingCountAsCustomer: number;
  bookingCountAsOwner: number;
  ratingCountReceived: number;
  ratingCountWritten: number;
  averageRatingReceived?: number | null;
  customerProfile?: {
    dateOfBirth?: string | null;
    address?: string | null;
    nationalIdMasked?: string | null;
    nationalIdVerified: boolean;
    driverLicenseVerified: boolean;
    preferredVehicleType?: string | null;
  } | null;
  ownerProfile?: {
    tier: string;
    commissionRate: number;
    totalTrips: number;
    averageRating?: number | null;
    isVerified: boolean;
    verifiedAt?: string | null;
    bankName?: string | null;
    bankAccountHolderName?: string | null;
  } | null;
  staffProfile?: {
    employeeCode: string;
    department?: string | null;
  } | null;
  verificationHistory: {
    id: number;
    type: string;
    status: string;
    confidence?: number | null;
    rejectionReason?: string | null;
    createdAt: string;
    reviewedAt?: string | null;
  }[];
};

export type AdminUserListParams = {
  keyword?: string;
  sortBy?: string;
  role?: string;
  status?: string;
  isOnline?: boolean;
  page?: number;
  pageSize?: number;
};

export type AdminUserStatisticsParams = {
  fromDate: string;
  toDate: string;
  granularity: "day" | "week" | "month";
  role?: "Customer" | "Owner" | "Staff" | "Admin";
};

export type AdminUserStatistics = {
  fromDate: string;
  toDate: string;
  granularity: "day" | "week" | "month";
  role: string | null;
  totalUsers: number;
  newUsers: number;
  onlineUsers: number;
  activeUsers: number | null;
  activityCoverageFrom: string | null;
  trend: { period: string; newUsers: number; activeUsers: number | null }[];
};

export type AdminUpdateUserRequest = {
  fullName: string;
  phone?: string | null;
  avatarUrl?: string | null;
};

export type UpdateUserRoleRequest = {
  role: string;
  assigned: boolean;
};

export type UpdateUserStatusRequest = {
  status: string;
};

export type AdminLoginSession = {
  sessionId: string;
  deviceType?: string | null;
  ipAddress?: string | null;
  signedInAt: string;
  expiresAt: string;
  isActive: boolean;
};

export type CreateStaffRequest = {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  employeeCode: string;
  department?: string | null;
};

export type CreateCustomerRequest = {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
};

export type CreateOwnerRequest = {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
  useOcr: boolean;
  nationalId: string;
  dateOfBirth?: string | null;
  address?: string | null;
  nationalIdFrontImage: File;
  driverLicenseNumber: string;
  driverLicenseClass: string;
  driverLicenseVehicleType: "Car" | "Motorbike";
  driverLicenseFrontImage: File;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolderName: string;
};

export type OwnerOcrPreview = {
  nationalId?: {
    success: boolean;
    nationalId?: string | null;
    fullName?: string | null;
    dateOfBirth?: string | null;
    address?: string | null;
    confidence?: number | null;
    recommendation?: string | null;
    flags: string[];
  } | null;
  driverLicense?: {
    success: boolean;
    fullName?: string | null;
    driverLicenseNumber?: string | null;
    licenseClass?: string | null;
    confidence?: number | null;
    recommendation?: string | null;
    flags: string[];
  } | null;
};

export type PagedResult<T> = {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export type UserManagementAuditLogItem = {
  id?: string;
  actorName: string;
  actorRole: string;
  action: string;
  oldValue: string | null;
  newValue: string | null;
  ipAddress: string | null;
  timestamp: string;
};

export type AdminPostStatsResponse = {
  totalVehicles: number;
  pendingListings: number;
  approvedListings: number;
  rejectedListings: number;
  hiddenListings: number;
  totalOwners: number;
  addedInPeriod: number;
  vehicleTypeChart: { label: string; value: number }[];
  vehicleTypes: { vehicleType: string; total: number; addedInPeriod: number; pending: number; approved: number }[];
  monthlyPostStats: { month: string; count: number }[];
  monthlyPostTypes: { month: string; vehicleType: string; count: number }[];
  recentPosts: AdminPostRecentItem[];
};

export type AdminPostRecentItem = {
  id: number;
  ownerName: string;
  vehicleType: string;
  brandName: string;
  modelName: string;
  licensePlate: string;
  pricePerDay: number;
  status: string;
  createdAt: string;
};

export type AdminOwnerListItem = {
  userId: number;
  fullName: string;
  email: string | null;
  phone: string | null;
  avatarUrl: string | null;
  isVerified: boolean;
  totalVehicles: number;
  carCount: number;
  motorbikeCount: number;
};

export type AdminOwnerVehicleListItem = {
  id: number;
  ownerFullName: string;
  vehicleType: string;
  brandName: string;
  modelName: string;
  variantName: string;
  year: number;
  licensePlate: string;
  pricePerDay: number;
  status: string;
  featuredImage: string | null;
  createdAt: string;
};

export type CreateAdminVehicleRequest = {
  ownerId: number;
  brandId: number;
  modelId: number;
  variantId?: number | null;
  vehicleType: string;
  year: number;
  licensePlate: string;
  odometerKm?: number | null;
  engineNumber?: string | null;
  chassisNumber?: string | null;
  description?: string | null;
  descriptionEn?: string | null;
  address: string;
  areaId?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  pricePerDay: number;
  depositPercent: number;
  deliveryFreeRadiusKm?: number | null;
  deliveryFeePerKm?: number | null;
  deliveryMaxRadiusKm?: number | null;

  securityRequiresDeposit: boolean;
  securityDepositAmount: number;
  pricingMode?: string | null;
  fixedPricePerDay?: number | null;
  autoMinPrice?: number | null;
  autoMaxPrice?: number | null;
  featureIds: number[];
  imageUrls: string[];
  featuredImageIndex?: number | null;
  documentFileUrl?: string | null;
  useOcr?: boolean;
  surchargePolicies?: VehicleSurchargePolicy[];
};

export type AdminVehicleOcrPreviewResponse = {
  success: boolean;
  licensePlate?: string | null;
  brand?: string | null;
  model?: string | null;
  engineNumber?: string | null;
  chassisNumber?: string | null;
  confidence?: number | null;
  recommendation?: string | null;
  flags: string[];
  message?: string | null;
};

export type UpdateAdminVehicleRequest = {
  brandId: number;
  modelId: number;
  variantId?: number | null;
  vehicleType: string;
  year: number;
  licensePlate: string;
  odometerKm?: number | null;
  engineNumber?: string | null;
  chassisNumber?: string | null;
  description?: string | null;
  descriptionEn?: string | null;
  address: string;
  areaId?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  pricePerDay: number;
  depositPercent: number;
  deliveryFreeRadiusKm?: number | null;
  deliveryFeePerKm?: number | null;
  deliveryMaxRadiusKm?: number | null;

  securityRequiresDeposit: boolean;
  securityDepositAmount: number;
  pricingMode?: string | null;
  fixedPricePerDay?: number | null;
  autoMinPrice?: number | null;
  autoMaxPrice?: number | null;
  featureIds: number[];
  imageUrls: string[];
  featuredImageIndex: number;
  documentFileUrl?: string | null;
  useOcr: boolean;
  surchargePolicies?: VehicleSurchargePolicy[];
};

export type AdminUserRatingItem = {
  id: number;
  bookingId: number;
  bookingCode: string;
  reviewerId: number;
  reviewerName: string;
  reviewerAvatar?: string | null;
  revieweeId: number;
  revieweeName?: string | null;
  vehicleId?: number | null;
  vehicleName?: string | null;
  rating: number;
  cleanlinessScore?: number | null;
  accuracyScore?: number | null;
  supportScore?: number | null;
  comment?: string | null;
  isPublic: boolean;
  reviewerRole: string;
  revieweeRole: string;
  createdAt: string;
};

export type AdminUserRatings = {
  userId: number;
  userFullName: string;
  userEmail: string;
  totalReceived: number;
  totalWritten: number;
  averageReceivedRating?: number | null;
  averageWrittenRating?: number | null;
  receivedAsOwner: AdminUserRatingItem[];
  receivedAsCustomer: AdminUserRatingItem[];
  writtenAsOwner: AdminUserRatingItem[];
  writtenAsCustomer: AdminUserRatingItem[];
};

export type AdminUserBookingSummary = {
  total: number;
  asCustomer: number;
  asOwner: number;
  completed: number;
  cancelled: number;
  totalAmount: number;
};

export type AdminUserBookings = {
  userId: number;
  userFullName: string;
  userEmail: string;
  summary: AdminUserBookingSummary;
  items: BookingResponse[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export type AdminUserBookingsParams = {
  role?: "all" | "customer" | "owner";
  status?: string;
  keyword?: string;
  fromDate?: string;
  toDate?: string;
  page?: number;
  pageSize?: number;
};
