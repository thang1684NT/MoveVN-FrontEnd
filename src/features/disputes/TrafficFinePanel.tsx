import FilePhotoPreview from "@/components/common/FilePhotoPreview";
import ImagePreviewModal from "@/components/common/ImagePreviewModal";
import { ShieldAlert } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { Link } from "react-router-dom";
import Button from "@/components/common/Button";
import { showToast } from "@/components/common/toastStore";
import { getApiErrorMessage } from "@/services/apiClient";
import { adminCloseDispute, escalateDispute, investigateDispute, requestMoreDisputeEvidence, getDisputeById, updateTrafficFine, uploadDisputeEvidenceImages, type TrafficFineAction } from "./disputeService";
import type { DisputeDetailResponse, EvidenceRequestedFrom } from "./types";
import { getFormatLocale } from "@/i18n/formatLocale";
import { formatVietnamDateTime } from "@/utils/formatDate";
import DisputeEscalationForm from "./DisputeEscalationForm";
import OwnerPaymentCard from "./OwnerPaymentCard";
import { validProofFiles } from "./disputeEvidence";
import { canStaffEscalate, canStaffHandle, getDisputeEvidenceProgress, hasDisputeReception } from "./disputeWorkflow";

export function getTrafficFineStatusLabels(t: TFunction): Record<string, string> {
  return {
    Submitted: t("trafficFine.status.Submitted"),
    AwaitingCustomerResponse: t("trafficFine.status.AwaitingCustomerResponse"),
    ResponsibilityDisputed: t("trafficFine.status.ResponsibilityDisputed"),
    AwaitingPayment: t("trafficFine.status.AwaitingPayment"),
    PaymentProofSubmitted: t("trafficFine.status.PaymentProofSubmitted"),
    AwaitingOwnerRejectionReview: t("trafficFine.status.AwaitingOwnerRejectionReview"),
    RejectionDisputed: t("trafficFine.status.RejectionDisputed"),
    Resolved: t("trafficFine.status.Resolved"),
    Rejected: t("trafficFine.status.Rejected"),
    Closed: t("trafficFine.status.Closed"),
  };
}
const date = (s?: string | null) => formatVietnamDateTime(s);
const money = (n: number) => `${n.toLocaleString(getFormatLocale())}đ`;
const input = "mt-1 w-full rounded-md border border-ui-border-strong p-2";

function Images({ urls }: { urls?: string | null }) {
  const { t } = useTranslation("disputes");
  const [selected, setSelected] = useState<string | null>(null);
  return <><div className="flex flex-wrap gap-2">{(urls ?? "").split(/[\n\r,]+/).filter(Boolean).map(url =>
    <button type="button" key={url} onClick={() => setSelected(url)}><img src={url} alt={t("trafficFine.evidenceAlt")} className="h-24 w-24 rounded-md border object-contain" /></button>)}</div>
    {selected ? <ImagePreviewModal src={selected} onClose={() => setSelected(null)} /> : null}</>;
}

