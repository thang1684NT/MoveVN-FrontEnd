import OperationsFilterField from "@/components/operations/OperationsFilterField";
import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  BadgeDollarSign,
  BellRing,
  Calendar,
  Mail,
  RefreshCw,
  Save,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  TicketPercent,
  Timer,
  Truck,
  X,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import { showToast } from "@/components/common/toastStore";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import { getSystemConfigs, updateSystemConfigs, type SystemConfigItem } from "@/features/admin/services/systemConfigService";
import { getFormatLocale } from "@/i18n/formatLocale";
import { getApiErrorMessage } from "@/services/apiClient";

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
  showCategory,
  error,
  onChange,
}: {
  item: SystemConfigItem;
  value: string;
  showCategory: boolean;
  error?: string;
  onChange: (next: string) => void;
}) {
  const { t } = useTranslation("admin");
  const isChanged = value !== item.configValue;
  const unit = getUnit(item.displayName);
  const meta = getCategoryMeta(item.category);
  const CategoryIcon = meta.icon;
  const categoryLabel = meta.labelKey ? t(meta.labelKey) : item.category;

  return (
    <div
      id={`config-${item.id}`}
      className={`grid scroll-mt-24 gap-4 rounded-lg border p-4 transition-colors md:grid-cols-[minmax(0,1fr)_220px] md:items-center ${
        isChanged
          ? "border-amber-300 bg-amber-50/60 dark:border-amber-900/40 dark:bg-amber-950/20"
          : "border-transparent bg-transparent hover:border-ui-border hover:bg-surface-base/60 dark:hover:border-ui-border dark:hover:bg-surface-card/[0.03]"
      } target:bg-brand-50`}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-semibold text-text-primary dark:text-white">{item.displayName}</h3>
          {isChanged ? (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-caption font-semibold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
              {t("systemConfig.edited")}
            </span>
          ) : null}
          {showCategory ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-surface-subtle px-2 py-0.5 text-caption font-medium text-text-muted dark:bg-surface-elevated dark:text-text-secondary">
              <CategoryIcon className="h-3 w-3" />
              {categoryLabel}
            </span>
          ) : null}
        </div>
        <p className="mt-1 flex items-start gap-1.5 text-xs text-text-secondary dark:text-text-secondary">
          <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-slate-300 dark:bg-surface-subtle" aria-hidden="true" />
          {item.description}
        </p>
        <p className="mt-2 font-mono text-caption text-text-muted dark:text-text-muted">
          {t("systemConfig.updatedAt", { key: item.configKey, date: formatDate(item.updatedAt) })}
        </p>
      </div>

      {item.dataType === "bool" ? (
        <div className="md:justify-self-end">
          <button
            type="button"
            aria-label={item.displayName}
            aria-checked={value === "true"}
            onClick={() => onChange(value === "true" ? "false" : "true")}
            className={`group inline-flex items-center gap-2 rounded-full border py-1.5 pl-1.5 pr-3 text-caption font-semibold transition ${
              value === "true"
                ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                : "border-ui-border bg-surface-base text-text-muted dark:border-ui-border dark:bg-surface-elevated dark:text-text-muted"
            }`}
          >
            <span
              className={`relative h-5 w-9 rounded-full transition ${
                value === "true" ? "bg-emerald-500" : "bg-slate-300 dark:bg-surface-subtle"
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-surface-card shadow-sm transition-transform ${
                  value === "true" ? "translate-x-4" : "translate-x-0"
                }`}
              />
            </span>
            {value === "true" ? t("systemConfig.toggleOn") : t("systemConfig.toggleOff")}
          </button>
        </div>
      ) : (
        <div className="md:justify-self-end md:w-[220px]">
          <div className="relative">
            <input
              type={getInputType(item)}
              aria-label={item.displayName}
              min={0}
              step={item.dataType === "decimal" ? "0.01" : "1"}
              value={value}
              onChange={(event) => onChange(event.target.value)}
              className={`h-9 w-full rounded-md border bg-surface-card px-2.5 text-caption font-semibold text-text-primary shadow-sm outline-none transition focus:border-brand-400 focus:ring-4 focus:ring-brand-100 dark:bg-surface-card dark:text-text-primary dark:focus:ring-brand-900/40 ${
                isChanged
                  ? "border-amber-300 dark:border-amber-700"
                  : "border-ui-border shadow-slate-950/5 dark:border-ui-border"
              } ${unit ? "pr-12" : ""}`}
            />
            {unit ? (
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-caption font-medium text-text-muted dark:text-text-muted">
                {unit}
              </span>
            ) : null}
          </div>
          {error ? (
            <p className="mt-2 text-caption font-medium text-red-600 dark:text-red-400">{error}</p>
          ) : null}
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

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  const activeMeta = activeTab === "all" ? null : getCategoryMeta(activeTab);
  const ActiveIcon = activeMeta?.icon ?? SlidersHorizontal;
  const activeMetaLabel = activeMeta ? (activeMeta.labelKey ? t(activeMeta.labelKey) : activeTab) : t("systemConfig.allConfigs");

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 pb-24">
      <DashboardHeader
        compact
        eyebrow={t("systemConfig.eyebrow")}
        title={t("systemConfig.title")}
        description={t("systemConfig.description")}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              isLoading={refreshing}
              onClick={() => void loadConfigs(true)}
              className="inline-flex items-center gap-2"
            >
              <RefreshCw className={refreshing ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
              {t("systemConfig.refresh")}
            </Button>
            <Button
              type="button"
              isLoading={saving}
              disabled={changedItems.length === 0}
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-2"
            >
              <Save className="h-4 w-4" />
              {t("systemConfig.saveChanges")}
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-2.5">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-subtle px-3 py-1.5 text-caption font-semibold text-text-secondary dark:bg-surface-elevated dark:text-text-secondary">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          {t("systemConfig.configCount", { value: configs.length })}
        </span>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-caption font-semibold ${
            changedItems.length > 0
              ? "bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
              : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
          }`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${changedItems.length > 0 ? "bg-amber-500" : "bg-emerald-500"}`} />
          {changedItems.length > 0 ? t("systemConfig.unsavedChanges", { value: changedItems.length }) : t("systemConfig.allSaved")}
        </span>
        <OperationsFilterField label={t("ui.keyword")}><div className="relative ml-auto w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("systemConfig.searchPlaceholder")}
            className="h-9 w-full rounded-md border border-ui-border bg-surface-card pl-9 pr-9 text-caption text-text-primary outline-none transition focus:border-brand-400 focus:ring-4 focus:ring-brand-100 dark:border-ui-border dark:bg-surface-card dark:text-text-primary dark:focus:ring-brand-900/40"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-text-muted hover:text-text-secondary dark:hover:text-text-secondary"
              aria-label={t("systemConfig.clearSearch")}
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div></OperationsFilterField>
      </div>

      <div className="ops-table-scroll flex gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setActiveTab("all")}
          className={`inline-flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-caption font-bold transition-colors ${
            activeTab === "all"
              ? "bg-slate-900 text-white shadow-sm dark:bg-surface-card dark:text-text-muted"
              : "bg-surface-subtle text-text-secondary hover:bg-surface-subtle dark:bg-surface-elevated dark:text-text-secondary dark:hover:bg-surface-elevated"
          }`}
        >
          {t("ui.all")}
          <span className={`rounded-full px-1.5 text-caption font-semibold tabular-nums ${activeTab === "all" ? "bg-white/20" : "bg-surface-subtle dark:bg-surface-elevated"}`}>
            {configs.length}
          </span>
        </button>
        {categories.map((category) => {
          const meta = getCategoryMeta(category);
          const Icon = meta.icon;
          const categoryLabel = meta.labelKey ? t(meta.labelKey) : category;
          const count = configs.filter((item) => item.category === category).length;
          const isActive = activeTab === category;
          const hasChanges = changedItems.some((item) => item.category === category);
          return (
            <button
              key={category}
              type="button"
              onClick={() => setActiveTab(category)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-caption font-bold transition-colors ${
                isActive
                  ? "bg-slate-900 text-white shadow-sm dark:bg-surface-card dark:text-text-muted"
                  : "bg-surface-subtle text-text-secondary hover:bg-surface-subtle dark:bg-surface-elevated dark:text-text-secondary dark:hover:bg-surface-elevated"
              }`}
            >
              <Icon className="h-4 w-4" />
              {categoryLabel}
              <span
                className={`rounded-full px-1.5 text-caption font-semibold tabular-nums ${
                  isActive ? "bg-white/20" : "bg-surface-subtle dark:bg-surface-elevated"
                }`}
              >
                {count}
              </span>
              {hasChanges ? <span className="h-2 w-2 rounded-full bg-amber-400" aria-hidden="true" /> : null}
            </button>
          );
        })}
      </div>

      <section className="ops-card overflow-hidden rounded-xl border border-ui-border bg-surface-card shadow-sm shadow-slate-950/5 dark:border-ui-border dark:bg-surface-card dark:shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ui-border px-5 py-4 dark:border-ui-border">
          <div className="flex items-center gap-2.5">
            <span className="rounded-md bg-brand-50 p-2 text-brand-700 ring-1 ring-brand-100 dark:bg-brand-950/40 dark:text-brand-300 dark:ring-brand-900">
              <ActiveIcon className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold tracking-tight text-text-primary dark:text-white">
                {activeMetaLabel}
              </h2>
              <p className="text-caption text-text-muted dark:text-text-muted">{t("systemConfig.configCount", { value: visibleItems.length })}</p>
            </div>
          </div>
          {changedItems.length > 0 ? (
            <span className="rounded-full bg-amber-100 px-3 py-1 text-caption font-semibold text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
              {t("systemConfig.unsavedChanges", { value: changedItems.length })}
            </span>
          ) : null}
        </div>
        <div className="space-y-1 p-3">
          {visibleItems.length === 0 ? (
            <p className="py-10 text-center text-sm text-text-muted dark:text-text-muted">{t("systemConfig.empty")}</p>
          ) : (
            visibleItems.map((item) => (
              <ConfigRow
                key={item.configKey}
                item={item}
                showCategory={activeTab === "all"}
                error={sponsorErrors[item.configKey]}
                value={draft[item.configKey] ?? item.configValue}
                onChange={(next) =>
                  setDraft((prev) => ({
                    ...prev,
                    [item.configKey]: next,
                  }))
                }
              />
            ))
          )}
        </div>
      </section>

      {changedItems.length > 0 ? (
        <div className="ops-card sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-surface-card/95 p-4 shadow-lg shadow-slate-950/10 backdrop-blur dark:border-amber-900/40 dark:bg-surface-card/95">
          <p className="text-caption font-semibold text-text-primary dark:text-text-primary">
            {t("systemConfig.unsavedPrefix")} <span className="font-bold text-amber-600 dark:text-amber-400">{changedItems.length}</span> {t("systemConfig.unsavedSuffix")}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" onClick={handleReset}>
              {t("systemConfig.revert")}
            </Button>
            <Button type="button" isLoading={saving} onClick={() => void handleSave()} className="inline-flex items-center gap-2">
              <Save className="h-4 w-4" />
              {t("systemConfig.saveNow")}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
