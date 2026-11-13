import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertTriangle, FlaskConical, Save, Wrench } from "lucide-react";
import Button from "@/components/common/Button";
import {
  CapabilityChip,
  Drawer,
  Field,
  ToggleRow,
  inputClass,
} from "@/features/aiSystem/components/AiSystemUi";
import {
  defaultConfigForm,
  type AiConfigTestState,
  type AiSystemMaps,
} from "@/features/aiSystem/aiSystemModel";
import type { AiSystemConfig, AiTaskConfig } from "@/features/aiSystem/types";

export type TaskConfigDrawerProps = {
  open: boolean;
  initial: Partial<AiTaskConfig> | null;
  data: AiSystemConfig;
  maps: AiSystemMaps;
  saving: boolean;
  error?: string;
  testState?: AiConfigTestState;
  onClose: () => void;
  onSubmit: (value: Partial<AiTaskConfig>) => void;
  onTest: (configId: number, prompt: string, fallback?: boolean) => void;
};

export default function TaskConfigDrawer({
  open,
  initial,
  data,
  maps,
  saving,
  error,
  testState,
  onClose,
  onSubmit,
  onTest,
}: TaskConfigDrawerProps) {
  const { t } = useTranslation("admin");
  const [form, setForm] = useState<Partial<AiTaskConfig>>(defaultConfigForm);
  const [baseline, setBaseline] = useState<Partial<AiTaskConfig>>(defaultConfigForm);
  const [localError, setLocalError] = useState("");
  const [testPrompt, setTestPrompt] = useState("Return JSON health check.");
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    if (!open) return;
    const next = { ...defaultConfigForm, ...(initial ?? {}) };
    setForm(next);
    setBaseline(next);
    setLocalError("");
    setTestPrompt("Return JSON health check.");
    setFallback(false);
  }, [initial, open]);

  const dirty = JSON.stringify(form) !== JSON.stringify(baseline);
  const editing = !!form.id;
  const task = form.taskId ? maps.taskById.get(form.taskId) : undefined;
  const isVehicleChatbot = task?.code === "vehicle_chatbot";

  const models = useMemo(
    () =>
      data.models.filter(
        (model) =>
          (!form.providerId || model.providerId === form.providerId) &&
          (!isVehicleChatbot ||
            (model.isEnabled && model.modelType === "chat" && model.supportsJson)),
      ),
    [data.models, form.providerId, isVehicleChatbot],
  );

  const stepModels = useMemo(
    () =>
      data.models.filter(
        (model) =>
          model.providerId === form.providerId &&
          model.isEnabled &&
          model.modelType === "chat" &&
          model.supportsTools,
      ),
    [data.models, form.providerId],
  );

  const providerKeys = useMemo(
    () =>
      data.providerKeys.filter(
        (key) =>
          (!form.providerId || key.providerId === form.providerId) && key.isActive && key.hasKey,
      ),
    [data.providerKeys, form.providerId],
  );

  const promptTemplates = useMemo(
    () =>
      data.promptTemplates.filter(
        (prompt) => prompt.isActive && (!form.taskId || prompt.taskId === form.taskId),
      ),
    [data.promptTemplates, form.taskId],
  );

  const selectedModel = form.modelId ? maps.modelById.get(form.modelId) : undefined;
  const canTestFallback =
    editing &&
    isVehicleChatbot &&
    data.taskConfigs.some(
      (config) => config.taskId === form.taskId && config.isActive && config.id !== form.id,
    );

  function submit() {
    if (!form.taskId || !form.providerId || !form.modelId) {
      setLocalError(t("aiSystem.drawer.requiredFields"));
      return;
    }
    setLocalError("");
    onSubmit({ ...form, stepModel: form.stepModel?.trim() || null, stopSequences: form.stopSequences?.trim() || null });
  }

  function testNow(useFallback: boolean) {
    if (!form.id) return;
    setFallback(useFallback);
    onTest(form.id, testPrompt, useFallback);
  }

  return (
    <Drawer
      open={open}
      width="lg"
      title={
        editing
          ? t("aiSystem.editTitle", { name: t("aiSystem.sections.configs") })
          : t("aiSystem.addTitle", { name: t("aiSystem.sections.configs") })
      }
      description={t("aiSystem.routing.drawerDescription")}
      onClose={onClose}
      dirty={dirty}
      error={localError || error}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={!editing || testState?.status === "loading"}
              onClick={() => testNow(false)}
            >
              <FlaskConical className="h-3.5 w-3.5" />
              {testState?.status === "loading" ? t("aiSystem.testing") : t("aiSystem.routing.test")}
            </Button>
            {canTestFallback ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={testState?.status === "loading"}
                onClick={() => testNow(true)}
              >
                {t("aiSystem.testFallbackButton")}
              </Button>
            ) : null}
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={onClose}>
              {t("ui.cancel")}
            </Button>
            <Button type="button" size="sm" isLoading={saving} onClick={submit}>
              <Save className="h-4 w-4" />
              {editing ? t("aiSystem.update") : t("aiSystem.createNew")}
            </Button>
          </div>
        </div>
      }
    >
      <div className="grid min-w-0 gap-4">
        {editing ? (
          <div className="grid min-w-0 gap-2 rounded-xl border border-ui-border bg-surface-base/40 p-3 dark:bg-surface-elevated/30">
            <Field label={t("aiSystem.drawer.testPrompt")}>
              <input
                className={inputClass}
                value={testPrompt}
                onChange={(event) => setTestPrompt(event.target.value)}
                placeholder={t("aiSystem.testPromptPlaceholder")}
              />
            </Field>
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              {testState ? (
                testState.status === "loading" ? (
                  <span className="font-medium text-brand-700 dark:text-brand-300">{t("aiSystem.testing")}</span>
                ) : (
                  <span
                    className={
                      testState.ok
                        ? "font-medium text-emerald-700 dark:text-emerald-300"
                        : "font-medium text-rose-700 dark:text-rose-300"
                    }
                    title={testState.message}
                  >
                    {testState.ok ? t("aiSystem.test.ok") : t("aiSystem.test.failedShort")}
                    {typeof testState.latencyMs === "number" ? ` · ${testState.latencyMs}ms` : ""}
                    {testState.provider && testState.model ? ` · ${testState.provider}/${testState.model}` : ""}
                    {fallback ? ` · ${t("aiSystem.testFallbackButton")}` : ""}
                  </span>
                )
              ) : (
                <span className="text-text-muted">{t("aiSystem.drawer.testHint")}</span>
              )}
            </div>
          </div>
        ) : null}

        <fieldset className="min-w-0 space-y-3">
          <legend className="text-xs font-bold uppercase tracking-wide text-text-muted">
            {t("aiSystem.drawer.routingSection")}
          </legend>
          <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            <Field label={t("aiSystem.fields.task")}>
              <select
                className={inputClass}
                value={form.taskId ?? ""}
                onChange={(event) =>
                  setForm({
                    ...form,
                    taskId: event.target.value ? Number(event.target.value) : undefined,
                    modelId: undefined,
                    promptTemplateId: null,
                  })
                }
              >
                <option value="">{t("aiSystem.fields.chooseTask")}</option>
                {data.tasks.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.code}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("aiSystem.fields.provider")}>
              <select
                className={inputClass}
                value={form.providerId ?? ""}
                onChange={(event) =>
                  setForm({
                    ...form,
                    providerId: event.target.value ? Number(event.target.value) : undefined,
                    modelId: undefined,
                    providerKeyId: null,
                    stepModel: null,
                  })
                }
              >
                <option value="">{t("aiSystem.fields.chooseProvider")}</option>
                {data.providers.map((provider) => (
                  <option key={provider.id} value={provider.id}>
                    {provider.name} · {provider.code}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field
            label={t("aiSystem.fields.modelCompletion")}
            hint={isVehicleChatbot ? t("aiSystem.routing.vehicleChatbotHint") : undefined}
          >
            <select
              className={inputClass}
              value={form.modelId ?? ""}
              onChange={(event) =>
                setForm({ ...form, modelId: event.target.value ? Number(event.target.value) : undefined })
              }
            >
              <option value="">{t("aiSystem.fields.chooseModel")}</option>
              {models.map((model) => (
                <option key={model.id} value={model.id}>
                  {model.modelCode}
                  {model.supportsTools ? " · Tools" : ""}
                </option>
              ))}
            </select>
          </Field>

          {isVehicleChatbot ? (
            <Field label={t("aiSystem.fields.stepModel")} hint={t("aiSystem.routing.stepModelHint")}>
              <select
                className={inputClass}
                value={form.stepModel ?? ""}
                onChange={(event) => setForm({ ...form, stepModel: event.target.value || null })}
              >
                <option value="">{t("aiSystem.fields.stepModelFallback")}</option>
                {stepModels.map((model) => (
                  <option key={model.id} value={model.modelCode}>
                    {model.modelCode}
                  </option>
                ))}
              </select>
            </Field>
          ) : null}

          <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            <Field label={t("aiSystem.fields.apiKey")} hint={t("aiSystem.fields.apiKeyHelp")}>
              <select
                className={inputClass}
                value={form.providerKeyId ?? ""}
                onChange={(event) =>
                  setForm({
                    ...form,
                    providerKeyId: event.target.value ? Number(event.target.value) : null,
                  })
                }
              >
                <option value="">{t("aiSystem.fields.autoPriorityMode")}</option>
                {providerKeys.map((key) => (
                  <option key={key.id} value={key.id}>
                    {key.name} · p{key.priority}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("aiSystem.fields.prompt")}>
              <select
                className={inputClass}
                value={form.promptTemplateId ?? ""}
                onChange={(event) =>
                  setForm({
                    ...form,
                    promptTemplateId: event.target.value ? Number(event.target.value) : null,
                  })
                }
              >
                <option value="">{t("aiSystem.fields.noPrompt")}</option>
                {promptTemplates.map((prompt) => (
                  <option key={prompt.id} value={prompt.id}>
                    {prompt.name} v{prompt.version}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          {selectedModel ? (
            <div className="flex flex-wrap gap-1.5">
              {selectedModel.supportsJson ? <CapabilityChip tone="brand">JSON</CapabilityChip> : null}
              {selectedModel.supportsTools ? (
                <CapabilityChip tone="brand">
                  <Wrench className="mr-1 h-3 w-3" /> Tools
                </CapabilityChip>
              ) : null}
              {selectedModel.supportsStreaming ? <CapabilityChip>Stream</CapabilityChip> : null}
            </div>
          ) : null}
        </fieldset>

        <fieldset className="min-w-0 space-y-3 border-t border-ui-border pt-4">
          <legend className="text-xs font-bold uppercase tracking-wide text-text-muted">
            {t("aiSystem.drawer.parametersSection")}
          </legend>
          <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            <Field label={t("aiSystem.fields.temperature")}>
              <input
                className={inputClass}
                type="number"
                step="0.1"
                min={0}
                max={2}
                value={form.temperature ?? 0}
                onChange={(event) => setForm({ ...form, temperature: Number(event.target.value) })}
              />
            </Field>
            <Field label={t("aiSystem.fields.topP")}>
              <input
                className={inputClass}
                type="number"
                step="0.1"
                min={0}
                max={1}
                value={form.topP ?? 1}
                onChange={(event) => setForm({ ...form, topP: Number(event.target.value) })}
              />
            </Field>
            <Field label={t("aiSystem.fields.topK")}>
              <input
                className={inputClass}
                type="number"
                min={0}
                value={form.topK ?? ""}
                onChange={(event) =>
                  setForm({ ...form, topK: event.target.value ? Number(event.target.value) : null })
                }
              />
            </Field>
            <Field label={t("aiSystem.fields.maxTokens")}>
              <input
                className={inputClass}
                type="number"
                min={0}
                value={form.maxTokens ?? ""}
                onChange={(event) =>
                  setForm({ ...form, maxTokens: event.target.value ? Number(event.target.value) : null })
                }
              />
            </Field>
            <Field label={t("aiSystem.fields.responseFormat")}>
              <select
                className={inputClass}
                value={form.responseFormat ?? "json_object"}
                onChange={(event) => setForm({ ...form, responseFormat: event.target.value })}
              >
                <option value="json_object">json_object</option>
                <option value="text">text</option>
                {form.responseFormat && !["json_object", "text"].includes(form.responseFormat) ? (
                  <option value={form.responseFormat}>{form.responseFormat}</option>
                ) : null}
              </select>
            </Field>
            <Field label={t("aiSystem.fields.stopSequences")} hint={t("aiSystem.routing.stopSequencesHint")}>
              <input
                className={inputClass}
                value={form.stopSequences ?? ""}
                onChange={(event) => setForm({ ...form, stopSequences: event.target.value })}
              />
            </Field>
          </div>
        </fieldset>

        <fieldset className="min-w-0 space-y-3 border-t border-ui-border pt-4">
          <legend className="text-xs font-bold uppercase tracking-wide text-text-muted">
            {t("aiSystem.drawer.advancedSection")}
          </legend>
          <div className="grid min-w-0 gap-3 sm:grid-cols-3">
            <Field label={t("aiSystem.fields.priority")} hint={t("aiSystem.fields.priorityHelp")}>
              <input
                className={inputClass}
                type="number"
                value={form.priority ?? 100}
                onChange={(event) => setForm({ ...form, priority: Number(event.target.value) })}
              />
            </Field>
            <Field label={t("aiSystem.fields.fallbackOrder")} hint={t("aiSystem.routing.fallbackOrderHint")}>
              <input
                className={inputClass}
                type="number"
                value={form.fallbackOrder ?? 1}
                onChange={(event) => setForm({ ...form, fallbackOrder: Number(event.target.value) })}
              />
            </Field>
            <Field label={t("aiSystem.fields.timeoutSeconds")}>
              <input
                className={inputClass}
                type="number"
                min={1}
                value={form.timeoutSeconds ?? 30}
                onChange={(event) => setForm({ ...form, timeoutSeconds: Number(event.target.value) })}
              />
            </Field>
          </div>
          <ToggleRow
            checked={form.isActive ?? true}
            onChange={(checked) => setForm({ ...form, isActive: checked })}
            label={t("aiSystem.fields.enableConfig")}
          />
          {isVehicleChatbot && selectedModel && !selectedModel.supportsTools ? (
            <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-amber-700 dark:text-amber-300">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {t("aiSystem.routing.modelToolsWarning")}
            </p>
          ) : null}
        </fieldset>
      </div>
    </Drawer>
  );
}
