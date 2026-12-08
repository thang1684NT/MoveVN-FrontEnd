import { useId, useRef, useState } from "react";
import { Check, ChevronDown, FileText, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { InspectionReportResponse } from "@/features/booking/types";

type Props = {
  reports: InspectionReportResponse[];
  value: number | null;
  onChange: (value: number | null) => void;
  disabled?: boolean;
  formatDateTime: (value: string) => string;
};

export default function DisputeEvidenceReference({ reports, value, onChange, disabled, formatDateTime }: Props) {
  const { t } = useTranslation("disputes");
  const [open, setOpen] = useState(false);
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const selected = reports.find(report => report.id === value);
  const label = (report: InspectionReportResponse) => t(report.type === "CheckIn" ? "detail.reportCheckIn" : "detail.reportCheckOut");

  return (
    <div className="dispute-evidence-reference" onKeyDownCapture={event => {
      if (event.key === "Escape" && open) {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        trigger.current?.focus();
      }
    }}>
      <span id={`${id}-label`} className="block text-sm font-medium text-text-primary">{t("evidenceSubmit.referenceReport")}</span>
      <div className="dispute-evidence-reference-control">
        <button ref={trigger} type="button" disabled={disabled} aria-labelledby={`${id}-label ${id}-value`} aria-expanded={open} aria-controls={`${id}-options`} className="dispute-evidence-reference-trigger" onClick={() => setOpen(current => !current)}>
          <FileText aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />
          <span id={`${id}-value`} className="min-w-0 flex-1 text-left">
            {selected ? <><span className="block font-medium">{label(selected)}</span><span className="block text-xs text-text-secondary">{formatDateTime(selected.createdAt)}</span></> : t("evidenceSubmit.selectReport")}
          </span>
          <ChevronDown aria-hidden="true" className={`h-4 w-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
        {selected && <button type="button" disabled={disabled} className="ui-icon-button shrink-0" aria-label={t("evidenceSubmit.clearReference")} title={t("evidenceSubmit.clearReference")} onClick={() => { onChange(null); setOpen(false); trigger.current?.focus(); }}><X aria-hidden="true" className="h-4 w-4" /></button>}
      </div>
      {open && <div id={`${id}-options`} role="group" aria-labelledby={`${id}-label`} className="dispute-evidence-reference-options">
        {reports.map(report => <button key={report.id} type="button" disabled={disabled} aria-pressed={value === report.id} className="dispute-evidence-reference-option" onClick={() => { onChange(report.id); setOpen(false); trigger.current?.focus(); }}>
          <FileText aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />
          <span className="min-w-0 flex-1 text-left"><span className="block font-medium">{label(report)}</span><span className="block text-xs text-text-secondary">{formatDateTime(report.createdAt)}</span></span>
          {value === report.id && <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />}
        </button>)}
      </div>}
      <p className="mt-2 text-xs leading-relaxed text-text-secondary">{t("evidenceSubmit.referenceHint")}</p>
    </div>
  );
}
