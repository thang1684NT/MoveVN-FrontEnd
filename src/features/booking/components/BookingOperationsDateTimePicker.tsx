import { CalendarDays, ChevronLeft, ChevronRight, Clock } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";
import FormDropdown from "@/components/common/FormDropdown";
import Modal from "@/components/common/Modal";

const dropdownMenu = "[&_[data-dropdown-option]]:!text-[11px] [&_input]:!text-[11px] [&_p]:!text-[11px]";
const dropdownControl = "h-9 !min-h-9 py-1 !text-[11px]";
const pad = (value: number) => String(value).padStart(2, "0");
const dateLabel = (value: string) => value.split("-").reverse().join("/");

export default function BookingOperationsDateTimePicker({ label, value, defaultTime, min, max, onChange }: {
  label: string;
  value: string;
  defaultTime: "00:00" | "23:59";
  min?: string;
  max?: string;
  onChange: (value: string) => void;
}) {
  const { t, i18n } = useTranslation("booking", { keyPrefix: "listUi" });
  const locale = i18n.resolvedLanguage === "en" ? "en-US" : "vi-VN";
  const labelId = useId();
  const [open, setOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedTime, setSelectedTime] = useState(defaultTime as string);
  const [visibleMonth, setVisibleMonth] = useState({ year: 2000, month: 0 });
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
  const candidate = selectedDate ? `${selectedDate}T${selectedTime}` : "";
  const outsideRange = Boolean(candidate && (min && candidate < min || max && candidate > max));
  const yearOptions = Array.from({ length: 111 }, (_, index) => visibleMonth.year - 100 + index)
    .filter(year => year >= 1900 && year <= 9999).reverse().map(year => ({ value: String(year), label: String(year) }));
  const monthOptions = Array.from({ length: 12 }, (_, month) => ({
    value: String(month), label: new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2000, month, 1))),
  }));
  const weekDays = Array.from({ length: 7 }, (_, index) => new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" })
    .format(new Date(Date.UTC(2026, 0, 5 + index))));
  const offset = (new Date(Date.UTC(visibleMonth.year, visibleMonth.month, 1)).getUTCDay() + 6) % 7;
  const dayCount = new Date(Date.UTC(visibleMonth.year, visibleMonth.month + 1, 0)).getUTCDate();

  function showPicker() {
    const date = value.slice(0, 10) || min?.slice(0, 10) || max?.slice(0, 10) || today;
    const [year, month] = date.split("-").map(Number);
    setVisibleMonth({ year, month: month - 1 });
    setSelectedDate(value.slice(0, 10));
    setSelectedTime(value.slice(11, 16) || defaultTime);
    setOpen(true);
  }
  function moveMonth(delta: number) {
    const date = new Date(Date.UTC(visibleMonth.year, visibleMonth.month + delta, 1));
    setVisibleMonth({ year: date.getUTCFullYear(), month: date.getUTCMonth() });
  }
  const dayButtons = Array.from({ length: offset + dayCount }, (_, index) => {
    if (index < offset) return <span key={`empty-${index}`} />;
    const day = index - offset + 1;
    const date = `${visibleMonth.year}-${pad(visibleMonth.month + 1)}-${pad(day)}`;
    const disabled = Boolean(min && date < min.slice(0, 10) || max && date > max.slice(0, 10));
    const selected = date === selectedDate;
    return <button key={date} type="button" disabled={disabled} aria-label={dateLabel(date)} aria-pressed={selected} aria-current={date === today ? "date" : undefined}
      onClick={() => setSelectedDate(date)} className={`mx-auto grid h-8 w-8 place-items-center rounded-md text-[11px] tabular-nums transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 disabled:cursor-not-allowed disabled:opacity-30 ${selected ? "bg-brand-600 font-semibold text-white" : date === today ? "font-semibold text-brand-700 ring-1 ring-inset ring-brand-300 dark:text-brand-300" : "text-text-secondary hover:bg-brand-50 hover:text-brand-700 dark:hover:bg-brand-950/40 dark:hover:text-brand-300"}`}>
      {day}
    </button>;
  });

  return <div className="grid min-w-0 gap-1.5">
    <span id={labelId} className="text-[11px] font-medium text-text-secondary">{label}</span>
    <button type="button" aria-labelledby={labelId} aria-haspopup="dialog" aria-expanded={open} onClick={showPicker}
      className="ui-control flex h-10 !min-h-10 w-full min-w-0 items-center gap-2 px-3 text-left !text-[11px] outline-none hover:border-ui-border-strong focus-visible:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-100 dark:focus-visible:ring-brand-950">
      <CalendarDays aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-text-muted" />
      <span className={`min-w-0 flex-1 truncate ${value ? "text-text-primary" : "text-text-muted"}`}>{value ? dateLabel(value.slice(0, 10)) : t("datePicker.chooseDate")}</span>
      <span className="border-l border-ui-border pl-2 font-medium tabular-nums text-text-secondary">{value.slice(11, 16) || defaultTime}</span>
    </button>
    <Modal isOpen={open} onClose={() => setOpen(false)} title={label} className="!max-w-sm [&_h2]:!text-sm"
      footer={<><Button variant="secondary" size="sm" className="!text-[11px]" onClick={() => { onChange(""); setOpen(false); }}>{t("datePicker.clear")}</Button>
        <Button size="sm" className="!text-[11px]" disabled={!candidate || outsideRange} onClick={() => { onChange(candidate); setOpen(false); }}>{t("datePicker.done")}</Button></>}>
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => moveMonth(-1)} aria-label={t("datePicker.previousMonth")} className="ui-icon-button h-8 w-8 shrink-0"><ChevronLeft className="h-3.5 w-3.5" /></button>
          <FormDropdown className="!mt-0 min-w-0 flex-1" triggerClassName={dropdownControl} menuClassName={dropdownMenu} aria-label={t("datePicker.month")}
            value={String(visibleMonth.month)} options={monthOptions} onChange={month => setVisibleMonth(current => ({ ...current, month: Number(month) }))} />
          <FormDropdown className="!mt-0 w-[88px] shrink-0" triggerClassName={dropdownControl} menuClassName={dropdownMenu} aria-label={t("datePicker.year")}
            value={String(visibleMonth.year)} options={yearOptions} searchable onChange={year => setVisibleMonth(current => ({ ...current, year: Number(year) }))} />
          <button type="button" onClick={() => moveMonth(1)} aria-label={t("datePicker.nextMonth")} className="ui-icon-button h-8 w-8 shrink-0"><ChevronRight className="h-3.5 w-3.5" /></button>
        </div>
        <div className="grid grid-cols-7 gap-y-1" role="group" aria-label={t("datePicker.calendar")}>
          {weekDays.map(day => <span key={day} className="pb-2 text-center text-[10px] font-medium text-text-muted">{day}</span>)}
          {dayButtons}
        </div>
        <div className="space-y-2 border-t border-dashed border-ui-border pt-3">
          <div className="flex items-center justify-between gap-2 text-[11px]"><span className="inline-flex items-center gap-1.5 font-medium text-text-secondary"><Clock className="h-3.5 w-3.5" />{t("datePicker.time")}</span>
            <button type="button" onClick={() => setSelectedTime(defaultTime)} className="text-brand-700 hover:underline dark:text-brand-300">{t("datePicker.defaultTime", { time: defaultTime })}</button></div>
          <div className="flex items-center gap-2">
            <FormDropdown className="!mt-0 min-w-0 flex-1" triggerClassName={dropdownControl} menuClassName={dropdownMenu} aria-label={t("datePicker.hour")}
              value={selectedTime.slice(0, 2)} options={Array.from({ length: 24 }, (_, hour) => ({ value: pad(hour), label: pad(hour) }))}
              onChange={hour => setSelectedTime(`${hour}:${selectedTime.slice(3, 5)}`)} />
            <span className="text-text-muted">:</span>
            <FormDropdown className="!mt-0 min-w-0 flex-1" triggerClassName={dropdownControl} menuClassName={dropdownMenu} aria-label={t("datePicker.minute")}
              value={selectedTime.slice(3, 5)} options={Array.from({ length: 60 }, (_, minute) => ({ value: pad(minute), label: pad(minute) }))}
              onChange={minute => setSelectedTime(`${selectedTime.slice(0, 2)}:${minute}`)} />
          </div>
          <p className="text-[10px] text-text-muted">{t("filters.timezone")}</p>
          {outsideRange && <p role="alert" className="text-[11px] text-rose-700 dark:text-rose-300">{t("filters.invalidRange")}</p>}
        </div>
      </div>
    </Modal>
  </div>;
}
