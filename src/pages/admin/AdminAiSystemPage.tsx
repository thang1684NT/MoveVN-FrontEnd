import { useCallback, useEffect, useMemo, useState, memo } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { isAxiosError } from "axios";
import {
  AlertTriangle,
  Bot,
  Boxes,
  KeyRound,
  Plus,
  RefreshCw,
  Server,
  SlidersHorizontal,
} from "lucide-react";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import OperationsHero from "@/components/operations/OperationsHero";
import { showToast } from "@/components/common/toastStore";
import {
  CapabilityChip,
  Pill,
  type StatusTone,
} from "@/features/aiSystem/components/AiSystemUi";
import KeyDrawer from "@/features/aiSystem/drawers/KeyDrawer";
import ModelDrawer from "@/features/aiSystem/drawers/ModelDrawer";
import PromptDrawer from "@/features/aiSystem/drawers/PromptDrawer";
import ProviderDrawer from "@/features/aiSystem/drawers/ProviderDrawer";
import TaskConfigDrawer from "@/features/aiSystem/drawers/TaskConfigDrawer";
import TaskDrawer from "@/features/aiSystem/drawers/TaskDrawer";
import OverviewSection from "@/features/aiSystem/sections/OverviewSection";
import ProvidersSection from "@/features/aiSystem/sections/ProvidersSection";
import KeysSection from "@/features/aiSystem/sections/KeysSection";
import ModelsSection from "@/features/aiSystem/sections/ModelsSection";
import TasksSection from "@/features/aiSystem/sections/TasksSection";
import PromptsSection from "@/features/aiSystem/sections/PromptsSection";
import RoutingSection from "@/features/aiSystem/sections/RoutingSection";
import {
  aiSections,
  buildAiSystemHealth,
  buildAiSystemMaps,
  emptyAiSystemConfig,
  isAiSectionKey,
  type AiConfigTestState,
  type AiEntityKind,
  type AiSectionKey,
} from "@/features/aiSystem/aiSystemModel";
import {
  getAiSystemConfig,
  deleteAiModel,
  saveAiModel,
  saveAiPromptTemplate,
  saveAiProvider,
  saveAiProviderKey,
  saveAiTask,
  saveAiTaskConfig,
  testAiTaskConfig,
} from "@/features/aiSystem/services/aiSystemService";
import type {
  AiModel,
  AiPromptTemplate,
  AiProvider,
  AiProviderKey,
  AiSystemConfig,
  AiTask,
  AiTaskConfig,
} from "@/features/aiSystem/types";
import type { AiEntity, AiEntitySeed } from "@/features/aiSystem/sections/types";
import { cn } from "@/utils/cn";

type DrawerState = {
  kind: AiEntityKind;
  entity: Partial<AiEntity> | null;
};

function readErrorText(error: unknown, fallback: string) {
  const detail = isAxiosError(error) ? error.response?.data : null;
  return Array.isArray(detail?.errors) ? detail.errors.join(" ") : detail?.message ?? fallback;
}

const MemoOverviewSection = memo(OverviewSection);
const MemoRoutingSection = memo(RoutingSection);
const MemoProvidersSection = memo(ProvidersSection);
const MemoKeysSection = memo(KeysSection);
const MemoModelsSection = memo(ModelsSection);
const MemoTasksSection = memo(TasksSection);
const MemoPromptsSection = memo(PromptsSection);


const healthToneClass: Record<StatusTone, string> = {
  success: "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-400/20",
  warning: "bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/20",
  danger: "bg-rose-50 text-rose-700 ring-rose-600/20 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-400/20",
  brand: "bg-brand-50 text-brand-700 ring-brand-600/20 dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-400/20",
  neutral: "bg-surface-subtle text-text-muted ring-slate-500/10 dark:bg-surface-elevated",
};

