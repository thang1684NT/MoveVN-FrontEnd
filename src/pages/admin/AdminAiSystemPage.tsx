import OperationsFilterField from "@/components/operations/OperationsFilterField";
import AssistantRolloutPanel from "@/features/assistant/AssistantRolloutPanel";
import {
  Bot,
  Boxes,
  CheckCircle2,
  FileText,
  FlaskConical,
  Inbox,
  KeyRound,
  ListTodo,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Server,
  SlidersHorizontal,
  X,
  XCircle,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { isAxiosError } from "axios";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import {
  getAiSystemConfig,
  saveAiModel,
  saveAiPromptTemplate,
  saveAiProvider,
  saveAiProviderKey,
  saveAiTask,
  saveAiTaskConfig,
  testAiTaskConfig,
} from "@/features/aiSystem/services/aiSystemService";
import type { AiModel, AiPromptTemplate, AiProvider, AiProviderKey, AiSystemConfig, AiTask, AiTaskConfig } from "@/features/aiSystem/types";

const emptyConfig: AiSystemConfig = {
  providers: [],
  providerKeys: [],
  models: [],
  tasks: [],
  promptTemplates: [],
  taskConfigs: [],
};

type SectionKey = "providers" | "keys" | "models" | "tasks" | "prompts" | "configs";

type SectionMeta = {
  key: SectionKey;
  label: string;
  descriptionKey: string;
  icon: LucideIcon;
};

const sections: SectionMeta[] = [
  { key: "providers", label: "Providers", descriptionKey: "aiSystem.sectionDescriptions.providers", icon: Server },
  { key: "keys", label: "API keys", descriptionKey: "aiSystem.sectionDescriptions.keys", icon: KeyRound },
  { key: "models", label: "Models", descriptionKey: "aiSystem.sectionDescriptions.models", icon: Boxes },
  { key: "tasks", label: "Tasks", descriptionKey: "aiSystem.sectionDescriptions.tasks", icon: ListTodo },
  { key: "prompts", label: "Prompts", descriptionKey: "aiSystem.sectionDescriptions.prompts", icon: FileText },
  { key: "configs", label: "Task configs", descriptionKey: "aiSystem.sectionDescriptions.configs", icon: SlidersHorizontal },
];

const defaultProviderForm: Partial<AiProvider> = { isEnabled: true };
const defaultKeyForm: Partial<AiProviderKey> & { apiKey?: string } = { isActive: true, priority: 100 };
const defaultModelForm: Partial<AiModel> = { modelType: "chat", isEnabled: true, supportsJson: true };
const defaultTaskForm: Partial<AiTask> = { taskType: "chat", isEnabled: true };
const defaultPromptForm: Partial<AiPromptTemplate> = { version: 1, isActive: true };
const defaultConfigForm: Partial<AiTaskConfig> = {
  temperature: 0,
  topP: 1,
  priority: 100,
  fallbackOrder: 1,
  timeoutSeconds: 30,
  responseFormat: "json_object",
  isActive: true,
};

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid min-w-0 gap-1.5 text-xs font-semibold text-text-secondary dark:text-text-secondary">
      <span>{label}</span>
      {children}
    </label>
  );
}

