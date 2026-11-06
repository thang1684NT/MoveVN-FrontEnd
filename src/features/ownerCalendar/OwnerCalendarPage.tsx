import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ArrowRight, CalendarDays, Car, ChevronLeft, ChevronRight, Clock3, RefreshCw, Search, ShieldCheck, X } from "lucide-react";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Pagination from "@/components/common/Pagination";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { bookingStatusLabel } from "@/features/booking/bookingStatus";
import { getApiErrorMessage } from "@/services/apiClient";
import { calendarDays, dateShift, dateTime, eventColors, eventsOnDay, periodFor, shortDate, validDates, vietnamToday, type CalendarEvent, type CalendarFilters, type CalendarVehicle, type FleetCalendar } from "./calendarModel";
import { getFleetCalendar } from "./service";

const control = "min-w-0 rounded-xl border border-ui-border bg-surface-card px-3 py-2.5 text-sm text-text-primary outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20";

export default function OwnerCalendarPage() {
  const userId = useAuthStore(state => state.user?.userId);
  return <Calendar key={userId} />;
}

function Calendar() {
  const { t } = useTranslation("owner");
  const [mode, setMode] = useState<"week" | "month">("week");
  const [filters, setFilters] = useState<CalendarFilters>(() => ({ ...periodFor("week", vietnamToday()), keyword: "", vehicleType: "", state: "", page: 1, pageSize: 10 }));
  const [draft, setDraft] = useState({ keyword: "", vehicleType: "" });
  const [fromDraft, setFromDraft] = useState(filters.fromDate);
  const [toDraft, setToDraft] = useState(filters.toDate);
  const [data, setData] = useState<FleetCalendar | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dateError, setDateError] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [selection, setSelection] = useState<{ vehicle: CalendarVehicle; day: string } | null>(null);
  const detailRef = useRef<HTMLElement>(null);
  useEffect(() => { if (selection) detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }, [selection]);
  const days = useMemo(() => calendarDays(filters.fromDate, filters.toDate), [filters.fromDate, filters.toDate]);
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError(null); setSelection(null);
    void getFleetCalendar(filters, controller.signal).then(value => {
      if (controller.signal.aborted) return;
      const last = Math.max(1, Math.ceil(value.vehicles.totalCount / filters.pageSize));
      if (filters.page > last) { setFilters(old => ({ ...old, page: last })); return; }
      setData(value);
    }).catch(err => { if (!controller.signal.aborted) setError(getApiErrorMessage(err, t("calendar.errors.load"))); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [filters, refresh, t]);

  function changePeriod(nextMode: "week" | "month", anchor: string) {
    const period = periodFor(nextMode, anchor);
    if (!validDates(period.fromDate, period.toDate)) return;
    setMode(nextMode); setFromDraft(period.fromDate); setToDraft(period.toDate); setDateError(null); setFilters(old => ({ ...old, ...period, page: 1 }));
  }
  function movePeriod(direction: number) {
    if (mode === "week") changePeriod(mode, dateShift(filters.fromDate, direction * 7));
    else { const d = new Date(filters.fromDate + "T00:00:00Z"); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + direction); changePeriod(mode, d.toISOString().slice(0, 10)); }
  }
  function apply(event: FormEvent) {
    event.preventDefault();
    if (!validDates(fromDraft, toDraft)) { setDateError(t("calendar.errors.invalidDates")); return; }
    setDateError(null); setFilters(old => ({ ...old, ...draft, keyword: draft.keyword.trim(), fromDate: fromDraft, toDate: toDraft, page: 1 }));
  }
  const summary = data?.summary;
  const selectedVehicle = selection ? data?.vehicles.items.find(v => v.vehicleId === selection.vehicle.vehicleId) : null;
  const selectedEvents = selectedVehicle && selection ? eventsOnDay(selectedVehicle.events, selection.day) : [];
  return <div className="mx-auto w-full min-w-0 max-w-7xl space-y-5">
    <DashboardHeader eyebrow={t("calendar.header.eyebrow")} title={t("calendar.header.title")} description={t("calendar.header.description")}
      actions={<><Link to="/owner/bookings" className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-ui-border px-4 text-sm font-semibold text-text-primary">{t("calendar.actions.manageBookings")}<ArrowRight className="h-4 w-4" /></Link><Button variant="secondary" disabled={loading} onClick={() => setRefresh(value => value + 1)}><RefreshCw className="h-4 w-4" />{t("calendar.actions.refresh")}</Button></>} />
    <form onSubmit={apply} aria-label={t("calendar.filter.aria")} className="space-y-4 rounded-2xl border border-ui-border bg-surface-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex gap-1 rounded-xl bg-surface-subtle p-1">{(["week", "month"] as const).map(value => <button key={value} type="button" aria-pressed={mode === value} onClick={() => changePeriod(value, filters.fromDate)} className={`min-h-10 rounded-lg px-4 text-sm font-semibold ${mode === value ? "bg-brand-600 text-white shadow-sm" : "text-text-secondary"}`}>{value === "week" ? t("calendar.period.week") : t("calendar.period.month")}</button>)}</div>
        <div className="flex items-center gap-2"><Button type="button" size="icon" variant="outline" aria-label={t("calendar.period.previous")} onClick={() => movePeriod(-1)}><ChevronLeft className="h-4 w-4" /></Button><Button type="button" variant="outline" onClick={() => changePeriod(mode, vietnamToday())}>{t("calendar.period.today")}</Button><Button type="button" size="icon" variant="outline" aria-label={t("calendar.period.next")} onClick={() => movePeriod(1)}><ChevronRight className="h-4 w-4" /></Button></div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1.2fr_1fr_auto]">
        <label className="space-y-1 text-xs font-semibold text-text-secondary">{t("calendar.filter.fromDate")}<input type="date" min="2000-01-01" max="2100-12-31" value={fromDraft} onChange={e => setFromDraft(e.target.value)} className={`${control} block w-full`} /></label>
        <label className="space-y-1 text-xs font-semibold text-text-secondary">{t("calendar.filter.toDate")}<input type="date" min="2000-01-01" max="2100-12-31" value={toDraft} onChange={e => setToDraft(e.target.value)} className={`${control} block w-full`} /></label>
        <label className="space-y-1 text-xs font-semibold text-text-secondary">{t("calendar.filter.search")}<input maxLength={100} placeholder={t("calendar.filter.searchPlaceholder")} value={draft.keyword} onChange={e => setDraft(old => ({ ...old, keyword: e.target.value }))} className={`${control} block w-full`} /></label>
        <label className="space-y-1 text-xs font-semibold text-text-secondary">{t("calendar.filter.vehicleType")}<select aria-label={t("calendar.filter.vehicleType")} value={draft.vehicleType} onChange={e => setDraft(old => ({ ...old, vehicleType: e.target.value }))} className={`${control} block w-full`}><option value="">{t("calendar.filter.all")}</option><option value="Car">{t("calendar.filter.car")}</option><option value="Motorbike">{t("calendar.filter.motorbike")}</option></select></label>
        <Button type="submit" className="self-end"><Search className="h-4 w-4" />{t("calendar.filter.apply")}</Button>
      </div>
      {dateError && <p role="alert" className="text-sm text-rose-600 dark:text-rose-300">{dateError}</p>}
    </form>
    {error && <div role="alert" className="space-y-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200"><p>{error}</p><Button size="sm" variant="secondary" onClick={() => setRefresh(value => value + 1)}>{t("calendar.actions.retry")}</Button></div>}
    {loading ? <div role="status" aria-label={t("calendar.errors.loading")} className="flex min-h-64 items-center justify-center"><LoadingSpinner /></div> : !error && data && summary && <>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-6">
        {[{ label: t("calendar.summary.available"), value: summary.available, state: "Available", color: "text-emerald-600 dark:text-emerald-300" }, { label: t("calendar.summary.rented"), value: summary.rented, state: "Rented", color: "text-violet-600 dark:text-violet-300" },
          { label: t("calendar.summary.pickups"), value: summary.pickupsNext24Hours, state: "", color: "text-sky-600 dark:text-sky-300" }, { label: t("calendar.summary.returns"), value: summary.returnsNext24Hours, state: "", color: "text-teal-600 dark:text-teal-300" },
          { label: t("calendar.summary.overdue"), value: summary.overdue, state: "Overdue", color: "text-rose-600 dark:text-rose-300" }, { label: t("calendar.summary.blocked"), value: summary.blocked, state: "Blocked", color: "text-orange-600 dark:text-orange-300" }].map(item => <article key={item.label} aria-label={item.label} className="rounded-xl border border-ui-border bg-surface-card p-4"><p className="text-xs font-medium text-text-secondary">{item.label}</p><p className={`mt-2 text-3xl font-bold ${item.color}`}>{item.value}</p>{item.state && <button type="button" onClick={() => setFilters(old => ({ ...old, state: item.state, page: 1 }))} className="mt-2 text-xs font-semibold text-brand-700 underline dark:text-brand-300">{t("calendar.summary.filterGroup")}</button>}</article>)}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-text-secondary"><p className="flex items-center gap-1.5"><ShieldCheck className="h-4 w-4" />{t("calendar.summary.vehicles", { count: summary.vehicles, time: dateTime(data.generatedAt) })}</p><label className="flex items-center gap-2">{t("calendar.summary.statusFilter")}<select aria-label={t("calendar.summary.statusFilter")} value={filters.state} onChange={e => setFilters(old => ({ ...old, state: e.target.value, page: 1 }))} className={control}><option value="">{t("calendar.filter.all")}</option>{(["Available", "Rented", "Reserved", "Pending", "Preparing", "Blocked", "Unavailable", "Overdue"] as const).map(value => <option key={value} value={value}>{t(`calendar.states.${value}`)}</option>)}</select></label></div>
      <section className="min-w-0 overflow-hidden rounded-2xl border border-ui-border bg-surface-card">
        <div className="space-y-3 border-b border-ui-border p-4 sm:p-5"><h2 className="flex items-center gap-2 font-semibold text-text-primary"><CalendarDays className="h-5 w-5 text-brand-600" />{t("calendar.grid.heading", { from: data.fromDate.split("-").reverse().join("/"), to: data.toDate.split("-").reverse().join("/") })}</h2><p className="text-xs leading-5 text-text-secondary">{t("calendar.grid.description")}</p><div className="flex flex-wrap gap-2">{(Object.keys(eventColors) as CalendarEvent["kind"][]).map(kind => <span key={kind} className={`rounded-md border px-2 py-1 text-xs ${eventColors[kind]}`}>{t(`calendar.events.${kind}`)}</span>)}</div></div>
        {data.vehicles.items.length === 0 ? <div className="space-y-3 p-10 text-center"><Car className="mx-auto h-9 w-9 text-text-secondary" /><p className="font-semibold text-text-primary">{t("calendar.grid.emptyTitle")}</p><p className="text-sm text-text-secondary">{t("calendar.grid.emptyDescription")}</p><Link to="/owner/vehicles/add" className="inline-flex text-sm font-semibold text-brand-700 dark:text-brand-300">{t("calendar.grid.addVehicle")}</Link></div>
          : <div role="region" aria-label={t("calendar.grid.regionAria")} tabIndex={0} className="max-w-full scroll-px-4 overflow-x-auto focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500">
            <table className="w-full border-separate border-spacing-0 text-left text-xs" style={{ minWidth: 190 + days.length * (mode === "month" ? 80 : 110) }}>
              <thead><tr><th scope="col" className="sm:sticky sm:left-0 z-[2] w-32 min-w-32 sm:w-[190px] sm:min-w-[190px] border-b border-r border-ui-border bg-surface-subtle p-4 font-semibold text-text-primary">{t("calendar.grid.vehicleColumn")}</th>{days.map(day => <th scope="col" key={day} className={`border-b border-r border-ui-border p-3 text-center font-semibold ${day === vietnamToday() ? "bg-brand-100 text-brand-800 dark:bg-brand-950 dark:text-brand-200" : "bg-surface-subtle text-text-secondary"}`}><span className="block">{new Intl.DateTimeFormat("vi-VN", { weekday: "short", timeZone: "UTC" }).format(new Date(day))}</span><span className="mt-1 block text-sm">{shortDate(day)}</span></th>)}</tr></thead>
              <tbody>{data.vehicles.items.map(vehicle => <tr key={vehicle.vehicleId}>
                <th scope="row" className="sm:sticky sm:left-0 z-[1] w-32 min-w-32 max-w-32 sm:w-[190px] sm:min-w-[190px] sm:max-w-[190px] border-b border-r border-ui-border bg-surface-card p-3 align-top"><Link to={`/owner/vehicles/${vehicle.vehicleId}`} className="font-bold text-brand-700 hover:underline dark:text-brand-300">{vehicle.licensePlate}</Link><p className="mt-1 break-words font-medium text-text-primary">{vehicle.name}</p><p className={`mt-2 font-semibold ${vehicle.nowState === "Overdue" ? "text-rose-600 dark:text-rose-300" : vehicle.nowState === "Available" ? "text-emerald-600 dark:text-emerald-300" : "text-text-secondary"}`}>{t(`calendar.states.${vehicle.nowState}`)}</p>{vehicle.activeBookingId && <Link to={`/owner/bookings/${vehicle.activeBookingId}`} className="mt-2 block break-all font-normal text-brand-700 underline dark:text-brand-300">{vehicle.activeBookingCode}</Link>}</th>
                {days.map(day => { const events = eventsOnDay(vehicle.events, day); return <td key={day} className={`border-b border-r border-ui-border p-1.5 align-top ${day === vietnamToday() ? "bg-brand-50/30 dark:bg-brand-950/10" : ""}`}><button type="button" aria-label={t("calendar.grid.cellAria", { plate: vehicle.licensePlate, day, count: events.length })} aria-pressed={selection?.vehicle.vehicleId === vehicle.vehicleId && selection.day === day} onClick={() => setSelection({ vehicle, day })} className="flex min-h-28 w-full scroll-mt-24 scroll-mb-28 flex-col gap-1 rounded-lg p-1 text-left outline-none transition hover:bg-surface-subtle focus-visible:ring-2 focus-visible:ring-brand-500">
                  {events.length ? <>{events.slice(0, 3).map(event => <span key={event.id} className={`block max-w-full rounded-md border px-1.5 py-1.5 font-medium ${eventColors[event.kind]}`}><span className="block">{t(`calendar.events.${event.kind}`)}</span>{mode === "week" && <span className="mt-0.5 block break-all text-caption opacity-80">{event.bookingCode ?? t("calendar.grid.blockedByOwner")}</span>}</span>)}{events.length > 3 && <span className="p-1 text-text-secondary">{t("calendar.grid.moreItems", { count: events.length - 3 })}</span>}</> : <span className="m-auto text-center text-caption font-normal text-text-secondary">{t("calendar.grid.noEvents")}</span>}
                </button></td>; })}
              </tr>)}</tbody>
            </table>
          </div>}
        <Pagination page={filters.page} totalPages={Math.ceil(data.vehicles.totalCount / filters.pageSize)} onPageChange={page => setFilters(old => ({ ...old, page }))} />
      </section>
      {selection && selectedVehicle && <section ref={detailRef} aria-label={t("calendar.detail.aria")} className="scroll-mt-24 rounded-2xl border border-brand-200 bg-surface-card p-5 dark:border-brand-800"><div className="mb-4 flex items-start justify-between gap-3"><div><h2 className="font-semibold text-text-primary">{selectedVehicle.licensePlate} · {shortDate(selection.day)}</h2><p className="mt-1 text-sm text-text-secondary">{selectedVehicle.name}</p></div><Button variant="ghost" size="icon" aria-label={t("calendar.detail.close")} onClick={() => setSelection(null)}><X className="h-4 w-4" /></Button></div>
        {selectedEvents.length === 0 ? <p className="text-sm text-text-secondary">{t("calendar.detail.empty")}</p> : <div className="grid gap-3 md:grid-cols-2">{selectedEvents.map(event => <div key={event.id} className={`space-y-3 rounded-xl border p-4 ${eventColors[event.kind]}`}><p className="font-semibold">{event.label}</p><p className="flex items-start gap-2 text-xs leading-5"><Clock3 className="mt-0.5 h-4 w-4 shrink-0" /><span>{dateTime(event.startAt)} → {dateTime(event.endAt)}<br />{t("calendar.detail.endTimeNote")}</span></p>{event.bookingStatus && <p className="text-xs">{t("calendar.detail.status", { status: bookingStatusLabel(event.bookingStatus) })}{event.kind === "Booking" ? t("calendar.detail.estimatedReturn") : ""}{event.estimatedReturn && t("calendar.detail.noActualReturn")}</p>}{event.bookingId && <Link to={`/owner/bookings/${event.bookingId}`} className="inline-flex min-h-9 items-center gap-2 text-sm font-semibold underline">{t("calendar.detail.openBooking", { code: event.bookingCode })}<ArrowRight className="h-4 w-4" /></Link>}</div>)}</div>}
        <Link to={`/owner/vehicles/${selectedVehicle.vehicleId}`} className="mt-4 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-brand-700 dark:text-brand-300">{t("calendar.detail.manageBlockedDates")}<ArrowRight className="h-4 w-4" /></Link>
      </section>}
      <p className="flex items-start gap-2 rounded-xl bg-surface-subtle p-4 text-xs leading-5 text-text-secondary"><Clock3 className="mt-0.5 h-4 w-4 shrink-0" />{t("calendar.footer", { minutes: data.turnaroundMinutes })}</p>
      <Link to="/owner" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-brand-700 dark:text-brand-300"><ArrowLeft className="h-4 w-4" />{t("calendar.backToOverview")}</Link>
    </>}
  </div>;
}
