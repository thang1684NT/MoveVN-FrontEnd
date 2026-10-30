import { ArrowUp, Bot, CalendarCheck, Check, ChevronLeft, ExternalLink, Headphones, History, Loader2, LogIn, MessageCircle, Plus, RotateCcw, ThumbsDown, ThumbsUp, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode, type SetStateAction } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation } from "react-router-dom";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { assistantError, createConversation, getHistory, getMessage, handoff, listConversations, sendFeedback, sendQuestion } from "@/features/assistant/assistantService";
import type { AssistantAnswer, Conversation, ResourceCard, TimelineItem } from "@/features/assistant/assistantService";
import { subscribeAssistant } from "@/features/assistant/assistantConnection";
import { AgentBlocks } from "./AssistantBookingCards";
import BookingFunnel from "./BookingFunnel";
import { getApiErrorMessage } from "@/services/apiClient";
import { supportTicketRoot } from "@/features/supportTickets/supportTicketNavigation";
import { getRoleFromPath } from "@/features/auth/utils/roleRedirect";
import { hasConversationDockAccess, hasPublicQuickActions, type EmbeddedChat } from "./publicQuickActions";

const statusText = { BotActive: "Tư vấn cùng AI", WaitingForStaff: "Đang chờ nhân viên", StaffActive: "Nhân viên đang hỗ trợ", Closed: "Cuộc trò chuyện đã kết thúc" };
const prompts = ["Thuê xe cần giấy tờ gì?", "Tìm xe phù hợp với tôi", "Tôi muốn xem booking của mình"];
const money = (value: number) => new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(value);

export default function AssistantWidget({ embedded }: { embedded?: EmbeddedChat } = {}) {
  const user = useAuthStore((state) => state.user);
  const token = useAuthStore((state) => state.token);
  const location = useLocation();
  if (!user || !token?.accessToken) return null;
  const dockAccess = hasConversationDockAccess(user.roles, location.pathname);
  if (embedded) { if (!dockAccess) return null; }
  else if (/^\/(admin|staff|chat)(\/|$)/.test(location.pathname) || /\/check-(in|out)$/.test(location.pathname) || dockAccess) return null;
  return <AssistantPanel key={user?.userId ?? "guest"} embedded={embedded} />;
}

