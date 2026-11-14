/**
 * Lựa chọn chia sẻ vị trí của khách thuê lưu trên thiết bị (localStorage).
 * Máy chủ vẫn là nguồn sự thật (TrackingSession.ConsentGiven); bản lưu này giúp
 * tự động gửi tiếp sau khi tải lại trang mà không phải hỏi lại.
 */
export type GpsStoredConsent = "granted" | "declined";

const STORAGE_KEY = "movevn.gps.consents";

type ConsentMap = Record<string, { state: GpsStoredConsent; at: number }>;

function readMap(): ConsentMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    return parsed as ConsentMap;
  } catch {
    return {};
  }
}

function writeMap(map: ConsentMap) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Trình duyệt chặn storage (chế độ riêng tư): bỏ qua, phiên hiện tại vẫn chạy.
  }
}

export function getStoredConsent(bookingId: number): GpsStoredConsent | null {
  const entry = readMap()[String(bookingId)];
  return entry?.state === "granted" || entry?.state === "declined" ? entry.state : null;
}

export function setStoredConsent(bookingId: number, state: GpsStoredConsent) {
  writeMap({ ...readMap(), [String(bookingId)]: { state, at: Date.now() } });
}

export function clearStoredConsent(bookingId: number) {
  const map = readMap();
  if (!(String(bookingId) in map)) return;
  delete map[String(bookingId)];
  writeMap(map);
}

/** Dọn lựa chọn của các chuyến đã kết thúc (chỉ giữ booking còn đang thuê). */
export function pruneStoredConsents(activeBookingIds: number[]) {
  const keep = new Set(activeBookingIds.map(String));
  const map = readMap();
  const next: ConsentMap = {};
  let changed = false;
  for (const [key, value] of Object.entries(map)) {
    if (keep.has(key)) {
      next[key] = value;
    } else {
      changed = true;
    }
  }
  if (changed) writeMap(next);
}
