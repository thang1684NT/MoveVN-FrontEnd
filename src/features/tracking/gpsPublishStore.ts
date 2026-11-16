import { create } from "zustand";
import type { GpsSharingState } from "./types";

/** Trạng thái chia sẻ trên thiết bị khách: idle = chưa quyết định (cần hỏi). */
export type GpsPublishSharingState = GpsSharingState | "idle";

type GpsPublishState = {
  userId: number | null;
  /** Booking khách thuê đang đi mà web đang chia sẻ vị trí (null = dừng gửi). */
  activePublishBookingId: number | null;
  /** Trạng thái chia sẻ của booking đang hoạt động (điều khiển publisher + banner). */
  sharingState: GpsPublishSharingState;
  publishError: string | null;
  permissionStatus: "undetermined" | "granted" | "denied";
  /** Lần cuối gửi điểm GPS thành công (epoch ms) — cho chỉ báo "đang chia sẻ vị trí". */
  lastPublishedAt: number | null;

  /** Reset khi đổi tài khoản đăng nhập (như mobile gpsStore.activate). */
  activate: (userId: number | null) => void;
  setActivePublishBooking: (bookingId: number | null) => void;
  setSharingState: (state: GpsPublishSharingState) => void;
  setPublishError: (message: string | null) => void;
  setPermissionStatus: (status: "undetermined" | "granted" | "denied") => void;
  markPublished: () => void;
};

export const useGpsPublishStore = create<GpsPublishState>((set) => ({
  userId: null,
  activePublishBookingId: null,
  sharingState: "idle",
  publishError: null,
  permissionStatus: "undetermined",
  lastPublishedAt: null,

  activate: (userId) => set((state) => (state.userId === userId ? state : ({
    ...state,
    activePublishBookingId: null,
    sharingState: "idle",
    publishError: null,
    permissionStatus: "undetermined",
    lastPublishedAt: null,
    userId,
  }))),
  setActivePublishBooking: (activePublishBookingId) => set((state) => ({
    activePublishBookingId,
    // Đổi chuyến → chưa biết lựa chọn của chuyến mới (publisher sẽ khôi phục).
    sharingState: state.activePublishBookingId === activePublishBookingId ? state.sharingState : "idle",
    publishError: null,
  })),
  setSharingState: (sharingState) => set({ sharingState }),
  setPublishError: (publishError) => set({ publishError }),
  setPermissionStatus: (permissionStatus) => set({ permissionStatus }),
  markPublished: () => set({ lastPublishedAt: Date.now() }),
}));
