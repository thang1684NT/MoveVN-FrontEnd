import {
  Boxes,
  FileText,
  KeyRound,
  LayoutDashboard,
  ListTodo,
  Route,
  Server,
  type LucideIcon,
} from "lucide-react";
import type {
  AiModel,
  AiPromptTemplate,
  AiProvider,
  AiProviderKey,
  AiSystemConfig,
  AiTask,
  AiTaskConfig,
} from "@/features/aiSystem/types";

export type AiSectionKey = "overview" | "routing" | "tasks" | "prompts" | "models" | "keys" | "providers";

export type AiEntityKind = "provider" | "key" | "model" | "task" | "prompt" | "config";

export type AiSectionMeta = {
  key: AiSectionKey;
  labelKey: string;
  descriptionKey: string;
  icon: LucideIcon;
  group: "operations" | "resources";
};

export const aiSections: AiSectionMeta[] = [
  {
    key: "overview",
    labelKey: "aiSystem.nav.overview",
    descriptionKey: "aiSystem.overview.description",
    icon: LayoutDashboard,
    group: "operations",
  },
  {
    key: "routing",
    labelKey: "aiSystem.nav.routing",
    descriptionKey: "aiSystem.routing.description",
    icon: Route,
    group: "operations",
  },
  {
    key: "tasks",
    labelKey: "aiSystem.nav.tasks",
    descriptionKey: "aiSystem.tasks.description",
    icon: ListTodo,
    group: "resources",
  },
  {
    key: "prompts",
    labelKey: "aiSystem.nav.prompts",
    descriptionKey: "aiSystem.prompts.description",
    icon: FileText,
    group: "resources",
  },
  {
    key: "models",
    labelKey: "aiSystem.nav.models",
    descriptionKey: "aiSystem.models.description",
    icon: Boxes,
    group: "resources",
  },
  {
    key: "keys",
    labelKey: "aiSystem.nav.keys",
    descriptionKey: "aiSystem.keys.description",
    icon: KeyRound,
    group: "resources",
  },
  {
    key: "providers",
    labelKey: "aiSystem.nav.providers",
    descriptionKey: "aiSystem.providers.description",
    icon: Server,
    group: "resources",
  },
];

export const aiSectionKeys = aiSections.map((section) => section.key);

export function isAiSectionKey(value: string | null): value is AiSectionKey {
  return !!value && (aiSectionKeys as string[]).includes(value);
}

export const emptyAiSystemConfig: AiSystemConfig = {
  providers: [],
  providerKeys: [],
  models: [],
  tasks: [],
  promptTemplates: [],
  taskConfigs: [],
};

export const defaultProviderForm: Partial<AiProvider> = { isEnabled: true };
export const defaultKeyForm: Partial<AiProviderKey> & { apiKey?: string } = {
  isActive: true,
  priority: 100,
};
export const defaultModelForm: Partial<AiModel> = {
  modelType: "chat",
  isEnabled: true,
  supportsJson: true,
  supportsStreaming: true,
};
export const defaultTaskForm: Partial<AiTask> = { taskType: "chat", isEnabled: true };
export const defaultPromptForm: Partial<AiPromptTemplate> = { version: 1, isActive: true };
export const defaultConfigForm: Partial<AiTaskConfig> = {
  temperature: 0,
  topP: 1,
  priority: 100,
  fallbackOrder: 1,
  timeoutSeconds: 30,
  responseFormat: "json_object",
  isActive: true,
};

export type AiSystemMaps = {
  providerById: Map<number, AiProvider>;
  taskById: Map<number, AiTask>;
  modelById: Map<number, AiModel>;
  keyById: Map<number, AiProviderKey>;
  promptById: Map<number, AiPromptTemplate>;
};

export function buildAiSystemMaps(data: AiSystemConfig): AiSystemMaps {
  return {
    providerById: new Map(data.providers.map((item) => [item.id, item])),
    taskById: new Map(data.tasks.map((item) => [item.id, item])),
    modelById: new Map(data.models.map((item) => [item.id, item])),
    keyById: new Map(data.providerKeys.map((item) => [item.id, item])),
    promptById: new Map(data.promptTemplates.map((item) => [item.id, item])),
  };
}

