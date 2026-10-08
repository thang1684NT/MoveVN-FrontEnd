import type { ChatMessage, ChatParticipant, ChatRoom } from "./types";

const timestamp = (value?: string) => value ? Date.parse(value) || 0 : 0;

// Reading a conversation is not new activity. Never sort by UpdatedAt.
export function sortRooms(rooms: ChatRoom[]) {
  return [...rooms].sort((a, b) =>
    timestamp(b.lastMessage?.sentAt ?? b.createdAt) - timestamp(a.lastMessage?.sentAt ?? a.createdAt)
    || a.id.localeCompare(b.id),
  );
}

export function updateRoom(rooms: ChatRoom[], room: ChatRoom, unreadCount = room.unreadCount) {
  const existing = rooms.find((item) => item.id === room.id);
  const isOlder = timestamp(existing?.lastMessage?.sentAt) > timestamp(room.lastMessage?.sentAt);
  const next = {
    ...existing,
    ...room,
    lastMessage: isOlder ? existing!.lastMessage : room.lastMessage,
    unreadCount: isOlder ? existing!.unreadCount : unreadCount,
  };
  return sortRooms([...rooms.filter((item) => item.id !== room.id), next]);
}

export function mergeMessages(roomId: string, ...lists: ChatMessage[][]) {
  const messages = new Map<string, ChatMessage>();
  for (const message of lists.flat()) {
    if (message.roomId !== roomId) continue;
    const previous = messages.get(message.id);
    messages.set(message.id, { ...previous, ...message, isRead: Boolean(previous?.isRead || message.isRead) });
  }
  return [...messages.values()].sort((a, b) => timestamp(a.sentAt) - timestamp(b.sentAt) || a.id.localeCompare(b.id));
}

function displayName(value?: string | null) {
  const name = value?.trim();
  return name && !/^(customer|owner|user|người dùng)$/i.test(name) ? name : null;
}

export function getCounterpart(room: ChatRoom, currentUserId: number): ChatParticipant {
  const self = room.participants.find((item) => Number(item.userId) === Number(currentUserId));
  const isOwner = Number(room.ownerId) > 0
    ? Number(room.ownerId) === Number(currentUserId)
    : self?.role.toLowerCase() === "owner";
  const role = isOwner ? "Customer" : "Owner";
  const expectedId = Number(isOwner ? room.customerId : room.ownerId);
  const participant = expectedId > 0
    ? room.participants.find((item) => Number(item.userId) === expectedId)
    : room.participants.find((item) => Number(item.userId) > 0 && Number(item.userId) !== Number(currentUserId) && item.role.toLowerCase() === role.toLowerCase());
  const userId = expectedId || Number(participant?.userId) || 0;
  return {
    userId,
    fullName: displayName(isOwner ? room.customerName : room.ownerName)
      ?? displayName(participant?.fullName)
      ?? `${isOwner ? "Khách thuê" : "Chủ xe"}${userId ? ` #${userId}` : " (chưa có thông tin)"}`,
    role,
    avatarUrl: participant?.avatarUrl,
    isOnline: participant?.isOnline ?? false,
    lastSeenAt: participant?.lastSeenAt,
  };
}

export function getInitials(name: string) {
  return name.trim().split(/\s+/).filter(Boolean).slice(-2).map((word) => word[0]).join("").toUpperCase() || "?";
}
