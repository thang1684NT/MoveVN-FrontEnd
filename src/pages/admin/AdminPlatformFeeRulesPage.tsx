import { OperationsFilterPanel } from "@/components/operations/OperationsPanel";
import OperationsFilterField from "@/components/operations/OperationsFilterField";
import OperationsField from "@/components/operations/OperationsField";
import OperationsHero from "@/components/operations/OperationsHero";
import { AlertCircle, CheckCircle, ChevronLeft, ChevronRight, Pencil, Plus, Search, SlidersHorizontal, Trash2, UsersRound, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import ActiveToggle from "@/components/common/ActiveToggle";
import Alert from "@/components/common/Alert";
import Button from "@/components/common/Button";
import FormDropdown from "@/components/common/FormDropdown";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Modal from "@/components/common/Modal";
import { getAdminUsers } from "@/features/admin/services/adminUserService";
import type { AdminUserListItem } from "@/features/admin/types";
import { createPlatformFeeRule, deletePlatformFeeRule, getPlatformFeeRules, updatePlatformFeeRule } from "@/features/platformFeeRules/services/platformFeeRuleService";
import type { PlatformFeeRuleResponse } from "@/features/platformFeeRules/types";
import { getFormatLocale } from "@/i18n/formatLocale";

const PAGE_SIZE = 10;
const OWNER_PAGE_SIZE = 100;

const TARGET_TYPES = ["All", "Owner", "VehicleBrand", "VehicleModel", "PricingRegion"];
const FEE_TYPES = ["Percentage", "Fixed"];

function formatFee(t: TFunction<"finance">, rule?: PlatformFeeRuleResponse) {
  if (!rule) return t("rules.notSet");
  return rule.feeType === "Percentage" ? `${rule.feeValue}%` : `${rule.feeValue.toLocaleString(getFormatLocale())} VNĐ`;
}

function getActiveOwnerRule(ownerId: number, rules: PlatformFeeRuleResponse[]) {
  return rules
    .filter((rule) => rule.targetType === "Owner" && rule.targetId === ownerId && rule.isActive)
    .sort((a, b) => a.priority - b.priority || a.id - b.id)[0];
}

function getActiveGlobalRule(rules: PlatformFeeRuleResponse[]) {
  return rules
    .filter((rule) => (rule.targetType === "All" || rule.targetType === "Global") && rule.isActive)
    .sort((a, b) => a.priority - b.priority || a.id - b.id)[0];
}

export default function AdminPlatformFeeRulesPage() {
  const { t } = useTranslation("finance");
  const targetTypeOptions = TARGET_TYPES.map((value) => ({ value, label: t(`rules.targets.${value}`) }));
  const feeTypeOptions = FEE_TYPES.map((value) => ({ value, label: t(`rules.feeTypes.${value}`) }));
  const [items, setItems] = useState<PlatformFeeRuleResponse[]>([]);
  const [ownerRules, setOwnerRules] = useState<PlatformFeeRuleResponse[]>([]);
  const [globalRules, setGlobalRules] = useState<PlatformFeeRuleResponse[]>([]);
  const [owners, setOwners] = useState<AdminUserListItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [keyword, setKeyword] = useState("");
  const [ownerKeyword, setOwnerKeyword] = useState("");
  const [filterTargetType, setFilterTargetType] = useState("");
  const [filterActive, setFilterActive] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [ownersLoading, setOwnersLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PlatformFeeRuleResponse | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [editItem, setEditItem] = useState<PlatformFeeRuleResponse | null>(null);
  const [selectedOwnerIds, setSelectedOwnerIds] = useState<number[]>([]);

  const [name, setName] = useState("");
  const [targetType, setTargetType] = useState("All");
  const [targetId, setTargetId] = useState("");
  const [feeType, setFeeType] = useState("Percentage");
  const [feeValue, setFeeValue] = useState("");
  const [minFee, setMinFee] = useState("");
  const [maxFee, setMaxFee] = useState("");
  const [priority, setPriority] = useState("100");
  const [startAt, setStartAt] = useState("");
  const [endAt, setEndAt] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async (nextPage = 1) => {
    setIsLoading(true);
    setError(null);
    try {
      const params: Record<string, string | number | boolean | undefined> = { page: nextPage, pageSize: PAGE_SIZE };
      if (keyword.trim()) params.keyword = keyword.trim();
      if (filterTargetType) params.targetType = filterTargetType;
      if (filterActive === "true") params.isActive = true;
      else if (filterActive === "false") params.isActive = false;
      const result = await getPlatformFeeRules(params);
      setItems(result.items);
      setPage(result.page);
      setTotalPages(result.totalPages || 1);
    } catch {
      setError(t("rules.loadError"));
    } finally {
      setIsLoading(false);
    }
  }, [keyword, filterTargetType, filterActive, t]);

  const loadOwnerRules = useCallback(async () => {
    try {
      const result = await getPlatformFeeRules({ targetType: "Owner", isActive: true, page: 1, pageSize: 1000 });
      setOwnerRules(result.items);
    } catch {
      setError(t("rules.ownerRulesError"));
    }
  }, [t]);

  const loadGlobalRules = useCallback(async () => {
    try {
      const result = await getPlatformFeeRules({ targetType: "All", isActive: true, page: 1, pageSize: 100 });
      setGlobalRules(result.items);
    } catch {
      setError(t("rules.globalRulesError"));
    }
  }, [t]);

  const loadOwners = useCallback(async () => {
    setOwnersLoading(true);
    try {
      const result = await getAdminUsers({
        role: "Owner",
        keyword: ownerKeyword.trim() || undefined,
        page: 1,
        pageSize: OWNER_PAGE_SIZE,
      });
      setOwners(result.items);
    } catch {
      setError(t("rules.ownersError"));
    } finally {
      setOwnersLoading(false);
    }
  }, [ownerKeyword, t]);

  useEffect(() => {
    void load(1);
    void loadOwners();
    void loadOwnerRules();
    void loadGlobalRules();
  }, [load, loadOwners, loadOwnerRules, loadGlobalRules]);

  const ownerOptions = useMemo(
    () => owners.map((owner) => ({ value: String(owner.userId), label: `${owner.fullName} - ${owner.email}` })),
    [owners],
  );

  const ownerRuleById = useMemo(() => {
    const globalRule = getActiveGlobalRule(globalRules);
    const map = new Map<number, { rule?: PlatformFeeRuleResponse; inherited: boolean }>();
    owners.forEach((owner) => {
      const ownerRule = getActiveOwnerRule(owner.userId, ownerRules);
      map.set(owner.userId, { rule: ownerRule ?? globalRule, inherited: !ownerRule && !!globalRule });
    });
    return map;
  }, [globalRules, ownerRules, owners]);

  const pageNumbers = useMemo(() => {
    const pages: (number | "...")[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (page > 3) pages.push("...");
      for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) pages.push(i);
      if (page < totalPages - 2) pages.push("...");
      pages.push(totalPages);
    }
    return pages;
  }, [page, totalPages]);

  function refreshFeeData() {
    void load(page);
    void loadOwnerRules();
    void loadGlobalRules();
  }

  function goToPage(nextPage: number) {
    if (nextPage < 1 || nextPage > totalPages) return;
    void load(nextPage);
  }

  function resetFilters() {
    setKeyword("");
    setFilterTargetType("");
    setFilterActive("");
    setShowFilters(false);
  }

  function resetForm() {
    setName("");
    setTargetType("All");
    setTargetId("");
    setFeeType("Percentage");
    setFeeValue("");
    setMinFee("");
    setMaxFee("");
    setPriority("100");
    setStartAt("");
    setEndAt("");
    setIsActive(true);
    setFormError("");
  }

  function openCreate() {
    setEditItem(null);
    resetForm();
    setModalOpen(true);
  }

  function openEdit(item: PlatformFeeRuleResponse) {
    setEditItem(item);
    setName(item.name);
    setTargetType(item.targetType);
    setTargetId(item.targetId !== null ? String(item.targetId) : "");
    setFeeType(item.feeType);
    setFeeValue(String(item.feeValue));
    setMinFee(item.minFee !== null ? String(item.minFee) : "");
    setMaxFee(item.maxFee !== null ? String(item.maxFee) : "");
    setPriority(String(item.priority));
    setStartAt(item.startAt?.slice(0, 10) ?? "");
    setEndAt(item.endAt?.slice(0, 10) ?? "");
    setIsActive(item.isActive);
    setFormError("");
    setModalOpen(true);
  }

  function openOwnerEdit(owner: AdminUserListItem) {
    const effectiveFee = ownerRuleById.get(owner.userId);
    if (effectiveFee?.rule && !effectiveFee.inherited) {
      openEdit(effectiveFee.rule);
      return;
    }

    setEditItem(null);
    resetForm();
    setName(`Phí chủ xe - ${owner.fullName}`);
    setTargetType("Owner");
    setTargetId(String(owner.userId));
    setFeeType("Percentage");
    setFeeValue("10");
    setPriority("10");
    setModalOpen(true);
  }

  async function saveRuleForOwner(owner: AdminUserListItem, existingRule?: PlatformFeeRuleResponse) {
    const fv = Number(feeValue);
    const pri = Number(priority);
    const data = {
      name: existingRule?.name || `Phí chủ xe - ${owner.fullName}`,
      targetType: "Owner",
      targetId: owner.userId,
      feeType,
      feeValue: fv,
      minFee: minFee ? Number(minFee) : null,
      maxFee: maxFee ? Number(maxFee) : null,
      priority: pri,
      startAt: startAt || null,
      endAt: endAt || null,
    };

    if (existingRule) await updatePlatformFeeRule(existingRule.id, { ...data, isActive: true });
    else await createPlatformFeeRule(data);
  }

  async function handleSave() {
    const fv = Number(feeValue);
    const pri = Number(priority);
    const tid = targetId ? Number(targetId) : null;

    if (isNaN(fv) || fv <= 0 || isNaN(pri) || pri < 0) {
      setFormError(t("rules.invalidForm"));
      return;
    }

    if (selectedOwnerIds.length === 0 && (!name.trim() || (targetType === "Owner" && !tid))) {
      setFormError(t("rules.targetRequired"));
      return;
    }

    setSaving(true);
    setFormError("");
    try {
      if (selectedOwnerIds.length > 0) {
        const selectedOwners = owners.filter((owner) => selectedOwnerIds.includes(owner.userId));
        await Promise.all(selectedOwners.map((owner) => {
          const effectiveFee = ownerRuleById.get(owner.userId);
          return saveRuleForOwner(owner, effectiveFee?.inherited ? undefined : effectiveFee?.rule);
        }));
        setSelectedOwnerIds([]);
      } else {
        const data = {
          name: name.trim(),
          targetType,
          targetId: targetType === "All" || targetType === "Global" ? null : tid,
          feeType,
          feeValue: fv,
          minFee: minFee ? Number(minFee) : null,
          maxFee: maxFee ? Number(maxFee) : null,
          priority: pri,
          startAt: startAt || null,
          endAt: endAt || null,
        };
        if (editItem) await updatePlatformFeeRule(editItem.id, { ...data, isActive });
        else await createPlatformFeeRule(data);
      }

      setModalOpen(false);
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

  function openBulkOwnerFee() {
    if (selectedOwnerIds.length === 0) return;
    setEditItem(null);
    resetForm();
    setName(`Áp phí cho ${selectedOwnerIds.length} chủ xe`);
    setTargetType("Owner");
    setFeeType("Percentage");
    setFeeValue("10");
    setPriority("10");
    setModalOpen(true);
  }

  function toggleOwner(ownerId: number) {
    setSelectedOwnerIds((current) =>
      current.includes(ownerId) ? current.filter((id) => id !== ownerId) : [...current, ownerId],
    );
  }

  function toggleAllOwners() {
    setSelectedOwnerIds((current) => current.length === owners.length ? [] : owners.map((owner) => owner.userId));
  }

  const targetTypeLabel = (v: string) => t(`rules.targets.${v === "Global" ? "All" : v}`, { defaultValue: v });
  const feeTypeLabel = (v: string) => t(`rules.feeTypes.${v}`, { defaultValue: v });

  return (
    <div className="reports-compact space-y-5">
      <OperationsHero>
<div className="flex flex-wrap items-center gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-text-primary">{t("rules.title")}</h1>
          <p className="mt-1 text-sm text-text-muted">{t("rules.description")}</p>
        </div>
        <Button onClick={openCreate}><Plus className="h-4 w-4" /> {t("rules.add")}</Button>
      </div>
      </OperationsHero>

      {error && <Alert variant="error">{error}</Alert>}

      <OperationsFilterPanel title={t("rules.filtersTitle")}>
          <div className="flex flex-wrap items-end gap-3">
            <OperationsFilterField label={t("rules.keyword")}><div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
              <input value={keyword} onChange={(e) => setKeyword(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void load(1); }} placeholder={t("rules.searchPlaceholder")} className="h-9 w-full rounded-md border border-ui-border-strong pl-9 pr-3 text-sm outline-none focus:border-brand-500" />
            </div></OperationsFilterField>
            <Button onClick={() => { setShowFilters((p) => !p); }} variant="secondary" aria-expanded={showFilters} aria-controls={showFilters ? "platform-fee-filters" : undefined}><SlidersHorizontal className="h-4 w-4" /> {t("rules.filters")}</Button>
            <Button onClick={() => void load(1)}><Search className="h-4 w-4" /> {t("rules.search")}</Button>
          </div>

          {showFilters && (
            <div id="platform-fee-filters" className="relative z-20 mt-4 flex flex-wrap items-end gap-4 rounded-xl border border-ui-border bg-surface-base p-4">
              <OperationsField className="w-48">
                <label className="mb-1 block text-xs font-medium text-text-secondary">{t("rules.targetType")}</label>
                <FormDropdown value={filterTargetType} onChange={setFilterTargetType} placeholder={t("rules.all")} options={[{ value: "", label: t("rules.all") }, ...targetTypeOptions]} />
              </OperationsField>
              <OperationsField className="w-44">
                <label className="mb-1 block text-xs font-medium text-text-secondary">{t("rules.status")}</label>
                <FormDropdown value={filterActive} onChange={setFilterActive} placeholder={t("rules.all")} options={[{ value: "", label: t("rules.all") }, { value: "true", label: t("rules.active") }, { value: "false", label: t("rules.inactive") }]} />
              </OperationsField>
              <Button variant="secondary" onClick={resetFilters}>{t("rules.reset")}</Button>
            </div>
          )}
      </OperationsFilterPanel>
      <div className="grid items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_360px]">
        <section className="ops-card min-w-0 rounded-2xl border border-ui-border bg-surface-card shadow-sm" aria-label={t("rules.listAria")}>
          <div className="border-b border-ui-border px-4 py-4"><h2 className="text-sm font-semibold text-text-primary">{t("rules.listTitle")}</h2></div>

          <div className="ops-table-scroll overflow-x-auto">
            <table className="min-w-[760px] ops-data-table w-full divide-y divide-ui-border text-sm">
              <thead className="bg-surface-base text-left text-xs font-semibold uppercase text-text-muted">
                <tr>
                  <th className="px-4 py-3">{t("rules.name")}</th>
                  <th className="px-3 py-3 text-center">{t("rules.appliesTo")}</th>
                  <th className="px-3 py-3 text-center">{t("rules.target")}</th>
                  <th className="px-3 py-3 text-center">{t("rules.feeType")}</th>
                  <th className="px-3 py-3 text-center">{t("rules.value")}</th>
                  <th className="px-3 py-3 text-center">{t("rules.status")}</th>
                  <th className="px-4 py-3 text-center">{t("rules.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ui-border">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-surface-base">
                    <td className="px-4 py-3 font-semibold text-text-primary">{item.name}</td>
                    <td className="px-3 py-3 text-center whitespace-nowrap">{targetTypeLabel(item.targetType)}</td>
                    <td className="px-3 py-3 text-center text-text-secondary">{item.targetId ?? t("rules.all")}</td>
                    <td className="px-3 py-3 text-center whitespace-nowrap">{feeTypeLabel(item.feeType)}</td>
                    <td className="px-3 py-3 text-center font-semibold tabular-nums whitespace-nowrap text-brand-700 dark:text-brand-300">{formatFee(t, item)}</td>
                    <td className="px-3 py-3 text-center">
                      <div className="flex justify-center"><ActiveToggle isActive={item.isActive} itemName={item.name} onToggle={() => handleToggleActive(item)} /></div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center gap-1 justify-center">
                        <button aria-label={t("rules.edit")} type="button" onClick={() => openEdit(item)} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-brand-700 hover:bg-brand-50">
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button aria-label={t("rules.delete")} type="button" onClick={() => openDeleteConfirm(item)} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-red-600 hover:bg-red-50">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!isLoading && items.length === 0 && <tr><td colSpan={7} className="px-4 py-8 text-center text-text-muted">{t("rules.empty")}</td></tr>}
              </tbody>
            </table>
          </div>

          {isLoading && <div className="flex justify-center border-t border-ui-border py-4"><LoadingSpinner className="h-5 w-5" /></div>}

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-ui-border px-4 py-3">
              <div className="text-sm text-text-muted">{t("rules.page", { page, total: totalPages })}</div>
              <div className="flex items-center gap-1">
                <button aria-label={t("rules.previous")} type="button" disabled={page <= 1} onClick={() => goToPage(page - 1)} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeft className="h-4 w-4" /></button>
                {pageNumbers.map((p, i) => p === "..." ? <span key={`e-${i}`} className="flex h-8 w-8 items-center justify-center text-sm text-text-muted">...</span> : (
                  <button key={p} type="button" onClick={() => goToPage(p as number)} className={`inline-flex h-8 w-8 items-center justify-center rounded-md text-sm font-medium transition-colors ${p === page ? "bg-brand-700 text-white" : "text-text-secondary hover:bg-surface-subtle"}`}>{p}</button>
                ))}
                <button aria-label={t("rules.next")} type="button" disabled={page >= totalPages} onClick={() => goToPage(page + 1)} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button>
              </div>
            </div>
          )}
        </section>
        <section className="ops-card min-w-0 rounded-2xl border border-ui-border bg-surface-card shadow-sm" aria-label={t("rules.ownersAria")}>
          <div className="border-b border-ui-border p-4">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-text-primary">
                <UsersRound className="h-4 w-4 text-brand-700" />
                {t("rules.ownersTitle")}
              </div>
              <Button variant="secondary" className="shrink-0 whitespace-nowrap" onClick={openBulkOwnerFee} disabled={selectedOwnerIds.length === 0}>
                {t("rules.bulkApply", { count: selectedOwnerIds.length })}
              </Button>
            </div>
            <OperationsFilterField label={t("rules.ownerSearch")}><div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
              <input value={ownerKeyword} onChange={(e) => setOwnerKeyword(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void loadOwners(); }} placeholder={t("rules.ownerPlaceholder")} className="h-9 w-full rounded-md border border-ui-border-strong pl-9 pr-3 text-sm outline-none focus:border-brand-500" />
            </div></OperationsFilterField>
          </div>

          <div className="flex items-center justify-between border-b border-ui-border bg-surface-base px-4 py-2">
            <label className="flex items-center gap-2 text-sm font-medium text-text-secondary">
              <input type="checkbox" className="h-4 w-4 shrink-0 accent-brand-600" checked={owners.length > 0 && selectedOwnerIds.length === owners.length} onChange={toggleAllOwners} />
              {t("rules.selectAll")}
            </label>
            <button type="button" onClick={() => void loadOwners()} className="text-sm font-medium text-brand-700 hover:text-brand-800">{t("rules.reload")}</button>
          </div>

          <div className="max-h-[620px] divide-y divide-ui-border overflow-y-auto overscroll-contain">
            {owners.map((owner) => {
              const effectiveFee = ownerRuleById.get(owner.userId);
              const rule = effectiveFee?.rule;
              return (
                <div key={owner.userId} className="flex items-center gap-3 px-4 py-3 hover:bg-surface-base">
                  <input type="checkbox" aria-label={t("rules.selectOwner", { name: owner.fullName })} className="h-4 w-4 shrink-0 accent-brand-600" checked={selectedOwnerIds.includes(owner.userId)} onChange={() => toggleOwner(owner.userId)} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-text-primary" title={owner.fullName}>{owner.fullName}</div>
                    <div className="mt-1 truncate text-xs text-text-secondary" title={owner.email}>{owner.email}</div>
                    <div className="mt-1 text-xs text-text-muted">
                      {t("rules.currentFee")}: <span className={rule ? "font-medium text-brand-700" : "font-medium text-text-muted"}>{formatFee(t, rule)}</span>
                      {effectiveFee?.inherited && <span className="text-text-muted"> {t("rules.default")}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button aria-label={t("rules.edit")} type="button" onClick={() => openOwnerEdit(owner)} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-brand-700 hover:bg-brand-50">
                      <Pencil className="h-4 w-4" />
                    </button>
                    {rule && !effectiveFee?.inherited && (
                      <button aria-label={t("rules.delete")} type="button" onClick={() => openDeleteConfirm(rule)} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-red-600 hover:bg-red-50">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            {!ownersLoading && owners.length === 0 && <div className="px-4 py-8 text-center text-sm text-text-muted">{t("rules.noOwners")}</div>}
            {ownersLoading && <div className="flex justify-center px-4 py-6"><LoadingSpinner className="h-5 w-5" /></div>}
          </div>
        </section>
      </div>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={selectedOwnerIds.length > 0 ? t("rules.bulkTitle") : editItem ? t("rules.editTitle") : t("rules.createTitle")}>
        <div className="hide-scrollbar max-h-[70vh] space-y-4 overflow-y-auto">
          {selectedOwnerIds.length === 0 && (
            <OperationsField>
              <label className="block text-sm font-medium text-text-secondary">{t("rules.name")}</label>
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder={t("rules.namePlaceholder")} className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
            </OperationsField>
          )}

          {selectedOwnerIds.length > 0 && (
            <div className="rounded-md border border-brand-100 bg-brand-50 px-3 py-2 text-sm text-brand-800">
              {t("rules.bulkHint", { count: selectedOwnerIds.length })}
            </div>
          )}

          {selectedOwnerIds.length === 0 && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <OperationsField>
                <label className="block text-sm font-medium text-text-secondary">{t("rules.targetType")}</label>
                <FormDropdown value={targetType} onChange={(value) => { setTargetType(value); setTargetId(""); }} options={targetTypeOptions} />
              </OperationsField>
              <div>
                <label className="block text-sm font-medium text-text-secondary">{t("rules.target")}</label>
                {targetType === "Owner" ? (
                  <OperationsFilterField label={t("rules.chooseOwner")}><FormDropdown value={targetId} onChange={setTargetId} placeholder={t("rules.chooseOwner")} options={ownerOptions} /></OperationsFilterField>
                ) : (
                  <OperationsFilterField label={t("rules.allHint")}><input type="number" value={targetId} onChange={(e) => setTargetId(e.target.value)} disabled={targetType === "All" || targetType === "Global"} placeholder={t("rules.allHint")} className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 disabled:bg-surface-base disabled:text-text-muted" /></OperationsFilterField>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <OperationsField>
              <label className="block text-sm font-medium text-text-secondary">{t("rules.feeType")}</label>
              <FormDropdown value={feeType} onChange={setFeeType} options={feeTypeOptions} />
            </OperationsField>
            <OperationsField>
              <label className="block text-sm font-medium text-text-secondary">{t("rules.value")} {feeType === "Percentage" ? "(%)" : "(VND)"}</label>
              <input type="number" step="any" value={feeValue} onChange={(e) => setFeeValue(e.target.value)} placeholder={feeType === "Percentage" ? t("rules.percentagePlaceholder") : t("rules.fixedPlaceholder")} className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
            </OperationsField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <OperationsField>
              <label className="block text-sm font-medium text-text-secondary">{t("rules.minFee")}</label>
              <input type="number" value={minFee} onChange={(e) => setMinFee(e.target.value)} placeholder={t("rules.optional")} className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
            </OperationsField>
            <OperationsField>
              <label className="block text-sm font-medium text-text-secondary">{t("rules.maxFee")}</label>
              <input type="number" value={maxFee} onChange={(e) => setMaxFee(e.target.value)} placeholder={t("rules.optional")} className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
            </OperationsField>
          </div>

          <OperationsField>
            <label className="block text-sm font-medium text-text-secondary">{t("rules.priority")}</label>
            <input type="number" value={priority} onChange={(e) => setPriority(e.target.value)} placeholder={t("rules.priorityPlaceholder")} className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
            <span className="mt-1 block text-xs text-text-muted">{t("rules.priorityHint")}</span>
          </OperationsField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <OperationsField>
              <label className="block text-sm font-medium text-text-secondary">{t("rules.from")}</label>
              <input type="date" value={startAt} onChange={(e) => setStartAt(e.target.value)} className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
            </OperationsField>
            <OperationsField>
              <label className="block text-sm font-medium text-text-secondary">{t("rules.to")}</label>
              <input type="date" value={endAt} onChange={(e) => setEndAt(e.target.value)} className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
            </OperationsField>
          </div>

          {editItem && selectedOwnerIds.length === 0 && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} /> {t("rules.active")}</label>}
          {formError && <p className="text-sm text-red-600">{formError}</p>}
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setModalOpen(false)}>{t("rules.cancel")}</Button><Button onClick={handleSave} isLoading={saving}>{editItem ? t("rules.update") : t("rules.save")}</Button></div>
        </div>
      </Modal>

      <Modal isOpen={!!deleteTarget} onClose={() => !deleting && setDeleteTarget(null)} title="">
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-red-100">
            <Trash2 className="h-5 w-5 text-red-600" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-text-primary">{t("rules.deleteTitle")}</p>
            <p className="mt-1 text-sm text-text-muted">
              <Trans t={t} i18nKey="rules.deleteConfirm" values={{ name: deleteTarget?.name }} components={{ strong: <strong /> }} />
            </p>
            {deleteError && (
              <div className="mt-2 flex items-start gap-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span className="flex-1">{deleteError}</span>
                <button aria-label={t("rules.close")} type="button" onClick={() => setDeleteError(null)} className="shrink-0 text-red-400 hover:text-red-600"><X className="h-4 w-4" /></button>
              </div>
            )}
          </div>
        </div>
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
