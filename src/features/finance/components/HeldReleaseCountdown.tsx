import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { CalendarClock } from "lucide-react";
import { getBookingById } from "@/features/booking/bookingService";
import { getFormatLocale } from "@/i18n/formatLocale";

export type HeldBookingInfo = { endDate: string; status: string };

const MAX_LOOKUPS = 30;

// Tra cứu EndDate/Status của booking đang giữ cọc để tính mốc giải ngân dự kiến.
// Kết quả được cache theo bookingId để đổi trang không gọi lại.
export function useHeldBookingInfo(bookingIds: Array<number | null | undefined>): Record<number, HeldBookingInfo> {
  const [info, setInfo] = useState<Record<number, HeldBookingInfo>>({});
  const cache = useRef(new Map<number, HeldBookingInfo>());
  const inFlight = useRef(new Set<number>());
  const ids = Array.from(new Set(bookingIds.filter((id): id is number => typeof id === "number" && id > 0))).sort((a, b) => a - b);
  const key = ids.join(",");

  useEffect(() => {
    if (!key) return;
    const missing = key
      .split(",")
      .map(Number)
      .filter((id) => !cache.current.has(id) && !inFlight.current.has(id))
      .slice(0, MAX_LOOKUPS);
    if (missing.length === 0) return;
    missing.forEach((id) => inFlight.current.add(id));
    void Promise.allSettled(
      missing.map(async (id) => {
        const booking = await getBookingById(id);
        return { id, info: { endDate: booking.endDate, status: booking.status } };
      }),
    ).then((results) => {
      missing.forEach((id) => inFlight.current.delete(id));
      results.forEach((result) => {
        if (result.status === "fulfilled") cache.current.set(result.value.id, result.value.info);
      });
      setInfo(Object.fromEntries(cache.current));
    });
  }, [key]);

  return info;
}

function useMinuteClock() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

const formatDue = (value: string) =>
  new Intl.DateTimeFormat(getFormatLocale(), { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(value));

const DAY = 86_400_000;

export function HeldReleaseCountdown({ info }: { info?: HeldBookingInfo }) {
  const { t } = useTranslation("finance");
  const now = useMinuteClock();

  if (!info?.endDate) {
    return <span className="text-[11px] text-text-muted">{t("escrowTab.releaseUnknown")}</span>;
  }

  const due = new Date(info.endDate).getTime();
  const diff = due - now;
  const abs = Math.abs(diff);
  const days = Math.floor(abs / DAY);
  const hours = Math.floor((abs % DAY) / 3_600_000);
  const minutes = Math.floor((abs % 3_600_000) / 60_000);

  const text = diff > 0
    ? days >= 1
      ? t("escrowTab.releaseInDays", { days, hours })
      : hours >= 1
        ? t("escrowTab.releaseInHours", { hours, minutes })
        : t("escrowTab.releaseInMinutes", { minutes: Math.max(1, minutes) })
    : days >= 1
      ? t("escrowTab.releaseOverdueDays", { days })
      : t("escrowTab.releaseOverdueHours", { hours: Math.max(1, hours) });

  const tone = diff <= 0
    ? "bg-rose-50 text-rose-700 ring-rose-600/15 dark:bg-rose-500/10 dark:text-rose-300"
    : diff <= 3 * DAY
      ? "bg-amber-50 text-amber-700 ring-amber-600/15 dark:bg-amber-500/10 dark:text-amber-300"
      : "bg-emerald-50 text-emerald-700 ring-emerald-600/15 dark:bg-emerald-500/10 dark:text-emerald-300";

  return (
    <div className="space-y-1" title={t("escrowTab.releaseHint")}>
      <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${tone}`}>
        <CalendarClock className="h-3 w-3" aria-hidden="true" />
        {text}
      </span>
      <p className="text-[10px] text-text-muted">{t("escrowTab.releaseDueAt", { at: formatDue(info.endDate) })}</p>
    </div>
  );
}
