import { create } from "zustand";

type GpsPublishState = {
  userId: number | null;
  /** Booking khách thuê đang đi mà web đang chia sẻ vị trí (null = dừng gửi). */
  activePublishBookingId: number | null;
  publishError: string | null;
  permissionStatus: "undetermined" | "granted" | "denied";
  /** Lần cuối gửi điểm GPS thành công (epoch ms) — cho chỉ báo "đang chia sẻ vị trí". */
  lastPublishedAt: number | null;

  /** Reset khi đổi tài khoản đăng nhập (như mobile gpsStore.activate). */
  activate: (userId: number | null) => void;
  setActivePublishBooking: (bookingId: number | null) => void;
  setPublishError: (message: string | null) => void;
  setPermissionStatus: (status: "undetermined" | "granted" | "denied") => void;
  markPublished: () => void;
};

export const useGpsPublishStore = create<GpsPublishState>((set) => ({
  userId: null,
  activePublishBookingId: null,
  publishError: null,
  permissionStatus: "undetermined",
  lastPublishedAt: null,

  activate: (userId) => set((state) => (state.userId === userId ? state : ({ ...state, activePublishBookingId: null, publishError: null, permissionStatus: "undetermined", lastPublishedAt: null, userId }))),
  setActivePublishBooking: (activePublishBookingId) => set({ activePublishBookingId, publishError: null }),
  setPublishError: (publishError) => set({ publishError }),
  setPermissionStatus: (permissionStatus) => set({ permissionStatus }),
  markPublished: () => set({ lastPublishedAt: Date.now() }),
}));
