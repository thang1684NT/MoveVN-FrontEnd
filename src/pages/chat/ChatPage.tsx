import { HubConnection, HubConnectionBuilder, HubConnectionState, LogLevel } from "@microsoft/signalr";
import { ArrowDown, ArrowLeft, ArrowUpRight, Car, Check, CheckCheck, Images, ImagePlus, Reply, MessageSquare, RefreshCw, Search, Send, Wifi, WifiOff, X } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import { getToken, useAuthStore } from "@/features/auth/hooks/useAuth";
import { getChatMessage, getChatMessages, getChatRooms, getOrCreateChatRoomByBooking, markChatRoomAsRead, sendChatImages, sendChatMessage } from "@/features/chat/chatService";
import { chatMessagePreview, validateChatFiles } from "@/features/chat/chatMedia";
import ChatDialog from "@/features/chat/components/ChatDialog";
import ChatImage from "@/features/chat/components/ChatImage";
import ChatMessageContent from "@/features/chat/components/ChatMessageContent";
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

function Avatar({ participant, online }: { participant: ChatParticipant; online: boolean }) {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  return <div className="relative shrink-0">
    <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-2xl bg-brand-100 text-sm font-bold text-brand-700 dark:bg-brand-950 dark:text-brand-200">
      {participant.avatarUrl && failedImage !== participant.avatarUrl
        ? <img src={participant.avatarUrl} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" onError={() => setFailedImage(participant.avatarUrl!)} />
        : getInitials(participant.fullName)}
    </div>
    <span title={online ? "Đang hoạt động" : "Ngoại tuyến"} className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white dark:border-surface-card ${online ? "bg-emerald-500" : "bg-slate-300 dark:bg-surface-subtle"}`} />
  </div>;
}

export default function ChatPage() {
  const userId = useAuthStore((state) => state.user?.userId);
  return userId ? <ChatWorkspace key={userId} userId={Number(userId)} /> : null;
}

function ChatWorkspace({ userId }: { userId: number }) {
  const { bookingId } = useParams<{ bookingId?: string }>();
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
  const [uploadProgress, setUploadProgress] = useState(0);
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
  const counterpartPresence = counterpart ? presenceUsers[counterpart.userId] ?? counterpart : null;
  const draft = selectedRoomId ? drafts[selectedRoomId] ?? "" : "";
  const draftImages = selectedRoomId ? imageDrafts[selectedRoomId] ?? [] : [];
  const replyTo = selectedRoomId ? replyDrafts[selectedRoomId] ?? null : null;
  const unreadTotal = rooms.reduce((total, room) => total + room.unreadCount, 0);
  const filteredRooms = useMemo(() => rooms.filter((room) => searchable(`${getCounterpart(room, userId).fullName} ${room.bookingCode} ${room.vehicleName ?? ""}`).includes(searchable(query.trim()))), [rooms, query, userId]);
  const bookingPath = selectedRoom ? `/${Number(selectedRoom.ownerId) === userId ? "owner" : "customer"}/bookings/${selectedRoom.bookingId}` : "/chat";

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
      element.style.height = `${Math.max(240, bottom - element.getBoundingClientRect().top - bottomPadding)}px`;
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
    input.style.height = `${Math.min(input.scrollHeight, 112)}px`;
  }, [draft, selectedRoomId]);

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
    if (document.visibilityState !== "visible" || (!window.matchMedia("(min-width: 768px)").matches && !mobileThreadRef.current)) return;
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

  async function handleSend() {
    if (!selectedRoomId || (!draft.trim() && !draftImages.length) || sendLock.current || messagesLoading) return;
    const roomId = selectedRoomId;
    const sentDraft = draft;
    const sentImages = draftImages;
    const sentReply = replyTo;
    const signature = JSON.stringify([sentDraft.trim(), sentImages.map(item => item.id), sentReply?.id]);
    if (sendKeys.current[roomId]?.signature !== signature) sendKeys.current[roomId] = { signature, id: crypto.randomUUID() };
    const request = { content: sentDraft.trim(), replyToId: sentReply?.id, clientMessageId: sendKeys.current[roomId].id };
    sendLock.current = true;
    setSendingRoomId(roomId);
    setUploadProgress(0);
    setError(null);
    try {
      const sent = sentImages.length ? await sendChatImages(roomId, request, sentImages.map(item => item.file), setUploadProgress) : await sendChatMessage(roomId, request);
      roomVersions.current[roomId] = ++roomRevision.current;
      setDrafts((current) => current[roomId] === sentDraft ? { ...current, [roomId]: "" } : current);
      setReplyDrafts(current => current[roomId]?.id === sentReply?.id ? { ...current, [roomId]: null } : current);
      setImageDrafts(current => ({ ...current, [roomId]: (current[roomId] ?? []).filter(item => !sentImages.some(sentItem => sentItem.id === item.id)) }));
      sentImages.forEach(item => { URL.revokeObjectURL(item.url); objectUrls.current.delete(item.url); });
      delete sendKeys.current[roomId];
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
      if (selectedRoomRef.current === roomId) setError(getApiErrorMessage(err, "Không thể gửi tin nhắn. Nội dung đã được giữ lại để thử lại."));
    } finally { sendLock.current = false; setSendingRoomId(null); }
  }

  return <><div ref={workspaceRef} className="mx-auto flex h-[calc(100dvh-7rem)] min-w-0 max-w-6xl flex-col gap-4">
    <header className="flex shrink-0 items-center justify-between gap-3">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-text-primary sm:text-2xl">Tin nhắn</h1>
        <p className="mt-1 hidden text-sm text-text-muted sm:block">Trao đổi với khách thuê và chủ xe theo từng booking.</p>
      </div>
      <div className="flex items-center gap-2">
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium ${connectionStatus === "connected" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" : "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"}`} role="status">
          {connectionStatus === "connected" ? <Wifi size={14} /> : <WifiOff size={14} />}
          {connectionStatus === "connected" ? "Đã kết nối" : connectionStatus === "connecting" ? "Đang kết nối…" : "Mất kết nối · đang thử lại"}
        </span>
        <button type="button" title="Làm mới tin nhắn" aria-label="Làm mới tin nhắn" className="rounded-xl border border-ui-border bg-surface-card p-2.5 text-text-muted hover:text-brand-600 disabled:opacity-50" disabled={roomsLoading} onClick={() => { void loadRooms(); setRefreshVersion((value) => value + 1); }}><RefreshCw size={16} className={roomsLoading ? "animate-spin" : ""} /></button>
      </div>
    </header>
    {error && <div role="alert" className="flex shrink-0 items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">{error}<button aria-label="Đóng thông báo lỗi" type="button" onClick={() => setError(null)}><X size={16} /></button></div>}
    <div className="grid min-h-0 flex-1 overflow-hidden rounded-2xl border border-ui-border bg-surface-card shadow-sm md:grid-cols-[290px_minmax(0,1fr)] xl:grid-cols-[330px_minmax(0,1fr)]">
      <aside aria-label="Danh sách cuộc trò chuyện" className={`${mobileThread ? "hidden" : "flex"} min-h-0 flex-col border-ui-border md:flex md:border-r`}>
        <div className="shrink-0 border-b border-ui-border p-4">
          <div className="mb-3 flex items-center justify-between gap-2"><h2 className="text-sm font-bold text-text-primary">Cuộc trò chuyện <span className="ml-1 font-normal text-text-muted">({rooms.length})</span></h2>{unreadTotal > 0 && <span className="rounded-full bg-brand-50 px-2 py-1 text-caption font-semibold text-brand-700 dark:bg-brand-950 dark:text-brand-200">{unreadTotal} chưa đọc</span>}</div>
          <label className="flex items-center gap-2 rounded-xl border border-ui-border bg-surface-base px-3 focus-within:border-brand-400 focus-within:ring-2 focus-within:ring-brand-100 dark:focus-within:ring-brand-950"><Search size={16} className="shrink-0 text-text-muted" /><input aria-label="Tìm cuộc trò chuyện" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tên, mã booking, biển số…" className="min-w-0 flex-1 border-0 bg-transparent py-2.5 text-xs text-text-primary outline-none" />{query && <button type="button" aria-label="Xóa tìm kiếm" onClick={() => setQuery("")}><X size={14} className="text-text-muted" /></button>}</label>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
          {roomsLoading && !rooms.length ? <div className="flex h-40 items-center justify-center"><LoadingSpinner /></div> : !filteredRooms.length ? <div className="flex h-full flex-col items-center justify-center gap-3 px-5 text-center"><MessageSquare size={32} className="text-slate-300" /><p className="text-sm font-semibold text-text-secondary">{query ? "Không tìm thấy cuộc trò chuyện" : "Chưa có cuộc trò chuyện"}</p><p className="text-xs leading-5 text-text-muted">{query ? "Thử tìm theo tên hoặc mã booking khác." : "Mở chi tiết booking và chọn nhắn tin để bắt đầu."}</p></div> : filteredRooms.map((room) => {
            const person = getCounterpart(room, userId);
            const presence = presenceUsers[person.userId] ?? person;
            const active = room.id === selectedRoomId;
            return <button key={room.id} type="button" data-room-id={room.id} aria-pressed={active} onClick={() => selectRoom(room.id)} className={`mb-1 w-full rounded-xl border p-3 text-left transition-colors ${active ? "border-brand-200 bg-brand-50/70 dark:border-brand-800 dark:bg-brand-950/40" : "border-transparent hover:bg-surface-base dark:hover:bg-surface-elevated"}`}>
              <div className="flex gap-3"><Avatar participant={person} online={presence.isOnline} /><div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2"><p className="truncate text-sm font-semibold text-text-primary" title={person.fullName}>{person.fullName}</p><span className="shrink-0 text-caption text-text-muted">{activityLabel(room.lastMessage?.sentAt ?? room.createdAt)}</span></div>
                <p className="mt-1 truncate text-caption text-text-muted">{person.role === "Customer" ? "Khách thuê" : "Chủ xe"} · {room.bookingCode}</p>
                <div className="mt-1.5 flex items-center justify-between gap-2"><p className={`truncate text-xs ${room.unreadCount > 0 ? "font-semibold text-text-primary" : "text-text-muted"}`}>{room.lastMessage ? `${Number(room.lastMessage.senderId) === userId ? "Bạn: " : ""}${room.lastMessage.text}` : "Chưa có tin nhắn"}</p>{room.unreadCount > 0 && <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 px-1.5 text-caption font-bold text-white">{room.unreadCount > 99 ? "99+" : room.unreadCount}</span>}</div>
              </div></div>
            </button>;
          })}
        </div>
      </aside>
      <section aria-label="Nội dung cuộc trò chuyện" className={`${mobileThread ? "flex" : "hidden"} relative min-h-0 min-w-0 flex-col md:flex`}>
        {selectedRoom && counterpart ? <>
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-ui-border px-3 py-3 sm:px-5">
            <div className="flex min-w-0 items-center gap-3"><button type="button" aria-label="Quay lại cuộc trò chuyện" onClick={() => setMobileThread(false)} className="rounded-lg p-1 text-text-muted md:hidden"><ArrowLeft size={20} /></button><Avatar participant={counterpart} online={counterpartPresence?.isOnline ?? false} /><div className="min-w-0"><h2 className="truncate text-sm font-bold text-text-primary sm:text-base">{counterpart.fullName}</h2><p className="mt-0.5 truncate text-xs text-text-muted">{counterpart.role === "Customer" ? "Khách thuê" : "Chủ xe"} · <span className={counterpartPresence?.isOnline ? "text-emerald-600 dark:text-emerald-400" : ""}>{presenceLabel(counterpartPresence?.isOnline ?? false, counterpartPresence?.lastSeenAt)}</span></p></div></div>
            <div className="flex shrink-0 items-center gap-1">
              <button type="button" aria-label="Tìm tin nhắn" title="Tìm tin nhắn" onClick={() => setTools("search")} className="rounded-lg p-2 text-text-muted hover:bg-surface-base hover:text-brand-600"><Search size={19} /></button>
              <button type="button" aria-label="Thư viện ảnh booking" title="Thư viện ảnh booking" onClick={() => setTools("images")} className="rounded-lg p-2 text-text-muted hover:bg-surface-base hover:text-brand-600"><Images size={19} /></button>
              {selectedRoom.bookingId > 0 && <Link aria-label="Booking" to={bookingPath} className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-ui-border px-2.5 py-2 text-xs font-semibold text-text-secondary hover:border-brand-300 hover:text-brand-700"><span className="hidden sm:inline">Booking</span><ArrowUpRight size={14} /></Link>}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2 border-b border-ui-border bg-surface-base px-4 py-2.5 text-xs text-text-muted sm:px-5"><Car size={15} className="shrink-0 text-brand-600" /><span className="min-w-0 truncate"><span className="font-semibold text-text-secondary">{selectedRoom.bookingCode}</span><span className="mx-2 text-slate-300">|</span>{selectedRoom.vehicleName || `Xe #${selectedRoom.vehicleId}`}</span></div>
          <div ref={feedRef} data-chat-feed className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain bg-surface-base/70 px-4 py-5 dark:bg-surface-base sm:px-6" onScroll={() => {
            const feed = feedRef.current;
            if (!feed) return;
            stickToBottom.current = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 80;
            setShowLatest(!stickToBottom.current);
          }}>
            {messagesLoading ? <div className="flex h-full items-center justify-center"><LoadingSpinner /></div> : <>
              {hasOlder && <div className="text-center"><button type="button" disabled={olderLoading} onClick={() => void loadOlder()} className="rounded-full border border-ui-border bg-surface-card px-4 py-2 text-xs font-semibold text-text-secondary hover:text-brand-700 disabled:opacity-50">{olderLoading ? "Đang tải…" : "Xem tin nhắn trước đó"}</button></div>}
              {!messages.length ? <div className="flex h-full flex-col items-center justify-center gap-3 px-5 text-center"><div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-brand-100 bg-surface-card text-brand-400 dark:border-brand-900"><MessageSquare size={28} /></div><p className="text-sm font-semibold text-text-secondary">Bắt đầu cuộc trò chuyện</p><p className="max-w-xs text-xs leading-5 text-text-muted">Trao đổi với {counterpart.fullName} về thời gian nhận xe, địa điểm và booking này.</p></div> : messages.map((message, index) => {
                const mine = Number(message.senderId) === userId;
                const newDay = !index || dayKey(message.sentAt) !== dayKey(messages[index - 1].sentAt);
                return <div key={message.id} data-message-id={message.id}>
                  {newDay && <div className="mb-5 flex items-center gap-3 pt-2"><span className="h-px flex-1 bg-surface-subtle" /><span className="text-caption font-medium text-text-muted">{dayKey(message.sentAt) === dayKey(new Date().toISOString()) ? "Hôm nay" : dayKey(message.sentAt)}</span><span className="h-px flex-1 bg-surface-subtle" /></div>}
                  <div className={`flex ${mine ? "justify-end" : "justify-start"}`}><div className={`max-w-[85%] sm:max-w-[75%] ${message.attachments?.length ? "w-72" : ""}`}>
                    <ChatMessageContent message={message} mine={mine} onImage={setViewedImage} onQuote={id => { void inspectMessage(id); }} />
                    <div className={`mt-1 flex items-center gap-2 px-1 text-caption text-text-muted ${mine ? "justify-end" : ""}`}><time dateTime={message.sentAt} title={dayKey(message.sentAt)}>{timeLabel(message.sentAt)}</time>{mine && <span title={message.isRead ? "Đã đọc" : "Đã gửi"}>{message.isRead ? <CheckCheck size={13} className="text-brand-500" /> : <Check size={13} />}</span>}<button type="button" aria-label={`Trả lời tin nhắn của ${message.senderName}`} onClick={() => reply(message)} disabled={sendingRoomId === selectedRoomId} className="inline-flex items-center gap-1 rounded px-1 py-1 hover:bg-brand-50 hover:text-brand-600 dark:hover:bg-brand-950/50 dark:hover:text-brand-200 disabled:opacity-50"><Reply size={12} />Trả lời</button></div>
                  </div></div>
                </div>;
              })}
            </>}
          </div>
          {showLatest && <button type="button" onClick={() => { if (feedRef.current) feedRef.current.scrollTop = feedRef.current.scrollHeight; stickToBottom.current = true; setShowLatest(false); }} className="absolute bottom-28 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-brand-200 bg-surface-card px-3 py-2 text-xs font-semibold text-brand-700 shadow-md"><ArrowDown size={14} />Tin nhắn mới nhất</button>}
          <div className="shrink-0 border-t border-ui-border bg-surface-card p-3 sm:px-5" onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); if (!messagesLoading && sendingRoomId !== selectedRoomId) selectFiles(Array.from(event.dataTransfer.files)); }}>
            {replyTo && <div className="mb-2 flex items-start justify-between gap-2 rounded-xl border-l-2 border-brand-400 bg-brand-50 px-3 py-2 text-xs dark:bg-brand-950/40"><div className="min-w-0"><p className="font-semibold text-brand-700 dark:text-brand-200">Đang trả lời {replyTo.senderName}</p><p className="mt-1 truncate text-text-muted">{chatMessagePreview(replyTo)}</p></div><button type="button" aria-label="Hủy trả lời" disabled={sendingRoomId === selectedRoomId} onClick={() => setReplyDrafts(current => ({ ...current, [selectedRoomId!]: null }))} className="p-1 text-text-muted"><X size={15} /></button></div>}
            {draftImages.length > 0 && <div className="mb-2 flex gap-2 overflow-x-auto py-1">{draftImages.map(image => <div key={image.id} className="relative w-20 shrink-0"><img src={image.url} alt={`Ảnh đính kèm ${image.file.name}`} className="h-16 w-20 rounded-lg border border-ui-border object-cover" /><button type="button" aria-label={`Xóa ảnh ${image.file.name}`} disabled={sendingRoomId === selectedRoomId} onClick={() => removeImage(image.id)} className="absolute -right-1 -top-1 rounded-full bg-slate-800 p-1 text-white"><X size={12} /></button><p title={image.file.name} className="mt-1 truncate text-caption text-text-muted">{image.file.name}</p></div>)}</div>}
            <div className="flex items-end gap-2 rounded-xl border border-ui-border bg-surface-base p-2 focus-within:border-brand-400 focus-within:ring-2 focus-within:ring-brand-100 dark:focus-within:ring-brand-950">
              <input ref={imageInputRef} aria-label="Chọn ảnh chat" type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={event => { selectFiles(Array.from(event.target.files ?? [])); event.target.value = ""; }} />
              <button type="button" aria-label="Đính kèm ảnh" title="Ảnh JPG, PNG, WebP · tối đa 4 ảnh, 5 MB/ảnh" disabled={messagesLoading || sendingRoomId === selectedRoomId || draftImages.length >= 4} onClick={() => imageInputRef.current?.click()} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-text-muted hover:bg-brand-50 hover:text-brand-600 disabled:opacity-40"><ImagePlus size={20} /></button>
              <textarea ref={textareaRef} aria-label="Nội dung tin nhắn" value={draft} maxLength={2000} rows={1} placeholder="Nhập tin nhắn…" disabled={messagesLoading || sendingRoomId === selectedRoomId} onPaste={event => { if (event.clipboardData.files.length) { event.preventDefault(); selectFiles(Array.from(event.clipboardData.files)); } }} onChange={(event) => { if (selectedRoomId) setDrafts((current) => ({ ...current, [selectedRoomId]: event.target.value })); }} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void handleSend(); } }} className="max-h-28 min-h-10 min-w-0 flex-1 resize-none border-0 bg-transparent px-2 py-2 text-sm text-text-primary outline-none disabled:opacity-50" />
              <button type="button" aria-label="Gửi tin nhắn" title="Gửi tin nhắn" disabled={(!draft.trim() && !draftImages.length) || sendingRoomId !== null || messagesLoading} onClick={() => void handleSend()} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white transition-colors hover:bg-brand-700 disabled:bg-surface-subtle disabled:text-text-muted dark:disabled:bg-surface-elevated">{sendingRoomId === selectedRoomId ? <RefreshCw size={17} className="animate-spin" /> : <Send size={17} />}</button>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 px-1 text-caption text-text-muted"><span><span className="hidden sm:inline">Enter để gửi · Shift + Enter xuống dòng</span><span className="sm:hidden">Mỗi cuộc trò chuyện gắn với một booking</span></span><span className={draft.length >= 2000 ? "text-amber-600" : ""}>{draft.length}/2.000</span></div>
            {sendingRoomId === selectedRoomId && draftImages.length > 0 && <p role="status" className="mt-1 text-xs text-brand-600">{uploadProgress < 100 ? `Đang tải ảnh lên… ${uploadProgress}%` : "Đang gửi ảnh…"}</p>}
          </div>
        </> : <div className="flex h-full flex-col items-center justify-center gap-3 px-5 text-center"><MessageSquare size={40} className="text-brand-300" /><h2 className="text-base font-semibold text-text-secondary">Tin nhắn booking của bạn</h2><p className="text-sm text-text-muted">Chọn một cuộc trò chuyện để xem và gửi tin nhắn.</p></div>}
      </section>
    </div>
  </div>
    {selectedRoomId && tools && <ChatToolsDialog key={`${selectedRoomId}-${tools}`} roomId={selectedRoomId} mode={tools} onClose={() => setTools(null)} onMessage={message => { setTools(null); setFocusedMessage(message); }} onImage={attachment => { setTools(null); setViewedImage(attachment); }} />}
    {viewedImage && <ChatDialog title="Xem ảnh booking" onClose={() => setViewedImage(null)}><ChatImage attachment={viewedImage} full /><p className="mt-3 break-words text-xs text-text-muted">{viewedImage.name}</p></ChatDialog>}
    {(focusedMessage || inspecting) && <ChatDialog title="Chi tiết tin nhắn" onClose={() => { inspectRequest.current++; setInspecting(false); setFocusedMessage(null); }}>{inspecting ? <LoadingSpinner /> : focusedMessage && <><p className="mb-3 text-xs font-semibold text-brand-700">{focusedMessage.senderName} · {dayKey(focusedMessage.sentAt)} {timeLabel(focusedMessage.sentAt)}</p><ChatMessageContent message={focusedMessage} onImage={attachment => { setFocusedMessage(null); setViewedImage(attachment); }} /><button type="button" onClick={() => reply(focusedMessage)} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white"><Reply size={16} />Trả lời tin nhắn</button></>}</ChatDialog>}
  </>;
}
