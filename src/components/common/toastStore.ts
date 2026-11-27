import { create } from "zustand";

export type ToastType = "success" | "error" | "info";

export type Toast = {
  id: string;
  message: string;
  title?: string;
  type: ToastType;
  targetPath?: string;
  durationMs?: number;
  dedupeKey?: string;
};

type ToastState = {
  toasts: Toast[];
  dismissToast: (id: string) => void;
  pauseToast: (id: string) => void;
  resumeToast: (id: string) => void;
  showToast: (toast: Omit<Toast, "id">) => void;
};

const DEFAULT_DURATION_MS = 4200;
const MAX_TOASTS = 3;
const timers = new Map<string, { timer: number; remaining: number; startedAt: number }>();

function startTimer(id: string, ms: number, dismiss: (id: string) => void) {
  const timer = window.setTimeout(() => dismiss(id), ms);
  timers.set(id, { timer, remaining: ms, startedAt: Date.now() });
}

// crypto.randomUUID only exists in secure contexts; plain-http LAN dev would crash.
function createId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `toast-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],
  dismissToast: (id) => {
    const entry = timers.get(id);
    if (entry) window.clearTimeout(entry.timer);
    timers.delete(id);
    set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) }));
  },
  pauseToast: (id) => {
    const entry = timers.get(id);
    if (!entry || entry.timer === 0) return;
    window.clearTimeout(entry.timer);
    timers.set(id, {
      timer: 0,
      remaining: Math.max(entry.remaining - (Date.now() - entry.startedAt), 0),
      startedAt: Date.now(),
    });
  },
  resumeToast: (id) => {
    const entry = timers.get(id);
    if (!entry || entry.timer !== 0) return;
    startTimer(id, Math.max(entry.remaining, 600), (toastId) => get().dismissToast(toastId));
  },
  showToast: (toast) => {
    if (toast.dedupeKey && get().toasts.some((item) => item.dedupeKey === toast.dedupeKey)) return;
    const id = createId();
    const durationMs = toast.durationMs ?? DEFAULT_DURATION_MS;
    const current = get().toasts;
    for (const item of current.slice(0, Math.max(current.length - (MAX_TOASTS - 1), 0))) {
      const entry = timers.get(item.id);
      if (entry) window.clearTimeout(entry.timer);
      timers.delete(item.id);
    }
    set({ toasts: [...current.slice(-(MAX_TOASTS - 1)), { ...toast, durationMs, id }] });
    startTimer(id, durationMs, (toastId) => get().dismissToast(toastId));
  },
}));

export function showToast(toast: Omit<Toast, "id">) {
  useToastStore.getState().showToast(toast);
}
