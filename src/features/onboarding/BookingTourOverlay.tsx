import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import {
  BOOKING_TOUR_STEPS,
  bookingTourAutoStartPath,
  bookingTourStepMatchesPath,
  useBookingTour,
  type BookingTourStep,
} from "./bookingTour";

const SELECTORS: Record<BookingTourStep, string> = {
  search: '[data-tour="search"]',
  dates: '[data-tour="dates"]',
  vehicleList: '[data-tour="vehicleList"]',
  vehicleDetail: '[data-tour="vehicleDetail"]',
  bookingDates: '[data-tour="bookingDates"]',
  bookingAddress: '[data-tour="bookingAddress"]',
  bookingVoucher: '[data-tour="bookingVoucher"]',
  createBooking: '[data-tour="createBooking"]',
  payment: '[data-tour="payment"]',
  tripDetail: '[data-tour="tripDetail"]',
  trip: '[data-tour="trip"]',
};

type Rect = { left: number; top: number; width: number; height: number };

/** Một bước có thể có nhiều điểm neo (ví dụ ô ngày nhận và ngày trả); mỗi neo khoét một ô sáng riêng. */
function measureSpots(selector: string): Rect[] {
  return Array.from(document.querySelectorAll<HTMLElement>(selector))
    .map((node) => node.getBoundingClientRect())
    .filter((rect) => rect.width > 0 && rect.height > 0)
    .map((rect) => ({ left: rect.left, top: rect.top, width: rect.width, height: rect.height }));
}

function unionOf(rects: Rect[]): Rect | null {
  if (rects.length === 0) return null;
  const left = Math.min(...rects.map((rect) => rect.left));
  const top = Math.min(...rects.map((rect) => rect.top));
  const right = Math.max(...rects.map((rect) => rect.left + rect.width));
  const bottom = Math.max(...rects.map((rect) => rect.top + rect.height));
  return { left, top, width: right - left, height: bottom - top };
}

function sameRect(a: Rect, b: Rect) {
  return (
    Math.abs(a.left - b.left) < 0.5 &&
    Math.abs(a.top - b.top) < 0.5 &&
    Math.abs(a.width - b.width) < 0.5 &&
    Math.abs(a.height - b.height) < 0.5
  );
}

function sameSpots(a: Rect[], b: Rect[]) {
  return a.length === b.length && a.every((rect, index) => sameRect(rect, b[index]));
}

/** Bước kế chỉ mở khi điểm neo của nó đang có trên màn hình hiện tại. */
function findAdvanceTarget(current: BookingTourStep, pathname: string): BookingTourStep | null {
  const index = BOOKING_TOUR_STEPS.indexOf(current);
  for (let i = index + 1; i < BOOKING_TOUR_STEPS.length; i += 1) {
    const candidate = BOOKING_TOUR_STEPS[i];
    if (candidate === "trip") {
      if (current === "tripDetail") return candidate;
      continue;
    }
    if (!bookingTourStepMatchesPath(candidate, pathname)) continue;
    if (measureSpots(SELECTORS[candidate]).length > 0) return candidate;
  }
  return null;
}

/** Khách đã đổi màn hình: nối tour sang bước gần nhất có neo trên trang mới. */
function findStepOnCurrentRoute(current: BookingTourStep, pathname: string): BookingTourStep | null {
  const index = BOOKING_TOUR_STEPS.indexOf(current);
  for (let i = index + 1; i < BOOKING_TOUR_STEPS.length; i += 1) {
    const candidate = BOOKING_TOUR_STEPS[i];
    if (bookingTourStepMatchesPath(candidate, pathname) && measureSpots(SELECTORS[candidate]).length > 0) return candidate;
  }
  for (let i = index - 1; i >= 0; i -= 1) {
    const candidate = BOOKING_TOUR_STEPS[i];
    if (bookingTourStepMatchesPath(candidate, pathname) && measureSpots(SELECTORS[candidate]).length > 0) return candidate;
  }
  return null;
}

