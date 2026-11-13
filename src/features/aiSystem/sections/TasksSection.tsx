import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ListTodo, Pencil, Plus } from "lucide-react";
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
import type { AiSectionSharedProps } from "@/features/aiSystem/sections/types";

export default function TasksSection({ data, onCreate, onEdit, onNavigate }: AiSectionSharedProps) {
  const { t } = useTranslation("admin");
  const [query, setQuery] = useState("");
  const [type, setType] = useState("all");
  const [status, setStatus] = useState("all");

  const types = useMemo(
    () => [...new Set(data.tasks.map((task) => task.taskType))].sort(),
    [data.tasks],
  );

  const tasks = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return data.tasks.filter((task) => {
      if (type !== "all" && task.taskType !== type) return false;
      if (status === "on" && !task.isEnabled) return false;
      if (status === "off" && task.isEnabled) return false;
      if (!needle) return true;
      return [task.code, task.name, task.description ?? "", task.taskType]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [data.tasks, query, status, type]);

  return (
    <section className="min-w-0 space-y-4">
      <SectionHeader
        icon={ListTodo}
        title={t("aiSystem.tasks.title")}
        description={t("aiSystem.tasks.description")}
        count={data.tasks.length}
        actions={
          <Button type="button" size="sm" onClick={() => onCreate("task")}>
            <Plus className="h-4 w-4" />
            {t("aiSystem.tasks.create")}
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

      {tasks.length === 0 ? (
        <EmptyBlock
          icon={ListTodo}
          title={
            data.tasks.length === 0
              ? t("aiSystem.tasks.emptyTitle")
              : t("aiSystem.catalog.noMatchTitle")
          }
          description={
            data.tasks.length === 0
              ? t("aiSystem.tasks.emptyDescription")
              : t("aiSystem.catalog.noMatchDescription")
          }
          action={
            data.tasks.length === 0 ? (
              <Button type="button" size="sm" onClick={() => onCreate("task")}>
                <Plus className="h-4 w-4" />
                {t("aiSystem.tasks.create")}
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="min-w-0 overflow-hidden rounded-2xl border border-ui-border bg-surface-card shadow-sm">
          <DataTable
            headers={[
              t("aiSystem.columns.code"),
              t("aiSystem.columns.name"),
              t("aiSystem.columns.type"),
              t("aiSystem.columns.description"),
              t("aiSystem.columns.configs"),
              t("aiSystem.columns.prompts"),
              t("ui.status"),
              "",
            ]}
            rows={tasks.map((task) => {
              const configs = data.taskConfigs.filter((config) => config.taskId === task.id);
              const activeConfigs = configs.filter((config) => config.isActive).length;
              const prompts = data.promptTemplates.filter((prompt) => prompt.taskId === task.id).length;
              return [
                <button
                  key="c"
                  type="button"
                  onClick={() => onNavigate("routing", { taskId: task.id })}
                  className="font-mono text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300"
                >
                  {task.code}
                </button>,
                <span key="n" className="font-medium text-text-primary">
                  {task.name}
                </span>,
                <CapabilityChip key="t">{task.taskType}</CapabilityChip>,
                <span key="d" className="line-clamp-2 max-w-xs text-xs text-text-muted">
                  {task.description || "—"}
                </span>,
                <span key="cfg" className="whitespace-nowrap text-xs tabular-nums">
                  {configs.length}
                  {configs.length ? (
                    <span className="ml-1 text-text-muted">
                      ({t("aiSystem.tasks.activeCount", { count: activeConfigs })})
                    </span>
                  ) : null}
                </span>,
                <span key="pr" className="whitespace-nowrap text-xs tabular-nums">
                  {prompts}
                </span>,
                <StatusPill key="s" on={task.isEnabled} />,
                <RowActions key="a">
                  <InlineButton onClick={() => onEdit("task", task)}>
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
