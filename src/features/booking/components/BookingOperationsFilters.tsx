import { CalendarRange, FilterX, Info, Search, SlidersHorizontal } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";
import FormDropdown from "@/components/common/FormDropdown";
import { OperationsFilterPanel } from "@/components/operations/OperationsPanel";
import BookingOperationsDateTimePicker from "./BookingOperationsDateTimePicker";
import type { BookingOperationsFilters as Filters } from "../bookingOperations";
import type { BookingDateBasis } from "../types";

const control = "ui-control h-10 !min-h-10 w-full min-w-0 px-3 text-xs outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 dark:[color-scheme:dark] dark:focus:ring-brand-950";
const dropdownControl = `${control} !text-[11px]`;
const dropdownMenu = "[&_[data-dropdown-option]]:!text-[11px] [&_input]:!text-[11px] [&_p]:!text-[11px]";
const dateBases: BookingDateBasis[] = ["RentalPeriod", "ScheduledPickup", "ScheduledReturn", "RecordedRental", "PickupConfirmed", "ActualReturn", "Created"];

export default function BookingOperationsFilters({ value, onChange, onApply, onClear, error, busy, statusOptions, audience = "operations" }: {
  value: Filters; onChange: (value: Filters) => void; onApply: () => void; onClear: () => void;
  error?: string; busy: boolean; statusOptions: { value: string; label: string }[];
  audience?: "operations" | "owner" | "customer";
}) {
  const { t } = useTranslation("booking", { keyPrefix: "listUi" });
  const [expanded, setExpanded] = useState(false);
  const filterId = useId();
  const compactMobile = audience !== "operations";
  const collapsed = compactMobile && !expanded ? "hidden sm:grid" : "grid";
  const hasFilters = Boolean(value.status || value.vehicleType || value.depositStatus || value.fromAt || value.toAt || value.dateBasis !== "RentalPeriod");
  const availableDateBases = audience === "customer" ? dateBases.filter(basis => ["RentalPeriod", "ScheduledPickup", "ScheduledReturn", "Created"].includes(basis)) : dateBases;
  const label = "grid min-w-0 gap-1.5 text-[11px] font-medium text-text-secondary";
  const preset = (days: number | "month") => {
    const date = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
    const start = new Date(`${date}T00:00:00+07:00`);
    let from = date, to = date;
    if (days === "month") {
      from = date.slice(0, 8) + "01";
      const [year, month] = date.split("-").map(Number);
      to = date.slice(0, 8) + new Date(Date.UTC(year, month, 0)).getUTCDate();
    } else {
      start.setUTCDate(start.getUTCDate() + days - 1);
      to = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" }).format(start);
    }
    onChange({ ...value, fromAt: `${from}T00:00`, toAt: `${to}T23:59` });
  };
  return <OperationsFilterPanel title={t("filters.title")} action={compactMobile && <button type="button" className="inline-flex items-center gap-1.5 rounded-md border border-ui-border px-2 py-1 text-[11px] text-text-secondary sm:hidden" aria-expanded={expanded} aria-controls={filterId} onClick={() => setExpanded(current => !current)}><SlidersHorizontal className="h-3.5 w-3.5" />{t(expanded ? "filters.collapse" : "filters.expand")}{hasFilters && <span className="h-1.5 w-1.5 rounded-full bg-brand-600" />}</button>}>
    <form className="min-w-0 space-y-3" aria-label={t("filters.aria")} onSubmit={event => { event.preventDefault(); onApply(); }}>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(220px,2fr)_minmax(140px,1fr)_minmax(115px,.8fr)_minmax(130px,1fr)]">
        <label className={label}>{t("filters.search")}<span className="relative block"><Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-text-muted" /><input
          className={`${control} pl-9`} type="search" value={value.keyword} maxLength={200}
          placeholder={t(audience === "operations" ? "searchPlaceholder" : `member.${audience}.searchPlaceholder`)} title={audience === "customer" ? undefined : t("filters.plateHint")}
          onChange={event => onChange({ ...value, keyword: event.target.value })} /></span></label>
        <div className={`${label} ${compactMobile && !expanded ? "hidden sm:grid" : ""}`}><span>{t("filters.status")}</span><FormDropdown className="!mt-0" triggerClassName={dropdownControl} menuClassName={dropdownMenu} aria-label={t("filters.status")}
          value={value.status} onChange={status => onChange({ ...value, status })} options={statusOptions} /></div>
        <div className={`${label} ${compactMobile && !expanded ? "hidden sm:grid" : ""}`}><span>{t("filters.vehicleType")}</span><FormDropdown className="!mt-0" triggerClassName={dropdownControl} menuClassName={dropdownMenu} aria-label={t("filters.vehicleType")}
          value={value.vehicleType} onChange={vehicleType => onChange({ ...value, vehicleType })}
          options={[{ value: "", label: t("filters.allVehicles") }, { value: "Car", label: t("filters.car") }, { value: "Motorbike", label: t("filters.motorbike") }]} /></div>
        <div className={`${label} ${compactMobile && !expanded ? "hidden sm:grid" : ""}`}><span>{t("filters.deposit")}</span><FormDropdown className="!mt-0" triggerClassName={dropdownControl} menuClassName={dropdownMenu} aria-label={t("filters.deposit")}
          value={value.depositStatus} onChange={depositStatus => onChange({ ...value, depositStatus })}
          options={[{ value: "", label: t("filters.allPayments") }, ...["Paid", "Partial", "Unpaid"].map(status => ({ value: status, label: t(`filters.deposit${status}`) }))]} /></div>
      </div>
      <div id={filterId} className={`${collapsed} items-end gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(180px,1fr)_minmax(180px,1fr)_minmax(180px,1fr)_auto]`}>
        <div className={label}><span>{t("filters.dateBasis")}</span><FormDropdown className="!mt-0" triggerClassName={`${dropdownControl} text-brand-700 dark:text-brand-300`} menuClassName={dropdownMenu} aria-label={t("filters.dateBasis")}
          value={value.dateBasis} onChange={dateBasis => onChange({ ...value, dateBasis: dateBasis as BookingDateBasis })}
          options={availableDateBases.map(basis => ({ value: basis, label: t(`dateBasis.${basis}`) }))} /></div>
        <BookingOperationsDateTimePicker label={t("filters.from")} value={value.fromAt} defaultTime="00:00" max={value.toAt || undefined} onChange={fromAt => onChange({ ...value, fromAt })} />
        <BookingOperationsDateTimePicker label={t("filters.to")} value={value.toAt} defaultTime="23:59" min={value.fromAt || undefined} onChange={toAt => onChange({ ...value, toAt })} />
        <div className="flex items-center gap-2"><Button type="submit" disabled={busy} className="h-10 !min-h-10 text-xs">{t("filters.apply")}</Button><button type="button" onClick={onClear} className={`${control} !w-10 shrink-0 !px-0`} aria-label={t("filters.clear")} title={t("filters.clear")}><FilterX className="mx-auto h-4 w-4" /></button></div>
      </div>
      <div className={`${compactMobile && !expanded ? "hidden sm:flex" : "flex"} flex-wrap items-center justify-between gap-2 border-t border-dashed border-ui-border pt-2`}>
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-text-muted"><CalendarRange className="h-3.5 w-3.5" /><span>{t("filters.quick")}</span>{[[1, "today"], [7, "week"], ["month", "month"]].map(([days, key]) => <button key={key} type="button" onClick={() => preset(days as number | "month")} className="rounded px-2 py-1 text-brand-700 hover:bg-brand-50 dark:text-brand-300 dark:hover:bg-brand-950/30">{t(`filters.${key}`)}</button>)}</div>
        <span className="text-[10px] text-text-muted">{t("filters.timezone")}</span>
      </div>
      {compactMobile && !expanded && <div className="flex items-center gap-2 sm:hidden"><Button type="submit" size="sm" className="!text-[11px]" disabled={busy}>{t("filters.apply")}</Button>{(hasFilters || value.keyword) && <button type="button" onClick={onClear} className="text-[11px] text-text-muted underline underline-offset-2">{t("filters.clear")}</button>}</div>}
      {value.dateBasis === "RecordedRental" && <div className={`${compactMobile && !expanded ? "hidden sm:flex" : "flex"} items-start gap-2 rounded-md border border-brand-100 bg-brand-50/50 p-3 text-[11px] leading-5 text-text-secondary dark:border-brand-900 dark:bg-brand-950/20`}><Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600" /><p>{t("filters.recordedHelp")}</p></div>}
      {error && <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">{error}</p>}
    </form>
  </OperationsFilterPanel>;
}
