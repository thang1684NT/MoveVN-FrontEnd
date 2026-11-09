import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertCircle, ArrowLeft, CalendarDays, Camera, Car, CheckCircle2, Clock3, Download, ExternalLink, FileText, Fuel, Gauge, History, LogIn, LogOut, MapPin, ReceiptText, ShieldCheck, UserRound, Wallet, type LucideIcon } from "lucide-react";
import Button from "@/components/common/Button";
import SectionPanel from "@/components/dashboard/SectionPanel";
import { getBookingById, getInspectionReports } from "@/features/booking/bookingService";
import type { BookingResponse, InspectionReportResponse } from "@/features/booking/types";
import { downloadContractPdf, getContractContent, getContractsByBooking } from "@/features/contract/contractService";
import type { ContractContent, ContractItem } from "@/features/contract/types";
import ContractContentModal from "@/features/contract/components/ContractContentModal";
import { getApiErrorMessage } from "@/services/apiClient";
import i18n from "@/i18n";
import { getFormatLocale } from "@/i18n/formatLocale";
import { bookingReportLabels, moneyFormat, numberFormat, reportDateTime, safeReportUrl } from "../reportUtils";
import { ExplorerState } from "./ExplorerCommon";

const panelClass = "rounded-xl shadow-sm";
const toneClasses = {
  brand: "border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-800 dark:bg-brand-950/40 dark:text-brand-300",
  emerald: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300",
  amber: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300",
  rose: "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300",
  neutral: "border-ui-border bg-surface-subtle text-text-secondary",
};
type Tone = keyof typeof toneClasses;
const t = (key: string, vars?: Record<string, string | number>) => i18n.t(key, { ns: "reporting", ...vars });
const translated = (keys: Record<string, string>): Record<string, string> => {
  const result: Record<string, string> = {};
  Object.entries(keys).forEach(([code, key]) => Object.defineProperty(result, code, { get: () => t(key), enumerable: true }));
  return result;
};
const contractLabels = translated({ Draft: "bookingDetail.contractStatus.Draft", PendingSigning: "bookingDetail.contractStatus.PendingSigning", Overdue: "bookingDetail.contractStatus.Overdue", Active: "bookingDetail.contractStatus.Active", Completed: "bookingDetail.contractStatus.Completed", Cancelled: "bookingDetail.contractStatus.Cancelled", Terminated: "bookingDetail.contractStatus.Terminated", Superseded: "bookingDetail.contractStatus.Superseded" });
const fuelLabels = translated({ Full: "bookingDetail.fuel.Full", Half: "bookingDetail.fuel.Half", Quarter: "bookingDetail.fuel.Quarter", ThreeQuarters: "bookingDetail.fuel.ThreeQuarters", Empty: "bookingDetail.fuel.Empty" });

