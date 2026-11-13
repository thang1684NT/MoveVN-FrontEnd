import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Save } from "lucide-react";
import Button from "@/components/common/Button";
import {
  Drawer,
  Field,
  ToggleRow,
  inputClass,
  textareaClass,
} from "@/features/aiSystem/components/AiSystemUi";
import { defaultTaskForm } from "@/features/aiSystem/aiSystemModel";
import type { AiTask } from "@/features/aiSystem/types";

export type TaskDrawerProps = {
  open: boolean;
  initial: Partial<AiTask> | null;
  saving: boolean;
  error?: string;
  onClose: () => void;
  onSubmit: (value: Partial<AiTask>) => void;
};

export default function TaskDrawer({
  open,
  initial,
  saving,
  error,
  onClose,
  onSubmit,
}: TaskDrawerProps) {
  const { t } = useTranslation("admin");
  const [form, setForm] = useState<Partial<AiTask>>(defaultTaskForm);
  const [baseline, setBaseline] = useState<Partial<AiTask>>(defaultTaskForm);
  const [localError, setLocalError] = useState("");

  useEffect(() => {
    if (!open) return;
    const next = { ...defaultTaskForm, ...(initial ?? {}) };
    setForm(next);
    setBaseline(next);
    setLocalError("");
  }, [initial, open]);

  const dirty = JSON.stringify(form) !== JSON.stringify(baseline);
  const editing = !!form.id;

  function submit() {
    if (!form.code?.trim() || !form.name?.trim()) {
      setLocalError(t("aiSystem.drawer.requiredFields"));
      return;
    }
    setLocalError("");
    onSubmit({
      ...form,
      code: form.code.trim(),
      name: form.name.trim(),
      taskType: form.taskType?.trim() || "chat",
      description: form.description?.trim() || null,
    });
  }

  return (
    <Drawer
      open={open}
      title={
        editing
          ? t("aiSystem.editTitle", { name: t("aiSystem.sections.tasks") })
          : t("aiSystem.addTitle", { name: t("aiSystem.sections.tasks") })
      }
      description={t("aiSystem.tasks.drawerDescription")}
      onClose={onClose}
      dirty={dirty}
      error={localError || error}
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            {t("ui.cancel")}
          </Button>
          <Button type="button" size="sm" isLoading={saving} onClick={submit}>
            <Save className="h-4 w-4" />
            {editing ? t("aiSystem.update") : t("aiSystem.createNew")}
          </Button>
        </div>
      }
    >
      <div className="grid min-w-0 gap-3">
        <Field label={t("aiSystem.fields.code")}>
          <input
            className={`${inputClass} font-mono`}
            value={form.code ?? ""}
            onChange={(event) => setForm({ ...form, code: event.target.value })}
            placeholder={t("aiSystem.placeholders.taskCode")}
            autoFocus
          />
        </Field>
        <Field label={t("aiSystem.fields.name")}>
          <input
            className={inputClass}
            value={form.name ?? ""}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
          />
        </Field>
        <Field label={t("aiSystem.fields.taskType")} hint={t("aiSystem.tasks.taskTypeHint")}>
          <input
            className={inputClass}
            value={form.taskType ?? "chat"}
            onChange={(event) => setForm({ ...form, taskType: event.target.value })}
            placeholder="chat / embedding / parser..."
          />
        </Field>
        <Field label={t("aiSystem.fields.description")}>
          <textarea
            className={textareaClass}
            value={form.description ?? ""}
            onChange={(event) => setForm({ ...form, description: event.target.value })}
          />
        </Field>
        <ToggleRow
          checked={form.isEnabled ?? true}
          onChange={(checked) => setForm({ ...form, isEnabled: checked })}
          label={t("aiSystem.fields.enableTask")}
          hint={editing ? t("aiSystem.tasks.disableWarning") : undefined}
        />
      </div>
    </Drawer>
  );
}
