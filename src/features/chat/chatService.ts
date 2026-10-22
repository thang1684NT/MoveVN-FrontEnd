import { apiClient } from "@/services/apiClient";
import { endpoints } from "@/services/endpoints";
import type { ApiResponse } from "@/features/auth/types";
import type { ChatMessage, ChatRoom, PagedResult, SendChatMessageRequest } from "@/features/chat/types";

export async function getChatRooms(params: { page?: number; pageSize?: number } = {}): Promise<PagedResult<ChatRoom>> {
  const res = await apiClient.get<ApiResponse<PagedResult<ChatRoom>>>(endpoints.chats.rooms, { params });
  return res.data.data ?? { items: [], totalCount: 0, page: 1, pageSize: params.pageSize ?? 20, totalPages: 0 };
}

export async function getOrCreateChatRoomByBooking(bookingId: number): Promise<ChatRoom> {
  const res = await apiClient.post<ApiResponse<ChatRoom>>(endpoints.chats.roomByBooking(bookingId));
  return res.data.data!;
}

export async function getChatMessages(roomId: string, params: { page?: number; pageSize?: number } = {}): Promise<PagedResult<ChatMessage>> {
  const res = await apiClient.get<ApiResponse<PagedResult<ChatMessage>>>(endpoints.chats.messages(roomId), { params });
  return res.data.data ?? { items: [], totalCount: 0, page: 1, pageSize: params.pageSize ?? 50, totalPages: 0 };
}

export async function sendChatMessage(roomId: string, data: SendChatMessageRequest): Promise<ChatMessage> {
  const res = await apiClient.post<ApiResponse<ChatMessage>>(endpoints.chats.messages(roomId), data);
  return res.data.data!;
}

export async function markChatRoomAsRead(roomId: string): Promise<ChatRoom> {
  const res = await apiClient.put<ApiResponse<ChatRoom>>(endpoints.chats.read(roomId));
  return res.data.data!;
}

export async function searchChatMessages(roomId: string, keyword: string, page = 1, signal?: AbortSignal): Promise<PagedResult<ChatMessage>> {
  const res = await apiClient.get<ApiResponse<PagedResult<ChatMessage>>>(`${endpoints.chats.messages(roomId)}/search`, { params: { keyword, page, pageSize: 20 }, signal });
  if (!res.data.data) throw new Error("Missing chat search response.");
  return res.data.data;
}

export async function getChatImages(roomId: string, page = 1, signal?: AbortSignal): Promise<PagedResult<ChatMessage>> {
  const res = await apiClient.get<ApiResponse<PagedResult<ChatMessage>>>(`${endpoints.chats.messages(roomId).replace(/\/messages$/, "")}/images`, { params: { page, pageSize: 12 }, signal });
  if (!res.data.data) throw new Error("Missing chat gallery response.");
  return res.data.data;
}

export async function getChatMessage(roomId: string, messageId: string, signal?: AbortSignal): Promise<ChatMessage> {
  const res = await apiClient.get<ApiResponse<ChatMessage>>(`${endpoints.chats.messages(roomId)}/${messageId}`, { signal });
  if (!res.data.data) throw new Error("Missing chat message response.");
  return res.data.data;
}

export async function sendChatImages(roomId: string, data: SendChatMessageRequest, files: File[], onProgress: (percent: number) => void): Promise<ChatMessage> {
  const form = new FormData();
  form.append("content", data.content);
  if (data.replyToId) form.append("replyToId", data.replyToId);
  if (data.clientMessageId) form.append("clientMessageId", data.clientMessageId);
  files.forEach((file) => form.append("files", file));
  const res = await apiClient.post<ApiResponse<ChatMessage>>(`${endpoints.chats.messages(roomId)}/images`, form, {
    timeout: 120_000,
    onUploadProgress: (event) => onProgress(event.total ? Math.min(100, Math.round(event.loaded * 100 / event.total)) : 0),
  });
  if (!res.data.data) throw new Error("Missing chat image message response.");
  return res.data.data;
}
