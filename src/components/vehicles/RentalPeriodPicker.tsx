import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Clock, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import useClickOutside from "@/hooks/useClickOutside";
import { calculateRentalDays } from "@/features/vehicles/rentalPeriod";
import type { BusyPeriod } from "@/features/vehicles/types";
import { isPickupUnavailable, rentalAvailabilityError, type RentalAvailabilityMessages } from "@/features/vehicles/rentalAvailability";

const MONTHS_VI = ["Thg 1", "Thg 2", "Thg 3", "Thg 4", "Thg 5", "Thg 6", "Thg 7", "Thg 8", "Thg 9", "Thg 10", "Thg 11", "Thg 12"];
const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS_VI = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const DAYS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DEFAULT_HOUR = "08:00";
const HOUR_OPTIONS = Array.from({ length: 24 }, (_, hour) => `${String(hour).padStart(2, "0")}:00`);

function formatDateValue(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDateValue(value: string) {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  if (!year || !month || !day) return null;
  const date = new Date(year, month - 1, day);
  return Number.isNaN(date.getTime()) ? null : date;
}

function getHour(value: string) {
  return value.slice(11, 16) || DEFAULT_HOUR;
}

function withDateAndHour(date: Date, hour: string) {
  return `${formatDateValue(date)}T${hour}`;
}

function formatPeriodPart(value: string, locale: string) {
  const date = parseDateValue(value);
  if (!date) return "...";
  return `${date.toLocaleDateString(locale, { day: "2-digit", month: "2-digit", year: "numeric" })} ${getHour(value)}`;
}

function formatPeriodDetail(value: string, locale: string, noDateLabel: string) {
  const date = parseDateValue(value);
  if (!date) return { date: noDateLabel, hour: "--:--" };
  return {
    date: date.toLocaleDateString(locale, { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" }),
    hour: getHour(value),
  };
}

function isPastHour(dateValue: string, hour: string, now = Date.now()) {
  const date = parseDateValue(dateValue);
  if (!date) return false;
  const [hours, minutes] = hour.split(":").map(Number);
  date.setHours(hours, minutes, 0, 0);
  return date.getTime() <= now;
}

function TimeDropdown({
  label,
  dateValue,
  value,
  disabled,
  onChange,
  isUnavailable,
  unavailableTitle,
}: {
  label: string;
  dateValue: string;
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
  isUnavailable?: (hour: string) => boolean;
  unavailableTitle: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useClickOutside(ref, () => setOpen(false));
  const now = Date.now();

  return (
    <div ref={ref} className="relative space-y-1.5">
      <span className="flex items-center gap-1.5 text-xs font-semibold text-text-secondary dark:text-text-secondary">
        <Clock className="h-3.5 w-3.5" /> {label}
      </span>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        className="flex h-10 w-full items-center justify-between gap-2 rounded-full border border-ui-border-strong bg-surface-card px-4 text-sm font-semibold text-text-secondary shadow-sm transition hover:border-brand-300 hover:bg-brand-50/60 disabled:cursor-not-allowed disabled:opacity-50 dark:border-ui-border dark:bg-surface-elevated dark:text-text-secondary dark:hover:bg-surface-elevated"
      >
        <span>{value}</span>
        <ChevronDown className={`h-4 w-4 text-text-muted transition ${open ? "rotate-180" : ""}`} />
      </button>

      {open ? (
        <div className="dropdown-scrollbar absolute left-0 top-full z-20 mt-2 max-h-52 w-full overflow-y-auto rounded-xl border border-ui-border bg-surface-card py-1.5 shadow-lg ring-1 ring-slate-200/60 dark:border-ui-border dark:bg-surface-elevated dark:ring-white/10">
          {HOUR_OPTIONS.map((hour) => {
            const hourDisabled = isPastHour(dateValue, hour, now) || Boolean(isUnavailable?.(hour));
            const selected = hour === value;
            return (
              <button
                key={hour}
                type="button"
                disabled={hourDisabled}
                title={isUnavailable?.(hour) ? unavailableTitle : undefined}
                onClick={() => {
                  onChange(hour);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between px-3 py-2 text-left text-sm transition-colors ${
                  hourDisabled
                    ? "cursor-not-allowed text-slate-300 dark:text-text-muted"
                    : selected
                      ? "bg-brand-100/80 font-semibold text-brand-700 dark:bg-brand-900/40 dark:text-brand-300"
                      : "text-text-secondary hover:bg-brand-50/80 hover:text-brand-700 dark:text-text-secondary dark:hover:bg-surface-card/[0.07] dark:hover:text-white"
                }`}
              >
                <span>{hour}</span>
                {selected ? <Check className="h-4 w-4" /> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

type RentalPeriodPickerProps = {
  busyPeriods?: BusyPeriod[];
  startDate: string;
  endDate: string;
  onStartDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
  className?: string;
};

export default function RentalPeriodPicker({
  busyPeriods = [],
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  className,
}: RentalPeriodPickerProps) {
  const { t, i18n } = useTranslation("common");
  const locale = i18n.resolvedLanguage === "en" ? "en-US" : "vi-VN";
  const months = i18n.resolvedLanguage === "en" ? MONTHS_EN : MONTHS_VI;
  const weekDays = i18n.resolvedLanguage === "en" ? DAYS_EN : DAYS_VI;
  const availabilityMessages = useMemo<RentalAvailabilityMessages>(() => ({
    endBeforeStart: t("rentalPicker.endBeforeStart"),
    pickupInFuture: t("rentalPicker.pickupInFuture"),
    turnaround: t("rentalPicker.turnaroundShort"),
  }), [t]);
  const [open, setOpen] = useState(false);
  const initialDate = parseDateValue(startDate) ?? new Date();
  const [month, setMonth] = useState(initialDate.getMonth());
  const [year, setYear] = useState(initialDate.getFullYear());

  const start = useMemo(() => parseDateValue(startDate), [startDate]);
  const end = useMemo(() => parseDateValue(endDate), [endDate]);
  const startValue = start ? formatDateValue(start) : "";
  const endValue = end ? formatDateValue(end) : "";
  const today = new Date();
  const todayValue = formatDateValue(today);
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const currentMonthValue = today.getFullYear() * 12 + today.getMonth();
  const visibleMonthValue = year * 12 + month;
  const rangeError = rentalAvailabilityError(startDate, endDate, busyPeriods, availabilityMessages);
  const selectedStart = useMemo(() => formatPeriodDetail(startDate, locale, t("rentalPicker.noDate")), [startDate, locale, t]);
  const selectedEnd = useMemo(() => formatPeriodDetail(endDate, locale, t("rentalPicker.noDate")), [endDate, locale, t]);
  const rentalDays = useMemo(() => calculateRentalDays(startDate, endDate), [startDate, endDate]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  function selectDate(date: Date) {
    const selectedValue = formatDateValue(date);

    if (!start || end) {
      const availableHour = firstPickupHour(date, getHour(startDate));
      if (!availableHour) return;
      onStartDateChange(withDateAndHour(date, availableHour));
      onEndDateChange("");
      return;
    }

    if (selectedValue < startValue) {
      const availableHour = firstPickupHour(date, getHour(startDate));
      if (!availableHour) return;
      onStartDateChange(withDateAndHour(date, availableHour));
      onEndDateChange("");
      return;
    }

    const availableHour = firstReturnHour(date, getHour(endDate));
    if (availableHour) onEndDateChange(withDateAndHour(date, availableHour));
  }

  function firstPickupHour(date: Date, preferred: string) {
    return [preferred, ...HOUR_OPTIONS].find(hour => !isPastHour(formatDateValue(date), hour)
      && !isPickupUnavailable(withDateAndHour(date, hour), busyPeriods)) ?? null;
  }

  function firstReturnHour(date: Date, preferred: string) {
    return [preferred, ...HOUR_OPTIONS].find(hour => !isPastHour(formatDateValue(date), hour)
      && !rentalAvailabilityError(startDate, withDateAndHour(date, hour), busyPeriods, availabilityMessages)) ?? null;
  }

  function moveMonth(offset: number) {
    const next = new Date(year, month + offset, 1);
    setMonth(next.getMonth());
    setYear(next.getFullYear());
  }

  function togglePicker() {
    if (!open) {
      const selectedDate = parseDateValue(startDate) ?? new Date();
      setMonth(selectedDate.getMonth());
      setYear(selectedDate.getFullYear());
    }
    setOpen((value) => !value);
  }

  const calendarDays = [];
  for (let index = 0; index < firstDay; index += 1) {
    calendarDays.push(<div key={`empty-${index}`} />);
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = new Date(year, month, day);
    const dateValue = formatDateValue(date);
    const isPast = dateValue < todayValue || (dateValue === todayValue && isPastHour(dateValue, "23:00"));
    const unavailable = !isPast && (start && !end && dateValue >= startValue
      ? !firstReturnHour(date, getHour(endDate)) : !firstPickupHour(date, getHour(startDate)));
    const isStart = dateValue === startValue;
    const isEnd = dateValue === endValue;
    const isInRange = Boolean(startValue && endValue && dateValue > startValue && dateValue < endValue);
    const isToday = dateValue === todayValue;

    const dayClassName = [
      "flex h-9 w-9 items-center justify-center text-xs transition-colors",
      isStart || isEnd
        ? "rounded-full bg-brand-600 font-bold text-white shadow-sm"
        : isInRange
          ? "rounded-md bg-brand-100 font-semibold text-brand-800 dark:bg-brand-900/40 dark:text-brand-300"
          : isPast || unavailable
            ? "cursor-not-allowed text-slate-300 dark:text-text-muted"
            : isToday
              ? "rounded-full font-bold text-brand-700 ring-1 ring-brand-300 dark:text-brand-300"
              : "cursor-pointer rounded-full text-text-secondary hover:bg-brand-50 hover:text-brand-700 dark:text-text-secondary dark:hover:bg-brand-900/30 dark:hover:text-brand-300",
    ].join(" ");

    calendarDays.push(
      <div key={day} className="flex justify-center">
        <button type="button" disabled={isPast || unavailable} title={unavailable ? availabilityMessages.turnaround : undefined} onClick={() => selectDate(date)} className={dayClassName}>
          {day}
        </button>
      </div>,
    );
  }

  return (
    <div className={`relative ${className ?? ""}`}>
      <button
        type="button"
        onClick={togglePicker}
        className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-white/45 dark:hover:bg-surface-card/[0.035]"
        aria-expanded={open}
      >
        <CalendarDays className="h-5 w-5 shrink-0 text-[color:var(--color-action)] dark:text-brand-300" />
        <span className="min-w-0">
          <span className="block text-xs font-semibold text-[color:var(--color-action)] dark:text-brand-300">{t("rentalPicker.label")}</span>
          <span className="mt-0.5 block truncate text-sm font-medium text-text-muted dark:text-text-secondary">
            {startDate || endDate
              ? `${formatPeriodPart(startDate, locale)} → ${formatPeriodPart(endDate, locale)}${rentalDays > 0 ? ` · ${t("rentalPicker.dayCount", { days: rentalDays })}` : ""}`
              : t("rentalPicker.selectPrompt")}
          </span>
        </span>
      </button>

      {open ? createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <button type="button" onClick={() => setOpen(false)} className="absolute inset-0 bg-slate-950/25" aria-label={t("rentalPicker.closeAria")} />
          <div role="dialog" aria-modal="true" aria-label={t("rentalPicker.dialogTitle")} className="hide-scrollbar relative z-10 max-h-[calc(100vh-2rem)] w-[min(30rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-ui-border bg-surface-card p-5 shadow-xl dark:border-ui-border dark:bg-surface-elevated">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-text-primary dark:text-white">{t("rentalPicker.dialogTitle")}</p>
              <p className="mt-0.5 text-xs text-text-muted dark:text-text-muted">{t("rentalPicker.dialogDescription")}</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-text-muted transition hover:bg-surface-subtle hover:text-text-secondary dark:hover:bg-surface-elevated dark:hover:text-white" aria-label={t("rentalPicker.closeAria")}>
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="rounded-xl border border-ui-border bg-surface-card p-4 dark:border-ui-border dark:bg-surface-elevated">
            <div className="mb-3 flex items-center justify-between">
              <button type="button" disabled={visibleMonthValue <= currentMonthValue} onClick={() => moveMonth(-1)} className="rounded-lg p-1.5 text-text-muted transition hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-30 dark:hover:bg-surface-elevated">
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-sm font-semibold text-text-secondary dark:text-text-secondary">{months[month]} {year}</span>
              <button type="button" onClick={() => moveMonth(1)} className="rounded-lg p-1.5 text-text-muted transition hover:bg-surface-subtle dark:hover:bg-surface-elevated">
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-7 gap-y-1 text-center">
              {weekDays.map((day) => <div key={day} className="py-1 text-xs font-medium text-text-muted dark:text-text-muted">{day}</div>)}
              {calendarDays}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-ui-border pt-3 text-xs leading-5 text-text-secondary">
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-brand-600" />{t("rentalPicker.selectedDay")}</span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full border border-brand-200 bg-brand-100 dark:border-brand-700 dark:bg-brand-900/40" />{t("rentalPicker.inRange")}</span>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3">
            <TimeDropdown
              label={t("rentalPicker.pickupHour")}
              dateValue={startDate}
              value={getHour(startDate)}
              disabled={!startDate}
              unavailableTitle={availabilityMessages.turnaround}
              onChange={(hour) => start && onStartDateChange(withDateAndHour(start, hour))}
              isUnavailable={(hour) => isPickupUnavailable(`${startValue}T${hour}`, busyPeriods)}
            />
            <TimeDropdown
              label={t("rentalPicker.returnHour")}
              dateValue={endDate}
              value={getHour(endDate)}
              disabled={!endDate}
              unavailableTitle={availabilityMessages.turnaround}
              onChange={(hour) => end && onEndDateChange(withDateAndHour(end, hour))}
              isUnavailable={(hour) => Boolean(rentalAvailabilityError(startDate, `${endValue}T${hour}`, busyPeriods, availabilityMessages))}
            />
          </div>

          {rangeError ? <p className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-300">{rangeError}</p> : null}
          {busyPeriods.length > 0 && <p className="mt-2 text-xs text-text-muted">{t("rentalPicker.turnaround")}</p>}

          <div className="mt-4 rounded-xl border border-brand-100 bg-brand-50/70 p-3 dark:border-brand-500/20 dark:bg-brand-900/15">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-brand-700 dark:text-brand-300">{t("rentalPicker.selectedPeriod")}</p>
            <div className="mt-2 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
              <div className="min-w-0">
                <p className="text-caption font-semibold text-text-muted dark:text-text-muted">{t("rentalPicker.pickup")}</p>
                <p className="mt-0.5 text-xs font-semibold capitalize leading-5 text-text-primary dark:text-text-primary">{selectedStart.date}</p>
                <p className="mt-1 text-base font-bold text-brand-700 dark:text-brand-300">{selectedStart.hour}</p>
              </div>
              <span className="text-lg text-brand-300">→</span>
              <div className="min-w-0 text-right">
                <p className="text-caption font-semibold text-text-muted dark:text-text-muted">{t("rentalPicker.return")}</p>
                <p className="mt-0.5 text-xs font-semibold capitalize leading-5 text-text-primary dark:text-text-primary">{selectedEnd.date}</p>
                <p className="mt-1 text-base font-bold text-brand-700 dark:text-brand-300">{selectedEnd.hour}</p>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-brand-100 pt-3 text-sm dark:border-brand-500/20">
              <span className="font-medium text-text-secondary dark:text-text-secondary">{t("rentalPicker.days")}</span>
              <span className="font-bold text-text-primary dark:text-white">{rentalDays > 0 ? t("rentalPicker.dayCount", { days: rentalDays }) : "-"}</span>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between gap-3">
            <button type="button" onClick={() => { onStartDateChange(""); onEndDateChange(""); }} disabled={!startDate && !endDate} className="text-xs font-semibold text-text-muted transition hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40">{t("rentalPicker.clear")}</button>
            <button type="button" onClick={() => setOpen(false)} disabled={!startDate || !endDate || Boolean(rangeError)} className="inline-flex h-9 items-center justify-center rounded-lg bg-brand-600 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-40">{t("rentalPicker.done")}</button>
          </div>
          </div>
        </div>,
        document.body,
      ) : null}
    </div>
  );
}
