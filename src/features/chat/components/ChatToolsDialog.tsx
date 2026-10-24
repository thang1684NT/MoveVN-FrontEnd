import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { getApiErrorMessage } from "@/services/apiClient";
import { getChatImages, searchChatMessages } from "../chatService";
import { chatMessagePreview } from "../chatMedia";
import type { ChatAttachment, ChatMessage } from "../types";
import ChatDialog from "./ChatDialog";
import ChatImage from "./ChatImage";

export default function ChatToolsDialog({ roomId, mode, onClose, onMessage, onImage }: { roomId: string; mode: "search" | "images"; onClose: () => void; onMessage: (message: ChatMessage) => void; onImage: (attachment: ChatAttachment) => void }) {
  const [query, setQuery] = useState("");
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<ChatMessage[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(mode === "images");
  const [error, setError] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  const size = mode === "images" ? 12 : 20;
  useEffect(() => {
    if (mode === "search" && !keyword) return;
    const abort = new AbortController(); let alive = true;
    setLoading(true); setError(null);
    void (mode === "images" ? getChatImages(roomId, page, abort.signal) : searchChatMessages(roomId, keyword, page, abort.signal)).then((result) => {
      if (alive) { setItems(result.items); setTotal(result.totalCount); }
    }).catch((err) => { if (alive) { setItems([]); setError(getApiErrorMessage(err, "Không thể tải dữ liệu. Vui lòng thử lại.")); } }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; abort.abort(); };
  }, [roomId, mode, keyword, page, refresh]);
  const pages = Math.ceil(total / size);
  const pageNumbers = [...new Set([1, pages, page - 2, page - 1, page, page + 1, page + 2])].filter(value => value >= 1 && value <= pages).sort((a, b) => a - b);
  return <ChatDialog title={mode === "images" ? "Thư viện ảnh booking" : "Tìm tin nhắn trong booking"} onClose={onClose}>
    {mode === "search" && <form className="mb-4 flex gap-2" onSubmit={(event) => { event.preventDefault(); setItems([]); setPage(1); setKeyword(query.trim()); setRefresh(value => value + 1); }}>
      <input autoFocus aria-label="Từ khóa tin nhắn" maxLength={120} value={query} onChange={event => setQuery(event.target.value)} placeholder="Tìm trong toàn bộ lịch sử…" className="min-w-0 flex-1 rounded-xl border border-ui-border bg-surface-base px-3 py-2 text-sm text-text-primary outline-none focus:border-brand-400" />
      <button type="submit" aria-label="Tìm trong lịch sử" disabled={!query.trim() || loading} className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"><Search size={18} /></button>
    </form>}
    <p className="mb-4 text-xs text-text-muted">{mode === "images" ? "Ảnh được chia sẻ trong cuộc trò chuyện của booking này." : "Tìm theo nội dung hoặc tên ảnh; hỗ trợ từ khóa tiếng Việt không dấu."}</p>
    {loading ? <p role="status" className="py-16 text-center text-sm text-text-muted">Đang tải…</p> : error ? <div role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}<button onClick={() => setRefresh(value => value + 1)} className="ml-2 font-semibold underline">Thử lại</button></div>
      : !items.length ? <p className="py-16 text-center text-sm text-text-muted">{mode === "images" ? "Booking này chưa có ảnh được chia sẻ." : keyword ? "Không tìm thấy tin nhắn phù hợp." : "Nhập từ khóa để tìm tin nhắn."}</p>
        : mode === "images" ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{items.flatMap(message => (message.attachments ?? []).map(attachment => <div key={attachment.url}>
          <ChatImage attachment={attachment} onOpen={() => onImage(attachment)} /><p className="mt-1 truncate text-xs text-text-secondary" title={attachment.name}>{attachment.name}</p><p className="text-caption text-text-muted">{message.senderName}</p>
        </div>))}</div> : <div className="space-y-2">{items.map(message => <button key={message.id} type="button" onClick={() => onMessage(message)} className="block w-full rounded-xl border border-ui-border p-3 text-left hover:border-brand-300 hover:bg-brand-50/50"><p className="text-xs font-semibold text-brand-700">{message.senderName}</p><p className="mt-1 line-clamp-3 whitespace-pre-wrap break-words text-sm text-text-primary">{chatMessagePreview(message)}</p><time className="mt-2 block text-caption text-text-muted">{new Date(message.sentAt).toLocaleString("vi-VN")}</time></button>)}</div>}
    {pages > 1 && !loading && !error && <nav aria-label="Phân trang kết quả chat" className="mt-5 flex flex-wrap justify-center gap-2">{pageNumbers.map((value, index, values) => <span key={value} className="flex gap-2">{index > 0 && value - values[index - 1] > 1 && <span className="p-2 text-text-muted">…</span>}<button type="button" aria-current={page === value ? "page" : undefined} onClick={() => setPage(value)} className={`min-w-9 rounded-lg px-3 py-2 text-xs font-semibold ${page === value ? "bg-brand-600 text-white" : "bg-surface-subtle text-text-secondary"}`}>{value}</button></span>)}</nav>}
  </ChatDialog>;
}