export default function AdminAiSystemPage() {
  const { t } = useTranslation("admin");
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState<AiSystemConfig>(emptyAiSystemConfig);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [apiError, setApiError] = useState("");
  const [drawer, setDrawer] = useState<DrawerState | null>(null);
  const [tests, setTests] = useState<Record<number, AiConfigTestState>>({});

  const rawSection = searchParams.get("section");
  const section: AiSectionKey = isAiSectionKey(rawSection) ? rawSection : "overview";
  const rawTask = searchParams.get("task");
  const taskFilter = rawTask && Number.isFinite(Number(rawTask)) ? Number(rawTask) : null;

  const maps = useMemo(() => buildAiSystemMaps(data), [data]);
  const health = useMemo(() => buildAiSystemHealth(data), [data]);

  const sectionMeta = aiSections.find((item) => item.key === section) ?? aiSections[0];

  const load = useCallback(
    async (showSpinner = true) => {
      if (showSpinner) setLoading(true);
      setLoadError("");
      try {
        setData((await getAiSystemConfig()) ?? emptyAiSystemConfig);
      } catch {
        setLoadError(t("aiSystem.loadFailed"));
      } finally {
        setLoading(false);
      }
    },
    [t],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const navigate = useCallback(
    (next: AiSectionKey, options?: { taskId?: number }) => {
      const params = new URLSearchParams(searchParams);
      params.set("section", next);
      if (options?.taskId) params.set("task", String(options.taskId));
      else params.delete("task");
      setSearchParams(params);
    },
    [searchParams, setSearchParams],
  );

  const openCreate = useCallback((kind: AiEntityKind, seed?: AiEntitySeed) => {
    setApiError("");
    setDrawer({ kind, entity: seed ?? null });
  }, []);

  const openEdit = useCallback((kind: AiEntityKind, entity: AiEntity) => {
    setApiError("");
    setDrawer({ kind, entity });
  }, []);

  const closeDrawer = useCallback(() => {
    setDrawer(null);
    setApiError("");
  }, []);

  const handleSave = useCallback(
    async (kind: AiEntityKind, value: Record<string, unknown>) => {
      setSaving(true);
      setApiError("");
      try {
        if (kind === "provider") await saveAiProvider(value as Partial<AiProvider>);
        else if (kind === "key") await saveAiProviderKey(value as Partial<AiProviderKey> & { apiKey?: string });
        else if (kind === "model") await saveAiModel(value as Partial<AiModel>);
        else if (kind === "task") await saveAiTask(value as Partial<AiTask>);
        else if (kind === "prompt") await saveAiPromptTemplate(value as Partial<AiPromptTemplate>);
        else await saveAiTaskConfig(value as Partial<AiTaskConfig>);
        closeDrawer();
        showToast({ type: "success", message: t("aiSystem.saveSuccess") });
        await load(false);
      } catch (error) {
        setApiError(readErrorText(error, t("aiSystem.saveFailed")));
      } finally {
        setSaving(false);
      }
    },
    [closeDrawer, load, t],
  );

  const testConfig = useCallback(
    async (configId: number, prompt = "Return JSON health check.", fallback = false) => {
      setTests((current) => ({ ...current, [configId]: { status: "loading" } }));
      try {
        const result = await testAiTaskConfig(configId, prompt, fallback);
        setTests((current) => ({
          ...current,
          [configId]: {
            status: "done",
            ok: !!result?.ok,
            latencyMs: result?.latencyMs,
            provider: result?.provider,
            model: result?.model,
            message: result?.message ?? "",
            fallback,
            at: Date.now(),
          },
        }));
      } catch (error) {
        setTests((current) => ({
          ...current,
          [configId]: {
            status: "done",
            ok: false,
            message: readErrorText(error, t("aiSystem.testFailed")),
            fallback,
            at: Date.now(),
          },
        }));
      }
    },
    [t],
  );

  const handleTestConfig = useCallback(
    (configId: number, fallback?: boolean) => {
      void testConfig(configId, undefined, fallback);
    },
    [testConfig],
  );

  const handleDeleteModel = useCallback(async (model: AiModel) => {
    await deleteAiModel(model.id);
    setData((current) => ({
      ...current,
      models: current.models.filter((item) => item.id !== model.id),
      taskConfigs: current.taskConfigs.filter((config) => config.modelId !== model.id).map((config) =>
        config.providerId === model.providerId && config.stepModel === model.modelCode
          ? { ...config, stepModel: null } : config),
    }));
    setTests({});
    showToast({ type: "success", message: t("aiSystem.models.deleteSuccess") });
    await load(false);
  }, [load, t]);

  const sharedProps = useMemo(
    () => ({
      data,
      maps,
      tests,
      onEdit: openEdit,
      onCreate: openCreate,
      onTestConfig: handleTestConfig,
      onDeleteModel: handleDeleteModel,
      onNavigate: navigate,
    }),
    [data, maps, tests, openEdit, openCreate, handleTestConfig, handleDeleteModel, navigate],
  );

  const healthTone: StatusTone =
    health.tone === "danger" ? "danger" : health.tone === "warning" ? "warning" : "success";
  const healthLabel =
    health.tone === "danger"
      ? t("aiSystem.hero.attention")
      : health.tone === "warning"
        ? t("aiSystem.hero.monitor")
        : t("aiSystem.hero.stable");

  const stripItems = [
    {
      key: "providers",
      icon: Server,
      label: t("aiSystem.overview.providers"),
      value: t("aiSystem.overview.providerValue", {
        active: health.providersActive,
        total: health.providersTotal,
      }),
      target: "providers" as const,
      tone: (health.providersActive === health.providersTotal ? "success" : "warning") as StatusTone,
    },
    {
      key: "keys",
      icon: KeyRound,
      label: t("aiSystem.overview.keys"),
      value: t("aiSystem.overview.keyValue", { usable: health.keysUsable, total: health.keysTotal }),
      target: "keys" as const,
      tone: (health.keysUsable === health.keysTotal ? "success" : "warning") as StatusTone,
    },
    {
      key: "models",
      icon: Boxes,
      label: t("aiSystem.overview.models"),
      value: t("aiSystem.overview.modelValue", { active: health.modelsEnabled, total: health.modelsTotal }),
      target: "models" as const,
      tone: (health.modelsEnabled === health.modelsTotal ? "success" : "warning") as StatusTone,
    },
    {
      key: "configs",
      icon: SlidersHorizontal,
      label: t("aiSystem.overview.configs"),
      value: t("aiSystem.overview.configValue", { active: health.configsActive, total: health.configsTotal }),
      target: "routing" as const,
      tone: (health.configsActive === health.configsTotal ? "success" : "warning") as StatusTone,
    },
  ];

  const sectionCounts: Record<AiSectionKey, number | null> = {
    overview: null,
    routing: data.taskConfigs.length,
    tasks: data.tasks.length,
    prompts: data.promptTemplates.length,
    models: data.models.length,
    keys: data.providerKeys.length,
    providers: data.providers.length,
  };

  function sectionWarning(key: AiSectionKey) {
    if (key === "keys" && health.missingKeyCount > 0) return true;
    if (key === "routing" && health.tasksWithoutActiveConfig.length > 0) return true;
    return false;
  }

  function renderSection() {
    if (loading && data === emptyAiSystemConfig) {
      return (
        <div className="flex min-h-[320px] items-center justify-center gap-2 rounded-2xl border border-ui-border bg-surface-card text-sm font-medium text-text-muted">
          <LoadingSpinner variant="inline" className="h-5 w-5" /> {t("aiSystem.loadingConfig")}
        </div>
      );
    }
    if (loadError && data === emptyAiSystemConfig) {
      return (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-6 py-12 text-center dark:border-rose-400/20 dark:bg-rose-500/10">
          <AlertTriangle className="h-7 w-7 text-rose-600 dark:text-rose-300" />
          <p className="text-sm font-semibold text-rose-800 dark:text-rose-200">{loadError}</p>
          <Button type="button" variant="secondary" size="sm" onClick={() => void load()}>
            {t("ui.retry")}
          </Button>
        </div>
      );
    }
    switch (section) {
      case "overview":
        return <MemoOverviewSection {...sharedProps} />;
      case "routing":
        return <MemoRoutingSection {...sharedProps} taskFilter={taskFilter} />;
      case "tasks":
        return <MemoTasksSection {...sharedProps} />;
      case "prompts":
        return <MemoPromptsSection {...sharedProps} />;
      case "models":
        return <MemoModelsSection {...sharedProps} />;
      case "keys":
        return <MemoKeysSection {...sharedProps} />;
      case "providers":
        return <MemoProvidersSection {...sharedProps} />;
      default:
        return null;
    }
  }

  const drawerEntity = drawer?.entity ?? null;

  return (
    <div className="mx-auto w-full max-w-wide min-w-0 space-y-4 pb-10">
      <OperationsHero>
        <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-brand-600 dark:text-brand-300">
              {t("aiSystem.eyebrow")}
            </p>
            <h1 className="mt-1 flex items-center gap-2 text-2xl font-bold text-text-primary">
              <Bot className="h-6 w-6 text-brand-600 dark:text-brand-300" />
              {t("aiSystem.title")}
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-text-muted">{t("aiSystem.description")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone={healthTone} dot>
              {healthLabel}
            </Pill>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={loading}
              onClick={() => {
                setLoadError("");
                void load();
              }}
            >
              {loading ? <LoadingSpinner variant="inline" className="h-3.5 w-3.5" /> : <RefreshCw className="h-3.5 w-3.5" />}
              {loading ? t("aiSystem.loading") : t("aiSystem.reload")}
            </Button>
            <Button type="button" size="sm" onClick={() => openCreate("config")}>
              <Plus className="h-4 w-4" />
              {t("aiSystem.routing.create")}
            </Button>
          </div>
        </div>
      </OperationsHero>

      <div className="grid min-w-0 grid-cols-2 gap-2 lg:grid-cols-4">
        {stripItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => navigate(item.target)}
              className={cn(
                "flex min-w-0 items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left ring-1 ring-inset transition hover:brightness-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500",
                healthToneClass[item.tone],
              )}
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/70 dark:bg-white/10">
                <Icon className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[11px] font-medium opacity-80">{item.label}</span>
                <span className="block truncate text-sm font-semibold tabular-nums">{item.value}</span>
              </span>
            </button>
          );
        })}
      </div>

      {health.issues.length ? (
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-400/20 dark:bg-amber-500/10 dark:text-amber-200">
          <span className="flex min-w-0 items-center gap-1.5 font-medium">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            {t("aiSystem.hero.issues", { count: health.issues.length })}
          </span>
          <button
            type="button"
            onClick={() => navigate(health.issues[0].target)}
            className="font-semibold underline underline-offset-4"
          >
            {t("aiSystem.hero.reviewIssues")}
          </button>
        </div>
      ) : null}

      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[13.5rem_minmax(0,1fr)]">
        <aside className="min-w-0 rounded-2xl border border-ui-border bg-surface-card p-2 shadow-sm lg:sticky lg:top-20 lg:p-2.5">
          <nav aria-label={t("aiSystem.nav.aria")} className="flex min-w-0 gap-1 overflow-x-auto lg:flex-col">
            {(["operations", "resources"] as const).map((group) => (
              <div key={group} className="flex min-w-0 gap-1 lg:block lg:space-y-0.5">
                <p className="hidden px-2 pb-1 pt-2 text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted lg:block">
                  {group === "operations" ? t("aiSystem.nav.operations") : t("aiSystem.nav.resources")}
                </p>
                {aiSections
                  .filter((item) => item.group === group)
                  .map((item) => {
                    const Icon = item.icon;
                    const active = section === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => navigate(item.key)}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-2.5 text-sm font-medium transition lg:w-full lg:justify-start",
                          active
                            ? "bg-brand-50 text-brand-800 ring-1 ring-inset ring-brand-600/20 dark:bg-brand-500/10 dark:text-brand-200 dark:ring-brand-400/20"
                            : "text-text-secondary hover:bg-surface-subtle hover:text-text-primary dark:hover:bg-surface-elevated",
                        )}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="whitespace-nowrap">{t(item.labelKey)}</span>
                        {sectionCounts[item.key] !== null ? (
                          <span
                            className={cn(
                              "ml-auto rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                              active
                                ? "bg-brand-100 text-brand-800 dark:bg-brand-500/20 dark:text-brand-200"
                                : "bg-surface-subtle text-text-muted dark:bg-surface-elevated",
                            )}
                          >
                            {sectionCounts[item.key]}
                          </span>
                        ) : null}
                        {sectionWarning(item.key) ? (
                          <span
                            className="h-1.5 w-1.5 rounded-full bg-amber-500"
                            aria-label={t("aiSystem.nav.warning")}
                          />
                        ) : null}
                      </button>
                    );
                  })}
              </div>
            ))}
          </nav>
          <p className="mt-2 hidden border-t border-ui-border px-2 pb-1 pt-2 text-[10px] leading-relaxed text-text-muted lg:block">
            {t("aiSystem.nav.footer")}
          </p>
        </aside>

        <div className="min-w-0">
          <div className="mb-3 flex min-w-0 flex-wrap items-center justify-between gap-2 lg:hidden">
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold text-text-primary">{t(sectionMeta.labelKey)}</h2>
              <p className="truncate text-[11px] text-text-muted">{t(sectionMeta.descriptionKey)}</p>
            </div>
            <CapabilityChip tone="brand">{t("aiSystem.hero.live")}</CapabilityChip>
          </div>
          {renderSection()}
        </div>
      </div>

      {drawer ? (
        <DrawerHost
          drawer={drawer}
          entity={drawerEntity}
          data={data}
          maps={maps}
          saving={saving}
          apiError={apiError}
          tests={tests}
          onClose={closeDrawer}
          onSave={handleSave}
          onTest={testConfig}
        />
      ) : null}
    </div>
  );
}

