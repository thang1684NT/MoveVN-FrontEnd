import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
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
    if (!valid) { setTicket(null); setError("Mã yêu cầu không hợp lệ."); setLoading(false); return; }
    try {
      const value = await getSupportTicketById(Number(id), request.signal);
      if (request.signal.aborted || current !== sequence.current || !alive.current) return;
      // Never render another user's thread, even if a response is incorrectly scoped.
      if (value.userId !== userId) { setTicket(null); setError("Bạn không có quyền xem yêu cầu này."); return; }
      setTicket(value); setError(null);
    } catch (err) {
      if (!request.signal.aborted && current === sequence.current && alive.current) {
        setError(getApiErrorMessage(err, "Không thể tải yêu cầu. Yêu cầu có thể không tồn tại hoặc không thuộc tài khoản của bạn."));
      }
    } finally { if (!request.signal.aborted && current === sequence.current && alive.current) setLoading(false); }
  }, [id, userId, valid]);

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
      showToast({ type: "success", title: "Đã gửi phản hồi", message: "Thông tin của bạn đã được gửi đến nhân viên." });
    } catch (err) {
      if (alive.current) setReplyError(getApiErrorMessage(err, "Chưa xác nhận được kết quả gửi. Làm mới cuộc trao đổi trước khi gửi lại để tránh trùng tin nhắn."));
    } finally { busy.current = false; if (alive.current) setSending(false); }
  }

  return <div className="mx-auto w-full max-w-5xl space-y-5">
    <Link to={root} className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-text-secondary hover:text-brand-600"><ArrowLeft className="h-4 w-4" />Quay lại yêu cầu của tôi</Link>
    {error && <TicketError message={error} retry={valid ? () => void load(!ticket) : undefined} />}
    {loading && !ticket ? <div role="status" aria-label="Đang tải yêu cầu" className="flex min-h-60 items-center justify-center"><LoadingSpinner /></div> : ticket && <>
      <DashboardHeader eyebrow={audience === "Owner" ? "Hỗ trợ chủ xe" : "Hỗ trợ khách hàng"} title={`${ticket.ticketNumber} · ${ticket.subject}`}
        description="Theo dõi nội dung trao đổi, thời hạn xử lý và đánh giá hỗ trợ sau khi yêu cầu kết thúc."
        actions={<><TicketStatus status={ticket.status} /><TicketPriority priority={ticket.priority} /><Button variant="secondary" size="sm" disabled={loading || sending} onClick={() => void load()}><RefreshCw className="h-4 w-4" />Làm mới</Button></>} />
      <SectionPanel title="Thông tin yêu cầu" contentClassName="space-y-4">
        <p className="break-words text-base font-semibold text-text-primary">{ticket.subject}</p>
        <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          {[{ label: "Nhóm hỗ trợ", value: ticketCategory(ticket.category) }, { label: "Nhân viên phụ trách", value: ticket.assignedStaffName ?? "Chưa phân công" },
            { label: "Tạo lúc", value: formatSupportTicketDateTime(ticket.createdAt) }, { label: "Cập nhật", value: formatSupportTicketDateTime(ticket.lastMessageAt ?? ticket.createdAt) }].map(item => <div key={item.label}><dt className="text-xs text-text-secondary">{item.label}</dt><dd className="mt-1 font-medium text-text-primary">{item.value}</dd></div>)}
        </dl>
        {ticket.bookingId && <Link to={`${audience === "Owner" ? "/owner" : "/customer"}/bookings/${ticket.bookingId}`} className="inline-flex items-center gap-2 text-sm font-semibold text-brand-700 dark:text-brand-300"><CalendarCheck className="h-4 w-4" />Xem booking liên quan</Link>}
      </SectionPanel>
      <TicketQualityPanel ticketId={ticket.id} revision={`${ticket.status}:${ticket.messages.length}`} customer />
      <SectionPanel title="Trao đổi" description="Tin mới nhất ở cuối. Nội dung tự cập nhật mỗi 20 giây khi trang đang hiển thị.">
        <div aria-label="Nội dung trao đổi" className="space-y-5">
          {ticket.messages.map(item => {
            const staff = item.senderRoles.some(role => role === "Staff" || role === "Admin");
            return <div key={item.id} className={`flex min-w-0 gap-2 sm:gap-3 ${staff ? "justify-start" : "justify-end"}`}>
              {staff && <div className="mt-1 hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/40 dark:text-teal-300 sm:flex"><UserRound className="h-4 w-4" /></div>}
              <div className={`min-w-0 max-w-full rounded-2xl px-4 py-3 sm:max-w-[85%] ${staff ? "border border-ui-border bg-surface-subtle text-text-primary" : "bg-brand-700 text-white"}`}>
                <p className={`mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs ${staff ? "text-text-secondary" : "text-brand-100"}`}><span className="font-semibold">{item.senderId === userId ? "Bạn" : item.senderName}{staff ? " · Nhân viên" : ""}</span><span>{formatSupportTicketDateTime(item.createdAt)}</span></p>
                <p className="whitespace-pre-wrap break-words text-sm leading-6 [overflow-wrap:anywhere]">{item.message}</p>
                <SupportTicketAttachmentGallery attachmentUrls={item.attachmentUrls} contrast={staff ? "light" : "dark"} />
              </div>
            </div>;
          })}
        </div>
      </SectionPanel>
      <SectionPanel title="Phản hồi" description={closed ? "Yêu cầu đã kết thúc. Bạn có thể đánh giá hỗ trợ hoặc tạo yêu cầu mới cho vấn đề khác." : "Bổ sung thông tin hoặc ảnh để nhân viên tiếp tục xử lý."}>
        {closed ? <Link to={root} className="inline-flex min-h-10 items-center text-sm font-semibold text-brand-700 dark:text-brand-300">Tạo yêu cầu mới →</Link>
          : <form aria-label="Gửi phản hồi hỗ trợ" onSubmit={submit} className="space-y-4">
            {replyError && <TicketError message={replyError} />}
            <fieldset disabled={sending} className="space-y-4">
              <label className={ticketLabel}><span>Nội dung phản hồi</span><textarea aria-label="Nội dung phản hồi" required maxLength={4000} rows={4} value={message} onChange={event => setMessage(event.target.value)} placeholder="Nhập phản hồi của bạn…" className={`${ticketControl} resize-y`} /><span aria-hidden="true" className="block text-right text-xs font-normal text-text-secondary">{message.length}/4.000</span></label>
              <SupportTicketAttachmentInput value={attachments} onChange={setAttachments} disabled={sending} onUploadingChange={setUploading} />
              <div className="flex justify-end"><Button type="submit" isLoading={sending} disabled={uploading || !message.trim()}><Send className="h-4 w-4" />Gửi phản hồi</Button></div>
            </fieldset>
          </form>}
      </SectionPanel>
    </>}
  </div>;
}
