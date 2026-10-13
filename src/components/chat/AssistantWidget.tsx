import { ArrowUp, Bot, CalendarCheck, Check, ChevronLeft, ExternalLink, Headphones, History, Loader2, LogIn, MessageCircle, Plus, RotateCcw, ThumbsDown, ThumbsUp, X } from "lucide-react";
import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { assistantError, createConversation, getDraft, getHistory, getMessage, handoff, listConversations, patchDraft, sendFeedback, sendQuestion } from "@/features/assistant/assistantService";
import type { AssistantAnswer, Conversation, DraftSlots, ResourceCard, TimelineItem } from "@/features/assistant/assistantService";
import { subscribeAssistant } from "@/features/assistant/assistantConnection";
import { AgentBlocks } from "./AssistantBookingCards";
import BookingFunnel from "./BookingFunnel";
import { getApiErrorMessage } from "@/services/apiClient";

const statusText = { BotActive: "Tư vấn cùng AI", WaitingForStaff: "Đang chờ nhân viên", StaffActive: "Nhân viên đang hỗ trợ", Closed: "Cuộc trò chuyện đã kết thúc" };
const prompts = ["Thuê xe cần giấy tờ gì?", "Tìm xe phù hợp với tôi", "Tôi muốn xem booking của mình"];
const money = (value: number) => new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(value);

export default function AssistantWidget() {
  const user = useAuthStore((state) => state.user);
  const token = useAuthStore((state) => state.token);
  const location = useLocation();
  if (!user || !token?.accessToken || /^\/(admin|staff|chat)(\/|$)/.test(location.pathname)) return null;
  return <AssistantPanel key={user?.userId ?? "guest"} />;
}