export function sortTaskConfigs(configs: AiTaskConfig[]) {
  return [...configs].sort(
    (a, b) => a.priority - b.priority || a.fallbackOrder - b.fallbackOrder || a.id - b.id,
  );
}

export type AiTaskGroup = {
  taskId: number;
  task?: AiTask;
  configs: AiTaskConfig[];
  activeConfigs: AiTaskConfig[];
  prompts: AiPromptTemplate[];
};

export function buildTaskGroups(data: AiSystemConfig): AiTaskGroup[] {
  const taskIds = new Set<number>([
    ...data.tasks.map((task) => task.id),
    ...data.taskConfigs.map((config) => config.taskId),
  ]);
  const taskById = new Map(data.tasks.map((task) => [task.id, task]));
  return [...taskIds]
    .map((taskId) => {
      const configs = sortTaskConfigs(data.taskConfigs.filter((config) => config.taskId === taskId));
      return {
        taskId,
        task: taskById.get(taskId),
        configs,
        activeConfigs: configs.filter((config) => config.isActive),
        prompts: data.promptTemplates.filter((prompt) => prompt.taskId === taskId),
      };
    })
    .sort((a, b) => (a.task?.code ?? String(a.taskId)).localeCompare(b.task?.code ?? String(b.taskId)));
}

export type AiConfigTestState =
  | { status: "loading" }
  | {
      status: "done";
      ok: boolean;
      message: string;
      latencyMs?: number;
      provider?: string;
      model?: string;
      fallback?: boolean;
      at: number;
    };

export type AiSystemHealthTone = "success" | "warning" | "danger";

export type AiSystemHealth = {
  providersActive: number;
  providersTotal: number;
  keysUsable: number;
  keysTotal: number;
  keysActive: number;
  missingKeyCount: number;
  failedKeyTestCount: number;
  modelsEnabled: number;
  modelsTotal: number;
  tasksEnabled: number;
  tasksTotal: number;
  configsActive: number;
  configsTotal: number;
  tasksWithoutActiveConfig: AiTask[];
  keyIssues: AiProviderKey[];
  issues: Array<{
    id: "missingKeys" | "failedKeys" | "tasksWithoutConfig";
    tone: AiSystemHealthTone;
    count: number;
    target: AiSectionKey;
  }>;
  tone: AiSystemHealthTone;
};

export function buildAiSystemHealth(data: AiSystemConfig): AiSystemHealth {
  const tasksWithoutActiveConfig = data.tasks.filter(
    (task) =>
      task.isEnabled &&
      !data.taskConfigs.some((config) => config.taskId === task.id && config.isActive),
  );
  const keyIssues = data.providerKeys.filter((key) => key.isActive && !key.hasKey);
  const failedKeyTestCount = data.providerKeys.filter(
    (key) => key.lastTestStatus && key.lastTestStatus.toLowerCase() !== "ok",
  ).length;
  const issues: AiSystemHealth["issues"] = [];
  if (keyIssues.length) {
    issues.push({ id: "missingKeys", tone: "danger", count: keyIssues.length, target: "keys" });
  }
  if (failedKeyTestCount) {
    issues.push({ id: "failedKeys", tone: "warning", count: failedKeyTestCount, target: "keys" });
  }
  if (tasksWithoutActiveConfig.length) {
    issues.push({
      id: "tasksWithoutConfig",
      tone: "warning",
      count: tasksWithoutActiveConfig.length,
      target: "routing",
    });
  }
  return {
    providersActive: data.providers.filter((item) => item.isEnabled).length,
    providersTotal: data.providers.length,
    keysUsable: data.providerKeys.filter((item) => item.isActive && item.hasKey).length,
    keysTotal: data.providerKeys.length,
    keysActive: data.providerKeys.filter((item) => item.isActive).length,
    missingKeyCount: keyIssues.length,
    failedKeyTestCount,
    modelsEnabled: data.models.filter((item) => item.isEnabled).length,
    modelsTotal: data.models.length,
    tasksEnabled: data.tasks.filter((item) => item.isEnabled).length,
    tasksTotal: data.tasks.length,
    configsActive: data.taskConfigs.filter((item) => item.isActive).length,
    configsTotal: data.taskConfigs.length,
    tasksWithoutActiveConfig,
    keyIssues,
    issues,
    tone: issues.some((issue) => issue.tone === "danger")
      ? "danger"
      : issues.length
        ? "warning"
        : "success",
  };
}

