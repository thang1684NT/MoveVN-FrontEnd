import { create } from "zustand";
import type {
  GpsConnectionStatus,
  GpsLiveState,
  GpsLocationUpdatedPayload,
  GpsPosition,
  GpsSharingState,
  GpsStatusChangedPayload,
} from "./types";

type TrackingState = {
  userId: number | null;
  connectionStatus: GpsConnectionStatus;
  /** Vị trí mới nhất theo bookingId (từ SignalR hoặc REST lần cuối). */
  positions: Record<number, GpsPosition>;
  /** Trạng thái tracking theo bookingId: live | stale | ended | none. */
  statuses: Record<number, GpsLiveState>;
  /** Trạng thái chia sẻ theo bookingId: sharing | paused | declined | notShared | ended. */
  sharingStates: Record<number, GpsSharingState>;

  activate: (userId: number | null) => void;
  setConnectionStatus: (status: GpsConnectionStatus) => void;
  applyPosition: (payload: GpsLocationUpdatedPayload) => void;
  applyStatus: (payload: GpsStatusChangedPayload) => void;
  setPosition: (bookingId: number, position: GpsPosition) => void;
  setStatus: (bookingId: number, state: GpsLiveState) => void;
  setSharingState: (bookingId: number, state: GpsSharingState) => void;
};

export const useTrackingStore = create<TrackingState>((set) => ({
  userId: null,
  connectionStatus: "offline",
  positions: {},
  statuses: {},
  sharingStates: {},

  activate: (userId) => set((state) => (state.userId === userId ? state : ({
    ...state,
    userId,
    positions: {},
    statuses: {},
    sharingStates: {},
  }))),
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
    sharingStates: { ...state.sharingStates, [payload.bookingId]: "sharing" },
  })),
  applyStatus: (payload) => set((state) => {
    // Chỉ sự kiện tracking mới đổi status; sự kiện chia sẻ chỉ đổi sharingState
    // để không biến "khách dừng chia sẻ" thành "mất tín hiệu".
    if (payload.status === "sharingStopped") {
      return { sharingStates: { ...state.sharingStates, [payload.bookingId]: "paused" } };
    }
    if (payload.status === "sharingStarted") {
      return { sharingStates: { ...state.sharingStates, [payload.bookingId]: "sharing" } };
    }
    if (payload.status === "ended") {
      return {
        statuses: { ...state.statuses, [payload.bookingId]: "ended" },
        sharingStates: { ...state.sharingStates, [payload.bookingId]: "ended" },
      };
    }
    if (payload.status === "lost" || payload.status === "restored") {
      return {
        statuses: { ...state.statuses, [payload.bookingId]: mapStatus(payload.status) },
        sharingStates: { ...state.sharingStates, [payload.bookingId]: "sharing" },
      };
    }
    return state;
  }),
  setPosition: (bookingId, position) => set((state) => ({ positions: { ...state.positions, [bookingId]: position } })),
  setStatus: (bookingId, stateValue) => set((state) => ({ statuses: { ...state.statuses, [bookingId]: stateValue } })),
  setSharingState: (bookingId, stateValue) => set((state) => ({ sharingStates: { ...state.sharingStates, [bookingId]: stateValue } })),
}));

function mapStatus(status: string): GpsLiveState {
  if (status === "lost") return "stale";
  if (status === "ended") return "ended";
  if (status === "restored") return "live";
  return "none";
}