function StatusPill({ label, tone = "neutral" }: { label: string; tone?: Tone }) {
  return <span className={`inline-flex max-w-full items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${toneClasses[tone]}`}><span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />{label}</span>;
}
function EmptyDetail({ icon: Icon, title, description }: { icon: LucideIcon; title: string; description: string }) {
  return <div className="flex flex-col items-center rounded-xl border border-dashed border-ui-border bg-surface-subtle/50 px-4 py-7 text-center"><span className="ops-card mb-3 grid h-11 w-11 place-items-center rounded-full border border-ui-border bg-surface-card text-text-secondary"><Icon className="h-5 w-5" /></span><p className="text-sm font-medium text-text-primary">{title}</p><p className="mt-1 max-w-sm text-xs leading-5 text-text-secondary">{description}</p></div>;
}
function PartyInfo({ label, name, id, owner = false }: { label: string; name: string; id: number; owner?: boolean }) {
  const initials = name.trim().split(/\s+/).filter(Boolean).slice(-2).map(part => part[0]).join("").toUpperCase();
  return <div className="flex min-w-0 items-start gap-3 rounded-xl border border-ui-border p-4"><span aria-hidden="true" className={`grid h-11 w-11 shrink-0 place-items-center rounded-full text-sm font-bold ${owner ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" : "bg-brand-50 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300"}`}>{initials || <UserRound className="h-5 w-5" />}</span><div className="min-w-0"><p className="text-xs text-text-secondary">{label}</p><p className="mt-1 break-words text-sm font-semibold leading-6">{name} <span className="whitespace-nowrap font-normal text-text-secondary">(#{id})</span></p></div></div>;
}
function SchedulePoint({ label, value, checkout = false }: { label: string; value: string; checkout?: boolean }) {
  const date = new Date(value);
  const valid = !Number.isNaN(date.getTime());
  return <div className={`rounded-xl border p-4 ${checkout ? "border-emerald-100 bg-emerald-50/50 dark:border-emerald-900/50 dark:bg-emerald-950/20" : "border-brand-100 bg-brand-50/50 dark:border-brand-900/50 dark:bg-brand-950/20"}`}><p className="flex items-center gap-2 text-xs font-medium text-text-secondary"><CalendarDays className="h-4 w-4" />{label}</p><p className="mt-2 text-xl font-bold tabular-nums">{valid ? date.toLocaleTimeString(getFormatLocale(), { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit" }) : "—"}</p><p className="mt-1 text-sm tabular-nums text-text-secondary">{valid ? date.toLocaleDateString(getFormatLocale(), { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric" }) : "—"}</p></div>;
}
function InspectionGroup({ title, reports, checkout = false }: { title: string; reports: InspectionReportResponse[]; checkout?: boolean }) {
  const Icon = checkout ? LogOut : LogIn;
  return <section className="min-w-0 overflow-hidden rounded-xl border border-ui-border">
    <div className={`flex items-center justify-between gap-3 border-b border-ui-border px-4 py-3 ${checkout ? "bg-emerald-50/50 dark:bg-emerald-950/20" : "bg-brand-50/50 dark:bg-brand-950/20"}`}><h3 className="flex items-center gap-2 text-sm font-semibold"><Icon className={`h-4 w-4 ${checkout ? "text-emerald-600 dark:text-emerald-400" : "text-brand-600 dark:text-brand-400"}`} />{title}</h3><span className="shrink-0 text-xs text-text-secondary">{t("bookingDetail.inspection.count", { count: reports.length })}</span></div>
    <div className="space-y-4 p-4">{!reports.length ? <EmptyDetail icon={Icon} title={checkout ? t("bookingDetail.inspection.emptyTitleReturn") : t("bookingDetail.inspection.emptyTitlePickup")} description={t("bookingDetail.inspection.emptyDescription")} /> : reports.map(inspection => {
      const images = inspection.images.filter(image => safeReportUrl(image.imageUrl));
      return <article key={inspection.id} className="space-y-4 [&:not(:first-child)]:border-t [&:not(:first-child)]:border-ui-border [&:not(:first-child)]:pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs text-text-secondary">{t("bookingDetail.inspection.record", { id: inspection.id, time: reportDateTime(inspection.createdAt) })}</p><StatusPill label={inspection.isCustomerConfirmed ? t("bookingDetail.inspection.customerConfirmed") : t("bookingDetail.inspection.customerUnconfirmed")} tone={inspection.isCustomerConfirmed ? "emerald" : "amber"} /></div>
        <dl className="grid grid-cols-2 gap-3"><div className="rounded-lg bg-surface-subtle p-3"><dt className="flex items-center gap-2 text-xs text-text-secondary"><Gauge className="h-4 w-4" />{t("bookingDetail.inspection.odometer")}</dt><dd className="mt-2 text-sm font-semibold tabular-nums">{inspection.odometerKm === null || inspection.odometerKm === undefined ? "—" : `${numberFormat.format(inspection.odometerKm)} km`}</dd></div><div className="rounded-lg bg-surface-subtle p-3"><dt className="flex items-center gap-2 text-xs text-text-secondary"><Fuel className="h-4 w-4" />{t("bookingDetail.inspection.fuelLabel")}</dt><dd className="mt-2 text-sm font-semibold">{inspection.fuelLevel ? fuelLabels[inspection.fuelLevel] ?? inspection.fuelLevel : "—"}</dd></div></dl>
        <div className={`rounded-lg border p-3 ${toneClasses[inspection.damageNoted ? "amber" : "emerald"]}`}><p className="flex items-start gap-2 text-sm font-medium">{inspection.damageNoted ? <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />}{inspection.damageNoted ? t("bookingDetail.inspection.damageYes") : t("bookingDetail.inspection.damageNo")}</p>{inspection.damageDescription && <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6">{inspection.damageDescription}</p>}</div>
        <div><p className="mb-2 flex items-center gap-2 text-xs font-medium text-text-secondary"><Camera className="h-4 w-4" />{t("bookingDetail.inspection.photos", { count: images.length })}</p>{images.length ? <div className="grid grid-cols-3 gap-2">{images.map(image => <a key={image.id} href={safeReportUrl(image.imageUrl)} target="_blank" rel="noopener noreferrer" className="overflow-hidden rounded-lg border border-ui-border focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500"><img src={safeReportUrl(image.imageUrl)} alt={t("bookingDetail.inspection.photoAlt", { id: image.id })} loading="lazy" className="aspect-square w-full object-cover transition-transform hover:scale-105" /></a>)}</div> : <p className="text-xs text-text-secondary">{t("bookingDetail.inspection.noPhotos")}</p>}</div>
        {safeReportUrl(inspection.reportPdfUrl) && <a className="inline-flex items-center gap-2 rounded-md border border-ui-border px-3 py-2 text-sm font-medium text-brand-600 hover:bg-surface-subtle dark:text-brand-300" href={safeReportUrl(inspection.reportPdfUrl)} target="_blank" rel="noopener noreferrer"><FileText className="h-4 w-4" />{t("bookingDetail.inspection.openPdf")}<ExternalLink className="h-3.5 w-3.5" /></a>}
      </article>;
    })}</div>
  </section>;
}

export default function ReportBookingDetail({ id, customerName, ownerName, onBack }: { id: number; customerName: string; ownerName: string; onBack: () => void }) {
  const { t } = useTranslation("reporting");
  const detailStart = useRef<HTMLDivElement>(null);
  const [booking, setBooking] = useState<BookingResponse | null>(null);
  const [contracts, setContracts] = useState<ContractItem[]>([]);
  const [inspections, setInspections] = useState<InspectionReportResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [contractError, setContractError] = useState<string | null>(null);
  const [inspectionError, setInspectionError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [content, setContent] = useState<ContractContent | null>(null);
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (loading) return;
    detailStart.current?.scrollIntoView({ block: "start", behavior: "instant" });
    detailStart.current?.focus({ preventScroll: true });
  }, [loading]);
  useEffect(() => {
    let active = true;
    setLoading(true); setError(null); setContractError(null); setInspectionError(null);
    void Promise.allSettled([getBookingById(id), getContractsByBooking(id), getInspectionReports(id)]).then(([b, c, i]) => {
      if (!active) return;
      if (b.status === "fulfilled") setBooking(b.value); else setError(getApiErrorMessage(b.reason, t("bookingDetail.errors.booking")));
      if (c.status === "fulfilled") setContracts(c.value); else setContractError(getApiErrorMessage(c.reason, t("bookingDetail.errors.contract")));
      if (i.status === "fulfilled") setInspections(i.value); else setInspectionError(getApiErrorMessage(i.reason, t("bookingDetail.errors.inspection")));
      setLoading(false);
    });
    return () => { active = false; };
  }, [id, retry]);
  async function contractAction(contractId: number, download: boolean) {
    setBusy(true); setActionError(null);
    try { if (download) await downloadContractPdf(contractId); else setContent(await getContractContent(contractId)); }
    catch (err) { setActionError(getApiErrorMessage(err, t("bookingDetail.errors.contractRead"))); }
    finally { setBusy(false); }
  }
  const bookingTone: Tone = booking?.status === "Completed" ? "emerald" : booking?.status === "Cancelled" || booking?.status === "Rejected" ? "rose" : booking?.status === "Pending" ? "amber" : "brand";
  return <div ref={detailStart} tabIndex={-1} role="region" aria-label={t("bookingDetail.aria")} className="scroll-mt-24 space-y-5 outline-none">
    <Button variant="secondary" onClick={onBack}><ArrowLeft className="h-4 w-4" />{t("bookingDetail.back")}</Button>
    <ExplorerState loading={loading} error={error} retry={() => setRetry(value => value + 1)} />
    {!loading && !error && booking && <>
      <section aria-labelledby={`report-booking-title-${id}`} className="ops-card overflow-hidden rounded-xl border border-ui-border bg-surface-card shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4 bg-gradient-to-r from-brand-50 via-surface-card to-surface-card p-5 sm:p-6 dark:from-brand-950/30">
          <div className="min-w-0"><h2 id={`report-booking-title-${id}`}><span className="text-xs font-bold uppercase tracking-widest text-brand-700 dark:text-brand-300">{t("bookingDetail.titleBadge")} </span><span className="mt-2 block break-words text-2xl font-bold tracking-tight sm:text-3xl">{booking.bookingCode}</span></h2><p className="mt-3 flex items-center gap-2 text-xs text-text-secondary"><Clock3 className="h-3.5 w-3.5" />{t("bookingDetail.createdAt", { time: reportDateTime(booking.createdAt) })}</p></div>
          <StatusPill label={bookingReportLabels[booking.status] ?? booking.status} tone={bookingTone} />
        </div>
        <div className="flex items-center gap-4 border-t border-ui-border px-5 py-4 sm:px-6">
          <div className="grid h-14 w-20 shrink-0 place-items-center overflow-hidden rounded-lg border border-ui-border bg-surface-subtle text-brand-600 dark:text-brand-300">{safeReportUrl(booking.vehicleImage) ? <img src={safeReportUrl(booking.vehicleImage)} alt={booking.vehicleName || t("bookingDetail.vehicleFallback", { id: booking.vehicleId })} className="h-full w-full object-cover" /> : <Car className="h-7 w-7" />}</div>
          <div className="min-w-0"><p className="break-words text-base font-semibold">{booking.vehicleName || t("bookingDetail.vehicleFallback", { id: booking.vehicleId })}</p><p className="mt-1 text-xs text-text-secondary">{t("bookingDetail.vehicleCode", { id: booking.vehicleId })}{booking.totalDays > 0 && t("bookingDetail.daysRented", { value: numberFormat.format(booking.totalDays) })}</p></div>
        </div>
      </section>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(280px,1fr)]">
        <SectionPanel className={panelClass} title={t("bookingDetail.tripTitle")}>
          <div className="grid gap-3 sm:grid-cols-2"><SchedulePoint label={t("bookingDetail.pickup")} value={booking.startDate} /><SchedulePoint label={t("bookingDetail.return")} value={booking.endDate} checkout /></div>
          <dl className="mt-5 space-y-4">{[["bookingDetail.pickupAddress", booking.pickupAddress], ["bookingDetail.returnAddress", booking.returnAddress]].map(([labelKey, address], index) => <div key={labelKey} className="flex items-start gap-3"><span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full ${index ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300" : "bg-brand-50 text-brand-600 dark:bg-brand-950/40 dark:text-brand-300"}`}><MapPin className="h-4 w-4" /></span><div className="min-w-0"><dt className="text-xs text-text-secondary">{t(labelKey)}</dt><dd className="mt-1 break-words text-sm font-medium leading-6">{address || t("bookingDetail.noAddress")}</dd></div></div>)}</dl>
          {booking.customerNote && <div className="mt-5 rounded-lg bg-surface-subtle p-3"><p className="text-xs font-medium text-text-secondary">{t("bookingDetail.customerNote")}</p><p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6">{booking.customerNote}</p></div>}
        </SectionPanel>
        <SectionPanel className={panelClass} title={t("bookingDetail.costTitle")} action={<Wallet className="h-5 w-5 text-brand-500" />}>
          <dl><div className="rounded-xl bg-brand-50/70 p-4 dark:bg-brand-950/30"><dt className="text-xs font-medium text-text-secondary">{t("bookingDetail.bookingValue")}</dt><dd className="mt-2 break-words text-2xl font-bold tabular-nums text-brand-700 dark:text-brand-300 sm:text-3xl">{moneyFormat.format(booking.totalAmount)}</dd></div><div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-b border-ui-border pb-4 text-sm"><dt className="flex items-center gap-2 text-text-secondary"><ShieldCheck className="h-4 w-4" />{t("bookingDetail.deposit")}</dt><dd className="font-semibold tabular-nums">{moneyFormat.format(booking.depositAmount)}</dd></div><div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm"><dt className="flex items-center gap-2 text-text-secondary"><ReceiptText className="h-4 w-4" />{t("bookingDetail.platformFee")}</dt><dd className="font-semibold tabular-nums">{moneyFormat.format(booking.platformFee)}</dd></div></dl>
        </SectionPanel>
      </div>
      <SectionPanel className={panelClass} title={t("bookingDetail.partiesTitle")}><div className="grid gap-3 sm:grid-cols-2"><PartyInfo label={t("bookingDetail.customer")} name={customerName} id={booking.customerId} /><PartyInfo label={t("bookingDetail.owner")} name={ownerName} id={booking.ownerId} owner /></div></SectionPanel>
      {booking.cancelReason && <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300"><AlertCircle className="mt-0.5 h-5 w-5 shrink-0" /><div className="min-w-0"><p className="text-sm font-semibold">{t("bookingDetail.cancelReason")}</p><p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6">{booking.cancelReason}</p></div></div>}
      <SectionPanel className={panelClass} title={t("bookingDetail.contractsTitle")} description={t("bookingDetail.contractsDescription")} action={<FileText className="h-5 w-5 text-text-secondary" />}>
        {contractError ? <ExplorerState loading={false} error={contractError} retry={() => setRetry(value => value + 1)} /> : !contracts.length ? <EmptyDetail icon={FileText} title={t("bookingDetail.noContractsTitle")} description={t("bookingDetail.noContractsDescription")} /> : <div className="space-y-4">{contracts.map(contract => <article key={contract.id} className="rounded-xl border border-ui-border p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3"><div className="flex min-w-0 items-start gap-3"><span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-950/40 dark:text-brand-300"><FileText className="h-5 w-5" /></span><div className="min-w-0"><h3 className="break-words text-sm font-semibold">{contract.contractNumber}</h3><p className="mt-1 text-xs text-text-secondary">{t("bookingDetail.version", { version: contract.version, time: reportDateTime(contract.createdAt) })}</p></div></div><StatusPill label={contractLabels[contract.status] ?? contract.status} tone={contract.status === "Active" || contract.status === "Completed" ? "emerald" : contract.status === "PendingSigning" ? "amber" : contract.status === "Overdue" || contract.status === "Terminated" ? "rose" : "neutral"} /></div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">{[["bookingDetail.owner", contract.ownerSignStatus, contract.ownerSignedAt], ["bookingDetail.customer", contract.customerSignStatus, contract.customerSignedAt]].map(([labelKey, status, signedAt]) => <div key={labelKey} className="flex items-start gap-2 rounded-lg bg-surface-subtle p-3">{status === "Signed" ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" /> : <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-text-secondary" />}<div><p className="text-xs text-text-secondary">{t(labelKey)}</p><p className="mt-1 text-sm font-medium">{status === "Signed" ? t("bookingDetail.signed") : t("bookingDetail.unsigned")}</p>{signedAt && <p className="mt-1 text-xs text-text-secondary">{reportDateTime(signedAt)}</p>}</div></div>)}</div>
          <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-ui-border pt-4"><Button variant="secondary" size="sm" disabled={busy} onClick={() => void contractAction(contract.id, false)}><FileText className="h-4 w-4" />{t("bookingDetail.viewContract")}</Button><Button variant="outline" size="sm" disabled={busy} onClick={() => void contractAction(contract.id, true)}><Download className="h-4 w-4" />{t("bookingDetail.pdf")}</Button></div>
        </article>)}</div>}
        {actionError && <p role="alert" className="mt-3 text-sm text-rose-600">{actionError}</p>}
      </SectionPanel>
      <SectionPanel className={panelClass} title={t("bookingDetail.checkTitle")} description={t("bookingDetail.checkDescription")}>
        {inspectionError ? <ExplorerState loading={false} error={inspectionError} retry={() => setRetry(value => value + 1)} /> : <div className="grid items-start gap-4 lg:grid-cols-2"><InspectionGroup title={t("bookingDetail.checkIn")} reports={inspections.filter(inspection => inspection.type === "CheckIn")} /><InspectionGroup title={t("bookingDetail.checkOut")} reports={inspections.filter(inspection => inspection.type === "CheckOut")} checkout />{inspections.filter(inspection => inspection.type !== "CheckIn" && inspection.type !== "CheckOut").map(inspection => <InspectionGroup key={inspection.id} title={inspection.type} reports={[inspection]} />)}</div>}
      </SectionPanel>
      <SectionPanel className={panelClass} title={t("bookingDetail.historyTitle")} action={<History className="h-5 w-5 text-text-secondary" />}>
        {!booking.statusHistory.length ? <EmptyDetail icon={History} title={t("bookingDetail.noHistoryTitle")} description={t("bookingDetail.noHistoryDescription")} /> : <ol className="ml-2 border-l border-ui-border">{booking.statusHistory.map((entry, index) => <li key={`${entry.createdAt}-${index}`} className="relative pb-5 pl-6 last:pb-0"><span aria-hidden="true" className={`absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-surface-card ${index === booking.statusHistory.length - 1 ? "bg-brand-500" : "bg-slate-300 dark:bg-surface-subtle"}`} /><div className="flex flex-wrap items-baseline justify-between gap-2"><p className="text-sm font-semibold">{entry.fromStatus && <span className="font-normal text-text-secondary">{bookingReportLabels[entry.fromStatus] ?? entry.fromStatus} → </span>}{bookingReportLabels[entry.toStatus] ?? entry.toStatus}</p><p className="text-xs tabular-nums text-text-secondary">{reportDateTime(entry.createdAt)}</p></div>{entry.note && <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-text-secondary">{entry.note}</p>}</li>)}</ol>}
      </SectionPanel>
    </>}
    <ContractContentModal content={content} onClose={() => setContent(null)} onDownloadPdf={contractId => void contractAction(contractId, true)} />
  </div>;
}