function StatusBadge({ on, onText, offText }: { on: boolean; onText?: string; offText?: string }) {
  const { t } = useTranslation("admin");
  const resolvedOn = onText ?? t("aiSystem.statusOn");
  const resolvedOff = offText ?? t("aiSystem.statusOff");
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        on
          ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-400/20"
          : "bg-surface-subtle text-text-muted ring-1 ring-inset ring-slate-600/10 dark:bg-surface-elevated dark:text-text-muted dark:ring-white/10"
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${on ? "bg-emerald-500" : "bg-slate-400"}`} />
      {on ? resolvedOn : resolvedOff}
    </span>
  );
}

function KeyBadge({ hasKey }: { hasKey: boolean }) {
  const { t } = useTranslation("admin");
  return hasKey ? (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-400/20">
      <CheckCircle2 className="h-3 w-3" /> {t("aiSystem.keyPresent")}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 ring-1 ring-inset ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-400 dark:ring-amber-400/20">
      <XCircle className="h-3 w-3" /> {t("aiSystem.keyMissing")}
    </span>
  );
}

const inputClass =
  "h-10 w-full min-w-0 rounded-md border border-ui-border bg-surface-card px-3 text-sm text-text-primary outline-none transition placeholder:text-text-muted focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15 dark:border-ui-border dark:bg-surface-elevated dark:text-white dark:placeholder:text-text-muted";
const textareaClass =
  "min-h-[88px] w-full min-w-0 rounded-md border border-ui-border bg-surface-card px-3 py-2 text-sm leading-6 text-text-primary outline-none transition placeholder:text-text-muted focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15 dark:border-ui-border dark:bg-surface-elevated dark:text-white dark:placeholder:text-text-muted";
const checkRowClass =
  "flex items-center gap-2.5 rounded-md border border-ui-border bg-surface-base/60 px-3 py-2.5 text-sm font-medium text-text-secondary dark:border-ui-border dark:bg-surface-elevated dark:text-text-secondary";

export default function AdminAiSystemPage() {
  const { t } = useTranslation("admin");
  const [data, setData] = useState<AiSystemConfig>(emptyConfig);
  const [active, setActive] = useState<SectionKey>("configs");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error">("success");
  const [testPrompt, setTestPrompt] = useState("Return JSON health check.");
  const [testResult, setTestResult] = useState("");

  const [providerForm, setProviderForm] = useState<Partial<AiProvider>>(defaultProviderForm);
  const [keyForm, setKeyForm] = useState<Partial<AiProviderKey> & { apiKey?: string }>(defaultKeyForm);
  const [modelForm, setModelForm] = useState<Partial<AiModel>>(defaultModelForm);
  const [taskForm, setTaskForm] = useState<Partial<AiTask>>(defaultTaskForm);
  const [promptForm, setPromptForm] = useState<Partial<AiPromptTemplate>>(defaultPromptForm);
  const [configForm, setConfigForm] = useState<Partial<AiTaskConfig>>(defaultConfigForm);

  const providerById = useMemo(() => new Map(data.providers.map((item) => [item.id, item])), [data.providers]);
  const taskById = useMemo(() => new Map(data.tasks.map((item) => [item.id, item])), [data.tasks]);
  const modelById = useMemo(() => new Map(data.models.map((item) => [item.id, item])), [data.models]);
  const providerKeyById = useMemo(() => new Map(data.providerKeys.map((item) => [item.id, item])), [data.providerKeys]);

  const counts = useMemo<Record<SectionKey, number>>(
    () => ({
      providers: data.providers.length,
      keys: data.providerKeys.length,
      models: data.models.length,
      tasks: data.tasks.length,
      prompts: data.promptTemplates.length,
      configs: data.taskConfigs.length,
    }),
    [data],
  );

  const activeMeta = sections.find((x) => x.key === active) ?? sections[5];
  const ActiveIcon = activeMeta.icon;

  const editingId =
    active === "providers"
      ? providerForm.id
      : active === "keys"
        ? keyForm.id
        : active === "models"
          ? modelForm.id
          : active === "tasks"
            ? taskForm.id
            : active === "prompts"
              ? promptForm.id
              : configForm.id;

  function showMessage(text: string, type: "success" | "error") {
    setMessage(text);
    setMessageType(type);
  }

  async function load(clearMessage = true) {
    setLoading(true);
    if (clearMessage) setMessage("");
    try {
      setData((await getAiSystemConfig()) ?? emptyConfig);
    } catch {
      showMessage(t("aiSystem.loadFailed"), "error");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function resetForm(kind: SectionKey) {
    if (kind === "providers") setProviderForm(defaultProviderForm);
    else if (kind === "keys") setKeyForm(defaultKeyForm);
    else if (kind === "models") setModelForm(defaultModelForm);
    else if (kind === "tasks") setTaskForm(defaultTaskForm);
    else if (kind === "prompts") setPromptForm(defaultPromptForm);
    else setConfigForm(defaultConfigForm);
  }

  async function save(kind: SectionKey) {
    setSaving(true);
    setMessage("");
    try {
      if (kind === "providers") {
        await saveAiProvider(providerForm);
      } else if (kind === "keys") {
        await saveAiProviderKey(keyForm);
      } else if (kind === "models") {
        await saveAiModel(modelForm);
      } else if (kind === "tasks") {
        await saveAiTask(taskForm);
      } else if (kind === "prompts") {
        await saveAiPromptTemplate(promptForm);
      } else {
        await saveAiTaskConfig(configForm);
      }
      resetForm(kind);
      showMessage(t("aiSystem.saveSuccess"), "success");
      await load(false);
    } catch (error) {
      const detail = isAxiosError(error) ? error.response?.data : null;
      showMessage(Array.isArray(detail?.errors) ? detail.errors.join(" ") : detail?.message ?? t("aiSystem.saveFailed"), "error");
    } finally {
      setSaving(false);
    }
  }

  async function testConfig(id: number, fallback = false) {
    setTestResult(t("aiSystem.testing"));
    try {
      const result = await testAiTaskConfig(id, testPrompt, fallback);
      setTestResult(`${result?.ok ? "OK" : "FAIL"} · ${result?.provider}/${result?.model} · ${result?.latencyMs}ms · ${result?.message}`);
    } catch (error) {
      const detail = isAxiosError(error) ? error.response?.data : null;
      setTestResult(Array.isArray(detail?.errors) ? detail.errors.join(" ") : detail?.message ?? t("aiSystem.testFailed"));
    }
  }

  const testOk = testResult.startsWith("OK");

  return (
    <div className="mx-auto w-full max-w-7xl min-w-0 space-y-6 pb-10">
      <DashboardHeader
        compact
        eyebrow={t("aiSystem.eyebrow")}
        title={t("aiSystem.title")}
        description={t("aiSystem.description")}
        actions={
          <Button type="button" variant="secondary" size="sm" disabled={loading} onClick={() => void load()}>
            <RefreshCw className={loading ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"} />
            {loading ? t("aiSystem.loading") : t("aiSystem.reload")}
          </Button>
        }
      />

      <AssistantRolloutPanel />

      <div className="grid min-w-0 grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Providers", value: counts.providers, icon: Server },
          { label: "API keys", value: counts.keys, icon: KeyRound },
          { label: "Models", value: counts.models, icon: Boxes },
          { label: "Task configs", value: counts.configs, icon: SlidersHorizontal },
        ].map((stat) => {
          const StatIcon = stat.icon;
          return (
            <div
              key={stat.label}
              className="ops-card flex min-w-0 items-center gap-3 rounded-md border border-ui-border bg-surface-card p-4 shadow-sm shadow-slate-950/5 dark:border-ui-border dark:bg-surface-card dark:shadow-none"
            >
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-surface-subtle text-text-secondary dark:bg-surface-elevated dark:text-text-secondary">
                <StatIcon className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-xl font-bold tracking-tight text-text-primary dark:text-white">{stat.value}</span>
                <span className="block truncate text-xs font-medium text-text-muted dark:text-text-muted">{stat.label}</span>
              </span>
            </div>
          );
        })}
      </div>

      {message ? (
        <div
          role="alert"
          className={`flex items-start gap-2.5 rounded-md border px-4 py-3 text-sm font-medium ${
            messageType === "success"
              ? "border-emerald-600/20 bg-emerald-50 text-emerald-800 dark:border-emerald-400/20 dark:bg-emerald-500/10 dark:text-emerald-300"
              : "border-rose-600/20 bg-rose-50 text-rose-800 dark:border-rose-400/20 dark:bg-rose-500/10 dark:text-rose-300"
          }`}
        >
          {messageType === "success" ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0" />}
          {message}
        </div>
      ) : null}

      <div className="ops-card min-w-0 overflow-hidden rounded-md border border-ui-border bg-surface-card shadow-sm shadow-slate-950/5 dark:border-ui-border dark:bg-surface-card dark:shadow-none">
        <div className="ops-table-scroll flex min-w-0 gap-1 overflow-x-auto border-b border-ui-border px-3 dark:border-ui-border">
          {sections.map((item) => {
            const Icon = item.icon;
            const isActive = active === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActive(item.key)}
                aria-current={isActive ? "page" : undefined}
                className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-sm font-medium transition ${
                  isActive
                    ? "border-brand-600 text-brand-700 dark:border-brand-400 dark:text-brand-300"
                    : "border-transparent text-text-muted hover:border-ui-border-strong hover:text-text-primary dark:text-text-muted dark:hover:border-ui-border dark:hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
                <span
                  className={`rounded-full px-1.5 py-0.5 text-caption font-semibold leading-none ${
                    isActive
                      ? "bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300"
                      : "bg-surface-subtle text-text-muted dark:bg-surface-elevated dark:text-text-muted"
                  }`}
                >
                  {counts[item.key]}
                </span>
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 p-12 text-sm font-medium text-text-muted dark:text-text-muted">
            <LoadingSpinner className="h-5 w-5" /> {t("aiSystem.loadingConfig")}
          </div>
        ) : (
          <div className="grid min-w-0 items-start gap-6 p-5 xl:grid-cols-[360px_minmax(0,1fr)]">
            <div className="ops-card min-w-0 rounded-md border border-ui-border bg-surface-card dark:border-ui-border dark:bg-surface-card/[0.02]">
              <div className="border-b border-ui-border px-4 py-3.5 dark:border-ui-border">
                <div className="flex min-w-0 items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-surface-subtle text-text-secondary dark:bg-surface-elevated dark:text-text-secondary">
                      <ActiveIcon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-text-primary dark:text-white">
                        {editingId ? t("aiSystem.editTitle", { name: activeMeta.label }) : t("aiSystem.addTitle", { name: activeMeta.label })}
                      </p>
                      <p className="truncate text-xs text-text-muted dark:text-text-muted">{t(activeMeta.descriptionKey)}</p>
                    </div>
                  </div>
                  {editingId ? (
                    <button
                      type="button"
                      onClick={() => resetForm(active)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-text-muted hover:bg-surface-subtle hover:text-text-primary dark:text-text-muted dark:hover:bg-surface-elevated dark:hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" /> {t("aiSystem.resetNew")}
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="min-w-0 p-4">
              {active === "providers" ? (
                <div className="grid min-w-0 gap-3">
                  <Field label="Code"><input className={inputClass} value={providerForm.code ?? ""} onChange={(e) => setProviderForm({ ...providerForm, code: e.target.value })} placeholder={t("aiSystem.placeholders.providerCode")} /></Field>
                  <Field label={t("aiSystem.fields.name")}><input className={inputClass} value={providerForm.name ?? ""} onChange={(e) => setProviderForm({ ...providerForm, name: e.target.value })} placeholder={t("aiSystem.placeholders.providerName")} /></Field>
                  <Field label="Base URL"><input className={inputClass} value={providerForm.baseUrl ?? ""} onChange={(e) => setProviderForm({ ...providerForm, baseUrl: e.target.value })} placeholder="https://..." /></Field>
                  <label className={checkRowClass}>
                    <input type="checkbox" checked={providerForm.isEnabled ?? true} onChange={(e) => setProviderForm({ ...providerForm, isEnabled: e.target.checked })} className="h-4 w-4 shrink-0 accent-brand-600" /> {t("aiSystem.fields.enableProvider")}
                  </label>
                </div>
              ) : active === "keys" ? (
                <div className="grid min-w-0 gap-3">
                  <Field label="Provider"><select className={inputClass} value={keyForm.providerId ?? ""} onChange={(e) => setKeyForm({ ...keyForm, providerId: Number(e.target.value) })}><option value="">{t("aiSystem.fields.chooseProvider")}</option>{data.providers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
                  <Field label={t("aiSystem.fields.keyName")}><input className={inputClass} value={keyForm.name ?? ""} onChange={(e) => setKeyForm({ ...keyForm, name: e.target.value })} placeholder={t("aiSystem.placeholders.keyName")} /></Field>
                  <Field label="API key"><input className={inputClass} type="password" value={keyForm.apiKey ?? ""} onChange={(e) => setKeyForm({ ...keyForm, apiKey: e.target.value })} placeholder={t("aiSystem.fields.apiKeyPlaceholder")} /></Field>
                  <Field label={t("aiSystem.fields.priority")}><input className={inputClass} type="number" value={keyForm.priority ?? 100} onChange={(e) => setKeyForm({ ...keyForm, priority: Number(e.target.value) })} /></Field>
                  <label className={checkRowClass}><input type="checkbox" checked={keyForm.isActive ?? true} onChange={(e) => setKeyForm({ ...keyForm, isActive: e.target.checked })} className="h-4 w-4 shrink-0 accent-brand-600" /> {t("aiSystem.fields.enableApiKey")}</label>
                </div>
              ) : active === "models" ? (
                <div className="grid min-w-0 gap-3">
                  <Field label="Provider"><select className={inputClass} value={modelForm.providerId ?? ""} onChange={(e) => setModelForm({ ...modelForm, providerId: Number(e.target.value) })}><option value="">{t("aiSystem.fields.chooseProvider")}</option>{data.providers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
                  <Field label="Model code"><input className={inputClass} value={modelForm.modelCode ?? ""} onChange={(e) => setModelForm({ ...modelForm, modelCode: e.target.value })} placeholder={t("aiSystem.placeholders.modelCode")} /></Field>
                  <Field label={t("aiSystem.fields.displayName")}><input className={inputClass} value={modelForm.displayName ?? ""} onChange={(e) => setModelForm({ ...modelForm, displayName: e.target.value })} /></Field>
                  <Field label="Type"><input className={inputClass} value={modelForm.modelType ?? "chat"} onChange={(e) => setModelForm({ ...modelForm, modelType: e.target.value })} placeholder="chat / embedding" /></Field>
                  <Field label="Max output tokens"><input className={inputClass} type="number" value={modelForm.maxOutputTokens ?? ""} onChange={(e) => setModelForm({ ...modelForm, maxOutputTokens: e.target.value ? Number(e.target.value) : null })} /></Field>
                  <label className={checkRowClass}>
                    <input type="checkbox" checked={modelForm.supportsJson ?? false} onChange={(e) => setModelForm({ ...modelForm, supportsJson: e.target.checked })} className="h-4 w-4 shrink-0 accent-brand-600" /> {t("aiSystem.fields.supportsJson")}
                  </label>
                  <label className={checkRowClass}><input type="checkbox" checked={modelForm.supportsTools ?? false} onChange={e => setModelForm({ ...modelForm, supportsTools: e.target.checked })} className="h-4 w-4 shrink-0 accent-brand-600" /> {t("aiSystem.fields.supportsTools")}</label>
                  <label className={checkRowClass}><input type="checkbox" checked={modelForm.isEnabled ?? true} onChange={(e) => setModelForm({ ...modelForm, isEnabled: e.target.checked })} className="h-4 w-4 shrink-0 accent-brand-600" /> {t("aiSystem.fields.enableModel")}</label>
                </div>
              ) : active === "tasks" ? (
                <div className="grid min-w-0 gap-3">
                  <Field label="Code"><input className={inputClass} value={taskForm.code ?? ""} onChange={(e) => setTaskForm({ ...taskForm, code: e.target.value })} placeholder={t("aiSystem.placeholders.taskCode")} /></Field>
                  <Field label={t("aiSystem.fields.name")}><input className={inputClass} value={taskForm.name ?? ""} onChange={(e) => setTaskForm({ ...taskForm, name: e.target.value })} /></Field>
                  <Field label="Task type"><input className={inputClass} value={taskForm.taskType ?? "chat"} onChange={(e) => setTaskForm({ ...taskForm, taskType: e.target.value })} placeholder="chat / embedding / parser..." /></Field>
                  <Field label={t("aiSystem.fields.description")}><textarea className={textareaClass} value={taskForm.description ?? ""} onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })} /></Field>
                </div>
              ) : active === "prompts" ? (
                <div className="grid min-w-0 gap-3">
                  <Field label="Task"><select className={inputClass} value={promptForm.taskId ?? ""} onChange={(e) => setPromptForm({ ...promptForm, taskId: Number(e.target.value) })}><option value="">{t("aiSystem.fields.chooseTask")}</option>{data.tasks.map((t) => <option key={t.id} value={t.id}>{t.code}</option>)}</select></Field>
                  <Field label={t("aiSystem.fields.name")}><input className={inputClass} value={promptForm.name ?? ""} onChange={(e) => setPromptForm({ ...promptForm, name: e.target.value })} /></Field>
                  <Field label="Version"><input className={inputClass} type="number" value={promptForm.version ?? 1} onChange={(e) => setPromptForm({ ...promptForm, version: Number(e.target.value) })} /></Field>
                  <Field label="System prompt"><textarea className={textareaClass} value={promptForm.systemPrompt ?? ""} onChange={(e) => setPromptForm({ ...promptForm, systemPrompt: e.target.value })} /></Field>
                  <Field label="Output schema"><textarea className={textareaClass} value={promptForm.outputSchema ?? ""} onChange={(e) => setPromptForm({ ...promptForm, outputSchema: e.target.value })} /></Field>
                </div>
              ) : (
                <div className="grid min-w-0 gap-3">
                  <Field label="Task"><select className={inputClass} value={configForm.taskId ?? ""} onChange={(e) => setConfigForm({ ...configForm, taskId: Number(e.target.value), modelId: undefined, promptTemplateId: null })}><option value="">{t("aiSystem.fields.chooseTask")}</option>{data.tasks.map((t) => <option key={t.id} value={t.id}>{t.code}</option>)}</select></Field>
                  <Field label="Provider"><select className={inputClass} value={configForm.providerId ?? ""} onChange={(e) => setConfigForm({ ...configForm, providerId: Number(e.target.value), modelId: undefined, providerKeyId: null })}><option value="">{t("aiSystem.fields.chooseProvider")}</option>{data.providers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
                  <Field label={t("aiSystem.fields.modelCompletion")}><select className={inputClass} value={configForm.modelId ?? ""} onChange={(e) => setConfigForm({ ...configForm, modelId: Number(e.target.value) })}><option value="">{t("aiSystem.fields.chooseModel")}</option>{data.models.filter((m) => (!configForm.providerId || m.providerId === configForm.providerId) && (taskById.get(configForm.taskId ?? 0)?.code !== "vehicle_chatbot" || (m.isEnabled && m.modelType === "chat" && m.supportsJson))).map((m) => <option key={m.id} value={m.id}>{m.modelCode}{m.supportsTools ? " · Tools" : ""}</option>)}</select></Field>
                  {taskById.get(configForm.taskId ?? 0)?.code === "vehicle_chatbot" && <Field label={t("aiSystem.fields.stepModel")}><select className={inputClass} value={configForm.stepModel ?? ""} onChange={e => setConfigForm({ ...configForm, stepModel: e.target.value || null })}><option value="">{t("aiSystem.fields.stepModelFallback")}</option>{data.models.filter(m => m.providerId === configForm.providerId && m.isEnabled && m.modelType === "chat" && m.supportsTools).map(m => <option key={m.id} value={m.modelCode}>{m.modelCode}</option>)}</select></Field>}
                  <Field label="API key"><select className={inputClass} value={configForm.providerKeyId ?? ""} onChange={(e) => setConfigForm({ ...configForm, providerKeyId: e.target.value ? Number(e.target.value) : null })}><option value="">{t("aiSystem.fields.autoPriorityMode")}</option>{data.providerKeys.filter((k) => (!configForm.providerId || k.providerId === configForm.providerId) && k.isActive && k.hasKey).map((k) => <option key={k.id} value={k.id}>{k.name} · p{k.priority}</option>)}</select></Field>
                  <Field label="Prompt"><select className={inputClass} value={configForm.promptTemplateId ?? ""} onChange={(e) => setConfigForm({ ...configForm, promptTemplateId: e.target.value ? Number(e.target.value) : null })}><option value="">{t("aiSystem.fields.noPrompt")}</option>{data.promptTemplates.filter((p) => p.isActive && (!configForm.taskId || p.taskId === configForm.taskId)).map((p) => <option key={p.id} value={p.id}>{p.name} v{p.version}</option>)}</select></Field>
                  <div className="grid min-w-0 grid-cols-1 gap-3 min-[480px]:grid-cols-2">
                    <Field label="Temperature"><input className={inputClass} type="number" step="0.1" value={configForm.temperature ?? 0} onChange={(e) => setConfigForm({ ...configForm, temperature: Number(e.target.value) })} /></Field>
                    <Field label="Top P"><input className={inputClass} type="number" step="0.1" value={configForm.topP ?? 1} onChange={(e) => setConfigForm({ ...configForm, topP: Number(e.target.value) })} /></Field>
                    <Field label="Max tokens"><input className={inputClass} type="number" value={configForm.maxTokens ?? ""} onChange={(e) => setConfigForm({ ...configForm, maxTokens: e.target.value ? Number(e.target.value) : null })} /></Field>
                    <Field label="Timeout (s)"><input className={inputClass} type="number" value={configForm.timeoutSeconds ?? 30} onChange={(e) => setConfigForm({ ...configForm, timeoutSeconds: Number(e.target.value) })} /></Field>
                    <Field label={t("aiSystem.fields.priority")}><input className={inputClass} type="number" value={configForm.priority ?? 100} onChange={(e) => setConfigForm({ ...configForm, priority: Number(e.target.value) })} /></Field>
                    <p className="text-xs leading-5 text-text-muted dark:text-text-muted min-[480px]:col-span-2">{t("aiSystem.fields.priorityHelp")}</p>
                  </div>
                  <label className={checkRowClass}><input type="checkbox" checked={configForm.isActive ?? true} onChange={(e) => setConfigForm({ ...configForm, isActive: e.target.checked })} className="h-4 w-4 shrink-0 accent-brand-600" /> {t("aiSystem.fields.enableConfig")}</label>
                </div>
              )}

              <Button
                type="button"
                disabled={saving}
                isLoading={saving}
                onClick={() => save(active)}
                className="mt-4 w-full"
              >
                {editingId ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                {editingId ? t("aiSystem.update") : t("aiSystem.createNew")}
              </Button>
            </div>
          </div>

          <div className="ops-card min-w-0 overflow-hidden rounded-md border border-ui-border bg-surface-card dark:border-ui-border dark:bg-surface-card/[0.02]">
            <div className="flex min-w-0 items-center justify-between gap-2 border-b border-ui-border px-4 py-3.5 dark:border-ui-border">
              <div className="flex min-w-0 items-center gap-2 text-sm font-semibold text-text-primary dark:text-white">
                <Bot className="h-4 w-4 shrink-0 text-text-muted dark:text-text-muted" />
                <span className="truncate">{t("aiSystem.listTitle", { name: activeMeta.label })}</span>
                <span className="shrink-0 rounded-full bg-surface-subtle px-2 py-0.5 text-caption font-semibold text-text-secondary dark:bg-surface-elevated dark:text-text-secondary">{counts[active]}</span>
              </div>
            </div>
            <div className="min-w-0">
              {active === "providers" && (
                <DataTable
                  headers={["Code", t("aiSystem.fields.name"), "Base URL", t("ui.status"), ""]}
                  rows={data.providers.map((x) => [
                    x.code,
                    x.name,
                    <span key="u" className="break-all text-text-muted dark:text-text-muted">{x.baseUrl ?? "-"}</span>,
                    <StatusBadge key="s" on={x.isEnabled} />,
                    <EditButton key="e" onClick={() => setProviderForm(x)} />,
                  ])}
                />
              )}
              {active === "keys" && (
                <DataTable
                  headers={["Provider", t("aiSystem.fields.keyName"), "Key", t("ui.status"), ""]}
                  rows={data.providerKeys.map((x) => [
                    providerById.get(x.providerId)?.code ?? String(x.providerId),
                    x.name,
                    <KeyBadge key="k" hasKey={x.hasKey} />,
                    <StatusBadge key="s" on={x.isActive} />,
                    <EditButton key="e" onClick={() => setKeyForm({ ...x })} />,
                  ])}
                />
              )}
              {active === "models" && (
                <DataTable
                  headers={["Provider", "Model", "Type", "Max tokens", ""]}
                  rows={data.models.map((x) => [
                    providerById.get(x.providerId)?.code ?? String(x.providerId),
                    <span key="m">{x.modelCode}<span className="ml-1.5 text-xs text-text-muted dark:text-text-muted">{x.displayName}</span></span>,
                    <span key="t" className="whitespace-nowrap rounded-full bg-surface-subtle px-2 py-0.5 text-xs font-medium text-text-secondary dark:bg-surface-elevated dark:text-text-secondary">{x.modelType}</span>,
                    x.maxOutputTokens ?? "-",
                    <EditButton key="e" onClick={() => setModelForm(x)} />,
                  ])}
                />
              )}
              {active === "tasks" && (
                <DataTable
                  headers={["Code", t("aiSystem.fields.name"), "Type", t("ui.status"), ""]}
                  rows={data.tasks.map((x) => [
                    x.code,
                    x.name,
                    <span key="t" className="whitespace-nowrap rounded-full bg-surface-subtle px-2 py-0.5 text-xs font-medium text-text-secondary dark:bg-surface-elevated dark:text-text-secondary">{x.taskType}</span>,
                    <StatusBadge key="s" on={x.isEnabled} />,
                    <EditButton key="e" onClick={() => setTaskForm(x)} />,
                  ])}
                />
              )}
              {active === "prompts" && (
                <DataTable
                  headers={["Task", t("aiSystem.fields.name"), "Version", t("ui.status"), ""]}
                  rows={data.promptTemplates.map((x) => [
                    taskById.get(x.taskId)?.code ?? String(x.taskId),
                    x.name,
                    <span key="v" className="whitespace-nowrap rounded-full bg-surface-subtle px-2 py-0.5 text-xs font-medium text-text-secondary dark:bg-surface-elevated dark:text-text-secondary">v{x.version}</span>,
                    <StatusBadge key="s" on={x.isActive} />,
                    <EditButton key="e" onClick={() => setPromptForm(x)} />,
                  ])}
                />
              )}
              {active === "configs" && (
                <div className="min-w-0">
                  <div className="grid min-w-0 gap-2.5 border-b border-ui-border bg-surface-base/60 p-4 dark:border-ui-border dark:bg-surface-card/[0.02]">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-text-muted dark:text-text-muted">
                      <FlaskConical className="h-3.5 w-3.5" /> {t("aiSystem.quickTest")}
                    </div>
                    <OperationsFilterField label={t("aiSystem.testPromptPlaceholder")}><input
                      className={inputClass}
                      value={testPrompt}
                      onChange={(e) => setTestPrompt(e.target.value)}
                      placeholder={t("aiSystem.testPromptPlaceholder")}
                    /></OperationsFilterField>
                    {testResult ? (
                      <div
                        className={`break-words rounded-md px-3 py-2 text-xs font-medium ${
                          testOk
                            ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-400/20"
                            : "bg-surface-subtle text-text-secondary ring-1 ring-inset ring-slate-600/10 dark:bg-surface-elevated dark:text-text-secondary dark:ring-white/10"
                        }`}
                      >
                        {testResult}
                      </div>
                    ) : null}
                  </div>
                  <DataTable
                    headers={["Task", "Priority", "Provider / Model", "Key", "Status", "Temp / Tokens", ""]}
                    rows={[...data.taskConfigs].sort((a, b) => a.taskId - b.taskId || a.priority - b.priority || a.fallbackOrder - b.fallbackOrder || a.id - b.id).map((x) => [
                      taskById.get(x.taskId)?.code ?? String(x.taskId),
                      x.priority,
                      <span key="pm">
                        {providerById.get(x.providerId)?.code ?? x.providerId}
                        <span className="text-text-muted dark:text-text-muted"> / </span>
                        <span className="font-medium">{modelById.get(x.modelId)?.modelCode ?? x.modelId}</span>
                      </span>,
                      x.providerKeyId ? (providerKeyById.get(x.providerKeyId)?.name ?? String(x.providerKeyId)) : (
                        <span key="a" className="whitespace-nowrap rounded-full bg-surface-subtle px-2 py-0.5 text-xs font-medium text-text-secondary dark:bg-surface-elevated dark:text-text-secondary">{t("aiSystem.fields.autoPriorityMode")}</span>
                      ),
                      <StatusBadge key="status" on={x.isActive} />,
                      `${x.temperature} / ${x.maxTokens ?? "-"}`,
                      <div key="a" className="flex justify-center gap-1.5">
                        <EditButton onClick={() => setConfigForm(x)} />
                        <button
                          type="button"
                          onClick={() => testConfig(x.id)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-md border border-ui-border px-2 py-1 text-xs font-medium text-text-secondary transition hover:bg-surface-base dark:border-ui-border dark:text-text-secondary dark:hover:bg-surface-elevated"
                        >
                          <FlaskConical className="h-3.5 w-3.5" /> Test
                        </button>
                        {x.isActive && taskById.get(x.taskId)?.code === "vehicle_chatbot" &&
                          [...data.taskConfigs].filter(c => c.taskId === x.taskId && c.isActive)
                            .sort((a, b) => a.priority - b.priority || a.fallbackOrder - b.fallbackOrder || a.id - b.id)[0]?.id === x.id &&
                          data.taskConfigs.some(c => c.taskId === x.taskId && c.isActive && c.id !== x.id) && (
                          <button type="button" onClick={() => testConfig(x.id, true)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-ui-border px-2 py-1 text-xs font-medium text-text-secondary transition hover:bg-surface-base dark:border-ui-border dark:text-text-secondary dark:hover:bg-surface-elevated">
                            <FlaskConical className="h-3.5 w-3.5" /> {t("aiSystem.testFallbackButton")}
                          </button>
                        )}
                      </div>,
                    ])}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
        )}
      </div>
    </div>
  );
}

function EditButton({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation("admin");
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-ui-border px-2 py-1 text-xs font-medium text-text-secondary transition hover:bg-surface-base dark:border-ui-border dark:text-text-secondary dark:hover:bg-surface-elevated"
    >
      <Pencil className="h-3.5 w-3.5" /> {t("ui.edit")}
    </button>
  );
}

function DataTable({ headers, rows }: { headers: string[]; rows: ReactNode[][] }) {
  const { t } = useTranslation("admin");
  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 p-10 text-text-muted dark:text-text-muted">
        <Inbox className="h-8 w-8" strokeWidth={1.5} />
        <p className="text-sm font-medium">{t("ui.noData")}</p>
      </div>
    );
  }
  return (
    <div className="ops-table-scroll overflow-x-auto">
    <table className="ops-data-table w-full text-sm">
      <thead>
        <tr className="border-b border-ui-border bg-surface-base/60 dark:border-ui-border dark:bg-surface-card/[0.02]">
          {headers.map((h, i) => (
            <th
              key={h || i}
              aria-label={!h ? t("ui.actions") : undefined}
              className={`whitespace-nowrap px-4 py-2.5 align-middle text-caption font-semibold uppercase tracking-wide text-text-muted dark:text-text-muted ${
                i === headers.length - 1 ? "text-center" : "text-left"
              }`}
            >
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-ui-border dark:divide-white/10">
        {rows.map((row, index) => (
          <tr key={index} className="transition hover:bg-surface-base/70 dark:hover:bg-surface-card/[0.03]">
            {row.map((cell, cellIndex) => (
              <td
                key={cellIndex}
                className={`px-4 py-3 align-middle text-text-secondary dark:text-text-secondary ${
                  cellIndex === row.length - 1 ? "text-center" : "text-left"
                } ${cellIndex === 0 ? "font-medium text-text-primary dark:text-white" : ""}`}
              >
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
    </div>
  );
}
