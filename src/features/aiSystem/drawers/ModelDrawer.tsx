import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Save } from "lucide-react";
import Button from "@/components/common/Button";
import {
  Drawer,
  Field,
  ToggleRow,
  inputClass,
} from "@/features/aiSystem/components/AiSystemUi";
import { defaultModelForm } from "@/features/aiSystem/aiSystemModel";
import type { AiModel, AiProvider } from "@/features/aiSystem/types";

const knownModelTypes = ["chat", "embedding", "rerank", "vision"];

export type ModelDrawerProps = {
  open: boolean;
  initial: Partial<AiModel> | null;
  providers: AiProvider[];
  saving: boolean;
  error?: string;
  onClose: () => void;
  onSubmit: (value: Partial<AiModel>) => void;
};

export default function ModelDrawer({
  open,
  initial,
  providers,
  saving,
  error,
  onClose,
  onSubmit,
}: ModelDrawerProps) {
  const { t } = useTranslation("admin");
  const [form, setForm] = useState<Partial<AiModel>>(defaultModelForm);
  const [baseline, setBaseline] = useState<Partial<AiModel>>(defaultModelForm);
  const [localError, setLocalError] = useState("");

  useEffect(() => {
    if (!open) return;
    const next = { ...defaultModelForm, ...(initial ?? {}) };
    setForm(next);
    setBaseline(next);
    setLocalError("");
  }, [initial, open]);

  const dirty = JSON.stringify(form) !== JSON.stringify(baseline);
  const editing = !!form.id;

  function submit() {
    if (!form.providerId || !form.modelCode?.trim() || !form.displayName?.trim()) {
      setLocalError(t("aiSystem.drawer.requiredFields"));
      return;
    }
    setLocalError("");
    onSubmit({
      ...form,
      modelCode: form.modelCode.trim(),
      displayName: form.displayName.trim(),
      modelType: form.modelType?.trim() || "chat",
    });
  }

  return (
    <Drawer
      open={open}
      title={
        editing
          ? t("aiSystem.editTitle", { name: t("aiSystem.sections.models") })
          : t("aiSystem.addTitle", { name: t("aiSystem.sections.models") })
      }
      description={t("aiSystem.models.drawerDescription")}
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
        <Field label={t("aiSystem.fields.provider")}>
          <select
            className={inputClass}
            value={form.providerId ?? ""}
            onChange={(event) =>
              setForm({ ...form, providerId: event.target.value ? Number(event.target.value) : undefined })
            }
          >
            <option value="">{t("aiSystem.fields.chooseProvider")}</option>
            {providers.map((provider) => (
              <option key={provider.id} value={provider.id}>
                {provider.name} · {provider.code}
              </option>
            ))}
          </select>
        </Field>

        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          <Field label={t("aiSystem.fields.modelCode")}>
            <input
              className={`${inputClass} font-mono`}
              value={form.modelCode ?? ""}
              onChange={(event) => setForm({ ...form, modelCode: event.target.value })}
              placeholder={t("aiSystem.placeholders.modelCode")}
            />
          </Field>
          <Field label={t("aiSystem.fields.displayName")}>
            <input
              className={inputClass}
              value={form.displayName ?? ""}
              onChange={(event) => setForm({ ...form, displayName: event.target.value })}
            />
          </Field>
        </div>

        <Field label={t("aiSystem.fields.modelType")}>
          <select
            className={inputClass}
            value={form.modelType ?? "chat"}
            onChange={(event) => setForm({ ...form, modelType: event.target.value })}
          >
            {!knownModelTypes.includes(form.modelType ?? "chat") ? (
              <option value={form.modelType}>{form.modelType}</option>
            ) : null}
            {knownModelTypes.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </Field>

        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          <Field label={t("aiSystem.fields.contextWindow")}>
            <input
              className={inputClass}
              type="number"
              min={0}
              value={form.contextWindow ?? ""}
              onChange={(event) =>
                setForm({ ...form, contextWindow: event.target.value ? Number(event.target.value) : null })
              }
            />
          </Field>
          <Field label={t("aiSystem.fields.maxOutputTokens")}>
            <input
              className={inputClass}
              type="number"
              min={0}
              value={form.maxOutputTokens ?? ""}
              onChange={(event) =>
                setForm({
                  ...form,
                  maxOutputTokens: event.target.value ? Number(event.target.value) : null,
                })
              }
            />
          </Field>
        </div>

        <div className="grid min-w-0 gap-2">
          <ToggleRow
            checked={form.supportsJson ?? false}
            onChange={(checked) => setForm({ ...form, supportsJson: checked })}
            label={t("aiSystem.fields.supportsJson")}
            hint={t("aiSystem.models.supportsJsonHint")}
          />
          <ToggleRow
            checked={form.supportsTools ?? false}
            onChange={(checked) => setForm({ ...form, supportsTools: checked })}
            label={t("aiSystem.fields.supportsTools")}
            hint={t("aiSystem.models.supportsToolsHint")}
          />
          <ToggleRow
            checked={form.supportsStreaming ?? false}
            onChange={(checked) => setForm({ ...form, supportsStreaming: checked })}
            label={t("aiSystem.fields.supportsStreaming")}
            hint={t("aiSystem.models.supportsStreamingHint")}
          />
        </div>

        <ToggleRow
          checked={form.isEnabled ?? true}
          onChange={(checked) => setForm({ ...form, isEnabled: checked })}
          label={t("aiSystem.fields.enableModel")}
        />
      </div>
    </Drawer>
  );
}
