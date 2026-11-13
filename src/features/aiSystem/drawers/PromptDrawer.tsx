import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Braces, FileJson, Save, ScrollText } from "lucide-react";
import Button from "@/components/common/Button";
import {
  CapabilityChip,
  Drawer,
  Field,
  ToggleRow,
  inputClass,
  textareaClass,
} from "@/features/aiSystem/components/AiSystemUi";
import {
  defaultPromptForm,
  estimateTokens,
  promptVariableNames,
} from "@/features/aiSystem/aiSystemModel";
import type { AiPromptTemplate, AiTask } from "@/features/aiSystem/types";
import { cn } from "@/utils/cn";

type PromptTab = "system" | "user" | "schema";

export type PromptDrawerProps = {
  open: boolean;
  initial: Partial<AiPromptTemplate> | null;
  tasks: AiTask[];
  saving: boolean;
  error?: string;
  onClose: () => void;
  onSubmit: (value: Partial<AiPromptTemplate>) => void;
};

export default function PromptDrawer({
  open,
  initial,
  tasks,
  saving,
  error,
  onClose,
  onSubmit,
}: PromptDrawerProps) {
  const { t } = useTranslation("admin");
  const [form, setForm] = useState<Partial<AiPromptTemplate>>(defaultPromptForm);
  const [baseline, setBaseline] = useState<Partial<AiPromptTemplate>>(defaultPromptForm);
  const [localError, setLocalError] = useState("");
  const [tab, setTab] = useState<PromptTab>("system");

  useEffect(() => {
    if (!open) return;
    const next = { ...defaultPromptForm, ...(initial ?? {}) };
    setForm(next);
    setBaseline(next);
    setLocalError("");
    setTab("system");
  }, [initial, open]);

  const dirty = JSON.stringify(form) !== JSON.stringify(baseline);
  const editing = !!form.id;
  const variables = useMemo(() => promptVariableNames(form), [form]);
  const activeValue =
    tab === "system" ? form.systemPrompt ?? "" : tab === "user" ? form.userPromptTemplate ?? "" : form.outputSchema ?? "";

  function submit() {
    if (!form.taskId || !form.name?.trim()) {
      setLocalError(t("aiSystem.drawer.requiredFields"));
      return;
    }
    setLocalError("");
    onSubmit({
      ...form,
      name: form.name.trim(),
      systemPrompt: form.systemPrompt?.trim() || null,
      userPromptTemplate: form.userPromptTemplate?.trim() || null,
      outputSchema: form.outputSchema?.trim() || null,
    });
  }

  const tabs: Array<{ key: PromptTab; label: string; icon: typeof ScrollText }> = [
    { key: "system", label: t("aiSystem.prompts.systemTab"), icon: ScrollText },
    { key: "user", label: t("aiSystem.prompts.userTab"), icon: Braces },
    { key: "schema", label: t("aiSystem.prompts.schemaTab"), icon: FileJson },
  ];

  return (
    <Drawer
      open={open}
      width="lg"
      title={
        editing
          ? t("aiSystem.editTitle", { name: t("aiSystem.sections.prompts") })
          : t("aiSystem.addTitle", { name: t("aiSystem.sections.prompts") })
      }
      description={t("aiSystem.prompts.drawerDescription")}
      onClose={onClose}
      dirty={dirty}
      error={localError || error}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-text-muted">
            {t("aiSystem.prompts.estimateHint")}
          </span>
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
        <div className="grid min-w-0 gap-3 sm:grid-cols-3">
          <Field label={t("aiSystem.fields.task")} className="sm:col-span-2">
            <select
              className={inputClass}
              value={form.taskId ?? ""}
              onChange={(event) =>
                setForm({ ...form, taskId: event.target.value ? Number(event.target.value) : undefined })
              }
            >
              <option value="">{t("aiSystem.fields.chooseTask")}</option>
              {tasks.map((task) => (
                <option key={task.id} value={task.id}>
                  {task.code} · {task.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("aiSystem.fields.version")}>
            <input
              className={inputClass}
              type="number"
              min={1}
              value={form.version ?? 1}
              onChange={(event) => setForm({ ...form, version: Number(event.target.value) })}
            />
          </Field>
        </div>

        <Field label={t("aiSystem.fields.name")}>
          <input
            className={inputClass}
            value={form.name ?? ""}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
          />
        </Field>

        <div className="min-w-0 rounded-xl border border-ui-border">
          <div className="flex gap-1 border-b border-ui-border p-1">
            {tabs.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setTab(item.key)}
                  className={cn(
                    "inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition",
                    tab === item.key
                      ? "bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-600/20 dark:bg-brand-500/10 dark:text-brand-300"
                      : "text-text-muted hover:bg-surface-subtle dark:hover:bg-surface-elevated",
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="p-3">
            {tab === "system" ? (
              <textarea
                className={`${textareaClass} min-h-[240px] font-mono text-xs`}
                value={form.systemPrompt ?? ""}
                onChange={(event) => setForm({ ...form, systemPrompt: event.target.value })}
                placeholder={t("aiSystem.prompts.systemPlaceholder")}
              />
            ) : tab === "user" ? (
              <textarea
                className={`${textareaClass} min-h-[240px] font-mono text-xs`}
                value={form.userPromptTemplate ?? ""}
                onChange={(event) => setForm({ ...form, userPromptTemplate: event.target.value })}
                placeholder={t("aiSystem.prompts.userPlaceholder")}
              />
            ) : (
              <textarea
                className={`${textareaClass} min-h-[240px] font-mono text-xs`}
                value={form.outputSchema ?? ""}
                onChange={(event) => setForm({ ...form, outputSchema: event.target.value })}
                placeholder={t("aiSystem.prompts.schemaPlaceholder")}
              />
            )}

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-text-muted">
              <span className="tabular-nums">
                {t("aiSystem.prompts.charCount", { count: activeValue.length })} ·{" "}
                {t("aiSystem.prompts.tokenEstimate", { count: estimateTokens(activeValue) })}
              </span>
              <span>{t("aiSystem.prompts.estimateHint")}</span>
            </div>
          </div>
        </div>

        <div className="min-w-0 rounded-xl border border-ui-border bg-surface-base/40 p-3 dark:bg-surface-elevated/30">
          <p className="text-xs font-semibold text-text-primary">{t("aiSystem.prompts.variables")}</p>
          <p className="mt-0.5 text-[11px] text-text-muted">{t("aiSystem.prompts.variablesHint")}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {variables.length ? (
              variables.map((variable) => (
                <CapabilityChip key={variable} tone="brand">
                  {`{{${variable}}}`}
                </CapabilityChip>
              ))
            ) : (
              <span className="text-[11px] text-text-muted">{t("aiSystem.prompts.noVariables")}</span>
            )}
          </div>
        </div>

        <ToggleRow
          checked={form.isActive ?? true}
          onChange={(checked) => setForm({ ...form, isActive: checked })}
          label={t("aiSystem.prompts.setActive")}
          hint={t("aiSystem.prompts.activeHint")}
        />
      </div>
    </Drawer>
  );
}
