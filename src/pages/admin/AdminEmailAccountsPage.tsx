import OperationsFilterField from "@/components/operations/OperationsFilterField";
import OperationsField from "@/components/operations/OperationsField";
import OperationsHero from "@/components/operations/OperationsHero";
import { AlertCircle, AtSign, CheckCircle2, Pencil, Plus, RefreshCw, Search, Send, Trash2, Workflow } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import ActiveToggle from "@/components/common/ActiveToggle";
import Alert from "@/components/common/Alert";
import Button from "@/components/common/Button";
import FormDropdown from "@/components/common/FormDropdown";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Modal from "@/components/common/Modal";
import Pagination from "@/components/common/Pagination";
import {
  createEmailAccount,
  deleteEmailAccount,
  getEmailAccounts,
  getEmailAccountOptions,
  getEmailRouting,
  setEmailAccountStatus,
  testEmailAccount,
  updateEmailAccount,
  updateEmailRouting,
} from "@/features/emailAccounts/services/emailAccountService";
import type {
  EmailAccountOption,
  EmailAccountRequest,
  EmailAccountResponse,
  EmailRoutingRule,
} from "@/features/emailAccounts/types";
import { getApiErrorMessage } from "@/services/apiClient";

type Tab = "accounts" | "routing";

const PAGE_SIZE = 10;

const emptyForm: EmailAccountRequest = {
  code: "",
  displayName: "",
  fromEmail: "",
  fromName: "MoveVN",
  replyToEmail: null,
  smtpHost: "",
  smtpPort: 587,
  enableSsl: true,
  smtpUsername: null,
  smtpPassword: null,
  dailyQuota: 500,
  isActive: true,
};

type RoutingDraft = Record<string, { primary: string; fallback: string }>;

