import { HubConnection, HubConnectionBuilder, HubConnectionState, LogLevel } from "@microsoft/signalr";
import { getAuthUser, getToken } from "@/features/auth/hooks/useAuth";
import { getApiBaseUrl } from "@/services/apiClient";
import { useTrackingStore } from "./trackingStore";
import type { GpsLocationUpdatedPayload, GpsStatusChangedPayload } from "./types";

// Singleton connection tới /hubs/tracking — cùng pattern với notificationConnection.
let connection: HubConnection | null = null;
let startPromise: Promise<void> | null = null;
let connectionUserId: number | null = null;

function getTrackingHubUrl() {
  return `${getApiBaseUrl()}/hubs/tracking`;
}

export async function startTrackingConnection(): Promise<boolean> {
  const token = getToken();
  const currentUser = getAuthUser();
  if (!token || !currentUser) return false;

  if (connection?.state === HubConnectionState.Connected || connection?.state === HubConnectionState.Connecting) {
    if (connectionUserId === currentUser.userId) return true;
    await stopTrackingConnection();
  }

  if (!connection) {
    connection = new HubConnectionBuilder()
      .withUrl(getTrackingHubUrl(), {
        accessTokenFactory: () => getToken() ?? "",
      })
      .withAutomaticReconnect()
      .configureLogging(LogLevel.Warning)
      .build();

    connection.on("gps.locationUpdated", (payload: GpsLocationUpdatedPayload) => {
      useTrackingStore.getState().applyPosition(payload);
    });

    connection.on("gps.statusChanged", (payload: GpsStatusChangedPayload) => {
      useTrackingStore.getState().applyStatus(payload);
    });
  }

  const activeConnection = connection;
  try {
    startPromise = activeConnection.start().finally(() => {
      startPromise = null;
    });
    await startPromise;
  } catch {
    return false;
  }

  if (connection !== activeConnection) {
    await activeConnection.stop();
    return false;
  }

  connectionUserId = currentUser.userId;
  useTrackingStore.getState().activate(currentUser.userId);
  useTrackingStore.getState().setConnectionStatus("connected");
  return true;
}

export async function subscribeToBooking(bookingId: number): Promise<boolean> {
  const activeConnection = connection;
  if (!activeConnection || activeConnection.state !== HubConnectionState.Connected) return false;
  try {
    return Boolean(await activeConnection.invoke("Subscribe", bookingId));
  } catch {
    return false;
  }
}

export async function unsubscribeFromBooking(bookingId: number): Promise<void> {
  const activeConnection = connection;
  if (!activeConnection || activeConnection.state !== HubConnectionState.Connected) return;
  try {
    await activeConnection.invoke("Unsubscribe", bookingId);
  } catch {
    // Bỏ qua: connection có thể vừa mất, group sẽ tự dọn khi connection đứt.
  }
}

export async function stopTrackingConnection(): Promise<void> {
  if (!connection) return;
  const activeConnection = connection;
  if (startPromise) {
    await startPromise.catch(() => undefined);
  }
  await activeConnection.stop();
  if (connection === activeConnection) {
    connection = null;
    connectionUserId = null;
    useTrackingStore.getState().setConnectionStatus("offline");
  }
}
