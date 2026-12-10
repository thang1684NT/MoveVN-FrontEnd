import { Check, ChevronDown, Search } from "lucide-react";
import { memo, useEffect, useId, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { BookingResponse } from "@/features/booking/types";
import { getFormatLocale } from "@/i18n/formatLocale";

const RESULT_PAGE_SIZE = 40;
const searchText = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();

function DisputeBookingPicker({ bookings, value, onChange, loading }: {
  bookings: BookingResponse[];
  value: string;
  onChange: (value: string) => void;
  loading: boolean;
}) {
  const { t } = useTranslation("disputes");
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [limit, setLimit] = useState(RESULT_PAGE_SIZE);
  const options = useMemo(() => bookings.map(booking => ({
    booking,
    search: searchText([booking.bookingCode, booking.vehicleName, booking.vehicleDetails?.licensePlate, booking.ownerName, booking.customerName].filter(Boolean).join(" ")),
  })), [bookings]);
  const filtered = useMemo(() => {
    const words = searchText(query).trim().split(/\s+/).filter(Boolean);
    return options.filter(option => words.every(word => option.search.includes(word)));
  }, [options, query]);
  const visible = filtered.slice(0, limit);
  const selected = bookings.find(booking => String(booking.id) === value);
  const locale = getFormatLocale();
  const date = useMemo(() => new Intl.DateTimeFormat(locale, {
    day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
  }), [locale]);
  const formatDate = (value?: string) => {
    const parsed = new Date(value ?? "");
    return Number.isNaN(parsed.getTime()) ? "—" : date.format(parsed);
  };

  useEffect(() => {
    if (open) search.current?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    root.current?.querySelector<HTMLElement>(`[data-booking-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);

  function choose(booking: BookingResponse) {
    onChange(String(booking.id));
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }

  function showOptions() {
    setQuery("");
    const index = Math.max(0, options.findIndex(option => String(option.booking.id) === value));
    setLimit(RESULT_PAGE_SIZE);
    setActive(index < RESULT_PAGE_SIZE ? index : 0);
    setOpen(true);
  }

  return <div ref={root} className="dispute-booking-picker" onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }} onKeyDownCapture={event => {
    if (open && event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      trigger.current?.focus({ preventScroll: true });
    }
  }}>
    <span id={`${id}-label`} className="dispute-create-label">{t("create.bookingLabel")}</span>
    <button ref={trigger} type="button" disabled={loading} aria-labelledby={`${id}-label`} aria-describedby={`${id}-value`}
      aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? `${id}-options` : undefined}
      className="dispute-booking-trigger" onClick={() => open ? setOpen(false) : showOptions()} onKeyDown={event => {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); showOptions(); }
      }}>
      <span id={`${id}-value`}>{loading ? t("create.bookingLoading") : selected ? <><strong>{selected.bookingCode}</strong><span>{selected.vehicleName || t("create.vehicleFallback")}</span></> : t("create.bookingPlaceholder")}</span>
      <ChevronDown aria-hidden="true" size={15} />
    </button>
    {open && <div className="dispute-booking-menu">
      <div className="dispute-booking-search">
        <Search aria-hidden="true" size={15} />
        <input ref={search} role="combobox" aria-label={t("create.bookingSearch")} aria-autocomplete="list" aria-expanded="true"
          aria-controls={`${id}-options`} aria-activedescendant={visible[active] ? `${id}-option-${visible[active].booking.id}` : undefined}
          placeholder={t("create.bookingSearch")} value={query} onChange={event => { setQuery(event.target.value); setActive(0); setLimit(RESULT_PAGE_SIZE); }}
          onKeyDown={event => {
            let next = active;
            if (event.key === "ArrowDown") next = Math.min(filtered.length - 1, active + 1);
            else if (event.key === "ArrowUp") next = Math.max(0, active - 1);
            else if (event.key === "Enter") {
              event.preventDefault();
              if (filtered[active]) choose(filtered[active].booking);
              return;
            } else return;
            event.preventDefault();
            setActive(Math.max(0, next));
            if (next >= limit) setLimit(current => current + RESULT_PAGE_SIZE);
          }} />
      </div>
      <div id={`${id}-options`} role="listbox" aria-labelledby={`${id}-label`} className="dispute-booking-options">
        {visible.map(({ booking }, index) => <button key={booking.id} id={`${id}-option-${booking.id}`} data-booking-index={index}
          type="button" role="option" tabIndex={-1} aria-selected={String(booking.id) === value} data-active={index === active}
          className="dispute-booking-option" onMouseDown={event => event.preventDefault()} onClick={() => choose(booking)}>
           <span><span className="dispute-booking-option-title"><strong>{booking.bookingCode}</strong><span>{booking.vehicleName || t("create.vehicleFallback")}</span></span>
             {(booking.ownerName || booking.customerName) && <span className="dispute-booking-participants">
               {booking.ownerName && <span><strong>{t("create.ownerLabel")}:</strong> {booking.ownerName}</span>}
               {booking.customerName && <span><strong>{t("create.customerLabel")}:</strong> {booking.customerName}</span>}
             </span>}
             <small>{formatDate(booking.startDate)} → {formatDate(booking.endDate)}</small></span>
          {String(booking.id) === value && <Check aria-hidden="true" size={15} />}
        </button>)}
      </div>
      <div className="dispute-booking-results" role="status">
        <span>{t(filtered.length ? "create.bookingResults" : "create.bookingNoResults", { count: filtered.length })}</span>
        {visible.length < filtered.length && <button type="button" onClick={() => setLimit(current => current + RESULT_PAGE_SIZE)}>{t("create.bookingShowMore")}</button>}
      </div>
    </div>}
  </div>;
}

export default memo(DisputeBookingPicker);
