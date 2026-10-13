import { bareApiClient } from "@/services/apiClient";

let cachedOffsetMs = 0;
let cachedAt = 0;
const OFFSET_TTL_MS = 5 * 60 * 1000;

function parseDateHeader(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

/**
 * Giờ hệ thống (server) để watermark ảnh bàn giao không lệch theo giờ máy.
 * Cache độ lệch 5 phút; mất mạng thì fallback giờ máy để vẫn chọn ảnh được.
 */
export async function getServerTimeISO(): Promise<string> {
  const now = Date.now();
  try {
    if (now - cachedAt > OFFSET_TTL_MS) {
      const res = await bareApiClient.get("/api/config/public");
      const headers = res.headers as unknown as Record<string, unknown> | undefined;
      const serverMs = parseDateHeader(headers?.["date"]);
      if (serverMs == null) throw new Error("Missing server date header.");
      cachedOffsetMs = serverMs - Date.now();
      cachedAt = Date.now();
    }
  } catch {
    // Giữ offset cũ (hoặc 0): watermark vẫn được gắn đủ, chỉ kém chuẩn xác.
  }
  return new Date(Date.now() + cachedOffsetMs).toISOString();
}

/** "04/10/2026 09:00" theo giờ Việt Nam từ chuỗi ISO. */
export function formatVietnamDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(date)
    .replace(",", "");
}