export default function TrafficFinePanel({ dispute, userId, role, onChange, onBusyChange }: {
  dispute: DisputeDetailResponse; userId?: number; role: string; onChange: (detail: DisputeDetailResponse) => void; onBusyChange?: (busy: boolean) => void;
}) {
  const { t } = useTranslation("disputes");
  const statusLabels = useMemo(() => getTrafficFineStatusLabels(t), [t]);
  const [note, setNote] = useState("");
  const [paidAt, setPaidAt] = useState("");
  const [reference, setReference] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [proofAttempted, setProofAttempted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [evidenceTarget, setEvidenceTarget] = useState<EvidenceRequestedFrom>("Both");
  const [opsTab, setOpsTab] = useState<"plan" | "more" | "escalate" | "close">("plan");
  const [contactAuthorities, setContactAuthorities] = useState(Boolean(dispute.contactAuthoritiesIfUnresolved));
  const [adminCloseReason, setAdminCloseReason] = useState("");
  const [closeVersion, setCloseVersion] = useState<string | null>(null);
  useEffect(() => {
    setContactAuthorities(Boolean(dispute.contactAuthoritiesIfUnresolved));
    setOpsTab("plan");
    setAdminCloseReason("");
    setCloseVersion(null);
  }, [dispute.id, dispute.contactAuthoritiesIfUnresolved]);
  const paymentDate = new Date(`${paidAt}+07:00`);
  const validPaymentDate = Boolean(paidAt) && Number.isFinite(paymentDate.getTime());
  const transactionReference = reference.trim();
  const validFiles = validProofFiles(files);
  const proofInvalid = !validPaymentDate || !transactionReference || !validFiles;
  const fine = dispute.trafficFine;
  if (!fine) return <section className="rounded-lg border border-amber-200 bg-amber-50 p-5 text-sm">
    <h3 className="font-semibold">{t("trafficFine.legacyTitle")}</h3>
    <p className="mt-2">{t("trafficFine.legacyDescription")}</p>
  </section>;
  const terminal = dispute.status === "Resolved" || ["Resolved", "Rejected", "Closed"].includes(fine.status);
  const handler = !terminal && (role === "Admin" || (role === "Staff" && canStaffHandle(dispute, userId)));
  const hasReception = hasDisputeReception(dispute, role, userId);
  const canDecide = handler && hasReception && (role === "Admin" || !getDisputeEvidenceProgress(dispute).blocking);
  const participant = role === "Customer" || role === "Owner";
  const customer = participant && userId === dispute.customerId && !terminal;
  const owner = participant && userId === dispute.ownerId && !terminal;
  const pending = fine.paymentProofs.find(p => p.status === "Pending");

  function addProofFiles(fileInput: HTMLInputElement) {
    const selected = Array.from(fileInput.files ?? []);
    fileInput.value = "";
    if (!selected.length) return;
    const combined = [...files, ...selected];
    if (!validProofFiles(combined)) {
      showToast({ type: "error", title: t("toast.errorTitle"), message: t("toast.invalidImagesLimitMessage") });
      return;
    }
    setFiles(combined);
  }

  async function act(action: TrafficFineAction | "evidence-request" | "receive", extra: Parameters<typeof updateTrafficFine>[2] = { expectedVersion: fine!.version }) {
    if (busy || !fine) return;
    if (handler && !hasReception && action !== "receive") return;
    if (action === "payment-proof" && proofInvalid) {
      setProofAttempted(true);
      return;
    }
    setBusy(true);
    onBusyChange?.(true);
    try {
      let evidence: { urls: string[]; tokens: string[] } | undefined;
      if (action === "payment-proof") {
        evidence = await uploadDisputeEvidenceImages(files);
      }
      const updated = action === "receive" ? await investigateDispute(dispute.id) : action === "evidence-request"
        ? await requestMoreDisputeEvidence(dispute.id, { requestedFrom: evidenceTarget, message: note, updatedAt: dispute.updatedAt })
        : await updateTrafficFine(dispute.id, action, {
        ...extra, expectedVersion: fine.version, note,
        ...(evidence ? { amount: fine.amount, paidAt: paymentDate.toISOString(), transactionReference,
          evidenceUrls: evidence.urls.join("\n"), evidenceUploadTokens: evidence.tokens } : {}),
      });
      onChange(updated); setNote(""); setFiles([]);
      setProofAttempted(false);
      showToast({ type: "success", title: t("trafficFine.toastUpdatedTitle"), message: t("trafficFine.toastUpdatedMessage") });
    } catch (err) {
      showToast({ type: "error", title: t("trafficFine.toastUpdateFailedTitle"), message: getApiErrorMessage(err, err instanceof Error ? err.message : t("trafficFine.toastTryAgain")) });
      try { onChange(await getDisputeById(dispute.id)); } catch { /* Keep current detail when offline. */ }
    } finally { setBusy(false); onBusyChange?.(false); }
  }

  async function handoff(reason: string) {
    if (busy) return;
    setBusy(true);
    onBusyChange?.(true);
    try {
      onChange(await escalateDispute(dispute.id, { resolution: reason, agreementFailed: true, compensationDirection: "NoCompensation", settlementMethod: "ExternalOnly", updatedAt: dispute.updatedAt }));
      showToast({ type: "success", title: t("handoff.successTitle"), message: t("handoff.successMessage") });
    } catch (error) {
      try { onChange(await getDisputeById(dispute.id)); } catch { /* Keep the draft available when offline. */ }
      throw error;
    } finally { setBusy(false); onBusyChange?.(false); }
  }

  async function forceClose() {
    if (busy || !hasReception || closeVersion !== dispute.updatedAt || !adminCloseReason.trim()) return;
    setBusy(true);
    onBusyChange?.(true);
    try {
      const updated = await adminCloseDispute(dispute.id, adminCloseReason.trim(), dispute.updatedAt);
      onChange(updated);
      setAdminCloseReason("");
      setCloseVersion(null);
      showToast({ type: "success", title: t("toast.closedTitle"), message: t("toast.closedMessage") });
    } catch (err) {
      showToast({ type: "error", title: t("toast.errorTitle"), message: getApiErrorMessage(err, t("errors.closeFailed")) });
      try { onChange(await getDisputeById(dispute.id)); } catch { /* Keep current detail when offline. */ }
    } finally { setBusy(false); onBusyChange?.(false); }
  }

  return <section className="dispute-section space-y-4 p-5" aria-label={t("trafficFine.title")}>
    <div className="flex flex-wrap justify-between gap-2"><h3 className="text-sm font-bold text-text-primary">{t("trafficFine.title")}</h3>
      <span className="dispute-case-status">{statusLabels[fine.status] ?? fine.status}{fine.isOverdue ? t("trafficFine.overdueSuffix") : ""}</span></div>
    <dl className="grid gap-3 text-sm sm:grid-cols-2">
      <div><dt className="font-bold text-text-primary">{t("trafficFine.noticeNumber")}</dt><dd>{fine.noticeNumber}</dd></div>
      <div><dt className="font-bold text-text-primary">{t("trafficFine.issuingAuthority")}</dt><dd>{fine.issuingAuthority}</dd></div>
      <div><dt className="font-bold text-text-primary">{t("trafficFine.licensePlate")}</dt><dd>{fine.licensePlate}</dd></div>
      <div><dt className="font-bold text-text-primary">{t("trafficFine.amount")}</dt><dd className="font-semibold">{money(fine.amount)}</dd></div>
      <div><dt className="font-bold text-text-primary">{t("trafficFine.violationAt")}</dt><dd>{date(fine.violationAt)}</dd></div>
      <div><dt className="font-bold text-text-primary">{t("trafficFine.dueAt")}</dt><dd>{date(fine.dueAt)}</dd></div>
      <div className="sm:col-span-2"><dt className="font-bold text-text-primary">{t("trafficFine.rentalPeriod")}</dt><dd>{date(fine.rentalStartAt)} → {date(fine.rentalEndAt)}</dd>
        <dd className="mt-1 text-text-muted">{fine.hasConfirmedRentalTimes ? t("trafficFine.rentalPeriodConfirmed") : t("trafficFine.rentalPeriodEstimated")} {fine.matchesRentalPeriod ? t("trafficFine.rentalPeriodMatch") : t("trafficFine.rentalPeriodMismatch")}</dd></div>
    </dl>
    <p className="text-sm leading-relaxed text-text-secondary">{t("trafficFine.ownerContactHint")}</p>
    {(role === "Staff" || role === "Admin") && <Link to={`/${role.toLowerCase()}/users/${dispute.ownerId}`} className="inline-flex min-h-11 items-center text-sm font-medium text-brand-700 underline underline-offset-4 dark:text-brand-300">{t("trafficFine.contactOwner")}: {dispute.ownerName}</Link>}
    <p className="rounded-md bg-surface-base p-3 text-sm">{fine.paymentMode === "ReimburseOwner"
      ? t("trafficFine.paymentModeReimburse")
      : t("trafficFine.paymentModeDirect")}{t("trafficFine.trackingNote")}</p>
    {fine.ownerPaidAt && <div className="space-y-2 text-sm"><p>{t("trafficFine.ownerPaidAt", { date: date(fine.ownerPaidAt) })}</p><Images urls={fine.ownerPaymentEvidenceUrls} /></div>}
    {(() => {
      const responseIsOlder = Boolean(
        fine.verifiedAt && fine.customerRespondedAt && new Date(fine.verifiedAt).getTime() > new Date(fine.customerRespondedAt).getTime(),
      );
      const verificationBlock = fine.verificationNote ? (
        <p key="verification" className="whitespace-pre-line text-sm">
          <strong>{t("trafficFine.verificationResultLabel")}</strong>{" "}{fine.verificationNote} ({date(fine.verifiedAt)})
        </p>
      ) : null;
      const authorityBlock = dispute.contactAuthoritiesIfUnresolved ? (
        <div key="authorities" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <p className="flex items-center gap-1.5 font-bold"><ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />{t("authorities.label")}</p>
          <p className="mt-1 leading-relaxed">{t("authorities.savedHint")}</p>
        </div>
      ) : null;
      const responseBlock = fine.customerRespondedAt ? (
        <p key="response" className="whitespace-pre-line text-sm">
          <strong>{t("trafficFine.customerResponseLabel")}</strong>{" "}{fine.customerResponse || t("trafficFine.responseAccepted")} ({date(fine.customerRespondedAt)})
          {responseIsOlder ? (
            <span className="ml-1.5 text-xs text-text-muted">
              {t(fine.status === "AwaitingCustomerResponse" ? "trafficFine.previousResponseWaiting" : "trafficFine.previousResponse")}
            </span>
          ) : null}
        </p>
      ) : null;
      return responseIsOlder
        ? [responseBlock, verificationBlock, authorityBlock]
        : [verificationBlock, authorityBlock, responseBlock];
    })()}
    {fine.rejectionReason && <p className="rounded-md bg-amber-50 p-3 text-sm"><strong>{t("trafficFine.rejectionReasonLabel")}</strong>{" "}{t("trafficFine.rejectionReason", { reason: fine.rejectionReason })}</p>}
    {fine.paymentProofs.length > 0 && <div className="space-y-3"><h4 className="font-bold">{t("trafficFine.proofHistory")}</h4>{fine.paymentProofs.map(p => <div key={p.id} className="space-y-2 rounded-lg border p-3 text-sm">
      <p className="font-semibold">{money(p.amount)} · {p.transactionReference} · {p.status === "Approved" ? t("trafficFine.proofApproved") : p.status === "Rejected" ? t("trafficFine.proofRejected") : t("trafficFine.proofPending")}</p>
      <p><strong>{t("trafficFine.proofPaidAtLabel")}</strong>{" "}{date(p.paidAt)}</p><Images urls={p.evidenceUrls} />{p.note && <p>{p.note}</p>}
      {p.ownerReceiptConfirmedAt && <p><strong>{t("trafficFine.ownerReceiptConfirmedAtLabel")}</strong>{" "}{date(p.ownerReceiptConfirmedAt)}</p>}
      {p.reviewNote && <p><strong>{t("trafficFine.reviewResultLabel")}</strong>{" "}{p.reviewNote} ({date(p.reviewedAt)})</p>}
    </div>)}</div>}
    {handler && !hasReception && <div className="dispute-reception"><p>{t(role === "Admin" ? "reception.adminLockedHint" : "reception.lockedHint")}</p><Button isLoading={busy} onClick={() => void act("receive")}>{t(role === "Admin" ? "detail.adminTakeover" : "detail.investigate")}</Button></div>}
    <fieldset disabled={busy || handler && !hasReception} className="min-w-0 space-y-4 disabled:opacity-50">
    {customer && ["AwaitingCustomerResponse", "AwaitingPayment"].includes(fine.status) && <label className="block text-sm">{t("trafficFine.noteLabel")}<textarea value={note} onChange={e => setNote(e.target.value)} maxLength={2000} className={input} rows={3} /></label>}
    {customer && fine.status === "AwaitingCustomerResponse" && <div className="space-y-2"><p className="text-sm">{t("trafficFine.acceptanceHint")}</p><div className="flex flex-wrap gap-2">
      <Button isLoading={busy} onClick={() => void act("respond", { expectedVersion: fine.version, acceptResponsibility: true })}>{t("trafficFine.accept")}</Button>
      <Button variant="secondary" isLoading={busy} disabled={!note.trim()} onClick={() => void act("respond", { expectedVersion: fine.version, acceptResponsibility: false })}>{t("trafficFine.dispute")}</Button></div></div>}
    {customer && fine.status === "AwaitingPayment" && <div className="space-y-3 rounded-md bg-surface-base p-4">
      {fine.paymentMode === "ReimburseOwner" && <OwnerPaymentCard payment={dispute.ownerPayment} />}
      <h4 className="font-bold">{t("trafficFine.submitProofTitle", { mode: fine.paymentMode === "ReimburseOwner" ? t("trafficFine.submitProofModeReimburse") : t("trafficFine.submitProofModeDirect") })}</h4><p className="text-sm">{t("trafficFine.amountToProve", { amount: money(fine.amount) })}</p>
      <label className="block text-sm">{t("trafficFine.paidAtLabel")}<input type="datetime-local" value={paidAt} aria-invalid={proofAttempted && !validPaymentDate || undefined} onChange={e => setPaidAt(e.target.value)} className={input} /></label>
      <label className="block text-sm">{t("trafficFine.referenceLabel")}<input value={reference} maxLength={150} aria-invalid={proofAttempted && !transactionReference || undefined} onChange={e => setReference(e.target.value)} className={input} /></label>
      <label className="block text-sm">{t("trafficFine.proofImagesLabel")}<input type="file" multiple accept="image/jpeg,image/png,image/webp" aria-invalid={proofAttempted && !validFiles || undefined} onChange={e => addProofFiles(e.currentTarget)} className={input} /></label>
      <p className="text-xs text-text-muted">{t("createTrafficFine.receiptCount", { count: files.length })}</p>
      <FilePhotoPreview files={files} disabled={busy} onRemove={index => setFiles(current => current.filter((_, i) => i !== index))} />
      {proofAttempted && proofInvalid && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{t("trafficFine.errorProofRequired")}</p>}
      <Button type="button" isLoading={busy} onClick={() => void act("payment-proof")}>{t("trafficFine.submitProof")}</Button>
    </div>}
    {owner && fine.paymentMode === "ReimburseOwner" && pending && !pending.ownerReceiptConfirmedAt && <Button isLoading={busy} onClick={() => void act("confirm-owner-receipt")}>{t("trafficFine.confirmReceipt", { amount: money(fine.amount) })}</Button>}
    {owner && fine.status === "AwaitingOwnerRejectionReview" && (
      <div className="space-y-3 rounded-md border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-800 dark:bg-amber-950/30">
        <p className="text-sm font-semibold text-text-primary">{t("trafficFine.ownerRejectionReviewTitle")}</p>
        <p className="text-sm text-text-secondary">{t("trafficFine.ownerRejectionReviewHint")}</p>
        <label className="block text-sm">{t("trafficFine.ownerRejectionNoteLabel")}<textarea value={note} onChange={e => setNote(e.target.value)} maxLength={2000} placeholder={t("trafficFine.ownerRejectionNotePlaceholder")} className={input} rows={3} /></label>
        <div className="flex flex-wrap gap-2">
          <Button isLoading={busy} onClick={() => void act("respond-rejection", { expectedVersion: fine.version, acceptRejection: true })}>
            {t("trafficFine.acceptRejection")}
          </Button>
          <Button variant="secondary" isLoading={busy} disabled={!note.trim()} onClick={() => void act("respond-rejection", { expectedVersion: fine.version, acceptRejection: false })}>
            {t("trafficFine.disputeRejection")}
          </Button>
        </div>
      </div>
    )}
    {handler && hasReception && (() => {
      const showEscalate = role === "Staff" && canStaffEscalate(dispute, userId);
      const showClose = role === "Admin" && fine.status !== "PaymentProofSubmitted";
      const activeTab = (opsTab === "escalate" && !showEscalate) || (opsTab === "close" && !showClose) ? "plan" : opsTab;
      return (
        <div className="space-y-3.5 border-t pt-4">
          {!canDecide && <p className="rounded-md bg-surface-base p-3 text-sm text-text-secondary">{t("workflow.waitForEvidence")}</p>}
          <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-lg border border-ui-border bg-surface-subtle p-1">
            <button type="button" onClick={() => setOpsTab("plan")} className={`rounded-md px-2 py-1.5 text-xs font-semibold transition-colors ${activeTab === "plan" ? "bg-surface-card text-primary shadow-xs" : "text-text-secondary hover:text-text-primary"}`}>
              {t("guide.plan")}
            </button>
            <button type="button" onClick={() => setOpsTab("more")} className={`rounded-md px-2 py-1.5 text-xs font-semibold transition-colors ${activeTab === "more" ? "bg-surface-card text-primary shadow-xs" : "text-text-secondary hover:text-text-primary"}`}>
              {t("guide.more")}
            </button>
            {showEscalate && (
              <button type="button" onClick={() => setOpsTab("escalate")} className={`rounded-md px-2 py-1.5 text-xs font-semibold transition-colors ${activeTab === "escalate" ? "bg-surface-card text-primary shadow-xs" : "text-text-secondary hover:text-text-primary"}`}>
                {t("status.Escalated")}
              </button>
            )}
            {showClose && (
              <button type="button" onClick={() => { setCloseVersion(null); setOpsTab("close"); }} className={`rounded-md px-2 py-1.5 text-xs font-semibold transition-colors ${activeTab === "close" ? "bg-surface-card text-rose-600 shadow-xs dark:text-rose-400" : "text-text-secondary hover:text-text-primary"}`}>
                {t("adminClose.title")}
              </button>
            )}
          </div>

          {activeTab === "plan" && (
            <div className="space-y-3">
              <label className="block text-sm">{t("trafficFine.noteLabel")}<textarea value={note} onChange={e => setNote(e.target.value)} maxLength={2000} className={input} rows={3} /></label>
              {pending && (
                <div className="space-y-2">
                  <p className="text-sm">{t("trafficFine.reviewHint")}</p>
                  <div className="flex flex-wrap gap-2">
                    <Button isLoading={busy} disabled={!canDecide || !note.trim() || (fine.paymentMode === "ReimburseOwner" && !pending.ownerReceiptConfirmedAt)} onClick={() => void act("review-payment", { expectedVersion: fine.version, proofId: pending.id, accept: true })}>{t("trafficFine.approveProof")}</Button>
                    <Button variant="secondary" isLoading={busy} disabled={!canDecide || !note.trim()} onClick={() => void act("review-payment", { expectedVersion: fine.version, proofId: pending.id, accept: false })}>{t("trafficFine.rejectProof")}</Button>
                  </div>
                </div>
              )}
              {fine.status !== "PaymentProofSubmitted" && (
                <div className="space-y-3">
                  {(["Submitted", "ResponsibilityDisputed"].includes(fine.status)
                    || (role === "Admin" && ["AwaitingOwnerRejectionReview", "RejectionDisputed"].includes(fine.status))) && (
                    <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-ui-border bg-surface-subtle/60 p-3 text-xs transition-colors hover:border-primary/40">
                      <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-primary" checked={contactAuthorities} onChange={e => setContactAuthorities(e.target.checked)} />
                      <span>
                        <strong className="block text-[13px] text-text-primary">{t("authorities.label")}</strong>
                        <span className="mt-0.5 block text-xs leading-relaxed text-text-muted">{t("authorities.hint")}</span>
                      </span>
                    </label>
                  )}
                  {role === "Staff" && fine.status === "AwaitingOwnerRejectionReview" && (
                    <p className="rounded-md bg-surface-base p-3 text-xs text-text-secondary">{t("trafficFine.waitingOwnerRejectionHint")}</p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {(["Submitted", "ResponsibilityDisputed"].includes(fine.status)
                      || (role === "Admin" && ["AwaitingOwnerRejectionReview", "RejectionDisputed"].includes(fine.status))) && (
                      <Button isLoading={busy} disabled={!canDecide || note.trim().length < 10 || !fine.matchesRentalPeriod} onClick={() => void act("verify", { expectedVersion: fine.version, contactAuthoritiesIfUnresolved: contactAuthorities })}>
                        {t("trafficFine.verify")}
                      </Button>
                    )}
                    {(role === "Admin" || fine.status !== "AwaitingOwnerRejectionReview") && (
                      <Button variant="secondary" isLoading={busy} disabled={!canDecide || !note.trim()} onClick={() => void act("reject")}>
                        {t("trafficFine.rejectCase")}
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === "more" && (
            <div className="space-y-3">
              <label className="block text-sm">{t("trafficFine.evidenceTargetLabel")}<select value={evidenceTarget} onChange={e => setEvidenceTarget(e.target.value as EvidenceRequestedFrom)} className={input}>
                <option value="Both">{t("party.Both")}</option><option value="Customer">{t("party.Customer")}</option><option value="Owner">{t("party.Owner")}</option></select></label>
              <label className="block text-sm">{t("detail.evidenceRequestTitle")}<textarea value={note} onChange={e => setNote(e.target.value)} maxLength={2000} placeholder={t("detail.evidenceRequestPlaceholder")} className={input} rows={3} /></label>
              <Button type="button" variant="primary" size="sm" className="w-full" isLoading={busy} disabled={!note.trim()} onClick={() => void act("evidence-request")}>{t("trafficFine.requestEvidence")}</Button>
            </div>
          )}

          {activeTab === "escalate" && showEscalate && (
            <DisputeEscalationForm disabled={busy || !hasReception} triggerLabel={t("detail.escalate")} description={t("trafficFine.handoffHint")} onSubmit={handoff} />
          )}

          {activeTab === "close" && showClose && (
            <div className="space-y-3">
              <p className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">{t("guide.closeHint")}</p>
              <textarea aria-label={t("guide.closure")} rows={3} value={adminCloseReason} onChange={e => { setCloseVersion(null); setAdminCloseReason(e.target.value); }} placeholder={t("adminClose.reasonPlaceholder")} className="w-full rounded-lg border border-rose-200 bg-surface-card px-3 py-2 text-[13px] dark:border-rose-800" />
              <label className="flex cursor-pointer items-center gap-2.5 text-xs text-text-secondary">
                <input type="checkbox" className="h-5 w-5 shrink-0 cursor-pointer accent-rose-600" disabled={!adminCloseReason.trim()} checked={closeVersion === dispute.updatedAt} onChange={e => setCloseVersion(e.target.checked ? dispute.updatedAt : null)} />
                <span>{t("guide.confirmClose")}</span>
              </label>
              <Button type="button" variant="danger" size="sm" className="w-full" onClick={() => void forceClose()} isLoading={busy} disabled={busy || closeVersion !== dispute.updatedAt || !adminCloseReason.trim()}>
                {t("adminClose.submit")}
              </Button>
            </div>
          )}
        </div>
      );
    })()}
    </fieldset>
  </section>;
}
