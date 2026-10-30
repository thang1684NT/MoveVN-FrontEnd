import type { ChatAttachment, ChatMessage } from "../types";
import ChatImage from "./ChatImage";

export default function ChatMessageContent({ message, mine = false, onImage, onQuote }: { message: ChatMessage; mine?: boolean; onImage: (attachment: ChatAttachment) => void; onQuote?: (id: string) => void }) {
  return <div className={`space-y-2 rounded-2xl px-4 py-2.5 text-sm leading-6 shadow-sm ${mine ? "rounded-br-md bg-brand-600 text-white" : "rounded-bl-md border border-ui-border bg-surface-card text-text-primary"}`}>
    {message.replyToId && <button type="button" aria-label="Xem tin nhắn được trả lời" onClick={() => onQuote?.(message.replyToId!)} disabled={!onQuote} className={`block w-full min-w-0 rounded-lg border-l-2 px-3 py-2 text-left text-xs ${mine ? "border-white/70 bg-white/15" : "border-brand-400 bg-brand-50 dark:bg-brand-950/40"}`}>
      <span className="block font-semibold">{message.replyTo?.senderName || "Tin nhắn được trả lời"}</span><span className="block truncate opacity-80">{message.replyTo ? message.replyTo.content || `Đã gửi ${message.replyTo.attachments?.length || 1} ảnh` : "Tin nhắn không còn khả dụng"}</span>
    </button>}
    {!!message.attachments?.length && <div className={`grid gap-2 ${message.attachments.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>
      {message.attachments.map((attachment) => <ChatImage key={attachment.url} attachment={attachment} onOpen={() => onImage(attachment)} />)}
    </div>}
    {message.content && <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{message.content}</p>}
  </div>;
}
