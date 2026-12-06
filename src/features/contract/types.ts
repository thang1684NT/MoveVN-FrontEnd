export interface ContractItem {
  id: number;
  bookingId: number;
  contractNumber: string;
  version: string;
  status: string;
  sentAt?: string;
  ownerId: number;
  ownerSignStatus: string;
  ownerSignedAt?: string;
  customerId: number;
  customerSignStatus: string;
  customerSignedAt?: string;
  signMethod: string;
  createdBy?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ContractPartyInfo {
  userId: number;
  fullName: string;
  phone?: string;
  email?: string;
  nationalId?: string;
  nationalIdMasked?: string;
  address?: string;
  driverLicenseClass?: string;
  driverLicenseNumber?: string;
}

export interface ContractVehicleInfo {
  vehicleId: number;
  brand: string;
  model: string;
  variant?: string;
  vehicleType: string;
  licensePlate: string;
  year: number;
  address: string;
  pricePerDay: number;
}

export interface ContractScheduleInfo {
  startDate: string;
  endDate: string;
  totalDays: number;
  pickupAddress: string;
  returnAddress: string;
  customerNote?: string;
}

export interface ContractMoneyInfo {
  basePrice: number;
  platformFee: number;
  promotionDiscount: number;
  depositAmount: number;
  securityDepositAmount: number;
  totalAmount: number;
  currency: string;
}

export interface ContractSurchargeTerm {
  displayDescription?: string;
  policySource?: string;
  feeType: string;
  name: string;
  description?: string;
  calculationMethod: string;
  unitPrice: number;
  includedKm?: number;
  allowanceScope?: string;
  lateGraceHours?: number;
  lateDayThresholdHours?: number;
  lateDailyRate?: number;
  maxAmount?: number;
}

export interface ContractPricingDay {
  rentalDate: string;
  basePrice: number;
  demandRate: number;
  totalAdjustment: number;
  finalDailyPrice: number;
}

export interface ContractSnapshot {
  contractNumber: string;
  version: string;
  signMethod: string;
  bookingCode: string;
  createdAt: string;
  owner: ContractPartyInfo;
  customer: ContractPartyInfo;
  vehicle: ContractVehicleInfo;
  schedule: ContractScheduleInfo;
  money: ContractMoneyInfo;
  surchargeTerms: ContractSurchargeTerm[];
  pricingDetails: ContractPricingDay[];
}

export interface ContractContent {
  id: number;
  bookingId: number;
  contractNumber: string;
  version: string;
  verificationCode?: string;
  status: string;
  signMethod: string;
  ownerId: number;
  ownerSignStatus: string;
  ownerSignedAt?: string;
  customerId: number;
  customerSignStatus: string;
  customerSignedAt?: string;
  createdBy?: number;
  createdAt: string;
  sentAt?: string;
  data?: ContractSnapshot;
}
