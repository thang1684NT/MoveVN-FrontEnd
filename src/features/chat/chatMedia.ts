export const MAX_CHAT_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_CHAT_IMAGES = 4;
export function validateChatFiles(files: File[], existingCount = 0): string | null {
  if (files.length + existingCount > MAX_CHAT_IMAGES) return "Mỗi tin nhắn được gửi tối đa 4 ảnh.";
  if (files.some((file) => !["image/jpeg", "image/png", "image/webp"].includes(file.type))) return "Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP.";
  if (files.some((file) => file.size === 0 || file.size > MAX_CHAT_IMAGE_BYTES)) return "Mỗi ảnh phải có dung lượng từ 1 byte đến 5 MB.";
  return null;
}
export const chatMessagePreview = (message: { content: string; attachments?: unknown[] }) => message.content.trim() || (message.attachments?.length ? `Đã gửi ${message.attachments.length} ảnh` : "Tin nhắn");
