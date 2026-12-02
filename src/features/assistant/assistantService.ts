import { assistantText as translate } from "./assistantText";
import type { AssistantLocale } from "./assistantTypes";
import { assistantOperation } from "./assistantOperations";
import { apiClient } from "@/services/apiClient";
import { decodeHistory, decodeMessage } from "./assistantProtocol";

export type { Conversation, AssistantSource, ResourceCard, AssistantAnswer, DraftSlots, AssistantQuote, BookingDraft, CancellationProposal, AssistantBlock, PaymentLink, ConfirmResult, AssistantReferenceContext, AssistantSendOptions, ConversationState, TimelineItem, MessageResult } from "./assistantTypes";
import type { Conversation, BookingDraft, PaymentLink, ConfirmResult, AssistantSendOptions, ConversationState, MessageResult, TimelineItem, DraftSlots } from "./assistantTypes";

type Page<T> = { items: T[]; totalCount: number; page: number; pageSize: number };
const base = "/api/assistant/conversations";
export async function listConversations(signal?: AbortSignal) {
  return (await apiClient.get<{ data: Page<Conversation> }>(base, { params: { pageSize: 50 }, signal })).data.data;
}
export async function createConversation() {
  return (await apiClient.post<{ data: Conversation }>(base)).data.data;
}
export async function getHistory(id: string, page = 1, signal?: AbortSignal) {
  return decodeHistory((await apiClient.get<{ data: Page<TimelineItem> }>(`${base}/${id}/messages`, { params: { page, pageSize: 50 }, signal })).data.data);
}
export async function sendQuestion(id: string, content: string, clientMessageId: string, options: AssistantSendOptions = {}) {
  const payload = { content, clientMessageId, ...options };
  const send = async () => decodeMessage((await apiClient.post<{ data: MessageResult }>(`${base}/${id}/messages`, payload)).data.data);
  try {
    return await send();
  } catch (error) {
    const failure = error as { code?: string; response?: { status?: number; data?: { code?: string } } };
    const syncPending = failure.response?.data?.code === "AI_STATE_SYNC_PENDING";
    const lostAcknowledgement = !failure.response && ["ECONNABORTED", "ETIMEDOUT", "ERR_NETWORK"].includes(failure.code ?? "");
    if (!syncPending && !lostAcknowledgement) throw error;
    // The server may already have committed this message. Reuse its exact
    // idempotency key once to recover the acknowledgement without a new turn.
    await new Promise(resolve => setTimeout(resolve, 750));
    return await send();
  }
}
export async function getMessage(id: string, messageId: string, signal?: AbortSignal) {
  return decodeMessage((await apiClient.get<{ data: MessageResult }>(`${base}/${id}/messages/${messageId}`, { signal })).data.data);
}
export async function handoff(id: string, message: string, locale?: AssistantLocale) {
  const text = (message: string) => translate(message, locale);
  return (await apiClient.post<{ data: Conversation }>(`${base}/${id}/handoff`, { confirmed: true, subject: text("Hỗ trợ từ trợ lý MoveVN"), message })).data.data;
}
export async function sendFeedback(id: string, messageId: string, helpful: boolean) {
  await apiClient.post(`${base}/${id}/feedback`, { messageId, helpful });
}

