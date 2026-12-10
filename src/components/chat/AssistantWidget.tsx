import { AssistantLocaleProvider, useAssistantText } from "@/features/assistant/assistantLocale";
import { ArrowUp, CalendarDays, CalendarCheck, Check, ChevronLeft, ExternalLink, FileCheck2, Headphones, History, Loader2, LogIn, MessageCircle, Plus, RotateCcw, Search, ThumbsDown, ThumbsUp, X } from "lucide-react";
import { ArrowDown } from "lucide-react";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type SetStateAction } from "react";
import "./assistantMotion.css";
import "./assistantUi.css";
import { Mascot } from "./AssistantMascot";
import { createPortal } from "react-dom";
import { Link, useLocation } from "react-router-dom";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { assistantError, assistantFailure as failure, createConversation, getHistory, getMessage, handoff, listConversations, sendFeedback, sendQuestion } from "@/features/assistant/assistantService";
import type { AssistantAnswer, Conversation, MessageResult, ResourceCard, TimelineItem, AssistantSendOptions, AssistantReferenceContext } from "@/features/assistant/assistantService";
import { answerActionsAllowed, conversationSelectedVehicle, assistantRequestKey, applyMessageResult, assistantSendCanRetry, bookingPeriodFromCard, conversationBookingPeriod, isPendingMessage, pendingNotice } from "@/features/assistant/assistantProtocol";
import { subscribeAssistant } from "@/features/assistant/assistantConnection";
import { formatPromoDiscount } from "@/features/assistant/promoDiscount";
import { AssistantMarkdown } from "@/features/assistant/assistantMarkdown";
import { AgentBlocks } from "./AssistantBookingCards";
import BookingFunnel from "./BookingFunnel";
import { supportTicketRoot } from "@/features/supportTickets/supportTicketNavigation";
import { getRoleFromPath } from "@/features/auth/utils/roleRedirect";
import { hasConversationDockAccess, hasPublicQuickActions, type EmbeddedChat } from "./publicQuickActions";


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
  const setOpen = useCallback((value: SetStateAction<boolean>) => {
    if (embedded) { if (!(typeof value === "function" ? value(open) : value)) embedded.onClose(); }
    else setLocalOpen(value);
  }, [embedded, open]);
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [items, setItems] = useState<TimelineItem[]>([]);
  const selectedVehicle = conversationSelectedVehicle(items);
  const languageItem = [...items].reverse().find(item => item.answer?.replyLocale || item.replyLocale);
  const replyLocale = languageItem?.answer?.replyLocale ?? languageItem?.replyLocale;
  const { text, locale, date } = useAssistantText(replyLocale);
  const onAssistantLocaleChange = embedded?.onAssistantLocaleChange;
  useEffect(() => { if (open) onAssistantLocaleChange?.(locale); }, [open, locale, onAssistantLocaleChange]);
  const assistantFailure = useCallback((error: unknown, fallback: string) => failure(error, fallback, locale), [locale]);
  const statusText = { BotActive: text("Tư vấn cùng AI"), WaitingForStaff: text("Đang chờ nhân viên"), StaffActive: text("Nhân viên đang hỗ trợ"), Closed: text("Cuộc trò chuyện đã kết thúc") };
  const prompts = [text("Thuê xe cần giấy tờ gì?"), text("Tìm xe phù hợp với tôi"), text("Tôi muốn xem booking của mình")];


  const [sendingMessage, setSendingMessage] = useState<TimelineItem | null>(null);
  const [atBottom, setAtBottom] = useState(true);
  const [draft, setDraft] = useState("");
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const unsentDrafts = useRef(new Map<string, string>());
  const openRef = useRef(open);
  openRef.current = open;
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [funnelOpen, setFunnelOpen] = useState(false);
  const [bookingVehicle, setBookingVehicle] = useState<ResourceCard | null>(null);
  const [bookingPeriod, setBookingPeriod] = useState<{ startAt?: string; endAt?: string }>({});
  const [connected, setConnected] = useState(false);
  const [revision, setRevision] = useState(0);
  const [progress, setProgress] = useState(text("MoveVN đang tìm câu trả lời…"));
  const [confirmStaff, setConfirmStaff] = useState(false);
  const [staffNote, setStaffNote] = useState("");
  const [firstPage, setFirstPage] = useState(1);
  const [votes, setVotes] = useState<Record<string, boolean>>({});
  const [uncertain, setUncertain] = useState<string | null>(null);
  const retryAction = useRef<(() => void) | null>(null);
  const pendingRequests = useRef(new Map<string, MessageResult>());
  const receipts = useRef(new Map<string, MessageResult>());
  const acceptedMessages = useRef(new Map<string, TimelineItem>());
  const optimisticKeys = useRef(new Map<string, string>());
  const shownFailures = useRef(new Set<string>());
  const attempts = useRef(new Map<string, { conversationId: string; content: string; clientId: string; key: string; options: AssistantSendOptions }>());
  const serverOffset = useRef(0);
  const refreshSequence = useRef(0);
  const hydrated = useRef(false);
  const latestAnswerId = [...items].reverse().find(item => item.answer)?.id;
  const latestActionId = [...items].reverse().find(item => item.answer?.blocks?.some(block => ["confirmCard", "addressCard"].includes(block.type)))?.id;
  useEffect(() => { setRevision(value => value + 1); }, [latestAnswerId]);
  const earliestPage = useRef<number | null>(null);
  const generation = useRef(0);
  const alive = useRef(true);
  const sendLock = useRef(false);
  const attempt = useRef<{ conversationId: string; content: string; clientId: string; key: string; options: AssistantSendOptions } | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const scrollArea = useRef<HTMLDivElement>(null);
  const followBottom = useRef(true);
  const prependHeight = useRef<number | null>(null);
  const timeline = useMemo(() => sendingMessage ? [...items, sendingMessage] : items, [items, sendingMessage]);
  const input = useRef<HTMLTextAreaElement>(null);
  const embeddedContainer = embedded?.container;
  useLayoutEffect(() => {
    const field = input.current;
    if (!open || !field) return;
    field.style.height = "auto";
    field.style.height = `${Math.min(field.scrollHeight, 120)}px`;
    if (followBottom.current && scrollArea.current) scrollArea.current.scrollTop = scrollArea.current.scrollHeight;
  }, [draft, open, embeddedContainer, historyOpen, confirmStaff]);
  const launcher = useRef<HTMLButtonElement>(null);
  const storageKey = `movevn_assistant_${user?.userId}`;
  const staff = conversation?.status === "WaitingForStaff" || conversation?.status === "StaffActive";
  const closed = conversation?.status === "Closed";
  const onNavigate = useCallback(() => { if (embedded) embedded.onClose(); else setLocalOpen(false); }, [embedded]);
  const onChanged = useCallback(() => setRevision(value => value + 1), []);

  useEffect(() => {
    const lifecycle = generation;
    alive.current = true;
    return () => { alive.current = false; lifecycle.current++; };
  }, []);
  useEffect(() => {
    const close = () => setOpen(false);
    window.addEventListener("movevn:chat-open", close);
    return () => window.removeEventListener("movevn:chat-open", close);
  }, [setOpen]);
  useEffect(() => {
    if (!open) return;
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape" && !event.defaultPrevented) { if (funnelOpen) setFunnelOpen(false); else { setOpen(false); launcher.current?.focus(); } } };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [open, funnelOpen, setOpen]);
  useEffect(() => { if (open) input.current?.focus(); }, [open]);
  useLayoutEffect(() => {
    const area = scrollArea.current;
    if (!area || !open) return;
    if (prependHeight.current !== null) {
      area.scrollTop += area.scrollHeight - prependHeight.current;
      prependHeight.current = null;
    } else if (followBottom.current) area.scrollTop = area.scrollHeight;
  }, [timeline.length, pending, busy, open]);
  useEffect(() => {
    const area = scrollArea.current;
    const content = bottom.current?.parentElement;
    if (!open || !area || !content) return;
    // Cards/images may change height after the response arrives. Follow only
    // while the reader is already at the end; never scroll the surrounding page.
    const observer = new ResizeObserver(() => { if (followBottom.current) area.scrollTop = area.scrollHeight; });
    observer.observe(content);
    observer.observe(area);
    return () => observer.disconnect();
  }, [open, historyOpen]);

  const refresh = useCallback(async (selected: Conversation, signal?: AbortSignal) => {
    const epoch = generation.current;
    const sequence = ++refreshSequence.current;
    const initial = await getHistory(selected.id, 1, signal);
    const lastPage = Math.max(1, Math.ceil(initial.totalCount / 50));
    const startPage = Math.min(earliestPage.current ?? lastPage, lastPage);
    let rows: TimelineItem[] = [];
    for (let pageNumber = startPage; pageNumber <= lastPage; pageNumber++) {
      const page = pageNumber === 1 ? initial : await getHistory(selected.id, pageNumber, signal);
      rows.push(...page.items);
    }
    if (!alive.current || epoch !== generation.current || sequence !== refreshSequence.current || signal?.aborted) return;
    for (const [id, message] of acceptedMessages.current) {
      if (rows.some(row => row.role === "user" && row.requestId === id)) acceptedMessages.current.delete(id);
      else rows.push(message);
    }
    for (const result of receipts.current.values()) rows = applyMessageResult(rows, result);
    earliestPage.current = startPage;
    setItems(rows);
    setFirstPage(startPage);
    for (const item of rows.filter(row => row.role === "user" && row.requestId)) {
      if (isPendingMessage(item) && !receipts.current.has(item.requestId!)) pendingRequests.current.set(item.requestId!, { ...pendingRequests.current.get(item.requestId!), ...item, id: item.requestId!, errorCode: null, deadlineAt: item.deadlineAt ?? pendingRequests.current.get(item.requestId!)?.deadlineAt ?? new Date(Date.now() + 90000).toISOString() });
      else pendingRequests.current.delete(item.requestId!);
    }
    setPending(pendingRequests.current.size > 0);
    const failed = [...rows].reverse().find((item) => item.role === "user" && item.status === "Failed");
    if (failed?.requestId && failed === rows[rows.length - 1] && !shownFailures.current.has(failed.requestId)) {
      const result = failed.errorCode ? { id: failed.requestId, status: failed.status, errorCode: failed.errorCode, answer: null }
        : await getMessage(selected.id, failed.requestId, signal);
      if (alive.current && epoch === generation.current && sequence === refreshSequence.current && !signal?.aborted) {
        shownFailures.current.add(failed.requestId);
        receipts.current.set(result.id, result);
        setItems(current => applyMessageResult(current, result));
        // Message failures render beside that message, including its retry.
        // The global banner is reserved for transport and other UI operations.
      }
    }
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
      if (!abort.signal.aborted) { retryAction.current = () => void showHistory(); setError(assistantFailure(err, text("Chưa kết nối được với máy chủ. Bạn thử lại nhé."))); }
    }).finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, [open, user, refresh, storageKey, assistantFailure, text]);

  useEffect(() => {
    if (!open || !user || !conversation) return;
    const abort = new AbortController();
    const stop = subscribeAssistant(event => {
      if (event.conversationId !== conversation.id || abort.signal.aborted) return;
      const labels: Record<string, string> = { "vehicles.search": text("Đang tìm xe…"), "vehicles.availability": text("Đang kiểm tra ngày trống…"), "pricing.quote": text("Đang tính giá chuyến đi…"), "booking.draft.prepare": text("Đang chuẩn bị xác nhận…") };
      setProgress(labels[event.status] ?? text("MoveVN đang xử lý…"));
      if (["Completed", "Failed", "Cancelled", "DraftUpdated", "Finishing"].includes(event.status)) {
        setRevision(value => value + 1);
        void refresh(conversation, abort.signal).catch(() => undefined);
        void listConversations(abort.signal).then(page => { const current = page.items.find(x => x.id === conversation.id); if (current && !abort.signal.aborted) setConversation(previous => previous?.status === current.status ? previous : current); }).catch(() => undefined);
      }
    }, online => { if (!abort.signal.aborted) { setConnected(online); if (online) { setRevision(value => value + 1); void refresh(conversation, abort.signal).catch(() => undefined); } } });
    return () => { abort.abort(); stop(); };
  }, [open, user, conversation, refresh, text]);

  useEffect(() => {
    if (!open || !conversation) return;
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        let terminal = false;
        for (const [id, previous] of pendingRequests.current) {
          const result = await getMessage(conversation.id, id, abort.signal);
          if (abort.signal.aborted) return;
          if (result.serverNow && Number.isFinite(Date.parse(result.serverNow))) serverOffset.current = Date.parse(result.serverNow) - Date.now();
          const current = { ...previous, ...result, deadlineAt: result.deadlineAt ?? previous.deadlineAt };
          if (isPendingMessage(current)) pendingRequests.current.set(id, current);
          else { pendingRequests.current.delete(id); receipts.current.set(id, current); setItems(items => applyMessageResult(items, current)); terminal = true; }
        }
        setUncertain([...pendingRequests.current.values()].map(message => pendingNotice(message, Date.now() + serverOffset.current, locale)).find(Boolean) ?? null);
        setPending(pendingRequests.current.size > 0);
        if (terminal || conversation.ticketId) await refresh(conversation, abort.signal);
        if (conversation.ticketId) {
          const page = await listConversations(abort.signal);
          const current = page.items.find((item) => item.id === conversation.id);
          if (!abort.signal.aborted && current && current.status !== conversation.status) setConversation(current);
        }
      } catch { if (!abort.signal.aborted) setUncertain(text("Kết nối đang gián đoạn. Tin nhắn vẫn được giữ; MoveVN sẽ kiểm tra lại trạng thái.")); }
      if (!abort.signal.aborted && (pendingRequests.current.size > 0 || conversation.status === "WaitingForStaff" || conversation.status === "StaffActive")) timer = setTimeout(poll, connected && conversation.status === "BotActive" ? 5000 : conversation.status === "BotActive" ? 1200 : 3000);
    };
    void poll();
    return () => { abort.abort(); clearTimeout(timer); };
  }, [open, conversation, pending, refresh, connected, locale, text]);

  const send = useCallback(async (content = draftRef.current, reference?: AssistantReferenceContext) => {
    if (!user || loading || conversation?.status === "Closed" || !content.trim() || content.trim().length > 2000 || sendLock.current) return;
    const pageVehicle = /^\/vehicle\/([1-9]\d*)\/?$/.exec(location.pathname);
    const context = reference ?? (!selectedVehicle && pageVehicle && Number.isSafeInteger(Number(pageVehicle[1])) ? { vehicleId: Number(pageVehicle[1]), source: "vehicle_detail" as const } : undefined);
    sendLock.current = true;
    setBusy(true); setError(null);
    followBottom.current = true; setAtBottom(true);
    setProgress(text("MoveVN đang tìm câu trả lời…")); setUncertain(null);
    const optimisticKey = `sending:${crypto.randomUUID()}`;
    setSendingMessage({ id: optimisticKey, role: "user", content: content.trim(), status: "Sending", createdAt: new Date().toISOString(), answer: null });
    setDraft(value => value.trim() === content.trim() ? "" : value);
    const epoch = generation.current;
    let acceptedConversation: Conversation | null = null;
    try {
      const current = conversation ?? await createConversation();
      if (!alive.current || epoch !== generation.current) return;
      setConversation(current); hydrated.current = true; localStorage.setItem(storageKey, current.id);
      const attemptKey = assistantRequestKey(current.id, content, context);

      const request = attempts.current.get(attemptKey) ?? { conversationId: current.id, content: content.trim(), clientId: crypto.randomUUID(), key: attemptKey, options: { uiLocale: locale, ...(context ? { context } : {}) } };
      attempt.current = request; attempts.current.set(attemptKey, request);
      const result = await sendQuestion(current.id, request.content, request.clientId, request.options);
      if (!alive.current || epoch !== generation.current) return;
      acceptedConversation = current;
      attempt.current = null; attempts.current.delete(attemptKey); retryAction.current = null;
      const userMessage: TimelineItem = { ...result, id: `user:${result.id}`, requestId: result.id, role: "user", context: request.options.context, content: request.content, createdAt: result.acceptedAt ?? new Date().toISOString(), answer: null };
      optimisticKeys.current.set(result.id, optimisticKey);
      acceptedMessages.current.set(result.id, userMessage);
      setSendingMessage(null);
      setItems(items => applyMessageResult(items.some(item => item.role === "user" && item.requestId === result.id) ? items : [...items, userMessage], result));
      if (isPendingMessage(result)) pendingRequests.current.set(result.id, { ...result, deadlineAt: result.deadlineAt ?? new Date(Date.now() + 90000).toISOString() });
      else receipts.current.set(result.id, result);
      setPending(pendingRequests.current.size > 0);
      // A history round-trip must not hold the composer or delay a known answer.
      void refresh(current).catch(() => undefined);
    } catch (err) {
      if (!alive.current || epoch !== generation.current) return;
      if (acceptedConversation) { const accepted = acceptedConversation; retryAction.current = () => { void refresh(accepted).catch(() => undefined); }; setError(text("Tin nhắn đã được nhận. Chưa tải được kết quả; hãy kiểm tra lại trạng thái.")); return; }
      setSendingMessage(null);
      setDraft(value => value.trim() ? value : content);
      const retryable = assistantSendCanRetry(err);
      if (!retryable && attempt.current) { attempts.current.delete(attempt.current.key); attempt.current = null; }
      retryAction.current = retryable ? () => void send(content, context) : null;
      setError(assistantFailure(err, text("Chưa xác nhận tin nhắn đã được nhận. Thử gửi lại sẽ giữ nguyên mã tin nhắn.")));
    }
    finally { sendLock.current = false; if (alive.current && epoch === generation.current) { setBusy(false); if (openRef.current) input.current?.focus({ preventScroll: true }); } }
  }, [user, loading, conversation, refresh, storageKey, location.pathname, selectedVehicle, locale, text, assistantFailure]);

  const openBooking = useCallback((vehicle: ResourceCard, period: { startAt?: string; endAt?: string } = {}) => {
    if (!conversation || sendLock.current || pending || staff || closed || !user?.roles.includes("Customer")) return;
    // A customer may change dates after the car was displayed, then click that
    // older card. The latest conversational dates must win over its old search.
    setBookingVehicle(vehicle); setBookingPeriod(conversationBookingPeriod(items, period)); setFunnelOpen(true);
  }, [conversation, pending, staff, closed, user, items]);

  function newConversation() {
    if (conversation) unsentDrafts.current.set(conversation.id, draftRef.current);
    generation.current++; attempt.current = null; hydrated.current = true; earliestPage.current = null;
    pendingRequests.current.clear(); receipts.current.clear(); shownFailures.current.clear(); attempts.current.clear(); retryAction.current = null; setUncertain(null);
    acceptedMessages.current.clear(); optimisticKeys.current.clear(); setSendingMessage(null); followBottom.current = true; setAtBottom(true);
    setConversation(null); setItems([]); setDraft(""); setPending(false); setError(null); setHistoryOpen(false); setConfirmStaff(false); setLoading(false); setFirstPage(1);
    setFunnelOpen(false);
    localStorage.removeItem(storageKey); input.current?.focus();
  }

  async function choose(current: Conversation) {
    if (conversation) unsentDrafts.current.set(conversation.id, draftRef.current);
    pendingRequests.current.clear(); receipts.current.clear(); shownFailures.current.clear(); attempts.current.clear(); retryAction.current = null; setUncertain(null);
    acceptedMessages.current.clear(); optimisticKeys.current.clear(); setSendingMessage(null); followBottom.current = true; setAtBottom(true);
    const epoch = ++generation.current;
    earliestPage.current = null; setConversation(current); setItems([]); setPending(false); setFirstPage(1); setDraft(unsentDrafts.current.get(current.id) ?? ""); setError(null); setHistoryOpen(false); setLoading(true); setConfirmStaff(false);
    setFunnelOpen(false);
    localStorage.setItem(storageKey, current.id);
    try { await refresh(current); } catch (err) { if (alive.current && epoch === generation.current) { retryAction.current = () => void choose(current); setError(assistantFailure(err, text("Không tải được hội thoại."))); } } finally { if (alive.current && epoch === generation.current) setLoading(false); }
  }

  async function showHistory() {
    const epoch = generation.current;
    setHistoryOpen(true); setLoading(true);
    try { const page = await listConversations(); if (alive.current && epoch === generation.current) setConversations(page.items); } catch (err) { if (alive.current && epoch === generation.current) { retryAction.current = () => void showHistory(); setError(assistantFailure(err, text("Không tải được lịch sử."))); } } finally { if (alive.current && epoch === generation.current) setLoading(false); }
  }

  async function transfer() {
    if (!staffNote.trim() || sendLock.current) return;
    sendLock.current = true; setBusy(true); setError(null);
    try {
      const current = conversation ?? await createConversation();
      const updated = await handoff(current.id, staffNote.trim(), locale);
      if (!alive.current) return;
      setConversation(updated); setConfirmStaff(false); setPending(false); hydrated.current = true;
      localStorage.setItem(storageKey, updated.id); await refresh(updated);
    } catch (err) { if (alive.current) { retryAction.current = () => void transfer(); setError(assistantFailure(err, text("Chưa chuyển được yêu cầu. Bạn thử lại nhé."))); } }
    finally { sendLock.current = false; if (alive.current) setBusy(false); }
  }

  const vote = useCallback(async (messageId: string, helpful: boolean) => {
    if (!conversation) return;
    const epoch = generation.current;
    try { await sendFeedback(conversation.id, messageId, helpful); if (alive.current && epoch === generation.current) setVotes((old) => ({ ...old, [messageId]: helpful })); }
    catch (err) { if (alive.current && epoch === generation.current) { retryAction.current = () => void vote(messageId, helpful); setError(assistantFailure(err, text("Chưa gửi được đánh giá."))); } }
  }, [conversation, assistantFailure, text]);

  async function earlier() {
    if (!conversation || firstPage <= 1) return;
    const epoch = generation.current;
    setLoading(true);
    try { const page = await getHistory(conversation.id, firstPage - 1); if (!alive.current || epoch !== generation.current) return; earliestPage.current = firstPage - 1; prependHeight.current = scrollArea.current?.scrollHeight ?? null; setItems((old) => [...page.items.filter(item => !old.some(current => current.id === item.id)), ...old]); setFirstPage(firstPage - 1); }
    catch (err) { if (alive.current && epoch === generation.current) { retryAction.current = () => void earlier(); setError(assistantFailure(err, text("Chưa tải được tin nhắn cũ."))); } } finally { if (alive.current && epoch === generation.current) setLoading(false); }
  }

  const lastQuestion = [...items].reverse().find((item) => item.role === "user")?.content;
  const latestDraftVersion = Math.max(-1, ...items.map(item => item.draftVersion ?? -1));
  const iconButton = "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-text-muted transition hover:bg-surface-subtle hover:text-text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600 disabled:opacity-40";
  const renderChat = (content: ReactNode) => embedded ? (embedded.container ? createPortal(content, embedded.container) : null) : content;

  return <AssistantLocaleProvider locale={locale}><div className={embedded ? "contents" : "fixed bottom-5 right-5 z-[60] sm:bottom-7 sm:right-7"}>
    {open && renderChat(<section role={embedded ? undefined : "dialog"} aria-label={text("Trợ lý MoveVN")} className={embedded ? "assistant-ui assistant-panel assistant-panel-fade relative flex min-h-0 flex-1 flex-col overflow-hidden bg-surface-card text-text-primary" : `assistant-ui assistant-panel assistant-panel-enter absolute right-0 flex w-[min(400px,calc(100vw-40px))] flex-col overflow-hidden rounded-2xl border border-ui-border bg-surface-card text-text-primary shadow-[0_12px_48px_rgba(0,0,0,0.16)] ${groupedDock ? "bottom-[204px] h-[min(640px,calc(100dvh-15rem))]" : "bottom-[72px] h-[min(640px,calc(100dvh-116px))]"}`}>
      <header className={`assistant-toolbar flex shrink-0 items-center gap-2 border-b border-ui-border ${embedded ? "px-3 py-1.5" : "px-4 py-3"}`}>
        {!embedded && <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">{staff ? <Headphones size={22} /> : <Mascot size={43} mood={busy || pending ? "thinking" : error ? "oops" : "happy"} />}</div>}
        <div className="min-w-0 flex-1">{!embedded && <h2 className="text-[15px] font-semibold">{text("Trợ lý MoveVN")} </h2>}<p className="flex items-center gap-1.5 text-xs text-text-muted"><span className={`h-1.5 w-1.5 shrink-0 rounded-full ${closed ? "bg-neutral-400" : "bg-brand-500"}`} /><span className="truncate">{statusText[conversation?.status ?? "BotActive"]}</span></p></div>
        {user && <><button className={iconButton} title={text("Lịch sử trò chuyện")} aria-label={text("Lịch sử trò chuyện")} onClick={() => void showHistory()} disabled={busy}><History size={17} /></button><button className={iconButton} title={text("Cuộc trò chuyện mới")} aria-label={text("Cuộc trò chuyện mới")} onClick={newConversation} disabled={busy}><Plus size={19} /></button></>}
        {!embedded && <button className={iconButton} title={text("Đóng trợ lý")} aria-label={text("Đóng trợ lý")} onClick={() => { setOpen(false); launcher.current?.focus(); }}><X size={19} /></button>}
      </header>

      {!user ? <div className="flex flex-1 flex-col items-center justify-center gap-4 px-7 text-center"><Mascot size={84} mood="wink" /><h3 className="text-lg font-semibold">{text("Chào bạn, mình là trợ lý MoveVN")} </h3><p className="text-sm leading-6 text-text-muted">{text("Bạn đang tìm xe hay cần hỗ trợ chuyến đi?")} </p><Link to={`/login?from=${encodeURIComponent(location.pathname)}`} onClick={() => setOpen(false)} className="mt-2 inline-flex items-center gap-2 rounded-lg bg-brand-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-brand-800"><LogIn size={16} />{text("Đăng nhập để trò chuyện")} </Link></div>
      : historyOpen ? <div className="min-h-0 flex-1 overflow-y-auto p-4">{error && <div role="alert" className="mb-3 rounded bg-rose-50 p-3 text-xs text-rose-800">{error}<button type="button" disabled={loading} onClick={() => { setError(null); retryAction.current?.(); }} className="block font-semibold">{text("Thử lại")}</button></div>}<button className="mb-4 inline-flex items-center gap-1 text-sm text-text-muted" onClick={() => setHistoryOpen(false)}><ChevronLeft size={16} />{text("Quay lại")} </button><h3 className="mb-3 text-sm font-semibold">{text("Lịch sử trò chuyện")} </h3>{loading ? <Loader2 className="animate-spin text-brand-700" /> : conversations.length === 0 ? <p className="text-sm text-text-muted">{text("Chưa có cuộc trò chuyện.")} </p> : conversations.map((item) => <button key={item.id} onClick={() => void choose(item)} className="flex w-full items-center gap-3 border-b border-ui-border py-4 text-left hover:bg-surface-base"><MessageCircle size={18} className="shrink-0 text-brand-700" /><span className="min-w-0 flex-1"><span className="block text-sm font-medium">{item.ticketId ? text("Yêu cầu #{{id}}", { id: item.ticketId }) : text("Trò chuyện với MoveVN")}</span><span className="block text-xs text-text-muted">{date(item.createdAt)} · {statusText[item.status]}</span></span></button>)}</div>
      : <>
        <div className="relative min-h-0 flex-1">
        <div ref={scrollArea} role="log" aria-label={text("Nội dung trò chuyện")} aria-atomic="false" onScroll={() => {
          const area = scrollArea.current;
          if (!area) return;
          const nearBottom = area.scrollHeight - area.scrollTop - area.clientHeight < 72;
          followBottom.current = nearBottom; setAtBottom(nearBottom);
        }} className="assistant-feed h-full overflow-y-auto overscroll-contain px-4 py-5 [overflow-anchor:none]" aria-live="polite" aria-relevant="additions">
        <div>
          {loading && timeline.length === 0 ? <div className="flex justify-center py-12"><Loader2 className="animate-spin text-brand-700" aria-label={text("Đang tải")} /></div> : timeline.length === 0 && <div className="assistant-welcome py-5"><span className="assistant-welcome-icon mb-4 inline-flex rounded-lg bg-brand-50 p-3 text-brand-700"><Mascot size={84} mood="wink" /></span><h3 className="text-lg font-semibold">{text("Mình có thể giúp gì cho bạn?")} </h3><p className="mt-2 text-sm leading-6 text-text-muted">{text("Cùng tìm chiếc xe phù hợp hoặc giải đáp về chuyến đi của bạn.")} </p><div className="mt-6 flex flex-col items-start gap-2">{prompts.map((text, index) => <button key={text} disabled={busy} onClick={() => void send(text)} className="max-w-full rounded-lg border border-ui-border px-3 py-2.5 text-left text-sm hover:border-brand-400 hover:bg-brand-50 disabled:opacity-50">{[<FileCheck2 key="documents" aria-hidden="true" />, <Search key="search" aria-hidden="true" />, <CalendarDays key="bookings" aria-hidden="true" />][index]}<span>{text}</span></button>)}</div></div>}
          {firstPage > 1 && <button onClick={() => void earlier()} disabled={loading} className="mb-4 w-full text-xs text-brand-700 dark:text-brand-400">{text("Xem tin trước")} </button>}
          <div className="space-y-5">{timeline.map((item) => <AssistantMessage key={item.role === "user" && item.requestId ? optimisticKeys.current.get(item.requestId) ?? `user:${item.requestId}` : item.requestId ? `${item.role}:${item.requestId}` : item.id}
            item={item} vote={item.requestId ? votes[item.requestId] : undefined} onVote={vote} onSend={send} onNavigate={onNavigate}
            onBook={user.roles.includes("Customer") && item.status === "Completed" && !closed ? openBooking : undefined}
            disabled={busy || pending || staff || closed || loading} conversationId={conversation?.id} onChanged={onChanged}
            latestDraftVersion={latestDraftVersion} latestActionId={latestActionId} pending={pending}
            onHandoff={user.roles.includes("Customer") ? () => { setStaffNote(lastQuestion ?? ""); setConfirmStaff(true); } : undefined}
          />)}</div>
          {(pending || busy) && <div role="status" aria-label={text("Trợ lý đang phản hồi")} className="assistant-thinking assistant-message-enter mt-5 flex min-h-10 items-center gap-3 text-xs text-text-muted"><Mascot size={40} mood="thinking" /><span aria-hidden="true" className="assistant-thinking-dots flex gap-1 rounded-xl bg-brand-50 px-3 py-3 text-brand-600"><i /><i /><i /></span><span>{busy ? text("Đang gửi tin nhắn…") : uncertain ?? progress}</span></div>}
          {staff && <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-900">{conversation?.status === "WaitingForStaff" ? text("Yêu cầu đã được gửi. Bạn có thể nhắn thêm trong lúc chờ nhân viên tiếp nhận.") : text("Nhân viên đã tiếp nhận. Bạn tiếp tục trao đổi tại đây nhé.")}{conversation?.ticketId && <Link onClick={() => setOpen(false)} to={`${ticketRoot}/${conversation.ticketId}`} className="mt-1 block font-medium underline">{text("Xem yêu cầu #")}{conversation.ticketId}</Link>}</div>}
          <div ref={bottom} />
        </div>
        </div>
        {!atBottom && <button type="button" aria-label={text("Xuống tin mới")} className="absolute bottom-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-ui-border bg-surface-card px-3 py-2 text-xs font-medium shadow-md" onClick={() => {
          const area = scrollArea.current;
          followBottom.current = true; setAtBottom(true);
          area?.scrollTo({ top: area.scrollHeight, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
        }}><ArrowDown size={14} />{text("Tin mới")} </button>}
        </div>
        {error && <div role="alert" className="mx-4 mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs leading-5 text-rose-800">{error}{retryAction.current && <button disabled={busy} onClick={() => { setError(null); retryAction.current?.(); }} className="mt-1 flex items-center gap-1 font-semibold"><RotateCcw size={12} />{text("Thử lại")}</button>}</div>}
        {confirmStaff ? <div className="shrink-0 border-t border-ui-border p-4"><p className="text-sm font-semibold">{text("Chuyển sang nhân viên?")} </p><p className="mt-1 text-xs leading-5 text-text-muted">{text("Nhân viên sẽ được xem nội dung cuộc trò chuyện để hỗ trợ bạn.")} </p><textarea aria-label={text("Nội dung cần nhân viên hỗ trợ")} placeholder={text("Bạn cần hỗ trợ vấn đề gì?")} value={staffNote} onChange={(event) => setStaffNote(event.target.value)} maxLength={4000} rows={2} className="mt-3 w-full resize-none rounded-lg border border-ui-border p-2 text-sm outline-none focus:border-brand-600" /><div className="mt-2 flex justify-end gap-2"><button disabled={busy} onClick={() => setConfirmStaff(false)} className="px-3 py-2 text-sm text-text-secondary">{text("Quay lại")} </button><button disabled={busy || !staffNote.trim()} onClick={() => void transfer()} className="inline-flex items-center gap-2 rounded-lg bg-brand-700 px-3 py-2 text-sm text-white disabled:opacity-40">{busy ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}{text("Đồng ý chuyển")} </button></div></div>
        : closed ? <div className="border-t p-4"><button onClick={newConversation} className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand-700 p-3 text-sm text-white"><Plus size={16} />{text("Bắt đầu trò chuyện mới")} </button></div>
        : <form className="assistant-composer-form shrink-0 border-t border-ui-border px-4 pb-3 pt-3" onSubmit={(event) => { event.preventDefault(); void send(); }}>
          {!staff && selectedVehicle && <div className="mb-2 flex items-center gap-2 rounded-lg bg-brand-50 px-3 py-2 text-xs text-brand-800" aria-label={locale === "en" ? "Selected vehicle" : "Xe đang chọn"}>
            <div className="min-w-0 flex-1"><p className="text-text-muted">{locale === "en" ? "Discussing" : "Đang trao đổi về xe"}</p><p className="truncate font-semibold">{selectedVehicle.name}</p></div>
            <button type="button" disabled={busy || pending || loading} aria-label={locale === "en" ? "Clear selected vehicle" : "Bỏ chọn xe"} onClick={() => void send(locale === "en" ? "Clear selected vehicle" : "Bỏ chọn xe")} className="rounded p-1 hover:bg-brand-100 disabled:opacity-40"><X size={15} /></button>
          </div>}
          {!staff && items.length > 0 && <QuickReplies disabled={busy || pending || loading} onPick={(text) => void send(text)} serverReplies={[...items].reverse().find(item => item.answer)?.answer?.quickReplies} />}
          <div className="assistant-composer flex items-end gap-2 rounded-lg border border-ui-border bg-surface-base p-2 focus-within:border-brand-600"><textarea ref={input} value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void send(); } }} maxLength={2000} rows={embedded ? 1 : 2} aria-label={text("Tin nhắn cho trợ lý")} placeholder={staff ? text("Nhắn cho nhân viên…") : text("Hỏi MoveVN…")} className="min-w-0 flex-1 resize-none bg-transparent px-1 text-base leading-5 sm:text-sm outline-none placeholder:text-text-muted" /><button type="submit" aria-label={text("Gửi tin nhắn")} title={text("Gửi tin nhắn")} disabled={busy || loading || !draft.trim()} className="assistant-send-button flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-700 text-white transition hover:bg-brand-800 active:scale-95 disabled:bg-surface-subtle disabled:text-text-muted">{busy ? <Loader2 size={17} className="animate-spin" /> : <ArrowUp size={18} />}</button></div>
          <div className="mt-2 flex items-center justify-between"><span className="text-caption text-text-muted">{draft.length > 1800 ? `${draft.length}/2000` : "MoveVN"}</span>{user.roles.includes("Customer") && !staff && <button type="button" disabled={busy} onClick={() => { setStaffNote(lastQuestion ?? ""); setConfirmStaff(true); }} className="flex items-center gap-1.5 text-xs font-medium text-text-muted hover:text-brand-700"><Headphones size={13} />{text("Gặp nhân viên")} </button>}</div>
        </form>}
      </>}
    {funnelOpen && bookingVehicle && user && conversation && <BookingFunnel
      key={`${conversation.id}:${bookingVehicle.id}`}
      conversationId={conversation.id}
      revision={revision}
      vehicle={bookingVehicle}
      initialPeriod={bookingPeriod}
      onClose={() => setFunnelOpen(false)}
      onBooked={onNavigate}
    />}
    </section>)}
    {!embedded && <button ref={launcher} aria-label={open ? text("Đóng trợ lý MoveVN") : text("Mở trợ lý MoveVN")} aria-expanded={open} title={text("Trợ lý MoveVN")} onClick={() => { if (!open) window.dispatchEvent(new Event("movevn:assistant-open")); setOpen((value) => !value); }} className="assistant-ui assistant-launcher flex h-11 w-11 items-center justify-center rounded-full bg-brand-700 text-white shadow-lg transition hover:bg-brand-800 active:scale-95 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-brand-200">{open ? <X size={20} /> : <Mascot size={48} mood="wink" />}</button>}
  </div></AssistantLocaleProvider>;
}