function AssistantPanel() {
  const user = useAuthStore((state) => state.user);
  const location = useLocation();
  const [open, setOpen] = useState(false);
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
  const scroller = useRef<HTMLDivElement>(null);
  const followLatest = useRef(true);
  const prependHeight = useRef<number | null>(null);
  const refreshSequence = useRef(0);
  const input = useRef<HTMLTextAreaElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const sendLatest = useRef(send);
  sendLatest.current = send;
  const closePanel = useCallback(() => setOpen(false), []);
  const showMore = useCallback(() => void sendLatest.current("Xem thêm xe theo các điều kiện vừa tìm"), []);
  const draftChanged = useCallback(() => setRevision(value => value + 1), []);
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
  useEffect(() => {
    // Ô nhập co giãn theo nội dung, tối đa ~5 dòng cho đỡ che tin nhắn.
    const node = input.current;
    if (!node) return;
    node.style.height = "auto";
    node.style.height = `${Math.min(node.scrollHeight, 120)}px`;
  }, [draft, open]);
  useLayoutEffect(() => {
    const container = scroller.current;
    if (!container || !open) return;
    if (prependHeight.current !== null) {
      container.scrollTop += container.scrollHeight - prependHeight.current;
      prependHeight.current = null;
    } else if (followLatest.current) {
      // Scroll only the chat, without restarting smooth scroll on every response.
      container.scrollTop = container.scrollHeight;
    }
  }, [items, pending, open, historyOpen, loading]);

  const refresh = useCallback(async (selected: Conversation, signal?: AbortSignal) => {
    const epoch = generation.current;
    const sequence = ++refreshSequence.current;
    const initial = await getHistory(selected.id, 1, signal);
    const lastPage = Math.max(1, Math.ceil(initial.totalCount / 50));
    const startPage = Math.min(earliestPage.current ?? lastPage, lastPage);
    const rows: TimelineItem[] = [];
    for (let pageNumber = startPage; pageNumber <= lastPage; pageNumber++) {
      const page = pageNumber === 1 ? initial : await getHistory(selected.id, pageNumber, signal);
      rows.push(...page.items);
    }
    if (!alive.current || epoch !== generation.current || signal?.aborted || sequence !== refreshSequence.current) return;
    earliestPage.current = startPage;
    setItems(previous => {
      const byId = new Map(previous.map(item => [item.id, item]));
      const stable = rows.map(item => {
        const old = byId.get(item.id);
        return old && JSON.stringify(old) === JSON.stringify(item) ? old : item;
      });
      return stable.length === previous.length && stable.every((item, index) => item === previous[index]) ? previous : stable;
    });
    setFirstPage(startPage);
    const active = rows.find((item) => item.role === "user" && ["Queued", "Processing"].includes(item.status));
    setPending(Boolean(active));
    const failed = [...rows].reverse().find((item) => item.role === "user" && item.status === "Failed");
    if (failed?.requestId && failed === rows[rows.length - 1]) {
      const result = await getMessage(selected.id, failed.requestId, signal);
      if (alive.current && epoch === generation.current && !signal?.aborted && sequence === refreshSequence.current) setError(assistantError(result.errorCode));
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
    followLatest.current = true;
    setBusy(true); setError(null);
    const epoch = generation.current;
    let localId: string | null = null;
    try {
      const current = conversation ?? await createConversation();
      if (!alive.current || epoch !== generation.current) return;
      setConversation(current); hydrated.current = true; localStorage.setItem(storageKey, current.id);
      const request = attempt.current?.conversationId === current.id && attempt.current.content === content.trim()
        ? attempt.current : { conversationId: current.id, content: content.trim(), clientId: crypto.randomUUID() };
      attempt.current = request;
      // Hiện tin nhắn ngay lập tức, khỏi chờ POST + refresh xong mới thấy chữ.
      localId = `local:${request.clientId}`;
      const optimistic: TimelineItem = { id: localId, role: "user", content: request.content, createdAt: new Date().toISOString(), status: "Sending", answer: null };
      setItems(previous => previous.some(item => item.id === localId) ? previous : [...previous, optimistic]);
      setPending(true);
      const result = await sendQuestion(current.id, request.content, request.clientId);
      if (!alive.current || epoch !== generation.current) return;
      attempt.current = null; setDraft(""); setPending(["Queued", "Processing"].includes(result.status));
      await refresh(current);
    } catch (err) {
      if (localId) setItems(previous => previous.filter(item => item.id !== localId));
      // Lúc vào send() pending luôn false (guard đã chặn), nên lỗi là trả về false.
      setPending(false);
      if (alive.current && epoch === generation.current) setError(getApiErrorMessage(err, "Chưa gửi được tin nhắn. Nhấn gửi lại để thử tiếp."));
    }
    finally { sendLock.current = false; if (alive.current && epoch === generation.current) { setBusy(false); input.current?.focus(); } }
  }

  function newConversation() {
    followLatest.current = true; setFunnelOpen(false);
    generation.current++; attempt.current = null; hydrated.current = true; earliestPage.current = null;
    setConversation(null); setItems([]); setDraft(""); setPending(false); setError(null); setHistoryOpen(false); setConfirmStaff(false);
    localStorage.removeItem(storageKey); input.current?.focus();
  }

  async function choose(current: Conversation) {
    followLatest.current = true; setFunnelOpen(false);
    generation.current++; earliestPage.current = null; setConversation(current); setError(null); setHistoryOpen(false); setLoading(true); setConfirmStaff(false);
    localStorage.setItem(storageKey, current.id);
    try { await refresh(current); } catch (err) { setError(getApiErrorMessage(err, "Không tải được hội thoại.")); } finally { setLoading(false); }
  }

  async function showHistory() {
    setHistoryOpen(true); setLoading(true);
    try { setConversations((await listConversations()).items); } catch (err) { setError(getApiErrorMessage(err, "Không tải được lịch sử.")); } finally { setLoading(false); }
  }

  async function openBooking() {
    if (sendLock.current) return;
    sendLock.current = true; setBusy(true); setError(null);
    const epoch = generation.current;
    try {
      const current = conversation ?? await createConversation();
      if (!alive.current || epoch !== generation.current) return;
      setConversation(current); hydrated.current = true;
      localStorage.setItem(storageKey, current.id);
      setFunnelOpen(true);
    } catch (err) { setError(getApiErrorMessage(err, "Chưa mở được đặt xe nhanh. Bạn thử lại nhé.")); }
    finally { sendLock.current = false; if (alive.current) setBusy(false); }
  }

  async function patchAndOpen(patch: Partial<DraftSlots>) {
    const current = conversation;
    if (!current || sendLock.current) return;
    sendLock.current = true; setBusy(true);
    try {
      const existing = await getDraft(current.id).catch(() => null);
      await patchDraft(current.id, existing?.version ?? 0, patch).catch(() => null);
      setRevision(value => value + 1);
      setFunnelOpen(true);
    } finally { sendLock.current = false; setBusy(false); }
  }

  function bookVehicle(vehicleId: number, startAt?: string | null, endAt?: string | null) {
    void patchAndOpen({
      vehicleId,
      ...(startAt ? { startAt } : {}),
      ...(endAt ? { endAt } : {}),
    });
  }

  function applyPromo(code: string) {
    void patchAndOpen({ promoCode: code.toUpperCase() });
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
    try { const page = await getHistory(conversation.id, firstPage - 1); prependHeight.current = scroller.current?.scrollHeight ?? null; earliestPage.current = firstPage - 1; setItems((old) => [...page.items, ...old]); setFirstPage(firstPage - 1); }
    catch (err) { setError(getApiErrorMessage(err, "Chưa tải được tin nhắn cũ.")); } finally { setLoading(false); }
  }

  const staff = conversation?.status === "WaitingForStaff" || conversation?.status === "StaffActive";
  const closed = conversation?.status === "Closed";
  const lastQuestion = [...items].reverse().find((item) => item.role === "user")?.content;
  const iconButton = "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white/80 transition hover:bg-white/15 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white disabled:opacity-40";

  return <div className="fixed bottom-5 right-5 z-[60] sm:bottom-7 sm:right-7">
    {open && <section role="dialog" aria-label="Trợ lý MoveVN" className="assistant-panel-enter absolute bottom-[72px] right-0 flex h-[min(640px,calc(100dvh-116px))] w-[min(400px,calc(100vw-40px))] flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white text-neutral-900 shadow-[0_12px_48px_rgba(0,0,0,0.16)] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 dark:shadow-[0_12px_48px_rgba(0,0,0,0.5)]">
      <header className="flex shrink-0 items-center gap-3 bg-violet-600 px-4 py-3 text-white">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/15 text-white">{staff ? <Headphones size={22} /> : <Bot size={23} />}</div>
        <div className="min-w-0 flex-1"><h2 className="text-[15px] font-semibold">Trợ lý MoveVN</h2><p className="mt-0.5 flex items-center gap-1.5 text-xs text-white/75"><span className={`h-1.5 w-1.5 rounded-full ${closed ? "bg-white/50" : "bg-emerald-300"}`} />{statusText[conversation?.status ?? "BotActive"]}</p></div>
        {user && <><button className={iconButton} title="Lịch sử trò chuyện" aria-label="Lịch sử trò chuyện" onClick={() => void showHistory()} disabled={busy}><History size={17} /></button><button className={iconButton} title="Cuộc trò chuyện mới" aria-label="Cuộc trò chuyện mới" onClick={newConversation} disabled={busy}><Plus size={19} /></button></>}
        <button className={iconButton} title="Đóng trợ lý" aria-label="Đóng trợ lý" onClick={() => { setOpen(false); launcher.current?.focus(); }}><X size={19} /></button>
      </header>

      {user?.roles.includes("Customer") && !historyOpen && <div className="shrink-0 border-b border-violet-100 bg-violet-50/60 px-4 py-2.5 dark:border-violet-900/50 dark:bg-violet-950/30"><button type="button" onClick={() => void openBooking()} disabled={busy || loading} className="assistant-booking assistant-booking-nudge flex w-full items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(124,58,237,0.35)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-400 disabled:opacity-50"><CalendarCheck size={18} />Đặt xe nhanh</button></div>}
      {!user ? <div className="flex flex-1 flex-col items-center justify-center gap-4 px-7 text-center"><Bot size={36} className="text-brand-600 dark:text-brand-300" /><h3 className="text-lg font-semibold">Chào bạn, mình là trợ lý MoveVN</h3><p className="text-sm leading-6 text-neutral-500 dark:text-neutral-400">Bạn đang tìm xe hay cần hỗ trợ chuyến đi?</p><Link to={`/login?from=${encodeURIComponent(location.pathname)}`} onClick={() => setOpen(false)} className="mt-2 inline-flex items-center gap-2 rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-medium text-white hover:brightness-110"><LogIn size={16} />Đăng nhập để trò chuyện</Link></div>
      : historyOpen ? <div className="min-h-0 flex-1 overflow-y-auto p-4"><button className="mb-4 inline-flex items-center gap-1 text-sm text-neutral-500 dark:text-neutral-400" onClick={() => setHistoryOpen(false)}><ChevronLeft size={16} />Quay lại</button><h3 className="mb-3 text-sm font-semibold">Lịch sử trò chuyện</h3>{loading ? <Loader2 className="animate-spin text-brand-600 dark:text-brand-300" /> : conversations.length === 0 ? <p className="text-sm text-neutral-500 dark:text-neutral-400">Chưa có cuộc trò chuyện.</p> : conversations.map((item) => <button key={item.id} onClick={() => void choose(item)} className="flex w-full items-center gap-3 border-b border-neutral-100 py-4 text-left hover:bg-neutral-50 dark:border-neutral-800 dark:hover:bg-neutral-800/60"><MessageCircle size={18} className="shrink-0 text-brand-600 dark:text-brand-300" /><span className="min-w-0 flex-1"><span className="block text-sm font-medium">{item.ticketId ? `Yêu cầu #${item.ticketId}` : "Trò chuyện với MoveVN"}</span><span className="block text-xs text-neutral-500 dark:text-neutral-400">{new Date(item.createdAt).toLocaleString("vi-VN")} · {statusText[item.status]}</span></span></button>)}</div>
      : <>
        <div ref={scroller} onScroll={() => { const node = scroller.current; if (node) followLatest.current = node.scrollHeight - node.scrollTop - node.clientHeight < 80; }} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 [overflow-anchor:none]" aria-live="polite" aria-relevant="additions">
          {loading && items.length === 0 ? <div className="flex justify-center py-12"><Loader2 className="animate-spin text-brand-600 dark:text-brand-300" aria-label="Đang tải" /></div> : items.length === 0 && <div className="py-5"><span className="mb-4 inline-flex rounded-lg bg-violet-50 p-3 text-brand-700 dark:bg-violet-950/50 dark:text-brand-200"><Bot size={27} /></span><h3 className="text-lg font-semibold">Mình có thể giúp gì cho bạn?</h3><p className="mt-2 text-sm leading-6 text-neutral-500 dark:text-neutral-400">Cùng tìm chiếc xe phù hợp hoặc giải đáp về chuyến đi của bạn.</p><div className="mt-6 flex flex-col items-start gap-2">{prompts.map((text, index) => <button key={text} disabled={busy} onClick={() => void send(text)} style={{ animationDelay: `${index * 70}ms` }} className="assistant-msg-in max-w-full rounded-lg border border-neutral-200 px-3 py-2.5 text-left text-sm transition-colors hover:border-violet-400 hover:bg-violet-50 disabled:opacity-50 dark:border-neutral-700 dark:hover:border-violet-500 dark:hover:bg-violet-950/40">{text}</button>)}</div></div>}
          {firstPage > 1 && <button onClick={() => void earlier()} disabled={loading} className="mb-4 w-full text-xs text-brand-700 dark:text-brand-300">Xem tin trước</button>}
          <div className="space-y-5">{items.map((item) => <div key={item.id} className={`assistant-msg-in ${item.role === "user" ? "flex justify-end" : ""}`}>
            <div className={item.role === "user" ? "max-w-[88%] rounded-lg bg-violet-600 px-3.5 py-2.5 text-sm text-white shadow-sm" : "min-w-0 text-sm"}>
              {item.role !== "user" && <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-brand-700 dark:text-brand-300">{item.role === "staff" ? <Headphones size={13} /> : <Bot size={14} />}{item.role === "staff" ? "Nhân viên MoveVN" : "MoveVN AI"}</p>}
              <p className="whitespace-pre-wrap break-words leading-6 [overflow-wrap:anywhere]">{item.status === "Stale" ? assistantError("AI_SOURCE_STALE") : item.content}</p>
              {item.answer && <AnswerDetails answer={item.answer} onNavigate={closePanel} onMore={showMore} disabled={busy || pending || staff} onBook={(vehicleId, startAt, endAt) => bookVehicle(vehicleId, startAt, endAt)} onUsePromo={(code) => applyPromo(code)} />}
              {item.answer?.blocks && conversation && <AgentBlocks blocks={item.answer.blocks} conversationId={conversation.id} onChanged={draftChanged} />}
              {item.role === "assistant" && item.status === "Completed" && item.requestId && <div className="mt-2 flex gap-1">{[true, false].map((helpful) => <button key={String(helpful)} className={`flex h-7 w-7 items-center justify-center rounded ${votes[item.requestId!] === helpful ? "bg-violet-100 text-brand-700 dark:bg-violet-900/50 dark:text-brand-200" : "text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800"}`} aria-label={helpful ? "Câu trả lời hữu ích" : "Câu trả lời chưa hữu ích"} title={helpful ? "Hữu ích" : "Chưa hữu ích"} onClick={() => void vote(item.requestId!, helpful)}>{helpful ? <ThumbsUp size={13} /> : <ThumbsDown size={13} />}</button>)}</div>}
              {item.role === "user" && item.status === "Failed" && <span className="mt-1 block text-xs text-white/80">Chưa nhận được câu trả lời</span>}
            </div>
          </div>)}</div>
          {pending && <div className="assistant-msg-in mt-5 flex items-start gap-2" aria-live="polite"><span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-100 text-brand-700 dark:bg-violet-900/50 dark:text-brand-200"><Bot size={15} /></span><div className="min-w-0"><p className="mb-1 text-xs font-medium text-brand-700 dark:text-brand-300">MoveVN AI đang trả lời</p><div className="inline-flex items-center rounded-2xl rounded-tl-md border border-violet-100 bg-violet-50 px-3.5 py-3 text-brand-600 shadow-sm dark:border-violet-900/50 dark:bg-violet-950/40 dark:text-brand-300"><span className="assistant-typing" aria-hidden="true"><span /><span /><span /></span></div><p key={progress} className="assistant-msg-in mt-1 text-[11px] text-neutral-400">{progress}</p></div></div>}
          {staff && <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">{conversation?.status === "WaitingForStaff" ? "Yêu cầu đã được gửi. Bạn có thể nhắn thêm trong lúc chờ nhân viên tiếp nhận." : "Nhân viên đã tiếp nhận. Bạn tiếp tục trao đổi tại đây nhé."}{conversation?.ticketId && <Link onClick={() => setOpen(false)} to={`/customer/support-tickets/${conversation.ticketId}`} className="mt-1 block font-medium underline">Xem yêu cầu #{conversation.ticketId}</Link>}</div>}
        </div>
        {error && <div role="alert" className="mx-4 mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs leading-5 text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-200">{error}<button disabled={busy || pending} onClick={() => { if (draft.trim() || lastQuestion) void send(draft.trim() || lastQuestion!); else { hydrated.current = false; setOpen(false); } }} className="mt-1 flex items-center gap-1 font-semibold"><RotateCcw size={12} />Thử lại</button></div>}
        {confirmStaff ? <div className="shrink-0 border-t border-neutral-200 p-4 dark:border-neutral-700"><p className="text-sm font-semibold">Chuyển sang nhân viên?</p><p className="mt-1 text-xs leading-5 text-neutral-500 dark:text-neutral-400">Nhân viên sẽ được xem nội dung cuộc trò chuyện để hỗ trợ bạn.</p><textarea aria-label="Nội dung cần nhân viên hỗ trợ" placeholder="Bạn cần hỗ trợ vấn đề gì?" value={staffNote} onChange={(event) => setStaffNote(event.target.value)} maxLength={4000} rows={2} className="mt-3 w-full resize-none rounded-lg border border-neutral-200 bg-white p-2 text-sm outline-none focus:border-violet-500 dark:border-neutral-700 dark:bg-neutral-800" /><div className="mt-2 flex justify-end gap-2"><button disabled={busy} onClick={() => setConfirmStaff(false)} className="px-3 py-2 text-sm text-neutral-600 dark:text-neutral-300">Quay lại</button><button disabled={busy || !staffNote.trim()} onClick={() => void transfer()} className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-3 py-2 text-sm text-white hover:brightness-110 disabled:opacity-40">{busy ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}Đồng ý chuyển</button></div></div>
        : closed ? <div className="border-t border-neutral-200 p-4 dark:border-neutral-700"><button onClick={newConversation} className="flex w-full items-center justify-center gap-2 rounded-lg bg-violet-600 p-3 text-sm text-white hover:brightness-110"><Plus size={16} />Bắt đầu trò chuyện mới</button></div>
        : <form className="shrink-0 border-t border-neutral-100 px-4 pb-3 pt-3 dark:border-neutral-700" onSubmit={(event) => { event.preventDefault(); void send(); }}>
          {!staff && <QuickReplies disabled={busy || pending} onPick={(text) => void send(text)} serverReplies={[...items].reverse().find(item => item.answer)?.answer?.quickReplies} lastAnswer={[...items].reverse().find((item) => item.role !== "user")?.content ?? ""} />}
          <div className="flex items-end gap-2 rounded-lg border border-neutral-200 bg-neutral-50 p-2 focus-within:border-violet-500 dark:border-neutral-700 dark:bg-neutral-800"><textarea ref={input} value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void send(); } }} maxLength={2000} rows={2} aria-label="Tin nhắn cho trợ lý" placeholder={staff ? "Nhắn cho nhân viên…" : "Hỏi MoveVN…"} className="min-w-0 flex-1 resize-none bg-transparent px-1 text-sm leading-5 outline-none placeholder:text-neutral-400" /><button type="submit" aria-label="Gửi tin nhắn" title="Gửi tin nhắn" disabled={busy || pending || !draft.trim()} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-600 text-white hover:brightness-110 disabled:bg-neutral-200 disabled:text-neutral-400 dark:disabled:bg-neutral-700 dark:disabled:text-neutral-500">{busy ? <Loader2 size={17} className="animate-spin" /> : <ArrowUp size={18} />}</button></div>
          <div className="mt-2 flex items-center justify-between"><span className="text-[10px] text-neutral-400">{draft.length > 1800 ? `${draft.length}/2000` : "MoveVN"}</span>{user.roles.includes("Customer") && !staff && <button type="button" disabled={busy} onClick={() => { setStaffNote(lastQuestion ?? ""); setConfirmStaff(true); }} className="flex items-center gap-1.5 text-xs font-medium text-neutral-500 hover:text-brand-700 dark:text-neutral-400 dark:hover:text-brand-300"><Headphones size={13} />Gặp nhân viên</button>}</div>
        </form>}
      </>}
    </section>}
    {open && funnelOpen && user && conversation && <BookingFunnel
      key={conversation.id}
      conversationId={conversation.id}
      revision={revision}
      vehicles={[...items].reverse().find(item => item.answer?.cards.some(card => card.name === "vehicles.search"))?.answer?.cards.find(card => card.name === "vehicles.search")?.data.items ?? []}
      onClose={() => setFunnelOpen(false)}
      onNavigate={() => { setFunnelOpen(false); setOpen(false); }}
    />}
    <button ref={launcher} aria-label={open ? "Đóng trợ lý MoveVN" : "Mở trợ lý MoveVN"} aria-expanded={open} title="Trợ lý MoveVN" onClick={() => { if (!open) window.dispatchEvent(new Event("movevn:assistant-open")); setOpen((value) => !value); }} className="flex h-14 w-14 items-center justify-center rounded-full bg-violet-600 text-white shadow-[0_12px_30px_-8px_rgba(124,58,237,0.75)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_16px_34px_-8px_rgba(124,58,237,0.85)] active:scale-95 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-brand-200">{open ? <X size={24} /> : <Bot size={27} />}</button>
  </div>;
}

function QuickReplies({ disabled, onPick, lastAnswer, serverReplies }: { disabled: boolean; onPick: (text: string) => void; lastAnswer: string; serverReplies?: string[] }) {
  const lower = lastAnswer.toLowerCase();
  let chips: string[] = ["Tìm xe máy dưới 500k/ngày", "Có mã giảm giá nào không?", "Tôi muốn xem booking của mình"];
  if (/ngày|date|thời gian|lịch/.test(lower)) chips = ["1/10 - 3/10", "Cuối tuần này", "Tôi chưa chốt ngày"];
  else if (/tổng hay|ngân sách|bao nhiêu|triệu/.test(lower)) chips = ["3tr tổng chuyến", "3tr/ngày", "Rẻ nhất trước"];
  else if (/loại xe|xe máy|ô tô|tô/.test(lower)) chips = ["Xe máy", "Ô tô 4 chỗ", "Ô tô 7 chỗ"];
  else if (/ở đâu|nhận xe|khu vực|đà nẵng|hồ chí minh|hà nội/.test(lower)) chips = ["Ngũ Hành Sơn, Đà Nẵng", "Hải Châu, Đà Nẵng", "Sơn Trà, Đà Nẵng"];
  return <div className="mb-2 flex flex-wrap gap-1.5">{(serverReplies ?? chips).map((text) => <button key={text} type="button" disabled={disabled} onClick={() => onPick(text)} className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-1 text-xs text-violet-800 hover:bg-violet-100 disabled:opacity-40 dark:border-violet-900/60 dark:bg-violet-950/50 dark:text-violet-200 dark:hover:bg-violet-900/60">{text}</button>)}</div>;
}

const AnswerDetails = memo(function AnswerDetails({ answer, onNavigate, onMore, disabled, onBook, onUsePromo }: { answer: AssistantAnswer; onNavigate: () => void; onMore: () => void; disabled: boolean; onBook?: (vehicleId: number, startAt?: string | null, endAt?: string | null) => void; onUsePromo?: (code: string) => void }) {
  const date = (value: string) => new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" }).format(new Date(value));
  return <>
    {answer.cards.map((group, index) => <div key={index} className="mt-3 space-y-2">
      {group.data.lookupStatus === "unavailable" && <p className="text-xs text-amber-700">Tra cứu đang gián đoạn. Bạn thử lại hoặc gặp nhân viên nhé.</p>}
      {group.name === "promotions.list" && <PromoCards group={group} disabled={disabled} onUse={onUsePromo} />}
      {group.name === "vehicles.reviews" && <ReviewCards group={group} onNavigate={onNavigate} />}
      {group.name !== "promotions.list" && group.name !== "vehicles.reviews" && <>
        {group.name.startsWith("vehicles.") && group.data.availabilityChecked === false && <p className="text-xs text-neutral-600 dark:text-neutral-400">Giá cơ bản; cần ngày nhận và trả để kiểm tra lịch trống.</p>}
        {group.data.availabilityChecked && group.data.startDate && group.data.endDate && <p className="break-words text-xs text-neutral-600 dark:text-neutral-400">Lịch thuê: {date(group.data.startDate)} - {date(group.data.endDate)}</p>}
        {(group.data.items ?? [group.data]).filter((card) => card.id).map((card: ResourceCard) => <div key={card.id} className="assistant-card overflow-hidden rounded-lg border border-neutral-200 hover:border-violet-400 dark:border-neutral-700 dark:hover:border-violet-500">
          <Link to={group.name.startsWith("vehicles.") ? `/vehicle/${card.id}` : `/customer/bookings/${card.id}`} onClick={onNavigate} className="flex items-start gap-3 p-2.5">
          {(card.featuredImage || card.vehicleImage) && <img src={card.featuredImage || card.vehicleImage} alt="" className="h-14 w-20 shrink-0 rounded object-cover" />}
          <div className="min-w-0 flex-1">
            <p className="break-words text-xs font-semibold">{card.bookingCode || card.vehicleName || `${card.brandName ?? ""} ${card.modelName ?? ""}`.trim() || `#${card.id}`}</p>
            <p className="mt-1 break-words text-xs text-neutral-600 dark:text-neutral-400">{[card.seatCount ? `${card.seatCount} chỗ` : null, card.transmission, card.fuelType, card.areaName].filter(Boolean).join(" · ")}</p>
            {card.pricePerDay != null && <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-400">{money(card.pricePerDay)}/ngày</p>}
            {card.totalDynamicPrice != null && <p className="mt-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">{money(card.totalDynamicPrice)} / {card.rentalDays} ngày</p>}
            {card.totalAmount != null && <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-400">{money(card.totalAmount)}</p>}
            {card.quote && <p className="mt-1 text-xs">Dự kiến hoàn: {money(card.quote.refundAmount)}</p>}
            <span className="mt-1 inline-block text-xs text-neutral-500 dark:text-neutral-400">Xem chi tiết</span>
          </div><ExternalLink size={13} className="shrink-0 text-neutral-400" />
        </Link>
          {group.name.startsWith("vehicles.") && onBook && <button type="button" disabled={disabled} onClick={() => onBook(card.id, group.data.startDate, group.data.endDate)} className="flex w-full items-center justify-center gap-1.5 border-t border-neutral-100 bg-violet-50/60 px-2.5 py-2 text-xs font-semibold text-brand-700 transition hover:bg-violet-50 disabled:opacity-40 dark:border-neutral-700 dark:bg-violet-950/30 dark:text-brand-200 dark:hover:bg-violet-950/60"><CalendarCheck size={13} />Đặt xe này{group.data.availabilityChecked && group.data.startDate && group.data.endDate ? " · giữ ngày đã chọn" : ""}</button>}
        </div>)}
        {group.data.hasMore && <button type="button" disabled={disabled} onClick={onMore} className="text-xs font-semibold text-brand-700 disabled:opacity-40 dark:text-brand-300">Xem thêm xe</button>}
      </>}
    </div>)}
    {answer.sources.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{answer.sources.filter((source, index, all) => all.findIndex((s) => s.id === source.id) === index).map((source) => <Link key={source.id} to={`/policies/${encodeURIComponent(source.slug)}`} onClick={onNavigate} className="inline-flex max-w-full items-center gap-1 rounded border border-neutral-200 px-2 py-1 text-[11px] text-neutral-500 hover:text-brand-700 dark:border-neutral-700 dark:text-neutral-400 dark:hover:text-brand-300"><ExternalLink size={11} className="shrink-0" /><span className="break-words">{source.title}</span></Link>)}</div>}
  </>;
});

function PromoCards({ group, disabled, onUse }: { group: AssistantAnswer["cards"][number]; disabled?: boolean; onUse?: (code: string) => void }) {
  const items = (group.data.items ?? []).filter((card) => card.id);
  if (items.length === 0) return <p className="text-xs text-neutral-500">Hiện chưa có mã giảm giá nào.</p>;
  const discount = (card: ResourceCard) => card.discountType === "Percent"
    ? `Giảm ${card.discountValue}%${card.maxDiscountAmount ? ` (tối đa ${money(card.maxDiscountAmount)})` : ""}`
    : `Giảm ${money(card.discountValue ?? 0)}`;
  return <>{items.map((card) => <div key={card.id} className="rounded-lg border border-violet-200 bg-violet-50/50 p-2.5 dark:border-violet-900/50 dark:bg-violet-950/30">
    <p className="text-xs font-semibold text-brand-800 dark:text-brand-200">{card.code} — {card.name}</p>
    <p className="mt-0.5 text-xs text-brand-700 dark:text-brand-300">{discount(card)}</p>
    {card.description && <p className="mt-1 break-words text-xs text-neutral-600 dark:text-neutral-400">{card.description}</p>}
    {card.endAt && <p className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">HSD: {new Date(card.endAt).toLocaleDateString("vi-VN")}</p>}
    {card.code && onUse && <button type="button" disabled={disabled} onClick={() => onUse(card.code!)} className="mt-2 w-full rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-40">Dùng mã này</button>}
  </div>)}</>;
}

function ReviewCards({ group, onNavigate }: { group: AssistantAnswer["cards"][number]; onNavigate: () => void }) {
  const items = (group.data.items ?? []).filter((card) => card.id);
  const avg = (group.data as { averageRating?: number }).averageRating;
  if (items.length === 0) return <p className="text-xs text-neutral-500 dark:text-neutral-400">Xe này chưa có đánh giá công khai.{avg ? "" : ""}</p>;
  return <>
    {avg != null && avg > 0 && <p className="text-xs font-semibold text-amber-600 dark:text-amber-400">★ {avg}/5 từ {(group.data as { totalCount?: number }).totalCount ?? items.length} đánh giá</p>}
    {items.map((card) => <div key={card.id} className="rounded-lg border border-neutral-200 p-2.5 dark:border-neutral-700">
      <p className="text-xs font-semibold text-amber-600 dark:text-amber-400">{"★".repeat(Math.max(1, Math.min(5, card.rating ?? 5)))}</p>
      {card.comment && <p className="mt-1 break-words text-xs leading-5 text-neutral-700 dark:text-neutral-300">{card.comment}</p>}
    </div>)}
    {typeof group.data.id === "number" && <Link to={`/vehicle/${group.data.id}`} onClick={onNavigate} className="text-xs font-semibold text-brand-700 dark:text-brand-300">Xem xe</Link>}
  </>;
}
