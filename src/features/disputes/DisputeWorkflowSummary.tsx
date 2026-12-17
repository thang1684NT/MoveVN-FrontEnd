import { ArrowRight, ArrowUpRight, Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { formatAuditRole } from "@/features/admin/auditLogLabels";
import { getFormatLocale } from "@/i18n/formatLocale";
import type { DisputeDetailResponse } from "./types";
import { getDisputeEvidenceProgress, getDisputeNextStep, getDisputeStages, getFineGuidance, isAdminDispute } from "./disputeWorkflow";

function date(value?: string | null) {
  return value ? new Date(value).toLocaleString(getFormatLocale(), { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
}

export default function DisputeWorkflowSummary({ dispute, role, userId, onHandle }: { onHandle: () => void; dispute: DisputeDetailResponse; role: string; userId?: number }) {
  const { t } = useTranslation("disputes");
  const adminManaged = isAdminDispute(dispute);
  const closed = dispute.status === "Resolved";
  const operations = role === "Staff" || role === "Admin";
  const evidence = getDisputeEvidenceProgress(dispute);
  const handoff = [...dispute.auditLogs]
    .filter(log => log.action === "DisputeReviewRequested" || log.action === "DisputeEscalated" || log.action === "DisputeResponseOverdue")
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))[0];
  const { stages, current } = getDisputeStages(dispute);
  const index = stages.indexOf(current);
  const nextStep = getDisputeNextStep(dispute, role, userId);
  const assignedElsewhere = role === "Staff" && !adminManaged && !closed
    && dispute.assignedStaffId != null && dispute.assignedStaffId !== userId;
  const review = handoff?.action === "DisputeReviewRequested" && dispute.status === "Investigating";
  const payer = (userId === dispute.customerId) === (dispute.compensationDirection === "CustomerPaysOwner");
  const amount = dispute.externalSettlementAmount?.toLocaleString(getFormatLocale()) + "đ";
  const guidance = assignedElsewhere ? t("handoff.assignedStaffOnly", { name: dispute.assignedStaffName ?? t("workflow.staff") })
    : review && nextStep === "Investigating" ? t("guide.reviewAction")
    : review && nextStep === "user.adminInvestigating" ? t("guide.waitAdmin")
    : nextStep === "user.AwaitingExternalSettlement" ? t(payer ? "guide.pay" : "guide.receive", { amount })
    : nextStep === "DecisionIssued" && adminManaged ? t("workflow.steps.waitDecision")
    : nextStep === "user.DecisionIssued" && adminManaged ? t("guide.reviewProposal")
    : nextStep === "NeedMoreEvidence" && !evidence.pending.length ? t("workflow.steps.completeReview")
    : nextStep === "trafficFine" ? t(getFineGuidance(dispute, role))
    : t(`workflow.next.${nextStep}`, { defaultValue: t("workflow.next.Investigating") });
  const actionLabel = nextStep === "user.NeedMoreEvidence" ? "guide.response"
    : nextStep === "user.DecisionIssued" ? "guide.view"
    : nextStep === "user.AwaitingExternalSettlement" ? "guide.paymentDetails" : "workflow.steps.go";
  const showAction = !closed && !assignedElsewhere && nextStep !== "staffHandoff" &&
    (operations || ["user.NeedMoreEvidence", "user.DecisionIssued", "user.AwaitingExternalSettlement", "trafficFine"].includes(nextStep));

  return (
    <section aria-label={t("workflow.title")} className="dispute-progress">
      <ol className="dispute-stages">
        {stages.map((stage, i) => (
          <li key={stage} aria-current={stage === current ? "step" : undefined} data-done={i < index || closed}>
            <span aria-hidden="true">{i < index || closed ? <Check size={15} /> : i + 1}</span>
            {t(`workflow.steps.${stage}`)}
          </li>
        ))}
      </ol>
      <div className="dispute-progress-main">
        <div className="dispute-progress-next" aria-live="polite">
          <h3>{closed ? t(dispute.adminCloseReason ? "guide.closed" : "workflow.next.Resolved") : t("workflow.steps.now", { step: index + 1, stage: t(`workflow.steps.${current}`) })}</h3>
          {!closed && <p>{guidance}</p>}
          {showAction && <button type="button" onClick={onHandle}>{t(actionLabel)} <ArrowRight size={15} aria-hidden="true" /></button>}
          {!closed && dispute.followUpOverdue && !adminManaged && !["DecisionIssued", "AwaitingExternalSettlement"].includes(dispute.status) && <p className="dispute-overdue-hint">{t("workflow.overdueStaffHint")}</p>}
        </div>
        <dl className="dispute-progress-facts">
          <div><dt>{t("workflow.handler")}</dt><dd>{adminManaged ? t(operations ? "workflow.admin" : "detail.adminManaged") : dispute.assignedStaffName ?? t("list.unassigned")}</dd></div>
          {!closed && dispute.followUpDueAt && <div><dt>{t("workflow.deadline")}</dt><dd data-overdue={dispute.followUpOverdue} className="tabular-nums">{date(dispute.followUpDueAt)}{dispute.followUpOverdue ? ` · ${t("workflow.overdue")}` : ""}</dd></div>}
        </dl>
      </div>
      {closed && dispute.adminCloseReason && <div className="dispute-progress-extra">
        <h4 className="text-sm">{t("guide.closure")}</h4>
        <p className="mt-1 whitespace-pre-wrap break-words text-sm text-text-secondary">{dispute.adminCloseReason}</p>
      </div>}
      {dispute.status === "NeedMoreEvidence" && <div className="dispute-progress-extra space-y-2 text-sm">
        <p className="font-medium text-text-primary">{evidence.pending.length ? t("workflow.evidenceFrom", { party: t(`party.${evidence.pending.length === 2 ? "Both" : evidence.pending[0]}`) }) : t("workflow.evidenceComplete")}</p>
        {dispute.evidenceRequestMessage && <p className="whitespace-pre-line break-words text-text-secondary">{dispute.evidenceRequestMessage}</p>}
        <div className="space-y-1.5">{evidence.requested.map(target => <p key={target} className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-text-secondary">
          <span>{t(`party.${target}`)}</span><span className="flex-1">{target === "Customer" ? dispute.customerName : dispute.ownerName}</span><span className={evidence.responded.has(target) ? "font-medium text-emerald-700 dark:text-emerald-300" : ""}>{t(evidence.responded.has(target) ? "workflow.evidenceReceived" : "workflow.evidencePending")}</span>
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
      {!closed && current === "review" && (handoff || dispute.escalatedAt) && <div className="dispute-progress-extra space-y-2">
        <h4 className="flex items-center gap-2 text-sm font-semibold text-text-primary"><ArrowUpRight className="h-4 w-4 text-brand-600" />{t(handoff?.action === "DisputeReviewRequested" ? "guide.reviewTitle" : "handoff.summaryTitle")}</h4>
        <p className="whitespace-pre-line break-words text-sm leading-relaxed text-text-secondary">{handoff?.action === "DisputeResponseOverdue" ? t("handoff.automaticReason") : handoff?.newValue?.trim() || t("handoff.missingReason")}</p>
        <p className="text-xs text-text-muted">{handoff ? `${handoff.actorName} · ${formatAuditRole(handoff.actorRole)} · ` : ""}{date(handoff?.createdAt ?? dispute.escalatedAt)}</p>
      </div>}
    </section>
  );
}