export async function getDraft(id: string, signal?: AbortSignal) {
  return (await apiClient.get<{ data: BookingDraft | null }>(`${base}/${id}/draft`, { signal })).data.data;
}
export async function getConversationState(id: string, signal?: AbortSignal) {
  return (await apiClient.get<{ data: ConversationState }>(`${base}/${id}/state`, { signal })).data.data;
}
export async function patchDraft(id: string, version: number, patch: Partial<DraftSlots>) {
  const payload = { version, patch };
  return assistantOperation(id, "draft.patch", payload, async key => (await apiClient.patch<{ data: BookingDraft }>(`${base}/${id}/draft`, payload, { headers: { "Idempotency-Key": key } })).data.data);
}
export async function prepareDraft(id: string, version: number) {
  return assistantOperation(id, "draft.prepare", { version }, async key => (await apiClient.post<{ data: BookingDraft }>(`${base}/${id}/draft/prepare`, { version }, { headers: { "Idempotency-Key": key } })).data.data);
}
export async function confirmAction(token: string, acceptPriceChange = false) {
  return assistantOperation(token, "action.confirm", { acceptPriceChange }, async key => (await apiClient.post<{ data: ConfirmResult }>(`/api/assistant/actions/${encodeURIComponent(token)}/confirm`, { acceptPriceChange }, { headers: { "Idempotency-Key": key } })).data.data);
}
export async function getDraftPaymentLink(id: string) {
  return assistantOperation(id, "draft.payment-link", {}, async key => (await apiClient.post<{ data: PaymentLink }>(`${base}/${id}/draft/payment-link`, undefined, { headers: { "Idempotency-Key": key } })).data.data);
}
export async function getAssistantPaymentStatus(bookingId: number) {
  return (await apiClient.get<{ data: { status: string | { isConfirmed: boolean; message: string } } }>(`/api/assistant/payments/${bookingId}/status`)).data.data;
}

export function assistantError(code?: string | null, locale?: AssistantLocale) {
  const text = (message: string) => translate(message, locale);
  const messages: Record<string, string> = {
    AI_SCHEMA_NOT_READY: text("Trợ lý đang được cập nhật và tạm thời chưa sẵn sàng. Bạn thử lại sau ít phút nhé."),
    AI_OUT_OF_SCOPE: text("Mình hỗ trợ tư vấn về xe, tìm xe thuê, đơn thuê và chính sách MoveVN. Bạn muốn mình giúp phần nào nhé?"),
    ASSISTANT_CONFLICT: text("Hội thoại vừa thay đổi hoặc còn tin nhắn đang xử lý. Bạn kiểm tra trạng thái rồi thử lại nhé."),
    AI_STATE_SYNC_PENDING: text("Kết quả đang được đồng bộ. Bạn hãy kiểm tra trạng thái trước khi gửi lại."),
    AI_QUEUE_DEADLINE_EXCEEDED: text("Hàng đợi đang mất nhiều thời gian. Tin nhắn chưa được nhận; bạn thử gửi lại sau nhé."),
    AI_QUEUE_BUSY: text("Hàng đợi đang đầy. Tin nhắn của bạn vẫn được giữ; hãy thử gửi lại sau một chút."),
    AI_UNAVAILABLE: text("Trợ lý chưa được kết nối với AI. Bạn có thể thử lại sau hoặc liên hệ nhân viên."),
    AI_INVALID_KEY: text("Trợ lý đang gặp sự cố kết nối. Bạn thử lại sau hoặc liên hệ nhân viên nhé."),
    AI_RATE_LIMITED: text("Mình đang nhận nhiều yêu cầu nên chưa trả lời được ngay. Bạn chờ một chút rồi thử lại nhé."),
    AI_CALL_BUDGET_EXCEEDED: text("Mình chưa hoàn tất câu trả lời lần này. Bạn có thể thử lại hoặc nhờ nhân viên hỗ trợ nhé."),
    AI_TIMEOUT: text("Mình xử lý lâu hơn dự kiến nên chưa trả lời kịp. Bạn thử lại nhé; các điều kiện thuê vẫn còn trong cuộc trò chuyện."),
    AI_SOURCE_STALE: text("Chính sách đã được cập nhật. Hãy hỏi lại để nhận thông tin mới nhất."),
    AI_NO_EVIDENCE: text("Mình chưa có đủ thông tin xác thực để trả lời câu này. Bạn cho mình thêm chi tiết về xe, booking hoặc chính sách cần tìm nhé."),
    AI_PROVIDER_ERROR: text("Chưa kết nối được với trợ lý. Bạn thử lại sau hoặc liên hệ nhân viên nhé."),
    AI_INVALID_RESPONSE: text("Mình chưa nhận được câu trả lời hợp lệ. Bạn thử lại hoặc nhờ nhân viên hỗ trợ nhé."),
    AI_MISSING_SOURCES: text("Mình chưa xác minh được nguồn chính sách cho câu trả lời này. Bạn có thể hỏi lại hoặc nhờ nhân viên hỗ trợ."),
    AI_INVALID_SOURCE: text("Nguồn chính sách cần được kiểm tra lại. Bạn hỏi lại hoặc nhờ nhân viên hỗ trợ nhé."),
    AI_PROCESSING_ERROR: text("Mình gặp sự cố khi xử lý câu hỏi. Bạn thử lại hoặc nhờ nhân viên hỗ trợ nhé."),
    AI_REQUEST_REJECTED: text("Mình gửi yêu cầu chưa đúng định dạng nên chưa tra cứu được. Bạn thử lại hoặc nhờ nhân viên hỗ trợ nhé."),
    AI_INPUT_TOO_LARGE: text("Cuộc trò chuyện hơi dài nên mình chưa tra cứu hết. Bạn nhắn lại câu hỏi ngắn gọn hoặc nhờ nhân viên nhé."),
    AI_STALE_CONTEXT: text("Hội thoại vừa thay đổi hoặc còn tin nhắn đang xử lý. Bạn kiểm tra trạng thái rồi thử lại nhé."),
    AI_STALE_ATTEMPT: text("Hội thoại vừa thay đổi hoặc còn tin nhắn đang xử lý. Bạn kiểm tra trạng thái rồi thử lại nhé."),
    AI_V3_DISABLED: text("Trợ lý đang được chuyển về chế độ cơ bản. Bạn thử lại sau ít phút nhé."),
    AI_STORAGE_UNAVAILABLE: text("Kho dữ liệu trò chuyện tạm thời chưa khả dụng. Bạn thử lại sau nhé."),
    AI_TOOLS_UNSUPPORTED: text("Trợ lý chưa được kết nối đủ công cụ tra cứu. Bạn thử lại sau hoặc liên hệ nhân viên nhé."),
  };
  if (code === "queue_busy") code = "AI_QUEUE_BUSY";
  if (code === "queue_deadline_exceeded") code = "AI_QUEUE_DEADLINE_EXCEEDED";
  return messages[code ?? ""] ?? text("Chưa thể trả lời lúc này. Bạn thử lại hoặc gặp nhân viên nhé.");
}

