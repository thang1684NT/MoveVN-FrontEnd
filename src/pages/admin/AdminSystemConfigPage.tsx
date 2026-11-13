import OperationsHero from "@/components/operations/OperationsHero";
import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  BadgeDollarSign,
  BellRing,
  Calendar,
  CheckCircle2,
  LayoutGrid,
  Mail,
  PencilLine,
  RefreshCw,
  Save,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  TicketPercent,
  Timer,
  Truck,
  Undo2,
  X,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import { showToast } from "@/components/common/toastStore";
import { getSystemConfigs, updateSystemConfigs, type SystemConfigItem } from "@/features/admin/services/systemConfigService";
import { getFormatLocale } from "@/i18n/formatLocale";
import { getApiErrorMessage } from "@/services/apiClient";
import { cn } from "@/utils/cn";

const SPONSOR_FLAG_KEY = "sponsor_system_shared_enabled";
const SPONSOR_BUDGET_KEY = "sponsor_budget_total";
const SPONSOR_MAX_PER_VOUCHER_KEY = "sponsor_max_per_voucher";

function parseAmount(value: string | undefined) {
  if (value === undefined || value.trim() === "") return 0;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

const categoryMeta: Record<string, { labelKey: string; icon: typeof Timer }> = {
  "Background jobs": { labelKey: "systemConfig.categories.backgroundJobs", icon: Timer },
  Booking: { labelKey: "systemConfig.categories.booking", icon: Calendar },
  Notification: { labelKey: "systemConfig.categories.notification", icon: Mail },
  Reminder: { labelKey: "systemConfig.categories.reminder", icon: BellRing },
  Risk: { labelKey: "systemConfig.categories.risk", icon: ShieldAlert },
  Finance: { labelKey: "systemConfig.categories.finance", icon: BadgeDollarSign },
  Delivery: { labelKey: "systemConfig.categories.delivery", icon: Truck },
  Voucher: { labelKey: "systemConfig.categories.voucher", icon: TicketPercent },
};

function getCategoryMeta(category: string) {
  return categoryMeta[category] ?? { labelKey: "", icon: SlidersHorizontal };
}

function formatDate(value: string) {
  if (!value) return "-";
  return new Intl.DateTimeFormat(getFormatLocale(), { dateStyle: "short", timeStyle: "short" }).format(new Date(value));
}

function getUnit(displayName: string) {
  const match = /\(([^)]+)\)\s*$/.exec(displayName);
  return match ? match[1] : null;
}

function getInputType(item: SystemConfigItem) {
  if (item.dataType === "int" || item.dataType === "decimal") return "number";
  return "text";
}

