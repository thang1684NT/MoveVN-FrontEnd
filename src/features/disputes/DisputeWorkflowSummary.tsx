import { ArrowUpRight, CheckCircle2, Clock3 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { formatAuditRole } from "@/features/admin/auditLogLabels";
import { getFormatLocale } from "@/i18n/formatLocale";
import type { DisputeDetailResponse } from "./types";
import { getDisputeEvidenceProgress, getDisputeNextStep, isAdminDispute } from "./disputeWorkflow";

function date(value?: string | null) {
  return value ? new Date(value).toLocaleString(getFormatLocale(), { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
}

export default function DisputeWorkflowSummary({ dispute, role, userId }: { dispute: DisputeDetailResponse; role: string; userId?: number }) {
  const { t } = useTranslation("disputes");
  const adminManaged = isAdminDispute(dispute);
  const closed = dispute.status === "Resolved";
  const operations = role === "Staff" || role === "Admin";
  const evidence = getDisputeEvidenceProgress(dispute);
  const handoff = [...dispute.auditLogs]
    .filter(log => log.action === "DisputeEscalated" || log.action === "DisputeResponseOverdue")
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))[0];
  const nextStep = getDisputeNextStep(dispute, role, userId);

  return (
    <section aria-label={t("workflow.title")} className="dispute-progress">
      <div className="dispute-progress-main">
      <div className="dispute-progress-next">
        <span className="dispute-progress-icon" aria-hidden="true">{closed ? <CheckCircle2 /> : <Clock3 />}</span>
        <div className="min-w-0">
          <h3>{t("workflow.title")}</h3>
          {!operations && adminManaged && <p className="text-xs font-medium text-brand-700 dark:text-brand-300">{t("detail.adminManaged")}</p>}
           <p>{t(`workflow.next.${nextStep}`, { defaultValue: t("workflow.next.Investigating") })}</p>
           {dispute.followUpOverdue && !adminManaged && <p className="dispute-overdue-hint">{t("workflow.overdueStaffHint")}</p>}
        </div>
      </div>
      <dl className="dispute-progress-facts">
        <div><dt className="text-xs text-text-muted">{t("workflow.handler")}</dt><dd className="mt-1 font-medium text-text-primary">{adminManaged ? t("workflow.admin") : dispute.assignedStaffName ?? t("list.unassigned")}</dd></div>
        {dispute.followUpDueAt && <div><dt>{t("workflow.deadline")}</dt><dd data-overdue={dispute.followUpOverdue} className="tabular-nums">{date(dispute.followUpDueAt)}{dispute.followUpOverdue ? ` · ${t("workflow.overdue")}` : ""}</dd></div>}
      </dl>
      </div>
      {dispute.status === "NeedMoreEvidence" && <div className="dispute-progress-extra space-y-2 text-sm">
        <p className="font-medium text-text-primary">{evidence.pending.length ? t("workflow.evidenceFrom", { party: t(`party.${evidence.pending.length === 2 ? "Both" : evidence.pending[0]}`) }) : t("workflow.evidenceComplete")}</p>
        {dispute.evidenceRequestMessage && <p className="whitespace-pre-line break-words text-text-secondary">{dispute.evidenceRequestMessage}</p>}
        <div className="space-y-1.5">{evidence.requested.map(target => <p key={target} className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-text-secondary">
          <span>{t(`party.${target}`)}</span><span className={evidence.responded.has(target) ? "font-medium text-emerald-700 dark:text-emerald-300" : ""}>{t(evidence.responded.has(target) ? "workflow.evidenceReceived" : "workflow.evidencePending")}</span>
        </p>)}</div>
      </div>}
      {dispute.reportType !== "TrafficFine" && ["DecisionIssued", "AwaitingExternalSettlement"].includes(dispute.status) && <div className="dispute-progress-extra flex flex-wrap gap-x-4 gap-y-2 text-xs text-text-secondary">
        {(["Customer", "Owner"] as const).map(party => {
          const confirmed = dispute.status === "DecisionIssued"
            ? party === "Customer" ? dispute.customerAccepted : dispute.ownerAccepted
            : party === "Customer" ? dispute.customerExternalConfirmed : dispute.ownerExternalConfirmed;
          return <p key={party}>{t(`party.${party}`)}: <span className={confirmed ? "font-medium text-emerald-700 dark:text-emerald-300" : ""}>{t(confirmed ? "workflow.confirmed" : "workflow.awaitingConfirmation")}</span></p>;
        })}
      </div>}
      {(handoff || dispute.escalatedAt) && <div className="dispute-progress-extra space-y-2">
        <h4 className="flex items-center gap-2 text-sm font-semibold text-text-primary"><ArrowUpRight className="h-4 w-4 text-brand-600" />{t("handoff.summaryTitle")}</h4>
        <p className="whitespace-pre-line break-words text-sm leading-relaxed text-text-secondary">{handoff?.action === "DisputeResponseOverdue" ? t("handoff.automaticReason") : handoff?.newValue?.trim() || t("handoff.missingReason")}</p>
        <p className="text-xs text-text-muted">{handoff ? `${handoff.actorName} · ${formatAuditRole(handoff.actorRole)} · ` : ""}{date(handoff?.createdAt ?? dispute.escalatedAt)}</p>
      </div>}
    </section>
  );
}