export function configProviderModelLabel(
  config: AiTaskConfig,
  maps: Pick<AiSystemMaps, "providerById" | "modelById">,
) {
  const provider = maps.providerById.get(config.providerId);
  const model = maps.modelById.get(config.modelId);
  return {
    provider: provider?.code ?? String(config.providerId),
    model: model?.modelCode ?? String(config.modelId),
    providerName: provider?.name ?? String(config.providerId),
    modelName: model?.displayName ?? model?.modelCode ?? String(config.modelId),
  };
}

export function providerUsage(data: AiSystemConfig, providerId: number) {
  return {
    keys: data.providerKeys.filter((key) => key.providerId === providerId),
    models: data.models.filter((model) => model.providerId === providerId),
    configs: data.taskConfigs.filter((config) => config.providerId === providerId),
  };
}

export function modelUsageCount(data: AiSystemConfig, modelId: number) {
  const model = data.models.find((item) => item.id === modelId);
  return data.taskConfigs.filter((config) => config.modelId === modelId ||
    (model && config.providerId === model.providerId && config.stepModel === model.modelCode)).length;
}

export function canTestAiFallback(data: AiSystemConfig, config: Partial<AiTaskConfig>) {
  const task = data.tasks.find((item) => item.id === config.taskId);
  if (!task?.isEnabled || !["vehicle_chatbot", "query_parser", "vehicle_reranker", "embedding"].includes(task.code)) return false;
  const candidates = sortTaskConfigs(data.taskConfigs.filter((item) => item.taskId === task.id && item.isActive &&
    data.models.some((model) => model.id === item.modelId && model.isEnabled) &&
    data.providers.some((provider) => provider.id === item.providerId && provider.isEnabled)));
  if (candidates[0]?.id !== config.id) return false;
  return candidates.slice(1).some((backup) =>
    (task.code !== "embedding" || (backup.providerId === config.providerId && backup.modelId === config.modelId)) &&
    data.providerKeys.some((key) => key.providerId === backup.providerId && key.isActive && key.hasKey));
}

export function promptVariableNames(prompt: {
  systemPrompt?: string | null;
  userPromptTemplate?: string | null;
}) {
  const seen = new Set<string>();
  const pattern = /\{\{\s*(\w+)\s*\}\}/g;
  for (const source of [prompt.systemPrompt ?? "", prompt.userPromptTemplate ?? ""]) {
    for (const match of source.matchAll(pattern)) seen.add(match[1]);
  }
  return [...seen].sort();
}

export function estimateTokens(value: string | null | undefined) {
  if (!value) return 0;
  return Math.max(1, Math.ceil(value.length / 4));
}

export function formatNumber(value: number | null | undefined, locale: string) {
  return typeof value === "number" && Number.isFinite(value)
    ? new Intl.NumberFormat(locale).format(value)
    : "—";
}

export function compactNumber(value: number | null | undefined) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  if (value >= 1_000_000) return `${Number((value / 1_000_000).toFixed(1))}M`;
  if (value >= 1_000) return `${Number((value / 1_000).toFixed(1))}k`;
  return String(value);
}

export function relativeTime(value: string | null | undefined, locale: string) {
  if (!value) return "";
  const time = Date.parse(value);
  if (Number.isNaN(time)) return "";
  const diffSeconds = Math.round((time - Date.now()) / 1000);
  const formatter = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const steps: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ["year", 60 * 60 * 24 * 365],
    ["month", 60 * 60 * 24 * 30],
    ["day", 60 * 60 * 24],
    ["hour", 60 * 60],
    ["minute", 60],
  ];
  for (const [unit, seconds] of steps) {
    if (Math.abs(diffSeconds) >= seconds) {
      return formatter.format(Math.round(diffSeconds / seconds), unit);
    }
  }
  return formatter.format(diffSeconds, "second");
}

export function isValidHttpUrl(value: string | null | undefined) {
  if (!value) return true;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}
