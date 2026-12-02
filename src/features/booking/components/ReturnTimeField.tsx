import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Clock } from "lucide-react";
import { useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";
import Modal from "@/components/common/Modal";
import { getFormatLocale } from "@/i18n/formatLocale";
import { deviceHandoverTime } from "../handoverTime";
import { deviceReturnTime, vietnamReturnTime } from "../returnTimePresentation";
import "./return-time.css";

const pad = (n: number) => String(n).padStart(2, "0");
const dateLabel = (value: string) => value.slice(0, 10).split("-").reverse().join("/");
const clamp = (value: string, min: string, max: string) => value < min ? min : value > max ? max : value;

function TimeUnitInput({ label, value, options, onChange }: {
  label: string; value: string; options: string[]; onChange: (value: string) => void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const selected = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState(false);
  function toggle() {
    if (!expanded) requestAnimationFrame(() => selected.current?.scrollIntoView({ block: "nearest" }));
    setExpanded(!expanded);
  }
  return <div className="checkout-time-unit" onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setExpanded(false);
  }}>
    <label htmlFor={id}>{label}</label>
    <div className="checkout-time-input">
      <input ref={input} id={id} role="combobox" aria-autocomplete="none" aria-expanded={expanded}
        aria-controls={`${id}-options`} aria-haspopup="listbox" inputMode="numeric" autoComplete="off"
        maxLength={2} value={value} onChange={event => { onChange(event.target.value.replace(/\D/g, "").slice(0, 2)); setExpanded(false); }}
        onKeyDownCapture={event => {
          if (event.key === "Escape" && expanded) { event.stopPropagation(); setExpanded(false); }
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            const current = options.indexOf(value.padStart(2, "0"));
            const next = current + (event.key === "ArrowDown" ? 1 : -1);
            onChange(options[Math.max(0, Math.min(options.length - 1, next))] ?? value);
          }
        }} />
      <button type="button" aria-label={label} aria-expanded={expanded} aria-controls={`${id}-options`}
        onClick={toggle}><ChevronDown size={16} aria-hidden="true" /></button>
    </div>
    {expanded && <div id={`${id}-options`} role="listbox" aria-label={label} className="checkout-time-options">
      {options.map(option => <button ref={option === value.padStart(2, "0") ? selected : undefined}
        type="button" role="option" aria-selected={option === value.padStart(2, "0")} key={option}
        onMouseDown={event => event.preventDefault()}
        onClick={() => { onChange(option); setExpanded(false); input.current?.focus(); }}>{option}</button>)}
    </div>}
  </div>;
}