function ConfigRow({
  item,
  value,
  error,
  onChange,
}: {
  item: SystemConfigItem;
  value: string;
  error?: string;
  onChange: (next: string) => void;
}) {
  const { t } = useTranslation("admin");
  const isChanged = value !== item.configValue;
  const unit = getUnit(item.displayName);
  const isOn = value === "true";

  return (
    <div
      id={`config-${item.id}`}
      className={cn(
        "grid scroll-mt-24 gap-3 border-l-2 px-4 py-3.5 transition-colors md:grid-cols-[minmax(0,1fr)_230px] md:items-center target:bg-brand-50/60",
        isChanged
          ? "border-l-amber-400 bg-amber-50/60 dark:border-l-amber-500/70 dark:bg-amber-950/10"
          : "border-l-transparent hover:bg-surface-base/60 dark:hover:bg-surface-card/[0.03]",
      )}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-semibold leading-5 text-text-primary dark:text-white">{item.displayName}</h3>
          {isChanged ? (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold leading-none text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
              {t("systemConfig.edited")}
            </span>
          ) : null}
        </div>
        <p className="mt-1 text-xs leading-5 text-text-secondary dark:text-text-secondary">{item.description}</p>
        <p className="mt-1.5 font-mono text-[11px] text-text-muted dark:text-text-muted">
          {t("systemConfig.updatedAt", { key: item.configKey, date: formatDate(item.updatedAt) })}
        </p>
      </div>

      {item.dataType === "bool" ? (
        <button
          type="button"
          role="switch"
          aria-label={item.displayName}
          aria-checked={isOn}
          onClick={() => onChange(isOn ? "false" : "true")}
          className={cn(
            "inline-flex items-center gap-2 justify-self-start rounded-full border py-1.5 pl-1.5 pr-3 text-xs font-semibold transition md:justify-self-end",
            isOn
              ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
              : "border-ui-border bg-surface-base text-text-muted dark:border-ui-border dark:bg-surface-elevated dark:text-text-muted",
          )}
        >
          <span className={cn("relative h-5 w-9 rounded-full transition-colors", isOn ? "bg-emerald-500" : "bg-slate-300 dark:bg-surface-subtle")}>
            <span
              className={cn(
                "absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform",
                isOn ? "translate-x-4" : "translate-x-0",
              )}
            />
          </span>
          {isOn ? t("systemConfig.toggleOn") : t("systemConfig.toggleOff")}
        </button>
      ) : (
        <div className="w-full md:w-[230px] md:justify-self-end">
          <div className="relative">
            <input
              type={getInputType(item)}
              aria-label={item.displayName}
              min={0}
              step={item.dataType === "decimal" ? "0.01" : "1"}
              value={value}
              onChange={(event) => onChange(event.target.value)}
              className={cn(
                "h-10 w-full rounded-lg border bg-surface-card px-3 text-sm font-semibold text-text-primary shadow-sm outline-none transition focus:border-brand-400 focus:ring-4 focus:ring-brand-100 dark:bg-surface-card dark:text-text-primary dark:focus:ring-brand-900/40",
                isChanged ? "border-amber-300 dark:border-amber-700" : "border-ui-border shadow-slate-950/5 dark:border-ui-border",
                unit && "pr-12",
              )}
            />
            {unit ? (
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-text-muted dark:text-text-muted">
                {unit}
              </span>
            ) : null}
          </div>
          {error ? <p className="mt-1.5 text-[11px] font-medium text-red-600 dark:text-red-400">{error}</p> : null}
        </div>
      )}
    </div>
  );
}

