import { useTranslation } from "react-i18next";
import { CheckCircle2, Clock3, Hand, Route, XCircle } from "lucide-react";
import { bookingFlowGuide, FLOW_STEPS, type FlowRole } from "../bookingFlowGuide";
import type { BookingResponse, InspectionReportResponse } from "../types";
import type { BookingNextSection } from "../bookingNextSection";

const NOTICE_STYLES: Record<string, { box: string; icon: string; Icon: typeof Hand }> = {
  done: { box: "bg-emerald-50 border-emerald-200 text-emerald-900", icon: "text-emerald-600", Icon: CheckCircle2 },
  cancelled: { box: "bg-slate-100 border-slate-200 text-slate-700", icon: "text-slate-500", Icon: XCircle },
  rejected: { box: "bg-slate-100 border-slate-200 text-slate-700", icon: "text-slate-500", Icon: XCircle },
  actionable: { box: "bg-brand-50 border-brand-200 text-brand-900", icon: "text-brand-600", Icon: Hand },
  waiting: { box: "bg-amber-50 border-amber-200 text-amber-900", icon: "text-amber-600", Icon: Clock3 },
};

export default function BookingFlowGuide({
  booking,
  reports,
  role,
  nextSection,
}: {
  booking: BookingResponse;
  reports: InspectionReportResponse[];
  role: FlowRole | undefined;
  nextSection?: BookingNextSection | null;
}) {
  const { t } = useTranslation("booking");
  const guide = bookingFlowGuide(booking, reports, role);
  const labels = (
    role === "Owner" ? t("flow.stepsOwner", { returnObjects: true }) : t("flow.stepsCustomer", { returnObjects: true })
  ) as unknown as string[];
  const current = Math.min(guide.step + 1, FLOW_STEPS);
  const state = guide.terminal
    ? guide.key
    : guide.key === "done"
      ? "done"
      : guide.actionable
        ? "actionable"
        : "waiting";
  const { box, icon, Icon } = NOTICE_STYLES[state];

  return (
    <div className="overflow-hidden rounded-xl border border-ui-border bg-surface-card shadow-sm">
      <div className="bg-gradient-to-r from-slate-50 to-slate-100/50 px-5 py-4 border-b border-ui-border flex items-center gap-2">
        <Route className="h-5 w-5 text-brand-600" />
        <div className="flex-1 min-w-0">
          <h2 className="text-base font-bold text-text-primary">{t("flow.title")}</h2>
          <p className="text-xs text-text-muted mt-0.5">
            {guide.terminal ? t("flow.subtitleClosed") : t("flow.subtitle", { step: current, total: FLOW_STEPS })}
          </p>
        </div>
      </div>
      <div className="p-5 space-y-4">
        {!guide.terminal ? (
          <div className="flex items-start">
            {labels.map((label, i) => {
              const done = i < guide.step;
              const isCurrent = i === guide.step && guide.step < FLOW_STEPS;
              const connectorDone = i > 0 && i <= guide.step;
              return (
                <div key={label} className="flex-1 flex flex-col items-center gap-1.5 min-w-0">
                  <div className="flex w-full items-center">
                    {i > 0 ? (
                      <div className={`h-0.5 flex-1 rounded ${connectorDone ? "bg-brand-500" : "bg-ui-border"}`} />
                    ) : (
                      <div className="flex-1" />
                    )}
                    <div
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 ${
                        done || isCurrent
                          ? "border-brand-500 bg-brand-500"
                          : "border-ui-border bg-surface-base"
                      } ${isCurrent ? "ring-4 ring-brand-100" : ""}`}
                    >
                      {done ? <CheckCircle2 className="h-3 w-3 text-white" strokeWidth={3} /> : null}
                    </div>
                    <div className="flex-1" />
                  </div>
                  <span
                    className={`text-[11px] font-semibold leading-tight text-center ${
                      done || isCurrent ? "text-text-primary" : "text-text-muted"
                    }`}
                  >
                    {label}
                  </span>
                </div>
              );
            })}
          </div>
        ) : null}
        <div className={`flex items-start gap-3 rounded-lg border p-3.5 ${box}`}>
          <div className={`mt-0.5 shrink-0 ${icon}`}>
            <Icon className="h-5 w-5" />
          </div>
          <div className="space-y-1 min-w-0">
            <p className="text-sm font-bold">
              {guide.terminal
                ? t("flow.closedTitle")
                : guide.key === "done"
                  ? t("flow.doneTitle")
                  : guide.actionable
                    ? t("flow.actionTitle")
                    : t("flow.waitTitle")}
            </p>
            <p className="text-sm leading-relaxed opacity-90">
              {nextSection === "Contract" ? t("nextSection.contractHint") : t(`flow.next.${guide.key}`, { hours: guide.hours ?? 0 })}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
