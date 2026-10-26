import { Bot, ChevronLeft, Maximize2, MessageCircle, Minimize2, X } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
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
  const [chooserOpen, setChooserOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [tab, setTab] = useState<"ai" | "messages">("ai");
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const chooser = useRef<HTMLDivElement>(null);
  const firstChoice = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const panelId = useId();
  const chooserId = useId();
  const close = useCallback(() => { setOpen(false); setChooserOpen(false); requestAnimationFrame(() => launcher.current?.focus()); }, []);

  useEffect(() => {
    if (!chooserOpen) return;
    firstChoice.current?.focus();
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !chooser.current?.contains(event.target) && !launcher.current?.contains(event.target)) setChooserOpen(false);
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [chooserOpen]);

  useEffect(() => { if (open) panel.current?.focus(); }, [open]);

  function showChooser() {
    window.dispatchEvent(new Event("movevn:conversation-dock-open"));
    setOpen(false);
    setChooserOpen(true);
  }

  function selectChat(value: "ai" | "messages") {
    setTab(value);
    setChooserOpen(false);
    setOpen(true);
  }

  return <>
    <section ref={panel} id={panelId} hidden={!open} role="dialog" aria-label={tab === "ai" ? "Trợ lý AI MoveVN" : "Tin nhắn MoveVN"} tabIndex={-1}
      onKeyDown={event => { if (event.key === "Escape") { event.preventDefault(); close(); } }}
      className={`${open ? "flex" : "hidden"} public-chat-dock ${expanded ? "public-chat-dock--expanded" : ""} fixed z-[60] flex-col overflow-hidden rounded-2xl border border-ui-border bg-surface-card text-text-primary shadow-2xl`}>
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-ui-border bg-brand-50/70 px-3 py-2 dark:bg-brand-950/30">
        <div className="flex min-w-0 items-center gap-2">
          <button type="button" aria-label="Chọn lại loại trò chuyện" title="Chọn lại loại trò chuyện" onClick={showChooser} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-text-muted hover:bg-brand-100 dark:hover:bg-brand-950"><ChevronLeft size={19} /></button>
          {tab === "ai" ? <Bot size={20} className="shrink-0 text-brand-600" /> : <MessageCircle size={20} className="shrink-0 text-brand-600" />}
          <span className="truncate text-sm font-semibold">{tab === "ai" ? "Trợ lý AI" : "Tin nhắn"}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button type="button" aria-label={expanded ? "Thu nhỏ khung trò chuyện" : "Phóng to khung trò chuyện"} title={expanded ? "Thu nhỏ" : "Phóng to"} aria-pressed={expanded} onClick={() => setExpanded(value => !value)} className="hidden h-9 w-9 items-center justify-center rounded-lg text-text-muted hover:bg-brand-100 dark:hover:bg-brand-950 sm:inline-flex">{expanded ? <Minimize2 size={17} /> : <Maximize2 size={17} />}</button>
          <button type="button" aria-label="Đóng khung trò chuyện" onClick={close} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-text-muted hover:bg-brand-100 dark:hover:bg-brand-950"><X size={18} /></button>
        </div>
      </header>
      <div ref={setContainer} className="flex min-h-0 flex-1 flex-col" />
    </section>
    <HomeChatWidget embedded={{ container, active: open && tab === "messages", dockOpen: open || chooserOpen, dockExpanded: expanded && open, onClose: close }} />
    <AssistantWidget embedded={{ container, active: open && tab === "ai", onClose: close }} />
    {chooserOpen && <div ref={chooser} id={chooserId} role="dialog" aria-label="Chọn loại trò chuyện"
      onKeyDown={event => { if (event.key === "Escape") { event.preventDefault(); close(); } }}
      className="public-chat-chooser fixed bottom-20 right-5 z-[60] w-72 max-w-[calc(100vw-2.5rem)] rounded-2xl border border-ui-border bg-surface-card p-2 text-text-primary shadow-xl sm:bottom-[88px] sm:right-7">
      <p className="px-3 pb-2 pt-2 text-sm font-semibold">Bạn muốn trò chuyện với ai?</p>
      <button ref={firstChoice} type="button" onClick={() => selectChat("ai")} className="public-chat-choice group flex w-full items-center gap-3 rounded-xl p-3 text-left transition hover:bg-brand-50 dark:hover:bg-brand-950/40">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-950 dark:text-brand-300"><Bot size={26} aria-hidden="true" /></span>
        <span><span className="block text-sm font-semibold">Trợ lý AI</span><span className="mt-0.5 block text-xs text-text-secondary">Tìm xe, tư vấn và hỗ trợ đặt xe</span></span>
      </button>
      <button type="button" onClick={() => selectChat("messages")} className="public-chat-choice group flex w-full items-center gap-3 rounded-xl p-3 text-left transition hover:bg-brand-50 dark:hover:bg-brand-950/40">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-surface-subtle text-text-secondary"><MessageCircle size={25} aria-hidden="true" /></span>
        <span><span className="block text-sm font-semibold">Tin nhắn</span><span className="mt-0.5 block text-xs text-text-secondary">Trò chuyện với chủ xe, khách thuê</span></span>
      </button>
    </div>}
    <button ref={launcher} type="button" aria-label={open || chooserOpen ? "Đóng trò chuyện MoveVN" : "Mở trò chuyện MoveVN"} aria-expanded={open || chooserOpen} aria-controls={open ? panelId : chooserId} aria-haspopup="dialog" title="Tin nhắn & trợ lý AI"
      onClick={() => { if (open || chooserOpen) close(); else showChooser(); }}
      className={`${open ? expanded ? "hidden" : "hidden sm:flex" : "flex"} fixed bottom-5 right-5 z-[60] h-11 w-11 items-center justify-center rounded-full shadow-lg transition hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-500 sm:bottom-7 sm:right-7 ui-primary`}>{open || chooserOpen ? <X size={20} /> : <MessageCircle size={21} />}</button>
  </>;
}
