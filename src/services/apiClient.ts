import axios, { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from "axios";
import { DEFAULT_API_BASE_URL } from "@/constants/appConstants";
import i18n from "@/i18n";
import { clearSession, getAuthUser, getRefreshToken, getToken, setSession, syncSessionFromStorage, useAuthStore } from "@/features/auth/hooks/useAuth";
import type { ApiResponse, AuthResponse } from "@/features/auth/types";
import { endpoints } from "@/services/endpoints";

function normalizeBaseUrl(baseUrl: string) {
  return baseUrl.replace(/\/+$/, "");
}

export function getApiBaseUrl() {
  return normalizeBaseUrl(import.meta.env.VITE_API_BASE_URL ?? DEFAULT_API_BASE_URL);
}

export const apiClient = axios.create({
  baseURL: getApiBaseUrl(),
  headers: {
    Accept: "application/json",
  },
});

export const bareApiClient = axios.create({
  baseURL: getApiBaseUrl(),
  headers: {
    Accept: "application/json",
  },
});

bareApiClient.interceptors.request.use((config) => {
  const headers = AxiosHeaders.from(config.headers);
  headers.set("Accept-Language", i18n.resolvedLanguage === "en" ? "en" : "vi");
  config.headers = headers;
  return config;
});

type RetryableRequestConfig = InternalAxiosRequestConfig & {
  _retry?: boolean;
};

let refreshPromise: Promise<AuthResponse> | null = null;

function shouldAttemptRefresh(error: AxiosError) {
  const config = error.config as RetryableRequestConfig | undefined;
  const requestUrl = config?.url ?? "";

  return (
    error.response?.status === 401 &&
    Boolean(config) &&
    !config?._retry &&
    !requestUrl.includes(endpoints.auth.refreshToken) &&
    !requestUrl.includes(endpoints.auth.login)
  );
}

function isInvalidRefreshError(error: unknown) {
  if (error instanceof AxiosError) {
    if (!error.response) return false;
    return [400, 401, 403].includes(error.response.status);
  }
  return error instanceof Error && (error.message === "Missing refresh token." || error.message === "Refresh token failed.");
}

async function withCrossTabRefreshLock<T>(task: () => Promise<T>): Promise<T> {
  if (typeof navigator !== "undefined" && navigator.locks?.request) {
    return navigator.locks.request("movevn_auth_refresh", () => task());
  }
  return task();
}

async function refreshAuthSession(failedAccessToken?: string) {
  if (!refreshPromise) {
    refreshPromise = withCrossTabRefreshLock(async () => {
      syncSessionFromStorage();
      const currentToken = useAuthStore.getState().token;
      const currentUser = getAuthUser();
      if (
        failedAccessToken &&
        currentToken?.accessToken &&
        currentToken.accessToken !== failedAccessToken &&
        currentUser
      ) {
        return { token: currentToken, user: currentUser };
      }

      const refreshToken = getRefreshToken();
      if (!refreshToken) {
        throw new Error("Missing refresh token.");
      }

      const res = await bareApiClient.post<ApiResponse<AuthResponse>>(endpoints.auth.refreshToken, { refreshToken });
      if (!res.data.status || !res.data.data) {
        throw new Error("Refresh token failed.");
      }

      setSession({ token: res.data.data.token, user: res.data.data.user });
      return res.data.data;
    }).finally(() => {
      refreshPromise = null;
    });
  }

  return refreshPromise;
}

function parseTokenExpiryMs(accessToken: string, expiresAt?: string): number | null {
  if (expiresAt) {
    const parsed = Date.parse(expiresAt);
    if (!Number.isNaN(parsed)) return parsed;
  }
  const parts = accessToken.split(".");
  if (parts.length < 2) return null;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const payload = JSON.parse(atob(padded)) as { exp?: unknown };
    return typeof payload.exp === "number" ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

export async function ensureFreshAccessToken(bufferMs = 30_000): Promise<string | null> {
  syncSessionFromStorage();
  const current = useAuthStore.getState().token;
  if (!current?.accessToken) return null;

  const expiresAtMs = parseTokenExpiryMs(current.accessToken, current.accessTokenExpiresAt);
  if (expiresAtMs === null || expiresAtMs - Date.now() > bufferMs) {
    return current.accessToken;
  }

  try {
    const refreshed = await refreshAuthSession(current.accessToken);
    return refreshed.token.accessToken;
  } catch (error) {
    if (isInvalidRefreshError(error)) {
      clearSession();
      return null;
    }
    return getToken();
  }
}

apiClient.interceptors.request.use((config) => {
  if (config.url?.startsWith("/api/assistant/") && !config.timeout) config.timeout = 20000;
  const headers = AxiosHeaders.from(config.headers);
  const token = getToken();
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  // Toàn bộ public API nhận ngôn ngữ đang hiển thị — backend dùng để trả content vi/en (fallback vi).
  headers.set("Accept-Language", i18n.resolvedLanguage === "en" ? "en" : "vi");
  config.headers = headers;
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    if (!shouldAttemptRefresh(error)) {
      return Promise.reject(error);
    }

    const originalRequest = error.config as RetryableRequestConfig;
    originalRequest._retry = true;

    try {
      const sentAuth = AxiosHeaders.from(originalRequest.headers).get("Authorization");
      const failedAccessToken = typeof sentAuth === "string" && sentAuth.startsWith("Bearer ")
        ? sentAuth.slice(7)
        : undefined;
      const refreshed = await refreshAuthSession(failedAccessToken);
      const headers = AxiosHeaders.from(originalRequest.headers);
      headers.set("Authorization", `Bearer ${refreshed.token.accessToken}`);
      originalRequest.headers = headers;
      return apiClient(originalRequest);
    } catch (refreshError) {
      if (isInvalidRefreshError(refreshError)) {
        clearSession();
        if (window.location.pathname !== "/login") {
          window.location.assign(`/login?expired=1&from=${encodeURIComponent(window.location.pathname)}`);
        }
      }
      return Promise.reject(refreshError);
    }
  },
);

export async function requestJson<T>(path: string) {
  const res = await apiClient.get<T>(path);
  return res.data;
}

export function getApiErrorMessage(error: unknown, fallback: string) {
  if (error instanceof AxiosError) {
    const payload = error.response?.data as Partial<ApiResponse<unknown>> | undefined;
    const rawErrors = payload?.errors as unknown;
    if (Array.isArray(rawErrors)) {
      const joined = rawErrors.filter(Boolean).join(" ");
      if (joined) return joined;
    } else if (rawErrors && typeof rawErrors === "object") {
      const joined = Object.values(rawErrors as Record<string, unknown>)
        .flat()
        .filter((value): value is string => typeof value === "string" && value.trim().length > 0)
        .join(" ");
      if (joined) return joined;
    }
    return payload?.message || fallback;
  }
  return fallback;
}

export function getApiErrorCode(error: unknown): string | null {
  if (error instanceof AxiosError) {
    const payload = error.response?.data as { code?: unknown } | undefined;
    return typeof payload?.code === "string" ? payload.code : null;
  }
  return null;
}
