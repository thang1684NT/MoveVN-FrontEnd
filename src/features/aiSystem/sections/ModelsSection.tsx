import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Boxes, Pencil, Plus } from "lucide-react";
import Button from "@/components/common/Button";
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

export default function ModelsSection({ data, maps, onCreate, onEdit }: AiSectionSharedProps) {
  const { t } = useTranslation("admin");
  const [query, setQuery] = useState("");
  const [providerId, setProviderId] = useState("all");
  const [type, setType] = useState("all");
  const [status, setStatus] = useState("all");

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
          <Button type="button" size="sm" onClick={() => onCreate("model")}>
            <Plus className="h-4 w-4" />
            {t("aiSystem.models.create")}
          </Button>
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
                </RowActions>,
              ]
            ))}
          />
        </div>
      )}
    </section>
  );
}
