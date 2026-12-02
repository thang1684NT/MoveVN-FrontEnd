import { useAssistantText } from "@/features/assistant/assistantLocale";
import { ChevronLeft, Maximize2, MessageCircle, Minimize2, X } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import AssistantWidget from "./AssistantWidget";
import HomeChatWidget from "./HomeChatWidget";
import { hasConversationDockAccess } from "./publicQuickActions";
import "./publicChatDock.css";
import "./assistantUi.css";
import { Mascot } from "./AssistantMascot";

export default function PublicChatDock() {
  const user = useAuthStore(state => state.user);
  const token = useAuthStore(state => state.token);
  const { pathname } = useLocation();
  if (!user || !token?.accessToken || !hasConversationDockAccess(user.roles, pathname)) return null;
  return <ChatDockPanel key={user.userId} />;
}

function ChatDockPanel() {
  const [open, setOpen] = useState(false);
  const [chooserOpen, setChooserOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [tab, setTab] = useState<"ai" | "messages">("ai");
  const [assistantLocale, setAssistantLocale] = useState<"vi" | "en">();
  const { text } = useAssistantText(tab === "ai" ? assistantLocale : undefined);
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

  useEffect(() => { if (open && !panel.current?.contains(document.activeElement)) panel.current?.focus({ preventScroll: true }); }, [open]);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!open || !viewport) return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        panel.current?.style.setProperty("--chat-viewport-height", `${viewport.height}px`);
        panel.current?.style.setProperty("--chat-viewport-top", `${viewport.offsetTop}px`);
      });
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => { cancelAnimationFrame(frame); viewport.removeEventListener("resize", update); viewport.removeEventListener("scroll", update); };
  }, [open]);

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
    <section ref={panel} id={panelId} hidden={!open} role="dialog" aria-label={tab === "ai" ? text("Trợ lý AI MoveVN") : text("Tin nhắn MoveVN")} tabIndex={-1}
      onKeyDown={event => { if (event.key === "Escape") { event.preventDefault(); close(); } }}
      className={`${open ? "flex" : "hidden"} assistant-ui public-chat-dock ${expanded ? "public-chat-dock--expanded" : ""} fixed z-[60] flex-col overflow-hidden rounded-2xl border border-ui-border bg-surface-card text-text-primary shadow-2xl`}>
      <header className="assistant-dock-header flex shrink-0 items-center justify-between gap-2 border-b border-ui-border bg-brand-50/70 px-3 py-2 dark:bg-brand-950/30">
        <div className="flex min-w-0 items-center gap-2">
          <button type="button" aria-label={text("Chọn lại loại trò chuyện")} title={text("Chọn lại loại trò chuyện")} onClick={showChooser} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-text-muted hover:bg-brand-100 dark:hover:bg-brand-950"><ChevronLeft size={19} /></button>
          {tab === "ai" ? <Mascot size={42} /> : <MessageCircle size={25} className="shrink-0 text-brand-600" />}
          <span className="truncate text-sm font-semibold">{tab === "ai" ? text("Trợ lý AI") : text("Tin nhắn")}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button type="button" aria-label={expanded ? text("Thu nhỏ khung trò chuyện") : text("Phóng to khung trò chuyện")} title={expanded ? text("Thu nhỏ") : text("Phóng to")} aria-pressed={expanded} onClick={() => setExpanded(value => !value)} className="hidden h-9 w-9 items-center justify-center rounded-lg text-text-muted hover:bg-brand-100 dark:hover:bg-brand-950 sm:inline-flex">{expanded ? <Minimize2 size={17} /> : <Maximize2 size={17} />}</button>
          <button type="button" aria-label={text("Đóng khung trò chuyện")} onClick={close} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-text-muted hover:bg-brand-100 dark:hover:bg-brand-950"><X size={18} /></button>
        </div>
      </header>
      <div ref={setContainer} className="flex min-h-0 flex-1 flex-col" />
    </section>
    <HomeChatWidget embedded={{ container, active: open && tab === "messages", dockOpen: open || chooserOpen, dockExpanded: expanded && open, onClose: close }} />
    <AssistantWidget embedded={{ container, active: open && tab === "ai", onClose: close, onAssistantLocaleChange: setAssistantLocale }} />
    {chooserOpen && <div ref={chooser} id={chooserId} role="dialog" aria-label={text("Chọn loại trò chuyện")}
      onKeyDown={event => { if (event.key === "Escape") { event.preventDefault(); close(); } }}
      className="assistant-ui public-chat-radial fixed bottom-5 right-5 z-[60] h-11 w-11 sm:bottom-7 sm:right-7">
      <button ref={firstChoice} type="button" onClick={() => selectChat("ai")} aria-label={text("Mở trợ lý AI MoveVN")} title={text("Trợ lý AI")}
        className="public-chat-radial-orb public-chat-radial-orb--ai"><Mascot size={36} /></button>
      <button type="button" onClick={() => selectChat("messages")} aria-label={text("Mở tin nhắn MoveVN")} title={text("Tin nhắn")}
        className="public-chat-radial-orb public-chat-radial-orb--messages"><MessageCircle size={21} aria-hidden="true" /></button>
    </div>}
    <button ref={launcher} type="button" aria-label={open || chooserOpen ? text("Đóng trò chuyện MoveVN") : text("Mở trò chuyện MoveVN")} aria-expanded={open || chooserOpen} aria-controls={open ? panelId : chooserId} aria-haspopup="dialog" title={text("Tin nhắn & trợ lý AI")}
      onClick={() => { if (open || chooserOpen) close(); else showChooser(); }}
      className={`${open ? expanded ? "hidden" : "hidden sm:flex" : "flex"} assistant-ui assistant-launcher fixed bottom-5 right-5 z-[60] h-11 w-11 items-center justify-center rounded-full shadow-lg transition hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-500 sm:bottom-7 sm:right-7 ui-primary`}>{open || chooserOpen ? <X size={20} /> : <Mascot size={48} mood="wink" />}</button>
  </>;
}
