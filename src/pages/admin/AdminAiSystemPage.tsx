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
import { isAxiosError } from "axios";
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
  description: string;
  icon: LucideIcon;
};

const sections: SectionMeta[] = [
  { key: "providers", label: "Providers", description: "Nhà cung cấp LLM / embedding.", icon: Server },
  { key: "keys", label: "API keys", description: "Key gọi provider, ưu tiên theo priority.", icon: KeyRound },
  { key: "models", label: "Models", description: "Model thuộc từng provider.", icon: Boxes },
  { key: "tasks", label: "Tasks", description: "Tác vụ AI: parser, embedding, reranker...", icon: ListTodo },
  { key: "prompts", label: "Prompts", description: "System prompt theo từng task.", icon: FileText },
  { key: "configs", label: "Task configs", description: "Ghép task + provider + model + key + tham số.", icon: SlidersHorizontal },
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
    <label className="grid min-w-0 gap-1 text-xs font-semibold text-slate-500">
      {label}
      {children}
    </label>
  );
}

function StatusBadge({ on, onText = "Bật", offText = "Tắt" }: { on: boolean; onText?: string; offText?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-bold ${
        on ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" : "bg-slate-100 text-slate-500 ring-1 ring-slate-200"
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${on ? "bg-emerald-500" : "bg-slate-400"}`} />
      {on ? onText : offText}
    </span>
  );
}

function KeyBadge({ hasKey }: { hasKey: boolean }) {
  return hasKey ? (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
      <CheckCircle2 className="h-3 w-3" /> Có key
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-700 ring-1 ring-amber-200">
      <XCircle className="h-3 w-3" /> Chưa có
    </span>
  );
}

const inputClass =
  "h-10 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-brand-500";
const textareaClass =
  "min-h-[88px] w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-brand-500";

export default function AdminAiSystemPage() {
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
      showMessage("Không tải được cấu hình AI.", "error");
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
      showMessage("Đã lưu cấu hình AI.", "success");
      await load(false);
    } catch (error) {
      const detail = isAxiosError(error) ? error.response?.data : null;
      showMessage(Array.isArray(detail?.errors) ? detail.errors.join(" ") : detail?.message ?? "Không lưu được cấu hình AI.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function testConfig(id: number, fallback = false) {
    setTestResult("Đang test...");
    try {
      const result = await testAiTaskConfig(id, testPrompt, fallback);
      setTestResult(`${result?.ok ? "OK" : "FAIL"} · ${result?.provider}/${result?.model} · ${result?.latencyMs}ms · ${result?.message}`);
    } catch (error) {
      const detail = isAxiosError(error) ? error.response?.data : null;
      setTestResult(Array.isArray(detail?.errors) ? detail.errors.join(" ") : detail?.message ?? "Test thất bại.");
    }
  }

  const testOk = testResult.startsWith("OK");

  return (
    <div className="min-w-0 space-y-5">
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-600">
            <Bot className="h-3.5 w-3.5" /> Admin
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">Hệ thống AI</h1>
          <p className="mt-1 text-sm text-slate-500">Cấu hình provider, model, task, prompt và tham số chạy AI.</p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 disabled:opacity-60"
        >
          <RefreshCw className="h-4 w-4" /> {loading ? "Đang tải..." : "Tải lại"}
        </button>
      </div>

      <div className="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Providers", value: counts.providers },
          { label: "API keys", value: counts.keys },
          { label: "Models", value: counts.models },
          { label: "Task configs", value: counts.configs },
        ].map((stat) => (
          <div key={stat.label} className="min-w-0 rounded-xl border border-slate-200 bg-white px-4 py-3">
            <p className="text-2xl font-bold text-slate-900">{stat.value}</p>
            <p className="truncate text-xs font-semibold text-slate-500">{stat.label}</p>
          </div>
        ))}
      </div>

      {message ? (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-semibold ${
            messageType === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {message}
        </div>
      ) : null}

      <div className="flex min-w-0 gap-2 overflow-x-auto pb-1">
        {sections.map((item) => {
          const Icon = item.icon;
          const isActive = active === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setActive(item.key)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold ${
                isActive
                  ? "bg-brand-600 text-white"
                  : "border border-slate-200 bg-white text-slate-600"
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold leading-none ${
                  isActive ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
                }`}
              >
                {counts[item.key]}
              </span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm font-semibold text-slate-500">
          Đang tải cấu hình...
        </div>
      ) : (
        <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[400px_minmax(0,1fr)]">
          <div className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-100 bg-slate-50 px-4 py-3">
              <div className="flex min-w-0 items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2 text-sm font-bold text-slate-900">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                    <ActiveIcon className="h-4 w-4" />
                  </span>
                  <span className="truncate">{editingId ? `Sửa ${activeMeta.label}` : `Thêm ${activeMeta.label}`}</span>
                </div>
                {editingId ? (
                  <button
                    type="button"
                    onClick={() => resetForm(active)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-slate-500"
                  >
                    <X className="h-3.5 w-3.5" /> Tạo mới
                  </button>
                ) : null}
              </div>
              <p className="mt-1 text-xs text-slate-500">{activeMeta.description}</p>
            </div>

            <div className="min-w-0 p-4">
              {active === "providers" ? (
                <div className="grid min-w-0 gap-3">
                  <Field label="Code"><input className={inputClass} value={providerForm.code ?? ""} onChange={(e) => setProviderForm({ ...providerForm, code: e.target.value })} placeholder="vd: openrouter" /></Field>
                  <Field label="Tên"><input className={inputClass} value={providerForm.name ?? ""} onChange={(e) => setProviderForm({ ...providerForm, name: e.target.value })} placeholder="vd: OpenRouter" /></Field>
                  <Field label="Base URL"><input className={inputClass} value={providerForm.baseUrl ?? ""} onChange={(e) => setProviderForm({ ...providerForm, baseUrl: e.target.value })} placeholder="https://..." /></Field>
                  <label className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-600">
                    <input type="checkbox" checked={providerForm.isEnabled ?? true} onChange={(e) => setProviderForm({ ...providerForm, isEnabled: e.target.checked })} className="h-4 w-4 accent-brand-600" /> Bật provider
                  </label>
                </div>
              ) : active === "keys" ? (
                <div className="grid min-w-0 gap-3">
                  <Field label="Provider"><select className={inputClass} value={keyForm.providerId ?? ""} onChange={(e) => setKeyForm({ ...keyForm, providerId: Number(e.target.value) })}><option value="">Chọn provider</option>{data.providers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
                  <Field label="Tên key"><input className={inputClass} value={keyForm.name ?? ""} onChange={(e) => setKeyForm({ ...keyForm, name: e.target.value })} placeholder="vd: openrouter-chinh" /></Field>
                  <Field label="API key"><input className={inputClass} type="password" value={keyForm.apiKey ?? ""} onChange={(e) => setKeyForm({ ...keyForm, apiKey: e.target.value })} placeholder="Để trống nếu không đổi key" /></Field>
                  <Field label="Priority (thấp = ưu tiên)"><input className={inputClass} type="number" value={keyForm.priority ?? 100} onChange={(e) => setKeyForm({ ...keyForm, priority: Number(e.target.value) })} /></Field>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={keyForm.isActive ?? true} onChange={(e) => setKeyForm({ ...keyForm, isActive: e.target.checked })} /> Bật API key</label>
                </div>
              ) : active === "models" ? (
                <div className="grid min-w-0 gap-3">
                  <Field label="Provider"><select className={inputClass} value={modelForm.providerId ?? ""} onChange={(e) => setModelForm({ ...modelForm, providerId: Number(e.target.value) })}><option value="">Chọn provider</option>{data.providers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
                  <Field label="Model code"><input className={inputClass} value={modelForm.modelCode ?? ""} onChange={(e) => setModelForm({ ...modelForm, modelCode: e.target.value })} placeholder="vd: openai/gpt-4o-mini" /></Field>
                  <Field label="Tên hiển thị"><input className={inputClass} value={modelForm.displayName ?? ""} onChange={(e) => setModelForm({ ...modelForm, displayName: e.target.value })} /></Field>
                  <Field label="Type"><input className={inputClass} value={modelForm.modelType ?? "chat"} onChange={(e) => setModelForm({ ...modelForm, modelType: e.target.value })} placeholder="chat / embedding" /></Field>
                  <Field label="Max output tokens"><input className={inputClass} type="number" value={modelForm.maxOutputTokens ?? ""} onChange={(e) => setModelForm({ ...modelForm, maxOutputTokens: e.target.value ? Number(e.target.value) : null })} /></Field>
                  <label className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-600">
                    <input type="checkbox" checked={modelForm.supportsJson ?? false} onChange={(e) => setModelForm({ ...modelForm, supportsJson: e.target.checked })} className="h-4 w-4 accent-brand-600" /> Hỗ trợ JSON mode
                  </label>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={modelForm.supportsTools ?? false} onChange={e => setModelForm({ ...modelForm, supportsTools: e.target.checked })} /> Hỗ trợ tool calling (bắt buộc cho agent)</label>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={modelForm.isEnabled ?? true} onChange={(e) => setModelForm({ ...modelForm, isEnabled: e.target.checked })} /> Bật model</label>
                </div>
              ) : active === "tasks" ? (
                <div className="grid min-w-0 gap-3">
                  <Field label="Code"><input className={inputClass} value={taskForm.code ?? ""} onChange={(e) => setTaskForm({ ...taskForm, code: e.target.value })} placeholder="vd: query_parser" /></Field>
                  <Field label="Tên"><input className={inputClass} value={taskForm.name ?? ""} onChange={(e) => setTaskForm({ ...taskForm, name: e.target.value })} /></Field>
                  <Field label="Task type"><input className={inputClass} value={taskForm.taskType ?? "chat"} onChange={(e) => setTaskForm({ ...taskForm, taskType: e.target.value })} placeholder="chat / embedding / parser..." /></Field>
                  <Field label="Mô tả"><textarea className={textareaClass} value={taskForm.description ?? ""} onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })} /></Field>
                </div>
              ) : active === "prompts" ? (
                <div className="grid min-w-0 gap-3">
                  <Field label="Task"><select className={inputClass} value={promptForm.taskId ?? ""} onChange={(e) => setPromptForm({ ...promptForm, taskId: Number(e.target.value) })}><option value="">Chọn task</option>{data.tasks.map((t) => <option key={t.id} value={t.id}>{t.code}</option>)}</select></Field>
                  <Field label="Tên"><input className={inputClass} value={promptForm.name ?? ""} onChange={(e) => setPromptForm({ ...promptForm, name: e.target.value })} /></Field>
                  <Field label="Version"><input className={inputClass} type="number" value={promptForm.version ?? 1} onChange={(e) => setPromptForm({ ...promptForm, version: Number(e.target.value) })} /></Field>
                  <Field label="System prompt"><textarea className={textareaClass} value={promptForm.systemPrompt ?? ""} onChange={(e) => setPromptForm({ ...promptForm, systemPrompt: e.target.value })} /></Field>
                  <Field label="Output schema"><textarea className={textareaClass} value={promptForm.outputSchema ?? ""} onChange={(e) => setPromptForm({ ...promptForm, outputSchema: e.target.value })} /></Field>
                </div>
              ) : (
                <div className="grid min-w-0 gap-3">
                  <Field label="Task"><select className={inputClass} value={configForm.taskId ?? ""} onChange={(e) => setConfigForm({ ...configForm, taskId: Number(e.target.value), modelId: undefined, promptTemplateId: null })}><option value="">Chọn task</option>{data.tasks.map((t) => <option key={t.id} value={t.id}>{t.code}</option>)}</select></Field>
                  <Field label="Provider"><select className={inputClass} value={configForm.providerId ?? ""} onChange={(e) => setConfigForm({ ...configForm, providerId: Number(e.target.value), modelId: undefined, providerKeyId: null })}><option value="">Chọn provider</option>{data.providers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
                  <Field label="Model hoàn tất"><select className={inputClass} value={configForm.modelId ?? ""} onChange={(e) => setConfigForm({ ...configForm, modelId: Number(e.target.value) })}><option value="">Chọn model</option>{data.models.filter((m) => (!configForm.providerId || m.providerId === configForm.providerId) && (taskById.get(configForm.taskId ?? 0)?.code !== "vehicle_chatbot" || (m.isEnabled && m.modelType === "chat" && m.supportsJson))).map((m) => <option key={m.id} value={m.id}>{m.modelCode}{m.supportsTools ? " · Tools" : ""}</option>)}</select></Field>
                  {taskById.get(configForm.taskId ?? 0)?.code === "vehicle_chatbot" && <Field label="Model lập bước (agent)"><select className={inputClass} value={configForm.stepModel ?? ""} onChange={e => setConfigForm({ ...configForm, stepModel: e.target.value || null })}><option value="">Dùng cùng model hoàn tất</option>{data.models.filter(m => m.providerId === configForm.providerId && m.isEnabled && m.modelType === "chat" && m.supportsTools).map(m => <option key={m.id} value={m.modelCode}>{m.modelCode}</option>)}</select></Field>}
                  <Field label="API key"><select className={inputClass} value={configForm.providerKeyId ?? ""} onChange={(e) => setConfigForm({ ...configForm, providerKeyId: e.target.value ? Number(e.target.value) : null })}><option value="">Auto theo priority</option>{data.providerKeys.filter((k) => (!configForm.providerId || k.providerId === configForm.providerId) && k.isActive && k.hasKey).map((k) => <option key={k.id} value={k.id}>{k.name} · p{k.priority}</option>)}</select></Field>
                  <Field label="Prompt"><select className={inputClass} value={configForm.promptTemplateId ?? ""} onChange={(e) => setConfigForm({ ...configForm, promptTemplateId: e.target.value ? Number(e.target.value) : null })}><option value="">Không dùng</option>{data.promptTemplates.filter((p) => p.isActive && (!configForm.taskId || p.taskId === configForm.taskId)).map((p) => <option key={p.id} value={p.id}>{p.name} v{p.version}</option>)}</select></Field>
                  <div className="grid min-w-0 grid-cols-1 gap-3 min-[480px]:grid-cols-2">
                    <Field label="Temperature"><input className={inputClass} type="number" step="0.1" value={configForm.temperature ?? 0} onChange={(e) => setConfigForm({ ...configForm, temperature: Number(e.target.value) })} /></Field>
                    <Field label="Top P"><input className={inputClass} type="number" step="0.1" value={configForm.topP ?? 1} onChange={(e) => setConfigForm({ ...configForm, topP: Number(e.target.value) })} /></Field>
                    <Field label="Max tokens"><input className={inputClass} type="number" value={configForm.maxTokens ?? ""} onChange={(e) => setConfigForm({ ...configForm, maxTokens: e.target.value ? Number(e.target.value) : null })} /></Field>
                    <Field label="Timeout (s)"><input className={inputClass} type="number" value={configForm.timeoutSeconds ?? 30} onChange={(e) => setConfigForm({ ...configForm, timeoutSeconds: Number(e.target.value) })} /></Field>
                    <Field label="Priority (thấp = ưu tiên)"><input className={inputClass} type="number" value={configForm.priority ?? 100} onChange={(e) => setConfigForm({ ...configForm, priority: Number(e.target.value) })} /></Field>
                    <p className="text-xs text-slate-500 min-[480px]:col-span-2">Priority nhỏ hơn chạy trước. Nếu trùng: FallbackOrder, rồi ID. Auto thử key đang bật theo priority; chọn key cụ thể sẽ thử key đó trước.</p>
                  </div>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={configForm.isActive ?? true} onChange={(e) => setConfigForm({ ...configForm, isActive: e.target.checked })} /> Bật cấu hình</label>
                </div>
              )}

              <button
                type="button"
                disabled={saving}
                onClick={() => save(active)}
                className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-bold text-white disabled:opacity-60"
              >
                {editingId ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                {saving ? "Đang lưu..." : editingId ? "Cập nhật" : "Thêm mới"}
              </button>
            </div>
          </div>

          <div className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="flex min-w-0 items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-4 py-3">
              <div className="flex min-w-0 items-center gap-2 text-sm font-bold text-slate-900">
                <Bot className="h-4 w-4 shrink-0 text-brand-600" />
                <span className="truncate">Danh sách {activeMeta.label}</span>
                <span className="shrink-0 rounded-full bg-slate-200/70 px-2 py-0.5 text-[11px] font-bold text-slate-600">{counts[active]}</span>
              </div>
            </div>
            <div className="min-w-0">
              {active === "providers" && (
                <DataTable
                  headers={["Code", "Tên", "Base URL", "Trạng thái", ""]}
                  rows={data.providers.map((x) => [
                    x.code,
                    x.name,
                    <span key="u" className="break-all text-slate-500">{x.baseUrl ?? "-"}</span>,
                    <StatusBadge key="s" on={x.isEnabled} />,
                    <EditButton key="e" onClick={() => setProviderForm(x)} />,
                  ])}
                />
              )}
              {active === "keys" && (
                <DataTable
                  headers={["Provider", "Tên key", "Key", "Trạng thái", ""]}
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
                    <span key="m">{x.modelCode}<span className="ml-1.5 text-xs font-normal text-slate-400">{x.displayName}</span></span>,
                    <span key="t" className="whitespace-nowrap rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">{x.modelType}</span>,
                    x.maxOutputTokens ?? "-",
                    <EditButton key="e" onClick={() => setModelForm(x)} />,
                  ])}
                />
              )}
              {active === "tasks" && (
                <DataTable
                  headers={["Code", "Tên", "Type", "Trạng thái", ""]}
                  rows={data.tasks.map((x) => [
                    x.code,
                    x.name,
                    <span key="t" className="whitespace-nowrap rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">{x.taskType}</span>,
                    <StatusBadge key="s" on={x.isEnabled} />,
                    <EditButton key="e" onClick={() => setTaskForm(x)} />,
                  ])}
                />
              )}
              {active === "prompts" && (
                <DataTable
                  headers={["Task", "Tên", "Version", "Trạng thái", ""]}
                  rows={data.promptTemplates.map((x) => [
                    taskById.get(x.taskId)?.code ?? String(x.taskId),
                    x.name,
                    <span key="v" className="whitespace-nowrap rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">v{x.version}</span>,
                    <StatusBadge key="s" on={x.isActive} />,
                    <EditButton key="e" onClick={() => setPromptForm(x)} />,
                  ])}
                />
              )}
              {active === "configs" && (
                <div className="min-w-0">
                  <div className="grid min-w-0 gap-2 border-b border-slate-100 bg-slate-50/40 p-4">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                      <FlaskConical className="h-3.5 w-3.5" /> Test nhanh config
                    </div>
                    <input
                      className={inputClass}
                      value={testPrompt}
                      onChange={(e) => setTestPrompt(e.target.value)}
                      placeholder="Nhập prompt để test..."
                    />
                    {testResult ? (
                      <div
                        className={`break-words rounded-lg px-3 py-2 text-xs font-semibold ${
                          testOk ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" : "bg-slate-100 text-slate-600 ring-1 ring-slate-200"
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
                        <span className="text-slate-400"> / </span>
                        <span className="font-semibold">{modelById.get(x.modelId)?.modelCode ?? x.modelId}</span>
                      </span>,
                      x.providerKeyId ? (providerKeyById.get(x.providerKeyId)?.name ?? String(x.providerKeyId)) : (
                        <span key="a" className="whitespace-nowrap rounded-md bg-brand-50 px-2 py-0.5 text-xs font-bold text-brand-700">Auto priority</span>
                      ),
                      <StatusBadge key="status" on={x.isActive} />,
                      `${x.temperature} / ${x.maxTokens ?? "-"}`,
                      <div key="a" className="flex justify-end gap-1.5">
                        <EditButton onClick={() => setConfigForm(x)} />
                        <button
                          type="button"
                          onClick={() => testConfig(x.id)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-bold text-slate-600"
                        >
                          <FlaskConical className="h-3.5 w-3.5" /> Test
                        </button>
                        {x.isActive && taskById.get(x.taskId)?.code === "vehicle_chatbot" &&
                          [...data.taskConfigs].filter(c => c.taskId === x.taskId && c.isActive)
                            .sort((a, b) => a.priority - b.priority || a.fallbackOrder - b.fallbackOrder || a.id - b.id)[0]?.id === x.id &&
                          data.taskConfigs.some(c => c.taskId === x.taskId && c.isActive && c.id !== x.id) && (
                          <button type="button" onClick={() => testConfig(x.id, true)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-bold text-slate-600">
                            <FlaskConical className="h-3.5 w-3.5" /> Test fallback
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
  );
}

function EditButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-bold text-slate-600"
    >
      <Pencil className="h-3.5 w-3.5" /> Sửa
    </button>
  );
}

function DataTable({ headers, rows }: { headers: string[]; rows: ReactNode[][] }) {
  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 p-10 text-slate-400">
        <Inbox className="h-8 w-8" />
        <p className="text-sm font-semibold">Chưa có dữ liệu.</p>
      </div>
    );
  }
  return (
    <div className="overflow-x-auto">
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-slate-100 bg-slate-50">
          {headers.map((h, i) => (
            <th
              key={h || i}
              className={`px-4 py-2.5 text-left align-top text-[11px] font-bold uppercase tracking-wide text-slate-400 ${
                i === headers.length - 1 ? "text-right" : ""
              }`}
            >
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {rows.map((row, index) => (
          <tr key={index}>
            {row.map((cell, cellIndex) => (
              <td
                key={cellIndex}
                className={`px-4 py-3 align-top text-slate-700 ${
                  cellIndex === row.length - 1 ? "text-right" : ""
                } ${cellIndex === 0 ? "font-bold text-slate-900" : ""}`}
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
