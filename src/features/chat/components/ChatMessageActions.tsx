import { useRef, useState } from "react";
import { Reply, SmilePlus } from "lucide-react";
import ReportChatMessageButton from "@/features/violations/ReportChatMessageButton";
import type { ChatMessage } from "../types";

const emojis = [
  { value: "👍", label: "Thích" },
  { value: "❤️", label: "Yêu thích" },
  { value: "😊", label: "Mỉm cười" },
  { value: "😂", label: "Cười" },
];

const actionClass = "grid size-8 shrink-0 place-items-center rounded-full text-text-muted hover:bg-brand-50 hover:text-[#7C3AED] disabled:opacity-50 dark:hover:bg-brand-950/50 dark:hover:text-brand-300";

export default function ChatMessageActions({ message, mine, disabled, onReply, onEmoji }: {
  message: ChatMessage;
  mine: boolean;
  disabled: boolean;
  onReply: () => void;
  onEmoji: (emoji: string) => void;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const emojiButton = useRef<HTMLButtonElement>(null);
  return (
    <div className={`flex shrink-0 items-center transition-opacity ${mine ? "order-first" : ""} ${pickerOpen ? "z-10" : "[@media(hover:hover)_and_(pointer:fine)]:opacity-0 group-hover/message:opacity-100 group-focus-within/message:opacity-100"}`}>
      <button type="button" aria-label={`Trả lời tin nhắn của ${message.senderName}`} title="Trả lời" onClick={onReply} disabled={disabled} className={actionClass}>
        <Reply size={16} />
      </button>
      <div
        className="relative"
        onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setPickerOpen(false); }}
        onKeyDown={(event) => { if (event.key === "Escape" && pickerOpen) { emojiButton.current?.focus(); setPickerOpen(false); } }}
      >
        <button ref={emojiButton} type="button" aria-label="Thả cảm xúc" title="Trả lời nhanh bằng emoji" aria-expanded={pickerOpen} disabled={disabled} onClick={() => setPickerOpen(open => !open)} className={actionClass}>
          <SmilePlus size={16} />
        </button>
        {pickerOpen && <div role="group" aria-label="Chọn biểu cảm" className={`absolute bottom-full z-10 mb-1 flex gap-0.5 rounded-full border border-ui-border bg-surface-card p-1 shadow-md ${mine ? "left-0" : "right-0"}`}>
          {emojis.map(({ value, label }) => <button key={value} type="button" title={label} aria-label={label} disabled={disabled} onClick={() => { setPickerOpen(false); onEmoji(value); }} className="grid size-8 place-items-center rounded-full text-base hover:bg-brand-50 dark:hover:bg-brand-950/50">{value}</button>)}
        </div>}
      </div>
      {!mine && <ReportChatMessageButton roomId={message.roomId} messageId={message.id} />}
    </div>
  );
}
