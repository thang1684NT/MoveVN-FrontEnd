import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Eye, EyeOff, Save, ShieldCheck } from "lucide-react";
import Button from "@/components/common/Button";
import {
  Drawer,
  Field,
  ToggleRow,
  inputClass,
} from "@/features/aiSystem/components/AiSystemUi";
import { defaultKeyForm } from "@/features/aiSystem/aiSystemModel";
import type { AiProvider, AiProviderKey } from "@/features/aiSystem/types";

type KeyForm = Partial<AiProviderKey> & { apiKey?: string };

export type KeyDrawerProps = {
  open: boolean;
  initial: KeyForm | null;
  providers: AiProvider[];
  saving: boolean;
  error?: string;
  onClose: () => void;
  onSubmit: (value: KeyForm) => void;
};

export default function KeyDrawer({
  open,
  initial,
  providers,
  saving,
  error,
  onClose,
  onSubmit,
}: KeyDrawerProps) {
  const { t } = useTranslation("admin");
  const [form, setForm] = useState<KeyForm>(defaultKeyForm);
  const [baseline, setBaseline] = useState<KeyForm>(defaultKeyForm);
  const [localError, setLocalError] = useState("");
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    if (!open) return;
    const next = { ...defaultKeyForm, ...(initial ?? {}) };
    setForm(next);
    setBaseline(next);
    setLocalError("");
    setShowKey(false);
  }, [initial, open]);

  const dirty = JSON.stringify(form) !== JSON.stringify(baseline);
  const editing = !!form.id;

  function submit() {
    if (!form.providerId || !form.name?.trim()) {
      setLocalError(t("aiSystem.drawer.requiredFields"));
      return;
    }
    if (!editing && !form.apiKey?.trim()) {
      setLocalError(t("aiSystem.keys.apiKeyRequired"));
      return;
    }
    setLocalError("");
    onSubmit({
      ...form,
      name: form.name.trim(),
      apiKey: form.apiKey?.trim() || undefined,
    });
  }

  return (
    <Drawer
      open={open}
      title={
        editing
          ? t("aiSystem.editTitle", { name: t("aiSystem.sections.keys") })
          : t("aiSystem.addTitle", { name: t("aiSystem.sections.keys") })
      }
      description={t("aiSystem.keys.drawerDescription")}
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

        <Field label={t("aiSystem.fields.keyName")}>
          <input
            className={inputClass}
            value={form.name ?? ""}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
            placeholder={t("aiSystem.placeholders.keyName")}
          />
        </Field>

        <Field label={t("aiSystem.fields.apiKey")} hint={t("aiSystem.fields.apiKeyPlaceholder")}>
          <div className="relative">
            <input
              className={`${inputClass} pr-10 font-mono`}
              type={showKey ? "text" : "password"}
              value={form.apiKey ?? ""}
              onChange={(event) => setForm({ ...form, apiKey: event.target.value })}
              placeholder="sk-..."
              autoComplete="new-password"
            />
            <button
              type="button"
              onClick={() => setShowKey((value) => !value)}
              aria-label={showKey ? t("aiSystem.keys.hideKey") : t("aiSystem.keys.showKey")}
              className="absolute right-1 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-text-muted hover:bg-surface-subtle dark:hover:bg-surface-elevated"
            >
              {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>

        <p className="flex items-start gap-1.5 rounded-lg bg-surface-base/70 px-3 py-2 text-[11px] leading-relaxed text-text-muted dark:bg-surface-elevated/50">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {t("aiSystem.keys.securityNote")}
        </p>

        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          <Field label={t("aiSystem.fields.priority")}>
            <input
              className={inputClass}
              type="number"
              value={form.priority ?? 100}
              onChange={(event) => setForm({ ...form, priority: Number(event.target.value) })}
            />
          </Field>
          <Field label={t("aiSystem.fields.dailyLimit")} hint={t("aiSystem.keys.limitHint")}>
            <input
              className={inputClass}
              type="number"
              min={0}
              value={form.dailyLimit ?? ""}
              onChange={(event) =>
                setForm({ ...form, dailyLimit: event.target.value ? Number(event.target.value) : null })
              }
            />
          </Field>
          <Field label={t("aiSystem.fields.monthlyLimit")} hint={t("aiSystem.keys.limitHint")}>
            <input
              className={inputClass}
              type="number"
              min={0}
              value={form.monthlyLimit ?? ""}
              onChange={(event) =>
                setForm({ ...form, monthlyLimit: event.target.value ? Number(event.target.value) : null })
              }
            />
          </Field>
        </div>

        <ToggleRow
          checked={form.isActive ?? true}
          onChange={(checked) => setForm({ ...form, isActive: checked })}
          label={t("aiSystem.fields.enableApiKey")}
        />
      </div>
    </Drawer>
  );
}
