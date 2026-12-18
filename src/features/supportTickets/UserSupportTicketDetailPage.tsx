import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowUpRight, CalendarCheck, MessageSquare, RefreshCw, Send, UserRound } from "lucide-react";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import SectionPanel from "@/components/dashboard/SectionPanel";
import { showToast } from "@/components/common/toastStore";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import TicketQualityPanel from "@/features/supportQuality/components/TicketQualityPanel";
import { getApiErrorMessage } from "@/services/apiClient";
import SupportTicketAttachmentGallery from "./components/SupportTicketAttachmentGallery";
import SupportTicketAttachmentInput from "./components/SupportTicketAttachmentInput";
import SupportTicketNumber from "./components/SupportTicketNumber";
import TicketReopenForm from "./components/TicketReopenForm";
import { serializeSupportTicketAttachmentUrls } from "./supportTicketAttachments";
import { formatSupportTicketDateTime, ticketCategory } from "./supportTicketConstants";
import { addSupportTicketMessage, getSupportTicketById } from "./supportTicketService";
import { TicketError, TicketPriority, TicketStatus, ticketControl } from "./UserTicketUi";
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
  const threadRef = useRef<HTMLDivElement>(null);
  const followLatest = useRef(true);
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

  const latestMessage = ticket?.messages.at(-1)?.id;
  useLayoutEffect(() => {
    const thread = threadRef.current;
    if (thread && followLatest.current) thread.scrollTop = thread.scrollHeight;
  }, [latestMessage]);

  const closed = ticket?.status === "Closed" || ticket?.status === "Resolved";
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy.current || uploading || !ticket || closed || !message.trim()) return;
    busy.current = true; sequence.current++; controller.current?.abort(); setLoading(false); setSending(true); setReplyError(null);
    try {
      const updated = await addSupportTicketMessage(ticket.id, { message: message.trim(), attachmentUrls: serializeSupportTicketAttachmentUrls(attachments) });
      if (!alive.current || useAuthStore.getState().user?.userId !== userId) return;
      followLatest.current = true;
      setTicket(updated); setMessage(""); setAttachments([]); setError(null);
      showToast({ type: "success", title: t("detail.replySuccessTitle"), message: t("detail.replySuccessMessage") });
    } catch (err) {
      if (alive.current) setReplyError(getApiErrorMessage(err, t("detail.replyUnknown")));
    } finally { busy.current = false; if (alive.current) setSending(false); }
  }

  return <div className="support-page mx-auto w-full max-w-6xl space-y-3">
    <Link to={root} className="inline-flex min-h-8 items-center gap-2 rounded-md text-[14px] font-semibold text-text-secondary hover:text-brand-700 dark:hover:text-brand-300"><ArrowLeft size={17} />{t("detail.back")}</Link>
    {error && <TicketError message={error} retry={valid ? () => void load(!ticket) : undefined} />}
    {loading && !ticket ? <div role="status" aria-label={t("loadingAria")} className="flex min-h-60 items-center justify-center"><LoadingSpinner /></div> : ticket && <>
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ui-border bg-surface-card px-3.5 py-3 shadow-sm sm:px-4">
        <div className="min-w-0 flex-1 basis-[15rem]">
          <p className="text-[13px] font-semibold text-brand-700 dark:text-brand-300"><SupportTicketNumber value={ticket.ticketNumber} /></p>
          <h1 className="mt-0.5 break-words text-[19px] font-bold leading-tight text-text-primary sm:text-[23px]">{ticket.subject}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <TicketStatus status={ticket.status} />
          <TicketPriority priority={ticket.priority} />
          <Button type="button" variant="secondary" size="sm" aria-label={t("refresh")} title={t("refresh")} className="w-11 px-0 sm:w-9"
            disabled={loading || sending} onClick={() => void load()}><RefreshCw size={16} /></Button>
        </div>
      </header>

      <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1fr)_320px] 2xl:grid-cols-[minmax(0,1fr)_340px]">
        <section aria-labelledby="support-thread-title" className="min-w-0 overflow-hidden rounded-2xl border border-ui-border bg-surface-card shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ui-border px-3.5 py-3 sm:px-4">
            <h2 id="support-thread-title" className="flex items-center gap-2 text-[15px] font-semibold text-text-primary"><MessageSquare size={17} aria-hidden="true" className="text-[#7C3AED] dark:text-brand-300" />{t("detail.threadTitle")}</h2>
            {ticket.bookingId && <Link to={`${audience === "Owner" ? "/owner" : "/customer"}/bookings/${ticket.bookingId}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 px-2.5 py-1.5 text-[12px] font-semibold text-brand-700 hover:bg-brand-50 dark:border-brand-800 dark:text-brand-200 dark:hover:bg-brand-950">
              <CalendarCheck size={14} aria-hidden="true" />{t("detail.viewBooking")}<ArrowUpRight size={13} aria-hidden="true" />
            </Link>}
          </div>
          <div ref={threadRef} role="region" tabIndex={0} aria-label={t("detail.threadAria")}
            className="max-h-[min(56dvh,36rem)] min-h-36 space-y-2.5 overflow-y-auto overscroll-contain bg-surface-base/70 px-3 py-3.5 sm:px-4"
            onScroll={event => {
              const thread = event.currentTarget;
              followLatest.current = thread.scrollHeight - thread.scrollTop - thread.clientHeight < 64;
            }}>
            {ticket.messages.map(item => {
              const staff = item.senderRoles.some(role => role === "Staff" || role === "Admin");
              return <div key={item.id} className={`flex min-w-0 gap-2 ${staff ? "justify-start" : "justify-end"}`}>
                {staff && <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand-100 text-brand-700 dark:bg-brand-950 dark:text-brand-200"><UserRound size={15} aria-hidden="true" /></span>}
                <div className={`min-w-0 max-w-[90%] rounded-2xl px-3 py-2 sm:max-w-[85%] ${staff ? "rounded-bl-md border border-ui-border bg-surface-card text-text-primary" : "rounded-br-md bg-[#7C3AED] text-white"}`}>
                  <div className={`mb-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] ${staff ? "text-text-secondary" : "text-brand-100"}`}>
                    <span className="break-words font-semibold [overflow-wrap:anywhere]">{item.senderId === userId ? t("you") : item.senderName}{staff ? t("detail.staffSuffix") : ""}</span>
                    <time dateTime={item.createdAt}>{formatSupportTicketDateTime(item.createdAt)}</time>
                  </div>
                  <p className="whitespace-pre-wrap break-words text-[14px] leading-5 [overflow-wrap:anywhere]">{item.message}</p>
                  <SupportTicketAttachmentGallery compact attachmentUrls={item.attachmentUrls} contrast={staff ? "light" : "dark"} />
                </div>
              </div>;
            })}
          </div>
          {closed ? <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ui-border px-3.5 py-3 sm:px-4">
            <p className="text-[13px] text-text-secondary">{t("detail.closedNotice")}</p>
            <Link to={`${root}?new=1`} className="text-[13px] font-semibold text-brand-700 hover:underline dark:text-brand-300">{t("detail.createNew")}</Link>
          </div> : <form aria-label={t("detail.replyFormAria")} onSubmit={submit} className="space-y-2 border-t border-ui-border px-3 py-3 sm:px-4">
            {replyError && <TicketError message={replyError} />}
            <fieldset disabled={sending} className="space-y-2">
              <textarea aria-label={t("detail.replyLabel")} required maxLength={4000} rows={2}
                value={message} onChange={event => setMessage(event.target.value)} placeholder={t("detail.replyPlaceholder")}
                className={`${ticketControl} block min-h-[3.75rem] resize-y !bg-surface-subtle !text-base/5 sm:!text-sm/5`} />
              {message.length > 3500 && <p className="text-right text-[12px] text-text-secondary">{message.length}/4.000</p>}
              <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
                <SupportTicketAttachmentInput compact value={attachments} onChange={setAttachments} disabled={sending} onUploadingChange={setUploading} />
                <Button type="submit" className="ml-auto" size="sm" isLoading={sending} disabled={uploading || !message.trim()}><Send size={16} />{t("detail.replySubmit")}</Button>
              </div>
            </fieldset>
          </form>}
        </section>
        <aside className="min-w-0 space-y-3">
          {closed && <SectionPanel title={t("reopen.title")}>
            <TicketReopenForm key={ticket.id} ticket={ticket} onUpdated={setTicket} />
          </SectionPanel>}
          <SectionPanel title={t("detail.infoTitle")}>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-2.5">
              {[{ label: t("detail.category"), value: ticketCategory(ticket.category) }, { label: t("detail.assignee"), value: ticket.assignedStaffName ?? t("detail.unassigned") },
                { label: t("detail.createdAt"), value: formatSupportTicketDateTime(ticket.createdAt) }, { label: t("detail.updatedAt"), value: formatSupportTicketDateTime(ticket.lastMessageAt ?? ticket.createdAt) },
                ...(ticket.resolvedAt ? [{ label: t("reopen.resolvedAt"), value: formatSupportTicketDateTime(ticket.resolvedAt) }] : []),
                ...(ticket.closedAt ? [{ label: t("reopen.closedAt"), value: formatSupportTicketDateTime(ticket.closedAt) }] : [])].map(item => <div key={item.label}>
                <dt className="text-[12px] text-text-secondary">{item.label}</dt>
                <dd className="mt-0.5 break-words text-[13px] font-medium text-text-primary">{item.value}</dd>
              </div>)}
            </dl>
          </SectionPanel>
          <TicketQualityPanel ticketId={ticket.id} revision={`${ticket.status}:${ticket.messages.length}`} customer />
        </aside>
      </div>
    </>}
  </div>;
}
