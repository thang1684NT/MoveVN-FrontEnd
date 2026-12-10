import { Check, Clock3 } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { BookingNextSection } from "../bookingNextSection";
import type { BookingPhase } from "../bookingPhases";
import "./bookingPhases.css";

export default function BookingStepFrame({ phase, section, children }: { phase: BookingPhase; section: BookingNextSection; children: ReactNode }) {
  const { t } = useTranslation("booking");
  return <section data-booking-section={section} data-phase-state={phase.state} aria-current={phase.state === "current" ? "step" : undefined}
    className="booking-phase-frame">
    <header className="booking-phase-heading"><span className="booking-phase-number" aria-hidden="true">{phase.state === "done" ? <Check /> : section === "Contract" ? "1" : section === "CheckIn" ? "2" : "3"}</span>
      <div><p>{t(`phases.${section}`)}</p><span className="booking-phase-status" role="status">{t(`phases.status.${phase.status}`)}</span></div>
      {phase.state === "current" && <Clock3 className="booking-phase-clock" aria-hidden="true" />}
    </header>
    {children}
  </section>;
}
