import { Camera, Check, CheckCircle2, ClipboardCheck, Clock, MapPin, ShieldCheck, UserRound } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { getFormatLocale } from "@/i18n/formatLocale";
import type { BookingResponse, InspectionReportResponse } from "../types";
import type { HandoverStep } from "./HandoverDraft";
import HandoverVehicleImage from "./HandoverVehicleImage";
import "./handover.css";

/** Presentation only: booking actions, permissions and submission stay in BookingDetailPage. */
export default function HandoverWorkspace({ booking, report, type, photoCount, status, draft, step, onStepChange, children }: {
  booking: BookingResponse;
  report?: InspectionReportResponse;
  type: "CheckIn" | "CheckOut";
  photoCount: number;
  status: string;
  draft: boolean;
  step: HandoverStep;
  onStepChange: (step: HandoverStep) => void;
  children: ReactNode;
}) {
  const { t } = useTranslation("booking");
  const root = useRef<HTMLDivElement>(null);
  const previousStep = useRef(step);
  useEffect(() => { onStepChange(1); }, [booking.id, type, draft, onStepChange]);
  useEffect(() => {
    if (draft && previousStep.current !== step) root.current?.scrollIntoView({ behavior: "instant", block: "start" });
    previousStep.current = step;
  }, [step, draft]);
  const checkout = type === "CheckOut";
  const confirmed = report?.isCustomerConfirmed === true;
  const revision = report?.requiresRevision === true;
  const stateLabel = revision ? t("inspection.statusRevisionRequested")
    : confirmed ? t("inspection.statusConfirmed")
    : report ? t("inspection.statusAwaiting") : status;
  const date = (value: string) => new Date(value).toLocaleString(getFormatLocale(), {
    timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });
  const steps = [
    { id: "condition", icon: ClipboardCheck, label: t("handover.condition") },
    { id: "photos", icon: Camera, label: t("handover.photos") },
    { id: "actions", icon: ShieldCheck, label: t("handover.confirmation") },
  ];
  const jumpTo = (section: string) => {
    const targets = document.querySelectorAll(`[data-handover-section="${section}"]`);
    // A rejected check-in can show the old report and its replacement form together.
    const target = targets.item(targets.length - 1);
    target?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
  };
  return <div ref={root} className="handover-workspace" data-handover-draft={draft} data-handover-step={draft ? step : "report"}>
    <header className="handover-hero">
      <div>
        <p className="handover-eyebrow"><ClipboardCheck size={15} aria-hidden="true" />{checkout ? "CHECK-OUT" : "CHECK-IN"} <span>· {booking.bookingCode}</span></p>
        <h1>{checkout ? t("handover.checkoutTitle") : t("handover.checkinTitle")}</h1>
        <p className="handover-intro">{checkout ? t("handover.checkoutIntro") : t("handover.checkinIntro")}</p>
      </div>
      <span className={`handover-status ${revision ? "is-revision" : confirmed ? "is-confirmed" : report ? "is-pending" : ""}`}>
        {confirmed ? <CheckCircle2 size={16} aria-hidden="true" /> : <Clock size={16} aria-hidden="true" />}{t("handover.reportStatus", { status: stateLabel })}
      </span>
    </header>
    <div className="handover-layout">
      <div className="handover-main">
        <nav className="handover-steps" aria-label={t("handover.navigation")}>
          {steps.map(({ id, label }, index) => <button key={id} type="button" data-step={index + 1} className={draft && step === index + 1 ? "is-current" : draft && step > index + 1 ? "is-complete" : ""} aria-current={draft && step === index + 1 ? "step" : undefined} onClick={() => draft ? onStepChange((index + 1) as HandoverStep) : jumpTo(id)}>
            <span className="handover-step-icon" aria-hidden="true">{draft && step > index + 1 ? <Check size={14} aria-hidden="true" /> : index + 1}</span><span>{label}</span>
            {index < steps.length - 1 && <i aria-hidden="true" />}
          </button>)}
        </nav>
        {children}
      </div>
      <aside className="handover-aside" aria-label={t("handover.tripSummary")}>
        <section className="handover-trip">
          <div className="handover-vehicle-image">
            <HandoverVehicleImage key={`${booking.vehicleId}:${booking.vehicleImage ?? ""}`} vehicleId={booking.vehicleId} image={booking.vehicleImage} name={booking.vehicleName ?? t("detail.vehicleAlt")} vehicleType={booking.vehicleType} />
            <span>{booking.vehicleType === "Motorbike" ? t("handover.motorbike") : booking.vehicleType === "Car" ? t("handover.car") : t("detail.vehicleTitle")}</span>
          </div>
          <div className="handover-trip-body">
            <p className="handover-trip-code">{booking.bookingCode}</p>
            <h2>{booking.vehicleName ?? t("detail.vehicleFallback", { id: booking.vehicleId })}</h2>
            <dl className="handover-trip-facts">
              <div><Clock aria-hidden="true" /><div><dt>{t("handover.pickup")}</dt><dd><time dateTime={booking.startDate}>{date(booking.startDate)}</time></dd></div></div>
              <div><Clock aria-hidden="true" /><div><dt>{t("handover.expectedReturn")}</dt><dd><time dateTime={booking.endDate}>{date(booking.endDate)}</time></dd></div></div>
              <div><MapPin aria-hidden="true" /><div><dt>{checkout ? t("handover.returnLocation") : t("handover.pickupLocation")}</dt><dd>{checkout ? booking.returnAddress || booking.pickupAddress : booking.pickupAddress}</dd></div></div>
            </dl>
            <div className="handover-participants"><UserRound size={20} aria-hidden="true" /><div><p>{t("detail.owner")} <strong>{booking.ownerName?.trim() || t("detail.ownerFallback", { id: booking.ownerId })}</strong></p><p>{t("detail.customer")} <strong>{booking.customerName?.trim() || t("detail.customerFallback", { id: booking.customerId })}</strong></p></div></div>
          </div>
        </section>
        <section className="handover-checklist">
          <h2><ShieldCheck size={18} aria-hidden="true" />{t("handover.checklist")}</h2>
          <ul>
            <li><span className={report ? "is-done" : ""}>{report ? <Check size={13} /> : <ClipboardCheck size={13} />}</span>{t("handover.condition")}</li>
            <li><span className={photoCount > 0 ? "is-done" : ""}>{photoCount > 0 ? <Check size={13} /> : <Camera size={13} />}</span>{t("handover.photoCount", { count: photoCount })}</li>
            <li><span className={confirmed ? "is-done" : ""}>{confirmed ? <Check size={13} /> : <ShieldCheck size={13} />}</span>{t("handover.customerConfirmation")}</li>
          </ul>
        </section>
        <p className="handover-reassurance"><ShieldCheck size={18} aria-hidden="true" /><span>{checkout ? t("handover.checkoutNote") : t("handover.checkinNote")}</span></p>
      </aside>
    </div>
  </div>;
}

export function HandoverSectionHeading({ section, title, description }: { section: "condition" | "photos" | "actions"; title: string; description?: string }) {
  const Icon = section === "condition" ? ClipboardCheck : section === "photos" ? Camera : ShieldCheck;
  return <div className="handover-section-heading" data-handover-section={section}>
    <span><Icon size={20} aria-hidden="true" /></span><div><h3>{title}</h3>{description && <p>{description}</p>}</div>
  </div>;
}
