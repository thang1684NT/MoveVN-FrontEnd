import OperationsField from "@/components/operations/OperationsField";
import OperationsHero from "@/components/operations/OperationsHero";
import {
  AlertCircle,
  ArrowRight,
  Bell,
  Check,
  CheckCircle2,
  Globe2,
  Layers,
  Mail,
  Megaphone,
  PenLine,
  Send,
  UserPlus,
  UserRoundSearch,
  Users,
  UsersRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import Button from "@/components/common/Button";
import FormDropdown from "@/components/common/FormDropdown";
import UserAvatar from "@/components/common/UserAvatar";
import { broadcastNotification, type BroadcastNotificationRequest } from "@/features/notifications/broadcastService";
import { getEmailAccountOptions } from "@/features/emailAccounts/services/emailAccountService";
import type { EmailAccountOption } from "@/features/emailAccounts/types";
import { getApiErrorMessage } from "@/services/apiClient";
import BroadcastLogPanel from "@/features/notifications/BroadcastLogPanel";
import UserPickerModal from "@/features/notifications/UserPickerModal";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import type { AdminUserListItem } from "@/features/admin/types";

const CHANNEL_OPTIONS: { value: string; labelKey: string; descKey: string; icon: LucideIcon }[] = [
  { value: "InApp", labelKey: "broadcast.channels.inApp", descKey: "broadcast.channelDescriptions.inApp", icon: Bell },
  { value: "Email", labelKey: "broadcast.channels.email", descKey: "broadcast.channelDescriptions.email", icon: Mail },
  { value: "Both", labelKey: "broadcast.channels.both", descKey: "broadcast.channelDescriptions.both", icon: Layers },
];

const TARGET_OPTIONS: { value: string; labelKey: string; descKey: string; icon: LucideIcon }[] = [
  { value: "All", labelKey: "broadcast.targets.all", descKey: "broadcast.targetDescriptions.all", icon: Globe2 },
  { value: "ByRole", labelKey: "broadcast.targets.byRole", descKey: "broadcast.targetDescriptions.byRole", icon: UsersRound },
  { value: "ByUser", labelKey: "broadcast.targets.byUser", descKey: "broadcast.targetDescriptions.byUser", icon: UserRoundSearch },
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
  inAppCreatedCount: number;
  emailSkippedCount: number;
  skippedCount: number;
  fromEmail: string | null;
  errors: string[];
}

const tileBase =
  "group relative flex cursor-pointer flex-col gap-3 rounded-xl border p-3.5 text-left transition-all focus-within:ring-2 focus-within:ring-brand-300";
const tileActive =
  "border-brand-500 bg-brand-50/70 shadow-sm ring-1 ring-brand-300/60 dark:bg-surface-elevated dark:ring-brand-700/60";
const tileIdle = "border-ui-border bg-surface-card hover:border-brand-200 hover:bg-surface-base";

function FormSection({
  step,
  icon: Icon,
  title,
  hint,
  children,
}: {
  step: number;
  icon: LucideIcon;
  title: string;
  hint: string;
  children: ReactNode;
}) {
  const { t } = useTranslation("admin");
  return (
    <section className="rounded-2xl border border-ui-border bg-surface-card p-4 shadow-sm sm:p-5">
      <header className="mb-4 flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-brand-600 dark:text-brand-300">
            {t("broadcast.stepLabel", { step })}
          </p>
          <h2 className="mt-0.5 text-sm font-semibold text-text-primary">{title}</h2>
          <p className="mt-0.5 text-xs text-text-muted">{hint}</p>
        </div>
      </header>
      {children}
    </section>
  );
}

export default function AdminBroadcastNotificationPage() {
  const { t } = useTranslation("admin");
  const [form, setForm] = useState<BroadcastNotificationRequest>(defaultForm);
  const [selectedUsers, setSelectedUsers] = useState<AdminUserListItem[]>([]);
  const [userPickerOpen, setUserPickerOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ResultState | null>(null);
  const [logRefreshKey, setLogRefreshKey] = useState(0);
  const [emailAccounts, setEmailAccounts] = useState<EmailAccountOption[]>([]);
  const user = useAuthStore((state) => state.user);

  const sendsEmail = form.channel === "Email" || form.channel === "Both";
  const selectedAccount = emailAccounts.find((account) => account.id === form.emailAccountId) ?? null;
  const isStaff = Boolean(user?.roles.includes("Staff")) && !user?.roles.includes("Admin");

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

  function changeTargetType(targetType: string) {
    setForm((prev) => ({ ...prev, targetType, targetRoles: [], targetUserIds: [] }));
    setSelectedUsers([]);
  }

  function handleRoleToggle(role: string) {
    setForm((prev) => ({
      ...prev,
      targetRoles: prev.targetRoles.includes(role)
        ? prev.targetRoles.filter((r) => r !== role)
        : [...prev.targetRoles, role],
    }));
  }

  function removeSelectedUser(userId: number) {
    setSelectedUsers((prev) => prev.filter((u) => u.userId !== userId));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setResult(null);

    const payload: BroadcastNotificationRequest = {
      ...form,
      emailAccountId: sendsEmail ? form.emailAccountId ?? null : null,
      targetUserIds: form.targetType === "ByUser" ? selectedUsers.map((u) => u.userId) : [],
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
      setError(t("broadcast.errors.userRequired"));
      return;
    }

    setIsLoading(true);
    try {
      const res = await broadcastNotification(payload);
      setResult({ ...res, fromEmail: selectedAccount?.fromEmail ?? null });
      setLogRefreshKey((value) => value + 1);
      if (res.successCount > 0) {
        setForm(defaultForm);
        setSelectedUsers([]);
      }
    } catch (err) {
      setError(getApiErrorMessage(err, t("broadcast.errors.sendFailed")));
    } finally {
      setIsLoading(false);
    }
  }

  const channelOption = CHANNEL_OPTIONS.find((o) => o.value === form.channel) ?? CHANNEL_OPTIONS[0];
  const targetOption = TARGET_OPTIONS.find((o) => o.value === form.targetType) ?? TARGET_OPTIONS[0];

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4">
      <OperationsHero>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="mt-1 flex items-center gap-2 text-2xl font-bold text-text-primary">
              <Megaphone className="h-6 w-6 text-brand-600" />
              {t("broadcast.title")}
            </h1>
            <p className="mt-1 text-sm text-text-muted">{t("broadcast.description")}</p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-ui-border bg-surface-card px-2.5 py-1 text-[11px] font-medium text-text-secondary shadow-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            {t(channelOption.labelKey)}
          </span>
        </div>
      </OperationsHero>

      {result ? (
        <div
          className={[
            "rounded-2xl border p-3.5 shadow-sm",
            result.failedCount === 0 ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50",
          ].join(" ")}
        >
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="flex items-center gap-2.5">
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-full ${
                  result.failedCount === 0 ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
              </span>
              <p className={`text-sm font-semibold ${result.failedCount === 0 ? "text-emerald-800" : "text-amber-800"}`}>
                {t("broadcast.result.done")}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full bg-surface-card px-2.5 py-1 text-text-secondary shadow-sm">
                {t("broadcast.result.totalTargeted")}: <strong className="text-text-primary">{result.totalTargeted}</strong>
              </span>
              <span className="rounded-full bg-surface-card px-2.5 py-1 text-text-secondary shadow-sm">
                {t("broadcast.result.success")}: <strong className="text-emerald-600">{result.successCount}</strong>
              </span>
              <span className="rounded-full bg-surface-card px-2.5 py-1 text-text-secondary shadow-sm">
                {t("broadcast.result.failed")}: <strong className="text-red-500">{result.failedCount}</strong>
              </span>
              <span>{t("broadcast.result.skipped")}: <strong>{result.skippedCount}</strong></span>
              <span>{t("broadcast.result.inAppCreated")}: <strong>{result.inAppCreatedCount}</strong></span>
              <span>{t("broadcast.result.emailSkipped")}: <strong>{result.emailSkippedCount}</strong></span>
              <span>{t("broadcast.result.queuedCount")}: <strong>{result.emailQueuedCount}</strong></span>
            </div>
          </div>
          {result.errors.length > 0 && (
            <details className="mt-2.5">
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
            <p className="mt-2 text-xs text-text-secondary">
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

      <form onSubmit={handleSubmit} className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          {error ? (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </div>
          ) : null}

          <FormSection step={1} icon={PenLine} title={t("broadcast.contentTitle")} hint={t("broadcast.contentHint")}>
            <div className="space-y-3.5">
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
                <div className="relative">
                  <textarea
                    id="broadcast-body"
                    value={form.body}
                    onChange={(e) => setForm((prev) => ({ ...prev, body: e.target.value }))}
                    rows={4}
                    maxLength={2000}
                    placeholder={t("broadcast.fields.bodyPlaceholder")}
                    className="w-full resize-y rounded-lg border border-ui-border px-3 pb-5 pt-2 text-sm outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
                  />
                  <span className="pointer-events-none absolute bottom-2 right-2.5 rounded bg-surface-base px-1.5 py-0.5 text-[10px] tabular-nums text-text-muted">
                    {form.body.length}/2000
                  </span>
                </div>
              </OperationsField>
            </div>
          </FormSection>

          <FormSection step={2} icon={Send} title={t("broadcast.channelSection")} hint={t("broadcast.channelHint")}>
            <div className="grid gap-2 sm:grid-cols-3">
              {CHANNEL_OPTIONS.map((opt) => {
                const active = form.channel === opt.value;
                const Icon = opt.icon;
                return (
                  <label key={opt.value} className={`${tileBase} ${active ? tileActive : tileIdle}`}>
                    <input
                      type="radio"
                      name="channel"
                      value={opt.value}
                      checked={active}
                      onChange={() => setForm((prev) => ({ ...prev, channel: opt.value }))}
                      className="sr-only"
                    />
                    <span className="flex items-center justify-between">
                      <span
                        className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
                          active
                            ? "bg-brand-600 text-white shadow-sm"
                            : "bg-surface-base text-text-muted group-hover:text-brand-600"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded-full border transition-colors ${
                          active ? "border-brand-600 bg-brand-600 text-white" : "border-ui-border-strong bg-surface-card"
                        }`}
                      >
                        {active ? <Check className="h-2.5 w-2.5" /> : null}
                      </span>
                    </span>
                    <span>
                      <span className="block text-sm font-semibold text-text-primary">{t(opt.labelKey)}</span>
                      <span className="mt-0.5 block text-[11px] leading-relaxed text-text-muted">{t(opt.descKey)}</span>
                    </span>
                  </label>
                );
              })}
            </div>

            {sendsEmail ? (
              <div className="mt-3 rounded-xl border border-dashed border-brand-300 bg-brand-50/50 p-3 dark:border-brand-700/60">
                <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-brand-700 dark:text-brand-300">
                  <Mail className="h-3.5 w-3.5" />
                  {t("broadcast.emailAccountLabel")} <span className="text-red-500">*</span>
                </p>
                {emailAccounts.length === 0 ? (
                  <div className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{t("broadcast.noActiveEmailAccounts")}</span>
                    <Link to="/admin/email-accounts" className="font-semibold underline">
                      {t("broadcast.addEmailAccount")}
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-2">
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
                      <p className="text-xs text-text-secondary">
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
          </FormSection>

          <FormSection step={3} icon={Users} title={t("broadcast.targetSection")} hint={t("broadcast.targetHint")}>
            <div className="grid gap-2 sm:grid-cols-3">
              {TARGET_OPTIONS.map((opt) => {
                const active = form.targetType === opt.value;
                const Icon = opt.icon;
                return (
                  <label key={opt.value} className={`${tileBase} ${active ? tileActive : tileIdle}`}>
                    <input
                      type="radio"
                      name="targetType"
                      value={opt.value}
                      checked={active}
                      onChange={() => changeTargetType(opt.value)}
                      className="sr-only"
                    />
                    <span className="flex items-center justify-between">
                      <span
                        className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
                          active
                            ? "bg-brand-600 text-white shadow-sm"
                            : "bg-surface-base text-text-muted group-hover:text-brand-600"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded-full border transition-colors ${
                          active ? "border-brand-600 bg-brand-600 text-white" : "border-ui-border-strong bg-surface-card"
                        }`}
                      >
                        {active ? <Check className="h-2.5 w-2.5" /> : null}
                      </span>
                    </span>
                    <span>
                      <span className="block text-sm font-semibold text-text-primary">{t(opt.labelKey)}</span>
                      <span className="mt-0.5 block text-[11px] leading-relaxed text-text-muted">{t(opt.descKey)}</span>
                    </span>
                  </label>
                );
              })}
            </div>

            {form.targetType === "ByRole" && (
              <div className="mt-3 rounded-xl border border-dashed border-brand-300 bg-brand-50/50 p-3 dark:border-brand-700/60">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-brand-700 dark:text-brand-300">
                  {t("broadcast.chooseRoles")}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {ROLE_OPTIONS.map((role) => {
                    const active = form.targetRoles.includes(role.value);
                    return (
                      <button
                        key={role.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleRoleToggle(role.value)}
                        className={[
                          "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all",
                          active
                            ? "border-brand-600 bg-brand-600 text-white shadow-sm"
                            : "border-ui-border bg-surface-card text-text-secondary hover:border-brand-300 hover:text-brand-700",
                        ].join(" ")}
                      >
                        {active ? <Check className="h-3 w-3" /> : null}
                        {t(role.labelKey)}
                      </button>
                    );
                  })}
                </div>
                {form.targetRoles.length > 0 && (
                  <p className="mt-2.5 text-xs text-brand-700 dark:text-brand-300">
                    {t("broadcast.selectedRoles", {
                      roles: form.targetRoles
                        .map((role) => t(ROLE_OPTIONS.find((o) => o.value === role)?.labelKey ?? role))
                        .join(", "),
                    })}
                  </p>
                )}
              </div>
            )}

            {form.targetType === "ByUser" && (
              <div className="mt-3">
                {selectedUsers.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => setUserPickerOpen(true)}
                    className="flex w-full flex-col items-center gap-1.5 rounded-xl border border-dashed border-brand-300 bg-brand-50/40 px-4 py-7 text-center transition hover:border-brand-400 hover:bg-brand-50/80 dark:border-brand-700/60 dark:bg-surface-elevated/40"
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-600 text-white shadow-sm">
                      <UserPlus className="h-4 w-4" />
                    </span>
                    <span className="mt-1 text-sm font-semibold text-brand-700 dark:text-brand-300">
                      {t("broadcast.userPicker.choose")}
                    </span>
                    <span className="text-xs text-text-muted">{t("broadcast.userPicker.hint")}</span>
                  </button>
                ) : (
                  <div className="rounded-xl border border-dashed border-brand-300 bg-brand-50/40 p-3 dark:border-brand-700/60 dark:bg-surface-elevated/40">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-brand-700 dark:text-brand-300">
                        {t("broadcast.userPicker.pickedTitle")}
                        <span className="rounded-full bg-brand-600 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-white">
                          {selectedUsers.length}
                        </span>
                      </p>
                      <Button type="button" size="sm" variant="secondary" onClick={() => setUserPickerOpen(true)}>
                        <UserPlus className="h-3.5 w-3.5" />
                        {t("broadcast.userPicker.change")}
                      </Button>
                    </div>
                    <div className="grid gap-1.5 sm:grid-cols-2">
                      {selectedUsers.map((picked) => (
                        <div
                          key={picked.userId}
                          className="flex items-center gap-2 rounded-lg border border-ui-border bg-surface-card px-2 py-1.5"
                        >
                          <UserAvatar
                            fullName={picked.fullName}
                            avatarUrl={picked.avatarUrl}
                            className="h-7 w-7 text-[11px]"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-medium text-text-primary">{picked.fullName}</p>
                            <p className="truncate text-[11px] text-text-muted">{picked.email}</p>
                          </div>
                          <button
                            type="button"
                            aria-label={t("broadcast.userPicker.remove")}
                            onClick={() => removeSelectedUser(picked.userId)}
                            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-red-50 hover:text-red-600"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </FormSection>
        </div>

        <aside className="xl:sticky xl:top-4">
          <div className="rounded-2xl border border-ui-border bg-surface-card p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-text-primary">{t("broadcast.summaryTitle")}</h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-700 dark:bg-surface-elevated dark:text-brand-300">
                {t(targetOption.labelKey)}
              </span>
            </div>

            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-text-muted">
              {t("broadcast.preview.title")}
            </p>
            <div className="rounded-xl border border-ui-border bg-surface-base p-3">
              <div className="flex items-start gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white">
                  <Megaphone className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p
                    className={`truncate text-sm font-semibold ${
                      form.title.trim() ? "text-text-primary" : "text-text-muted"
                    }`}
                  >
                    {form.title.trim() || t("broadcast.preview.placeholderTitle")}
                  </p>
                  <p
                    className={`mt-0.5 line-clamp-3 whitespace-pre-line text-xs leading-relaxed ${
                      form.body.trim() ? "text-text-secondary" : "text-text-muted"
                    }`}
                  >
                    {form.body.trim() || t("broadcast.preview.placeholderBody")}
                  </p>
                  <p className="mt-1 text-[11px] text-text-muted">MoveVN · {t("broadcast.preview.now")}</p>
                </div>
              </div>
            </div>

            <dl className="mt-3 space-y-2 border-t border-ui-border pt-3 text-xs">
              <div className="flex items-start justify-between gap-3">
                <dt className="text-text-muted">{t("broadcast.summaryChannel")}</dt>
                <dd className="text-right font-semibold text-text-primary">{t(channelOption.labelKey)}</dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-text-muted">{t("broadcast.summaryRecipients")}</dt>
                <dd className="text-right font-semibold text-text-primary">
                  {form.targetType === "All"
                    ? t("broadcast.summaryAllRecipients")
                    : form.targetType === "ByRole"
                      ? form.targetRoles.length > 0
                        ? form.targetRoles
                            .map((role) => t(ROLE_OPTIONS.find((o) => o.value === role)?.labelKey ?? role))
                            .join(", ")
                        : t("broadcast.summaryNoRoles")
                      : t("broadcast.userPicker.selected", { count: selectedUsers.length })}
                </dd>
              </div>
              {sendsEmail ? (
                <div className="flex items-start justify-between gap-3">
                  <dt className="shrink-0 text-text-muted">{t("broadcast.emailAccountLabel")}</dt>
                  <dd
                    className="min-w-0 truncate text-right font-semibold text-text-primary"
                    title={selectedAccount?.fromEmail ?? undefined}
                  >
                    {selectedAccount ? selectedAccount.fromEmail : t("broadcast.emailAccountPlaceholder")}
                  </dd>
                </div>
              ) : null}
            </dl>

            <Button type="submit" isLoading={isLoading} disabled={isLoading} className="mt-4 w-full">
              <Send className="h-4 w-4" />
              {t("broadcast.send")}
            </Button>
            <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed text-text-muted">
              <ArrowRight className="mt-0.5 h-3 w-3 shrink-0" />
              {t("broadcast.sendHint")}
            </p>
          </div>
        </aside>
      </form>

      <UserPickerModal
        isOpen={userPickerOpen}
        isStaff={isStaff}
        selected={selectedUsers}
        onClose={() => setUserPickerOpen(false)}
        onConfirm={(users) => {
          setSelectedUsers(users);
          setUserPickerOpen(false);
        }}
      />

      {user?.roles.includes("Admin") ? <BroadcastLogPanel refreshKey={logRefreshKey} /> : null}
    </div>
  );
}
