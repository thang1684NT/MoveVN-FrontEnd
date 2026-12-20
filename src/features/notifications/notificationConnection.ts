import { HubConnection, HubConnectionBuilder, HubConnectionState, LogLevel } from "@microsoft/signalr";
import { getAuthUser, getToken } from "@/features/auth/hooks/useAuth";
import { useNotificationStore } from "@/features/notifications/useNotifications";
import { handleRealtimeBookingNotification, NOTIFICATION_RECONNECTED_EVENT } from "@/features/notifications/realtimeBookings";
import { handleRealtimeDisputeNotification } from "@/features/notifications/realtimeDisputes";
import { getNotificationUnreadCount, getNotifications } from "@/features/notifications/services/notificationService";
import type { NotificationCreatedPayload, NotificationUnreadCountPayload } from "@/features/notifications/types";
import { ensureFreshAccessToken, getApiBaseUrl } from "@/services/apiClient";

const RECONNECT_DELAYS_MS = [0, 2_000, 5_000, 10_000, 30_000];
const RECOVERY_DELAYS_MS = [2_000, 5_000, 10_000, 30_000];

let connection: HubConnection | null = null;
let startPromise: Promise<void> | null = null;
let connectionUserId: number | null = null;
let stoppedIntentionally = false;
let recoveryTimer: number | null = null;
let recoveryAttempt = 0;
let hasConnectedOnce = false;
let browserListenersAttached = false;

function getNotificationHubUrl() {
  return `${getApiBaseUrl()}/hubs/notifications`;
}

function clearRecoveryTimer() {
  if (recoveryTimer !== null) {
    window.clearTimeout(recoveryTimer);
    recoveryTimer = null;
  }
}

function syncNotificationStateAfterReconnect() {
  if (!getToken() || !getAuthUser()) return;
  void Promise.all([
    getNotifications({ page: 1, pageSize: 10 }).then((result) => useNotificationStore.getState().setItems(result.items)),
    getNotificationUnreadCount().then((result) => useNotificationStore.getState().setUnreadCount(result.unreadCount)),
  ]).catch(() => undefined);
  window.dispatchEvent(new CustomEvent(NOTIFICATION_RECONNECTED_EVENT));
}

function scheduleRecovery() {
  if (stoppedIntentionally || recoveryTimer !== null) return;
  if (!getToken() || !getAuthUser()) return;

  const delay = RECOVERY_DELAYS_MS[Math.min(recoveryAttempt, RECOVERY_DELAYS_MS.length - 1)];
  recoveryAttempt += 1;
  recoveryTimer = window.setTimeout(() => {
    recoveryTimer = null;
    if (stoppedIntentionally || !getToken() || !getAuthUser()) return;
    void startNotificationConnection().catch(() => undefined);
  }, delay);
}

function attachBrowserRecoveryListeners() {
  if (browserListenersAttached || typeof window === "undefined") return;
  browserListenersAttached = true;

  const recoverIfNeeded = () => {
    if (stoppedIntentionally || !getToken() || !getAuthUser()) return;
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
    if (!connection || connection.state === HubConnectionState.Disconnected) {
      clearRecoveryTimer();
      recoveryAttempt = 0;
      void startNotificationConnection().catch(() => undefined);
    }
  };

  window.addEventListener("online", recoverIfNeeded);
  document.addEventListener("visibilitychange", recoverIfNeeded);
}

export async function startNotificationConnection() {
  const token = getToken();
  const currentUser = getAuthUser();
  if (!token || !currentUser) return;

  stoppedIntentionally = false;
  attachBrowserRecoveryListeners();

  if (startPromise && connectionUserId === currentUser.userId) return startPromise;

  if (connection?.state === HubConnectionState.Connected || connection?.state === HubConnectionState.Connecting || connection?.state === HubConnectionState.Reconnecting) {
    if (connectionUserId === currentUser.userId) {
      return;
    }

    await stopNotificationConnection();
    stoppedIntentionally = false;
  }

  if (!connection) {
    connection = new HubConnectionBuilder()
      .withUrl(getNotificationHubUrl(), {
        accessTokenFactory: async () => (await ensureFreshAccessToken()) ?? "",
      })
      .withAutomaticReconnect({
        nextRetryDelayInMilliseconds: (retryContext) => {
          if (stoppedIntentionally || !getToken() || !getAuthUser()) return null;
          return RECONNECT_DELAYS_MS[Math.min(retryContext.previousRetryCount, RECONNECT_DELAYS_MS.length - 1)];
        },
      })
      .configureLogging(LogLevel.Warning)
      .build();

    connection.on("notification.created", (payload: NotificationCreatedPayload) => {
      useNotificationStore.getState().prependNotification(payload.notification, payload.unreadCount);
      handleRealtimeBookingNotification(payload.notification);
      handleRealtimeDisputeNotification(payload.notification);
      // Payload realtime chứa text gốc tiếng Việt; tải lại để hiển thị theo ngôn ngữ hiện tại.
      void getNotifications({ page: 1, pageSize: 10 })
        .then((result) => useNotificationStore.getState().setItems(result.items))
        .catch(() => undefined);
    });

    connection.on("notification.unreadCountChanged", (payload: NotificationUnreadCountPayload) => {
      useNotificationStore.getState().setUnreadCount(payload.unreadCount);
    });

    connection.onreconnected(() => {
      recoveryAttempt = 0;
      clearRecoveryTimer();
      syncNotificationStateAfterReconnect();
    });

    connection.onclose(() => {
      if (!stoppedIntentionally && getToken() && getAuthUser()) {
        scheduleRecovery();
      }
    });
  }

  const activeConnection = connection;
  // React may start this hook twice before the first handshake completes.
  // Claim the user before starting so both callers share that connection.
  connectionUserId = currentUser.userId;
  clearRecoveryTimer();
  startPromise = activeConnection.start().finally(() => {
    startPromise = null;
  });

  try {
    await startPromise;
  } catch (error) {
    if (!stoppedIntentionally && connection === activeConnection && getToken() && getAuthUser()) {
      scheduleRecovery();
    }
    throw error;
  }

  if (connection !== activeConnection) {
    await activeConnection.stop();
    return;
  }

  const reconnectedAfterOutage = hasConnectedOnce;
  hasConnectedOnce = true;
  recoveryAttempt = 0;
  connectionUserId = currentUser.userId;
  if (reconnectedAfterOutage) {
    syncNotificationStateAfterReconnect();
  }
}

export async function stopNotificationConnection() {
  stoppedIntentionally = true;
  clearRecoveryTimer();
  recoveryAttempt = 0;
  hasConnectedOnce = false;
  useNotificationStore.getState().reset();

  if (!connection) return;

  const activeConnection = connection;
  if (startPromise) {
    await startPromise.catch(() => undefined);
  }

  await activeConnection.stop();
  if (connection === activeConnection) {
    connection = null;
    connectionUserId = null;
  }
}