export default function AdminSystemConfigPage() {
  const { t } = useTranslation("admin");
  const { hash } = useLocation();
  const [configs, setConfigs] = useState<SystemConfigItem[]>([]);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<string>("all");
  const [query, setQuery] = useState("");

  async function loadConfigs(silent = false) {
    if (silent) setRefreshing(true);
    else setLoading(true);

    try {
      const data = await getSystemConfigs();
      setConfigs(data);
      setDraft(Object.fromEntries(data.map((item) => [item.configKey, item.configValue])));
    } catch (error) {
      showToast({
        type: "error",
        title: t("systemConfig.toast.loadErrorTitle"),
        message: getApiErrorMessage(error, t("systemConfig.toast.loadErrorMessage")),
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    void loadConfigs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const categories = useMemo(() => Array.from(new Set(configs.map((item) => item.category))), [configs]);

  const changedItems = useMemo(
    () => configs.filter((item) => draft[item.configKey] !== item.configValue),
    [configs, draft],
  );

  // Sponsor budget/limit must be strictly positive whenever the feature is ON.
  // 0 is never rendered or treated as "unlimited".
  const sponsorErrors = useMemo(() => {
    const effectiveValue = (key: string) =>
      draft[key] ?? configs.find((item) => item.configKey === key)?.configValue ?? "";
    if (effectiveValue(SPONSOR_FLAG_KEY) !== "true") return {} as Record<string, string>;

    const errors: Record<string, string> = {};
    if (parseAmount(effectiveValue(SPONSOR_BUDGET_KEY)) <= 0) {
      errors[SPONSOR_BUDGET_KEY] = t("systemConfig.sponsor.budgetRequired");
    }
    if (parseAmount(effectiveValue(SPONSOR_MAX_PER_VOUCHER_KEY)) <= 0) {
      errors[SPONSOR_MAX_PER_VOUCHER_KEY] = t("systemConfig.sponsor.maxPerVoucherRequired");
    }
    return errors;
  }, [configs, draft, t]);

  const visibleItems = useMemo(() => {
    const base = activeTab === "all" ? configs : configs.filter((item) => item.category === activeTab);
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (item) =>
        item.displayName.toLowerCase().includes(q) ||
        (item.description ?? "").toLowerCase().includes(q) ||
        item.configKey.toLowerCase().includes(q),
    );
  }, [configs, activeTab, query]);

  const visibleGroups = categories
    .filter((category) => activeTab === "all" || category === activeTab)
    .map((category) => {
      const items = visibleItems.filter((item) => item.category === category);
      return {
        category,
        meta: getCategoryMeta(category),
        items,
        hasChanges: items.some((item) => draft[item.configKey] !== item.configValue),
      };
    })
    .filter((group) => group.items.length > 0);

  useEffect(() => {
    if (/^#config-\d+$/.test(hash) && configs.length > 0) {
      const id = Number(hash.slice("#config-".length));
      const item = configs.find((c) => c.id === id);
      if (item) setActiveTab(item.category);
      document.getElementById(hash.slice(1))?.scrollIntoView({ block: "center" });
    }
  }, [hash, configs]);

  async function handleSave() {
    if (changedItems.length === 0) {
      showToast({ type: "info", title: t("systemConfig.toast.noChangesTitle"), message: t("systemConfig.toast.noChangesMessage") });
      return;
    }

    // Match backend: only block saves that touch sponsor keys, so a legacy invalid
    // state cannot lock unrelated admin edits.
    const sponsorKeys = new Set([SPONSOR_FLAG_KEY, SPONSOR_BUDGET_KEY, SPONSOR_MAX_PER_VOUCHER_KEY]);
    if (changedItems.some((item) => sponsorKeys.has(item.configKey))) {
      const sponsorError = Object.values(sponsorErrors)[0];
      if (sponsorError) {
        showToast({ type: "error", title: t("systemConfig.toast.sponsorInvalidTitle"), message: sponsorError });
        return;
      }
    }

    setSaving(true);
    try {
      const updated = await updateSystemConfigs({
        items: changedItems.map((item) => ({
          configKey: item.configKey,
          configValue: draft[item.configKey] ?? item.configValue,
        })),
      });
      setConfigs(updated);
      setDraft(Object.fromEntries(updated.map((item) => [item.configKey, item.configValue])));
      showToast({
        type: "success",
        title: t("systemConfig.toast.saveSuccessTitle"),
        message: t("systemConfig.toast.saveSuccessMessage", { value: changedItems.length }),
      });
    } catch (error) {
      showToast({
        type: "error",
        title: t("systemConfig.toast.saveErrorTitle"),
        message: getApiErrorMessage(error, t("systemConfig.toast.saveErrorMessage")),
      });
    } finally {
      setSaving(false);
    }
  }

  function handleReset() {
    setDraft(Object.fromEntries(configs.map((item) => [item.configKey, item.configValue])));
  }

  function revertItem(item: SystemConfigItem) {
    setDraft((prev) => ({ ...prev, [item.configKey]: item.configValue }));
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  const hasChanges = changedItems.length > 0;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 pb-24">
      <OperationsHero>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-brand-600 dark:text-brand-300">
              {t("systemConfig.eyebrow")}
            </p>
            <h1 className="mt-1 flex items-center gap-2 text-2xl font-bold text-text-primary">
              <SlidersHorizontal className="h-6 w-6 text-brand-600" />
              {t("systemConfig.title")}
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-text-muted">{t("systemConfig.description")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="secondary" size="sm" isLoading={refreshing} onClick={() => void loadConfigs(true)}>
              <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
              {t("systemConfig.refresh")}
            </Button>
            <Button
              type="button"
              size="sm"
              isLoading={saving}
              disabled={!hasChanges}
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-1.5"
            >
              <Save className="h-3.5 w-3.5" />
              {t("systemConfig.saveChanges")}
            </Button>
          </div>
        </div>
      </OperationsHero>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-2xl border border-ui-border bg-surface-card p-4 shadow-sm">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300">
            <SlidersHorizontal className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-2xl font-bold leading-tight tracking-tight text-text-primary">{configs.length}</p>
            <p className="text-xs font-medium text-text-secondary">{t("systemConfig.stats.configs")}</p>
            <p className="text-[11px] text-text-muted">{t("systemConfig.stats.configsHint")}</p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-ui-border bg-surface-card p-4 shadow-sm">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-subtle text-text-secondary dark:bg-surface-elevated dark:text-text-secondary">
            <LayoutGrid className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-2xl font-bold leading-tight tracking-tight text-text-primary">{categories.length}</p>
            <p className="text-xs font-medium text-text-secondary">{t("systemConfig.stats.groups")}</p>
            <p className="text-[11px] text-text-muted">{t("systemConfig.stats.groupsHint")}</p>
          </div>
        </div>
        <div
          className={cn(
            "flex items-center gap-3 rounded-2xl border p-4 shadow-sm",
            hasChanges
              ? "border-amber-200 bg-amber-50/70 dark:border-amber-900/40 dark:bg-amber-950/20"
              : "border-ui-border bg-surface-card",
          )}
        >
          <span
            className={cn(
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
              hasChanges
                ? "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
                : "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300",
            )}
          >
            {hasChanges ? <PencilLine className="h-5 w-5" /> : <CheckCircle2 className="h-5 w-5" />}
          </span>
          <div className="min-w-0">
            <p className={cn("text-2xl font-bold leading-tight tracking-tight", hasChanges ? "text-amber-700 dark:text-amber-300" : "text-emerald-600 dark:text-emerald-300")}>
              {changedItems.length}
            </p>
            <p className="text-xs font-medium text-text-secondary">{hasChanges ? t("systemConfig.stats.unsaved") : t("systemConfig.stats.saved")}</p>
            <p className="truncate text-[11px] text-text-muted">{hasChanges ? t("systemConfig.stats.unsavedHint") : t("systemConfig.stats.savedHint")}</p>
          </div>
        </div>
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-4">
          <div className="rounded-2xl border border-ui-border bg-surface-card p-3 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-0 flex-1 sm:max-w-xs">
                <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
                <input
                  type="text"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={t("systemConfig.searchPlaceholder")}
                  aria-label={t("systemConfig.searchPlaceholder")}
                  className="h-10 w-full rounded-lg border border-ui-border bg-surface-card pl-9 pr-9 text-sm text-text-primary outline-none transition placeholder:text-text-muted focus:border-brand-400 focus:ring-2 focus:ring-brand-100 dark:border-ui-border dark:bg-surface-card dark:text-text-primary dark:focus:ring-brand-900/40"
                />
                {query ? (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    className="absolute right-2 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-md text-text-muted hover:bg-surface-subtle hover:text-text-secondary dark:hover:bg-surface-elevated"
                    aria-label={t("systemConfig.clearSearch")}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>
              <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-surface-subtle px-2.5 py-1 text-[11px] font-semibold text-text-secondary dark:bg-surface-elevated dark:text-text-secondary">
                <Search className="h-3 w-3" />
                {t("systemConfig.configCount", { value: visibleItems.length })}
              </span>
            </div>

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTab("all")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all",
                  activeTab === "all"
                    ? "border-brand-600 bg-brand-600 text-white shadow-sm"
                    : "border-ui-border bg-surface-card text-text-secondary hover:border-brand-300 hover:text-brand-700 dark:text-text-secondary dark:hover:text-brand-300",
                )}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                {t("ui.all")}
                <span className={cn("rounded-full px-1.5 py-px text-[10px] font-bold tabular-nums", activeTab === "all" ? "bg-white/20" : "bg-surface-subtle dark:bg-surface-elevated")}>
                  {configs.length}
                </span>
              </button>
              {categories.map((category) => {
                const meta = getCategoryMeta(category);
                const Icon = meta.icon;
                const count = configs.filter((item) => item.category === category).length;
                const isActive = activeTab === category;
                const categoryChanged = changedItems.some((item) => item.category === category);
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setActiveTab(category)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all",
                      isActive
                        ? "border-brand-600 bg-brand-600 text-white shadow-sm"
                        : "border-ui-border bg-surface-card text-text-secondary hover:border-brand-300 hover:text-brand-700 dark:text-text-secondary dark:hover:text-brand-300",
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {meta.labelKey ? t(meta.labelKey) : category}
                    <span className={cn("rounded-full px-1.5 py-px text-[10px] font-bold tabular-nums", isActive ? "bg-white/20" : "bg-surface-subtle dark:bg-surface-elevated")}>
                      {count}
                    </span>
                    {categoryChanged ? <span className="h-1.5 w-1.5 rounded-full bg-amber-400" aria-hidden="true" /> : null}
                  </button>
                );
              })}
            </div>
          </div>

          {visibleGroups.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-ui-border bg-surface-card py-14 text-text-muted shadow-sm">
              <Search className="h-7 w-7" strokeWidth={1.5} />
              <p className="text-sm">{t("systemConfig.empty")}</p>
            </div>
          ) : (
            visibleGroups.map((group) => {
              const GroupIcon = group.meta.icon;
              const groupLabel = group.meta.labelKey ? t(group.meta.labelKey) : group.category;
              return (
                <section key={group.category} className="overflow-hidden rounded-2xl border border-ui-border bg-surface-card shadow-sm">
                  <header className="flex flex-wrap items-center justify-between gap-2 border-b border-ui-border bg-surface-base/50 px-4 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
                        <GroupIcon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <h2 className="flex items-center gap-2 text-sm font-semibold text-text-primary">
                          <span className="truncate">{groupLabel}</span>
                          <span className="rounded-full bg-surface-subtle px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-text-secondary dark:bg-surface-elevated dark:text-text-secondary">
                            {group.items.length}
                          </span>
                        </h2>
                      </div>
                    </div>
                    {group.hasChanges ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-semibold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                        {t("systemConfig.edited")}
                      </span>
                    ) : null}
                  </header>
                  <div className="divide-y divide-ui-border/70 dark:divide-ui-border/60">
                    {group.items.map((item) => (
                      <ConfigRow
                        key={item.configKey}
                        item={item}
                        error={sponsorErrors[item.configKey]}
                        value={draft[item.configKey] ?? item.configValue}
                        onChange={(next) =>
                          setDraft((prev) => ({
                            ...prev,
                            [item.configKey]: next,
                          }))
                        }
                      />
                    ))}
                  </div>
                </section>
              );
            })
          )}
        </div>

        <aside className="space-y-3 xl:sticky xl:top-4">
          <div className="rounded-2xl border border-ui-border bg-surface-card p-4 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-text-primary">{t("systemConfig.summaryTitle")}</h2>
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                  hasChanges
                    ? "bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
                    : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300",
                )}
              >
                <span className={cn("h-1.5 w-1.5 rounded-full", hasChanges ? "bg-amber-500" : "bg-emerald-500")} />
                {hasChanges ? t("systemConfig.unsavedChanges", { value: changedItems.length }) : t("systemConfig.allSaved")}
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-text-muted">{t("systemConfig.summaryHint")}</p>

            <div className="mt-3 max-h-72 space-y-1 overflow-auto rounded-xl border border-ui-border bg-surface-base/60 p-1.5">
              {hasChanges ? (
                changedItems.map((item) => (
                  <div key={item.configKey} className="flex items-center gap-2 rounded-lg bg-surface-card px-2 py-1.5">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[11px] font-semibold text-text-primary">{item.displayName}</p>
                      <p className="truncate font-mono text-[10px] text-text-muted">{item.configKey}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => revertItem(item)}
                      title={t("systemConfig.revertItem")}
                      aria-label={t("systemConfig.revertItem")}
                      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-amber-50 hover:text-amber-700 dark:hover:bg-amber-950/40 dark:hover:text-amber-300"
                    >
                      <Undo2 className="h-3 w-3" />
                    </button>
                  </div>
                ))
              ) : (
                <div className="flex flex-col items-center gap-1.5 py-6 text-center text-text-muted">
                  <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                  <p className="text-[11px]">{t("systemConfig.summaryEmpty")}</p>
                </div>
              )}
            </div>

            <Button type="button" isLoading={saving} disabled={!hasChanges} onClick={() => void handleSave()} className="mt-3 w-full">
              <Save className="h-4 w-4" />
              {t("systemConfig.saveNow")}
            </Button>
            <Button type="button" variant="secondary" disabled={!hasChanges} onClick={handleReset} className="mt-2 w-full">
              <Undo2 className="h-4 w-4" />
              {t("systemConfig.revert")}
            </Button>
          </div>
        </aside>
      </div>

      {hasChanges ? (
        <div className="sticky bottom-3 z-20 flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-surface-card/95 px-4 py-2.5 shadow-lg shadow-slate-950/10 backdrop-blur xl:hidden dark:border-amber-900/40">
          <p className="min-w-0 truncate text-xs font-semibold text-text-primary">
            {t("systemConfig.unsavedPrefix")} <span className="font-bold text-amber-600 dark:text-amber-400">{changedItems.length}</span> {t("systemConfig.unsavedSuffix")}
          </p>
          <Button type="button" size="sm" isLoading={saving} onClick={() => void handleSave()}>
            <Save className="h-3.5 w-3.5" />
            {t("systemConfig.saveNow")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
