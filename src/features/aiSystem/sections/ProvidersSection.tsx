import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  Boxes,
  KeyRound,
  Pencil,
  Plus,
  Server,
  SlidersHorizontal,
} from "lucide-react";
import Button from "@/components/common/Button";
import {
  CapabilityChip,
  EmptyBlock,
  FilterSelect,
  InlineButton,
  SearchField,
  SectionHeader,
  StatusPill,
} from "@/features/aiSystem/components/AiSystemUi";
import { providerUsage } from "@/features/aiSystem/aiSystemModel";
import type { AiSectionSharedProps } from "@/features/aiSystem/sections/types";

export default function ProvidersSection({
  data,
  onCreate,
  onEdit,
  onNavigate,
}: AiSectionSharedProps) {
  const { t } = useTranslation("admin");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");

  const providers = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return data.providers.filter((provider) => {
      if (status === "on" && !provider.isEnabled) return false;
      if (status === "off" && provider.isEnabled) return false;
      if (!needle) return true;
      return [provider.code, provider.name, provider.baseUrl ?? ""]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [data.providers, query, status]);

  return (
    <section className="min-w-0 space-y-4">
      <SectionHeader
        icon={Server}
        title={t("aiSystem.providers.title")}
        description={t("aiSystem.providers.description")}
        count={data.providers.length}
        actions={
          <>
            {!data.providers.some((provider) => provider.code.toLowerCase() === "cerebras") ? (
              <Button type="button" variant="secondary" size="sm" onClick={() => onCreate("provider", {
                code: "cerebras", name: "Cerebras", baseUrl: "https://api.cerebras.ai/v1", isEnabled: true,
              })}>
                <Plus className="h-4 w-4" /> {t("aiSystem.providers.createCerebras")}
              </Button>
            ) : null}
            <Button type="button" size="sm" onClick={() => onCreate("provider")}>
              <Plus className="h-4 w-4" />
              {t("aiSystem.providers.create")}
            </Button>
          </>
        }
      />

      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <SearchField
          value={query}
          onChange={setQuery}
          placeholder={t("aiSystem.providers.searchPlaceholder")}
          className="w-full sm:max-w-xs"
        />
        <FilterSelect
          value={status}
          onChange={setStatus}
          ariaLabel={t("ui.status")}
        >
          <option value="all">{t("aiSystem.catalog.allStatuses")}</option>
          <option value="on">{t("aiSystem.statusOn")}</option>
          <option value="off">{t("aiSystem.statusOff")}</option>
        </FilterSelect>
      </div>

      {providers.length === 0 ? (
        <EmptyBlock
          icon={Server}
          title={
            data.providers.length === 0
              ? t("aiSystem.providers.emptyTitle")
              : t("aiSystem.catalog.noMatchTitle")
          }
          description={
            data.providers.length === 0
              ? t("aiSystem.providers.emptyDescription")
              : t("aiSystem.catalog.noMatchDescription")
          }
          action={
            data.providers.length === 0 ? (
              <Button type="button" size="sm" onClick={() => onCreate("provider")}>
                <Plus className="h-4 w-4" />
                {t("aiSystem.providers.create")}
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="grid min-w-0 gap-3 lg:grid-cols-2 2xl:grid-cols-3">
          {providers.map((provider) => {
            const usage = providerUsage(data, provider.id);
            const usableKeys = usage.keys.filter((key) => key.isActive && key.hasKey).length;
            const inactiveConfigs = usage.configs.filter((config) => !config.isActive).length;
            const needsAttention = usage.keys.length === 0 || usage.models.length === 0;
            return (
              <article
                key={provider.id}
                className={
                  needsAttention
                    ? "flex min-w-0 flex-col rounded-2xl border border-amber-300/70 bg-surface-card p-4 shadow-sm dark:border-amber-400/30"
                    : "flex min-w-0 flex-col rounded-2xl border border-ui-border bg-surface-card p-4 shadow-sm"
                }
              >
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-sm font-bold uppercase text-white shadow-sm">
                      {provider.name.slice(0, 2)}
                    </span>
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-semibold text-text-primary">{provider.name}</h3>
                      <p className="truncate font-mono text-[11px] text-text-muted">{provider.code}</p>
                    </div>
                  </div>
                  <StatusPill on={provider.isEnabled} />
                </div>

                <p className="mt-3 break-all rounded-lg bg-surface-base/70 px-2.5 py-2 font-mono text-[11px] text-text-secondary dark:bg-surface-elevated/60">
                  {provider.baseUrl || t("aiSystem.providers.noBaseUrl")}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <CapabilityChip tone={usableKeys === 0 ? "warning" : "success"}>
                    <KeyRound className="mr-1 h-3 w-3" />
                    {t("aiSystem.providers.cardKeys", { usable: usableKeys, total: usage.keys.length })}
                  </CapabilityChip>
                  <CapabilityChip>
                    <Boxes className="mr-1 h-3 w-3" />
                    {t("aiSystem.providers.cardModels", { count: usage.models.length })}
                  </CapabilityChip>
                  <CapabilityChip tone={usage.configs.length ? "brand" : "neutral"}>
                    <SlidersHorizontal className="mr-1 h-3 w-3" />
                    {t("aiSystem.providers.cardConfigs", { count: usage.configs.length })}
                  </CapabilityChip>
                </div>

                {needsAttention ? (
                  <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-amber-700 dark:text-amber-300">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    {usage.keys.length === 0
                      ? t("aiSystem.providers.missingKeys")
                      : t("aiSystem.providers.missingModels")}
                  </p>
                ) : null}

                {inactiveConfigs > 0 ? (
                  <p className="mt-2 text-[11px] text-text-muted">
                    {t("aiSystem.providers.inactiveConfigs", { count: inactiveConfigs })}
                  </p>
                ) : null}

                <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-ui-border pt-3">
                  <InlineButton onClick={() => onEdit("provider", provider)}>
                    <Pencil className="h-3.5 w-3.5" /> {t("ui.edit")}
                  </InlineButton>
                  <InlineButton
                    onClick={() => onCreate("key", { providerId: provider.id })}
                  >
                    <Plus className="h-3.5 w-3.5" /> {t("aiSystem.providers.addKey")}
                  </InlineButton>
                  <InlineButton
                    onClick={() => onCreate("model", { providerId: provider.id })}
                  >
                    <Plus className="h-3.5 w-3.5" /> {t("aiSystem.providers.addModel")}
                  </InlineButton>
                  <button
                    type="button"
                    onClick={() => onNavigate("keys")}
                    className="ml-auto text-[11px] font-semibold text-brand-700 hover:underline dark:text-brand-300"
                  >
                    {t("aiSystem.providers.viewResources")}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
