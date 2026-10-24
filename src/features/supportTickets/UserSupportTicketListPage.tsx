import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, CalendarCheck, Headphones, Plus, RefreshCw, Search, Send, ShieldCheck } from "lucide-react";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Pagination from "@/components/common/Pagination";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import SectionPanel from "@/components/dashboard/SectionPanel";
import { showToast } from "@/components/common/toastStore";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { getBookingById } from "@/features/booking/bookingService";
import { getApiErrorMessage } from "@/services/apiClient";
import SupportTicketAttachmentInput from "./components/SupportTicketAttachmentInput";
import { serializeSupportTicketAttachmentUrls } from "./supportTicketAttachments";
import { formatSupportTicketDateTime, supportTicketCategoryOptions, supportTicketPriorityOptions, supportTicketStatusOptions, ticketCategory } from "./supportTicketConstants";
import { createSupportTicket, getMySupportTickets } from "./supportTicketService";
import { TicketError, TicketPriority, TicketStatus, ticketControl, ticketLabel } from "./UserTicketUi";
import type { TicketAudience } from "./supportTicketNavigation";
import type { PagedResult, SupportTicketListItem } from "./types";

const PAGE_SIZE = 10;

export default function UserSupportTicketListPage({ audience }: { audience: TicketAudience }) {
  const userId = useAuthStore(state => state.user?.userId);
  return <TicketList key={`${userId}:${audience}`} audience={audience} userId={userId} />;
}