function DrawerHost({
  drawer,
  entity,
  data,
  maps,
  saving,
  apiError,
  tests,
  onClose,
  onSave,
  onTest,
}: {
  drawer: DrawerState;
  entity: Partial<AiEntity> | null;
  data: AiSystemConfig;
  maps: ReturnType<typeof buildAiSystemMaps>;
  saving: boolean;
  apiError: string;
  tests: Record<number, AiConfigTestState>;
  onClose: () => void;
  onSave: (kind: AiEntityKind, value: Record<string, unknown>) => void;
  onTest: (configId: number, prompt: string, fallback?: boolean) => void;
}) {
  if (drawer.kind === "provider") {
    return (
      <ProviderDrawer
        open
        initial={entity as Partial<AiProvider> | null}
        saving={saving}
        error={apiError}
        onClose={onClose}
        onSubmit={(value) => onSave("provider", value)}
      />
    );
  }
  if (drawer.kind === "key") {
    return (
      <KeyDrawer
        open
        initial={entity as (Partial<AiProviderKey> & { apiKey?: string }) | null}
        providers={data.providers}
        saving={saving}
        error={apiError}
        onClose={onClose}
        onSubmit={(value) => onSave("key", value)}
      />
    );
  }
  if (drawer.kind === "model") {
    return (
      <ModelDrawer
        open
        initial={entity as Partial<AiModel> | null}
        providers={data.providers}
        saving={saving}
        error={apiError}
        onClose={onClose}
        onSubmit={(value) => onSave("model", value)}
      />
    );
  }
  if (drawer.kind === "task") {
    return (
      <TaskDrawer
        open
        initial={entity as Partial<AiTask> | null}
        saving={saving}
        error={apiError}
        onClose={onClose}
        onSubmit={(value) => onSave("task", value)}
      />
    );
  }
  if (drawer.kind === "prompt") {
    return (
      <PromptDrawer
        open
        initial={entity as Partial<AiPromptTemplate> | null}
        tasks={data.tasks}
        saving={saving}
        error={apiError}
        onClose={onClose}
        onSubmit={(value) => onSave("prompt", value)}
      />
    );
  }
  const configEntity = entity as Partial<AiTaskConfig> | null;
  return (
    <TaskConfigDrawer
      open
      initial={configEntity}
      data={data}
      maps={maps}
      saving={saving}
      error={apiError}
      testState={configEntity?.id ? tests[configEntity.id] : undefined}
      onClose={onClose}
      onSubmit={(value) => onSave("config", value)}
      onTest={onTest}
    />
  );
}
