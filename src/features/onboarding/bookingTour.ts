import { create } from "zustand";

/** Tour hướng dẫn đặt xe 11 bước trên web: tìm xe → chọn ngày → danh sách xe
 *  → trang đặt xe → lịch thuê → điểm nhận xe → voucher → tạo đơn → đặt cọc
 *  → chi tiết chuyến/bàn giao xe → danh sách chuyến đi.
 *  Mỗi bước chỉ hiện khi khách tới đúng màn hình, nên tour chờ sẵn cho tới lúc đó. */
export type BookingTourStep =
  | "search"
  | "dates"
  | "vehicleList"
  | "vehicleDetail"
  | "bookingDates"
  | "bookingAddress"
  | "bookingVoucher"
  | "createBooking"
  | "payment"
  | "tripDetail"
  | "trip";

export const BOOKING_TOUR_STEPS: readonly BookingTourStep[] = [
  "search",
  "dates",
  "vehicleList",
  "vehicleDetail",
  "bookingDates",
  "bookingAddress",
  "bookingVoucher",
  "createBooking",
  "payment",
  "tripDetail",
  "trip",
];

export function bookingTourSeenKey(userId: number): string {
  return `movevn.bookingTour.seen.${userId}`;
}

const VEHICLE_BOOKING_PATH = /^\/vehicle\/[^/]+(\/|$)/;
const BOOKING_DETAIL_PATH = /^\/(booking|customer\/bookings|owner\/bookings|staff\/bookings)\/[^/]+(\/|$)/;
const TRIPS_PATH = /^\/customer\/bookings\/?$/;

/** Màn hình công khai được tự mở tour khi khách vào thẳng, không cần bắt đầu từ trang chủ. */
export function bookingTourAutoStartPath(pathname: string): boolean {
  return pathname === "/" || pathname === "/vehicle" || VEHICLE_BOOKING_PATH.test(pathname);
}

/** Bước chỉ có ý nghĩa khi khách đang đứng đúng màn hình của nó. */
export function bookingTourStepMatchesPath(step: BookingTourStep, pathname: string): boolean {
  switch (step) {
    case "search":
    case "dates":
      return pathname === "/";
    case "vehicleList":
      return pathname === "/vehicle";
    case "vehicleDetail":
    case "bookingDates":
    case "bookingAddress":
    case "bookingVoucher":
    case "createBooking":
      return VEHICLE_BOOKING_PATH.test(pathname);
    case "payment":
    case "tripDetail":
      return BOOKING_DETAIL_PATH.test(pathname);
    case "trip":
      return TRIPS_PATH.test(pathname);
  }
}

type BookingTourState = {
  userId: number | null;
  step: BookingTourStep | null;
  /** Bắt đầu lại từ bước 1 (nút "Hướng dẫn đặt xe" ở trang chủ). */
  start: (userId: number) => void;
  /** Chỉ tự chạy một lần cho mỗi tài khoản trên trình duyệt này. */
  autoStart: (userId: number) => void;
  next: () => void;
  goTo: (step: BookingTourStep | null) => void;
  skip: () => void;
};

function markSeen(userId: number | null) {
  if (userId === null) return;
  try {
    localStorage.setItem(bookingTourSeenKey(userId), "1");
  } catch {
    // localStorage bị chặn (chế độ riêng tư): tour có thể tự chạy lại lần sau.
  }
}

/** Bước đang dở được giữ theo tab để tải lại trang (hoặc HMR) không làm mất tour. */
const TOUR_STATE_KEY = "movevn.bookingTour.state";

type PersistedTour = { userId: number; step: BookingTourStep };

function readPersisted(): PersistedTour | null {
  try {
    const raw = sessionStorage.getItem(TOUR_STATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedTour> | null;
    if (typeof parsed?.userId !== "number") return null;
    if (!BOOKING_TOUR_STEPS.includes(parsed.step as BookingTourStep)) return null;
    return { userId: parsed.userId, step: parsed.step as BookingTourStep };
  } catch {
    return null;
  }
}

function writePersisted(userId: number | null, step: BookingTourStep | null) {
  try {
    if (userId === null || step === null) sessionStorage.removeItem(TOUR_STATE_KEY);
    else sessionStorage.setItem(TOUR_STATE_KEY, JSON.stringify({ userId, step }));
  } catch {
    // Storage bị chặn: tour vẫn chạy bình thường trong phiên hiện tại.
  }
}

const persisted = readPersisted();

export const useBookingTour = create<BookingTourState>((set, get) => ({
  userId: persisted?.userId ?? null,
  step: persisted?.step ?? null,
  start: (userId) => {
    set({ userId, step: BOOKING_TOUR_STEPS[0] });
    writePersisted(userId, BOOKING_TOUR_STEPS[0]);
  },
  autoStart: (userId) => {
    const current = get();
    // Đổi tài khoản trên cùng trình duyệt: bỏ tiến trình tour của người trước.
    if (current.userId !== null && current.userId !== userId) {
      set({ userId, step: null });
      writePersisted(null, null);
    }
    if (get().step !== null) return;
    set({ userId });
    try {
      if (localStorage.getItem(bookingTourSeenKey(userId)) === "1") return;
      set({ step: BOOKING_TOUR_STEPS[0] });
      writePersisted(userId, BOOKING_TOUR_STEPS[0]);
    } catch {
      // Không đọc được storage: bỏ qua tour để không chặn màn hình.
    }
  },
  next: () => {
    const current = get().step;
    const index = current ? BOOKING_TOUR_STEPS.indexOf(current) : -1;
    const following = BOOKING_TOUR_STEPS[index + 1] ?? null;
    set({ step: following });
    if (following === null) {
      writePersisted(null, null);
      markSeen(get().userId);
    } else {
      writePersisted(get().userId, following);
    }
  },
  goTo: (step) => {
    set({ step });
    writePersisted(get().userId, step);
    if (step === null) markSeen(get().userId);
  },
  skip: () => {
    set({ step: null });
    writePersisted(null, null);
    markSeen(get().userId);
  },
}));
