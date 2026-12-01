import {
  AlertCircle,
  ArrowRight,
  Building2,
  Calculator,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Globe2,
  Info,
  Layers3,
  MapPin,
  Pencil,
  Percent,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  ShieldCheck,
  Tag,
  Trash2,
  UserRound,
  UsersRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import ActiveToggle from "@/components/common/ActiveToggle";
import Alert from "@/components/common/Alert";
import Button from "@/components/common/Button";
import FormDropdown from "@/components/common/FormDropdown";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Modal from "@/components/common/Modal";
import OperationsHero from "@/components/operations/OperationsHero";
import { getAdminUsers } from "@/features/admin/services/adminUserService";
import type { AdminUserListItem } from "@/features/admin/types";
import PlatformFeeKpi from "@/features/platformFeeRules/components/PlatformFeeKpi";
import PlatformFeePreview from "@/features/platformFeeRules/components/PlatformFeePreview";
import PlatformFeeSimulator from "@/features/platformFeeRules/components/PlatformFeeSimulator";
import { daysUntil, formatFeeRange, formatFeeValue, formatMoney, formatShortDate } from "@/features/platformFeeRules/format";
import {
  createPlatformFeeRule,
  deletePlatformFeeRule,
  getPlatformFeeRules,
  updatePlatformFeeRule,
} from "@/features/platformFeeRules/services/platformFeeRuleService";
import type { PlatformFeeRuleResponse } from "@/features/platformFeeRules/types";
import { getCatalogBrands, getCatalogModels, getCatalogPricingRegions } from "@/features/vehicles/services/vehicleService";
import type { CatalogBrand, CatalogModel, CatalogPricingRegion } from "@/features/vehicles/types";
import { cn } from "@/utils/cn";

const RULE_PAGE_SIZE = 10;
const OWNER_PAGE_SIZE = 10;
const OWNER_FETCH_SIZE = 100;
const EXPIRY_WINDOW_DAYS = 60;

const TARGET_TYPES = ["All", "Owner", "VehicleBrand", "VehicleModel", "PricingRegion"] as const;
const FEE_TYPES = ["Percentage", "Fixed"] as const;

type TargetType = (typeof TARGET_TYPES)[number];

type RuleDraft = {
  name: string;
  targetType: string;
  targetId: string;
  feeType: string;
  feeValue: string;
  minFee: string;
  maxFee: string;
  priority: string;
  startAt: string;
  endAt: string;
  isActive: boolean;
};

type FieldErrors = Partial<Record<"name" | "targetId" | "feeValue" | "priority" | "minFee" | "maxFee" | "endAt", string>>;

type DialogState =
  | { kind: "rule"; item?: PlatformFeeRuleResponse }
  | { kind: "owner"; owner: AdminUserListItem }
  | { kind: "bulk" }
  | { kind: "simulate" }
  | null;

type ScopeMeta = { labelKey: string; icon: LucideIcon; chipClass: string };

const SCOPE_META: Record<string, ScopeMeta> = {
  All: {
    labelKey: "All",
    icon: Globe2,
    chipClass: "bg-brand-50 text-brand-700 ring-brand-600/15 dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-400/20",
  },
  Owner: {
    labelKey: "Owner",
    icon: UserRound,
    chipClass: "bg-sky-50 text-sky-700 ring-sky-600/15 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-400/20",
  },
  VehicleBrand: {
    labelKey: "VehicleBrand",
    icon: Building2,
    chipClass: "bg-emerald-50 text-emerald-700 ring-emerald-600/15 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-400/20",
  },
  VehicleModel: {
    labelKey: "VehicleModel",
    icon: Tag,
    chipClass: "bg-amber-50 text-amber-700 ring-amber-600/15 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/20",
  },
  PricingRegion: {
    labelKey: "PricingRegion",
    icon: MapPin,
    chipClass: "bg-rose-50 text-rose-700 ring-rose-600/15 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-400/20",
  },
};

const controlClass =
  "h-10 w-full rounded-md border border-ui-border-strong bg-surface-card px-3 text-sm text-text-primary outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 disabled:bg-surface-base disabled:text-text-muted";

function emptyDraft(): RuleDraft {
  return {
    name: "",
    targetType: "All",
    targetId: "",
    feeType: "Percentage",
    feeValue: "",
    minFee: "",
    maxFee: "",
    priority: "100",
    startAt: "",
    endAt: "",
    isActive: true,
  };
}

function parseNumber(value: string) {
  if (!value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function getActiveOwnerRule(ownerId: number, rules: PlatformFeeRuleResponse[]) {
  return rules
    .filter((rule) => rule.targetType === "Owner" && rule.targetId === ownerId && rule.isActive)
    .sort((a, b) => a.priority - b.priority || a.id - b.id)[0];
}

function getDefaultRule(rules: PlatformFeeRuleResponse[]) {
  return rules
    .filter((rule) => (rule.targetType === "All" || rule.targetType === "Global") && rule.isActive)
    .sort((a, b) => a.priority - b.priority || a.id - b.id)[0];
}

function FormSection({ step, title, description, children }: { step: number; title: string; description?: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-ui-border bg-surface-card p-3.5">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-text-primary">
        <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-100 text-[10px] font-bold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">{step}</span>
        {title}
      </h3>
      {description ? <p className="mt-1 text-[11px] leading-4 text-text-muted">{description}</p> : null}
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

function Field({ label, htmlFor, error, hint, children }: { label: string; htmlFor?: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={htmlFor} className="block text-xs font-medium text-text-secondary">{label}</label>
      {children}
      {error ? <p className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p> : hint ? <p className="mt-1 text-[11px] text-text-muted">{hint}</p> : null}
    </div>
  );
}

export default function AdminPlatformFeeRulesPage() {
  const { t } = useTranslation("finance");

  const [items, setItems] = useState<PlatformFeeRuleResponse[]>([]);
  const [allRules, setAllRules] = useState<PlatformFeeRuleResponse[]>([]);
  const [owners, setOwners] = useState<AdminUserListItem[]>([]);
  const [ownerTotalCount, setOwnerTotalCount] = useState(0);
  const [brands, setBrands] = useState<CatalogBrand[]>([]);
  const [models, setModels] = useState<CatalogModel[]>([]);
  const [regions, setRegions] = useState<CatalogPricingRegion[]>([]);

  const [tab, setTab] = useState<"rules" | "owners">("rules");
  const [keyword, setKeyword] = useState("");
  const [appliedKeyword, setAppliedKeyword] = useState("");
  const [filterTargetType, setFilterTargetType] = useState("");
  const [filterActive, setFilterActive] = useState("");
  const [ownerKeyword, setOwnerKeyword] = useState("");
  const [appliedOwnerKeyword, setAppliedOwnerKeyword] = useState("");
  const [ownerFilter, setOwnerFilter] = useState("");
  const [ownerPage, setOwnerPage] = useState(1);

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [rulesTotal, setRulesTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [ownersLoading, setOwnersLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [dialog, setDialog] = useState<DialogState>(null);
  const [draft, setDraft] = useState<RuleDraft>(emptyDraft);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<PlatformFeeRuleResponse | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [selectedOwnerIds, setSelectedOwnerIds] = useState<number[]>([]);

  /* ---------------- data loading ---------------- */

  const loadOverview = useCallback(async () => {
    try {
      const result = await getPlatformFeeRules({ page: 1, pageSize: 1000 });
      setAllRules(result.items);
    } catch {
      setError(t("rules.loadError"));
    }
  }, [t]);

  const load = useCallback(async (nextPage = 1) => {
    setIsLoading(true);
    setError(null);
    try {
      const params: Record<string, string | number | boolean | undefined> = { page: nextPage, pageSize: RULE_PAGE_SIZE };
      if (appliedKeyword) params.keyword = appliedKeyword;
      if (filterTargetType) params.targetType = filterTargetType;
      if (filterActive === "true") params.isActive = true;
      else if (filterActive === "false") params.isActive = false;
      const result = await getPlatformFeeRules(params);
      setItems(result.items);
      setPage(result.page || 1);
      setTotalPages(Math.max(result.totalPages || 1, 1));
      setRulesTotal(result.totalCount ?? result.items.length);
    } catch {
      setError(t("rules.loadError"));
    } finally {
      setIsLoading(false);
    }
  }, [appliedKeyword, filterTargetType, filterActive, t]);

  const loadOwners = useCallback(async () => {
    setOwnersLoading(true);
    try {
      const result = await getAdminUsers({
        role: "Owner",
        keyword: appliedOwnerKeyword || undefined,
        page: 1,
        pageSize: OWNER_FETCH_SIZE,
      });
      setOwners(result.items);
      setOwnerTotalCount(result.totalCount ?? result.items.length);
    } catch {
      setError(t("rules.ownersError"));
    } finally {
      setOwnersLoading(false);
    }
  }, [appliedOwnerKeyword, t]);

  useEffect(() => {
    const timer = window.setTimeout(() => setAppliedKeyword(keyword.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [keyword]);

  useEffect(() => {
    const timer = window.setTimeout(() => setAppliedOwnerKeyword(ownerKeyword.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [ownerKeyword]);

  useEffect(() => {
    void load(1);
  }, [load]);

  useEffect(() => {
    void loadOwners();
  }, [loadOwners]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    let active = true;
    void Promise.allSettled([getCatalogBrands(), getCatalogModels(), getCatalogPricingRegions()]).then((results) => {
      if (!active) return;
      const [brandResult, modelResult, regionResult] = results;
      if (brandResult.status === "fulfilled") setBrands(brandResult.value);
      if (modelResult.status === "fulfilled") setModels(modelResult.value);
      if (regionResult.status === "fulfilled") setRegions(regionResult.value);
    });
    return () => {
      active = false;
    };
  }, []);

  /* ---------------- derived data ---------------- */

  const targetTypeOptions = useMemo(
    () => TARGET_TYPES.map((value) => ({ value, label: t(`rules.targets.${value}`) })),
    [t],
  );

  const feeTypeOptions = useMemo(
    () => FEE_TYPES.map((value) => ({ value, label: t(`rules.feeTypes.${value}`) })),
    [t],
  );

  const ownerOptions = useMemo(
    () => owners.map((owner) => ({ value: String(owner.userId), label: `${owner.fullName} — ${owner.email}` })),
    [owners],
  );

  const brandOptions = useMemo(() => brands.map((brand) => ({ value: String(brand.id), label: brand.name })), [brands]);
  const modelOptions = useMemo(() => models.map((model) => ({ value: String(model.id), label: model.name })), [models]);
  const regionOptions = useMemo(
    () => regions.map((region) => ({ value: String(region.id), label: region.description ? `${region.code} — ${region.description}` : region.code })),
    [regions],
  );

  const brandNames = useMemo(() => new Map(brands.map((brand) => [brand.id, brand.name])), [brands]);
  const modelNames = useMemo(() => new Map(models.map((model) => [model.id, model.name])), [models]);
  const regionNames = useMemo(
    () => new Map(regions.map((region) => [region.id, region.description ? `${region.code} — ${region.description}` : region.code])),
    [regions],
  );

  const defaultRule = useMemo(() => getDefaultRule(allRules), [allRules]);

  const ownerRuleById = useMemo(() => {
    const map = new Map<number, { rule?: PlatformFeeRuleResponse; inherited: boolean }>();
    owners.forEach((owner) => {
      const ownerRule = getActiveOwnerRule(owner.userId, allRules);
      map.set(owner.userId, { rule: ownerRule ?? defaultRule, inherited: !ownerRule && !!defaultRule });
    });
    return map;
  }, [allRules, defaultRule, owners]);

  const activeRuleCount = useMemo(() => allRules.filter((rule) => rule.isActive).length, [allRules]);

  const customOwnerCount = useMemo(
    () => new Set(allRules.filter((rule) => rule.isActive && rule.targetType === "Owner" && rule.targetId != null).map((rule) => rule.targetId)).size,
    [allRules],
  );

  const expiringRules = useMemo(() => {
    return allRules
      .filter((rule) => {
        if (!rule.isActive || !rule.endAt) return false;
        const days = daysUntil(rule.endAt);
        return days != null && days >= 0 && days <= EXPIRY_WINDOW_DAYS;
      })
      .sort((a, b) => (a.endAt ?? "").localeCompare(b.endAt ?? ""));
  }, [allRules]);

  const filteredOwners = useMemo(() => {
    return owners.filter((owner) => {
      const effective = ownerRuleById.get(owner.userId);
      if (ownerFilter === "custom") return !!effective?.rule && !effective.inherited;
      if (ownerFilter === "default") return !!effective?.inherited;
      return true;
    });
  }, [owners, ownerRuleById, ownerFilter]);

  const ownerTotalPages = Math.max(1, Math.ceil(filteredOwners.length / OWNER_PAGE_SIZE));
  const safeOwnerPage = Math.min(ownerPage, ownerTotalPages);
  const pagedOwners = filteredOwners.slice((safeOwnerPage - 1) * OWNER_PAGE_SIZE, safeOwnerPage * OWNER_PAGE_SIZE);
  const allVisibleOwnersSelected = filteredOwners.length > 0 && filteredOwners.every((owner) => selectedOwnerIds.includes(owner.userId));

  useEffect(() => {
    setOwnerPage(1);
  }, [ownerFilter, appliedOwnerKeyword]);

  useEffect(() => {
    if (ownerPage > ownerTotalPages) setOwnerPage(ownerTotalPages);
  }, [ownerPage, ownerTotalPages]);

  const pageNumbers = useMemo(() => {
    const pages: (number | "...")[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i += 1) pages.push(i);
    } else {
      pages.push(1);
      if (page > 3) pages.push("...");
      for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i += 1) pages.push(i);
      if (page < totalPages - 2) pages.push("...");
      pages.push(totalPages);
    }
    return pages;
  }, [page, totalPages]);

  /* ---------------- helpers ---------------- */

  const targetTypeLabel = useCallback(
    (value: string) => t(`rules.targets.${value === "Global" ? "All" : value}`, { defaultValue: value }),
    [t],
  );

  function targetName(rule: PlatformFeeRuleResponse) {
    if (rule.targetId == null) return null;
    switch (rule.targetType) {
      case "Owner":
        return owners.find((owner) => owner.userId === rule.targetId)?.fullName ?? `#${rule.targetId}`;
      case "VehicleBrand":
        return brandNames.get(rule.targetId) ?? `#${rule.targetId}`;
      case "VehicleModel":
        return modelNames.get(rule.targetId) ?? `#${rule.targetId}`;
      case "PricingRegion":
        return regionNames.get(rule.targetId) ?? `#${rule.targetId}`;
      default:
        return null;
    }
  }

  function describeValidity(rule: PlatformFeeRuleResponse) {
    const start = rule.startAt ? formatShortDate(rule.startAt) : null;
    const end = rule.endAt ? formatShortDate(rule.endAt) : null;
    const label = start && end
      ? `${start} – ${end}`
      : end
        ? t("rules.untilDate", { date: end })
        : start
          ? t("rules.fromDate", { date: start })
          : t("rules.noLimit");
    const days = daysUntil(rule.endAt);
    let sub = t("rules.noLimit");
    let tone: "muted" | "warn" = "muted";
    let expiring = false;
    if (rule.endAt) {
      if (!rule.isActive) {
        sub = t("rules.ruleOff");
      } else if (days == null) {
        sub = t("rules.noLimit");
      } else if (days < 0) {
        sub = t("rules.expired");
        tone = "warn";
      } else if (days === 0) {
        sub = t("rules.expiresToday");
        tone = "warn";
        expiring = true;
      } else if (days <= EXPIRY_WINDOW_DAYS) {
        sub = t("rules.daysLeft", { days });
        tone = "warn";
        expiring = true;
      } else {
        sub = t("rules.inEffect");
      }
    }
    return { label, sub, tone, expiring };
  }

  function targetOptionsFor(type: string) {
    switch (type) {
      case "Owner":
        return ownerOptions;
      case "VehicleBrand":
        return brandOptions;
      case "VehicleModel":
        return modelOptions;
      case "PricingRegion":
        return regionOptions;
      default:
        return [];
    }
  }

  function refreshFeeData() {
    void load(page);
    void loadOverview();
  }

  function goToPage(nextPage: number) {
    if (nextPage < 1 || nextPage > totalPages) return;
    void load(nextPage);
  }

  function resetFilters() {
    setKeyword("");
    setFilterTargetType("");
    setFilterActive("");
  }

  function patchDraft(patch: Partial<RuleDraft>) {
    setDraft((current) => ({ ...current, ...patch }));
  }

  function closeDialog() {
    setDialog(null);
    setFormError("");
    setFieldErrors({});
  }

  /* ---------------- dialogs ---------------- */

  function openCreate() {
    setDraft(emptyDraft());
    setFieldErrors({});
    setFormError("");
    setDialog({ kind: "rule" });
  }

  function openEdit(item: PlatformFeeRuleResponse) {
    setDraft({
      name: item.name,
      targetType: item.targetType === "Global" ? "All" : item.targetType,
      targetId: item.targetId != null ? String(item.targetId) : "",
      feeType: item.feeType,
      feeValue: String(item.feeValue),
      minFee: item.minFee != null ? String(item.minFee) : "",
      maxFee: item.maxFee != null ? String(item.maxFee) : "",
      priority: String(item.priority),
      startAt: item.startAt?.slice(0, 10) ?? "",
      endAt: item.endAt?.slice(0, 10) ?? "",
      isActive: item.isActive,
    });
    setFieldErrors({});
    setFormError("");
    setDialog({ kind: "rule", item });
  }

  function openOwnerDialog(owner: AdminUserListItem) {
    const effective = ownerRuleById.get(owner.userId);
    const customRule = effective && !effective.inherited ? effective.rule : undefined;
    const base = customRule ?? defaultRule;
    setDraft({
      name: customRule?.name ?? t("rules.ownerRuleName", { name: owner.fullName }),
      targetType: "Owner",
      targetId: String(owner.userId),
      feeType: base?.feeType ?? "Percentage",
      feeValue: String(base?.feeValue ?? 10),
      minFee: base?.minFee != null ? String(base.minFee) : "",
      maxFee: base?.maxFee != null ? String(base.maxFee) : "",
      priority: String(customRule?.priority ?? 10),
      startAt: customRule?.startAt?.slice(0, 10) ?? "",
      endAt: customRule?.endAt?.slice(0, 10) ?? "",
      isActive: true,
    });
    setFieldErrors({});
    setFormError("");
    setDialog({ kind: "owner", owner });
  }

  function openBulkDialog() {
    if (selectedOwnerIds.length === 0) return;
    setDraft({
      ...emptyDraft(),
      name: t("rules.bulkName", { count: selectedOwnerIds.length }),
      targetType: "Owner",
      feeType: "Percentage",
      feeValue: "10",
      priority: "10",
    });
    setFieldErrors({});
    setFormError("");
    setDialog({ kind: "bulk" });
  }

  function validateDraft(mode: "rule" | "owner" | "bulk") {
    const errors: FieldErrors = {};
    if (mode === "rule") {
      if (!draft.name.trim()) errors.name = t("rules.validation.name");
      if (draft.targetType !== "All" && !draft.targetId) errors.targetId = t("rules.targetRequired");
    }

    const feeValue = parseNumber(draft.feeValue);
    if (feeValue == null || feeValue <= 0) {
      errors.feeValue = t("rules.validation.feeValue");
    } else if (draft.feeType === "Percentage" && feeValue > 100) {
      errors.feeValue = t("rules.validation.percentageMax");
    }

    const priority = parseNumber(draft.priority);
    if (priority == null || priority < 0) errors.priority = t("rules.validation.priority");

    const minFee = parseNumber(draft.minFee);
    const maxFee = parseNumber(draft.maxFee);
    if (minFee != null && minFee < 0) errors.minFee = t("rules.validation.negative");
    if (maxFee != null && maxFee < 0) errors.maxFee = t("rules.validation.negative");
    if (minFee != null && maxFee != null && minFee > maxFee) errors.maxFee = t("rules.validation.minMax");
    if (draft.startAt && draft.endAt && draft.endAt < draft.startAt) errors.endAt = t("rules.validation.dateOrder");

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setFormError(t("rules.invalidForm"));
      return false;
    }
    setFormError("");
    return true;
  }

  async function handleSave() {
    if (!dialog) return;
    const mode = dialog.kind === "rule" ? "rule" : dialog.kind === "owner" ? "owner" : dialog.kind === "bulk" ? "bulk" : null;
    if (!mode || !validateDraft(mode)) return;

    setSaving(true);
    setFormError("");
    try {
      const common = {
        feeType: draft.feeType,
        feeValue: Number(draft.feeValue),
        minFee: parseNumber(draft.minFee),
        maxFee: parseNumber(draft.maxFee),
        priority: Number(draft.priority),
        startAt: draft.startAt || null,
        endAt: draft.endAt || null,
      };

      if (dialog.kind === "rule") {
        const data = {
          ...common,
          name: draft.name.trim(),
          targetType: draft.targetType,
          targetId: draft.targetType === "All" ? null : Number(draft.targetId),
        };
        if (dialog.item) await updatePlatformFeeRule(dialog.item.id, { ...data, isActive: draft.isActive });
        else await createPlatformFeeRule(data);
      } else if (dialog.kind === "owner") {
        const { owner } = dialog;
        const existing = getActiveOwnerRule(owner.userId, allRules);
        const data = {
          ...common,
          name: draft.name.trim() || t("rules.ownerRuleName", { name: owner.fullName }),
          targetType: "Owner",
          targetId: owner.userId,
        };
        if (existing) await updatePlatformFeeRule(existing.id, { ...data, isActive: true });
        else await createPlatformFeeRule(data);
      } else if (dialog.kind === "bulk") {
        const selectedOwners = owners.filter((owner) => selectedOwnerIds.includes(owner.userId));
        await Promise.all(selectedOwners.map((owner) => {
          const effective = ownerRuleById.get(owner.userId);
          const existing = effective && !effective.inherited ? effective.rule : undefined;
          const data = {
            ...common,
            name: existing?.name || t("rules.ownerRuleName", { name: owner.fullName }),
            targetType: "Owner",
            targetId: owner.userId,
          };
          return existing ? updatePlatformFeeRule(existing.id, { ...data, isActive: true }) : createPlatformFeeRule(data);
        }));
        setSelectedOwnerIds([]);
      }

      closeDialog();
      refreshFeeData();
    } catch {
      setFormError(t("rules.saveError"));
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(item: PlatformFeeRuleResponse) {
    try {
      await updatePlatformFeeRule(item.id, {
        name: item.name,
        targetType: item.targetType,
        targetId: item.targetId,
        feeType: item.feeType,
        feeValue: item.feeValue,
        minFee: item.minFee,
        maxFee: item.maxFee,
        priority: item.priority,
        startAt: item.startAt,
        endAt: item.endAt,
        isActive: !item.isActive,
      });
      refreshFeeData();
    } catch {
      setError(t("rules.toggleError"));
    }
  }

  function openDeleteConfirm(item: PlatformFeeRuleResponse) {
    setDeleteTarget(item);
    setDeleteError(null);
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deletePlatformFeeRule(deleteTarget.id);
      setDeleteTarget(null);
      refreshFeeData();
    } catch {
      setDeleteError(t("rules.deleteError"));
    } finally {
      setDeleting(false);
    }
  }

  function resetOwnerFee(owner: AdminUserListItem) {
    const effective = ownerRuleById.get(owner.userId);
    if (!effective?.rule || effective.inherited) return;
    closeDialog();
    openDeleteConfirm(effective.rule);
  }

  function toggleOwner(ownerId: number) {
    setSelectedOwnerIds((current) => current.includes(ownerId) ? current.filter((id) => id !== ownerId) : [...current, ownerId]);
  }

  function toggleAllOwners() {
    const visibleIds = filteredOwners.map((owner) => owner.userId);
    setSelectedOwnerIds((current) => {
      const allSelected = visibleIds.length > 0 && visibleIds.every((id) => current.includes(id));
      if (allSelected) return current.filter((id) => !visibleIds.includes(id));
      return Array.from(new Set([...current, ...visibleIds]));
    });
  }

  /* ---------------- derived dialog data ---------------- */

  const ruleDialog = dialog?.kind === "rule" ? dialog : null;
  const ownerDialog = dialog?.kind === "owner" ? dialog : null;
  const bulkDialog = dialog?.kind === "bulk" ? dialog : null;

  const draftFee = {
    feeType: draft.feeType,
    feeValue: Number(draft.feeValue) || 0,
    minFee: parseNumber(draft.minFee),
    maxFee: parseNumber(draft.maxFee),
  };

  const defaultFeeValue = formatFeeValue(defaultRule);
  const activeCustomOwnerRate = ownerTotalCount > 0 ? Math.round((customOwnerCount / ownerTotalCount) * 100) : 0;
  const rulesStart = rulesTotal === 0 ? 0 : (page - 1) * RULE_PAGE_SIZE + 1;
  const rulesEnd = Math.min(page * RULE_PAGE_SIZE, rulesTotal || items.length);
  const ownerStart = filteredOwners.length === 0 ? 0 : (safeOwnerPage - 1) * OWNER_PAGE_SIZE + 1;
  const ownerEnd = Math.min(safeOwnerPage * OWNER_PAGE_SIZE, filteredOwners.length);

  const targetPickerOptions = (() => {
    const options = targetOptionsFor(draft.targetType);
    if (draft.targetId && !options.some((option) => option.value === draft.targetId)) {
      return [{ value: draft.targetId, label: `#${draft.targetId}` }, ...options];
    }
    return options;
  })();

  return (
    <div className="reports-compact space-y-5">
      <OperationsHero>
        <div className="ops-page-heading-row">
          <div className="ops-page-heading-copy">
            <h1 className="text-2xl font-semibold text-text-primary">{t("rules.title")}</h1>
            <p className="mt-1 text-sm text-text-muted">{t("rules.description")}</p>
          </div>
          <div className="ops-page-heading-actions">
            <Button variant="secondary" onClick={() => setDialog({ kind: "simulate" })}>
              <Calculator className="h-4 w-4" /> {t("rules.simulate")}
            </Button>
            <Button onClick={openCreate}><Plus className="h-4 w-4" /> {t("rules.add")}</Button>
          </div>
        </div>
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-brand-100 bg-surface-card/70 px-3 py-2 text-[11px] leading-4 text-text-secondary dark:border-brand-500/20 dark:bg-surface-card/40">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600 dark:text-brand-300" />
          <span>{t("rules.applyHint")}</span>
        </div>
      </OperationsHero>

      {error && <Alert variant="error">{error}</Alert>}

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4" aria-label={t("rules.overviewAria")}>
        <PlatformFeeKpi
          label={t("rules.kpi.default")}
          value={defaultFeeValue ?? "—"}
          note={defaultRule ? t("rules.kpi.defaultNote", { range: formatFeeRange(t, defaultRule) }) : t("rules.kpi.defaultEmpty")}
          icon={Percent}
          tone="bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300"
        />
        <PlatformFeeKpi
          label={t("rules.kpi.active")}
          value={activeRuleCount}
          unit={`/ ${allRules.length}`}
          note={t("rules.kpi.activeNote", { count: allRules.length - activeRuleCount })}
          icon={ShieldCheck}
          tone="bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
        />
        <PlatformFeeKpi
          label={t("rules.kpi.owners")}
          value={customOwnerCount}
          unit={`/ ${ownerTotalCount || "—"}`}
          note={t("rules.kpi.ownersNote", { rate: activeCustomOwnerRate })}
          icon={UsersRound}
          tone="bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300"
        />
        <PlatformFeeKpi
          label={t("rules.kpi.expiring")}
          value={expiringRules.length}
          unit={t("rules.kpi.expiringUnit")}
          note={expiringRules[0]
            ? t("rules.kpi.expiringNote", { name: expiringRules[0].name, days: daysUntil(expiringRules[0].endAt) ?? 0 })
            : t("rules.kpi.expiringEmpty")}
          icon={Clock}
          tone="bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300"
        />
      </section>

      <section className="ops-card min-w-0 overflow-hidden rounded-2xl border border-ui-border bg-surface-card shadow-sm" aria-label={t("rules.listAria")}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ui-border px-4 py-3">
          <div role="tablist" aria-label={t("rules.tabsAria")} className="inline-flex rounded-lg border border-ui-border bg-surface-base p-1">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "rules"}
              aria-controls="platform-fee-rules-panel"
              onClick={() => setTab("rules")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition",
                tab === "rules" ? "bg-brand-700 text-white shadow-xs" : "text-text-secondary hover:bg-surface-card",
              )}
            >
              <Layers3 className="h-3.5 w-3.5" /> {t("rules.tabRules")}
              <span className={cn("rounded-full px-1.5 text-[10px]", tab === "rules" ? "bg-white/20" : "bg-surface-subtle text-text-muted")}>{allRules.length || rulesTotal}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "owners"}
              aria-controls="platform-fee-rules-panel"
              onClick={() => setTab("owners")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition",
                tab === "owners" ? "bg-brand-700 text-white shadow-xs" : "text-text-secondary hover:bg-surface-card",
              )}
            >
              <UsersRound className="h-3.5 w-3.5" /> {t("rules.tabOwners")}
              <span className={cn("rounded-full px-1.5 text-[10px]", tab === "owners" ? "bg-white/20" : "bg-surface-subtle text-text-muted")}>{ownerTotalCount || owners.length}</span>
            </button>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] text-text-muted">
            <Info className="h-3 w-3" />
            {tab === "rules" ? t("rules.tabHintRules") : t("rules.tabHintOwners")}
          </span>
        </div>

        <div id="platform-fee-rules-panel" role="tabpanel">
          {tab === "rules" ? (
            <>
              <div className="flex flex-wrap items-center gap-2 border-b border-ui-border px-4 py-3">
                <div className="relative min-w-0 flex-1 basis-56">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
                  <input
                    value={keyword}
                    onChange={(event) => setKeyword(event.target.value)}
                    placeholder={t("rules.searchPlaceholder")}
                    aria-label={t("rules.keyword")}
                    className={cn(controlClass, "pl-9")}
                  />
                </div>
                <FormDropdown
                  className="w-40"
                  triggerClassName="min-h-10 py-1.5 text-xs"
                  value={filterTargetType}
                  onChange={setFilterTargetType}
                  options={[{ value: "", label: t("rules.allScopes") }, ...targetTypeOptions]}
                />
                <FormDropdown
                  className="w-36"
                  triggerClassName="min-h-10 py-1.5 text-xs"
                  value={filterActive}
                  onChange={setFilterActive}
                  options={[
                    { value: "", label: t("rules.allStatuses") },
                    { value: "true", label: t("rules.active") },
                    { value: "false", label: t("rules.inactive") },
                  ]}
                />
                {(keyword || filterTargetType || filterActive) ? (
                  <Button variant="ghost" size="sm" onClick={resetFilters}>
                    <X className="h-3.5 w-3.5" /> {t("rules.clearFilters")}
                  </Button>
                ) : null}
                <div className="ml-auto flex items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setDialog({ kind: "simulate" })}>
                    <Calculator className="h-3.5 w-3.5" /> {t("rules.simulate")}
                  </Button>
                </div>
              </div>

              <div className="ops-table-scroll overflow-x-auto">
                <table className="ops-data-table w-full min-w-[860px] divide-y divide-ui-border text-sm">
                  <thead className="text-left text-xs font-semibold uppercase text-text-muted">
                    <tr>
                      <th className="px-4 py-3">{t("rules.name")}</th>
                      <th className="px-3 py-3">{t("rules.scope")}</th>
                      <th className="px-3 py-3">{t("rules.formula")}</th>
                      <th className="px-3 py-3 text-center">{t("rules.priority")}</th>
                      <th className="px-3 py-3">{t("rules.validity")}</th>
                      <th className="px-3 py-3">{t("rules.status")}</th>
                      <th className="px-4 py-3 text-center">{t("rules.actions")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ui-border">
                    {items.map((item) => {
                      const scope = SCOPE_META[item.targetType] ?? SCOPE_META.All;
                      const ScopeIcon = scope.icon;
                      const name = targetName(item);
                      const validity = describeValidity(item);
                      return (
                        <tr key={item.id}>
                          <td className="px-4 py-3">
                            <div className="flex items-start gap-2.5">
                              <span className={cn(
                                "grid h-8 w-8 shrink-0 place-items-center rounded-lg",
                                item.feeType === "Percentage"
                                  ? "bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300"
                                  : "bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300",
                              )}>
                                {item.feeType === "Percentage" ? <Percent className="h-4 w-4" /> : <Receipt className="h-4 w-4" />}
                              </span>
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-text-primary" title={item.name}>{item.name}</p>
                                <p className="mt-0.5 text-[11px] text-text-muted">#{item.id} · {t("rules.updatedAt", { date: formatShortDate(item.updatedAt) })}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset", scope.chipClass)}>
                              <ScopeIcon className="h-3 w-3" />
                              {targetTypeLabel(item.targetType)}
                            </span>
                            {name ? <p className="mt-1 max-w-[180px] truncate text-[11px] text-text-muted" title={name}>{name}</p> : null}
                          </td>
                          <td className="px-3 py-3">
                            <p className="font-semibold tabular-nums text-brand-700 dark:text-brand-300">{formatFeeValue(item)}</p>
                            <p className="mt-0.5 whitespace-nowrap text-[11px] text-text-muted">{formatFeeRange(t, item)}</p>
                          </td>
                          <td className="px-3 py-3 text-center">
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-primary">
                              <i className={cn("h-1.5 w-1.5 rounded-full", item.priority >= 50 ? "bg-slate-400" : "bg-emerald-500")} />
                              {item.priority}
                            </span>
                          </td>
                          <td className="px-3 py-3">
                            <p className="whitespace-nowrap text-xs font-medium text-text-primary">{validity.label}</p>
                            <p className={cn("mt-0.5 whitespace-nowrap text-[11px]", validity.tone === "warn" ? "text-amber-600 dark:text-amber-400" : "text-text-muted")}>{validity.sub}</p>
                            {validity.expiring ? (
                              <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-600/15 dark:bg-amber-500/10 dark:text-amber-300">
                                <AlertCircle className="h-2.5 w-2.5" /> {t("rules.expiringSoon")}
                              </span>
                            ) : null}
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex items-center gap-2">
                              <ActiveToggle isActive={item.isActive} itemName={item.name} onToggle={() => handleToggleActive(item)} />
                              <span className={cn("whitespace-nowrap text-[11px] font-medium", item.isActive ? "text-emerald-700 dark:text-emerald-300" : "text-text-muted")}>
                                {item.isActive ? t("rules.active") : t("rules.inactive")}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                aria-label={t("rules.edit")}
                                type="button"
                                onClick={() => openEdit(item)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-brand-700 transition hover:bg-brand-50 dark:text-brand-300 dark:hover:bg-brand-500/10"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                aria-label={t("rules.delete")}
                                type="button"
                                onClick={() => openDeleteConfirm(item)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {!isLoading && items.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-10 text-center">
                          <p className="text-sm font-medium text-text-primary">{t("rules.empty")}</p>
                          <p className="mt-1 text-xs text-text-muted">{keyword || filterTargetType || filterActive ? t("rules.emptyFiltered") : t("rules.emptyAll")}</p>
                          {(keyword || filterTargetType || filterActive) ? (
                            <Button variant="secondary" size="sm" className="mt-3" onClick={resetFilters}><X className="h-3.5 w-3.5" /> {t("rules.clearFilters")}</Button>
                          ) : null}
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>

              {isLoading ? <div className="flex justify-center border-t border-ui-border py-4"><LoadingSpinner variant="inline" className="h-5 w-5" /></div> : null}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ui-border bg-surface-base px-4 py-3">
                <span className="text-xs text-text-muted">
                  {t("rules.showingRules", { from: rulesStart, to: rulesEnd, total: rulesTotal || items.length, active: activeRuleCount })}
                </span>
                {totalPages > 1 ? (
                  <div className="flex items-center gap-1">
                    <button aria-label={t("rules.previous")} type="button" disabled={page <= 1} onClick={() => goToPage(page - 1)} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-40">
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    {pageNumbers.map((value, index) => value === "..." ? (
                      <span key={`ellipsis-${index}`} className="flex h-8 w-8 items-center justify-center text-sm text-text-muted">…</span>
                    ) : (
                      <button key={value} type="button" onClick={() => goToPage(value)} className={cn("inline-flex h-8 w-8 items-center justify-center rounded-md text-sm font-medium transition-colors", value === page ? "bg-brand-700 text-white" : "text-text-secondary hover:bg-surface-subtle")}>{value}</button>
                    ))}
                    <button aria-label={t("rules.next")} type="button" disabled={page >= totalPages} onClick={() => goToPage(page + 1)} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-40">
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                ) : null}
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2 border-b border-ui-border px-4 py-3">
                <div className="relative min-w-0 flex-1 basis-56">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
                  <input
                    value={ownerKeyword}
                    onChange={(event) => setOwnerKeyword(event.target.value)}
                    placeholder={t("rules.ownerPlaceholder")}
                    aria-label={t("rules.ownerSearch")}
                    className={cn(controlClass, "pl-9")}
                  />
                </div>
                <FormDropdown
                  className="w-44"
                  triggerClassName="min-h-10 py-1.5 text-xs"
                  value={ownerFilter}
                  onChange={setOwnerFilter}
                  options={[
                    { value: "", label: t("rules.ownerFilterAll") },
                    { value: "custom", label: t("rules.ownerFilterCustom") },
                    { value: "default", label: t("rules.ownerFilterDefault") },
                  ]}
                />
                <Button variant="ghost" size="sm" onClick={() => void loadOwners()}>
                  <RefreshCw className="h-3.5 w-3.5" /> {t("rules.reload")}
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-b border-ui-border bg-brand-50/60 px-4 py-2.5 text-xs text-text-secondary dark:bg-brand-500/5">
                <Info className="h-3.5 w-3.5 shrink-0 text-brand-600 dark:text-brand-300" />
                <span>
                  {t("rules.ownerNotice", {
                    rule: defaultRule?.name ?? t("rules.default"),
                    fee: defaultRule ? `${formatFeeValue(defaultRule)} · ${formatFeeRange(t, defaultRule)}` : t("rules.notSet"),
                  })}
                </span>
                <button type="button" onClick={() => setTab("rules")} className="ml-auto inline-flex items-center gap-1 text-[11px] font-semibold text-brand-700 hover:underline dark:text-brand-300">
                  {t("rules.viewRules")} <ArrowRight className="h-3 w-3" />
                </button>
              </div>

              {selectedOwnerIds.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2 border-b border-brand-200 bg-brand-50 px-4 py-2.5 dark:border-brand-500/25 dark:bg-brand-500/10">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-800 dark:text-brand-200">
                    <CheckCircle className="h-3.5 w-3.5" /> {t("rules.selectedOwners", { count: selectedOwnerIds.length })}
                  </span>
                  <Button size="sm" onClick={openBulkDialog}><UsersRound className="h-3.5 w-3.5" /> {t("rules.bulkApply", { count: selectedOwnerIds.length })}</Button>
                  <Button size="sm" variant="ghost" onClick={() => setSelectedOwnerIds([])}>{t("rules.clearSelection")}</Button>
                </div>
              ) : null}

              <div className="ops-table-scroll overflow-x-auto">
                <table className="ops-data-table w-full min-w-[860px] divide-y divide-ui-border text-sm">
                  <thead className="text-left text-xs font-semibold uppercase text-text-muted">
                    <tr>
                      <th className="w-10 px-4 py-3">
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-brand-600"
                          aria-label={t("rules.selectAll")}
                          checked={allVisibleOwnersSelected}
                          onChange={toggleAllOwners}
                        />
                      </th>
                      <th className="px-3 py-3">{t("rules.owner")}</th>
                      <th className="px-3 py-3">{t("rules.currentFee")}</th>
                      <th className="px-3 py-3">{t("rules.source")}</th>
                      <th className="px-3 py-3">{t("rules.validity")}</th>
                      <th className="px-3 py-3">{t("rules.updated")}</th>
                      <th className="px-4 py-3 text-center">{t("rules.actions")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ui-border">
                    {pagedOwners.map((owner) => {
                      const effective = ownerRuleById.get(owner.userId);
                      const rule = effective?.rule;
                      const inherited = !!effective?.inherited;
                      const validity = rule?.startAt
                        ? `${formatShortDate(rule.startAt)} – ${rule.endAt ? formatShortDate(rule.endAt) : t("rules.noLimit")}`
                        : inherited ? t("rules.followDefault") : t("rules.noLimit");
                      return (
                        <tr key={owner.userId}>
                          <td className="px-4 py-3">
                            <input
                              type="checkbox"
                              aria-label={t("rules.selectOwner", { name: owner.fullName })}
                              className="h-4 w-4 accent-brand-600"
                              checked={selectedOwnerIds.includes(owner.userId)}
                              onChange={() => toggleOwner(owner.userId)}
                            />
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex items-center gap-2.5">
                              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-100 text-[11px] font-bold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                                {owner.fullName.split(" ").filter(Boolean).slice(-2).map((part) => part[0]).join("").toUpperCase()}
                              </span>
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-text-primary" title={owner.fullName}>{owner.fullName}</p>
                                <p className="mt-0.5 truncate text-[11px] text-text-muted" title={owner.email}>{owner.email}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <p className="font-semibold tabular-nums text-brand-700 dark:text-brand-300">{rule ? formatFeeValue(rule) : t("rules.notSet")}</p>
                            <p className="mt-0.5 whitespace-nowrap text-[11px] text-text-muted">{rule ? formatFeeRange(t, rule) : t("rules.noDefaultRule")}</p>
                          </td>
                          <td className="px-3 py-3">
                            <span className={cn(
                              "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset",
                              inherited
                                ? "bg-slate-50 text-slate-600 ring-slate-500/15 dark:bg-slate-500/10 dark:text-slate-300 dark:ring-slate-400/20"
                                : "bg-brand-50 text-brand-700 ring-brand-600/15 dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-400/20",
                            )}>
                              {inherited ? t("rules.sourceInherit") : t("rules.sourceCustom")}
                            </span>
                          </td>
                          <td className="px-3 py-3">
                            <p className="whitespace-nowrap text-xs font-medium text-text-primary">{validity}</p>
                            <p className="mt-0.5 text-[11px] text-text-muted">{inherited ? t("rules.fromDefaultRule") : t("rules.fromOwnerRule")}</p>
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap text-xs text-text-muted">{rule ? formatShortDate(rule.updatedAt) : "—"}</td>
                          <td className="px-4 py-3">
                            <div className="flex justify-center">
                              <Button size="sm" variant={inherited ? "secondary" : "primary"} onClick={() => openOwnerDialog(owner)}>
                                <Pencil className="h-3.5 w-3.5" /> {t("rules.configure")}
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {!ownersLoading && pagedOwners.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-10 text-center">
                          <p className="text-sm font-medium text-text-primary">{t("rules.empty")}</p>
                          <p className="mt-1 text-xs text-text-muted">{t("rules.noOwners")}</p>
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>

              {ownersLoading ? <div className="flex justify-center border-t border-ui-border py-4"><LoadingSpinner variant="inline" className="h-5 w-5" /></div> : null}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ui-border bg-surface-base px-4 py-3">
                <span className="text-xs text-text-muted">
                  {t("rules.showingOwners", { from: ownerStart, to: ownerEnd, total: ownerTotalCount || owners.length, custom: customOwnerCount })}
                </span>
                {ownerTotalPages > 1 ? (
                  <div className="flex items-center gap-1">
                    <button aria-label={t("rules.previous")} type="button" disabled={safeOwnerPage <= 1} onClick={() => setOwnerPage((current) => Math.max(1, current - 1))} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-40">
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <span className="px-1 text-xs text-text-muted">{t("rules.page", { page: safeOwnerPage, total: ownerTotalPages })}</span>
                    <button aria-label={t("rules.next")} type="button" disabled={safeOwnerPage >= ownerTotalPages} onClick={() => setOwnerPage((current) => Math.min(ownerTotalPages, current + 1))} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-40">
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                ) : null}
              </div>
            </>
          )}
        </div>
      </section>

      {/* Create / edit rule */}
      <Modal
        isOpen={!!ruleDialog}
        onClose={closeDialog}
        title={ruleDialog?.item ? t("rules.editTitle") : t("rules.createTitle")}
        className="max-w-4xl"
      >
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void handleSave();
          }}
        >
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
            <div className="space-y-4">
              {formError ? <Alert variant="error">{formError}</Alert> : null}

              <FormSection step={1} title={t("rules.sections.info")} description={t("rules.sections.infoHint")}>
                <Field label={t("rules.name")} htmlFor="rule-name" error={fieldErrors.name}>
                  <input
                    id="rule-name"
                    value={draft.name}
                    onChange={(event) => patchDraft({ name: event.target.value })}
                    placeholder={t("rules.namePlaceholder")}
                    className={cn(controlClass, "mt-1", fieldErrors.name && "border-red-400")}
                  />
                </Field>
              </FormSection>

              <FormSection step={2} title={t("rules.sections.scope")} description={t("rules.sections.scopeHint")}>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("rules.targetType")}>
                  {TARGET_TYPES.map((value) => {
                    const meta = SCOPE_META[value];
                    const ScopeIcon = meta.icon;
                    const selected = draft.targetType === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => patchDraft({ targetType: value, targetId: "" })}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition",
                          selected
                            ? "border-brand-500 bg-brand-50 text-brand-700 dark:border-brand-400/50 dark:bg-brand-500/10 dark:text-brand-300"
                            : "border-ui-border text-text-secondary hover:bg-surface-base",
                        )}
                      >
                        <ScopeIcon className="h-3.5 w-3.5" /> {t(`rules.targets.${meta.labelKey}`)}
                      </button>
                    );
                  })}
                </div>

                <Field label={t("rules.target")} error={fieldErrors.targetId}>
                  {draft.targetType === "All" ? (
                    <input value={t("rules.allTransactions")} disabled className={cn(controlClass, "mt-1")} />
                  ) : targetPickerOptions.length === 0 ? (
                    <input
                      type="number"
                      min={1}
                      value={draft.targetId}
                      onChange={(event) => patchDraft({ targetId: event.target.value })}
                      placeholder={t("rules.targetIdPlaceholder")}
                      className={cn(controlClass, "mt-1", fieldErrors.targetId && "border-red-400")}
                    />
                  ) : (
                    <FormDropdown
                      value={draft.targetId}
                      onChange={(value) => patchDraft({ targetId: value })}
                      options={targetPickerOptions}
                      placeholder={t("rules.chooseTarget")}
                      searchable
                    />
                  )}
                </Field>
              </FormSection>

              <FormSection step={3} title={t("rules.sections.formula")} description={t("rules.sections.formulaHint")}>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("rules.feeType")}>
                  {FEE_TYPES.map((value) => {
                    const selected = draft.feeType === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => patchDraft({ feeType: value })}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition",
                          selected
                            ? "border-brand-500 bg-brand-50 text-brand-700 dark:border-brand-400/50 dark:bg-brand-500/10 dark:text-brand-300"
                            : "border-ui-border text-text-secondary hover:bg-surface-base",
                        )}
                      >
                        {value === "Percentage" ? <Percent className="h-3.5 w-3.5" /> : <Receipt className="h-3.5 w-3.5" />}
                        {t(`rules.feeTypes.${value}`)}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field
                    label={draft.feeType === "Percentage" ? t("rules.percentageLabel") : t("rules.fixedLabel")}
                    htmlFor="rule-fee-value"
                    error={fieldErrors.feeValue}
                  >
                    <div className="relative mt-1">
                      <input
                        id="rule-fee-value"
                        type="number"
                        min={0}
                        step="any"
                        value={draft.feeValue}
                        onChange={(event) => patchDraft({ feeValue: event.target.value })}
                        placeholder={draft.feeType === "Percentage" ? t("rules.percentagePlaceholder") : t("rules.fixedPlaceholder")}
                        className={cn(controlClass, "pr-10", fieldErrors.feeValue && "border-red-400")}
                      />
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-text-muted">{draft.feeType === "Percentage" ? "%" : "₫"}</span>
                    </div>
                  </Field>
                  <Field label={t("rules.priority")} htmlFor="rule-priority" error={fieldErrors.priority} hint={t("rules.priorityHint")}>
                    <input
                      id="rule-priority"
                      type="number"
                      min={0}
                      step={1}
                      value={draft.priority}
                      onChange={(event) => patchDraft({ priority: event.target.value })}
                      className={cn(controlClass, "mt-1", fieldErrors.priority && "border-red-400")}
                    />
                  </Field>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label={t("rules.minFee")} htmlFor="rule-min" error={fieldErrors.minFee}>
                    <input
                      id="rule-min"
                      type="number"
                      min={0}
                      step={1000}
                      value={draft.minFee}
                      onChange={(event) => patchDraft({ minFee: event.target.value })}
                      placeholder={t("rules.optional")}
                      className={cn(controlClass, "mt-1", fieldErrors.minFee && "border-red-400")}
                    />
                  </Field>
                  <Field label={t("rules.maxFee")} htmlFor="rule-max" error={fieldErrors.maxFee}>
                    <input
                      id="rule-max"
                      type="number"
                      min={0}
                      step={1000}
                      value={draft.maxFee}
                      onChange={(event) => patchDraft({ maxFee: event.target.value })}
                      placeholder={t("rules.optional")}
                      className={cn(controlClass, "mt-1", fieldErrors.maxFee && "border-red-400")}
                    />
                  </Field>
                </div>
              </FormSection>

              <FormSection step={4} title={t("rules.sections.timing")} description={t("rules.sections.timingHint")}>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label={t("rules.from")} htmlFor="rule-start">
                    <input id="rule-start" type="date" value={draft.startAt} onChange={(event) => patchDraft({ startAt: event.target.value })} className={cn(controlClass, "mt-1")} />
                  </Field>
                  <Field label={t("rules.to")} htmlFor="rule-end" error={fieldErrors.endAt}>
                    <input id="rule-end" type="date" value={draft.endAt} onChange={(event) => patchDraft({ endAt: event.target.value })} className={cn(controlClass, "mt-1", fieldErrors.endAt && "border-red-400")} />
                  </Field>
                </div>
                {ruleDialog?.item ? (
                  <label className="flex items-start gap-2 text-sm">
                    <input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand-600" checked={draft.isActive} onChange={(event) => patchDraft({ isActive: event.target.checked })} />
                    <span>
                      <span className="font-medium text-text-primary">{t("rules.active")}</span>
                      <span className="block text-[11px] text-text-muted">{t("rules.activeHint")}</span>
                    </span>
                  </label>
                ) : null}
              </FormSection>
            </div>

            <PlatformFeePreview
              feeType={draftFee.feeType}
              feeValue={draftFee.feeValue}
              minFee={draftFee.minFee}
              maxFee={draftFee.maxFee}
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-ui-border pt-4">
            <span className="mr-auto inline-flex items-center gap-1 text-[11px] text-text-muted">
              <ShieldCheck className="h-3.5 w-3.5" /> {t("rules.saveHint")}
            </span>
            <Button type="button" variant="secondary" onClick={closeDialog}>{t("rules.cancel")}</Button>
            <Button type="submit" isLoading={saving}>{ruleDialog?.item ? t("rules.update") : t("rules.save")}</Button>
          </div>
        </form>
      </Modal>

      {/* Owner-specific fee */}
      <Modal isOpen={!!ownerDialog} onClose={closeDialog} title={t("rules.ownerConfigTitle")} className="max-w-3xl">
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void handleSave();
          }}
        >
          {ownerDialog ? (
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
              <div className="space-y-4">
                <div className="flex items-center gap-3 rounded-xl border border-ui-border bg-surface-base p-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-100 text-xs font-bold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                    {ownerDialog.owner.fullName.split(" ").filter(Boolean).slice(-2).map((part) => part[0]).join("").toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-text-primary">{ownerDialog.owner.fullName}</p>
                    <p className="truncate text-xs text-text-muted">{ownerDialog.owner.email}</p>
                  </div>
                </div>

                {formError ? <Alert variant="error">{formError}</Alert> : null}

                <Alert variant="info">
                  {t("rules.ownerInheritNotice", {
                    fee: defaultRule ? `${formatFeeValue(defaultRule)} · ${formatFeeRange(t, defaultRule)}` : t("rules.notSet"),
                  })}
                </Alert>

                <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("rules.feeType")}>
                  {FEE_TYPES.map((value) => {
                    const selected = draft.feeType === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => patchDraft({ feeType: value })}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition",
                          selected
                            ? "border-brand-500 bg-brand-50 text-brand-700 dark:border-brand-400/50 dark:bg-brand-500/10 dark:text-brand-300"
                            : "border-ui-border text-text-secondary hover:bg-surface-base",
                        )}
                      >
                        {value === "Percentage" ? <Percent className="h-3.5 w-3.5" /> : <Receipt className="h-3.5 w-3.5" />}
                        {t(`rules.feeTypes.${value}`)}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field
                    label={draft.feeType === "Percentage" ? t("rules.percentageLabel") : t("rules.fixedLabel")}
                    htmlFor="owner-fee-value"
                    error={fieldErrors.feeValue}
                  >
                    <div className="relative mt-1">
                      <input
                        id="owner-fee-value"
                        type="number"
                        min={0}
                        step="any"
                        value={draft.feeValue}
                        onChange={(event) => patchDraft({ feeValue: event.target.value })}
                        className={cn(controlClass, "pr-10", fieldErrors.feeValue && "border-red-400")}
                      />
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-text-muted">{draft.feeType === "Percentage" ? "%" : "₫"}</span>
                    </div>
                  </Field>
                  <Field label={t("rules.priority")} htmlFor="owner-priority" error={fieldErrors.priority} hint={t("rules.priorityHint")}>
                    <input
                      id="owner-priority"
                      type="number"
                      min={0}
                      step={1}
                      value={draft.priority}
                      onChange={(event) => patchDraft({ priority: event.target.value })}
                      className={cn(controlClass, "mt-1", fieldErrors.priority && "border-red-400")}
                    />
                  </Field>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label={t("rules.minFee")} htmlFor="owner-min" error={fieldErrors.minFee}>
                    <input id="owner-min" type="number" min={0} step={1000} value={draft.minFee} onChange={(event) => patchDraft({ minFee: event.target.value })} placeholder={t("rules.optional")} className={cn(controlClass, "mt-1", fieldErrors.minFee && "border-red-400")} />
                  </Field>
                  <Field label={t("rules.maxFee")} htmlFor="owner-max" error={fieldErrors.maxFee}>
                    <input id="owner-max" type="number" min={0} step={1000} value={draft.maxFee} onChange={(event) => patchDraft({ maxFee: event.target.value })} placeholder={t("rules.optional")} className={cn(controlClass, "mt-1", fieldErrors.maxFee && "border-red-400")} />
                  </Field>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label={t("rules.from")} htmlFor="owner-start">
                    <input id="owner-start" type="date" value={draft.startAt} onChange={(event) => patchDraft({ startAt: event.target.value })} className={cn(controlClass, "mt-1")} />
                  </Field>
                  <Field label={t("rules.to")} htmlFor="owner-end" error={fieldErrors.endAt}>
                    <input id="owner-end" type="date" value={draft.endAt} onChange={(event) => patchDraft({ endAt: event.target.value })} className={cn(controlClass, "mt-1", fieldErrors.endAt && "border-red-400")} />
                  </Field>
                </div>
              </div>

              <PlatformFeePreview
                feeType={draftFee.feeType}
                feeValue={draftFee.feeValue}
                minFee={draftFee.minFee}
                maxFee={draftFee.maxFee}
              />
            </div>
          ) : null}

          <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-ui-border pt-4">
            {ownerDialog && ownerRuleById.get(ownerDialog.owner.userId)?.inherited === false ? (
              <Button type="button" variant="ghost" className="mr-auto text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10" onClick={() => resetOwnerFee(ownerDialog.owner)}>
                <Trash2 className="h-4 w-4" /> {t("rules.resetOwnerFee")}
              </Button>
            ) : <span className="mr-auto" />}
            <Button type="button" variant="secondary" onClick={closeDialog}>{t("rules.cancel")}</Button>
            <Button type="submit" isLoading={saving}>{t("rules.apply")}</Button>
          </div>
        </form>
      </Modal>

      {/* Bulk owner fee */}
      <Modal isOpen={!!bulkDialog} onClose={closeDialog} title={t("rules.bulkTitle")} className="max-w-3xl">
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void handleSave();
          }}
        >
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
            <div className="space-y-4">
              <Alert variant="info">{t("rules.bulkHint", { count: selectedOwnerIds.length })}</Alert>
              {formError ? <Alert variant="error">{formError}</Alert> : null}

              <div className="rounded-xl border border-ui-border bg-surface-base p-3">
                <p className="text-xs font-semibold text-text-secondary">{t("rules.bulkSelected")}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {owners.filter((owner) => selectedOwnerIds.includes(owner.userId)).slice(0, 8).map((owner) => (
                    <span key={owner.userId} className="inline-flex items-center gap-1 rounded-full bg-surface-card px-2 py-0.5 text-[11px] font-medium text-text-secondary ring-1 ring-inset ring-ui-border">
                      {owner.fullName}
                    </span>
                  ))}
                  {selectedOwnerIds.length > 8 ? (
                    <span className="inline-flex items-center rounded-full bg-surface-card px-2 py-0.5 text-[11px] font-medium text-text-muted ring-1 ring-inset ring-ui-border">
                      +{selectedOwnerIds.length - 8}
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("rules.feeType")}>
                {FEE_TYPES.map((value) => {
                  const selected = draft.feeType === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => patchDraft({ feeType: value })}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition",
                        selected
                          ? "border-brand-500 bg-brand-50 text-brand-700 dark:border-brand-400/50 dark:bg-brand-500/10 dark:text-brand-300"
                          : "border-ui-border text-text-secondary hover:bg-surface-base",
                      )}
                    >
                      {value === "Percentage" ? <Percent className="h-3.5 w-3.5" /> : <Receipt className="h-3.5 w-3.5" />}
                      {t(`rules.feeTypes.${value}`)}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field
                  label={draft.feeType === "Percentage" ? t("rules.percentageLabel") : t("rules.fixedLabel")}
                  htmlFor="bulk-fee-value"
                  error={fieldErrors.feeValue}
                >
                  <div className="relative mt-1">
                    <input
                      id="bulk-fee-value"
                      type="number"
                      min={0}
                      step="any"
                      value={draft.feeValue}
                      onChange={(event) => patchDraft({ feeValue: event.target.value })}
                      className={cn(controlClass, "pr-10", fieldErrors.feeValue && "border-red-400")}
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-text-muted">{draft.feeType === "Percentage" ? "%" : "₫"}</span>
                  </div>
                </Field>
                <Field label={t("rules.priority")} htmlFor="bulk-priority" error={fieldErrors.priority} hint={t("rules.priorityHint")}>
                  <input
                    id="bulk-priority"
                    type="number"
                    min={0}
                    step={1}
                    value={draft.priority}
                    onChange={(event) => patchDraft({ priority: event.target.value })}
                    className={cn(controlClass, "mt-1", fieldErrors.priority && "border-red-400")}
                  />
                </Field>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label={t("rules.minFee")} htmlFor="bulk-min" error={fieldErrors.minFee}>
                  <input id="bulk-min" type="number" min={0} step={1000} value={draft.minFee} onChange={(event) => patchDraft({ minFee: event.target.value })} placeholder={t("rules.optional")} className={cn(controlClass, "mt-1", fieldErrors.minFee && "border-red-400")} />
                </Field>
                <Field label={t("rules.maxFee")} htmlFor="bulk-max" error={fieldErrors.maxFee}>
                  <input id="bulk-max" type="number" min={0} step={1000} value={draft.maxFee} onChange={(event) => patchDraft({ maxFee: event.target.value })} placeholder={t("rules.optional")} className={cn(controlClass, "mt-1", fieldErrors.maxFee && "border-red-400")} />
                </Field>
              </div>
            </div>

            <PlatformFeePreview
              feeType={draftFee.feeType}
              feeValue={draftFee.feeValue}
              minFee={draftFee.minFee}
              maxFee={draftFee.maxFee}
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-ui-border pt-4">
            <Button type="button" variant="secondary" onClick={closeDialog}>{t("rules.cancel")}</Button>
            <Button type="submit" isLoading={saving}><UsersRound className="h-4 w-4" /> {t("rules.applyToOwners", { count: selectedOwnerIds.length })}</Button>
          </div>
        </form>
      </Modal>

      {dialog?.kind === "simulate" ? (
        <PlatformFeeSimulator rules={allRules.length > 0 ? allRules : items} onClose={closeDialog} />
      ) : null}

      <Modal isOpen={!!deleteTarget} onClose={() => { if (!deleting) setDeleteTarget(null); }} title={t("rules.deleteTitle")}>
        <p className="text-sm leading-6 text-text-muted">
          <Trans t={t} i18nKey="rules.deleteConfirm" values={{ name: deleteTarget?.name }} components={{ strong: <strong className="font-semibold text-text-primary" /> }} />
        </p>
        {deleteError ? (
          <div className="mt-3 flex items-start gap-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="flex-1">{deleteError}</span>
            <button aria-label={t("rules.close")} type="button" onClick={() => setDeleteError(null)} className="shrink-0 text-red-400 hover:text-red-600"><X className="h-4 w-4" /></button>
          </div>
        ) : null}
        <div className="mt-5 flex justify-end gap-2 border-t border-ui-border pt-4">
          <Button variant="secondary" onClick={() => setDeleteTarget(null)} disabled={deleting}>{t("rules.cancel")}</Button>
          <Button variant="danger" onClick={() => void handleConfirmDelete()} isLoading={deleting}>
            <CheckCircle className="h-4 w-4" />
            {t("rules.confirmDelete")}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