export default function BookingTourOverlay() {
  const { t } = useTranslation("tour");
  const location = useLocation();
  const navigate = useNavigate();
  const step = useBookingTour((state) => state.step);
  const user = useAuthStore((state) => state.user);
  const activeRole = useAuthStore((state) => state.activeRole);
  const [spots, setSpots] = useState<Rect[]>([]);
  const [tipPos, setTipPos] = useState<{ top: number; left: number } | null>(null);
  const [onRoute, setOnRoute] = useState(false);
  const [advanceTarget, setAdvanceTarget] = useState<BookingTourStep | null>(null);
  const tipRef = useRef<HTMLDivElement | null>(null);
  const rect = useMemo(() => unionOf(spots), [spots]);

  // Tự chạy một lần cho khách ở các màn hình công khai của luồng đặt xe,
  // kể cả khi khách vào thẳng trang tìm xe thay vì bắt đầu từ trang chủ.
  useEffect(() => {
    if (user && activeRole !== "Customer") return;
    if (!bookingTourAutoStartPath(location.pathname)) return;
    useBookingTour.getState().autoStart(user?.userId ?? 0);
  }, [activeRole, user, location.pathname]);

  // Đổi sang vai khác khách hàng thì đóng tour để không chặn màn hình khác.
  // Khách chưa đăng nhập vẫn xem được hướng dẫn khi bấm nút ở trang chủ.
  useEffect(() => {
    if (step && user && activeRole !== "Customer") useBookingTour.getState().skip();
  }, [step, user, activeRole]);

  // Bước cuối tự mở danh sách chuyến đi, giống tab Chuyến đi trên app.
  useEffect(() => {
    if (step === "trip" && !location.pathname.startsWith("/customer/bookings")) {
      navigate("/customer/bookings");
    }
  }, [step, location.pathname, navigate]);

  // Đo lại liên tục trong lúc bước đang mở: trang có thể đang tải, cuộn hoặc đổi bố cục.
  useEffect(() => {
    if (!step) {
      setSpots([]);
      setTipPos(null);
      setOnRoute(false);
      setAdvanceTarget(null);
      return;
    }
    const selector = SELECTORS[step];
    let cancelled = false;
    let scrolledFor = "";

    const tick = () => {
      if (cancelled) return;
      const matchesRoute = bookingTourStepMatchesPath(step, location.pathname);
      setOnRoute(matchesRoute);

      if (!matchesRoute) {
        // Không tự nhảy bước: chỉ nối sang trang mới khi trang đó có neo thật.
        setAdvanceTarget(null);
        if (step !== "trip") {
          const target = findStepOnCurrentRoute(step, location.pathname);
          if (target) useBookingTour.getState().goTo(target);
        }
        return;
      }

      const nextSpots = measureSpots(selector);
      setSpots((prev) => (sameSpots(prev, nextSpots) ? prev : nextSpots));
      setAdvanceTarget(findAdvanceTarget(step, location.pathname));

      const anchorKey = `${step}|${location.pathname}`;
      const union = unionOf(nextSpots);
      if (union && scrolledFor !== anchorKey) {
        const node = document.querySelector<HTMLElement>(selector);
        const viewportHeight = window.innerHeight;
        const fullyVisible = union.top >= 8 && union.top + union.height <= viewportHeight - 8;
        if (node && !fullyVisible) {
          scrolledFor = anchorKey;
          node.scrollIntoView({
            behavior: "smooth",
            block: union.height > viewportHeight * 0.6 ? "start" : "center",
          });
        }
      }
    };

    tick();
    const timer = window.setInterval(tick, 250);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [step, location.pathname]);

  // Đặt thẻ nội dung trên/dưới khung được chỉ, luôn nằm trong màn hình.
  useEffect(() => {
    if (!rect || !tipRef.current) {
      setTipPos(null);
      return;
    }
    const tip = tipRef.current;
    const width = tip.offsetWidth;
    const height = tip.offsetHeight;
    const margin = 14;
    const left = Math.min(Math.max(rect.left + rect.width / 2 - width / 2, 12), window.innerWidth - width - 12);
    let top: number;
    if (rect.top + rect.height + margin + height <= window.innerHeight - 12) {
      top = rect.top + rect.height + margin;
    } else if (rect.top - margin - height >= 12) {
      top = rect.top - margin - height;
    } else {
      top = Math.max(window.innerHeight - height - 16, 12);
    }
    setTipPos({ top, left });
  }, [rect]);

  if (!step || !onRoute || typeof document === "undefined") return null;

  const index = BOOKING_TOUR_STEPS.indexOf(step);
  const isLast = index === BOOKING_TOUR_STEPS.length - 1;
  const tipStyle: CSSProperties = tipPos
    ? { top: tipPos.top, left: tipPos.left }
    : { bottom: 24, left: "50%", transform: "translateX(-50%)" };

  const goForward = () => {
    if (isLast) {
      useBookingTour.getState().next();
      return;
    }
    const target = findAdvanceTarget(step, location.pathname);
    if (target) useBookingTour.getState().goTo(target);
  };

  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-[200]" role="dialog" aria-live="polite" aria-label={t(`steps.${step}.title`)}>
      {spots.length > 0 ? (
        <svg aria-hidden="true" className="pointer-events-none fixed inset-0 h-full w-full">
          {spots.map((spot, index) => (
            <g key={index}>
              <rect
                x={spot.left - 6}
                y={spot.top - 6}
                width={spot.width + 12}
                height={spot.height + 12}
                rx={18}
                fill="rgba(139, 92, 246, 0.08)"
                stroke="rgba(255, 255, 255, 0.9)"
                strokeWidth={4}
              />
              <rect
                x={spot.left - 6}
                y={spot.top - 6}
                width={spot.width + 12}
                height={spot.height + 12}
                rx={18}
                fill="none"
                stroke="rgba(139, 92, 246, 0.95)"
                strokeWidth={2}
              />
            </g>
          ))}
        </svg>
      ) : null}

      <div
        ref={tipRef}
        className="pointer-events-auto fixed w-[min(350px,calc(100vw-24px))] rounded-2xl border border-white/15 bg-slate-950/95 p-4 text-white shadow-2xl backdrop-blur"
        style={tipStyle}
      >
        <div className="flex items-center justify-between gap-3">
          <span className="rounded-full bg-brand-500/25 px-2.5 py-1 text-[11px] font-bold tracking-wide text-brand-100">
            {t("badge", { current: index + 1, total: BOOKING_TOUR_STEPS.length })}
          </span>
          <button
            type="button"
            onClick={() => useBookingTour.getState().skip()}
            className="text-xs font-medium text-slate-300 transition-colors hover:text-white"
          >
            {t("skip")}
          </button>
        </div>
        <h3 className="mt-3 text-base font-bold leading-snug">{t(`steps.${step}.title`)}</h3>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-300">{t(`steps.${step}.body`)}</p>
        <p className="mt-2 text-xs leading-relaxed text-slate-400">{t("interactive")}</p>
        {!isLast && !advanceTarget ? (
          <p className="mt-3 rounded-lg bg-white/10 px-3 py-2 text-xs font-medium text-brand-100">{t("hint")}</p>
        ) : (
          <div className="mt-4 flex justify-end">
            <button
              type="button"
              onClick={goForward}
              className="ui-primary inline-flex h-10 items-center justify-center rounded-lg px-4 text-sm font-semibold"
            >
              {isLast ? t("done") : t("next")}
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
