import { HubConnectionBuilder, HubConnectionState, LogLevel } from "@microsoft/signalr";
import { useCallback, useEffect, useRef, useState } from "react";
import { getToken } from "@/features/auth/hooks/useAuth";
import { getApiBaseUrl } from "@/services/apiClient";

type Area = "workspace" | "posts";
type Connection = "connecting" | "live" | "periodic";
type Snapshot<T> = { data: T | null; updatedAt: number | null; error: boolean; busy: boolean };

export function useLiveOperations<T>(area: Area, load: (signal: AbortSignal) => Promise<T>) {
  const [snapshot, setSnapshot] = useState<Snapshot<T>>({ data: null, updatedAt: null, error: false, busy: true });
  const [connection, setConnection] = useState<Connection>("connecting");
  const run = useRef<(showBusy: boolean) => void>(() => undefined);
  const refresh = useCallback(() => run.current(true), []);

  useEffect(() => {
    const controller = new AbortController();
    let running = false;
    let queued = false;

    async function reload(showBusy: boolean) {
      if (running) {
        queued = true;
        return;
      }
      running = true;
      if (showBusy) setSnapshot((previous) => ({ ...previous, busy: true }));
      try {
        const data = await load(controller.signal);
        if (!controller.signal.aborted) setSnapshot({ data, updatedAt: Date.now(), error: false, busy: false });
      } catch {
        if (!controller.signal.aborted) setSnapshot((previous) => ({ ...previous, error: true, busy: false }));
      } finally {
        running = false;
        if (queued && !controller.signal.aborted) {
          queued = false;
          void reload(false);
        }
      }
    }

    run.current = (showBusy) => void reload(showBusy);
    void reload(true);
    return () => controller.abort();
  }, [load]);

  useEffect(() => {
    let disposed = false;
    const hub = new HubConnectionBuilder()
      .withUrl(`${getApiBaseUrl()}/hubs/operations`, { accessTokenFactory: () => getToken() ?? "" })
      .withAutomaticReconnect()
      .configureLogging(LogLevel.Error)
      .build();

    async function connect() {
      if (disposed || !getToken() || hub.state !== HubConnectionState.Disconnected) return;
      try {
        await hub.start();
        if (!disposed) {
          setConnection("live");
          // Reconcile writes around the initial request and the hub handshake.
          run.current(false);
        }
      } catch {
        if (!disposed) setConnection("periodic");
      }
    }

    hub.on("operations.changed", (areas: Record<Area, boolean>) => {
      if (!disposed && areas[area] && !document.hidden) run.current(false);
    });
    hub.onreconnecting(() => { if (!disposed) setConnection("connecting"); });
    hub.onreconnected(() => {
      if (disposed) return;
      setConnection("live");
      run.current(false);
    });
    hub.onclose(() => { if (!disposed) setConnection("periodic"); });

    const onVisible = () => {
      if (document.hidden) return;
      run.current(false);
      void connect();
    };
    const interval = window.setInterval(onVisible, 30_000);
    document.addEventListener("visibilitychange", onVisible);
    void connect();
    return () => {
      disposed = true;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
      void hub.stop().catch(() => undefined);
    };
  }, [area]);

  return { ...snapshot, connection, refresh };
}