function AssistantPanel({ embedded }: { embedded?: EmbeddedChat }) {
  const user = useAuthStore((state) => state.user);
  const activeRole = useAuthStore((state) => state.activeRole);
  const location = useLocation();
  const groupedDock = hasPublicQuickActions(location.pathname) && Boolean(user?.roles.some(role => role === "Customer" || role === "Owner"));
  const ticketRoot = supportTicketRoot(user?.roles ?? [], getRoleFromPath(location.pathname) ?? activeRole);
  const [localOpen, setLocalOpen] = useState(false);
  const open = embedded ? embedded.active : localOpen;
  const setOpen = (value: SetStateAction<boolean>) => {
    if (embedded) { if (!(typeof value === "function" ? value(open) : value)) embedded.onClose(); }
    else setLocalOpen(value);
  };
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [items, setItems] = useState<TimelineItem[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [funnelOpen, setFunnelOpen] = useState(false);
  const [connected, setConnected] = useState(false);
  const [revision, setRevision] = useState(0);
  const [progress, setProgress] = useState("MoveVN đang tìm câu trả lời…");
  const [confirmStaff, setConfirmStaff] = useState(false);
  const [staffNote, setStaffNote] = useState("");
  const [firstPage, setFirstPage] = useState(1);
  const [votes, setVotes] = useState<Record<string, boolean>>({});
  const hydrated = useRef(false);
  const latestAnswerId = [...items].reverse().find(item => item.answer)?.id;
  useEffect(() => { setRevision(value => value + 1); }, [latestAnswerId]);
  const earliestPage = useRef<number | null>(null);
  const generation = useRef(0);
  const alive = useRef(true);
  const sendLock = useRef(false);
  const attempt = useRef<{ conversationId: string; content: string; clientId: string } | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const embeddedContainer = embedded?.container;
  useEffect(() => {
    const field = input.current;
    if (!embeddedContainer || !open || !field) return;
    field.style.height = "auto";
    field.style.height = `${Math.min(field.scrollHeight, 120)}px`;
  }, [draft, open, embeddedContainer]);
  const launcher = useRef<HTMLButtonElement>(null);
  const storageKey = `movevn_assistant_${user?.userId}`;

  useEffect(() => {
    const lifecycle = generation;
    alive.current = true;
    return () => { alive.current = false; lifecycle.current++; };
  }, []);
  useEffect(() => {
    const close = () => setOpen(false);
    window.addEventListener("movevn:chat-open", close);
    return () => window.removeEventListener("movevn:chat-open", close);
  }, []);
  useEffect(() => {
    if (!open) return;
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") { setOpen(false); launcher.current?.focus(); } };
    window.addEventListener("keydown", escape);
    input.current?.focus();
    return () => window.removeEventListener("keydown", escape);
  }, [open]);
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [items.length, pending, open]);

  const refresh = useCallback(async (selected: Conversation, signal?: AbortSignal) => {
    const epoch = generation.current;
    const initial = await getHistory(selected.id, 1, signal);
    const lastPage = Math.max(1, Math.ceil(initial.totalCount / 50));
    const startPage = Math.min(earliestPage.current ?? lastPage, lastPage);
    const rows: TimelineItem[] = [];
    for (let pageNumber = startPage; pageNumber <= lastPage; pageNumber++) {
      const page = pageNumber === 1 ? initial : await getHistory(selected.id, pageNumber, signal);
      rows.push(...page.items);
    }
    if (!alive.current || epoch !== generation.current || signal?.aborted) return;
    earliestPage.current = startPage;
    setItems(rows);
    setFirstPage(startPage);
    const active = rows.find((item) => item.role === "user" && ["Queued", "Processing"].includes(item.status));
    setPending(Boolean(active));
    const failed = [...rows].reverse().find((item) => item.role === "user" && item.status === "Failed");
    if (failed?.requestId && failed === rows[rows.length - 1]) {
      const result = await getMessage(selected.id, failed.requestId, signal);
      if (alive.current && epoch === generation.current && !signal?.aborted) setError(assistantError(result.errorCode));
    } else setError(null);
  }, []);

  useEffect(() => {
    if (!open || !user || hydrated.current) return;
    const abort = new AbortController();
    const epoch = generation.current;
    setLoading(true);
    listConversations(abort.signal).then(async (page) => {
      if (abort.signal.aborted || epoch !== generation.current) return;
      setConversations(page.items);
      const stored = localStorage.getItem(storageKey);
      const selected = page.items.find((item) => item.id === stored) ?? page.items.find((item) => item.status !== "Closed") ?? null;
      setConversation(selected);
      if (selected) await refresh(selected, abort.signal);
      hydrated.current = true;
    }).catch((err) => {
      if (!abort.signal.aborted) setError(getApiErrorMessage(err, "Chưa kết nối được với máy chủ. Bạn thử lại nhé."));
    }).finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, [open, user, refresh, storageKey]);

  useEffect(() => {
    if (!open || !user || !conversation) return;
    const abort = new AbortController();
    const stop = subscribeAssistant(event => {
      if (event.conversationId !== conversation.id || abort.signal.aborted) return;
      const labels: Record<string, string> = { "vehicles.search": "Đang tìm xe…", "vehicles.availability": "Đang kiểm tra ngày trống…", "pricing.quote": "Đang tính giá chuyến đi…", "booking.draft.prepare": "Đang chuẩn bị xác nhận…" };
      setProgress(labels[event.status] ?? "MoveVN đang xử lý…");
      if (["Completed", "Failed", "Cancelled", "DraftUpdated", "Finishing"].includes(event.status)) {
        setRevision(value => value + 1);
        void refresh(conversation, abort.signal).catch(() => undefined);
        void listConversations(abort.signal).then(page => { const current = page.items.find(x => x.id === conversation.id); if (current && !abort.signal.aborted) setConversation(previous => previous?.status === current.status ? previous : current); }).catch(() => undefined);
      }
    }, online => { if (!abort.signal.aborted) { setConnected(online); if (online) { setRevision(value => value + 1); void refresh(conversation, abort.signal).catch(() => undefined); } } });
    return () => { abort.abort(); stop(); };
  }, [open, user, conversation, refresh]);

  useEffect(() => {
    if (!open || !conversation) return;
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        await refresh(conversation, abort.signal);
        if (conversation.ticketId) {
          const page = await listConversations(abort.signal);
          const current = page.items.find((item) => item.id === conversation.id);
          if (!abort.signal.aborted && current && current.status !== conversation.status) setConversation(current);
        }
      } catch (err) { if (!abort.signal.aborted) setError(getApiErrorMessage(err, "Kết nối bị gián đoạn. Đang thử kết nối lại.")); }
      if (!abort.signal.aborted && (pending || conversation.status === "WaitingForStaff" || conversation.status === "StaffActive")) timer = setTimeout(poll, connected && conversation.status === "BotActive" ? 15000 : 3000);
    };
    void poll();
    return () => { abort.abort(); clearTimeout(timer); };
  }, [open, conversation, pending, refresh, connected]);

  async function send(content = draft) {
    if (!user || !content.trim() || content.trim().length > 2000 || sendLock.current || pending) return;
    sendLock.current = true;
    setBusy(true); setError(null);
    const epoch = generation.current;
    try {
      const current = conversation ?? await createConversation();
      if (!alive.current || epoch !== generation.current) return;
      setConversation(current); hydrated.current = true; localStorage.setItem(storageKey, current.id);
      const request = attempt.current?.conversationId === current.id && attempt.current.content === content.trim()
        ? attempt.current : { conversationId: current.id, content: content.trim(), clientId: crypto.randomUUID() };
      attempt.current = request;
      const result = await sendQuestion(current.id, request.content, request.clientId);
      if (!alive.current || epoch !== generation.current) return;
      attempt.current = null; setDraft(""); setPending(["Queued", "Processing"].includes(result.status));
      await refresh(current);
    } catch (err) { if (alive.current && epoch === generation.current) setError(getApiErrorMessage(err, "Chưa gửi được tin nhắn. Nhấn gửi lại để thử tiếp.")); }
    finally { sendLock.current = false; if (alive.current && epoch === generation.current) { setBusy(false); input.current?.focus(); } }
  }

  function newConversation() {
    generation.current++; attempt.current = null; hydrated.current = true; earliestPage.current = null;
    setConversation(null); setItems([]); setDraft(""); setPending(false); setError(null); setHistoryOpen(false); setConfirmStaff(false);
    localStorage.removeItem(storageKey); input.current?.focus();
  }

  async function choose(current: Conversation) {
    generation.current++; earliestPage.current = null; setConversation(current); setError(null); setHistoryOpen(false); setLoading(true); setConfirmStaff(false);
    localStorage.setItem(storageKey, current.id);
    try { await refresh(current); } catch (err) { setError(getApiErrorMessage(err, "Không tải được hội thoại.")); } finally { setLoading(false); }
  }

  async function showHistory() {
    setHistoryOpen(true); setLoading(true);
    try { setConversations((await listConversations()).items); } catch (err) { setError(getApiErrorMessage(err, "Không tải được lịch sử.")); } finally { setLoading(false); }
  }

  async function transfer() {
    if (!staffNote.trim() || sendLock.current) return;
    sendLock.current = true; setBusy(true); setError(null);
    try {
      const current = conversation ?? await createConversation();
      const updated = await handoff(current.id, staffNote.trim());
      if (!alive.current) return;
      setConversation(updated); setConfirmStaff(false); setPending(false); hydrated.current = true;
      localStorage.setItem(storageKey, updated.id); await refresh(updated);
    } catch (err) { if (alive.current) setError(getApiErrorMessage(err, "Chưa chuyển được yêu cầu. Bạn thử lại nhé.")); }
    finally { sendLock.current = false; if (alive.current) setBusy(false); }
  }

  async function vote(messageId: string, helpful: boolean) {
    if (!conversation) return;
    try { await sendFeedback(conversation.id, messageId, helpful); setVotes((old) => ({ ...old, [messageId]: helpful })); }
    catch (err) { setError(getApiErrorMessage(err, "Chưa gửi được đánh giá.")); }
  }

  async function earlier() {
    if (!conversation || firstPage <= 1) return;
    setLoading(true);
    try { const page = await getHistory(conversation.id, firstPage - 1); earliestPage.current = firstPage - 1; setItems((old) => [...page.items, ...old]); setFirstPage(firstPage - 1); }
    catch (err) { setError(getApiErrorMessage(err, "Chưa tải được tin nhắn cũ.")); } finally { setLoading(false); }
  }

  const staff = conversation?.status === "WaitingForStaff" || conversation?.status === "StaffActive";
  const closed = conversation?.status === "Closed";
  const lastQuestion = [...items].reverse().find((item) => item.role === "user")?.content;
  const iconButton = "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-text-muted transition hover:bg-surface-subtle hover:text-text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:opacity-40";
  const renderChat = (content: ReactNode) => embedded ? (embedded.container ? createPortal(content, embedded.container) : null) : content;

  return <div className={embedded ? "contents" : "fixed bottom-5 right-5 z-[60] sm:bottom-7 sm:right-7"}>
    {open && renderChat(<section role={embedded ? undefined : "dialog"} aria-label="Trợ lý MoveVN" className={embedded ? "flex min-h-0 flex-1 flex-col overflow-hidden bg-surface-card text-text-primary" : `absolute right-0 flex w-[min(400px,calc(100vw-40px))] flex-col overflow-hidden rounded-2xl border border-ui-border bg-surface-card text-text-primary shadow-[0_12px_48px_rgba(0,0,0,0.16)] ${groupedDock ? "bottom-[204px] h-[min(640px,calc(100dvh-15rem))]" : "bottom-[72px] h-[min(640px,calc(100dvh-116px))]"}`}>
      <header className={`flex shrink-0 items-center gap-2 border-b border-ui-border ${embedded ? "px-3 py-1.5" : "px-4 py-3"}`}>
        {!embedded && <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">{staff ? <Headphones size={22} /> : <Bot size={23} />}</div>}
        <div className="min-w-0 flex-1">{!embedded && <h2 className="text-[15px] font-semibold">Trợ lý MoveVN</h2>}<p className="flex items-center gap-1.5 text-xs text-text-muted"><span className={`h-1.5 w-1.5 shrink-0 rounded-full ${closed ? "bg-neutral-400" : "bg-emerald-500"}`} /><span className="truncate">{statusText[conversation?.status ?? "BotActive"]}</span></p></div>
        {user && <><button className={iconButton} title="Đặt xe nhanh" aria-label="Đặt xe nhanh" onClick={() => setFunnelOpen(true)} disabled={busy}><CalendarCheck size={17} /></button><button className={iconButton} title="Lịch sử trò chuyện" aria-label="Lịch sử trò chuyện" onClick={() => void showHistory()} disabled={busy}><History size={17} /></button><button className={iconButton} title="Cuộc trò chuyện mới" aria-label="Cuộc trò chuyện mới" onClick={newConversation} disabled={busy}><Plus size={19} /></button></>}
        {!embedded && <button className={iconButton} title="Đóng trợ lý" aria-label="Đóng trợ lý" onClick={() => { setOpen(false); launcher.current?.focus(); }}><X size={19} /></button>}
      </header>

      {!user ? <div className="flex flex-1 flex-col items-center justify-center gap-4 px-7 text-center"><Bot size={36} className="text-emerald-700" /><h3 className="text-lg font-semibold">Chào bạn, mình là trợ lý MoveVN</h3><p className="text-sm leading-6 text-text-muted">Bạn đang tìm xe hay cần hỗ trợ chuyến đi?</p><Link to={`/login?from=${encodeURIComponent(location.pathname)}`} onClick={() => setOpen(false)} className="mt-2 inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-emerald-800"><LogIn size={16} />Đăng nhập để trò chuyện</Link></div>
      : historyOpen ? <div className="min-h-0 flex-1 overflow-y-auto p-4"><button className="mb-4 inline-flex items-center gap-1 text-sm text-text-muted" onClick={() => setHistoryOpen(false)}><ChevronLeft size={16} />Quay lại</button><h3 className="mb-3 text-sm font-semibold">Lịch sử trò chuyện</h3>{loading ? <Loader2 className="animate-spin text-emerald-700" /> : conversations.length === 0 ? <p className="text-sm text-text-muted">Chưa có cuộc trò chuyện.</p> : conversations.map((item) => <button key={item.id} onClick={() => void choose(item)} className="flex w-full items-center gap-3 border-b border-ui-border py-4 text-left hover:bg-surface-base"><MessageCircle size={18} className="shrink-0 text-emerald-700" /><span className="min-w-0 flex-1"><span className="block text-sm font-medium">{item.ticketId ? `Yêu cầu #${item.ticketId}` : "Trò chuyện với MoveVN"}</span><span className="block text-xs text-text-muted">{new Date(item.createdAt).toLocaleString("vi-VN")} · {statusText[item.status]}</span></span></button>)}</div>
      : <>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5" aria-live="polite" aria-relevant="additions">
          {loading && items.length === 0 ? <div className="flex justify-center py-12"><Loader2 className="animate-spin text-emerald-700" aria-label="Đang tải" /></div> : items.length === 0 && <div className="py-5"><span className="mb-4 inline-flex rounded-lg bg-emerald-50 p-3 text-emerald-700"><Bot size={27} /></span><h3 className="text-lg font-semibold">Mình có thể giúp gì cho bạn?</h3><p className="mt-2 text-sm leading-6 text-text-muted">Cùng tìm chiếc xe phù hợp hoặc giải đáp về chuyến đi của bạn.</p><div className="mt-6 flex flex-col items-start gap-2">{prompts.map((text) => <button key={text} disabled={busy} onClick={() => void send(text)} className="max-w-full rounded-lg border border-ui-border px-3 py-2.5 text-left text-sm hover:border-emerald-400 hover:bg-emerald-50 disabled:opacity-50">{text}</button>)}</div></div>}
          {firstPage > 1 && <button onClick={() => void earlier()} disabled={loading} className="mb-4 w-full text-xs text-emerald-700">Xem tin trước</button>}
          <div className="space-y-5">{items.map((item) => <div key={item.id} className={item.role === "user" ? "flex justify-end" : ""}>
            <div className={item.role === "user" ? "max-w-[88%] rounded-lg bg-emerald-700 px-3.5 py-2.5 text-sm text-white" : "min-w-0 text-sm"}>
              {item.role !== "user" && <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-emerald-700">{item.role === "staff" ? <Headphones size={13} /> : <Bot size={14} />}{item.role === "staff" ? "Nhân viên MoveVN" : "MoveVN AI"}</p>}
              <p className="whitespace-pre-wrap break-words leading-6 [overflow-wrap:anywhere]">{item.status === "Stale" ? assistantError("AI_SOURCE_STALE") : item.content}</p>
              {item.answer && <AnswerDetails answer={item.answer} onNavigate={() => setOpen(false)} onMore={() => void send("Xem thêm xe theo các điều kiện vừa tìm")} disabled={busy || pending || staff} />}
              {item.answer?.blocks && conversation && <AgentBlocks blocks={item.answer.blocks} conversationId={conversation.id} onChanged={() => setRevision(value => value + 1)} />}
              {item.role === "assistant" && item.status === "Completed" && item.requestId && <div className="mt-2 flex gap-1">{[true, false].map((helpful) => <button key={String(helpful)} className={`flex h-7 w-7 items-center justify-center rounded ${votes[item.requestId!] === helpful ? "bg-emerald-50 text-emerald-700" : "text-text-muted hover:bg-surface-subtle"}`} aria-label={helpful ? "Câu trả lời hữu ích" : "Câu trả lời chưa hữu ích"} title={helpful ? "Hữu ích" : "Chưa hữu ích"} onClick={() => void vote(item.requestId!, helpful)}>{helpful ? <ThumbsUp size={13} /> : <ThumbsDown size={13} />}</button>)}</div>}
              {item.role === "user" && item.status === "Failed" && <span className="mt-1 block text-xs text-emerald-100">Chưa nhận được câu trả lời</span>}
            </div>
          </div>)}</div>
          {pending && <p className="mt-5 flex items-center gap-2 text-xs text-text-muted"><Loader2 size={15} className="animate-spin text-emerald-700" />{progress}</p>}
          {staff && <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-900">{conversation?.status === "WaitingForStaff" ? "Yêu cầu đã được gửi. Bạn có thể nhắn thêm trong lúc chờ nhân viên tiếp nhận." : "Nhân viên đã tiếp nhận. Bạn tiếp tục trao đổi tại đây nhé."}{conversation?.ticketId && <Link onClick={() => setOpen(false)} to={`${ticketRoot}/${conversation.ticketId}`} className="mt-1 block font-medium underline">Xem yêu cầu #{conversation.ticketId}</Link>}</div>}
          <div ref={bottom} />
        </div>
        {error && <div role="alert" className="mx-4 mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs leading-5 text-rose-800">{error}<button disabled={busy || pending} onClick={() => { if (draft.trim() || lastQuestion) void send(draft.trim() || lastQuestion!); else { hydrated.current = false; setOpen(false); } }} className="mt-1 flex items-center gap-1 font-semibold"><RotateCcw size={12} />Thử lại</button></div>}
        {confirmStaff ? <div className="shrink-0 border-t border-ui-border p-4"><p className="text-sm font-semibold">Chuyển sang nhân viên?</p><p className="mt-1 text-xs leading-5 text-text-muted">Nhân viên sẽ được xem nội dung cuộc trò chuyện để hỗ trợ bạn.</p><textarea aria-label="Nội dung cần nhân viên hỗ trợ" placeholder="Bạn cần hỗ trợ vấn đề gì?" value={staffNote} onChange={(event) => setStaffNote(event.target.value)} maxLength={4000} rows={2} className="mt-3 w-full resize-none rounded-lg border border-ui-border p-2 text-sm outline-none focus:border-emerald-600" /><div className="mt-2 flex justify-end gap-2"><button disabled={busy} onClick={() => setConfirmStaff(false)} className="px-3 py-2 text-sm text-text-secondary">Quay lại</button><button disabled={busy || !staffNote.trim()} onClick={() => void transfer()} className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-3 py-2 text-sm text-white disabled:opacity-40">{busy ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}Đồng ý chuyển</button></div></div>
        : closed ? <div className="border-t p-4"><button onClick={newConversation} className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 p-3 text-sm text-white"><Plus size={16} />Bắt đầu trò chuyện mới</button></div>
        : <form className="shrink-0 border-t border-ui-border px-4 pb-3 pt-3" onSubmit={(event) => { event.preventDefault(); void send(); }}>
          {!staff && <QuickReplies disabled={busy || pending} onPick={(text) => void send(text)} serverReplies={[...items].reverse().find(item => item.answer)?.answer?.quickReplies} lastAnswer={[...items].reverse().find((item) => item.role !== "user")?.content ?? ""} />}
          <div className="flex items-end gap-2 rounded-lg border border-ui-border bg-surface-base p-2 focus-within:border-emerald-600"><textarea ref={input} value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void send(); } }} maxLength={2000} rows={embedded ? 1 : 2} aria-label="Tin nhắn cho trợ lý" placeholder={staff ? "Nhắn cho nhân viên…" : "Hỏi MoveVN…"} className="min-w-0 flex-1 resize-none bg-transparent px-1 text-base leading-5 sm:text-sm outline-none placeholder:text-text-muted" /><button type="submit" aria-label="Gửi tin nhắn" title="Gửi tin nhắn" disabled={busy || pending || !draft.trim()} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 disabled:bg-surface-subtle disabled:text-text-muted">{busy ? <Loader2 size={17} className="animate-spin" /> : <ArrowUp size={18} />}</button></div>
          <div className="mt-2 flex items-center justify-between"><span className="text-caption text-text-muted">{draft.length > 1800 ? `${draft.length}/2000` : "MoveVN"}</span>{user.roles.includes("Customer") && !staff && <button type="button" disabled={busy} onClick={() => { setStaffNote(lastQuestion ?? ""); setConfirmStaff(true); }} className="flex items-center gap-1.5 text-xs font-medium text-text-muted hover:text-emerald-700"><Headphones size={13} />Gặp nhân viên</button>}</div>
        </form>}
      </>}
    </section>)}
    {open && funnelOpen && user && conversation && <BookingFunnel
      key={conversation.id}
      conversationId={conversation.id}
      revision={revision}
      vehicles={[...items].reverse().find(item => item.answer?.cards.some(card => card.name === "vehicles.search"))?.answer?.cards.find(card => card.name === "vehicles.search")?.data.items ?? []}
      onClose={() => setFunnelOpen(false)}
    />}
    {!embedded && <button ref={launcher} aria-label={open ? "Đóng trợ lý MoveVN" : "Mở trợ lý MoveVN"} aria-expanded={open} title="Trợ lý MoveVN" onClick={() => { if (!open) window.dispatchEvent(new Event("movevn:assistant-open")); setOpen((value) => !value); }} className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-700 text-white shadow-lg transition hover:bg-emerald-800 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-emerald-200">{open ? <X size={20} /> : <Bot size={21} />}</button>}
  </div>;
}

