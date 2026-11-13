import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  ChevronRight,
  KeyRound,
  ListTodo,
  Route,
  Server,
  SlidersHorizontal,
} from "lucide-react";
import Button from "@/components/common/Button";
import AssistantRolloutPanel from "@/features/assistant/AssistantRolloutPanel";
import { CapabilityChip, Pill, SectionHeader } from "@/features/aiSystem/components/AiSystemUi";
import {
  buildAiSystemHealth,
  buildTaskGroups,
  configProviderModelLabel,
} from "@/features/aiSystem/aiSystemModel";
import type { AiSectionSharedProps } from "@/features/aiSystem/sections/types";
import { cn } from "@/utils/cn";

export default function OverviewSection({ data, maps, onCreate, onNavigate }: AiSectionSharedProps) {
  const { t } = useTranslation("admin");
  const health = buildAiSystemHealth(data);
  const groups = buildTaskGroups(data).filter((group) => group.configs.length > 0);

  const healthItems = [
    {
      id: "providers",
      icon: Server,
      label: t("aiSystem.overview.providers"),
      value: t("aiSystem.overview.providerValue", {
        active: health.providersActive,
        total: health.providersTotal,
      }),
      tone: health.providersActive === health.providersTotal ? "success" : "warning",
      onClick: () => onNavigate("providers"),
    },
    {
      id: "keys",
      icon: KeyRound,
      label: t("aiSystem.overview.keys"),
      value: t("aiSystem.overview.keyValue", {
        usable: health.keysUsable,
        total: health.keysTotal,
      }),
      tone: health.keysUsable === health.keysTotal ? "success" : "warning",
      onClick: () => onNavigate("keys"),
    },
    {
      id: "models",
      icon: Boxes,
      label: t("aiSystem.overview.models"),
      value: t("aiSystem.overview.modelValue", {
        active: health.modelsEnabled,
        total: health.modelsTotal,
      }),
      tone: health.modelsEnabled === health.modelsTotal ? "success" : "warning",
      onClick: () => onNavigate("models"),
    },
    {
      id: "configs",
      icon: SlidersHorizontal,
      label: t("aiSystem.overview.configs"),
      value: t("aiSystem.overview.configValue", {
        active: health.configsActive,
        total: health.configsTotal,
      }),
      tone: health.configsActive === health.configsTotal ? "success" : "warning",
      onClick: () => onNavigate("routing"),
    },
  ] as const;

  return (
    <section className="min-w-0 space-y-4">
      <SectionHeader
        icon={Route}
        title={t("aiSystem.overview.title")}
        description={t("aiSystem.overview.description")}
        actions={
          <Button type="button" size="sm" onClick={() => onCreate("config")}>
            {t("aiSystem.routing.create")}
          </Button>
        }
      />

      <div className="min-w-0 space-y-4">
        <div className="min-w-0 space-y-4">
          <div className="rounded-2xl border border-ui-border bg-surface-card p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-text-primary">{t("aiSystem.overview.healthTitle")}</h3>
              <Pill
                tone={health.tone}
                dot
              >
                {health.tone === "danger"
                  ? t("aiSystem.overview.healthIssues", { count: health.issues.length })
                  : health.tone === "warning"
                    ? t("aiSystem.overview.healthWarnings", { count: health.issues.length })
                    : t("aiSystem.overview.healthOk")}
              </Pill>
            </div>

            <div className="mt-3 grid min-w-0 gap-2 sm:grid-cols-2">
              {healthItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.onClick}
                    className="flex min-w-0 items-center gap-2.5 rounded-xl border border-ui-border bg-surface-base/50 px-3 py-2.5 text-left transition hover:border-brand-300 hover:bg-brand-50/60 dark:bg-surface-elevated/40 dark:hover:border-brand-700 dark:hover:bg-surface-elevated"
                  >
                    <span
                      className={cn(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                        item.tone === "success"
                          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
                          : "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300",
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[11px] font-medium text-text-muted">
                        {item.label}
                      </span>
                      <span className="block truncate text-sm font-semibold tabular-nums text-text-primary">
                        {item.value}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            {health.issues.length ? (
              <div className="mt-3 space-y-1.5">
                {health.issues.map((issue) => (
                  <button
                    key={issue.id}
                    type="button"
                    onClick={() => onNavigate(issue.target)}
                    className={cn(
                      "flex w-full min-w-0 items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs font-medium transition",
                      issue.tone === "danger"
                        ? "border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100 dark:border-rose-400/20 dark:bg-rose-500/10 dark:text-rose-200"
                        : "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-400/20 dark:bg-amber-500/10 dark:text-amber-200",
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span className="min-w-0">
                        {issue.id === "missingKeys"
                          ? t("aiSystem.overview.issueMissingKeys", { count: issue.count })
                          : issue.id === "failedKeys"
                            ? t("aiSystem.overview.issueFailedKeys", { count: issue.count })
                            : t("aiSystem.overview.issueTasksWithoutConfig", { count: issue.count })}
                      </span>
                    </span>
                    <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                  </button>
                ))}
              </div>
            ) : (
              <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" /> {t("aiSystem.overview.noIssues")}
              </p>
            )}
          </div>

          <div className="min-w-0 overflow-hidden rounded-2xl border border-ui-border bg-surface-card shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ui-border px-4 py-3">
              <div>
                <h3 className="text-sm font-semibold text-text-primary">{t("aiSystem.overview.runningTitle")}</h3>
                <p className="text-[11px] text-text-muted">{t("aiSystem.overview.runningDescription")}</p>
              </div>
              <Button type="button" variant="link" size="sm" onClick={() => onNavigate("routing")}>
                {t("aiSystem.overview.viewRouting")}
              </Button>
            </div>
            {groups.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-text-muted">
                {t("aiSystem.overview.noRunning")}
              </div>
            ) : (
              <div className="ops-table-scroll overflow-x-auto">
                <table className="ops-data-table w-full text-sm">
                  <thead>
                    <tr className="border-b border-ui-border bg-surface-base/60 dark:bg-surface-card/[0.02]">
                      <th className="px-4 py-2.5 text-left font-semibold uppercase tracking-wide text-text-muted">
                        {t("aiSystem.columns.task")}
                      </th>
                      <th className="px-4 py-2.5 text-left font-semibold uppercase tracking-wide text-text-muted">
                        {t("aiSystem.overview.primary")}
                      </th>
                      <th className="px-4 py-2.5 text-left font-semibold uppercase tracking-wide text-text-muted">
                        {t("aiSystem.overview.fallbackCount")}
                      </th>
                      <th className="px-4 py-2.5 text-left font-semibold uppercase tracking-wide text-text-muted">
                        {t("aiSystem.overview.promptsActive")}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ui-border dark:divide-white/10">
                    {groups.map((group) => {
                      const primary = group.activeConfigs[0];
                      const fallbackCount = Math.max(0, group.activeConfigs.length - 1);
                      const promptsActive = group.prompts.filter((prompt) => prompt.isActive).length;
                      const label = primary
                        ? configProviderModelLabel(primary, maps)
                        : null;
                      return (
                        <tr
                          key={group.taskId}
                          className="cursor-pointer transition hover:bg-surface-base/70 dark:hover:bg-surface-card/[0.03]"
                          onClick={() => onNavigate("routing", { taskId: group.taskId })}
                        >
                          <td className="px-4 py-3">
                            <span className="block font-mono text-xs font-semibold text-text-primary">
                              {group.task?.code ?? group.taskId}
                            </span>
                            <span className="block text-[11px] text-text-muted">
                              {group.task?.name ?? "—"}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            {label ? (
                              <span className="flex flex-wrap items-center gap-1.5">
                                <span className="font-mono text-xs">
                                  {label.provider}/{label.model}
                                </span>
                                <CapabilityChip tone="brand">P{primary?.priority}</CapabilityChip>
                              </span>
                            ) : (
                              <Pill tone="warning" dot>
                                {t("aiSystem.overview.noActiveConfig")}
                              </Pill>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs tabular-nums">
                            {fallbackCount > 0 ? (
                              t("aiSystem.overview.fallbackValue", { count: fallbackCount })
                            ) : (
                              <span className="text-text-muted">{t("aiSystem.overview.none")}</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs tabular-nums">{promptsActive}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="grid min-w-0 gap-2 sm:grid-cols-3">
            <Button type="button" variant="secondary" size="sm" onClick={() => onCreate("key")}>
              <KeyRound className="h-3.5 w-3.5" />
              {t("aiSystem.overview.quickAddKey")}
            </Button>
            <Button type="button" variant="secondary" size="sm" onClick={() => onCreate("prompt")}>
              <ListTodo className="h-3.5 w-3.5" />
              {t("aiSystem.overview.quickAddPrompt")}
            </Button>
            <Button type="button" variant="secondary" size="sm" onClick={() => onCreate("model")}>
              <Boxes className="h-3.5 w-3.5" />
              {t("aiSystem.overview.quickAddModel")}
            </Button>
          </div>
        </div>

        <AssistantRolloutPanel />
      </div>
    </section>
  );
}
