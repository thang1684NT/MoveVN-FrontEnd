import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Laptop, Monitor, RefreshCw, ShieldCheck, Smartphone } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import Alert from "@/components/common/Alert";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import { showToast } from "@/components/common/toastStore";
import { clearSession, useAuth } from "@/features/auth/hooks/useAuth";
import {
  getLoginSessions,
  revokeLoginSession,
  revokeOtherLoginSessions,
  type LoginSession,
} from "@/features/auth/services/loginSessionService";
import { getFormatLocale } from "@/i18n/formatLocale";
import { getApiErrorMessage } from "@/services/apiClient";

type Translate = ReturnType<typeof useTranslation>["t"];

function describeDevice(userAgent: string | null | undefined, t: Translate) {
  if (!userAgent) return { label: t("sessions.deviceUnknown"), mobile: false };
  const mobile = /Android|iPhone|iPad|Mobile/i.test(userAgent);
  const browser = /Edg\//.test(userAgent)
    ? "Microsoft Edge"
    : /Chrome\//.test(userAgent)
      ? "Google Chrome"
      : /Firefox\//.test(userAgent)
        ? "Mozilla Firefox"
        : /Safari\//.test(userAgent)
          ? "Safari"
          : t("sessions.browserFallback");
  const os = /Windows/i.test(userAgent)
    ? "Windows"
    : /Android/i.test(userAgent)
      ? "Android"
      : /iPhone|iPad|Mac OS/i.test(userAgent)
        ? "Apple"
        : /Linux/i.test(userAgent)
          ? "Linux"
          : t("sessions.osUnknown");
  return { label: t("sessions.deviceLabel", { browser, os }), mobile };
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(getFormatLocale(), {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function LoginSessionsPage() {
  const { t } = useTranslation("accountSecurity");
  const navigate = useNavigate();
  const currentSessionId = useAuth().token?.sessionId ?? "";
  const [sessions, setSessions] = useState<LoginSession[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  const activeSessions = useMemo(() => sessions.filter((session) => session.isActive), [sessions]);

  async function load() {
    setError("");
    setIsLoading(true);
    try {
      setSessions(await getLoginSessions());
    } catch (loadError) {
      setError(getApiErrorMessage(loadError, t("sessions.loadError")));
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleRevoke(session: LoginSession) {
    if (!window.confirm(t("sessions.confirmRevoke"))) return;
    setBusyId(session.sessionId);
    try {
      await revokeLoginSession(session.sessionId);
      if (session.sessionId === currentSessionId) {
        clearSession();
        navigate("/login", { replace: true });
        return;
      }
      setSessions((items) => items.map((item) => item.sessionId === session.sessionId ? { ...item, isActive: false } : item));
      showToast({ type: "success", title: t("sessions.revokedTitle"), message: t("sessions.revokedMessage") });
    } catch (revokeError) {
      setError(getApiErrorMessage(revokeError, t("sessions.revokeError")));
    } finally {
      setBusyId("");
    }
  }

  async function handleRevokeOthers() {
    if (!currentSessionId || !window.confirm(t("sessions.confirmRevokeOthers"))) return;
    setBusyId("others");
    try {
      await revokeOtherLoginSessions(currentSessionId);
      setSessions((items) => items.map((item) => item.sessionId === currentSessionId ? item : { ...item, isActive: false }));
      showToast({ type: "success", title: t("sessions.revokedOthersTitle"), message: t("sessions.revokedOthersMessage") });
    } catch (revokeError) {
      setError(getApiErrorMessage(revokeError, t("sessions.revokeOthersError")));
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Link to="/account" className="mb-4 flex items-center gap-2 text-sm font-medium text-text-muted hover:text-text-primary">
        <ArrowLeft className="h-4 w-4" />
        {t("sessions.backOverview")}
      </Link>

      <div className="rounded-xl border border-ui-border bg-surface-card p-6 sm:p-8">
        <div className="flex flex-col gap-4 border-b border-ui-border pb-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex gap-3">
            <div className="flex h-10 w-10 flex-none items-center justify-center rounded-lg bg-blue-100">
              <Monitor className="h-5 w-5 text-blue-700" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-text-primary">{t("sessions.title")}</h1>
              <p className="mt-1 text-sm text-text-muted">{t("sessions.subtitle")}</p>
            </div>
          </div>
          <Button disabled={!currentSessionId || activeSessions.length < 2} isLoading={busyId === "others"} onClick={handleRevokeOthers} size="sm" variant="secondary">
            {t("sessions.revokeOthers")}
          </Button>
        </div>

        {error ? <div className="mt-5"><Alert variant="error">{error}</Alert></div> : null}

        {isLoading ? (
          <div className="flex justify-center py-14"><LoadingSpinner className="h-7 w-7" /></div>
        ) : sessions.length === 0 ? (
          <div className="py-12 text-center text-sm text-text-muted">{t("sessions.empty")}</div>
        ) : (
          <div className="divide-y divide-ui-border">
            {sessions.map((session) => {
              const device = describeDevice(session.deviceType, t);
              const DeviceIcon = device.mobile ? Smartphone : Laptop;
              const isCurrent = session.sessionId === currentSessionId;
              return (
                <div className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center" key={session.sessionId}>
                  <div className="flex min-w-0 flex-1 gap-3">
                    <div className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-surface-subtle">
                      <DeviceIcon className="h-5 w-5 text-text-secondary" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-text-primary">{device.label}</p>
                        {isCurrent ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700"><ShieldCheck className="h-3 w-3" />{t("sessions.thisDevice")}</span> : null}
                        {!session.isActive ? <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-xs text-text-muted">{t("sessions.expired")}</span> : null}
                      </div>
                      <p className="mt-1 text-sm text-text-muted">{t("sessions.ip", { ip: session.ipAddress || t("sessions.ipUnknown") })}</p>
                      <p className="mt-0.5 text-xs text-text-muted">{t("sessions.signedInAt", { date: formatDate(session.signedInAt) })}</p>
                    </div>
                  </div>
                  {session.isActive ? (
                    <Button isLoading={busyId === session.sessionId} onClick={() => handleRevoke(session)} size="sm" variant="secondary">
                      {t("sessions.signOut")}
                    </Button>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}

        <div className="flex justify-end border-t border-ui-border pt-5">
          <Button disabled={isLoading} onClick={load} size="sm" variant="ghost"><RefreshCw className="h-4 w-4" />{t("sessions.refresh")}</Button>
        </div>
      </div>
    </div>
  );
}
