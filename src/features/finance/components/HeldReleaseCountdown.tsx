import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { CalendarClock, FileWarning } from "lucide-react";
import { ESCROW_HOLD_HOURS } from "@/features/booking/bookingStatus";
import { getFormatLocale } from "@/i18n/formatLocale";

// Dữ liệu lấy trực tiếp từ dòng finance "held": backend tính sẵn mốc giữ 48h
// = CompletedAt ?? biên bản check-out, nên FE không cần gọi thêm API booking.
export type HeldReleaseInfo = {
  status?: string | null;
  endDate?: string | null;
  holdBaseAt?: string | null;
  hasCheckOutReport?: boolean;
};

function useMinuteClock() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

const formatDue = (value: string | number) =>
  new Intl.DateTimeFormat(getFormatLocale(), { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(value));

const DAY = 86_400_000;
const ROSE = "bg-rose-50 text-rose-700 ring-rose-600/15 dark:bg-rose-500/10 dark:text-rose-300";
const AMBER = "bg-amber-50 text-amber-700 ring-amber-600/15 dark:bg-amber-500/10 dark:text-amber-300";
const EMERALD = "bg-emerald-50 text-emerald-700 ring-emerald-600/15 dark:bg-emerald-500/10 dark:text-emerald-300";

export function HeldReleaseCountdown({ info }: { info?: HeldReleaseInfo }) {
  const { t } = useTranslation("finance");
  const now = useMinuteClock();
  const completed = info?.status === "Completed";

  if (completed && info?.hasCheckOutReport === false) {
    return (
      <div className="space-y-1" title={t("escrowTab.releaseMissingCheckoutHint")}>
        <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${ROSE}`}>
          <FileWarning className="h-3 w-3" aria-hidden="true" />
          {t("escrowTab.releaseMissingCheckout")}
        </span>
      </div>
    );
  }

  if (completed && info?.holdBaseAt) {
    const dueMs = new Date(info.holdBaseAt).getTime() + ESCROW_HOLD_HOURS * 3_600_000;
    const diff = dueMs - now;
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

    const tone = diff <= 0 ? ROSE : diff > 2 * DAY ? EMERALD : AMBER;

    return (
      <div className="space-y-1" title={t("escrowTab.releaseHint")}>
        <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${tone}`}>
          <CalendarClock className="h-3 w-3" aria-hidden="true" />
          {text}
        </span>
        <p className="text-[10px] text-text-muted">{t("escrowTab.releaseDueAt48", { at: formatDue(dueMs) })}</p>
      </div>
    );
  }

  if (info?.endDate) {
    const overdue = new Date(info.endDate).getTime() < now;
    return (
      <div className="space-y-1" title={t("escrowTab.releaseEstimateHint")}>
        <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${overdue ? ROSE : AMBER}`}>
          <CalendarClock className="h-3 w-3" aria-hidden="true" />
          {t(overdue ? "escrowTab.releaseBookingOverdue" : "escrowTab.releaseEstimate")}
        </span>
        <p className="text-[10px] text-text-muted">
          {t(overdue ? "escrowTab.releaseBookingOverdueAt" : "escrowTab.releaseEstimateAt", { at: formatDue(info.endDate) })}
        </p>
      </div>
    );
  }

  return <span className="text-[11px] text-text-muted">{t("escrowTab.releaseUnknown")}</span>;
}
