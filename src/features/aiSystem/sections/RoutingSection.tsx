import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  ArrowDownRight,
  CheckCircle2,
  FlaskConical,
  ListTodo,
  Pencil,
  Plus,
  Route,
  XCircle,
} from "lucide-react";
import Button from "@/components/common/Button";
import {
  CapabilityChip,
  EmptyBlock,
  FilterSelect,
  InlineButton,
  Pill,
  SearchField,
  SectionHeader,
} from "@/features/aiSystem/components/AiSystemUi";
import {
  buildTaskGroups,
  compactNumber,
  configProviderModelLabel,
  type AiConfigTestState,
} from "@/features/aiSystem/aiSystemModel";
import type { AiSectionSharedProps } from "@/features/aiSystem/sections/types";
import type { AiTaskConfig } from "@/features/aiSystem/types";
import { cn } from "@/utils/cn";

type RoutingSectionProps = AiSectionSharedProps & {
  taskFilter?: number | null;
};

function TestResultLine({
  state,
  onRetry,
}: {
  state?: AiConfigTestState;
  onRetry: () => void;
}) {
  const { t } = useTranslation("admin");
  if (!state) {
    return <span className="text-[11px] text-text-muted">{t("aiSystem.routing.noTest")}</span>;
  }
  if (state.status === "loading") {
    return (
      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-brand-700 dark:text-brand-300">
        <FlaskConical className="h-3 w-3 animate-pulse" /> {t("aiSystem.testing")}
      </span>
    );
  }
  return (
    <span
      className={cn(
        "inline-flex min-w-0 items-center gap-1.5 text-[11px] font-medium",
        state.ok ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300",
      )}
      title={state.message}
    >
      {state.ok ? <CheckCircle2 className="h-3 w-3 shrink-0" /> : <XCircle className="h-3 w-3 shrink-0" />}
      <span className="truncate">
        {state.ok ? t("aiSystem.test.ok") : t("aiSystem.test.failedShort")}
        {typeof state.latencyMs === "number" ? ` · ${state.latencyMs}ms` : ""}
        {state.provider && state.model ? ` · ${state.provider}/${state.model}` : ""}
      </span>
      {!state.ok ? (
        <button type="button" onClick={onRetry} className="shrink-0 underline underline-offset-2">
          {t("ui.retry")}
        </button>
      ) : null}
    </span>
  );
}

function ParamChips({ config }: { config: AiTaskConfig }) {
  return (
    <span className="flex flex-wrap items-center gap-1">
      <CapabilityChip>temp {config.temperature}</CapabilityChip>
      <CapabilityChip>top-p {config.topP}</CapabilityChip>
      <CapabilityChip>{compactNumber(config.maxTokens)} tokens</CapabilityChip>
      <CapabilityChip>{config.timeoutSeconds}s</CapabilityChip>
      <CapabilityChip tone="brand">{config.responseFormat}</CapabilityChip>
    </span>
  );
}

