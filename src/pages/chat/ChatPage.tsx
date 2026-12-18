import { HubConnection, HubConnectionBuilder, HubConnectionState, LogLevel } from "@microsoft/signalr";
import { ArrowDown, ArrowLeft, ArrowUpRight, Check, CheckCheck, Images, ImagePlus, Reply, MessageSquare, RefreshCw, Search, Send, X } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import { getToken, useAuthStore } from "@/features/auth/hooks/useAuth";
import { getChatMessage, getChatMessages, getChatRooms, getOrCreateChatRoomByBooking, markChatRoomAsRead, sendChatImages, sendChatMessage } from "@/features/chat/chatService";
import { chatMessagePreview, validateChatFiles } from "@/features/chat/chatMedia";
import ChatDialog from "@/features/chat/components/ChatDialog";
import ChatImage from "@/features/chat/components/ChatImage";
import ChatMessageContent from "@/features/chat/components/ChatMessageContent";
import ChatMessageActions from "@/features/chat/components/ChatMessageActions";
import ChatToolsDialog from "@/features/chat/components/ChatToolsDialog";
import { getCounterpart, getInitials, mergeMessages, sortRooms, updateRoom } from "@/features/chat/chatState";
import type { ChatAttachment, ChatMessage, ChatMessageCreatedPayload, ChatParticipant, ChatRoom } from "@/features/chat/types";
import { usePresenceStore } from "@/features/presence/usePresence";
import { getApiBaseUrl, getApiErrorMessage } from "@/services/apiClient";

const PAGE_SIZE = 50;
const dateOptions = { timeZone: "Asia/Ho_Chi_Minh" };
const dayKey = (value: string) => new Intl.DateTimeFormat("vi-VN", { ...dateOptions, day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(value));
const timeLabel = (value: string) => new Intl.DateTimeFormat("vi-VN", { ...dateOptions, hour: "2-digit", minute: "2-digit" }).format(new Date(value));
const activityLabel = (value: string) => dayKey(value) === dayKey(new Date().toISOString()) ? timeLabel(value) : new Intl.DateTimeFormat("vi-VN", { ...dateOptions, day: "2-digit", month: "2-digit" }).format(new Date(value));
const searchable = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();

function presenceLabel(isOnline: boolean, lastSeen?: string | null) {
  if (isOnline) return "Đang hoạt động";
  if (!lastSeen || Number.isNaN(Date.parse(lastSeen))) return "Ngoại tuyến";
  const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(lastSeen)) / 60_000));
  if (minutes < 1) return "Vừa hoạt động";
  if (minutes < 60) return `Hoạt động ${minutes} phút trước`;
  if (minutes < 1440) return `Hoạt động ${Math.floor(minutes / 60)} giờ trước`;
  return `Hoạt động ${dayKey(lastSeen)}`;
}

function vehicleLabel(room: ChatRoom) {
  const vehicle = room.vehicleName?.trim();
  const plate = vehicle?.match(/\b\d{2}[A-Z]{1,2}\d{0,2}\s*-\s*\d{3,6}(?:\.\d{2,3})?$/i)?.[0];
  return plate || vehicle || `Xe #${room.vehicleId}`;
}

const headerAction = "grid size-9 shrink-0 place-items-center rounded-full text-text-muted hover:bg-brand-50 hover:text-[#7C3AED] disabled:opacity-50 dark:hover:bg-brand-950/50 dark:hover:text-brand-300";

function Avatar({ participant, online, lastSeen, compact = false }: {
  participant: Pick<ChatParticipant, "fullName" | "avatarUrl">;
  online?: boolean;
  lastSeen?: string | null;
  compact?: boolean;
}) {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const imageUrl = participant.avatarUrl?.trim();
  return <div className="relative shrink-0" title={compact ? participant.fullName : undefined} data-chat-sender-avatar={compact ? "" : undefined}>
    <div className={`flex items-center justify-center overflow-hidden rounded-full bg-brand-100 font-bold text-brand-700 dark:bg-brand-950 dark:text-brand-200 ${compact ? "size-7 text-[11px]" : "size-10 text-sm"}`}>
      {imageUrl && failedImage !== imageUrl
        ? <img src={imageUrl} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" onError={() => setFailedImage(imageUrl)} />
        : <span aria-hidden="true">{getInitials(participant.fullName)}</span>}
    </div>
    {compact && <span className="sr-only">{participant.fullName}</span>}
    {online !== undefined && <span title={presenceLabel(online, lastSeen)} className={`absolute bottom-0 right-0 size-3 rounded-full border-2 border-white dark:border-surface-card ${online ? "bg-emerald-500" : "bg-slate-300 dark:bg-surface-subtle"}`} />}
  </div>;
}

export default function ChatPage() {
  const userId = useAuthStore((state) => state.user?.userId);
  return userId ? <ChatWorkspace key={userId} userId={Number(userId)} /> : null;
}

