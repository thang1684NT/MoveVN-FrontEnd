export type GpsLiveState = "live" | "stale" | "ended" | "none";

/** Trạng thái chia sẻ vị trí do khách thuê chủ động bật/tắt. */
export type GpsSharingState = "sharing" | "paused" | "declined" | "notShared" | "ended";

export type GpsLivePositionResponse = {
  bookingId: number;
  state: GpsLiveState;
  sharingState: GpsSharingState;
  latitude: number | null;
  longitude: number | null;
  speedKmh?: number | null;
  heading?: number | null;
  isMock?: boolean;
  status?: string;
  lastUpdatedAt: string | null;
  trackingActive: boolean;
};

export type GpsRoutePointResponse = {
  timestamp: string;
  latitude: number;
  longitude: number;
  speedKmh?: number | null;
  status?: string;
};

export type GpsTrackingSessionResponse = {
  id: number;
  bookingId: number;
  vehicleId: number;
  consentGiven: boolean;
  startedAt: string;
  endedAt: string | null;
  endReason?: string | null;
  state: "Active" | "Stale" | "Ended" | string;
  sharingState: GpsSharingState;
  lastSeenAt: string | null;
  signalLostCount: number;
  trackingActive: boolean;
};

export type GpsSharingConsentResponse = {
  bookingId: number;
  consentGiven: boolean;
  sharingState: GpsSharingState;
  updatedAt: string;
};

/** Một xe đang cho thuê trong bản đồ tổng hợp của chủ xe. */
export type OwnerTrackingVehicleResponse = {
  bookingId: number;
  bookingCode: string;
  vehicleId: number;
  licensePlate?: string | null;
  bookingStatus: string;
  sharingState: GpsSharingState;
  state: GpsLiveState;
  latitude: number | null;
  longitude: number | null;
  speedKmh?: number | null;
  heading?: number | null;
  isMock?: boolean;
  lastUpdatedAt: string | null;
  trackingActive: boolean;
};

export type OwnerTrackingOverviewResponse = {
  items: OwnerTrackingVehicleResponse[];
  serverTimestamp: string;
};

export type RequestGpsEnableResponse = {
  bookingId: number;
  requested: boolean;
  requestedAt: string;
};

export type GpsLocationUpdatedPayload = {
  bookingId: number;
  latitude: number;
  longitude: number;
  speedKmh?: number | null;
  accuracyMeters?: number | null;
  heading?: number | null;
  isMock?: boolean;
  status?: string;
  serverTimestamp: string;
};

export type GpsStatusChangedPayload = {
  bookingId: number;
  status: "lost" | "restored" | "ended" | "gpsEnableRequested" | string;
  serverTimestamp: string;
};

export type GpsPosition = {
  latitude: number;
  longitude: number;
  speedKmh?: number | null;
  heading?: number | null;
  isMock?: boolean;
  status?: string;
  lastUpdatedAt: string;
};

export type GpsConnectionStatus = "offline" | "connecting" | "connected";

export type GpsLatLngPoint = { latitude: number; longitude: number };

/** Một đoạn liền mạch; giữa hai đoạn là gap mất tín hiệu — không nối thẳng. */
export type GpsPathSegment = {
  /** true nếu đoạn này dùng geometry bám phố từ map matcher. */
  matched: boolean;
  points: GpsLatLngPoint[];
};

export type GpsRoadPathResponse = {
  bookingId: number;
  /** true nếu đã map matching theo đường phố (OSRM) được ít nhất một đoạn. */
  matched: boolean;
  /** Toàn bộ điểm nối liền (tương thích client cũ); client mới dùng segments. */
  path: GpsLatLngPoint[];
  segments?: GpsPathSegment[];
};

export type GpsTripSummaryResponse = {
  bookingId: number;
  distanceKm: number;
  maxSpeedKmh: number;
  avgSpeedKmh: number;
  pointCount: number;
  signalLostCount: number;
  startedAt: string | null;
  endedAt: string | null;
  /** true: đọc từ TripSummaries; false: tính tạm từ log Mongo (chuyến chưa kết thúc). */
  persisted: boolean;
};

export type GpsPointStatus = "ok" | "gps_off" | "no_network";

export type GpsPointRequest = {
  latitude: number;
  longitude: number;
  speedKmh?: number | null;
  accuracyMeters?: number | null;
  heading?: number | null;
  isMock?: boolean;
  status?: GpsPointStatus;
  clientTimestamp?: string;
};

export type GpsPointsAcceptedResponse = {
  bookingId: number;
  sessionId: number;
  acceptedCount: number;
  trackingActive: boolean;
};
