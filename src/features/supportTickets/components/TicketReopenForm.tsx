import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";
import { getApiErrorMessage } from "@/services/apiClient";
import { changeTicketReopenRequest, updateSupportTicketStatus } from "../supportTicketService";
import { ticketControl } from "../UserTicketUi";
import type { SupportTicketDetailResponse } from "../types";

export default function TicketReopenForm({ ticket, staff = false, onUpdated }: {
  ticket: SupportTicketDetailResponse;
  staff?: boolean;
  onUpdated: (updated: SupportTicketDetailResponse) => void;
}) {
  const { t } = useTranslation("support");
  const [reason, setReason] = useState("");
  const [declining, setDeclining] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = Boolean(ticket.reopenRequestedAt);

  async function submit(event?: FormEvent, accept = false) {
    event?.preventDefault();
    if (busy || (!accept && reason.trim().length < 10)) return;
    setBusy(true);
    setError("");
    try {
      const expected = staff ? ticket.reopenRequestedAt ?? undefined : undefined;
      const updated = accept
        ? await updateSupportTicketStatus(ticket.id, { status: "InProgress", expectedReopenRequestedAt: expected })
        : await changeTicketReopenRequest(ticket.id, reason.trim(), expected);
      setReason("");
      setDeclining(false);
      onUpdated(updated);
    } catch (err) {
      setError(getApiErrorMessage(err, t("reopen.failed")));
    } finally {
      setBusy(false);
    }
  }

  if (staff && !pending) return null;
  if (!staff && pending) return <p role="status" className="text-sm text-text-secondary">{t("reopen.pending")}</p>;
  return <form onSubmit={submit} className="space-y-3">
    {staff && <p className="text-sm text-text-secondary">{t("reopen.staffHint")}</p>}
    {(!staff || declining) && <label className="block text-sm">{t(staff ? "reopen.declineReason" : "reopen.requestReason")}
      <textarea className={ticketControl + " mt-2 w-full"} value={reason} onChange={e => setReason(e.target.value)}
        rows={3} required minLength={10} maxLength={2000} disabled={busy} />
    </label>}
    {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    <div className="flex flex-wrap gap-2">
      {!staff && <Button type="submit" disabled={busy || reason.trim().length < 10}>{t("reopen.request")}</Button>}
      {staff && <>
        <Button type="button" disabled={busy} onClick={() => void submit(undefined, true)}>{t("reopen.accept")}</Button>
        {declining
          ? <Button type="submit" variant="secondary" disabled={busy || reason.trim().length < 10}>{t("reopen.decline")}</Button>
          : <Button type="button" variant="secondary" disabled={busy} onClick={() => setDeclining(true)}>{t("reopen.decline")}</Button>}
      </>}
    </div>
  </form>;
}