export default function AdminEmailAccountsPage() {
  const { t } = useTranslation("admin");
  const [tab, setTab] = useState<Tab>("accounts");
  const [items, setItems] = useState<EmailAccountResponse[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [page, setPage] = useState(1);
  const [keywordDraft, setKeywordDraft] = useState("");
  const [keyword, setKeyword] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [options, setOptions] = useState<EmailAccountOption[]>([]);
  const [routing, setRouting] = useState<EmailRoutingRule[]>([]);
  const [routingDraft, setRoutingDraft] = useState<RoutingDraft>({});
  const [isRoutingLoading, setIsRoutingLoading] = useState(false);
  const [savingType, setSavingType] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<EmailAccountResponse | null>(null);
  const [form, setForm] = useState<EmailAccountRequest>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [testingAccount, setTestingAccount] = useState<EmailAccountResponse | null>(null);
  const [testEmail, setTestEmail] = useState("");
  const [testError, setTestError] = useState<string | null>(null);
  const [isTesting, setIsTesting] = useState(false);

  const [deletingAccount, setDeletingAccount] = useState<EmailAccountResponse | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const accountOptions = useMemo(
    () => options.map((option) => ({ value: String(option.id), label: `${option.displayName} · ${option.fromEmail}` })),
    [options],
  );

  const loadAccounts = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await getEmailAccounts({
        keyword: keyword || undefined,
        isActive: statusFilter === "" ? undefined : statusFilter === "true",
        page,
        pageSize: PAGE_SIZE,
      });
      setItems(result.items);
      setTotalCount(result.totalCount);
      setTotalPages(result.totalPages);
    } catch (err) {
      setError(getApiErrorMessage(err, t("emailAccounts.errors.loadFailed")));
      setItems([]);
      setTotalCount(0);
      setTotalPages(0);
    } finally {
      setIsLoading(false);
    }
  }, [keyword, page, statusFilter, t]);

  const loadOptions = useCallback(async () => {
    try {
      setOptions(await getEmailAccountOptions());
    } catch {
      setOptions([]);
    }
  }, []);

  const loadRouting = useCallback(async () => {
    setIsRoutingLoading(true);
    setError(null);
    try {
      const result = await getEmailRouting();
      setRouting(result);
      setRoutingDraft(
        Object.fromEntries(
          result.map((rule) => [
            rule.emailType,
            {
              primary: rule.primaryEmailAccountId ? String(rule.primaryEmailAccountId) : "",
              fallback: rule.fallbackEmailAccountId ? String(rule.fallbackEmailAccountId) : "",
            },
          ]),
        ),
      );
    } catch (err) {
      setError(getApiErrorMessage(err, t("emailAccounts.errors.loadFailed")));
    } finally {
      setIsRoutingLoading(false);
    }
  }, [t]);

  useEffect(() => {
    if (tab === "accounts") void loadAccounts();
  }, [loadAccounts, tab]);

  useEffect(() => {
    void loadOptions();
  }, [loadOptions]);

  useEffect(() => {
    if (tab === "routing") void loadRouting();
  }, [loadRouting, tab]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(account: EmailAccountResponse) {
    setEditing(account);
    setForm({
      code: account.code,
      displayName: account.displayName,
      fromEmail: account.fromEmail,
      fromName: account.fromName,
      replyToEmail: account.replyToEmail,
      smtpHost: account.smtpHost,
      smtpPort: account.smtpPort,
      enableSsl: account.enableSsl,
      smtpUsername: account.smtpUsername,
      smtpPassword: null,
      dailyQuota: account.dailyQuota,
      isActive: account.isActive,
    });
    setFormError(null);
    setFormOpen(true);
  }

  async function submitForm(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (!form.code.trim() || !form.displayName.trim() || !form.fromEmail.trim() || !form.smtpHost.trim()) {
      setFormError(t("emailAccounts.errors.required"));
      return;
    }

    setIsSaving(true);
    try {
      const payload: EmailAccountRequest = {
        ...form,
        replyToEmail: form.replyToEmail?.trim() || null,
        smtpUsername: form.smtpUsername?.trim() || null,
        smtpPassword: form.smtpPassword?.trim() || null,
      };
      if (editing) {
        await updateEmailAccount(editing.id, payload);
        setNotice(t("emailAccounts.notices.updated"));
      } else {
        await createEmailAccount(payload);
        setNotice(t("emailAccounts.notices.created"));
      }
      setFormOpen(false);
      await Promise.all([loadAccounts(), loadOptions()]);
    } catch (err) {
      setFormError(getApiErrorMessage(err, t("emailAccounts.errors.saveFailed")));
    } finally {
      setIsSaving(false);
    }
  }

  async function toggleStatus(account: EmailAccountResponse) {
    try {
      await setEmailAccountStatus(account.id, !account.isActive);
      setNotice(t("emailAccounts.notices.statusUpdated"));
      await Promise.all([loadAccounts(), loadOptions()]);
    } catch (err) {
      setError(getApiErrorMessage(err, t("emailAccounts.errors.saveFailed")));
    }
  }

  async function submitTest(event: React.FormEvent) {
    event.preventDefault();
    if (!testingAccount) return;
    setTestError(null);
    if (!testEmail.trim()) {
      setTestError(t("emailAccounts.errors.testEmailRequired"));
      return;
    }
    setIsTesting(true);
    try {
      await testEmailAccount(testingAccount.id, testEmail.trim());
      setNotice(t("emailAccounts.notices.testSent", { email: testEmail.trim() }));
      setTestingAccount(null);
      setTestEmail("");
      await loadAccounts();
    } catch (err) {
      setTestError(getApiErrorMessage(err, t("emailAccounts.errors.testFailed")));
    } finally {
      setIsTesting(false);
    }
  }

  async function confirmDelete() {
    if (!deletingAccount) return;
    setDeleteError(null);
    setIsDeleting(true);
    try {
      await deleteEmailAccount(deletingAccount.id);
      setNotice(t("emailAccounts.notices.deleted"));
      setDeletingAccount(null);
      await Promise.all([loadAccounts(), loadOptions(), loadRouting()]);
    } catch (err) {
      setDeleteError(getApiErrorMessage(err, t("emailAccounts.errors.deleteFailed")));
    } finally {
      setIsDeleting(false);
    }
  }

  async function saveRouting(emailType: string) {
    const draft = routingDraft[emailType] ?? { primary: "", fallback: "" };
    setSavingType(emailType);
    setError(null);
    try {
      const updated = await updateEmailRouting(emailType, {
        primaryEmailAccountId: draft.primary ? Number(draft.primary) : null,
        fallbackEmailAccountId: draft.fallback ? Number(draft.fallback) : null,
      });
      setRouting((prev) => prev.map((rule) => (rule.emailType === emailType ? updated : rule)));
      setNotice(t("emailAccounts.notices.routingSaved"));
      await loadOptions();
    } catch (err) {
      setError(getApiErrorMessage(err, t("emailAccounts.errors.routingFailed")));
    } finally {
      setSavingType(null);
    }
  }

  function quotaLabel(account: EmailAccountResponse) {
    if (account.dailyQuota <= 0) return t("emailAccounts.unlimited");
    return `${account.sentToday}/${account.dailyQuota}`;
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5">
      <OperationsHero>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="ops-eyebrow">{t("emailAccounts.eyebrow")}</p>
            <h1 className="mt-1 flex items-center gap-2 text-2xl font-bold text-text-primary">
              <AtSign className="h-6 w-6 text-brand-600" />
              {t("emailAccounts.title")}
            </h1>
            <p className="mt-1 text-sm text-text-muted">{t("emailAccounts.description")}</p>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              if (tab === "accounts") void loadAccounts();
              else void loadRouting();
            }}
            isLoading={tab === "accounts" ? isLoading : isRoutingLoading}
          >
            <RefreshCw className="h-4 w-4" />
            {t("emailAccounts.refresh")}
          </Button>
        </div>
      </OperationsHero>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setTab("accounts")}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
            tab === "accounts"
              ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-surface-elevated dark:text-brand-300"
              : "border-ui-border text-text-muted hover:text-text-primary"
          }`}
        >
          <AtSign className="h-3.5 w-3.5" />
          {t("emailAccounts.tabs.accounts")}
        </button>
        <button
          type="button"
          onClick={() => setTab("routing")}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
            tab === "routing"
              ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-surface-elevated dark:text-brand-300"
              : "border-ui-border text-text-muted hover:text-text-primary"
          }`}
        >
          <Workflow className="h-3.5 w-3.5" />
          {t("emailAccounts.tabs.routing")}
        </button>
      </div>

      {notice ? (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          {notice}
        </div>
      ) : null}

      {error ? <Alert variant="error" title={t("emailAccounts.errorTitle")}>{error}</Alert> : null}

      {tab === "accounts" ? (
        <div className="ops-card overflow-hidden rounded-xl border border-ui-border bg-surface-card shadow-sm">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-ui-border p-4">
            <form
              className="grid flex-1 gap-3 md:grid-cols-3"
              onSubmit={(event) => {
                event.preventDefault();
                setPage(1);
                setKeyword(keywordDraft.trim());
              }}
            >
              <OperationsFilterField label={t("ui.keyword")}>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
                  <input
                    value={keywordDraft}
                    onChange={(event) => setKeywordDraft(event.target.value)}
                    placeholder={t("emailAccounts.searchPlaceholder")}
                    className="h-10 w-full rounded-md border border-ui-border bg-surface-card pl-9 pr-3 text-[13px] text-text-primary outline-none focus:border-brand-500"
                  />
                </div>
              </OperationsFilterField>
              <OperationsFilterField label={t("ui.status")}>
                <FormDropdown
                  value={statusFilter}
                  onChange={(value) => {
                    setStatusFilter(value);
                    setPage(1);
                  }}
                  className="!mt-0 min-w-0"
                  triggerClassName="h-10 !min-h-10"
                  options={[
                    { value: "", label: t("emailAccounts.allStatuses") },
                    { value: "true", label: t("emailAccounts.status.active") },
                    { value: "false", label: t("emailAccounts.status.inactive") },
                  ]}
                />
              </OperationsFilterField>
              <Button type="submit" variant="secondary" size="sm" className="h-10 text-xs self-end">
                <Search className="h-3.5 w-3.5" />
                {t("emailAccounts.filterAction")}
              </Button>
            </form>
            <Button type="button" size="sm" className="h-10 text-xs" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" />
              {t("emailAccounts.add")}
            </Button>
          </div>

          {isLoading && items.length === 0 ? (
            <div className="flex min-h-40 items-center justify-center"><LoadingSpinner /></div>
          ) : items.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-text-muted">{t("emailAccounts.empty")}</p>
          ) : (
            <div className={`overflow-x-auto ${isLoading ? "opacity-60" : ""}`} aria-busy={isLoading}>
              <table className="w-full min-w-[900px] table-fixed text-left text-[13px]">
                <colgroup>
                  <col className="w-[25%]" />
                  <col className="w-[21%]" />
                  <col className="w-[13%]" />
                  <col className="w-[25%]" />
                  <col className="w-[72px]" />
                  <col className="w-[104px]" />
                </colgroup>
                <thead className="sticky top-0 z-10 bg-surface-base text-caption font-semibold uppercase tracking-[0.06em] text-text-muted">
                  <tr>
                    <th className="px-3 py-2.5">{t("emailAccounts.columns.account")}</th>
                    <th className="px-3 py-2.5">{t("emailAccounts.columns.smtp")}</th>
                    <th className="px-3 py-2.5">{t("emailAccounts.columns.quota")}</th>
                    <th className="px-3 py-2.5">{t("emailAccounts.columns.purposes")}</th>
                    <th className="px-3 py-2.5">{t("ui.status")}</th>
                    <th className="px-3 py-2.5 text-center">{t("ui.actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ui-border">
                  {items.map((account) => (
                    <tr key={account.id} className="hover:bg-brand-50/40 dark:hover:bg-surface-card/[0.04]">
                      <td className="px-3 py-2.5 align-middle">
                        <p className="truncate font-semibold text-text-primary" title={account.displayName}>{account.displayName}</p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-text-muted">
                          <span className="shrink-0 rounded bg-surface-base px-1 py-0.5 font-mono">{account.code}</span>
                          <span className="truncate" title={account.fromEmail}>{account.fromEmail}</span>
                        </p>
                      </td>
                      <td className="px-3 py-2.5 align-middle">
                        <p className="truncate text-xs font-medium text-text-secondary" title={`${account.smtpHost}:${account.smtpPort}`}>
                          {account.smtpHost}:{account.smtpPort}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-text-muted">
                          {account.enableSsl ? "SSL/TLS" : "No SSL"}
                          {account.hasPassword ? ` · ${t("emailAccounts.passwordSet")}` : ""}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 align-middle">
                        <p className="tabular-nums text-xs font-semibold text-text-primary">{quotaLabel(account)}</p>
                        <p className="mt-0.5 text-[11px] text-text-muted">
                          {account.dailyQuota <= 0
                            ? t("emailAccounts.unlimited")
                            : t("emailAccounts.remaining", {
                                value: account.remainingQuota < 0 ? "∞" : account.remainingQuota,
                              })}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 align-middle">
                        {account.purposes.length === 0 ? (
                          <span className="text-[11px] text-text-muted">{t("emailAccounts.noPurpose")}</span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {account.purposes.map((purpose) => (
                              <span key={purpose} className="rounded-full bg-brand-50 px-1.5 py-0.5 text-[11px] font-medium leading-4 text-brand-700 dark:bg-surface-elevated dark:text-brand-300">
                                {purpose}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 align-middle">
                        <ActiveToggle
                          isActive={account.isActive}
                          itemName={account.displayName}
                          onToggle={() => toggleStatus(account)}
                        />
                      </td>
                      <td className="px-3 py-2.5 align-middle">
                        <div className="flex items-center justify-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => openEdit(account)}
                            title={t("emailAccounts.edit")}
                            aria-label={`${t("emailAccounts.edit")} ${account.displayName}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-brand-700 hover:bg-brand-50 dark:text-brand-300 dark:hover:bg-surface-elevated"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setTestingAccount(account);
                              setTestEmail("");
                              setTestError(null);
                            }}
                            title={t("emailAccounts.test")}
                            aria-label={`${t("emailAccounts.test")} ${account.displayName}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-text-secondary hover:bg-surface-base"
                          >
                            <Send className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeletingAccount(account);
                              setDeleteError(null);
                            }}
                            title={t("emailAccounts.delete")}
                            aria-label={`${t("emailAccounts.delete")} ${account.displayName}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <Pagination
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
            label={t("emailAccounts.pagination", { total: totalCount })}
          />
        </div>
      ) : (
        <div className="space-y-3">
          <div className="rounded-lg border border-ui-border bg-surface-base px-3 py-2.5 text-xs leading-relaxed text-text-secondary">
            {t("emailAccounts.routingHint")}
          </div>
          {isRoutingLoading ? (
            <div className="flex min-h-40 items-center justify-center"><LoadingSpinner /></div>
          ) : routing.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-text-muted">{t("emailAccounts.empty")}</p>
          ) : (
            routing.map((rule) => {
              const draft = routingDraft[rule.emailType] ?? { primary: "", fallback: "" };
              const hint = t(`emailAccounts.emailTypeHints.${rule.emailType}`);
              const hintId = `email-routing-hint-${rule.emailType}`;
              return (
                <div key={rule.emailType} className="ops-card rounded-lg border border-ui-border bg-surface-card p-4 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <h2 className="truncate text-sm font-semibold text-text-primary">
                        {t(`emailAccounts.emailTypes.${rule.emailType}`)}
                      </h2>
                      <span className="group relative inline-flex shrink-0">
                        <button
                          type="button"
                          aria-label={hint}
                          aria-describedby={hintId}
                          className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-ui-border text-[10px] font-bold leading-none text-text-muted outline-none hover:border-brand-500 hover:text-brand-700 focus-visible:ring-2 focus-visible:ring-brand-300"
                        >
                          !
                        </button>
                        <span
                          id={hintId}
                          role="tooltip"
                          className="pointer-events-none absolute left-0 top-6 z-20 w-72 max-w-[calc(100vw-3rem)] rounded-lg border border-ui-border bg-surface-card p-2.5 text-left text-xs font-normal leading-relaxed text-text-secondary opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
                        >
                          {hint}
                        </span>
                      </span>
                      <span className="shrink-0 rounded bg-surface-base px-1 py-0.5 font-mono text-[11px] text-text-muted">
                        {rule.emailType}
                      </span>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      className="h-8 text-xs"
                      isLoading={savingType === rule.emailType}
                      onClick={() => void saveRouting(rule.emailType)}
                    >
                      {t("emailAccounts.saveRouting")}
                    </Button>
                  </div>
                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    <OperationsField>
                      <label className="mb-1 block text-xs font-medium text-text-secondary">
                        {t("emailAccounts.primaryAccount")}
                      </label>
                      <FormDropdown
                        value={draft.primary}
                        onChange={(value) =>
                          setRoutingDraft((prev) => ({
                            ...prev,
                            [rule.emailType]: { ...draft, primary: value },
                          }))
                        }
                        className="!mt-0"
                        triggerClassName="h-9 !min-h-9 text-[13px]"
                        options={[
                          { value: "", label: t("emailAccounts.noAccount") },
                          ...accountOptions,
                        ]}
                      />
                    </OperationsField>
                    <OperationsField>
                      <label className="mb-1 block text-xs font-medium text-text-secondary">
                        {t("emailAccounts.fallbackAccount")}
                      </label>
                      <FormDropdown
                        value={draft.fallback}
                        onChange={(value) =>
                          setRoutingDraft((prev) => ({
                            ...prev,
                            [rule.emailType]: { ...draft, fallback: value },
                          }))
                        }
                        className="!mt-0"
                        triggerClassName="h-9 !min-h-9 text-[13px]"
                        options={[
                          { value: "", label: t("emailAccounts.noAccount") },
                          ...accountOptions,
                        ]}
                      />
                    </OperationsField>
                  </div>
                  {options.length === 0 ? (
                    <p className="mt-2 flex items-center gap-1.5 text-[11px] text-amber-600">
                      <AlertCircle className="h-3.5 w-3.5" />
                      {t("emailAccounts.noActiveAccounts")}
                    </p>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
      )}

      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? t("emailAccounts.form.editTitle") : t("emailAccounts.form.createTitle")}
        className="max-w-2xl"
      >
        <form onSubmit={submitForm} className="space-y-4">
          {formError ? <Alert variant="error">{formError}</Alert> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <OperationsField>
              <label className="mb-1.5 block text-sm font-medium text-text-secondary">{t("emailAccounts.form.code")}</label>
              <input
                value={form.code}
                onChange={(event) => setForm((prev) => ({ ...prev, code: event.target.value }))}
                maxLength={50}
                placeholder="NOREPLY"
                className="h-11 w-full rounded-md border border-ui-border bg-surface-card px-3 text-sm text-text-primary outline-none focus:border-brand-500"
              />
            </OperationsField>
            <OperationsField>
              <label className="mb-1.5 block text-sm font-medium text-text-secondary">{t("emailAccounts.form.displayName")}</label>
              <input
                value={form.displayName}
                onChange={(event) => setForm((prev) => ({ ...prev, displayName: event.target.value }))}
                maxLength={150}
                className="h-11 w-full rounded-md border border-ui-border bg-surface-card px-3 text-sm text-text-primary outline-none focus:border-brand-500"
              />
            </OperationsField>
            <OperationsField>
              <label className="mb-1.5 block text-sm font-medium text-text-secondary">{t("emailAccounts.form.fromEmail")}</label>
              <input
                type="email"
                value={form.fromEmail}
                onChange={(event) => setForm((prev) => ({ ...prev, fromEmail: event.target.value }))}
                maxLength={320}
                className="h-11 w-full rounded-md border border-ui-border bg-surface-card px-3 text-sm text-text-primary outline-none focus:border-brand-500"
              />
            </OperationsField>
            <OperationsField>
              <label className="mb-1.5 block text-sm font-medium text-text-secondary">{t("emailAccounts.form.fromName")}</label>
              <input
                value={form.fromName}
                onChange={(event) => setForm((prev) => ({ ...prev, fromName: event.target.value }))}
                maxLength={200}
                className="h-11 w-full rounded-md border border-ui-border bg-surface-card px-3 text-sm text-text-primary outline-none focus:border-brand-500"
              />
            </OperationsField>
            <OperationsField>
              <label className="mb-1.5 block text-sm font-medium text-text-secondary">{t("emailAccounts.form.replyTo")}</label>
              <input
                type="email"
                value={form.replyToEmail ?? ""}
                onChange={(event) => setForm((prev) => ({ ...prev, replyToEmail: event.target.value }))}
                maxLength={320}
                className="h-11 w-full rounded-md border border-ui-border bg-surface-card px-3 text-sm text-text-primary outline-none focus:border-brand-500"
              />
            </OperationsField>
            <OperationsField>
              <label className="mb-1.5 block text-sm font-medium text-text-secondary">{t("emailAccounts.form.dailyQuota")}</label>
              <input
                type="number"
                min={0}
                value={form.dailyQuota}
                onChange={(event) => setForm((prev) => ({ ...prev, dailyQuota: Number(event.target.value) || 0 }))}
                className="h-11 w-full rounded-md border border-ui-border bg-surface-card px-3 text-sm text-text-primary outline-none focus:border-brand-500"
              />
            </OperationsField>
            <OperationsField>
              <label className="mb-1.5 block text-sm font-medium text-text-secondary">{t("emailAccounts.form.smtpHost")}</label>
              <input
                value={form.smtpHost}
                onChange={(event) => setForm((prev) => ({ ...prev, smtpHost: event.target.value }))}
                maxLength={255}
                placeholder="smtp.gmail.com"
                className="h-11 w-full rounded-md border border-ui-border bg-surface-card px-3 text-sm text-text-primary outline-none focus:border-brand-500"
              />
            </OperationsField>
            <OperationsField>
              <label className="mb-1.5 block text-sm font-medium text-text-secondary">{t("emailAccounts.form.smtpPort")}</label>
              <input
                type="number"
                min={1}
                max={65535}
                value={form.smtpPort}
                onChange={(event) => setForm((prev) => ({ ...prev, smtpPort: Number(event.target.value) || 587 }))}
                className="h-11 w-full rounded-md border border-ui-border bg-surface-card px-3 text-sm text-text-primary outline-none focus:border-brand-500"
              />
            </OperationsField>
            <OperationsField>
              <label className="mb-1.5 block text-sm font-medium text-text-secondary">{t("emailAccounts.form.smtpUsername")}</label>
              <input
                value={form.smtpUsername ?? ""}
                onChange={(event) => setForm((prev) => ({ ...prev, smtpUsername: event.target.value }))}
                maxLength={320}
                className="h-11 w-full rounded-md border border-ui-border bg-surface-card px-3 text-sm text-text-primary outline-none focus:border-brand-500"
              />
            </OperationsField>
            <OperationsField>
              <label className="mb-1.5 block text-sm font-medium text-text-secondary">{t("emailAccounts.form.smtpPassword")}</label>
              <input
                type="password"
                value={form.smtpPassword ?? ""}
                onChange={(event) => setForm((prev) => ({ ...prev, smtpPassword: event.target.value }))}
                placeholder={editing ? t("emailAccounts.form.passwordKeep") : ""}
                autoComplete="new-password"
                className="h-11 w-full rounded-md border border-ui-border bg-surface-card px-3 text-sm text-text-primary outline-none focus:border-brand-500"
              />
            </OperationsField>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <label className="flex items-center gap-2 text-sm text-text-secondary">
              <input
                type="checkbox"
                checked={form.enableSsl}
                onChange={(event) => setForm((prev) => ({ ...prev, enableSsl: event.target.checked }))}
                className="accent-brand-600"
              />
              {t("emailAccounts.form.enableSsl")}
            </label>
            <label className="flex items-center gap-2 text-sm text-text-secondary">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(event) => setForm((prev) => ({ ...prev, isActive: event.target.checked }))}
                className="accent-brand-600"
              />
              {t("emailAccounts.form.isActive")}
            </label>
          </div>
          <div className="flex justify-end gap-2 border-t border-ui-border pt-4">
            <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>
              {t("ui.cancel")}
            </Button>
            <Button type="submit" isLoading={isSaving}>
              {t("ui.save")}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={testingAccount !== null}
        onClose={() => setTestingAccount(null)}
        title={t("emailAccounts.testTitle", { name: testingAccount?.displayName ?? "" })}
      >
        <form onSubmit={submitTest} className="space-y-4">
          {testError ? <Alert variant="error">{testError}</Alert> : null}
          <p className="text-sm text-text-secondary">
            {t("emailAccounts.testHint", { email: testingAccount?.fromEmail ?? "" })}
          </p>
          <OperationsField>
            <label className="mb-1.5 block text-sm font-medium text-text-secondary">{t("emailAccounts.testEmail")}</label>
            <input
              type="email"
              value={testEmail}
              onChange={(event) => setTestEmail(event.target.value)}
              className="h-11 w-full rounded-md border border-ui-border bg-surface-card px-3 text-sm text-text-primary outline-none focus:border-brand-500"
            />
          </OperationsField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setTestingAccount(null)}>
              {t("ui.cancel")}
            </Button>
            <Button type="submit" isLoading={isTesting}>
              <Send className="h-4 w-4" />
              {t("emailAccounts.testSend")}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={deletingAccount !== null}
        onClose={() => setDeletingAccount(null)}
        title={t("emailAccounts.deleteTitle")}
      >
        <div className="space-y-4">
          {deleteError ? <Alert variant="error">{deleteError}</Alert> : null}
          <p className="text-sm text-text-secondary">
            {t("emailAccounts.deleteConfirm", { name: deletingAccount?.displayName ?? "" })}
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setDeletingAccount(null)}>
              {t("ui.cancel")}
            </Button>
            <Button type="button" variant="danger" isLoading={isDeleting} onClick={() => void confirmDelete()}>
              <Trash2 className="h-4 w-4" />
              {t("emailAccounts.delete")}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
