import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CalendarCheck, RefreshCw, Send, UserRound } from "lucide-react";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import SectionPanel from "@/components/dashboard/SectionPanel";
import { showToast } from "@/components/common/toastStore";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import TicketQualityPanel from "@/features/supportQuality/components/TicketQualityPanel";
import { getApiErrorMessage } from "@/services/apiClient";
import SupportTicketAttachmentGallery from "./components/SupportTicketAttachmentGallery";
import SupportTicketAttachmentInput from "./components/SupportTicketAttachmentInput";
import SupportTicketNumber from "./components/SupportTicketNumber";
import { serializeSupportTicketAttachmentUrls } from "./supportTicketAttachments";
import { formatSupportTicketDateTime, ticketCategory } from "./supportTicketConstants";
import { addSupportTicketMessage, getSupportTicketById } from "./supportTicketService";
import { TicketError, TicketPriority, TicketStatus, ticketControl, ticketLabel } from "./UserTicketUi";
import type { TicketAudience } from "./supportTicketNavigation";
import type { SupportTicketDetailResponse } from "./types";

export default function UserSupportTicketDetailPage({ audience }: { audience: TicketAudience }) {
  const { id = "" } = useParams<{ id: string }>();
  const userId = useAuthStore(state => state.user?.userId);
  return <TicketDetail key={`${userId}:${audience}:${id}`} id={id} audience={audience} userId={userId} />;
}

