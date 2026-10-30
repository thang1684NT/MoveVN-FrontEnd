import { create } from "zustand";
import type {
  GpsConnectionStatus,
  GpsLiveState,
  GpsLocationUpdatedPayload,
  GpsPosition,
  GpsStatusChangedPayload,
} from "./types";

type TrackingState = {
  userId: number | null;
  connectionStatus: GpsConnectionStatus;
  /** Vị trí mới nhất theo bookingId (từ SignalR hoặc REST lần cuối). */
  positions: Record<number, GpsPosition>;
  /** Trạng thái tracking theo bookingId: live | stale | ended | none. */
  statuses: Record<number, GpsLiveState>;

  activate: (userId: number | null) => void;
  setConnectionStatus: (status: GpsConnectionStatus) => void;
  applyPosition: (payload: GpsLocationUpdatedPayload) => void;
  applyStatus: (payload: GpsStatusChangedPayload) => void;
  setPosition: (bookingId: number, position: GpsPosition) => void;
  setStatus: (bookingId: number, state: GpsLiveState) => void;
};

export const useTrackingStore = create<TrackingState>((set) => ({
  userId: null,
  connectionStatus: "offline",
  positions: {},
  statuses: {},

  activate: (userId) => set((state) => (state.userId === userId ? state : ({ ...state, userId, positions: {}, statuses: {} }))),
  setConnectionStatus: (connectionStatus) => set({ connectionStatus }),
  applyPosition: (payload) => set((state) => ({
    positions: {
      ...state.positions,
      [payload.bookingId]: {
        latitude: payload.latitude,
        longitude: payload.longitude,
        speedKmh: payload.speedKmh,
        heading: payload.heading,
        isMock: payload.isMock,
        status: payload.status,
        lastUpdatedAt: payload.serverTimestamp,
      },
    },
    statuses: { ...state.statuses, [payload.bookingId]: "live" },
  })),
  applyStatus: (payload) => set((state) => ({
    statuses: { ...state.statuses, [payload.bookingId]: mapStatus(payload.status) },
  })),
  setPosition: (bookingId, position) => set((state) => ({ positions: { ...state.positions, [bookingId]: position } })),
  setStatus: (bookingId, stateValue) => set((state) => ({ statuses: { ...state.statuses, [bookingId]: stateValue } })),
}));

function mapStatus(status: string): GpsLiveState {
  if (status === "lost") return "stale";
  if (status === "ended") return "ended";
  if (status === "restored") return "live";
  return "none";
}
