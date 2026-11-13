import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { FileText, Pencil, Plus } from "lucide-react";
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
import { estimateTokens, promptVariableNames } from "@/features/aiSystem/aiSystemModel";
import type { AiSectionSharedProps } from "@/features/aiSystem/sections/types";

export default function PromptsSection({ data, maps, onCreate, onEdit }: AiSectionSharedProps) {
  const { t } = useTranslation("admin");
  const [query, setQuery] = useState("");
  const [taskId, setTaskId] = useState("all");
  const [status, setStatus] = useState("all");

  const prompts = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return data.promptTemplates.filter((prompt) => {
      if (taskId !== "all" && String(prompt.taskId) !== taskId) return false;
      if (status === "on" && !prompt.isActive) return false;
      if (status === "off" && prompt.isActive) return false;
      if (!needle) return true;
      return [
        prompt.name,
        prompt.systemPrompt ?? "",
        prompt.userPromptTemplate ?? "",
        maps.taskById.get(prompt.taskId)?.code ?? "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [data.promptTemplates, maps.taskById, query, status, taskId]);

  return (
    <section className="min-w-0 space-y-4">
      <SectionHeader
        icon={FileText}
        title={t("aiSystem.prompts.title")}
        description={t("aiSystem.prompts.description")}
        count={data.promptTemplates.length}
        actions={
          <Button type="button" size="sm" onClick={() => onCreate("prompt")}>
            <Plus className="h-4 w-4" />
            {t("aiSystem.prompts.create")}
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
        <FilterSelect value={taskId} onChange={setTaskId} ariaLabel={t("aiSystem.columns.task")}>
          <option value="all">{t("aiSystem.catalog.allTasks")}</option>
          {data.tasks.map((task) => (
            <option key={task.id} value={task.id}>
              {task.code}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect value={status} onChange={setStatus} ariaLabel={t("ui.status")}>
          <option value="all">{t("aiSystem.catalog.allStatuses")}</option>
          <option value="on">{t("aiSystem.statusOn")}</option>
          <option value="off">{t("aiSystem.statusOff")}</option>
        </FilterSelect>
      </div>

      {prompts.length === 0 ? (
        <EmptyBlock
          icon={FileText}
          title={
            data.promptTemplates.length === 0
              ? t("aiSystem.prompts.emptyTitle")
              : t("aiSystem.catalog.noMatchTitle")
          }
          description={
            data.promptTemplates.length === 0
              ? t("aiSystem.prompts.emptyDescription")
              : t("aiSystem.catalog.noMatchDescription")
          }
          action={
            data.promptTemplates.length === 0 ? (
              <Button type="button" size="sm" onClick={() => onCreate("prompt")}>
                <Plus className="h-4 w-4" />
                {t("aiSystem.prompts.create")}
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="min-w-0 overflow-hidden rounded-2xl border border-ui-border bg-surface-card shadow-sm">
          <DataTable
            headers={[
              t("aiSystem.columns.task"),
              t("aiSystem.columns.name"),
              t("aiSystem.columns.version"),
              t("aiSystem.columns.variables"),
              t("aiSystem.columns.estimatedTokens"),
              t("ui.status"),
              "",
            ]}
            rows={prompts.map((prompt) => {
              const variables = promptVariableNames(prompt);
              const tokens =
                estimateTokens(prompt.systemPrompt) + estimateTokens(prompt.userPromptTemplate);
              return [
                <span key="t" className="font-mono text-xs">
                  {maps.taskById.get(prompt.taskId)?.code ?? prompt.taskId}
                </span>,
                <span key="n" className="flex min-w-0 flex-col">
                  <span className="font-medium text-text-primary">{prompt.name}</span>
                  <span className="line-clamp-1 max-w-md text-[11px] text-text-muted">
                    {prompt.systemPrompt || prompt.userPromptTemplate || "—"}
                  </span>
                </span>,
                <CapabilityChip key="v" tone={prompt.isActive ? "brand" : "neutral"}>
                  v{prompt.version}
                </CapabilityChip>,
                <span key="var" className="whitespace-nowrap text-xs tabular-nums">
                  {variables.length}
                </span>,
                <span key="tk" className="whitespace-nowrap text-xs tabular-nums" title={t("aiSystem.prompts.estimateHint")}>
                  ~{tokens}
                </span>,
                <StatusPill key="s" on={prompt.isActive} />,
                <RowActions key="a">
                  <InlineButton onClick={() => onEdit("prompt", prompt)}>
                    <Pencil className="h-3.5 w-3.5" /> {t("ui.edit")}
                  </InlineButton>
                </RowActions>,
              ];
            })}
          />
        </div>
      )}
    </section>
  );
}