// Keep the existing messages and vehicle cards out of the composer's keystroke
// renders. New receipts still replace their own row immediately.
const AssistantMessage = memo(function AssistantMessage({ item, vote, onVote, onSend, onNavigate, onBook, disabled,
  conversationId, onChanged, latestDraftVersion, latestActionId, pending, onHandoff }: {
  item: TimelineItem; vote?: boolean; onVote: (id: string, helpful: boolean) => Promise<void>;
  onSend: (content: string, context?: AssistantReferenceContext) => Promise<void>; onNavigate: () => void;
  onBook?: (vehicle: ResourceCard, period?: { startAt?: string; endAt?: string }) => void;
  disabled: boolean; conversationId?: string; onChanged: () => void;
  latestDraftVersion: number; latestActionId?: string; pending: boolean; onHandoff?: () => void;
}) {
  const { text, locale } = useAssistantText(item.answer?.replyLocale ?? item.replyLocale);
  return <AssistantLocaleProvider locale={locale}><div className="assistant-message-enter space-y-3"><div className={item.role === "user" ? "flex justify-end" : ""}>
    <div className={item.role === "user" ? "assistant-user-bubble max-w-[88%] rounded-lg bg-brand-700 px-3.5 py-2.5 text-sm text-white" : "assistant-answer-body min-w-0 text-sm"}>
      {item.role !== "user" && <p className="assistant-message-label mb-1.5 flex items-center gap-1.5 text-xs font-medium text-brand-700 dark:text-brand-400">{item.role === "staff" ? <Headphones size={13} /> : <Mascot size={28} />}{item.role === "staff" ? text("Nhân viên MoveVN") : "MoveVN AI"}</p>}
      {item.status === "Stale" ? <p className="whitespace-pre-wrap break-words leading-6 [overflow-wrap:anywhere]">{assistantError("AI_SOURCE_STALE", locale)}</p> : item.role === "user" ? <p className="whitespace-pre-wrap break-words leading-6 [overflow-wrap:anywhere]">{item.content}</p> : <AssistantMarkdown content={item.content} />}
      {item.answer && <AnswerDetails answer={item.answer} onNavigate={onNavigate} onBook={onBook} onHandoff={onHandoff} onAsk={item.requestId ? vehicleId => void onSend(text("Cho tôi biết thêm về xe này"), { vehicleId, source: "assistant_card", sourceMessageId: item.requestId }) : undefined} onMore={() => void onSend(text("Xem thêm xe theo các điều kiện vừa tìm"))} disabled={disabled} />}
      {item.answer?.blocks && conversationId && <AgentBlocks blocks={item.answer.blocks} conversationId={conversationId} onChanged={onChanged} onContinue={onSend} onBooked={onNavigate} disabled={disabled || !answerActionsAllowed(item, latestDraftVersion < 0 ? undefined : latestDraftVersion, pending) || item.id !== latestActionId} />}
      {item.role === "assistant" && item.status === "Completed" && item.requestId && <div className="mt-2 flex gap-1">{[true, false].map((helpful) => <button key={String(helpful)} className={`flex h-7 w-7 items-center justify-center rounded ${vote === helpful ? "bg-brand-50 text-brand-700" : "text-text-muted hover:bg-surface-subtle"}`} aria-label={helpful ? text("Câu trả lời hữu ích") : text("Câu trả lời chưa hữu ích")} aria-pressed={vote === helpful} title={helpful ? text("Hữu ích") : text("Chưa hữu ích")} onClick={() => void onVote(item.requestId!, helpful)}>{helpful ? <ThumbsUp size={13} /> : <ThumbsDown size={13} />}</button>)}</div>}
    </div>
  </div>
    {item.role === "user" && item.status === "Failed" && <div aria-label={text("Phản hồi chưa hoàn tất")} className="text-sm">
      <p className="assistant-message-label mb-1.5 flex items-center gap-1.5 text-xs font-medium text-brand-700 dark:text-brand-400"><Mascot size={32} mood="oops" />MoveVN AI</p>
      <p className="leading-6">{assistantError(item.errorCode, locale)}</p>
      {(!item.errorCode || ["AI_TIMEOUT", "AI_RATE_LIMITED", "AI_PROVIDER_ERROR", "AI_UNAVAILABLE", "AI_PROCESSING_ERROR"].includes(item.errorCode)) && <button type="button" disabled={disabled} onClick={() => void onSend(item.content, item.context)} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-brand-700 dark:text-brand-400 disabled:opacity-40"><RotateCcw size={12} />{text("Thử lại yêu cầu")} </button>}
    </div>}
  </div></AssistantLocaleProvider>;
});

function QuickReplies({ disabled, onPick, serverReplies }: { disabled: boolean; onPick: (text: string) => void; lastAnswer?: string; serverReplies?: string[] }) {
  const { text } = useAssistantText();
  const chips = serverReplies ?? [text("Tìm xe phù hợp với tôi"), text("Có mã giảm giá nào không?"), text("Thuê xe cần giấy tờ gì?")];
  return <div className="assistant-quick-replies mb-2 flex max-h-36 flex-wrap gap-1.5 overflow-y-auto overscroll-contain py-1 [scrollbar-width:thin]">{chips.map(value => <button key={value} type="button" disabled={disabled} onClick={() => onPick(value)} className="min-h-9 max-w-full rounded-2xl border border-brand-200 bg-brand-50 px-3 py-1.5 text-left text-xs text-brand-800 [overflow-wrap:anywhere] hover:bg-brand-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:opacity-40 dark:border-brand-800 dark:bg-brand-950 dark:text-brand-200 dark:hover:bg-brand-900">{value}</button>)}</div>;
}

function AnswerDetails({ answer, onNavigate, onMore, onBook, disabled, onHandoff, onAsk }: { answer: AssistantAnswer; onNavigate: () => void; onMore: () => void; onBook?: (vehicle: ResourceCard, period?: { startAt?: string; endAt?: string }) => void; disabled: boolean; onHandoff?: () => void; onAsk?: (vehicleId: number) => void }) {
  const { text, money, date } = useAssistantText();

  return <>
    {answer.cards.map((group, index) => <div key={index} className="mt-3 space-y-2">
      {group.data.lookupStatus === "unavailable" && <p className="text-xs text-amber-700">{text("Tra cứu đang gián đoạn. Bạn thử lại hoặc gặp nhân viên nhé.")} </p>}
      {group.name === "promotions.list" && group.data.lookupStatus !== "unavailable" && <PromoCards group={group} />}
      {group.name === "vehicles.reviews" && group.data.lookupStatus !== "unavailable" && <ReviewCards group={group} onNavigate={onNavigate} />}
      {group.name !== "promotions.list" && group.name !== "vehicles.reviews" && group.data.lookupStatus !== "unavailable" && <>
        {group.name.startsWith("vehicles.") && group.data.availabilityChecked === false && <p className="text-xs text-text-secondary">{answer.rentalPeriod?.startAt && answer.rentalPeriod?.endAt
          ? text("Đã ghi nhận ngày nhận và trả; cần đủ giờ nhận, giờ trả để kiểm tra lịch trống.")
          : answer.rentalPeriod?.startAt ? text("Đã ghi nhận ngày nhận; cần giờ nhận và thời điểm trả để kiểm tra lịch trống.")
          : text("Giá tham khảo; cần ngày nhận và trả để kiểm tra lịch trống.")}</p>}
        {group.data.availabilityChecked && group.data.startDate && group.data.endDate && <p className="break-words text-xs text-text-secondary">{text("Lịch thuê:")} {date(group.data.startDate)} - {date(group.data.endDate)} · {text("Giờ Việt Nam — UTC+7")}</p>}
        {(group.data.items ?? [group.data]).filter((card) => card.id).map((card: ResourceCard) => <article key={card.id} aria-label={`${group.name.startsWith("vehicles.") ? text("Xe") : text("Đơn")} ${card.vehicleName || `${card.brandName ?? ""} ${card.modelName ?? ""}`.trim() || card.id}`} className="assistant-resource-card overflow-hidden rounded-lg border border-ui-border"><Link to={group.name.startsWith("vehicles.") ? `/vehicle/${card.id}` : `/customer/bookings/${card.id}`} onClick={onNavigate} className="flex items-start gap-3 p-2.5 hover:bg-surface-subtle">
          {(card.featuredImage || card.vehicleImage) && <img src={card.featuredImage || card.vehicleImage} alt="" className="h-14 w-20 shrink-0 rounded object-cover" />}
          <div className="min-w-0 flex-1">
            <p className="assistant-resource-title break-words text-xs font-semibold">{card.bookingCode || card.vehicleName || `${card.brandName ?? ""} ${card.modelName ?? ""}`.trim() || `#${card.id}`}</p>
            <p className="assistant-resource-meta mt-1 break-words text-xs text-text-secondary">{[card.seatCount ? text("{{count}} chỗ", { count: card.seatCount }) : null, card.transmission ? text(card.transmission) : null, card.fuelType ? text(card.fuelType) : null, card.areaName].filter(Boolean).join(" · ")}</p>
            {card.pricePerDay != null && <p className="assistant-resource-price mt-1 text-xs text-brand-700 dark:text-brand-400">{group.name === "vehicles.detail" ? text("Giá niêm yết: ") : text("Giá tham khảo: ")}{money(card.pricePerDay)}{text("/ngày")} </p>}
            {card.totalDynamicPrice != null && <p className="assistant-resource-price mt-1 text-xs font-semibold text-brand-700 dark:text-brand-400">{money(card.totalDynamicPrice)} / {card.rentalDays}{text("ngày")} </p>}
            {card.totalAmount != null && <p className="assistant-resource-price mt-1 text-xs text-brand-700 dark:text-brand-400">{money(card.totalAmount)}</p>}
            {card.quote && <p className="mt-1 text-xs">{text("Dự kiến hoàn:")} {money(card.quote.refundAmount)}</p>}
            <span className="mt-1 inline-block text-xs text-text-muted">{text("Xem chi tiết")} </span>
          </div><ExternalLink size={13} className="shrink-0 text-text-muted" />
        </Link>
        {group.name === "vehicles.detail" && card.description && <p className="px-3 pb-3 text-xs leading-5 text-text-secondary whitespace-pre-wrap">{card.description}</p>}
        {group.name === "vehicles.detail" && !!card.features?.length && <p className="px-3 pb-3 text-xs text-text-secondary">{card.features.join(" · ")}</p>}
        {onBook && ["vehicles.search", "vehicles.detail"].includes(group.name) && group.data.lookupStatus !== "unavailable" && <div className="border-t border-ui-border px-2.5 py-2"><button type="button" disabled={disabled} onClick={() => onBook(card, { ...bookingPeriodFromCard(group.data), ...answer.rentalPeriod })} className="assistant-book-button inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-brand-700 px-3 py-2 text-xs font-semibold text-white transition hover:bg-brand-800 disabled:opacity-40"><CalendarCheck size={15} />{text("Đặt xe nhanh")} </button></div>}
        {onAsk && ["vehicles.search", "vehicles.detail"].includes(group.name) && <button type="button" disabled={disabled} onClick={() => onAsk(card.id)} className="assistant-ask-button w-full border-t border-ui-border px-3 py-2 text-xs text-brand-700 dark:text-brand-400 disabled:opacity-40">{text("Hỏi về xe này")}</button>}
        </article>)}
        {group.data.hasMore && <button type="button" disabled={disabled} onClick={onMore} className="text-xs font-semibold text-brand-700 dark:text-brand-400 disabled:opacity-40">{text("Xem thêm xe")} </button>}
      </>}
    </div>)}
    {answer.sources.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{answer.sources.filter((source, index, all) => all.findIndex((s) => s.id === source.id) === index).map((source) => <Link key={source.id} to={source.contentType === "GUIDE" ? `/huong-dan/${encodeURIComponent(source.slug)}` : source.contentType === "FAQ" ? `/faq/${encodeURIComponent(source.slug)}` : `/policies/${encodeURIComponent(source.slug)}`} onClick={onNavigate} className="inline-flex max-w-full items-center gap-1 rounded border border-ui-border px-2 py-1 text-caption text-text-muted hover:text-brand-700"><ExternalLink size={11} className="shrink-0" /><span className="break-words">{source.title}</span></Link>)}</div>}
    {answer.actions.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{answer.actions.map((action, index) => action.type === "RequestHandoff"
      ? onHandoff && <button key={index} type="button" disabled={disabled} onClick={onHandoff} className="rounded-lg border border-ui-border px-3 py-2 text-xs text-brand-700 dark:text-brand-400 disabled:opacity-40">{text("Gặp nhân viên")}</button>
      : action.resourceId && /^[1-9]\d{0,14}$/.test(action.resourceId) && ["OpenVehicle", "OpenBooking"].includes(action.type)
        ? <Link key={index} to={action.type === "OpenVehicle" ? `/vehicle/${action.resourceId}` : `/customer/bookings/${action.resourceId}`} onClick={onNavigate} className="rounded-lg border border-ui-border px-3 py-2 text-xs text-brand-700 dark:text-brand-400">{action.type === "OpenVehicle" ? text("Xem xe") : text("Xem đơn")}</Link> : null)}</div>}
  </>;
}

function PromoCards({ group }: { group: AssistantAnswer["cards"][number] }) {
  const { text, money, date, locale } = useAssistantText();
  const items = (group.data.items ?? []).filter((card) => card.id);
  if (items.length === 0) return <p className="text-xs text-text-muted">{text("Hiện chưa có mã giảm giá nào.")} </p>;
  const discount = (card: ResourceCard) => formatPromoDiscount(card, money, locale);
  return <>{items.map((card) => <div key={card.id} className="rounded-lg border border-brand-200 bg-brand-50/50 p-2.5 dark:border-brand-800 dark:bg-brand-950/50">
    <p className="text-xs font-semibold text-brand-800 dark:text-brand-200">{card.code} — {card.name}</p>
    <p className="mt-0.5 text-xs text-brand-700 dark:text-brand-400">{discount(card)}</p>
    {card.description && <p className="mt-1 break-words text-xs text-text-secondary">{card.description}</p>}
    {card.endAt && <p className="mt-1 text-caption text-text-muted">{text("Hạn dùng:")} {date(card.endAt, true)}</p>}
  </div>)}</>;
}

function ReviewCards({ group, onNavigate }: { group: AssistantAnswer["cards"][number]; onNavigate: () => void }) {
  const { text } = useAssistantText();
  const items = (group.data.items ?? []).filter((card) => card.id);
  const avg = (group.data as { averageRating?: number }).averageRating;
  if (items.length === 0) return <p className="text-xs text-text-muted">{text("Xe này chưa có đánh giá công khai.")} {avg ? "" : ""}</p>;
  return <>
    {avg != null && avg > 0 && <p className="text-xs font-semibold text-amber-600">★ {avg}{text("/5 từ")} {(group.data as { totalCount?: number }).totalCount ?? items.length}{text("đánh giá")} </p>}
    {items.map((card) => <div key={card.id} className="rounded-lg border border-ui-border p-2.5">
      <p className="text-xs font-semibold text-amber-600">{"★".repeat(Math.max(1, Math.min(5, card.rating ?? 5)))}</p>
      {card.comment && <p className="mt-1 break-words text-xs leading-5 text-text-secondary">{card.comment}</p>}
    </div>)}
    {typeof group.data.id === "number" && <Link to={`/vehicle/${group.data.id}`} onClick={onNavigate} className="text-xs font-semibold text-brand-700 dark:text-brand-400">{text("Xem xe")}</Link>}
  </>;
}