function TicketDetail({ id, audience, userId }: { id: string; audience: TicketAudience; userId?: number }) {
  const { t } = useTranslation("support");
  const root = audience === "Owner" ? "/owner/support-tickets" : "/customer/support-tickets";
  const [ticket, setTicket] = useState<SupportTicketDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [attachments, setAttachments] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);
  const controller = useRef<AbortController | null>(null);
  const busy = useRef(false);
  const alive = useRef(false);
  const sequence = useRef(0);
  const valid = /^\d+$/.test(id) && Number.isSafeInteger(Number(id)) && Number(id) > 0;

  const load = useCallback(async (foreground = false) => {
    if (busy.current) return;
    const current = ++sequence.current;
    controller.current?.abort();
    const request = new AbortController(); controller.current = request;
    if (foreground) setLoading(true);
    if (!valid) { setTicket(null); setError(t("detail.invalidId")); setLoading(false); return; }
    try {
      const value = await getSupportTicketById(Number(id), request.signal);
      if (request.signal.aborted || current !== sequence.current || !alive.current) return;
      // Never render another user's thread, even if a response is incorrectly scoped.
      if (value.userId !== userId) { setTicket(null); setError(t("detail.forbidden")); return; }
      setTicket(value); setError(null);
    } catch (err) {
      if (!request.signal.aborted && current === sequence.current && alive.current) {
        setError(getApiErrorMessage(err, t("detail.loadFailed")));
      }
    } finally { if (!request.signal.aborted && current === sequence.current && alive.current) setLoading(false); }
  }, [id, userId, valid, t]);

  useEffect(() => {
    const lifecycle = sequence;
    alive.current = true; void load(true);
    const refreshVisible = () => { if (document.visibilityState === "visible") void load(); };
    const timer = window.setInterval(refreshVisible, 20000);
    document.addEventListener("visibilitychange", refreshVisible);
    return () => { alive.current = false; lifecycle.current++; controller.current?.abort(); window.clearInterval(timer); document.removeEventListener("visibilitychange", refreshVisible); };
  }, [load]);

  const closed = ticket?.status === "Closed" || ticket?.status === "Resolved";
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy.current || uploading || !ticket || closed || !message.trim()) return;
    busy.current = true; sequence.current++; controller.current?.abort(); setLoading(false); setSending(true); setReplyError(null);
    try {
      const updated = await addSupportTicketMessage(ticket.id, { message: message.trim(), attachmentUrls: serializeSupportTicketAttachmentUrls(attachments) });
      if (!alive.current || useAuthStore.getState().user?.userId !== userId) return;
      setTicket(updated); setMessage(""); setAttachments([]); setError(null);
      showToast({ type: "success", title: t("detail.replySuccessTitle"), message: t("detail.replySuccessMessage") });
    } catch (err) {
      if (alive.current) setReplyError(getApiErrorMessage(err, t("detail.replyUnknown")));
    } finally { busy.current = false; if (alive.current) setSending(false); }
  }

  return <div className="mx-auto w-full max-w-5xl space-y-5">
    <Link to={root} className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-text-secondary hover:text-brand-600"><ArrowLeft className="h-4 w-4" />{t("detail.back")}</Link>
    {error && <TicketError message={error} retry={valid ? () => void load(!ticket) : undefined} />}
    {loading && !ticket ? <div role="status" aria-label={t("loadingAria")} className="flex min-h-60 items-center justify-center"><LoadingSpinner /></div> : ticket && <>
      <DashboardHeader eyebrow={audience === "Owner" ? t("list.eyebrowOwner") : t("list.eyebrowCustomer")} title={<><SupportTicketNumber value={ticket.ticketNumber} /> · {ticket.subject}</>}
        description={t("detail.description")}
        actions={<><TicketStatus status={ticket.status} /><TicketPriority priority={ticket.priority} /><Button variant="secondary" size="sm" disabled={loading || sending} onClick={() => void load()}><RefreshCw className="h-4 w-4" />{t("refresh")}</Button></>} />
      <SectionPanel title={t("detail.infoTitle")} contentClassName="space-y-4">
        <p className="break-words text-base font-semibold text-text-primary">{ticket.subject}</p>
        <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          {[{ label: t("detail.category"), value: ticketCategory(ticket.category) }, { label: t("detail.assignee"), value: ticket.assignedStaffName ?? t("detail.unassigned") },
            { label: t("detail.createdAt"), value: formatSupportTicketDateTime(ticket.createdAt) }, { label: t("detail.updatedAt"), value: formatSupportTicketDateTime(ticket.lastMessageAt ?? ticket.createdAt) }].map(item => <div key={item.label}><dt className="text-xs text-text-secondary">{item.label}</dt><dd className="mt-1 font-medium text-text-primary">{item.value}</dd></div>)}
        </dl>
        {ticket.bookingId && <Link to={`${audience === "Owner" ? "/owner" : "/customer"}/bookings/${ticket.bookingId}`} className="inline-flex items-center gap-2 text-sm font-semibold text-brand-700 dark:text-brand-300"><CalendarCheck className="h-4 w-4" />{t("detail.viewBooking")}</Link>}
      </SectionPanel>
      <TicketQualityPanel ticketId={ticket.id} revision={`${ticket.status}:${ticket.messages.length}`} customer />
      <SectionPanel title={t("detail.threadTitle")} description={t("detail.threadDescription")}>
        <div aria-label={t("detail.threadAria")} className="space-y-5">
          {ticket.messages.map(item => {
            const staff = item.senderRoles.some(role => role === "Staff" || role === "Admin");
            return <div key={item.id} className={`flex min-w-0 gap-2 sm:gap-3 ${staff ? "justify-start" : "justify-end"}`}>
              {staff && <div className="mt-1 hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/40 dark:text-teal-300 sm:flex"><UserRound className="h-4 w-4" /></div>}
              <div className={`min-w-0 max-w-full rounded-2xl px-4 py-3 sm:max-w-[85%] ${staff ? "border border-ui-border bg-surface-subtle text-text-primary" : "bg-brand-700 text-white"}`}>
                <p className={`mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs ${staff ? "text-text-secondary" : "text-brand-100"}`}><span className="font-semibold">{item.senderId === userId ? t("you") : item.senderName}{staff ? t("detail.staffSuffix") : ""}</span><span>{formatSupportTicketDateTime(item.createdAt)}</span></p>
                <p className="whitespace-pre-wrap break-words text-sm leading-6 [overflow-wrap:anywhere]">{item.message}</p>
                <SupportTicketAttachmentGallery attachmentUrls={item.attachmentUrls} contrast={staff ? "light" : "dark"} />
              </div>
            </div>;
          })}
        </div>
      </SectionPanel>
      <SectionPanel title={t("detail.replyTitle")} description={closed ? t("detail.replyClosedDescription") : t("detail.replyOpenDescription")}>
        {closed ? <Link to={root} className="inline-flex min-h-10 items-center text-sm font-semibold text-brand-700 dark:text-brand-300">{t("detail.createNew")}</Link>
          : <form aria-label={t("detail.replyFormAria")} onSubmit={submit} className="space-y-4">
            {replyError && <TicketError message={replyError} />}
            <fieldset disabled={sending} className="space-y-4">
              <label className={ticketLabel}><span>{t("detail.replyLabel")}</span><textarea aria-label={t("detail.replyLabel")} required maxLength={4000} rows={4} value={message} onChange={event => setMessage(event.target.value)} placeholder={t("detail.replyPlaceholder")} className={`${ticketControl} resize-y`} /><span aria-hidden="true" className="block text-right text-xs font-normal text-text-secondary">{message.length}/4.000</span></label>
              <SupportTicketAttachmentInput value={attachments} onChange={setAttachments} disabled={sending} onUploadingChange={setUploading} />
              <div className="flex justify-end"><Button type="submit" isLoading={sending} disabled={uploading || !message.trim()}><Send className="h-4 w-4" />{t("detail.replySubmit")}</Button></div>
            </fieldset>
          </form>}
      </SectionPanel>
    </>}
  </div>;
}