function QuickReplies({ disabled, onPick, lastAnswer, serverReplies }: { disabled: boolean; onPick: (text: string) => void; lastAnswer: string; serverReplies?: string[] }) {
  const lower = lastAnswer.toLowerCase();
  let chips: string[] = ["Tìm xe máy dưới 500k/ngày", "Có mã giảm giá nào không?", "Tôi muốn xem booking của mình"];
  if (/ngày|date|thời gian|lịch/.test(lower)) chips = ["1/10 - 3/10", "Cuối tuần này", "Tôi chưa chốt ngày"];
  else if (/tổng hay|ngân sách|bao nhiêu|triệu/.test(lower)) chips = ["3tr tổng chuyến", "3tr/ngày", "Rẻ nhất trước"];
  else if (/loại xe|xe máy|ô tô|tô/.test(lower)) chips = ["Xe máy", "Ô tô 4 chỗ", "Ô tô 7 chỗ"];
  else if (/ở đâu|nhận xe|khu vực|đà nẵng|hồ chí minh|hà nội/.test(lower)) chips = ["Ngũ Hành Sơn, Đà Nẵng", "Hải Châu, Đà Nẵng", "Sơn Trà, Đà Nẵng"];
  return <div className="mb-2 flex flex-wrap gap-1.5">{(serverReplies ?? chips).map((text) => <button key={text} type="button" disabled={disabled} onClick={() => onPick(text)} className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs text-emerald-800 hover:bg-emerald-100 disabled:opacity-40">{text}</button>)}</div>;
}

function AnswerDetails({ answer, onNavigate, onMore, disabled }: { answer: AssistantAnswer; onNavigate: () => void; onMore: () => void; disabled: boolean }) {
  const date = (value: string) => new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" }).format(new Date(value));
  return <>
    {answer.cards.map((group, index) => <div key={index} className="mt-3 space-y-2">
      {group.data.lookupStatus === "unavailable" && <p className="text-xs text-amber-700">Tra cứu đang gián đoạn. Bạn thử lại hoặc gặp nhân viên nhé.</p>}
      {group.name === "promotions.list" && <PromoCards group={group} />}
      {group.name === "vehicles.reviews" && <ReviewCards group={group} onNavigate={onNavigate} />}
      {group.name !== "promotions.list" && group.name !== "vehicles.reviews" && <>
        {group.name.startsWith("vehicles.") && group.data.availabilityChecked === false && <p className="text-xs text-text-secondary">Giá cơ bản; cần ngày nhận và trả để kiểm tra lịch trống.</p>}
        {group.data.availabilityChecked && group.data.startDate && group.data.endDate && <p className="break-words text-xs text-text-secondary">Lịch thuê: {date(group.data.startDate)} - {date(group.data.endDate)}</p>}
        {(group.data.items ?? [group.data]).filter((card) => card.id).map((card: ResourceCard) => <Link key={card.id} to={group.name.startsWith("vehicles.") ? `/vehicle/${card.id}` : `/customer/bookings/${card.id}`} onClick={onNavigate} className="flex items-start gap-3 overflow-hidden rounded-lg border border-ui-border p-2.5 hover:border-emerald-500">
          {(card.featuredImage || card.vehicleImage) && <img src={card.featuredImage || card.vehicleImage} alt="" className="h-14 w-20 shrink-0 rounded object-cover" />}
          <div className="min-w-0 flex-1">
            <p className="break-words text-xs font-semibold">{card.bookingCode || card.vehicleName || `${card.brandName ?? ""} ${card.modelName ?? ""}`.trim() || `#${card.id}`}</p>
            <p className="mt-1 break-words text-xs text-text-secondary">{[card.seatCount ? `${card.seatCount} chỗ` : null, card.transmission, card.fuelType, card.areaName].filter(Boolean).join(" · ")}</p>
            {card.pricePerDay != null && <p className="mt-1 text-xs text-emerald-700">{money(card.pricePerDay)}/ngày</p>}
            {card.totalDynamicPrice != null && <p className="mt-1 text-xs font-semibold text-emerald-700">{money(card.totalDynamicPrice)} / {card.rentalDays} ngày</p>}
            {card.totalAmount != null && <p className="mt-1 text-xs text-emerald-700">{money(card.totalAmount)}</p>}
            {card.quote && <p className="mt-1 text-xs">Dự kiến hoàn: {money(card.quote.refundAmount)}</p>}
            <span className="mt-1 inline-block text-xs text-text-muted">Xem chi tiết</span>
          </div><ExternalLink size={13} className="shrink-0 text-text-muted" />
        </Link>)}
        {group.data.hasMore && <button type="button" disabled={disabled} onClick={onMore} className="text-xs font-semibold text-emerald-700 disabled:opacity-40">Xem thêm xe</button>}
      </>}
    </div>)}
    {answer.sources.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{answer.sources.filter((source, index, all) => all.findIndex((s) => s.id === source.id) === index).map((source) => <Link key={source.id} to={`/policies/${encodeURIComponent(source.slug)}`} onClick={onNavigate} className="inline-flex max-w-full items-center gap-1 rounded border border-ui-border px-2 py-1 text-caption text-text-muted hover:text-emerald-700"><ExternalLink size={11} className="shrink-0" /><span className="break-words">{source.title}</span></Link>)}</div>}
  </>;
}

function PromoCards({ group }: { group: AssistantAnswer["cards"][number] }) {
  const items = (group.data.items ?? []).filter((card) => card.id);
  if (items.length === 0) return <p className="text-xs text-text-muted">Hiện chưa có mã giảm giá nào.</p>;
  const discount = (card: ResourceCard) => card.discountType === "Percent"
    ? `Giảm ${card.discountValue}%${card.maxDiscountAmount ? ` (tối đa ${money(card.maxDiscountAmount)})` : ""}`
    : `Giảm ${money(card.discountValue ?? 0)}`;
  return <>{items.map((card) => <div key={card.id} className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-2.5">
    <p className="text-xs font-semibold text-emerald-800">{card.code} — {card.name}</p>
    <p className="mt-0.5 text-xs text-emerald-700">{discount(card)}</p>
    {card.description && <p className="mt-1 break-words text-xs text-text-secondary">{card.description}</p>}
    {card.endAt && <p className="mt-1 text-caption text-text-muted">HSD: {new Date(card.endAt).toLocaleDateString("vi-VN")}</p>}
  </div>)}</>;
}

function ReviewCards({ group, onNavigate }: { group: AssistantAnswer["cards"][number]; onNavigate: () => void }) {
  const items = (group.data.items ?? []).filter((card) => card.id);
  const avg = (group.data as { averageRating?: number }).averageRating;
  if (items.length === 0) return <p className="text-xs text-text-muted">Xe này chưa có đánh giá công khai.{avg ? "" : ""}</p>;
  return <>
    {avg != null && avg > 0 && <p className="text-xs font-semibold text-amber-600">★ {avg}/5 từ {(group.data as { totalCount?: number }).totalCount ?? items.length} đánh giá</p>}
    {items.map((card) => <div key={card.id} className="rounded-lg border border-ui-border p-2.5">
      <p className="text-xs font-semibold text-amber-600">{"★".repeat(Math.max(1, Math.min(5, card.rating ?? 5)))}</p>
      {card.comment && <p className="mt-1 break-words text-xs leading-5 text-text-secondary">{card.comment}</p>}
    </div>)}
    {typeof group.data.id === "number" && <Link to={`/vehicle/${group.data.id}`} onClick={onNavigate} className="text-xs font-semibold text-emerald-700">Xem xe</Link>}
  </>;
}