/** Show only allowlisted diagnostics; upstream bodies can include implementation details. */
export function assistantFailure(error: unknown, fallback: string, locale?: AssistantLocale, contextual = false): string {
  const text = (message: string) => translate(message, locale);
  const value = error as { response?: { status?: number; data?: { code?: unknown; message?: unknown } }; message?: string };
  const code = value?.response?.data?.code;
  if (typeof code === "string" && /^(AI_|ASSISTANT_|queue_)/.test(code)) return assistantError(code, locale);
  if (value?.message === "AI_INVALID_RESPONSE") return assistantError(value.message, locale);
  const status = value?.response?.status ?? 0;
  const serverMessage = value?.response?.data?.message;
  if (contextual && (status === 400 || status === 409 || status === 422) && typeof serverMessage === "string" && serverMessage.trim() !== "") return serverMessage.trim();
  if (contextual && [400, 409, 422].includes(status)) return fallback;
  const messages: Record<number, string> = {
    400: text("Yêu cầu chưa hợp lệ. Bạn kiểm tra nội dung rồi thử lại nhé."),
    401: text("Phiên đăng nhập đã hết hạn. Bạn đăng nhập lại để tiếp tục nhé."),
    403: text("Bạn chưa có quyền thực hiện yêu cầu này. Bạn có thể liên hệ nhân viên để được hỗ trợ."),
    404: text("Không tìm thấy cuộc trò chuyện hoặc dữ liệu này. Bạn kiểm tra lại hoặc bắt đầu cuộc trò chuyện mới nhé."),
    413: text("Nội dung quá dài. Bạn rút gọn tin nhắn rồi thử lại nhé."),
    422: text("Yêu cầu chưa hợp lệ. Bạn kiểm tra nội dung rồi thử lại nhé."),
  };
  const statusMessage = value?.response?.status ? messages[value.response.status] : undefined;
  if (statusMessage) return statusMessage;
  return fallback;
}
