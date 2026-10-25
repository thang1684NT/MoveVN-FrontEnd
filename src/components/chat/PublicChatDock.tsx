import { Bot, Maximize2, MessageCircle, Minimize2, X } from "lucide-react";
import { useCallback, useId, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import AssistantWidget from "./AssistantWidget";
import HomeChatWidget from "./HomeChatWidget";
import { hasPublicQuickActions } from "./publicQuickActions";
import "./publicChatDock.css";

export default function PublicChatDock() {
  const user = useAuthStore(state => state.user);
  const token = useAuthStore(state => state.token);
  const { pathname } = useLocation();
  if (!user || !token?.accessToken || !hasPublicQuickActions(pathname) || !user.roles.some(role => role === "Customer" || role === "Owner")) return null;
  return <ChatDockPanel key={user.userId} />;
}

function ChatDockPanel() {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [tab, setTab] = useState<"ai" | "messages">("ai");
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const close = useCallback(() => { setOpen(false); requestAnimationFrame(() => launcher.current?.focus()); }, []);

  return <>
    <section id={panelId} hidden={!open} role="dialog" aria-label="Trò chuyện MoveVN" tabIndex={-1}
      onKeyDown={event => { if (event.key === "Escape") { event.preventDefault(); close(); } }}
      className={`${open ? "flex" : "hidden"} public-chat-dock ${expanded ? "public-chat-dock--expanded" : ""} fixed z-[60] flex-col overflow-hidden rounded-2xl border border-ui-border bg-surface-card text-text-primary shadow-2xl`}>
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-ui-border bg-brand-50/70 px-3 py-2 dark:bg-brand-950/30">
        <div className="flex min-w-0 gap-1 rounded-xl border border-ui-border bg-surface-card p-1" role="group" aria-label="Chọn loại trò chuyện">
          <button type="button" aria-pressed={tab === "ai"} onClick={() => setTab("ai")} className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${tab === "ai" ? "bg-brand-600 text-white" : "text-text-secondary hover:bg-surface-subtle"}`}><Bot size={16} />Trợ lý AI</button>
          <button type="button" aria-pressed={tab === "messages"} onClick={() => setTab("messages")} className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${tab === "messages" ? "bg-brand-600 text-white" : "text-text-secondary hover:bg-surface-subtle"}`}><MessageCircle size={16} />Tin nhắn</button>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button type="button" aria-label={expanded ? "Thu nhỏ khung trò chuyện" : "Phóng to khung trò chuyện"} title={expanded ? "Thu nhỏ" : "Phóng to"} aria-pressed={expanded} onClick={() => setExpanded(value => !value)} className="hidden h-9 w-9 items-center justify-center rounded-lg text-text-muted hover:bg-brand-100 dark:hover:bg-brand-950 sm:inline-flex">{expanded ? <Minimize2 size={17} /> : <Maximize2 size={17} />}</button>
          <button type="button" aria-label="Đóng khung trò chuyện" onClick={close} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-text-muted hover:bg-brand-100 dark:hover:bg-brand-950"><X size={18} /></button>
        </div>
      </header>
      <div ref={setContainer} className="flex min-h-0 flex-1 flex-col" />
    </section>
    <HomeChatWidget embedded={{ container, active: open && tab === "messages", dockOpen: open, dockExpanded: expanded && open, onClose: close }} />
    <AssistantWidget embedded={{ container, active: open && tab === "ai", onClose: close }} />
    <button ref={launcher} type="button" aria-label={open ? "Đóng trò chuyện MoveVN" : "Mở trò chuyện MoveVN"} aria-expanded={open} aria-controls={panelId} title="Tin nhắn & trợ lý AI"
      onClick={() => { if (open) close(); else { window.dispatchEvent(new Event("movevn:conversation-dock-open")); setOpen(true); } }}
      className={`${open ? expanded ? "hidden" : "hidden sm:flex" : "flex"} fixed bottom-5 right-5 z-[60] h-11 w-11 items-center justify-center rounded-full shadow-lg transition hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-500 sm:bottom-7 sm:right-7 ui-primary`}>{open ? <X size={20} /> : <MessageCircle size={21} />}</button>
  </>;
}