export default function ReturnTimeField({ id, value, onChange, startDate, disabled = false }: {
  id?: string; value: string; onChange: (value: string) => void; startDate: string; disabled?: boolean;
}) {
  const { t } = useTranslation("booking"); const fallbackId = useId(); const fieldId = id ?? fallbackId;
  const [open, setOpen] = useState(false), [mode, setMode] = useState<"date" | "time">("date");
  const [draft, setDraft] = useState(""), [month, setMonth] = useState(""); const [error, setError] = useState("");
  const [hourText, setHourText] = useState("");
  const [minuteText, setMinuteText] = useState("");
  const minimum = vietnamReturnTime(startDate), maximum = vietnamReturnTime();
  const displayed = vietnamReturnTime(value);
  const day = draft.slice(0, 10), hour = draft.slice(11, 13), minute = draft.slice(14, 16);
  const [year, monthNumber] = month.split("-").map(Number);
  const calendar = new Date(Date.UTC(year || 2000, (monthNumber || 1) - 1, 1));
  const offset = (calendar.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(calendar.getUTCFullYear(), calendar.getUTCMonth() + 1, 0)).getUTCDate();
  const hours = Array.from({ length: 24 }, (_, n) => pad(n)).filter(h => `${day}T${h}:59` >= minimum && `${day}T${h}:00` <= maximum);
  const minutes = Array.from({ length: 60 }, (_, n) => pad(n)).filter(m => `${day}T${hourText.padStart(2, "0")}:${m}` >= minimum && `${day}T${hourText.padStart(2, "0")}:${m}` <= maximum);
  function show(next: "date" | "time") {
    const initial = clamp(displayed || maximum, minimum, maximum);
    setDraft(initial); setHourText(initial.slice(11, 13)); setMinuteText(initial.slice(14, 16));
    setMonth(initial.slice(0, 7)); setMode(next); setError(""); setOpen(true);
  }
  function update(next: string) {
    const bounded = clamp(next, minimum, maximum);
    setDraft(bounded); setHourText(bounded.slice(11, 13)); setMinuteText(bounded.slice(14, 16)); setError("");
  }
  function moveMonth(delta: number) {
    const next = new Date(Date.UTC(calendar.getUTCFullYear(), calendar.getUTCMonth() + delta, 1));
    setMonth(`${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}`);
  }
  function apply() {
    if (disabled) return;
    const candidate = `${day}T${hourText.padStart(2, "0")}:${minuteText.padStart(2, "0")}`;
    const date = new Date(`${candidate}:00+07:00`);
    if (!hourText || !minuteText || vietnamReturnTime(date) !== candidate || date.getTime() < new Date(startDate).getTime() || date.getTime() > Date.now()) { setError(t("checkout.editValidationTime")); return; }
    onChange(deviceReturnTime(candidate)); setOpen(false);
  }
  return <>
    <div id={fieldId} role="group" aria-labelledby={`${fieldId}-label`} className="checkout-time-field">
      <p id={`${fieldId}-label`} className="checkout-time-label">{t("timePicker.title")}</p>
      <div className="checkout-time-fields">
        <button type="button" disabled={disabled} aria-label={t("timePicker.chooseDate")} aria-haspopup="dialog" onClick={() => show("date")}><CalendarDays size={17} aria-hidden="true" /><span>{dateLabel(displayed)}</span></button>
        <button type="button" disabled={disabled} aria-label={t("timePicker.chooseTime")} aria-haspopup="dialog" onClick={() => show("time")}><Clock size={17} aria-hidden="true" /><span>{displayed.slice(11, 16)}</span></button>
      </div>
      <div className="checkout-time-caption"><span>{t("timePicker.timezone")}</span><button type="button" disabled={disabled} onClick={() => onChange(deviceHandoverTime())}>{t("inspection.useCurrentTime")}</button></div>
    </div>
    <Modal isOpen={open} title={t("timePicker.title")} onClose={() => setOpen(false)} className="checkout-time-dialog">
      <div className="checkout-time-picker">
        <p className="checkout-time-range">{t("timePicker.range", { date: dateLabel(minimum), time: minimum.slice(11, 16) })}</p>
        <div className="checkout-time-tabs" role="group" aria-label={t("timePicker.title")}><button type="button" aria-pressed={mode === "date"} onClick={() => setMode("date")}>{dateLabel(draft)}</button><button type="button" aria-pressed={mode === "time"} onClick={() => setMode("time")}>{hourText || "--"}:{minuteText || "--"}</button></div>
        {mode === "date" ? <>
          <div className="checkout-time-month"><button type="button" aria-label={t("timePicker.previousMonth")} disabled={month <= minimum.slice(0, 7)} onClick={() => moveMonth(-1)}><ChevronLeft size={18} /></button><strong>{calendar.toLocaleDateString(getFormatLocale(), { month: "long", year: "numeric", timeZone: "UTC" })}</strong><button type="button" aria-label={t("timePicker.nextMonth")} disabled={month >= maximum.slice(0, 7)} onClick={() => moveMonth(1)}><ChevronRight size={18} /></button></div>
          <div className="checkout-time-calendar">{Array.from({ length: 7 }, (_, n) => <span className="checkout-time-weekday" key={`w-${n}`}>{t(`timePicker.weekdays.${n}`)}</span>)}
            {Array.from({ length: offset }, (_, n) => <span key={`empty-${n}`} />)}
            {Array.from({ length: days }, (_, n) => { const date = `${month}-${pad(n + 1)}`; return <button key={date} type="button" aria-label={dateLabel(date)} aria-pressed={date === day} disabled={date < minimum.slice(0, 10) || date > maximum.slice(0, 10)} onClick={() => { update(`${date}T${hour}:${minute}`); setMode("time"); }}>{n + 1}</button>; })}
          </div>
        </> : <>
          <div className="checkout-time-selects">
            <TimeUnitInput label={t("timePicker.hour")} value={hourText} options={hours} onChange={value => { setHourText(value); setError(""); }} />
            <span aria-hidden="true">:</span>
            <TimeUnitInput label={t("timePicker.minute")} value={minuteText} options={minutes} onChange={value => { setMinuteText(value); setError(""); }} />
          </div>
          <p className="checkout-time-input-hint">{t("timePicker.inputHint")}</p>
        </>}
        {error ? <p role="alert" className="checkout-time-error">{error}</p> : null}
        <p className="checkout-time-summary"><CalendarDays size={16} aria-hidden="true" />{dateLabel(draft)} · {hourText || "--"}:{minuteText || "--"}</p>
        <Button disabled={disabled} className="checkout-time-apply" onClick={() => mode === "date" ? setMode("time") : apply()}>{t(mode === "date" ? "timePicker.next" : "timePicker.apply")}</Button>
      </div>
    </Modal>
  </>;
}
