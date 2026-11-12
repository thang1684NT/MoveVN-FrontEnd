import OperationsFilterField from "@/components/operations/OperationsFilterField";
import OperationsField from "@/components/operations/OperationsField";
import OperationsHero from "@/components/operations/OperationsHero";
import { AlertCircle, CheckCircle2, Megaphone, Send, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import Button from "@/components/common/Button";
import FormDropdown from "@/components/common/FormDropdown";
import { broadcastNotification, type BroadcastNotificationRequest } from "@/features/notifications/broadcastService";
import { getEmailAccountOptions } from "@/features/emailAccounts/services/emailAccountService";
import type { EmailAccountOption } from "@/features/emailAccounts/types";
import { getApiErrorMessage } from "@/services/apiClient";
import BroadcastLogPanel from "@/features/notifications/BroadcastLogPanel";
import { useAuthStore } from "@/features/auth/hooks/useAuth";

const CHANNEL_OPTIONS = [
  { value: "InApp", labelKey: "broadcast.channels.inApp" },
  { value: "Email", labelKey: "broadcast.channels.email" },
  { value: "Both", labelKey: "broadcast.channels.both" },
];

const TARGET_OPTIONS = [
  { value: "All", labelKey: "broadcast.targets.all" },
  { value: "ByRole", labelKey: "broadcast.targets.byRole" },
  { value: "ByUser", labelKey: "broadcast.targets.byUser" },
];

const ROLE_OPTIONS = [
  { value: "Customer", labelKey: "broadcast.roleOptions.customer" },
  { value: "Owner", labelKey: "broadcast.roleOptions.owner" },
  { value: "Staff", labelKey: "broadcast.roleOptions.staff" },
  { value: "Admin", labelKey: "broadcast.roleOptions.admin" },
];

const defaultForm: BroadcastNotificationRequest = {
  title: "",
  body: "",
  channel: "InApp",
  emailAccountId: null,
  targetType: "All",
  targetRoles: [],
  targetUserIds: [],
};

interface ResultState {
  totalTargeted: number;
  successCount: number;
  failedCount: number;
  emailQueuedCount: number;
  fromEmail: string | null;
  errors: string[];
}

export default function AdminBroadcastNotificationPage() {
  const { t } = useTranslation("admin");
  const [form, setForm] = useState<BroadcastNotificationRequest>(defaultForm);
  const [userIdsInput, setUserIdsInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ResultState | null>(null);
  const [logRefreshKey, setLogRefreshKey] = useState(0);
  const [emailAccounts, setEmailAccounts] = useState<EmailAccountOption[]>([]);
  const user = useAuthStore((state) => state.user);

  const sendsEmail = form.channel === "Email" || form.channel === "Both";
  const selectedAccount = emailAccounts.find((account) => account.id === form.emailAccountId) ?? null;

  useEffect(() => {
    let cancelled = false;
    void getEmailAccountOptions()
      .then((options) => {
        if (!cancelled) setEmailAccounts(options);
      })
      .catch(() => {
        if (!cancelled) setEmailAccounts([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function quotaText(account: EmailAccountOption) {
    if (account.dailyQuota <= 0) return t("broadcast.quotaUnlimited");
    return t("broadcast.quotaRemaining", { remaining: account.remainingQuota, quota: account.dailyQuota });
  }

  function handleRoleToggle(role: string) {
    setForm((prev) => ({
      ...prev,
      targetRoles: prev.targetRoles.includes(role)
        ? prev.targetRoles.filter((r) => r !== role)
        : [...prev.targetRoles, role],
    }));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setResult(null);

    // Parse userId input
    const parsedIds = userIdsInput
      .split(/[\s,;]+/)
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n > 0);

    const payload: BroadcastNotificationRequest = {
      ...form,
      emailAccountId: sendsEmail ? form.emailAccountId ?? null : null,
      targetUserIds: form.targetType === "ByUser" ? parsedIds : [],
      targetRoles: form.targetType === "ByRole" ? form.targetRoles : [],
    };

    if (!payload.title.trim() || !payload.body.trim()) {
      setError(t("broadcast.errors.titleBodyRequired"));
      return;
    }

    if (sendsEmail && payload.emailAccountId === null) {
      setError(t("broadcast.errors.emailAccountRequired"));
      return;
    }

    if (payload.targetType === "ByRole" && payload.targetRoles.length === 0) {
      setError(t("broadcast.errors.roleRequired"));
      return;
    }

    if (payload.targetType === "ByUser" && payload.targetUserIds.length === 0) {
      setError(t("broadcast.errors.userIdRequired"));
      return;
    }

    setIsLoading(true);
    try {
      const res = await broadcastNotification(payload);
      setResult({ ...res, fromEmail: selectedAccount?.fromEmail ?? null });
      setLogRefreshKey((value) => value + 1);
      if (res.successCount > 0) {
        setForm(defaultForm);
        setUserIdsInput("");
      }
    } catch (err) {
      setError(getApiErrorMessage(err, t("broadcast.errors.sendFailed")));
    } finally {
      setIsLoading(false);
    }
  }

  const channelLabel = CHANNEL_OPTIONS.find((o) => o.value === form.channel)?.labelKey ?? form.channel;
  const targetLabel = TARGET_OPTIONS.find((o) => o.value === form.targetType)?.labelKey ?? form.targetType;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      {/* Header */}
      <OperationsHero>
<div className="min-w-0">

        <h1 className="mt-1 flex items-center gap-2 text-2xl font-bold text-text-primary">
          <Megaphone className="h-6 w-6 text-brand-600" />
          {t("broadcast.title")}
        </h1>
        <p className="mt-1 text-sm text-text-muted">
          {t("broadcast.description")}
        </p>
      </div>
      </OperationsHero>

      {/* Result banner */}
      {result ? (
        <div
          className={[
            "mb-6 rounded-xl border p-4",
            result.failedCount === 0
              ? "border-emerald-200 bg-emerald-50"
              : "border-amber-200 bg-amber-50",
          ].join(" ")}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2
              className={`h-5 w-5 ${result.failedCount === 0 ? "text-emerald-600" : "text-amber-600"}`}
            />
            <p className={`text-sm font-semibold ${result.failedCount === 0 ? "text-emerald-800" : "text-amber-800"}`}>
              {t("broadcast.result.done")}
            </p>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-3">
            <div className="rounded-lg bg-surface-card px-3 py-2 text-center shadow-sm">
              <p className="text-xl font-bold text-text-primary">{result.totalTargeted}</p>
              <p className="text-xs text-text-muted">{t("broadcast.result.totalTargeted")}</p>
            </div>
            <div className="rounded-lg bg-surface-card px-3 py-2 text-center shadow-sm">
              <p className="text-xl font-bold text-emerald-600">{result.successCount}</p>
              <p className="text-xs text-text-muted">{t("broadcast.result.success")}</p>
            </div>
            <div className="rounded-lg bg-surface-card px-3 py-2 text-center shadow-sm">
              <p className="text-xl font-bold text-red-500">{result.failedCount}</p>
              <p className="text-xs text-text-muted">{t("broadcast.result.failed")}</p>
            </div>
          </div>
          {result.errors.length > 0 && (
            <details className="mt-3">
              <summary className="cursor-pointer text-xs font-medium text-amber-700">
                {t("broadcast.result.viewErrors", { value: result.errors.length })}
              </summary>
              <ul className="mt-2 max-h-40 overflow-y-auto rounded-lg bg-surface-card p-3 text-xs text-red-600">
                {result.errors.map((e, i) => (
                  <li key={i} className="border-b border-ui-border py-1 last:border-0">
                    {e}
                  </li>
                ))}
              </ul>
            </details>
          )}
          {result.fromEmail && result.emailQueuedCount > 0 ? (
            <p className="mt-3 text-sm text-text-secondary">
              {t("broadcast.result.emailQueued", {
                count: result.emailQueuedCount,
                email: result.fromEmail,
              })}{" "}
              <Link to="/admin/notification-logs" className="font-semibold text-brand-700 underline dark:text-brand-300">
                {t("broadcast.result.viewLogs")}
              </Link>
            </p>
          ) : null}
        </div>
      ) : null}

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Error message */}
        {error ? (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </div>
        ) : null}

        {/* Nội dung thông báo */}
        <div className="ops-card rounded-xl border border-ui-border bg-surface-card p-5 shadow-sm">
          <h2 className="mb-4 text-sm font-semibold text-text-primary">{t("broadcast.contentTitle")}</h2>
          <div className="space-y-4">
            <OperationsField>
              <label htmlFor="broadcast-title" className="mb-1.5 block text-sm font-medium text-text-secondary">
                {t("broadcast.fields.title")} <span className="text-red-500">*</span>
              </label>
              <input
                id="broadcast-title"
                type="text"
                value={form.title}
                onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                maxLength={200}
                placeholder={t("broadcast.fields.titlePlaceholder")}
                className="w-full rounded-lg border border-ui-border px-3 py-2 text-sm outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
              />
            </OperationsField>
            <OperationsField>
              <label htmlFor="broadcast-body" className="mb-1.5 block text-sm font-medium text-text-secondary">
                {t("broadcast.fields.body")} <span className="text-red-500">*</span>
              </label>
              <textarea
                id="broadcast-body"
                value={form.body}
                onChange={(e) => setForm((prev) => ({ ...prev, body: e.target.value }))}
                rows={4}
                maxLength={2000}
                placeholder={t("broadcast.fields.bodyPlaceholder")}
                className="w-full resize-y rounded-lg border border-ui-border px-3 py-2 text-sm outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
              />
              <p className="mt-1 text-right text-xs text-text-muted">{form.body.length}/2000</p>
            </OperationsField>
          </div>
        </div>

        {/* Kênh gửi */}
        <div className="ops-card rounded-xl border border-ui-border bg-surface-card p-5 shadow-sm">
          <h2 className="mb-4 text-sm font-semibold text-text-primary">{t("broadcast.channelSection")}</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {CHANNEL_OPTIONS.map((opt) => (
              <label
                key={opt.value}
                className={[
                  "flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition-all",
                  form.channel === opt.value
                    ? "border-brand-400 bg-brand-50 shadow-sm"
                    : "border-ui-border hover:border-ui-border-strong",
                ].join(" ")}
              >
                <input
                  type="radio"
                  name="channel"
                  value={opt.value}
                  checked={form.channel === opt.value}
                  onChange={() => setForm((prev) => ({ ...prev, channel: opt.value }))}
                  className="accent-brand-600"
                />
                <span className="text-sm font-medium text-text-secondary">{t(opt.labelKey)}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Mail gửi */}
        {sendsEmail ? (
          <div className="ops-card rounded-xl border border-ui-border bg-surface-card p-5 shadow-sm">
            <h2 className="mb-4 text-sm font-semibold text-text-primary">
              {t("broadcast.emailAccountLabel")} <span className="text-red-500">*</span>
            </h2>
            {emailAccounts.length === 0 ? (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{t("broadcast.noActiveEmailAccounts")}</span>
                <Link to="/admin/email-accounts" className="font-semibold underline">
                  {t("broadcast.addEmailAccount")}
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                <FormDropdown
                  value={form.emailAccountId ? String(form.emailAccountId) : ""}
                  onChange={(value) =>
                    setForm((prev) => ({ ...prev, emailAccountId: value ? Number(value) : null }))
                  }
                  options={[
                    { value: "", label: t("broadcast.emailAccountPlaceholder") },
                    ...emailAccounts.map((account) => ({
                      value: String(account.id),
                      label: `${account.displayName} <${account.fromEmail}> · ${quotaText(account)}`,
                    })),
                  ]}
                />
                {selectedAccount ? (
                  <p className="text-sm text-text-secondary">
                    {t("broadcast.emailAccountHint")}{" "}
                    <span className="font-semibold text-brand-700 dark:text-brand-300">
                      {selectedAccount.displayName} &lt;{selectedAccount.fromEmail}&gt;
                    </span>
                  </p>
                ) : null}
              </div>
            )}
          </div>
        ) : null}

        {/* Đối tượng nhận */}
        <div className="ops-card rounded-xl border border-ui-border bg-surface-card p-5 shadow-sm">
          <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-text-primary">
            <Users className="h-4 w-4 text-text-muted" />
            {t("broadcast.targetSection")}
          </h2>
          <div className="space-y-3">
            {TARGET_OPTIONS.map((opt) => (
              <label
                key={opt.value}
                className={[
                  "flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition-all",
                  form.targetType === opt.value
                    ? "border-brand-400 bg-brand-50 shadow-sm"
                    : "border-ui-border hover:border-ui-border-strong",
                ].join(" ")}
              >
                <input
                  type="radio"
                  name="targetType"
                  value={opt.value}
                  checked={form.targetType === opt.value}
                  onChange={() =>
                    setForm((prev) => ({ ...prev, targetType: opt.value, targetRoles: [], targetUserIds: [] }))
                  }
                  className="accent-brand-600"
                />
                <span className="text-sm font-medium text-text-secondary">{t(opt.labelKey)}</span>
              </label>
            ))}
          </div>

          {/* ByRole: chọn role */}
          {form.targetType === "ByRole" && (
            <div className="mt-4 rounded-lg border border-dashed border-brand-300 bg-brand-50/50 p-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-brand-700">{t("broadcast.chooseRoles")}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {ROLE_OPTIONS.map((role) => (
                  <label
                    key={role.value}
                    className={[
                      "flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 transition-all",
                      form.targetRoles.includes(role.value)
                        ? "border-brand-400 bg-surface-card shadow-sm"
                        : "border-ui-border bg-surface-card hover:border-ui-border-strong",
                    ].join(" ")}
                  >
                    <input
                      type="checkbox"
                      checked={form.targetRoles.includes(role.value)}
                      onChange={() => handleRoleToggle(role.value)}
                      className="accent-brand-600"
                    />
                    <span className="text-sm text-text-secondary">{t(role.labelKey)}</span>
                  </label>
                ))}
              </div>
              {form.targetRoles.length > 0 && (
                <p className="mt-2 text-xs text-brand-700">
                  {t("broadcast.selectedRoles", { roles: form.targetRoles.join(", ") })}
                </p>
              )}
            </div>
          )}

          {/* ByUser: nhập userId */}
          {form.targetType === "ByUser" && (
            <div className="mt-4 rounded-lg border border-dashed border-brand-300 bg-brand-50/50 p-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-brand-700">{t("broadcast.userIdsLabel")}</p>
              <OperationsFilterField label={t("broadcast.userIdsHint")}><textarea
                id="broadcast-user-ids"
                value={userIdsInput}
                onChange={(e) => setUserIdsInput(e.target.value)}
                rows={3}
                placeholder={t("broadcast.userIdsHint")}
                className="w-full resize-y rounded-lg border border-ui-border bg-surface-card px-3 py-2 text-sm outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
              /></OperationsFilterField>
              <p className="mt-1 text-xs text-text-muted">
                {t("broadcast.validIds", {
                  value: userIdsInput.split(/[\s,;]+/).filter((s) => /^\d+$/.test(s.trim())).length,
                })}
              </p>
            </div>
          )}
        </div>

        {/* Summary + submit */}
        <div className="rounded-xl border border-ui-border bg-surface-base p-4">
          <p className="text-sm text-text-secondary">
            <span className="font-semibold">{t("broadcast.summaryLabel")}</span> {t("broadcast.summaryVia")}{" "}
            <span className="font-semibold text-brand-700">{t(channelLabel)}</span> {t("broadcast.summaryTarget")}{" "}
            <span className="font-semibold text-brand-700">{t(targetLabel)}</span>.
          </p>
        </div>

        <div className="flex justify-end">
          <Button type="submit" isLoading={isLoading} disabled={isLoading}>
            <Send className="h-4 w-4" />
            {t("broadcast.send")}
          </Button>
        </div>
      </form>
      {user?.roles.includes("Admin") ? <BroadcastLogPanel refreshKey={logRefreshKey} /> : null}
    </div>
  );
}