function ChatWorkspace({ userId }: { userId: number }) {
  const { bookingId } = useParams<{ bookingId?: string }>();
  const account = useAuthStore((state) => state.user);
  const presenceUsers = usePresenceStore((state) => state.users);
  const hydratePresenceUsers = usePresenceStore((state) => state.hydrateUsers);
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [mobileThread, setMobileThread] = useState(Boolean(bookingId));
  const [query, setQuery] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [imageDrafts, setImageDrafts] = useState<Record<string, { id: string; file: File; url: string }[]>>({});
  const [replyDrafts, setReplyDrafts] = useState<Record<string, ChatMessage | null>>({});
  const [tools, setTools] = useState<"search" | "images" | null>(null);
  const [viewedImage, setViewedImage] = useState<ChatAttachment | null>(null);
  const [focusedMessage, setFocusedMessage] = useState<ChatMessage | null>(null);
  const [inspecting, setInspecting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const objectUrls = useRef(new Set<string>());
  const inspectRequest = useRef(0);
  const sendKeys = useRef<Record<string, { signature: string; id: string }>>({});
  const [error, setError] = useState<string | null>(null);
  const [roomsLoading, setRoomsLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [olderLoading, setOlderLoading] = useState(false);
  const [historyPage, setHistoryPage] = useState(1);
  const [hasOlder, setHasOlder] = useState(false);
  const [sendingRoomId, setSendingRoomId] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<"connecting" | "connected" | "disconnected">("connecting");
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [showLatest, setShowLatest] = useState(false);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const feedRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const connectionRef = useRef<HubConnection | null>(null);
  const selectedRoomRef = useRef<string | null>(null);
  const cacheRef = useRef<Record<string, ChatMessage[]>>({});
  const seenEvents = useRef(new Set<string>());
  const roomRevision = useRef(0);
  const roomVersions = useRef<Record<string, number>>({});
  const roomsRequest = useRef(0);
  const messagesRequest = useRef(0);
  const appliedBooking = useRef<string | undefined>(undefined);
  const mobileThreadRef = useRef(Boolean(bookingId));
  mobileThreadRef.current = mobileThread;
  const sendLock = useRef(false);
  const stickToBottom = useRef(true);
  const prependScroll = useRef<{ height: number; top: number } | null>(null);
  const selectionKey = `movevn_chat_selected_${userId}`;
  const selectedRoom = rooms.find((room) => room.id === selectedRoomId) ?? null;
  const counterpart = selectedRoom ? getCounterpart(selectedRoom, userId) : null;
  const ownParticipant = selectedRoom?.participants.find(person => Number(person.userId) === userId);
  const counterpartPresence = counterpart ? presenceUsers[counterpart.userId] ?? counterpart : null;
  const draft = selectedRoomId ? drafts[selectedRoomId] ?? "" : "";
  const draftImages = selectedRoomId ? imageDrafts[selectedRoomId] ?? [] : [];
  const replyTo = selectedRoomId ? replyDrafts[selectedRoomId] ?? null : null;
  const unreadTotal = rooms.reduce((total, room) => total + room.unreadCount, 0);
  const connectionLabel = connectionStatus === "connected" ? "Đã kết nối" : connectionStatus === "connecting" ? "Đang kết nối…" : "Mất kết nối · đang thử lại";
  const filteredRooms = useMemo(() => rooms.filter((room) => searchable(`${getCounterpart(room, userId).fullName} ${room.bookingCode} ${room.vehicleName ?? ""}`).includes(searchable(query.trim()))), [rooms, query, userId]);
  const bookingPath = selectedRoom ? `/${Number(selectedRoom.ownerId) === userId ? "owner" : "customer"}/bookings/${selectedRoom.bookingId}` : "/chat";
  const bookingContext = selectedRoom ? `${selectedRoom.bookingCode} · ${vehicleLabel(selectedRoom)}` : "";

  useEffect(() => {
    const urls = objectUrls.current;
    return () => { urls.forEach(url => URL.revokeObjectURL(url)); urls.clear(); };
  }, []);

  function selectFiles(files: File[]) {
    if (!selectedRoomId || !files.length) return;
    const errorMessage = validateChatFiles(files, draftImages.length);
    if (errorMessage) { setError(errorMessage); return; }
    const added = files.map(file => { const url = URL.createObjectURL(file); objectUrls.current.add(url); return { id: crypto.randomUUID(), file, url }; });
    setImageDrafts(current => ({ ...current, [selectedRoomId]: [...(current[selectedRoomId] ?? []), ...added] }));
    setError(null);
  }

  function removeImage(id: string) {
    if (!selectedRoomId) return;
    const image = draftImages.find(item => item.id === id);
    if (image) { URL.revokeObjectURL(image.url); objectUrls.current.delete(image.url); }
    setImageDrafts(current => ({ ...current, [selectedRoomId]: (current[selectedRoomId] ?? []).filter(item => item.id !== id) }));
  }

  function reply(message: ChatMessage) {
    if (!selectedRoomId || message.roomId !== selectedRoomId) return;
    setReplyDrafts(current => ({ ...current, [selectedRoomId]: message }));
    setFocusedMessage(null); setTools(null);
    requestAnimationFrame(() => textareaRef.current?.focus());
  }

  async function inspectMessage(id: string) {
    const roomId = selectedRoomRef.current;
    if (!roomId) return;
    const generation = ++inspectRequest.current;
    setInspecting(true); setFocusedMessage(null);
    try {
      const message = await getChatMessage(roomId, id);
      if (generation === inspectRequest.current && selectedRoomRef.current === roomId && message.roomId === roomId) setFocusedMessage(message);
    } catch (err) {
      if (generation === inspectRequest.current && selectedRoomRef.current === roomId) setError(getApiErrorMessage(err, "Tin nhắn không còn khả dụng."));
    } finally { if (generation === inspectRequest.current) setInspecting(false); }
  }

  // Fit the remaining viewport without scrolling the site's header or sidebar.
  useLayoutEffect(() => {
    const fit = () => {
      const element = workspaceRef.current;
      if (!element) return;
      const viewport = window.visualViewport;
      const bottom = viewport ? viewport.height + viewport.offsetTop : window.innerHeight;
      const main = element.closest("main");
      const bottomPadding = main ? Number.parseFloat(window.getComputedStyle(main).paddingBottom) || 0 : 24;
      element.style.height = `${Math.max(0, bottom - element.getBoundingClientRect().top - bottomPadding)}px`;
    };
    fit();
    window.addEventListener("resize", fit);
    window.visualViewport?.addEventListener("resize", fit);
    return () => {
      window.removeEventListener("resize", fit);
      window.visualViewport?.removeEventListener("resize", fit);
    };
  }, []);

  useLayoutEffect(() => {
    const feed = feedRef.current;
    if (!feed) return;
    if (prependScroll.current) {
      feed.scrollTop = prependScroll.current.top + feed.scrollHeight - prependScroll.current.height;
      prependScroll.current = null;
    } else if (stickToBottom.current) feed.scrollTop = feed.scrollHeight;
  }, [messages, messagesLoading, mobileThread]);

  useLayoutEffect(() => {
    const input = textareaRef.current;
    if (!input) return;
    input.style.height = "auto";
    input.style.height = `${Math.min(input.scrollHeight, 84)}px`;
  }, [draft, selectedRoomId, mobileThread]);

  const selectRoom = useCallback((roomId: string) => {
    setTools(null); setViewedImage(null); setFocusedMessage(null); setInspecting(false); inspectRequest.current++;
    if (selectedRoomRef.current !== roomId) {
      setMessages(cacheRef.current[roomId] ?? []);
      setMessagesLoading(true);
    }
    selectedRoomRef.current = roomId;
    stickToBottom.current = true;
    prependScroll.current = null;
    setSelectedRoomId(roomId);
    setMobileThread(true);
    setShowLatest(false);
    try { sessionStorage.setItem(selectionKey, roomId); } catch { /* Storage may be disabled. */ }
  }, [selectionKey]);

  const loadRooms = useCallback(async () => {
    const requestId = ++roomsRequest.current;
    const initialRevision = roomRevision.current;
    setRoomsLoading(true);
    setError(null);
    try {
      const items: ChatRoom[] = [];
      let pageNumber = 1;
      let total = Infinity;
      while (items.length < total) {
        const page = await getChatRooms({ page: pageNumber++, pageSize: PAGE_SIZE });
        if (requestId !== roomsRequest.current) return;
        items.push(...page.items);
        total = page.totalCount;
        if (!page.items.length) break;
      }
      const bookingRoom = bookingId ? await getOrCreateChatRoomByBooking(Number(bookingId)) : null;
      if (requestId !== roomsRequest.current) return;
      const nextRooms = bookingRoom ? updateRoom(items, bookingRoom) : sortRooms(items);
      // A delayed snapshot must not undo a message or read receipt received
      // since the request started. Rooms absent from a fresh snapshot expire.
      setRooms((current) => current.reduce((result, room) => {
        const snapshot = result.find((item) => item.id === room.id);
        if ((roomVersions.current[room.id] ?? 0) > initialRevision) return updateRoom(result, {
          ...snapshot, ...room,
        });
        return snapshot && (Date.parse(room.lastMessage?.sentAt ?? "") || 0) > (Date.parse(snapshot.lastMessage?.sentAt ?? "") || 0)
          ? updateRoom(result, { ...snapshot, lastMessage: room.lastMessage, unreadCount: room.unreadCount }) : result;
      }, nextRooms));
      hydratePresenceUsers(nextRooms.flatMap((room) => room.participants.map((participant) => ({
        userId: Number(participant.userId), isOnline: participant.isOnline, lastSeenAt: participant.lastSeenAt ?? null,
      }))));
      let saved: string | null = null;
      try { saved = sessionStorage.getItem(selectionKey); } catch { /* Storage may be disabled. */ }
      const applyBookingSelection = bookingRoom && appliedBooking.current !== bookingId;
      const preferred = applyBookingSelection ? bookingRoom.id : selectedRoomRef.current ?? saved ?? bookingRoom?.id;
      const selected = nextRooms.find((room) => room.id === preferred)?.id ?? nextRooms[0]?.id ?? null;
      if (selected !== selectedRoomRef.current) {
        setMessages(selected ? cacheRef.current[selected] ?? [] : []);
        setMessagesLoading(Boolean(selected));
      }
      selectedRoomRef.current = selected;
      setSelectedRoomId(selected);
      if (applyBookingSelection) { appliedBooking.current = bookingId; setMobileThread(true); }
    } catch (err) {
      if (requestId === roomsRequest.current) setError(getApiErrorMessage(err, "Không thể tải cuộc trò chuyện. Hãy thử lại."));
    } finally {
      if (requestId === roomsRequest.current) setRoomsLoading(false);
    }
  }, [bookingId, hydratePresenceUsers, selectionKey]);

  useEffect(() => {
    const lifecycle = roomsRequest;
    void loadRooms();
    return () => { lifecycle.current++; };
  }, [loadRooms]);

  const acknowledge = useCallback(async (roomId: string) => {
    if (document.visibilityState !== "visible" || (!window.matchMedia("(min-width: 1024px)").matches && !mobileThreadRef.current)) return;
    try {
      const updated = await markChatRoomAsRead(roomId);
      roomVersions.current[roomId] = ++roomRevision.current;
      setRooms((current) => updateRoom(current, updated));
    } catch { /* Keep unread badges until the next successful read. */ }
  }, []);

  useEffect(() => {
    if (!selectedRoomId) { setMessages([]); return; }
    const lifecycle = messagesRequest;
    const generation = ++lifecycle.current;
    let alive = true;
    setMessages(cacheRef.current[selectedRoomId] ?? []);
    setMessagesLoading(true);
    setOlderLoading(false);
    setHistoryPage(1);
    setHasOlder(false);
    setError(null);
    stickToBottom.current = true;
    getChatMessages(selectedRoomId, { page: 1, pageSize: PAGE_SIZE }).then((page) => {
      if (!alive) return;
      const merged = mergeMessages(selectedRoomId, cacheRef.current[selectedRoomId] ?? [], page.items);
      cacheRef.current[selectedRoomId] = merged;
      setMessages(merged);
      setHasOlder(page.items.length < page.totalCount);
      void acknowledge(selectedRoomId);
    }).catch((err) => {
      if (alive) setError(getApiErrorMessage(err, "Không thể tải tin nhắn. Bấm làm mới để thử lại."));
    }).finally(() => { if (alive) setMessagesLoading(false); });
    return () => { alive = false; if (lifecycle.current === generation) lifecycle.current++; };
  }, [selectedRoomId, refreshVersion, acknowledge]);

  useEffect(() => {
    if (mobileThread && selectedRoomId && !messagesLoading) void acknowledge(selectedRoomId);
  }, [mobileThread, selectedRoomId, messagesLoading, acknowledge]);

  useEffect(() => {
    const connection = new HubConnectionBuilder().withUrl(`${getApiBaseUrl()}/hubs/chat`, { accessTokenFactory: () => getToken() ?? "" }).withAutomaticReconnect().configureLogging(LogLevel.Warning).build();
    connectionRef.current = connection;
    let alive = true;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    const resync = () => { void loadRooms(); setRefreshVersion((value) => value + 1); };
    const start = async () => {
      if (!alive || connection.state !== HubConnectionState.Disconnected) return;
      setConnectionStatus("connecting");
      try {
        await connection.start();
        if (alive) { setConnectionStatus("connected"); resync(); }
      } catch {
        if (alive) { setConnectionStatus("disconnected"); retryTimer = setTimeout(() => void start(), 10_000); }
      }
    };
    connection.on("chat.messageCreated", (payload: ChatMessageCreatedPayload) => {
      if (seenEvents.current.has(payload.message.id)) return;
      seenEvents.current.add(payload.message.id);
      const roomId = payload.message.roomId;
      roomVersions.current[roomId] = ++roomRevision.current;
      const incoming = Number(payload.message.senderId) !== userId;
      cacheRef.current[roomId] = mergeMessages(roomId, cacheRef.current[roomId] ?? [], [payload.message]);
      if (roomId === selectedRoomRef.current) {
        setMessages(cacheRef.current[roomId]);
        if (incoming) void acknowledge(roomId);
      }
      // Broadcast rooms are mapped for the sender, not the recipient. Older
      // servers have no per-user counts, so retain the deduplicated fallback.
      setRooms((current) => {
        const existing = current.find((room) => room.id === payload.room.id);
        return updateRoom(current, payload.room, payload.recipientUnreadCounts?.[String(userId)]
          ?? (existing?.unreadCount ?? 0) + (incoming ? 1 : 0));
      });
    });
    connection.on("chat.roomUpdated", (room: ChatRoom) => {
      roomVersions.current[room.id] = ++roomRevision.current;
      setRooms((current) => updateRoom(current, room));
    });
    connection.onreconnecting(() => setConnectionStatus("connecting"));
    connection.onreconnected(() => { if (alive) { setConnectionStatus("connected"); resync(); } });
    connection.onclose(() => {
      if (alive) { setConnectionStatus("disconnected"); retryTimer = setTimeout(() => void start(), 10_000); }
    });
    void start();
    const onVisible = () => { if (document.visibilityState === "visible") { resync(); void start(); } };
    window.addEventListener("online", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      clearTimeout(retryTimer);
      window.removeEventListener("online", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
      connection.off("chat.messageCreated");
      connection.off("chat.roomUpdated");
      void connection.stop();
      connectionRef.current = null;
    };
  }, [userId, loadRooms, acknowledge]);

  useEffect(() => {
    const connection = connectionRef.current;
    if (!selectedRoomId || connectionStatus !== "connected" || connection?.state !== HubConnectionState.Connected) return;
    void connection.invoke("JoinRoom", selectedRoomId).catch(() => undefined);
    return () => { if (connection.state === HubConnectionState.Connected) void connection.invoke("LeaveRoom", selectedRoomId).catch(() => undefined); };
  }, [selectedRoomId, connectionStatus]);

  async function loadOlder() {
    if (!selectedRoomId || olderLoading || !hasOlder) return;
    const roomId = selectedRoomId;
    const nextPage = historyPage + 1;
    const generation = messagesRequest.current;
    setOlderLoading(true);
    try {
      const page = await getChatMessages(roomId, { page: nextPage, pageSize: PAGE_SIZE });
      if (selectedRoomRef.current !== roomId || messagesRequest.current !== generation) return;
      const feed = feedRef.current;
      if (feed) prependScroll.current = { height: feed.scrollHeight, top: feed.scrollTop };
      cacheRef.current[roomId] = mergeMessages(roomId, cacheRef.current[roomId] ?? [], page.items);
      setMessages(cacheRef.current[roomId]);
      setHistoryPage(nextPage);
      setHasOlder(nextPage * PAGE_SIZE < page.totalCount);
    } catch (err) {
      if (selectedRoomRef.current === roomId && messagesRequest.current === generation) setError(getApiErrorMessage(err, "Không thể tải tin nhắn cũ. Hãy thử lại."));
    } finally { if (selectedRoomRef.current === roomId && messagesRequest.current === generation) setOlderLoading(false); }
  }

  async function handleSend(emojiReply?: { content: string; message: ChatMessage }) {
    if (!selectedRoomId || sendLock.current || messagesLoading || (emojiReply && emojiReply.message.roomId !== selectedRoomId)) return;
    const roomId = selectedRoomId;
    const sentDraft = emojiReply?.content ?? draft;
    const sentImages = emojiReply ? [] : draftImages;
    const sentReply = emojiReply?.message ?? replyTo;
    if (!sentDraft.trim() && !sentImages.length) return;
    const sendScope = emojiReply ? `emoji:${roomId}:${emojiReply.message.id}` : roomId;
    const signature = JSON.stringify([sentDraft.trim(), sentImages.map(item => item.id), sentReply?.id]);
    if (sendKeys.current[sendScope]?.signature !== signature) sendKeys.current[sendScope] = { signature, id: crypto.randomUUID() };
    const request = { content: sentDraft.trim(), replyToId: sentReply?.id, clientMessageId: sendKeys.current[sendScope].id };
    sendLock.current = true;
    setSendingRoomId(roomId);
    setUploadProgress(sentImages.length ? 0 : null);
    setError(null);
    try {
      const sent = sentImages.length ? await sendChatImages(roomId, request, sentImages.map(item => item.file), setUploadProgress) : await sendChatMessage(roomId, request);
      roomVersions.current[roomId] = ++roomRevision.current;
      if (!emojiReply) {
        setDrafts(current => current[roomId] === sentDraft ? { ...current, [roomId]: "" } : current);
        setReplyDrafts(current => current[roomId]?.id === sentReply?.id ? { ...current, [roomId]: null } : current);
        setImageDrafts(current => ({ ...current, [roomId]: (current[roomId] ?? []).filter(item => !sentImages.some(sentItem => sentItem.id === item.id)) }));
        sentImages.forEach(item => { URL.revokeObjectURL(item.url); objectUrls.current.delete(item.url); });
      }
      delete sendKeys.current[sendScope];
      cacheRef.current[roomId] = mergeMessages(roomId, cacheRef.current[roomId] ?? [], [sent]);
      if (selectedRoomRef.current === roomId) {
        stickToBottom.current = true;
        setShowLatest(false);
        setMessages(cacheRef.current[roomId]);
      }
      setRooms((current) => {
        const room = current.find((item) => item.id === roomId);
        return room ? updateRoom(current, { ...room, lastMessage: { text: chatMessagePreview(sent), senderId: sent.senderId, sentAt: sent.sentAt }, updatedAt: sent.sentAt }) : current;
      });
    } catch (err) {
      if (selectedRoomRef.current === roomId) setError(getApiErrorMessage(err, emojiReply ? "Không thể gửi biểu cảm. Hãy thử lại." : "Không thể gửi tin nhắn. Nội dung đã được giữ lại để thử lại."));
    } finally {
      sendLock.current = false;
      setSendingRoomId(null);
      setUploadProgress(null);
    }
  }

  return <>
    <div ref={workspaceRef} className="mx-auto flex h-[calc(100dvh-80px)] min-h-0 min-w-0 flex-col gap-2 overflow-hidden">
      {error && <div role="alert" className="flex shrink-0 items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
        {error}
        <button type="button" aria-label="Đóng thông báo lỗi" onClick={() => setError(null)}><X size={16} /></button>
      </div>}
      <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] overflow-hidden rounded-2xl border border-ui-border bg-surface-card shadow-sm lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[320px_minmax(0,1fr)]">
        <aside aria-label="Danh sách cuộc trò chuyện" className={`${mobileThread ? "hidden" : "flex"} min-h-0 min-w-0 flex-col border-ui-border lg:flex lg:border-r`}>
          <div className="shrink-0 border-b border-ui-border px-3 pb-3 pt-2">
            <div className="mb-2 flex items-center gap-2 pl-1">
              <h1 className="min-w-0 flex-1 truncate text-base font-bold text-text-primary">Tin nhắn <span className="font-medium text-text-muted">({rooms.length})</span></h1>
              {unreadTotal > 0 && <span className="shrink-0 rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-700 dark:bg-brand-950 dark:text-brand-200">{unreadTotal} chưa đọc</span>}
              <span role="status" title={connectionLabel} className={`size-2.5 shrink-0 rounded-full ${connectionStatus === "connected" ? "bg-emerald-500" : connectionStatus === "connecting" ? "animate-pulse bg-amber-400" : "bg-rose-500"}`}>
                <span className="sr-only">{connectionLabel}</span>
              </span>
              <button type="button" title="Làm mới tin nhắn" aria-label="Làm mới tin nhắn" className={headerAction} disabled={roomsLoading}
                onClick={() => { void loadRooms(); setRefreshVersion(value => value + 1); }}>
                <RefreshCw size={16} className={roomsLoading ? "animate-spin" : ""} />
              </button>
            </div>
            <div className="flex items-center gap-2 rounded-full border-0 bg-slate-100 px-3 focus-within:ring-2 focus-within:ring-[#7C3AED]/30 dark:bg-surface-elevated">
              <Search size={16} className="shrink-0 text-text-muted" />
              <input aria-label="Tìm cuộc trò chuyện" value={query} onChange={event => setQuery(event.target.value)} placeholder="Tìm tên, mã booking, biển số..." className="!min-h-0 min-w-0 flex-1 !rounded-full border-0 !bg-transparent py-2.5 !text-base/5 text-text-primary !outline-none placeholder:text-text-muted sm:!text-sm/5" />
              {query && <button type="button" aria-label="Xóa tìm kiếm" onClick={() => setQuery("")} className="shrink-0 text-text-muted"><X size={14} /></button>}
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
            {roomsLoading && !rooms.length ? <div className="flex h-40 items-center justify-center"><LoadingSpinner /></div> : !filteredRooms.length ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 px-5 text-center">
                <MessageSquare size={28} className="text-brand-300" />
                <p className="text-sm font-semibold text-text-secondary">{query ? "Không tìm thấy cuộc trò chuyện" : "Chưa có cuộc trò chuyện"}</p>
                <p className="text-sm text-text-muted">{query ? "Thử tìm theo tên, mã booking hoặc biển số khác." : "Mở chi tiết booking và chọn nhắn tin để bắt đầu."}</p>
              </div>
            ) : filteredRooms.map(room => {
              const person = getCounterpart(room, userId);
              const presence = presenceUsers[person.userId] ?? person;
              const active = room.id === selectedRoomId;
              const lastMessage = room.lastMessage;
              const preview = lastMessage ? `${Number(lastMessage.senderId) === userId ? "Bạn: " : ""}${lastMessage.text}` : "Chưa có tin nhắn";
              return (
                <button key={room.id} type="button" data-room-id={room.id} aria-pressed={active} onClick={() => selectRoom(room.id)}
                  className={`mb-0.5 flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors ${active ? "bg-[#F3E8FF] dark:bg-brand-950/60" : "hover:bg-slate-50 dark:hover:bg-surface-elevated"}`}>
                  <Avatar participant={person} online={presence.isOnline} lastSeen={presence.lastSeenAt} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-text-primary" title={person.fullName}>{person.fullName}</p>
                      <time dateTime={lastMessage?.sentAt ?? room.createdAt} className="shrink-0 text-[11px] tabular-nums text-text-muted">{activityLabel(lastMessage?.sentAt ?? room.createdAt)}</time>
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5">
                      <span title={room.bookingCode} className="max-w-[48%] shrink-0 truncate rounded bg-brand-100/70 px-1.5 py-px text-[10px] font-semibold text-brand-700 dark:bg-brand-900/70 dark:text-brand-200">{room.bookingCode}</span>
                      <span className={`min-w-0 flex-1 truncate text-xs ${room.unreadCount ? "font-semibold text-text-primary" : "text-text-muted"}`} title={preview}>{preview}</span>
                      {room.unreadCount > 0 && <span aria-label={`${room.unreadCount} tin nhắn chưa đọc`} className="grid h-[18px] min-w-[18px] shrink-0 place-items-center rounded-full bg-[#7C3AED] px-1 text-[10px] font-bold text-white">{room.unreadCount > 99 ? "99+" : room.unreadCount}</span>}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>
        <section aria-label="Nội dung cuộc trò chuyện" className={`${mobileThread ? "flex" : "hidden"} min-h-0 min-w-0 flex-col lg:flex`}>
          {selectedRoom && counterpart ? <>
            <header className="flex h-16 shrink-0 items-center justify-between gap-1 border-b border-ui-border px-2 sm:gap-3 sm:px-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <button type="button" aria-label="Quay lại cuộc trò chuyện" onClick={() => setMobileThread(false)} className="shrink-0 rounded-full p-1 text-text-muted hover:bg-surface-base lg:hidden"><ArrowLeft size={20} /></button>
                <Avatar participant={counterpart} online={counterpartPresence?.isOnline ?? false} lastSeen={counterpartPresence?.lastSeenAt} />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h2 className="truncate text-sm font-bold text-text-primary sm:text-base" title={counterpart.fullName}>{counterpart.fullName}</h2>
                    <span className="shrink-0 rounded-full bg-brand-50 px-1.5 py-0.5 text-[10px] font-semibold text-brand-700 dark:bg-brand-950 dark:text-brand-200">{counterpart.role === "Customer" ? "Khách thuê" : "Chủ xe"}</span>
                  </div>
                  <p title={bookingContext} className="truncate text-[11px] text-text-muted sm:text-xs">{bookingContext}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center sm:gap-1">
                <button type="button" aria-label="Tìm tin nhắn" title="Tìm tin nhắn" onClick={() => setTools("search")} className={headerAction}><Search size={18} /></button>
                <button type="button" aria-label="Thư viện ảnh booking" title="Thư viện ảnh booking" onClick={() => setTools("images")} className={headerAction}><Images size={18} /></button>
                {selectedRoom.bookingId > 0 && <Link aria-label="Xem booking" title="Xem booking" to={bookingPath} className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-[#7C3AED]/30 px-2 text-xs font-semibold text-[#7C3AED] hover:bg-brand-50 min-[480px]:px-2.5 dark:border-brand-700 dark:text-brand-300 dark:hover:bg-brand-950">
                  <span className="hidden min-[480px]:inline">Xem booking</span><ArrowUpRight size={15} />
                </Link>}
              </div>
            </header>
            <div className="relative flex min-h-0 flex-1 flex-col">
              <div ref={feedRef} data-chat-feed className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain bg-surface-base/70 px-3 py-3 dark:bg-surface-base sm:px-5" onScroll={() => {
                const feed = feedRef.current;
                if (!feed) return;
                stickToBottom.current = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 80;
                setShowLatest(!stickToBottom.current);
              }}>
                {messagesLoading ? <div className="flex h-full items-center justify-center"><LoadingSpinner /></div> : <>
                  {hasOlder && <div className="text-center"><button type="button" disabled={olderLoading} onClick={() => void loadOlder()} className="rounded-full border border-ui-border bg-surface-card px-4 py-2 text-xs font-semibold text-text-secondary hover:text-brand-700 disabled:opacity-50">{olderLoading ? "Đang tải…" : "Xem tin nhắn trước đó"}</button></div>}
                  {!messages.length ? <div className="flex h-full flex-col items-center justify-center gap-2 px-5 text-center">
                    <MessageSquare size={30} className="text-brand-400" /><p className="text-sm font-semibold text-text-secondary">Bắt đầu cuộc trò chuyện</p><p className="max-w-xs text-sm text-text-muted">Trao đổi với {counterpart.fullName} về thời gian và địa điểm nhận xe.</p>
                  </div> : messages.map((message, index) => {
                    const senderId = Number(message.senderId);
                    const mine = senderId === userId;
                    const day = dayKey(message.sentAt);
                    const previous = messages[index - 1];
                    const newDay = !previous || day !== dayKey(previous.sentAt);
                    const showAvatar = newDay || Number(previous.senderId) !== senderId;
                    const sender = mine
                      ? { fullName: account?.fullName || ownParticipant?.fullName || message.senderName, avatarUrl: account?.avatarUrl ?? ownParticipant?.avatarUrl }
                      : (senderId === counterpart.userId ? counterpart : selectedRoom.participants.find(person => Number(person.userId) === senderId))
                        ?? { fullName: message.senderName };
                    return <div key={message.id} data-message-id={message.id}>
                      {newDay && <div className="mb-3 flex justify-center pt-1"><span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-medium text-text-muted dark:bg-surface-elevated">{day === dayKey(new Date().toISOString()) ? "Hôm nay" : day}</span></div>}
                      <div className={`group/message flex w-fit max-w-full items-start gap-1.5 ${mine ? "ml-auto flex-row-reverse" : ""}`}>
                        {showAvatar ? <Avatar participant={sender} compact /> : <span className="size-7 shrink-0" aria-hidden="true" />}
                        <div className="flex min-w-0 items-start gap-1">
                          <div className={`min-w-0 max-w-xl ${message.attachments?.length ? "w-[280px]" : ""}`}>
                            <ChatMessageContent message={message} mine={mine} onImage={setViewedImage} onQuote={id => { void inspectMessage(id); }} />
                            <div className={`mt-0.5 flex items-center gap-1 px-1 text-[11px] tabular-nums text-text-secondary opacity-70 ${mine ? "justify-end" : ""}`}>
                              <time dateTime={message.sentAt} title={day}>{timeLabel(message.sentAt)}</time>
                              {mine && <span title={message.isRead ? "Đã đọc" : "Đã gửi"}>{message.isRead ? <CheckCheck size={12} className="text-[#7C3AED] dark:text-brand-300" /> : <Check size={12} />}</span>}
                            </div>
                          </div>
                          <ChatMessageActions message={message} mine={mine} disabled={sendingRoomId !== null} onReply={() => reply(message)} onEmoji={content => { void handleSend({ content, message }); }} />
                        </div>
                      </div>
                    </div>;
                  })}
                </>}
              </div>
              {showLatest && <button type="button" onClick={() => { if (feedRef.current) feedRef.current.scrollTop = feedRef.current.scrollHeight; stickToBottom.current = true; setShowLatest(false); }} className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full border border-brand-200 bg-surface-card px-3 py-2 text-xs font-semibold text-brand-700 shadow-md dark:border-brand-800 dark:text-brand-300"><ArrowDown size={14} />Tin nhắn mới nhất</button>}
            </div>
            <div className="shrink-0 border-t border-ui-border bg-surface-card py-2.5 pl-3 pr-16 sm:pl-4" onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); if (!messagesLoading && sendingRoomId !== selectedRoomId) selectFiles(Array.from(event.dataTransfer.files)); }}>
              {replyTo && <div className="mb-2 flex items-start justify-between gap-2 rounded-xl border-l-2 border-brand-400 bg-brand-50 px-3 py-2 text-xs dark:bg-brand-950/40"><div className="min-w-0"><p className="font-semibold text-brand-700 dark:text-brand-200">Đang trả lời {replyTo.senderName}</p><p className="mt-1 truncate text-text-muted">{chatMessagePreview(replyTo)}</p></div><button type="button" aria-label="Hủy trả lời" disabled={sendingRoomId === selectedRoomId} onClick={() => setReplyDrafts(current => ({ ...current, [selectedRoomId!]: null }))} className="p-1 text-text-muted"><X size={15} /></button></div>}
              {draftImages.length > 0 && <div className="mb-2 flex gap-2 overflow-x-auto py-1">{draftImages.map(image => <div key={image.id} className="relative w-20 shrink-0"><img src={image.url} alt={`Ảnh đính kèm ${image.file.name}`} className="h-16 w-20 rounded-lg border border-ui-border object-cover" /><button type="button" aria-label={`Xóa ảnh ${image.file.name}`} disabled={sendingRoomId === selectedRoomId} onClick={() => removeImage(image.id)} className="absolute -right-1 -top-1 rounded-full bg-slate-800 p-1 text-white"><X size={12} /></button><p title={image.file.name} className="mt-1 truncate text-caption text-text-muted">{image.file.name}</p></div>)}</div>}
              <div className="flex items-end gap-2">
                <input ref={imageInputRef} aria-label="Chọn ảnh chat" type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={event => { selectFiles(Array.from(event.target.files ?? [])); event.target.value = ""; }} />
                <button type="button" aria-label="Đính kèm ảnh" title="Ảnh JPG, PNG, WebP · tối đa 4 ảnh, 5 MB/ảnh" disabled={messagesLoading || sendingRoomId === selectedRoomId || draftImages.length >= 4} onClick={() => imageInputRef.current?.click()} className="grid size-10 shrink-0 place-items-center rounded-full text-[#7C3AED] hover:bg-brand-50 disabled:opacity-40 dark:text-brand-300 dark:hover:bg-brand-950"><ImagePlus size={20} /></button>
                <div className="flex min-w-0 flex-1 items-end rounded-full bg-slate-100 focus-within:ring-2 focus-within:ring-[#7C3AED]/30 dark:bg-surface-elevated">
                  <textarea ref={textareaRef} aria-label="Nội dung tin nhắn" title="Enter để gửi · Shift + Enter xuống dòng" value={draft} maxLength={2000} rows={1} placeholder="Nhập tin nhắn..." disabled={messagesLoading || sendingRoomId === selectedRoomId}
                    onPaste={event => { if (event.clipboardData.files.length) { event.preventDefault(); selectFiles(Array.from(event.clipboardData.files)); } }}
                    onChange={event => { if (selectedRoomId) setDrafts(current => ({ ...current, [selectedRoomId]: event.target.value })); }}
                    onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void handleSend(); } }}
                    className="block max-h-[84px] min-h-10 min-w-0 flex-1 resize-none !rounded-full border-0 !bg-transparent px-3.5 py-2.5 !text-base/5 text-text-primary !outline-none placeholder:text-text-muted disabled:opacity-50 sm:!text-sm/5" />
                  {draft.length > 1500 && <span className={`shrink-0 px-2.5 pb-3 text-[11px] tabular-nums ${draft.length >= 2000 ? "text-amber-700 dark:text-amber-300" : "text-text-muted"}`}>{draft.length.toLocaleString("vi-VN")}/2.000</span>}
                </div>
                <button type="button" aria-label="Gửi tin nhắn" title="Gửi tin nhắn" disabled={(!draft.trim() && !draftImages.length) || sendingRoomId !== null || messagesLoading} onClick={() => void handleSend()} className="grid size-10 shrink-0 place-items-center rounded-full bg-[#7C3AED] text-white transition-colors hover:bg-violet-700 disabled:opacity-50">
                  {sendingRoomId === selectedRoomId ? <RefreshCw size={17} className="animate-spin" /> : <Send size={17} />}
                </button>
              </div>
              {sendingRoomId === selectedRoomId && uploadProgress !== null && <p role="status" className="mt-1 text-xs text-brand-600">{uploadProgress < 100 ? `Đang tải ảnh lên… ${uploadProgress}%` : "Đang gửi ảnh…"}</p>}
            </div>
          </> : <div className="flex h-full flex-col items-center justify-center gap-2 px-5 text-center">
            <MessageSquare size={36} className="text-brand-300" /><h2 className="text-base font-semibold text-text-secondary">Chọn một cuộc trò chuyện</h2>
          </div>}
        </section>
      </div>
    </div>
    {selectedRoomId && tools && <ChatToolsDialog key={`${selectedRoomId}-${tools}`} roomId={selectedRoomId} mode={tools} onClose={() => setTools(null)} onMessage={message => { setTools(null); setFocusedMessage(message); }} onImage={attachment => { setTools(null); setViewedImage(attachment); }} />}
    {viewedImage && <ChatDialog title="Xem ảnh booking" onClose={() => setViewedImage(null)}><ChatImage attachment={viewedImage} full /><p className="mt-3 break-words text-xs text-text-muted">{viewedImage.name}</p></ChatDialog>}
    {(focusedMessage || inspecting) && <ChatDialog title="Chi tiết tin nhắn" onClose={() => { inspectRequest.current++; setInspecting(false); setFocusedMessage(null); }}>{inspecting ? <LoadingSpinner /> : focusedMessage && <><p className="mb-3 text-xs font-semibold text-brand-700">{focusedMessage.senderName} · {dayKey(focusedMessage.sentAt)} {timeLabel(focusedMessage.sentAt)}</p><ChatMessageContent message={focusedMessage} onImage={attachment => { setFocusedMessage(null); setViewedImage(attachment); }} /><button type="button" onClick={() => reply(focusedMessage)} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white"><Reply size={16} />Trả lời tin nhắn</button></>}</ChatDialog>}
  </>;
}
