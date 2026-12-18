import { useEffect, useRef, useState } from "react";
import { ImageOff, RefreshCw } from "lucide-react";
import { apiClient } from "@/services/apiClient";
import type { ChatAttachment } from "../types";

export default function ChatImage({ attachment, onOpen, full = false, inline = false }: { attachment: ChatAttachment; onOpen?: () => void; full?: boolean; inline?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(full);
  const [source, setSource] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (visible) return;
    if (!window.IntersectionObserver) { setVisible(true); return; }
    const observer = new IntersectionObserver(([entry]) => { if (entry?.isIntersecting) { setVisible(true); observer.disconnect(); } }, { rootMargin: "200px" });
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [visible]);
  useEffect(() => {
    if (!visible) return;
    const abort = new AbortController();
    let alive = true, url: string | null = null;
    setSource(null); setFailed(false);
    if (!/^\/api\/chats\/rooms\/[^/?#]+\/messages\/[^/?#]+\/attachments\/\d+$/.test(attachment.url)) { setFailed(true); return; }
    void apiClient.get<Blob>(attachment.url, { responseType: "blob", signal: abort.signal }).then((response) => {
      if (!alive) return;
      url = URL.createObjectURL(response.data); setSource(url);
    }).catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; abort.abort(); if (url) URL.revokeObjectURL(url); };
  }, [attachment.url, visible, retry]);
  return <div ref={ref} className={`relative flex items-center justify-center overflow-hidden ${inline ? "max-w-[280px] rounded-2xl shadow-sm" : "rounded-xl"} ${inline && source ? "" : "bg-surface-subtle dark:bg-surface-elevated"} ${full ? "min-h-48" : inline ? source ? "" : "min-h-28" : "h-36 min-h-28"}`}>
    {source ? <>{onOpen ? <button type="button" aria-label={`Xem ảnh ${attachment.name}`} onClick={onOpen} className="block h-full w-full"><img src={source} alt={attachment.name} onError={() => { setSource(null); setFailed(true); }} className={inline ? "block max-h-72 w-full rounded-2xl object-cover" : "h-full w-full object-cover"} /></button>
      : <img src={source} alt={attachment.name} onError={() => { setSource(null); setFailed(true); }} className="max-h-[65dvh] w-full object-contain" />}
      {full && <a href={source} download={attachment.name} className="absolute bottom-3 right-3 rounded-lg bg-surface-card px-3 py-2 text-xs font-semibold text-text-primary shadow">Tải ảnh</a>}</>
      : failed ? <div className="p-3 text-center text-xs text-text-muted"><ImageOff size={24} className="mx-auto mb-2" /><p>Chưa tải được ảnh</p><button type="button" onClick={() => setRetry(value => value + 1)} className="mt-2 font-semibold text-brand-600">Thử lại ảnh</button></div>
        : <RefreshCw aria-label="Đang tải ảnh" size={20} className="animate-spin text-text-muted" />}
  </div>;
}
