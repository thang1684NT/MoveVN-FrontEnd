import { ChevronLeft, Heart, MessageCircle, Send, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type SetStateAction } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation } from "react-router-dom";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import {
  getChatMessages,
  getChatRooms,
  markChatRoomAsRead,
  sendChatMessage,
} from "@/features/chat/chatService";
import type { ChatMessage, ChatParticipant, ChatRoom } from "@/features/chat/types";
import { getCounterpart, getInitials, mergeMessages, sortRooms } from "@/features/chat/chatState";
import { chatMessagePreview } from "@/features/chat/chatMedia";
import { usePresenceStore } from "@/features/presence/usePresence";
import { getApiErrorMessage } from "@/services/apiClient";
import { getFavoriteVehicles } from "@/features/vehicles/services/favoriteVehicleService";
import type { VehicleListItemResponse } from "@/features/vehicles/types";
import { hasConversationDockAccess, type EmbeddedChat } from "./publicQuickActions";

function formatTime(value: string) {
  return new Intl.DateTimeFormat("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function formatPresence(isOnline: boolean, lastSeenAt?: string | null) {
  if (isOnline) return "Đang hoạt động";
  if (!lastSeenAt) return "Ngoại tuyến";

  const minutes = Math.max(0, Math.floor((Date.now() - new Date(lastSeenAt).getTime()) / 60_000));
  if (minutes < 1) return "Vừa mới hoạt động";
  if (minutes < 60) return `Hoạt động ${minutes} phút trước`;
  if (minutes < 1_440) return `Hoạt động ${Math.floor(minutes / 60)} giờ trước`;
  return `Hoạt động ${Math.floor(minutes / 1_440)} ngày trước`;
}

function ChatAvatar({ participant, online, compact = false }: { participant: ChatParticipant; online: boolean; compact?: boolean }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const imageUrl = participant.avatarUrl?.trim();
  return <span className="relative inline-flex shrink-0">
    <span className={`flex items-center justify-center overflow-hidden rounded-full font-bold ui-primary ${compact ? "h-9 w-9 text-xs" : "h-11 w-11 text-sm"}`}>
      {imageUrl && failedUrl !== imageUrl ? <img src={imageUrl} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" onError={() => setFailedUrl(imageUrl)} /> : getInitials(participant.fullName)}
    </span>
    <span title={online ? "Đang hoạt động" : "Ngoại tuyến"} className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white dark:border-surface-elevated ${online ? "bg-emerald-500" : "bg-slate-300"}`} />
  </span>;
}

export default function HomeChatWidget({ embedded }: { embedded?: EmbeddedChat } = {}) {
  const user = useAuthStore((state) => state.user);
  const token = useAuthStore((state) => state.token);
  const { pathname } = useLocation();
  if (!user || !token?.accessToken || !hasConversationDockAccess(user.roles, pathname)) return null;
  return <HomeChatPanel key={user.userId} embedded={embedded} />;
}

function HomeChatPanel({ embedded }: { embedded?: EmbeddedChat }) {
  const user = useAuthStore((state) => state.user);
  const presenceUsers = usePresenceStore((state) => state.users);
  const hydratePresenceUsers = usePresenceStore((state) => state.hydrateUsers);
  const [localOpen, setLocalOpen] = useState(false);
  const isOpen = embedded ? embedded.active : localOpen;
  const setIsOpen = (value: SetStateAction<boolean>) => {
    if (embedded) { if (!(typeof value === "function" ? value(isOpen) : value)) embedded.onClose(); }
    else setLocalOpen(value);
  };
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const draft = selectedRoomId ? drafts[selectedRoomId] ?? "" : "";
  const selectedRoomRef = useRef<string | null>(null);
  const sendLock = useRef(false);
  const feedRef = useRef<HTMLDivElement>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [favoritesOpen, setFavoritesOpen] = useState(false);
  const [favorites, setFavorites] = useState<VehicleListItemResponse[]>([]);
  const [favoritesLoading, setFavoritesLoading] = useState(false);
  const [favoritesError, setFavoritesError] = useState<string | null>(null);
  const overlays = useRef({ isOpen, favoritesOpen });
  overlays.current = { isOpen, favoritesOpen };
  const canChat = Boolean(user?.roles.some((role) => role === "Customer" || role === "Owner"));

  useEffect(() => {
    const close = () => { setIsOpen(false); setFavoritesOpen(false); };
    const closeFavorites = () => setFavoritesOpen(false);
    const onEscape = (event: KeyboardEvent) => { if (event.key === "Escape" && !event.defaultPrevented && (overlays.current.isOpen || overlays.current.favoritesOpen)) close(); };
    window.addEventListener("movevn:assistant-open", close);
    window.addEventListener("keydown", onEscape);
    window.addEventListener("movevn:conversation-dock-open", closeFavorites);
    return () => { window.removeEventListener("movevn:assistant-open", close); window.removeEventListener("keydown", onEscape); window.removeEventListener("movevn:conversation-dock-open", closeFavorites); };
  }, []);

  const selectedRoom = useMemo(
    () => rooms.find((room) => room.id === selectedRoomId) ?? null,
    [rooms, selectedRoomId],
  );
  const participant = selectedRoom && user ? getCounterpart(selectedRoom, Number(user.userId)) : null;
  const participantPresence = participant
    ? presenceUsers[participant.userId] ?? {
        isOnline: participant.isOnline,
        lastSeenAt: participant.lastSeenAt ?? null,
      }
    : null;

  const loadMessages = useCallback(async (roomId: string, showLoading = true) => {
    if (showLoading) setIsLoading(true);
    try {
      const page = await getChatMessages(roomId, { page: 1, pageSize: 50 });
      if (selectedRoomRef.current !== roomId) return;
      setMessages((current) => mergeMessages(roomId, current, page.items));
      await markChatRoomAsRead(roomId);
    } catch (err) {
      if (showLoading && selectedRoomRef.current === roomId) setError(getApiErrorMessage(err, "Không thể tải tin nhắn."));
    } finally {
      if (showLoading && selectedRoomRef.current === roomId) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen || !canChat || rooms.length > 0) return;
    setIsLoading(true);
    setError(null);
    getChatRooms({ page: 1, pageSize: 20 })
      .then((page) => {
        setRooms(sortRooms(page.items));
        hydratePresenceUsers(
          page.items.flatMap((room) =>
            room.participants.map((item) => ({
              userId: item.userId,
              isOnline: item.isOnline,
              lastSeenAt: item.lastSeenAt ?? null,
            })),
          ),
        );
        selectRoom(page.items.length === 1 ? page.items[0].id : null);
      })
      .catch((err) => setError(getApiErrorMessage(err, "Không thể tải danh sách trò chuyện.")))
      .finally(() => setIsLoading(false));
  }, [canChat, hydratePresenceUsers, isOpen, rooms.length]);

  useEffect(() => {
    if (!isOpen || !selectedRoomId) return;
    void loadMessages(selectedRoomId);
    const timer = window.setInterval(() => void loadMessages(selectedRoomId, false), 5000);
    return () => window.clearInterval(timer);
  }, [isOpen, loadMessages, selectedRoomId]);

  useEffect(() => {
    const feed = feedRef.current;
    if (feed) feed.scrollTop = feed.scrollHeight;
  }, [messages]);

  function selectRoom(roomId: string | null) {
    selectedRoomRef.current = roomId;
    setSelectedRoomId(roomId);
    setMessages([]);
    setIsLoading(false);
    setError(null);
  }

  async function handleSend() {
    if (!selectedRoomId || !draft.trim() || sendLock.current || isLoading) return;
    const roomId = selectedRoomId;
    const sentDraft = draft;
    sendLock.current = true;
    setIsSending(true);
    setError(null);
    try {
      const message = await sendChatMessage(roomId, { content: sentDraft.trim() });
      if (selectedRoomRef.current === roomId) setMessages((current) => mergeMessages(roomId, current, [message]));
      setDrafts((current) => current[roomId] === sentDraft ? { ...current, [roomId]: "" } : current);
    } catch (err) {
      if (selectedRoomRef.current === roomId) setError(getApiErrorMessage(err, "Không thể gửi tin nhắn."));
    } finally {
      sendLock.current = false;
      setIsSending(false);
    }
  }

  async function toggleFavorites() {
    const next = !favoritesOpen;
    if (next) window.dispatchEvent(new Event("movevn:chat-open"));
    setFavoritesOpen(next);
    setIsOpen(false);
    if (!next) return;
    setFavoritesError(null);
    setFavoritesLoading(true);
    try {
      const result = await getFavoriteVehicles(1, 5);
      setFavorites(result.items);
    } catch {
      setFavoritesError("Không thể tải xe yêu thích. Bạn đóng và mở lại để thử nhé.");
    } finally {
      setFavoritesLoading(false);
    }
  }

  if (!user) return null;

  const renderChat = (content: ReactNode) => embedded ? (embedded.container ? createPortal(content, embedded.container) : null) : content;

  return (
    <>
      {isOpen ? renderChat(
        <section aria-label="Tin nhắn booking" className={embedded ? "assistant-booking-chat flex min-h-0 flex-1 flex-col overflow-hidden bg-surface-card dark:bg-surface-elevated" : "fixed bottom-56 left-4 right-4 z-50 flex h-[min(560px,calc(100dvh-15rem))] flex-col overflow-hidden rounded-2xl border border-ui-border bg-surface-card shadow-2xl sm:bottom-[14.5rem] sm:left-auto sm:right-7 sm:w-[390px] dark:border-ui-border dark:bg-surface-elevated"}>
          <header className={`flex shrink-0 items-center justify-between ui-primary ${embedded ? "px-3 py-2" : "px-4 py-3"}`}>
            <div className="flex min-w-0 items-center gap-2">
              {selectedRoomId && rooms.length > 1 ? (
                <button
                  type="button"
                  onClick={() => selectRoom(null)}
                  aria-label="Quay lại danh sách trò chuyện"
                  className="rounded-full p-1.5 transition hover:bg-white/15"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              ) : null}
              {participant && <ChatAvatar participant={participant} online={Boolean(participantPresence?.isOnline)} compact />}
              <div className="min-w-0">
                <p className="truncate text-sm font-bold">
                  {participant?.fullName ?? "Tin nhắn MoveVN"}
                </p>
                <p className="truncate text-xs text-white/75">
                  {selectedRoom
                    ? formatPresence(
                        participantPresence?.isOnline ?? false,
                        participantPresence?.lastSeenAt,
                      )
                    : rooms.length > 0
                      ? `${rooms.length} cuộc trò chuyện`
                      : "Trao đổi nhanh ngay tại đây"}
                </p>
              </div>
            </div>
            {!embedded && <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Đóng cửa sổ tin nhắn"
              className="rounded-full p-2 transition hover:bg-white/15"
            >
              <X className="h-5 w-5" />
            </button>}
          </header>

          {!user ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
              <MessageCircle className="h-12 w-12 text-brand-500" />
              <p className="font-semibold text-text-primary dark:text-white">Đăng nhập để xem tin nhắn</p>
              <p className="text-sm text-text-muted">Bạn có thể trò chuyện trực tiếp với chủ xe hoặc khách thuê.</p>
              <Link to="/login" className="rounded-lg bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700">
                Đăng nhập
              </Link>
            </div>
          ) : !canChat ? (
            <div className="flex flex-1 items-center justify-center p-8 text-center text-sm text-text-muted">
              Tính năng chat hiện dành cho khách thuê và chủ xe.
            </div>
          ) : rooms.length === 0 && !isLoading ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 p-8 text-center">
              <MessageCircle className="h-12 w-12 text-slate-300" />
              <p className="font-semibold text-text-secondary dark:text-text-secondary">Chưa có cuộc trò chuyện</p>
              <p className="text-sm text-text-muted">Phòng chat sẽ xuất hiện sau khi bạn có booking.</p>
            </div>
          ) : !selectedRoomId ? (
            <div className="min-h-0 flex-1 overflow-y-auto bg-surface-base p-2 dark:bg-surface-base">
              {isLoading ? (
                <p className="py-8 text-center text-sm text-text-muted">Đang tải...</p>
              ) : (
                rooms.map((room) => {
                  const other = getCounterpart(room, Number(user.userId));
                  const presence = other
                    ? presenceUsers[other.userId] ?? {
                        isOnline: other.isOnline,
                        lastSeenAt: other.lastSeenAt ?? null,
                      }
                    : null;
                  return (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => selectRoom(room.id)}
                      className="mb-1 flex w-full items-center gap-3 rounded-xl border border-transparent bg-surface-card p-3 text-left shadow-sm transition hover:border-brand-200 hover:bg-brand-50 dark:bg-surface-elevated dark:hover:border-brand-700 dark:hover:bg-surface-elevated"
                    >
                      <ChatAvatar participant={other} online={Boolean(presence?.isOnline)} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-sm font-semibold text-text-primary dark:text-white">
                            {other?.fullName ?? "Người dùng"}
                          </p>
                          {room.unreadCount > 0 ? (
                            <span className="flex min-h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1.5 text-caption font-bold text-white">
                              {room.unreadCount}
                            </span>
                          ) : null}
                        </div>
                        <p className={`truncate text-xs ${
                          presence?.isOnline ? "text-emerald-600" : "text-text-muted"
                        }`}>
                          {formatPresence(presence?.isOnline ?? false, presence?.lastSeenAt)}
                        </p>
                        <p className="truncate text-caption text-text-muted">Booking {room.bookingCode}</p>
                        <p className="mt-0.5 truncate text-xs text-text-muted">
                          {room.lastMessage?.text ?? "Chưa có tin nhắn"}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          ) : (
            <>
              <div ref={feedRef} className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain bg-surface-base p-3 dark:bg-surface-base">
                {isLoading ? (
                  <p className="py-8 text-center text-sm text-text-muted">Đang tải...</p>
                ) : messages.map((message) => {
                  const isMine = message.senderId === user.userId;
                  return (
                    <div key={message.id} className={`flex ${isMine ? "justify-end" : "justify-start"}`}>
                      <div className={`max-w-[82%] rounded-2xl px-3 py-2 text-sm shadow-sm ${
                        isMine
                          ? "rounded-br-sm bg-brand-600 text-white"
                          : "rounded-bl-sm bg-surface-card text-text-primary dark:bg-surface-elevated dark:text-text-primary"
                      }`}>
                        <p className="whitespace-pre-wrap break-words">{message.content}</p>
                        {!!message.attachments?.length && <Link to={`/chat/booking/${selectedRoom?.bookingId}`} className="mt-2 block rounded-lg border border-current/20 px-2 py-1 text-xs underline">Xem {message.attachments.length} ảnh trong chat booking</Link>}
                        {message.replyToId && <p className="mt-1 truncate border-l-2 border-current/30 pl-2 text-caption opacity-80">Trả lời {message.replyTo?.senderName || "tin nhắn"}: {message.replyTo ? chatMessagePreview(message.replyTo) : "Tin nhắn không còn khả dụng"}</p>}
                        <p className={`mt-1 text-right text-caption ${isMine ? "text-white/70" : "text-text-muted"}`}>
                          {formatTime(message.sentAt)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {error ? <p className="px-3 pt-2 text-xs text-red-600">{error}</p> : null}
              <div className="flex items-center gap-2 border-t border-ui-border p-3 dark:border-ui-border">
                <input
                  value={draft}
                  onChange={(event) => { if (selectedRoomId) setDrafts((current) => ({ ...current, [selectedRoomId]: event.target.value })); }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.nativeEvent.isComposing) void handleSend();
                  }}
                  maxLength={2000}
                  placeholder="Nhập tin nhắn..."
                  className="min-w-0 flex-1 rounded-xl border border-ui-border bg-surface-base px-3 py-2 text-base outline-none focus:border-brand-400 sm:text-sm dark:border-ui-border dark:bg-surface-elevated"
                />
                <button
                  type="button"
                  onClick={() => void handleSend()}
                  disabled={!draft.trim() || isSending || isLoading}
                  aria-label="Gửi tin nhắn"
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </>
          )}
        </section>
      ) : null}

      {favoritesOpen ? (
        <section aria-label="Xe yêu thích" className="fixed bottom-[8.25rem] left-4 right-4 z-50 flex max-h-[calc(100dvh-10rem)] flex-col overflow-hidden rounded-2xl border border-ui-border bg-surface-card shadow-2xl sm:bottom-[8.75rem] sm:left-auto sm:right-7 sm:w-[360px] dark:border-ui-border dark:bg-surface-elevated">
          <header className="flex shrink-0 items-center justify-between border-b border-ui-border px-4 py-3 dark:border-ui-border">
            <div className="flex items-center gap-2">
              <Heart className="h-5 w-5 fill-rose-500 text-rose-500" />
              <div>
                <p className="text-sm font-bold text-text-primary dark:text-white">Xe yêu thích</p>
                <p className="text-xs text-text-muted">Danh sách bạn đã lưu</p>
              </div>
            </div>
            <button type="button" onClick={() => setFavoritesOpen(false)} className="rounded-full p-1.5 text-text-muted hover:bg-surface-subtle dark:hover:bg-surface-elevated" aria-label="Đóng xe yêu thích">
              <X className="h-4 w-4" />
            </button>
          </header>

          <div className="min-h-0 max-h-72 overflow-y-auto overscroll-contain p-2">
            {favoritesLoading ? (
              <p className="py-8 text-center text-sm text-text-muted">Đang tải...</p>
            ) : favoritesError ? (
              <p role="alert" className="px-4 py-8 text-center text-sm text-rose-600 dark:text-rose-400">{favoritesError}</p>
            ) : favorites.length === 0 ? (
              <div className="py-8 text-center">
                <Heart className="mx-auto h-9 w-9 text-slate-200" />
                <p className="mt-2 text-sm font-semibold text-text-secondary dark:text-text-secondary">Chưa có xe yêu thích</p>
                <Link to="/vehicle" onClick={() => setFavoritesOpen(false)} className="mt-3 inline-flex text-sm font-semibold text-brand-600 hover:text-brand-700">
                  Khám phá xe
                </Link>
              </div>
            ) : (
              favorites.map((vehicle) => (
                <Link
                  key={vehicle.id}
                  to={`/vehicle/${vehicle.id}`}
                  onClick={() => setFavoritesOpen(false)}
                  className="flex items-center gap-3 rounded-xl p-2 transition hover:bg-surface-base dark:hover:bg-surface-elevated"
                >
                  <div className="h-14 w-20 shrink-0 overflow-hidden rounded-lg bg-surface-subtle">
                    {vehicle.featuredImage ? <img src={vehicle.featuredImage} alt="" className="h-full w-full object-cover" /> : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-text-primary dark:text-white">{vehicle.brandName} {vehicle.modelName} {vehicle.year}</p>
                    <p className="mt-1 text-xs font-semibold text-brand-600">{new Intl.NumberFormat("vi-VN").format(vehicle.pricePerDay)}đ/ngày</p>
                  </div>
                </Link>
              ))
            )}
          </div>

          <Link
            to="/customer/favorites"
            onClick={() => setFavoritesOpen(false)}
            className="flex h-11 shrink-0 items-center justify-center border-t border-ui-border text-sm font-bold text-brand-600 transition hover:bg-brand-50 dark:border-ui-border dark:hover:bg-surface-elevated"
          >
            Xem tất cả xe yêu thích
          </Link>
        </section>
      ) : null}

      {user?.roles.includes("Customer") ? (
        <button
          type="button"
          onClick={() => void toggleFavorites()}
          aria-label={favoritesOpen ? "Đóng danh sách xe yêu thích" : "Mở danh sách xe yêu thích"}
          aria-expanded={favoritesOpen}
          title="Xe yêu thích"
          className={`group fixed z-50 h-11 w-11 items-center justify-center rounded-full border text-rose-500 shadow-lg transition duration-200 hover:-translate-y-0.5 focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-100 dark:border-rose-500/20 dark:text-rose-400 ${embedded?.dockExpanded ? "hidden" : embedded?.dockOpen ? "hidden bottom-5 right-[4.75rem] sm:bottom-7 sm:right-[5.25rem] sm:flex" : "bottom-[4.75rem] right-5 flex sm:bottom-[5.25rem] sm:right-7"} ${favoritesOpen ? "border-rose-200 bg-rose-50 dark:bg-rose-950" : "border-rose-100 bg-surface-card hover:bg-rose-50 dark:bg-surface-elevated"}`}
        >
          {favoritesOpen ? <X className="h-5 w-5" /> : <Heart className="h-5 w-5 fill-current" />}
        </button>
      ) : null}

      {!embedded && <button
        type="button"
        onClick={() => {
          setFavoritesOpen(false);
          if (!isOpen) window.dispatchEvent(new Event("movevn:chat-open"));
          setIsOpen((current) => !current);
        }}
        aria-label={isOpen ? "Đóng tin nhắn" : "Mở tin nhắn"}
        aria-expanded={isOpen}
        title="Tin nhắn"
        className="group fixed bottom-5 right-5 z-50 flex h-11 w-11 items-center justify-center rounded-full transition duration-200 hover:-translate-y-0.5 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-200 sm:bottom-7 sm:right-7 ui-primary"
      >
        {isOpen ? <X className="h-5 w-5" /> : <MessageCircle className="h-5 w-5" strokeWidth={2.25} />}
      </button>}
    </>
  );
}