export default function RoutingSection({
  data,
  maps,
  tests,
  onEdit,
  onCreate,
  onTestConfig,
  onNavigate,
  taskFilter,
}: RoutingSectionProps) {
  const { t } = useTranslation("admin");
  const [query, setQuery] = useState("");
  const [taskId, setTaskId] = useState(taskFilter ? String(taskFilter) : "all");
  const [providerId, setProviderId] = useState("all");
  const [problemsOnly, setProblemsOnly] = useState(false);

  useEffect(() => {
    if (taskFilter) setTaskId(String(taskFilter));
  }, [taskFilter]);

  const groups = useMemo(() => buildTaskGroups(data), [data]);

  const visibleGroups = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return groups
      .map((group) => {
        const taskMatches =
          !!group.task &&
          [group.task.code, group.task.name, group.task.description ?? ""]
            .join(" ")
            .toLowerCase()
            .includes(needle);
        const configs = group.configs.filter((config) => {
          if (providerId !== "all" && String(config.providerId) !== providerId) return false;
          if (problemsOnly) {
            const key = config.providerKeyId ? maps.keyById.get(config.providerKeyId) : undefined;
            const model = maps.modelById.get(config.modelId);
            const test = tests[config.id];
            const hasProblem =
              (key && !key.hasKey) ||
              !model?.isEnabled ||
              (test?.status === "done" && !test.ok) ||
              (group.task?.isEnabled && !group.activeConfigs.length);
            if (!hasProblem) return false;
          }
          if (!needle || taskMatches) return true;
          const provider = maps.providerById.get(config.providerId);
          const model = maps.modelById.get(config.modelId);
          const key = config.providerKeyId ? maps.keyById.get(config.providerKeyId) : undefined;
          const prompt = config.promptTemplateId ? maps.promptById.get(config.promptTemplateId) : undefined;
          return [
            provider?.code ?? "",
            provider?.name ?? "",
            model?.modelCode ?? "",
            model?.displayName ?? "",
            key?.name ?? "",
            prompt?.name ?? "",
          ]
            .join(" ")
            .toLowerCase()
            .includes(needle);
        });
        const matchesTaskFilter = taskId === "all" || String(group.taskId) === taskId;
        return { group, configs, visible: matchesTaskFilter && (taskMatches || configs.length > 0 || !needle) && (configs.length > 0 || !providerId || providerId === "all") };
      })
      .filter((entry) => entry.visible);
  }, [groups, maps, problemsOnly, providerId, query, taskId, tests]);

  const totalConfigs = groups.reduce((sum, group) => sum + group.configs.length, 0);
  const activeConfigs = groups.reduce((sum, group) => sum + group.activeConfigs.length, 0);

  return (
    <section className="min-w-0 space-y-4">
      <SectionHeader
        icon={Route}
        title={t("aiSystem.routing.title")}
        description={t("aiSystem.routing.description")}
        count={t("aiSystem.routing.summary", {
          configs: totalConfigs,
          active: activeConfigs,
          tasks: groups.length,
        })}
        actions={
          <Button type="button" size="sm" onClick={() => onCreate("config")}>
            <Plus className="h-4 w-4" />
            {t("aiSystem.routing.create")}
          </Button>
        }
      />

      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <SearchField
          value={query}
          onChange={setQuery}
          placeholder={t("aiSystem.routing.searchPlaceholder")}
          className="w-full sm:max-w-xs"
        />
        <FilterSelect value={taskId} onChange={setTaskId} ariaLabel={t("aiSystem.columns.task")}>
          <option value="all">{t("aiSystem.catalog.allTasks")}</option>
          {groups.map((group) => (
            <option key={group.taskId} value={group.taskId}>
              {group.task?.code ?? group.taskId}
            </option>
          ))}
        </FilterSelect>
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
        <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-ui-border bg-surface-card px-3 text-xs font-semibold text-text-secondary transition hover:bg-surface-base dark:bg-surface-elevated dark:hover:bg-surface-hover">
          <input
            type="checkbox"
            checked={problemsOnly}
            onChange={(event) => setProblemsOnly(event.target.checked)}
            className="h-4 w-4 accent-brand-600"
          />
          {t("aiSystem.routing.problemsOnly")}
        </label>
      </div>

      {visibleGroups.length === 0 ? (
        <EmptyBlock
          icon={Route}
          title={
            groups.length === 0
              ? t("aiSystem.routing.emptyTitle")
              : t("aiSystem.catalog.noMatchTitle")
          }
          description={
            groups.length === 0
              ? t("aiSystem.routing.emptyDescription")
              : t("aiSystem.catalog.noMatchDescription")
          }
          action={
            groups.length === 0 ? (
              <Button type="button" size="sm" onClick={() => onCreate("config")}>
                <Plus className="h-4 w-4" />
                {t("aiSystem.routing.create")}
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="space-y-4">
          {visibleGroups.map(({ group, configs }) => {
            const primary = group.activeConfigs[0];
            const hasActive = group.activeConfigs.length > 0;
            const prompts = group.prompts.filter((prompt) => prompt.isActive);
            return (
              <article
                key={group.taskId}
                className="min-w-0 overflow-hidden rounded-2xl border border-ui-border bg-surface-card shadow-sm"
              >
                <header className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-b border-ui-border bg-surface-base/40 px-4 py-3 dark:bg-surface-elevated/30">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
                      <ListTodo className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="truncate font-mono text-sm font-semibold text-text-primary">
                          {group.task?.code ?? group.taskId}
                        </h3>
                        {group.task ? <CapabilityChip>{group.task.taskType}</CapabilityChip> : null}
                        {group.task ? (
                          <Pill tone={group.task.isEnabled ? "success" : "neutral"} dot>
                            {group.task.isEnabled
                              ? t("aiSystem.routing.taskEnabled")
                              : t("aiSystem.routing.taskDisabled")}
                          </Pill>
                        ) : null}
                      </div>
                      <p className="truncate text-[11px] text-text-muted">
                        {group.task?.name ?? t("aiSystem.routing.orphanTask")} ·{" "}
                        {t("aiSystem.routing.groupCounts", {
                          configs: group.configs.length,
                          active: group.activeConfigs.length,
                          prompts: prompts.length,
                        })}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {primary ? (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => onTestConfig(primary.id)}
                        disabled={tests[primary.id]?.status === "loading"}
                      >
                        <FlaskConical className="h-3.5 w-3.5" />
                        {t("aiSystem.routing.testTask")}
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => onCreate("config", { taskId: group.taskId })}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {t("aiSystem.routing.addConfig")}
                    </Button>
                  </div>
                </header>

                {group.task?.isEnabled && !hasActive ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800 dark:border-amber-400/20 dark:bg-amber-500/10 dark:text-amber-200">
                    <span className="flex items-center gap-1.5 font-medium">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      {t("aiSystem.routing.noActiveConfigWarning")}
                    </span>
                    <button
                      type="button"
                      onClick={() => onCreate("config", { taskId: group.taskId })}
                      className="font-semibold underline underline-offset-4"
                    >
                      {t("aiSystem.routing.addConfig")}
                    </button>
                  </div>
                ) : null}

                {configs.length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-text-muted">
                    {t("aiSystem.routing.noConfigYet")}
                  </div>
                ) : (
                  <div className="divide-y divide-ui-border">
                    {configs.map((config) => {
                      const isPrimary = primary?.id === config.id;
                      const activeIndex = group.activeConfigs.findIndex((item) => item.id === config.id);
                      const rankLabel = !config.isActive
                        ? t("aiSystem.routing.inactiveRank")
                        : isPrimary
                          ? t("aiSystem.routing.primary")
                          : t("aiSystem.routing.fallback", { index: activeIndex });
                      const providerModel = configProviderModelLabel(config, maps);
                      const provider = maps.providerById.get(config.providerId);
                      const key = config.providerKeyId ? maps.keyById.get(config.providerKeyId) : undefined;
                      const model = maps.modelById.get(config.modelId);
                      const prompt = config.promptTemplateId
                        ? maps.promptById.get(config.promptTemplateId)
                        : undefined;
                      const missingKey = !!config.providerKeyId && key && !key.hasKey;
                      const disabledModel = !!model && !model.isEnabled;
                      const test = tests[config.id];
                      const canTestFallback =
                        isPrimary &&
                        group.task?.code === "vehicle_chatbot" &&
                        group.activeConfigs.length > 1;
                      return (
                        <div
                          key={config.id}
                          className={cn(
                            "flex min-w-0 flex-col gap-2 px-4 py-3 transition hover:bg-surface-base/50 dark:hover:bg-surface-elevated/25 sm:flex-row sm:items-center",
                            !config.isActive && "opacity-70",
                          )}
                        >
                          <div className="flex min-w-0 flex-1 items-start gap-3">
                            <span
                              className={cn(
                                "mt-0.5 inline-flex h-7 shrink-0 items-center justify-center rounded-lg px-2 text-[11px] font-bold ring-1 ring-inset",
                                isPrimary
                                  ? "bg-brand-600 text-white ring-brand-600"
                                  : config.isActive
                                    ? "bg-surface-subtle text-text-secondary ring-ui-border dark:bg-surface-elevated"
                                    : "bg-surface-subtle text-text-muted ring-ui-border dark:bg-surface-elevated",
                              )}
                            >
                              {config.isActive ? `P${config.priority}` : "—"}
                            </span>
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-mono text-xs font-semibold text-text-primary">
                                  {providerModel.provider}/{providerModel.model}
                                </span>
                                <Pill tone={isPrimary ? "brand" : config.isActive ? "neutral" : "neutral"}>
                                  {rankLabel}
                                </Pill>
                                {config.stepModel ? (
                                  <CapabilityChip tone="brand" title={t("aiSystem.fields.stepModel")}>
                                    step: {config.stepModel}
                                  </CapabilityChip>
                                ) : null}
                              </div>
                              <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-text-muted">
                                <span>
                                  {provider?.name ?? providerModel.providerName}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <ArrowDownRight className="h-3 w-3" />
                                  {key ? key.name : t("aiSystem.fields.autoPriorityMode")}
                                </span>
                                {prompt ? (
                                  <span>
                                    {prompt.name} · v{prompt.version}
                                  </span>
                                ) : null}
                                <TestResultLine
                                  state={test}
                                  onRetry={() => onTestConfig(config.id, test?.status === "done" && test.fallback)}
                                />
                              </div>
                              <ParamChips config={config} />
                              {missingKey || disabledModel ? (
                                <p className="flex items-center gap-1 text-[11px] font-medium text-rose-700 dark:text-rose-300">
                                  <AlertTriangle className="h-3 w-3 shrink-0" />
                                  {missingKey
                                    ? t("aiSystem.routing.missingKeyWarning")
                                    : t("aiSystem.routing.disabledModelWarning")}
                                </p>
                              ) : null}
                            </div>
                          </div>
                          <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:justify-end">
                            <InlineButton
                              onClick={() => onTestConfig(config.id)}
                              title={t("aiSystem.routing.test")}
                            >
                              <FlaskConical className="h-3.5 w-3.5" /> {t("aiSystem.routing.test")}
                            </InlineButton>
                            {canTestFallback ? (
                              <InlineButton
                                onClick={() => onTestConfig(config.id, true)}
                                title={t("aiSystem.testFallbackButton")}
                              >
                                {t("aiSystem.testFallbackButton")}
                              </InlineButton>
                            ) : null}
                            <InlineButton onClick={() => onEdit("config", config)}>
                              <Pencil className="h-3.5 w-3.5" /> {t("ui.edit")}
                            </InlineButton>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 text-[11px] text-text-muted">
        <Button type="button" variant="link" size="sm" onClick={() => onNavigate("providers")}>
          {t("aiSystem.routing.manageProviders")}
        </Button>
        <span aria-hidden="true">·</span>
        <Button type="button" variant="link" size="sm" onClick={() => onNavigate("keys")}>
          {t("aiSystem.routing.manageKeys")}
        </Button>
        <span aria-hidden="true">·</span>
        <Button type="button" variant="link" size="sm" onClick={() => onNavigate("prompts")}>
          {t("aiSystem.routing.managePrompts")}
        </Button>
      </div>
    </section>
  );
}