function TicketList({ audience, userId }: { audience: TicketAudience; userId?: number }) {
  const root = audience === "Owner" ? "/owner/support-tickets" : "/customer/support-tickets";
  const [params] = useSearchParams();
  const [query, setQuery] = useState({ page: 1, status: "", keyword: "" });
  const [keywordDraft, setKeywordDraft] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [data, setData] = useState<PagedResult<SupportTicketListItem> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(null);
    void getMySupportTickets({ ...query, pageSize: PAGE_SIZE }, controller.signal)
      .then(result => {
        if (controller.signal.aborted) return;
        const last = Math.max(1, result.totalPages ?? Math.ceil(result.totalCount / PAGE_SIZE));
        if (query.page > last) { setQuery(value => ({ ...value, page: last })); return; }
        setData(result);
      })
      .catch(err => { if (!controller.signal.aborted) setError(getApiErrorMessage(err, "Không thể tải yêu cầu hỗ trợ. Vui lòng thử lại.")); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [query, refresh]);

  function search(event: FormEvent) {
    event.preventDefault(); setQuery(value => ({ ...value, page: 1, keyword: keywordDraft.trim() }));
  }
  const totalPages = data?.totalPages ?? Math.ceil((data?.totalCount ?? 0) / PAGE_SIZE);
  return <div className="mx-auto w-full max-w-7xl space-y-6">
    <DashboardHeader eyebrow={audience === "Owner" ? "Hỗ trợ chủ xe" : "Hỗ trợ khách hàng"} title="Trung tâm hỗ trợ"
      description={audience === "Owner" ? "Gửi yêu cầu về đơn thuê, thanh toán, xe và tài khoản. Theo dõi toàn bộ trao đổi với nhân viên tại đây." : "Gửi yêu cầu và theo dõi phản hồi của nhân viên trong một nơi."}
      actions={<Button variant="secondary" onClick={() => setRefresh(value => value + 1)} disabled={loading}><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />Làm mới</Button>} />
    <div className="flex items-start gap-3 rounded-xl border border-teal-200 bg-teal-50/70 px-4 py-3 text-sm text-teal-900 dark:border-teal-900 dark:bg-teal-950/30 dark:text-teal-200">
      <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" /><p>Chỉ hiển thị yêu cầu do bạn gửi. Nhân viên được phân quyền sẽ tiếp nhận và phản hồi; bạn có thể xem thời hạn xử lý trong từng yêu cầu.</p>
    </div>
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(320px,390px)]">
      <SectionPanel title="Yêu cầu của tôi" description="Tìm theo mã hoặc tiêu đề và lọc trạng thái xử lý."
        action={data && <span className="rounded-full bg-surface-subtle px-3 py-1 text-sm font-semibold text-text-secondary">{data.totalCount} yêu cầu</span>} contentClassName="space-y-4">
        <div className="flex flex-wrap gap-3">
          <select aria-label="Trạng thái yêu cầu" value={query.status} onChange={event => setQuery(value => ({ ...value, status: event.target.value, page: 1 }))} className={`${ticketControl} sm:w-44`}>
            {supportTicketStatusOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
          <form onSubmit={search} className="flex min-w-0 flex-1 gap-2">
            <input aria-label="Tìm yêu cầu hỗ trợ" placeholder="Mã hoặc tiêu đề" value={keywordDraft} onChange={event => setKeywordDraft(event.target.value)} className={`${ticketControl} min-w-0`} />
            <Button type="submit" variant="secondary" aria-label="Tìm kiếm"><Search className="h-4 w-4" /></Button>
          </form>
        </div>
        {error && <TicketError message={error} retry={() => setRefresh(value => value + 1)} />}
        {loading ? <div role="status" aria-label="Đang tải yêu cầu" className="flex min-h-60 items-center justify-center"><LoadingSpinner /></div>
          : !error && data && <>
            {data.items.length === 0 ? <div className="rounded-xl border border-dashed border-ui-border p-8 text-center">
              <Headphones className="mx-auto mb-3 h-8 w-8 text-teal-500" /><p className="font-semibold text-text-primary">{query.status || query.keyword ? "Không có yêu cầu phù hợp" : "Bạn chưa gửi yêu cầu nào"}</p>
              <p className="mt-2 text-sm text-text-secondary">{query.status || query.keyword ? "Thử thay đổi trạng thái hoặc từ khóa tìm kiếm." : "Điền thông tin ở phần tạo yêu cầu để nhân viên hỗ trợ bạn."}</p>
            </div> : <div className="space-y-3">
              {data.items.map(item => <Link key={item.id} to={`${root}/${item.id}`} className="group block rounded-xl border border-ui-border bg-surface-card p-4 transition hover:border-brand-400 hover:shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500">
                <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-mono text-xs font-bold text-brand-700 dark:text-brand-300">{item.ticketNumber}</span><TicketStatus status={item.status} /></div>
                <h3 className="mt-3 break-words font-semibold text-text-primary group-hover:text-brand-600 dark:group-hover:text-brand-300">{item.subject}</h3>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-text-secondary"><span>{ticketCategory(item.category)}</span><span>·</span><TicketPriority priority={item.priority} /><span>· {item.messageCount} tin nhắn</span></div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-ui-border pt-3 text-xs text-text-secondary"><span>Cập nhật {formatSupportTicketDateTime(item.lastMessageAt ?? item.createdAt)}</span><span className="inline-flex items-center gap-1 font-semibold text-brand-700 dark:text-brand-300">Xem trao đổi<ArrowRight className="h-3.5 w-3.5" /></span></div>
              </Link>)}
            </div>}
            <Pagination page={query.page} totalPages={totalPages} onPageChange={page => setQuery(value => ({ ...value, page }))} />
          </>}
      </SectionPanel>
      <CreateTicket key={params.get("bookingId") ?? "general"} root={root} audience={audience} userId={userId} bookingParam={params.get("bookingId")} />
    </div>
  </div>;
}

function CreateTicket({ root, audience, userId, bookingParam }: { root: string; audience: TicketAudience; userId?: number; bookingParam: string | null }) {
  const navigate = useNavigate();
  const [form, setForm] = useState({ category: "Booking", subject: "", message: "", priority: "Normal" });
  const [attachments, setAttachments] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [booking, setBooking] = useState<{ id: number; code: string } | null>(null);
  const [contextError, setContextError] = useState<string | null>(null);
  const [contextLoading, setContextLoading] = useState(bookingParam !== null);
  const [refresh, setRefresh] = useState(0);
  const busy = useRef(false);
  const alive = useRef(false);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => {
    if (bookingParam === null) return;
    let cancelled = false; setContextLoading(true); setContextError(null); setBooking(null);
    const id = Number(bookingParam);
    if (!/^\d+$/.test(bookingParam) || !Number.isSafeInteger(id) || id <= 0) {
      setContextError("Mã booking không hợp lệ. Hãy mở hỗ trợ từ chi tiết đơn thuê."); setContextLoading(false); return;
    }
    void getBookingById(id).then(value => {
      if (cancelled) return;
      const participant = audience === "Owner" ? value.ownerId : value.customerId;
      if (participant !== userId) throw new Error("Booking không thuộc vai trò hiện tại của bạn.");
      setBooking({ id: value.id, code: value.bookingCode });
    }).catch(err => { if (!cancelled) setContextError(getApiErrorMessage(err, "Không thể xác minh booking. Hãy mở lại từ đơn thuê của bạn.")); })
      .finally(() => { if (!cancelled) setContextLoading(false); });
    return () => { cancelled = true; };
  }, [bookingParam, audience, userId, refresh]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy.current || uploading || contextLoading || contextError) return;
    if (!form.subject.trim() || !form.message.trim()) { setError("Nhập tiêu đề và nội dung yêu cầu hỗ trợ."); return; }
    busy.current = true; setSending(true); setError(null);
    try {
      const ticket = await createSupportTicket({ ...form, subject: form.subject.trim(), message: form.message.trim(),
        ...(booking ? { bookingId: booking.id, category: "Booking" } : {}), attachmentUrls: serializeSupportTicketAttachmentUrls(attachments) });
      if (!alive.current || useAuthStore.getState().user?.userId !== userId) return;
      showToast({ type: "success", title: "Đã gửi yêu cầu hỗ trợ", message: "Nhân viên sẽ tiếp nhận và phản hồi trong yêu cầu này." });
      navigate(`${root}/${ticket.id}`);
    } catch (err) {
      if (alive.current) setError(getApiErrorMessage(err, "Chưa xác nhận được kết quả gửi. Hãy làm mới danh sách trước khi gửi lại để tránh trùng yêu cầu."));
    } finally { busy.current = false; if (alive.current) setSending(false); }
  }

  return <SectionPanel title="Tạo yêu cầu mới" description="Mô tả vấn đề và cung cấp ảnh để nhân viên kiểm tra." action={<Plus className="h-5 w-5 text-teal-600" />}>
    <form aria-label="Tạo yêu cầu hỗ trợ" onSubmit={submit} className="space-y-4">
      {bookingParam !== null && <div className="space-y-2 rounded-xl border border-brand-200 bg-brand-50/40 p-3 dark:border-brand-800 dark:bg-brand-950/30">
        <p className="flex items-center gap-2 text-sm font-semibold text-text-primary"><CalendarCheck className="h-4 w-4" />{contextLoading ? "Đang xác minh booking…" : booking ? `Booking ${booking.code}` : "Booking liên quan"}</p>
        {booking && <p className="text-xs leading-5 text-text-secondary">Yêu cầu gắn với đơn này. Nếu đã có yêu cầu đang mở cho cùng booking, nội dung sẽ được thêm vào yêu cầu đó.</p>}
        {contextError && <TicketError message={contextError} retry={() => setRefresh(value => value + 1)} />}
        <Link to={root} className="inline-block text-xs font-medium text-brand-700 underline dark:text-brand-300">Chuyển sang yêu cầu chung</Link>
      </div>}
      {error && <TicketError message={error} />}
      <fieldset disabled={sending || contextLoading || !!contextError} className="space-y-4">
        <label className={ticketLabel}><span>Nhóm hỗ trợ</span><select value={form.category} disabled={!!booking} onChange={event => setForm(value => ({ ...value, category: event.target.value }))} className={ticketControl}>{supportTicketCategoryOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
        <label className={ticketLabel}><span>Mức ưu tiên</span><select value={form.priority} onChange={event => setForm(value => ({ ...value, priority: event.target.value }))} className={ticketControl}>{supportTicketPriorityOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
        <label className={ticketLabel}><span>Tiêu đề</span><input required maxLength={booking ? 170 : 200} value={form.subject} onChange={event => setForm(value => ({ ...value, subject: event.target.value }))} placeholder="Bạn cần hỗ trợ vấn đề gì?" className={ticketControl} /></label>
        <label className={ticketLabel}><span>Nội dung</span><textarea aria-label="Nội dung" required maxLength={4000} rows={5} value={form.message} onChange={event => setForm(value => ({ ...value, message: event.target.value }))} placeholder="Mô tả sự việc, thời điểm và điều bạn cần hỗ trợ…" className={`${ticketControl} resize-y`} /><span aria-hidden="true" className="block text-right text-xs font-normal text-text-secondary">{form.message.length}/4.000</span></label>
        <div className="space-y-2"><p className="text-sm font-semibold text-text-primary">Ảnh đính kèm</p><SupportTicketAttachmentInput value={attachments} onChange={setAttachments} disabled={sending} onUploadingChange={setUploading} /></div>
        <Button type="submit" className="w-full" isLoading={sending} disabled={uploading}><Send className="h-4 w-4" />Gửi yêu cầu</Button>
      </fieldset>
    </form>
  </SectionPanel>;
}
