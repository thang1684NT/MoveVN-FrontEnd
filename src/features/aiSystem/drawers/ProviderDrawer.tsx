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
import { defaultProviderForm, isValidHttpUrl } from "@/features/aiSystem/aiSystemModel";
import type { AiProvider } from "@/features/aiSystem/types";

export type ProviderDrawerProps = {
  open: boolean;
  initial: Partial<AiProvider> | null;
  saving: boolean;
  error?: string;
  onClose: () => void;
  onSubmit: (value: Partial<AiProvider>) => void;
};

export default function ProviderDrawer({
  open,
  initial,
  saving,
  error,
  onClose,
  onSubmit,
}: ProviderDrawerProps) {
  const { t } = useTranslation("admin");
  const [form, setForm] = useState<Partial<AiProvider>>(defaultProviderForm);
  const [baseline, setBaseline] = useState<Partial<AiProvider>>(defaultProviderForm);
  const [localError, setLocalError] = useState("");

  useEffect(() => {
    if (!open) return;
    const next = { ...defaultProviderForm, ...(initial ?? {}) };
    setForm(next);
    setBaseline(next);
    setLocalError("");
  }, [initial, open]);

  const dirty = JSON.stringify(form) !== JSON.stringify(baseline);
  const editing = !!form.id;
  const isOrcaRouter = form.code?.trim().toLowerCase() === "orcarouter";
  const isCerebras = form.code?.trim().toLowerCase() === "cerebras";
  const urlInvalid = !isValidHttpUrl(form.baseUrl) || ((isOrcaRouter || isCerebras) && !form.baseUrl?.trim());

  function submit() {
    if (!form.code?.trim() || !form.name?.trim()) {
      setLocalError(t("aiSystem.drawer.requiredFields"));
      return;
    }
    if (urlInvalid) {
      setLocalError(t("aiSystem.providers.invalidUrl"));
      return;
    }
    setLocalError("");
    onSubmit({
      ...form,
      code: form.code.trim(),
      name: form.name.trim(),
      baseUrl: form.baseUrl?.trim() || null,
    });
  }

  return (
    <Drawer
      open={open}
      title={
        editing
          ? t("aiSystem.editTitle", { name: t("aiSystem.sections.providers") })
          : t("aiSystem.addTitle", { name: t("aiSystem.sections.providers") })
      }
      description={t("aiSystem.sectionDescriptions.providers")}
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
            className={inputClass}
            value={form.code ?? ""}
            onChange={(event) => setForm({ ...form, code: event.target.value })}
            placeholder={t("aiSystem.placeholders.providerCode")}
            autoFocus
          />
        </Field>
        <Field label={t("aiSystem.fields.name")}>
          <input
            className={inputClass}
            value={form.name ?? ""}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
            placeholder={t("aiSystem.placeholders.providerName")}
          />
        </Field>
        <Field
          label={t("aiSystem.fields.baseUrl")}
          hint={urlInvalid ? <span className="text-rose-600 dark:text-rose-400">{t("aiSystem.providers.invalidUrl")}</span>
            : isOrcaRouter ? t("aiSystem.providers.orcaUrlHint")
              : isCerebras ? t("aiSystem.providers.cerebrasUrlHint") : null}
        >
          <input
            className={inputClass}
            value={form.baseUrl ?? ""}
            onChange={(event) => setForm({ ...form, baseUrl: event.target.value })}
            placeholder="https://..."
            inputMode="url"
          />
        </Field>
        <ToggleRow
          checked={form.isEnabled ?? true}
          onChange={(checked) => setForm({ ...form, isEnabled: checked })}
          label={t("aiSystem.fields.enableProvider")}
        />
      </div>
    </Drawer>
  );
}
