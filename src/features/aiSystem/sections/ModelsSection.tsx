import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Boxes, Pencil, Plus, Trash2 } from "lucide-react";
import { isAxiosError } from "axios";
import Button from "@/components/common/Button";
import Modal from "@/components/common/Modal";
import type { AiModel } from "@/features/aiSystem/types";
import {
  CapabilityChip,
  DataTable,
  EmptyBlock,
  FilterSelect,
  InlineButton,
  RowActions,
  SearchField,
  SectionHeader,
  StatusPill,
} from "@/features/aiSystem/components/AiSystemUi";
import { compactNumber, modelUsageCount } from "@/features/aiSystem/aiSystemModel";
import type { AiSectionSharedProps } from "@/features/aiSystem/sections/types";

const cerebrasModels = [
  { code: "qwen-3.8-27b", name: "Qwen 3.8 27B", labelKey: "aiSystem.models.createCerebrasQwen" },
  { code: "gpt-oss-120b", name: "GPT OSS 120B", labelKey: "aiSystem.models.createCerebrasOss" },
];

export default function ModelsSection({ data, maps, onCreate, onEdit, onDeleteModel }: AiSectionSharedProps) {
  const { t } = useTranslation("admin");
  const [query, setQuery] = useState("");
  const [providerId, setProviderId] = useState("all");
  const [type, setType] = useState("all");
  const [status, setStatus] = useState("all");
  const [removing, setRemoving] = useState<AiModel | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const cerebras = data.providers.find((provider) => provider.code.toLowerCase() === "cerebras");
  const affectedConfigs = removing ? data.taskConfigs.filter((config) => config.modelId === removing.id) : [];
  const affectedSteps = removing ? data.taskConfigs.filter((config) => config.modelId !== removing.id &&
    config.providerId === removing.providerId && config.stepModel === removing.modelCode) : [];
  const tasksWithoutBackup = data.tasks.filter((task) => affectedConfigs.some((config) => config.taskId === task.id && config.isActive) &&
    !data.taskConfigs.some((config) => config.taskId === task.id && config.modelId !== removing?.id && config.isActive &&
      maps.modelById.get(config.modelId)?.isEnabled && maps.providerById.get(config.providerId)?.isEnabled));

  async function confirmDelete() {
    if (!removing || deleting) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await onDeleteModel(removing);
      setRemoving(null);
    } catch (error) {
      const detail = isAxiosError(error) ? error.response?.data : null;
      setDeleteError(Array.isArray(detail?.errors) ? detail.errors.join(" ") : detail?.message ?? t("aiSystem.models.deleteFailed"));
    } finally {
      setDeleting(false);
    }
  }

  const types = useMemo(
    () => [...new Set(data.models.map((model) => model.modelType))].sort(),
    [data.models],
  );

  const models = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return data.models.filter((model) => {
      if (providerId !== "all" && String(model.providerId) !== providerId) return false;
      if (type !== "all" && model.modelType !== type) return false;
      if (status === "on" && !model.isEnabled) return false;
      if (status === "off" && model.isEnabled) return false;
      if (!needle) return true;
      return [model.modelCode, model.displayName, model.modelType]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [data.models, providerId, query, status, type]);

  return (
    <section className="min-w-0 space-y-4">
      <SectionHeader
        icon={Boxes}
        title={t("aiSystem.models.title")}
        description={t("aiSystem.models.description")}
        count={data.models.length}
        actions={
          <>
            {cerebras ? cerebrasModels.filter((preset) => !data.models.some((model) =>
              model.providerId === cerebras.id && model.modelCode === preset.code)).map((preset) => (
              <Button key={preset.code} type="button" variant="secondary" size="sm" onClick={() => onCreate("model", {
                providerId: cerebras.id, modelCode: preset.code, displayName: preset.name,
                modelType: "chat", isEnabled: true, supportsJson: true, supportsTools: true, supportsStreaming: true,
              })}>
                <Plus className="h-4 w-4" /> {t(preset.labelKey)}
              </Button>
            )) : null}
            <Button type="button" size="sm" onClick={() => onCreate("model")}>
              <Plus className="h-4 w-4" />
              {t("aiSystem.models.create")}
            </Button>
          </>
        }
      />

      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <SearchField
          value={query}
          onChange={setQuery}
          placeholder={t("aiSystem.catalog.searchHelp")}
          className="w-full sm:max-w-xs"
        />
        <FilterSelect
          value={providerId}
          onChange={setProviderId}
          ariaLabel={t("aiSystem.columns.provider")}
        >
          <option value="all">{t("aiSystem.catalog.allProviders")}</option>
          {data.providers.map((provider) => (
            <option key={provider.id} value={provider.id}>
              {provider.name}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect value={type} onChange={setType} ariaLabel={t("aiSystem.columns.type")}>
          <option value="all">{t("aiSystem.catalog.allTypes")}</option>
          {types.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect value={status} onChange={setStatus} ariaLabel={t("ui.status")}>
          <option value="all">{t("aiSystem.catalog.allStatuses")}</option>
          <option value="on">{t("aiSystem.statusOn")}</option>
          <option value="off">{t("aiSystem.statusOff")}</option>
        </FilterSelect>
      </div>

      {models.length === 0 ? (
        <EmptyBlock
          icon={Boxes}
          title={
            data.models.length === 0
              ? t("aiSystem.models.emptyTitle")
              : t("aiSystem.catalog.noMatchTitle")
          }
          description={
            data.models.length === 0
              ? t("aiSystem.models.emptyDescription")
              : t("aiSystem.catalog.noMatchDescription")
          }
          action={
            data.models.length === 0 ? (
              <Button type="button" size="sm" onClick={() => onCreate("model")}>
                <Plus className="h-4 w-4" />
                {t("aiSystem.models.create")}
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="min-w-0 overflow-hidden rounded-2xl border border-ui-border bg-surface-card shadow-sm">
          <DataTable
            headers={[
              t("aiSystem.columns.provider"),
              t("aiSystem.columns.model"),
              t("aiSystem.columns.type"),
              t("aiSystem.columns.contextWindow"),
              t("aiSystem.columns.maxTokens"),
              t("aiSystem.columns.capabilities"),
              t("aiSystem.columns.usedBy"),
              t("ui.status"),
              "",
            ]}
            rows={models.map((model) => (
              [
                <span key="p" className="font-mono text-xs">
                  {maps.providerById.get(model.providerId)?.code ?? model.providerId}
                </span>,
                <span key="m" className="flex min-w-0 flex-col">
                  <span className="font-mono text-xs font-medium text-text-primary">{model.modelCode}</span>
                  <span className="text-[11px] text-text-muted">{model.displayName}</span>
                </span>,
                <CapabilityChip key="t">{model.modelType}</CapabilityChip>,
                <span key="c" className="whitespace-nowrap tabular-nums">
                  {compactNumber(model.contextWindow)}
                </span>,
                <span key="o" className="whitespace-nowrap tabular-nums">
                  {compactNumber(model.maxOutputTokens)}
                </span>,
                <span key="cap" className="flex flex-wrap gap-1">
                  {model.supportsJson ? <CapabilityChip tone="brand">JSON</CapabilityChip> : null}
                  {model.supportsTools ? <CapabilityChip tone="brand">Tools</CapabilityChip> : null}
                  {model.supportsStreaming ? <CapabilityChip tone="neutral">Stream</CapabilityChip> : null}
                  {!model.supportsJson && !model.supportsTools && !model.supportsStreaming ? (
                    <span className="text-xs text-text-muted">—</span>
                  ) : null}
                </span>,
                <span key="u" className="whitespace-nowrap tabular-nums">
                  {t("aiSystem.models.usedByCount", { count: modelUsageCount(data, model.id) })}
                </span>,
                <StatusPill key="s" on={model.isEnabled} />,
                <RowActions key="a">
                  <InlineButton onClick={() => onEdit("model", model)}>
                    <Pencil className="h-3.5 w-3.5" /> {t("ui.edit")}
                  </InlineButton>
                  <InlineButton tone="danger" onClick={() => { setRemoving(model); setDeleteError(""); }}>
                    <Trash2 className="h-3.5 w-3.5" /> {t("aiSystem.models.remove")}
                  </InlineButton>
                </RowActions>,
              ]
            ))}
          />
        </div>
      )}
      <Modal
        isOpen={!!removing}
        title={t("aiSystem.models.remove")}
        onClose={() => { if (!deleting) setRemoving(null); }}
        footer={<div className="flex justify-end gap-2">
          <Button variant="secondary" disabled={deleting} onClick={() => setRemoving(null)}>{t("ui.cancel")}</Button>
          <Button variant="danger" isLoading={deleting} onClick={() => void confirmDelete()}>{t("aiSystem.models.remove")}</Button>
        </div>}
      >
        <div className="space-y-3 text-sm text-text-secondary">
          <p>{t("aiSystem.models.deleteConfirm", { name: removing?.displayName || removing?.modelCode })}</p>
          <p>{t("aiSystem.models.deleteConfigs", { count: affectedConfigs.length })}</p>
          {affectedSteps.length > 0 ? <p>{t("aiSystem.models.deleteSteps", { count: affectedSteps.length })}</p> : null}
          {tasksWithoutBackup.length > 0 ? <p className="text-amber-700 dark:text-amber-300">
            {t("aiSystem.models.noBackup", { tasks: tasksWithoutBackup.map((task) => task.name).join(", ") })}
          </p> : null}
          {deleteError ? <p role="alert" className="text-rose-700 dark:text-rose-300">{deleteError}</p> : null}
        </div>
      </Modal>
    </section>
  );
}
