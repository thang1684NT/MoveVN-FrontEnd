import { OperationsFilterPanel } from "@/components/operations/OperationsPanel";
import OperationsFilterField from "@/components/operations/OperationsFilterField";
import OperationsField from "@/components/operations/OperationsField";
import OperationsHero from "@/components/operations/OperationsHero";
import { AlertCircle, CheckCircle, ChevronLeft, ChevronRight, Pencil, Plus, Search, SlidersHorizontal, Trash2, X, XCircle } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import ActiveToggle from "@/components/common/ActiveToggle";
import Alert from "@/components/common/Alert";
import Button from "@/components/common/Button";
import FormDropdown from "@/components/common/FormDropdown";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Modal from "@/components/common/Modal";
import { createPromotion, deletePromotion, getPromotions, getPromotionOwnerOptions, togglePromotion, updatePromotion, adminApprovePromotion, adminRejectPromotion } from "@/features/promotions/services/promotionService";
import SponsorBudgetCard from "@/features/promotions/components/SponsorBudgetCard";
import type { Promotion, PromotionOwnerOption } from "@/features/promotions/types";
import {
  buildCreatePromotionPayload,
  buildUpdatePromotionPayload,
  MAX_PROMOTION_AMOUNT,
  MAX_PROMOTION_CODE_LENGTH,
  MAX_PROMOTION_DESCRIPTION_LENGTH,
  MAX_PROMOTION_NAME_LENGTH,
  parseOptionalAmount,
  toDatetimeLocal,
  type PromotionFormState,
} from "@/features/promotions/promotionPayload";
import { getApiErrorMessage } from "@/services/apiClient";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { getFormatLocale } from "@/i18n/formatLocale";

const PAGE_SIZE = 10;

const DISCOUNT_TYPE_OPTIONS = [
  { value: "Fixed", label: "promotions.discountTypes.Fixed" },
  { value: "Percentage", label: "promotions.discountTypes.Percentage" },
];

const VEHICLE_TYPE_OPTIONS = [
  { value: "All", label: "ui.all" },
  { value: "Motorbike", label: "ui.vehicleTypeMotorbike" },
  { value: "Car", label: "ui.vehicleTypeCar" },
];

const WHO_BEAR_OPTIONS = [
  { value: "System", label: "promotions.whoBears.System" },
  { value: "Owner", label: "promotions.whoBears.Owner" },
  { value: "Shared", label: "promotions.whoBears.Shared" },
];

// Scope and WhoBears are different axes:
// - Scope decides WHICH vehicles may use the code.
// - WhoBears decides WHO pays for the discount.
// A global campaign (OwnerId = null) only takes effect for an owner after that
// owner opts in; an owner-specific code is limited to that owner's vehicles.
type PromotionScopeMode = "System" | "GlobalCampaign" | "OwnerSpecific";

const SCOPE_OPTIONS = [
  { value: "System", label: "promotions.scopeOptions.system" },
  { value: "GlobalCampaign", label: "promotions.scopeOptions.globalCampaign" },
  { value: "OwnerSpecific", label: "promotions.scopeOptions.ownerSpecific" },
];

function deriveScopeMode(item: Promotion): PromotionScopeMode {
  if (item.scope === "OwnerSpecific" || item.ownerId != null) return "OwnerSpecific";
  if (item.scope === "GlobalOwnerCampaign" || item.scope === "GlobalSharedCampaign") {
    return "GlobalCampaign";
  }
  return item.whoBears === "System" && item.ownerId == null ? "System" : "GlobalCampaign";
}

function formatScope(item: Promotion, t: TFunction<"admin">) {
  if (item.scope === "OwnerSpecific" || item.ownerId != null) {
    return item.ownerName
      ? t("promotions.scope.owner", { name: item.ownerName })
      : t("promotions.scope.ownerFallback", { id: item.ownerId });
  }
  if (item.scope === "GlobalOwnerCampaign") return t("promotions.scope.globalOwner");
  if (item.scope === "GlobalSharedCampaign") return t("promotions.scope.globalShared");
  return t("promotions.scope.system");
}

function participationSummary(item: Promotion, t: TFunction<"admin">) {
  const isGlobalCampaign =
    item.scope === "GlobalOwnerCampaign" || item.scope === "GlobalSharedCampaign";
  if (!isGlobalCampaign) return null;
  return t("promotions.participation", {
    accepted: item.acceptedOwnerCount ?? 0,
    rejected: item.rejectedOwnerCount ?? 0,
    withdrawn: item.withdrawnOwnerCount ?? 0,
    pending: item.pendingOwnerCount ?? 0,
  });
}

function formatDiscount(item: Promotion) {
  const value =
    item.discountType === "Fixed"
      ? `${item.discountValue.toLocaleString(getFormatLocale())}đ`
      : `${item.discountValue}%`;
  return value;
}

function formatWhoBears(item: Promotion, t: TFunction<"admin">) {
  if (item.whoBears === "System") return t("promotions.whoBears.System");
  if (item.whoBears === "Owner") return t("promotions.whoBears.Owner");
  return t("promotions.whoBears.Shared");
}

function formatVehicleType(v: string, t: TFunction<"admin">) {
  if (v === "Motorbike") return t("ui.vehicleTypeMotorbike");
  if (v === "Car") return t("ui.vehicleTypeCar");
  return t("ui.all");
}

export default function AdminPromotionsPage() {
  const { t } = useTranslation("admin");
  // Two-step approval: a platform-funded voucher created by this admin must be
  // approved by a DIFFERENT admin. We hide the action from the creator so the UI
  // matches the server rule instead of letting them hit a confusing 403.
  const currentUserId = useAuthStore((state) => state.user?.userId);
  const [items, setItems] = useState<Promotion[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [keyword, setKeyword] = useState("");
  const [filterActive, setFilterActive] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editItem, setEditItem] = useState<Promotion | null>(null);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Promotion | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [discountType, setDiscountType] = useState("Fixed");
  const [discountValue, setDiscountValue] = useState("");
  const [maxDiscountAmount, setMaxDiscountAmount] = useState("");
  const [minOrderAmount, setMinOrderAmount] = useState("");
  const [vehicleType, setVehicleType] = useState("All");
  const [whoBears, setWhoBears] = useState("System");
  const [ownerBearsPercent, setOwnerBearsPercent] = useState("");
  const [ownerId, setOwnerId] = useState("");
  const [scopeMode, setScopeMode] = useState<PromotionScopeMode>("System");
  const [ownerOptions, setOwnerOptions] = useState<PromotionOwnerOption[]>([]);
  const [ownerOptionsError, setOwnerOptionsError] = useState<string | null>(null);
  const [startAt, setStartAt] = useState("");
  const [endAt, setEndAt] = useState("");
  const [maxUsageCount, setMaxUsageCount] = useState("100");

  const load = useCallback(
    async (nextPage = 1) => {
      setIsLoading(true);
      setError(null);
      try {
        const params: Record<string, string | number | boolean | undefined> = {
          page: nextPage,
          pageSize: PAGE_SIZE,
        };
        if (keyword.trim()) params.keyword = keyword.trim();
        if (filterActive === "true") params.isActive = true;
        else if (filterActive === "false") params.isActive = false;
        const result = await getPromotions(params);
        setItems(result.items);
        setPage(result.page);
        setTotalPages(Math.max(1, Math.ceil(result.total / PAGE_SIZE)));
      } catch {
        setError("promotions.loadError");
      } finally {
        setIsLoading(false);
      }
    },
    [keyword, filterActive],
  );

  useEffect(() => {
    void load(1);
  }, [load]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const options = await getPromotionOwnerOptions();
        if (!cancelled) setOwnerOptions(options);
      } catch {
        if (!cancelled) setOwnerOptionsError("promotions.ownersLoadError");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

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

  function goToPage(nextPage: number) {
    if (nextPage < 1 || nextPage > totalPages) return;
    void load(nextPage);
  }

  function resetFilters() {
    setKeyword("");
    setFilterActive("");
    setShowFilters(false);
  }

  function resetForm() {
    setCode("");
    setName("");
    setDescription("");
    setDiscountType("Fixed");
    setDiscountValue("");
    setMaxDiscountAmount("");
    setMinOrderAmount("");
    setVehicleType("All");
    setWhoBears("System");
    setOwnerBearsPercent("");
    setOwnerId("");
    setScopeMode("System");
    setStartAt("");
    setEndAt("");
    setMaxUsageCount("100");
    setFormError("");
  }

  function openCreate() {
    setEditItem(null);
    resetForm();
    setModalOpen(true);
  }

  function openEdit(item: Promotion) {
    setEditItem(item);
    setCode(item.code);
    setName(item.name);
    setDescription(item.description ?? "");
    setDiscountType(item.discountType);
    setDiscountValue(String(item.discountValue));
    setMaxDiscountAmount(item.maxDiscountAmount != null ? String(item.maxDiscountAmount) : "");
    setMinOrderAmount(item.minOrderAmount != null ? String(item.minOrderAmount) : "");
    setVehicleType(item.vehicleType);
    setWhoBears(item.whoBears);
    setOwnerBearsPercent(item.ownerBearsPercent != null ? String(item.ownerBearsPercent) : "");
    setOwnerId(item.ownerId != null ? String(item.ownerId) : "");
    setScopeMode(deriveScopeMode(item));
    setStartAt(toDatetimeLocal(item.startAt));
    setEndAt(toDatetimeLocal(item.endAt));
    setMaxUsageCount(String(item.maxUsageCount));
    setFormError("");
    setModalOpen(true);
  }

  async function handleSave() {
    const dv = Number(discountValue);
    const muc = Number(maxUsageCount);

    if (!code.trim() || !name.trim()) {
      setFormError(t("promotions.validation.codeNameRequired"));
      return;
    }
    if (code.trim().length > MAX_PROMOTION_CODE_LENGTH) {
      setFormError(t("promotions.validation.codeTooLong", { max: MAX_PROMOTION_CODE_LENGTH }));
      return;
    }
    if (name.trim().length > MAX_PROMOTION_NAME_LENGTH) {
      setFormError(t("promotions.validation.nameTooLong", { max: MAX_PROMOTION_NAME_LENGTH }));
      return;
    }
    if (description.trim().length > MAX_PROMOTION_DESCRIPTION_LENGTH) {
      setFormError(t("promotions.validation.descriptionTooLong", { max: MAX_PROMOTION_DESCRIPTION_LENGTH }));
      return;
    }
    if (isNaN(dv) || dv <= 0) {
      setFormError(t("promotions.validation.discountPositive"));
      return;
    }
    if (discountType === "Percentage" && dv > 100) {
      setFormError(t("promotions.validation.discountMaxPercent"));
      return;
    }
    if (discountType === "Fixed" && dv > MAX_PROMOTION_AMOUNT) {
      setFormError(t("promotions.validation.discountTooLarge", { max: MAX_PROMOTION_AMOUNT.toLocaleString(getFormatLocale()) }));
      return;
    }
    if (isNaN(muc) || muc < 1) {
      setFormError(t("promotions.validation.usageMin"));
      return;
    }
    if (!startAt) {
      setFormError(t("promotions.validation.startRequired"));
      return;
    }
    // Scope decides the owner boundary. Global campaigns never carry an owner
    // id: each owner opts in for their own vehicles.
    const effectiveWhoBears = scopeMode === "System" ? "System" : whoBears;
    if (effectiveWhoBears === "Shared") {
      const obp = Number(ownerBearsPercent);
      if (isNaN(obp) || obp < 10 || obp >= 100) {
        setFormError(t("promotions.validation.ownerPercentRange"));
        return;
      }
    }
    if (scopeMode === "OwnerSpecific" && !ownerId.trim()) {
      setFormError(t("promotions.validation.ownerRequired"));
      return;
    }
    if (scopeMode === "GlobalCampaign" && effectiveWhoBears === "System") {
      setFormError(t("promotions.validation.globalWhoBears"));
      return;
    }
    const parsedMaxDiscount = parseOptionalAmount(maxDiscountAmount);
    if (parsedMaxDiscount !== null) {
      const unchangedLegacyZero =
        editItem?.maxDiscountAmount === 0 && parsedMaxDiscount === 0;
      if (parsedMaxDiscount <= 0 && !unchangedLegacyZero) {
        setFormError(t("promotions.validation.maxDiscountPositive"));
        return;
      }
      if (parsedMaxDiscount > MAX_PROMOTION_AMOUNT) {
        setFormError(t("promotions.validation.maxDiscountTooLarge", { max: MAX_PROMOTION_AMOUNT.toLocaleString(getFormatLocale()) }));
        return;
      }
    }
    const parsedMinOrder = parseOptionalAmount(minOrderAmount);
    if (parsedMinOrder !== null) {
      if (parsedMinOrder < 0) {
        setFormError(t("promotions.validation.minOrderNegative"));
        return;
      }
      if (parsedMinOrder > MAX_PROMOTION_AMOUNT) {
        setFormError(t("promotions.validation.minOrderTooLarge", { max: MAX_PROMOTION_AMOUNT.toLocaleString(getFormatLocale()) }));
        return;
      }
    }

    const form: PromotionFormState = {
      code,
      name,
      description,
      discountType,
      discountValue,
      maxDiscountAmount,
      minOrderAmount,
      vehicleType,
      whoBears: effectiveWhoBears,
      ownerBearsPercent,
      ownerId: scopeMode === "OwnerSpecific" ? ownerId : "",
      sendToAllOwners: scopeMode === "GlobalCampaign",
      startAt,
      endAt,
      maxUsageCount,
    };

    setSaving(true);
    setFormError("");
    try {
      if (editItem) {
        await updatePromotion(editItem.id, buildUpdatePromotionPayload(form));
      } else {
        await createPromotion(buildCreatePromotionPayload(form));
      }
      setModalOpen(false);
      void load(page);
    } catch (err) {
      setFormError(getApiErrorMessage(err, editItem ? t("promotions.updateFailed") : t("promotions.createFailed")));
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(item: Promotion) {
    try {
      await togglePromotion(item.id);
      void load(page);
    } catch (err) {
      setError(getApiErrorMessage(err, t("promotions.toggleFailed")));
    }
  }

  async function handleAdminApprove(item: Promotion) {
    try {
      await adminApprovePromotion(item.id);
      void load(page);
    } catch (err) {
      setError(getApiErrorMessage(err, t("promotions.approveFailed")));
    }
  }

  async function handleAdminReject(item: Promotion) {
    try {
      await adminRejectPromotion(item.id);
      void load(page);
    } catch (err) {
      setError(getApiErrorMessage(err, t("promotions.rejectFailed")));
    }
  }

  function openDeleteConfirm(item: Promotion) {
    setDeleteTarget(item);
    setDeleteError(null);
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deletePromotion(deleteTarget.id);
      setDeleteTarget(null);
      void load(page);
    } catch (err) {
      setDeleteError(getApiErrorMessage(err, t("promotions.deleteFailed")));
    } finally {
      setDeleting(false);
    }
  }

  // The maximum discount cap is meaningful for both Fixed and Percentage
  // vouchers (it can limit an over-large fixed discount), so always show it.
  const showMaxDiscount = true;
  const effectiveWhoBears = scopeMode === "System" ? "System" : whoBears;
  const showOwnerPercent = effectiveWhoBears === "Shared";
  const whoBearOptions =
    scopeMode === "GlobalCampaign"
      ? WHO_BEAR_OPTIONS.filter((option) => option.value !== "System")
      : WHO_BEAR_OPTIONS;
  const discountTypeOptions = DISCOUNT_TYPE_OPTIONS.map((option) => ({ ...option, label: t(option.label) }));
  const vehicleTypeOptions = VEHICLE_TYPE_OPTIONS.map((option) => ({ ...option, label: t(option.label) }));
  const scopeOptions = SCOPE_OPTIONS.map((option) => ({ ...option, label: t(option.label) }));
  const localizedWhoBearOptions = whoBearOptions.map((option) => ({ ...option, label: t(option.label) }));
  // OwnerId is part of the promotion identity and cannot be changed after
  // creation (bookings snapshot the scope). Create a new code instead.
  const scopeLocked = !!editItem;

  return (
    <div className="space-y-5">
      <OperationsHero>
<div className="flex flex-wrap items-center gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-text-primary">{t("promotions.title")}</h1>
          <p className="mt-1 text-sm text-text-muted">{t("promotions.description")}</p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" /> {t("promotions.add")}
        </Button>
      </div>
      </OperationsHero>

      {error && <Alert variant="error">{t(error)}</Alert>}

      <SponsorBudgetCard />

      <>
      <OperationsFilterPanel title={t("promotions.filtersTitle")}>
<div className="flex flex-wrap items-end gap-3  p-4">
          <OperationsFilterField label={t("ui.keyword")}><div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void load(1);
              }}
              placeholder={t("promotions.searchPlaceholder")}
              className="h-9 w-full rounded-md border border-ui-border-strong pl-9 pr-3 text-sm outline-none focus:border-brand-500"
            />
          </div></OperationsFilterField>
          <Button onClick={() => setShowFilters((p) => !p)} variant="secondary">
            <SlidersHorizontal className="h-4 w-4" /> {t("ui.filter")}
          </Button>
          <Button onClick={() => void load(1)}>
            <Search className="h-4 w-4" /> {t("ui.search")}
          </Button>
        </div>

        {showFilters && (
          <div className="relative z-20 flex flex-wrap items-end gap-4  bg-surface-base ">
            <OperationsField className="w-44">
              <label className="mb-1 block text-xs font-medium text-text-secondary">{t("ui.status")}</label>
              <FormDropdown
                value={filterActive}
                onChange={setFilterActive}
                placeholder={t("ui.all")}
                options={[
                  { value: "", label: t("ui.all") },
                  { value: "true", label: t("promotions.statusActive") },
                  { value: "false", label: t("promotions.statusInactive") },
                ]}
              />
            </OperationsField>
            <Button variant="secondary" onClick={resetFilters}>
              {t("promotions.reset")}
            </Button>
          </div>
        )}
      </OperationsFilterPanel>
<section className="ops-card rounded-md border border-ui-border bg-surface-card">


        <div className="ops-table-scroll overflow-x-auto">
          <table className="min-w-[1320px] ops-data-table w-full table-fixed divide-y divide-ui-border text-center text-sm">
            <caption className="sr-only">{t("promotions.tableCaption")}</caption>
            <colgroup><col className="w-[10%]" /><col className="w-[17%]" /><col className="w-[9%]" /><col className="w-[16%]" /><col className="w-[11%]" /><col className="w-[7%]" /><col className="w-[7%]" /><col className="w-[7%]" /><col className="w-[8%]" /><col className="w-[8%]" /></colgroup>
            <thead className="bg-surface-base text-xs font-semibold text-text-muted">
              <tr>
                <th scope="col" className="px-3 py-3 text-left">{t("promotions.columns.code")}</th>
                <th scope="col" className="px-3 py-3 text-left">{t("promotions.columns.name")}</th>
                <th scope="col" className="px-3 py-3 whitespace-nowrap">{t("promotions.columns.discount")}</th>
                <th scope="col" className="px-3 py-3 text-left">{t("promotions.columns.scope")}</th>
                <th scope="col" className="px-3 py-3">{t("promotions.columns.whoBears")}</th>
                <th scope="col" className="px-3 py-3 whitespace-nowrap">{t("promotions.columns.vehicleType")}</th>
                <th scope="col" className="px-3 py-3 whitespace-nowrap">{t("promotions.columns.usage")}</th>
                <th scope="col" className="px-3 py-3 whitespace-nowrap">{t("promotions.columns.status")}</th>
                <th scope="col" className="px-3 py-3 whitespace-nowrap">{t("promotions.columns.approval")}</th>
                <th scope="col" className="px-3 py-3 whitespace-nowrap">{t("promotions.columns.actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ui-border">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-surface-base">
                  <td className="px-3 py-3 text-left font-mono text-xs font-semibold text-brand-700 dark:text-brand-300"><span className="block truncate" title={item.code}>{item.code}</span></td>
                  <td className="px-3 py-3 text-left font-semibold text-text-primary"><span className="line-clamp-2 leading-6" title={item.name}>{item.name}</span></td>
                  <td className="px-3 py-3"><p className="whitespace-nowrap font-semibold tabular-nums text-brand-700 dark:text-brand-300">{formatDiscount(item)}</p><p className="mt-1 text-xs text-text-secondary">{discountTypeOptions.find((option) => option.value === item.discountType)?.label ?? t("promotions.otherDiscountType")}</p></td>
                  <td className="px-3 py-3 text-left">
                    <p className="font-medium leading-5" title={formatScope(item, t)}>{formatScope(item, t)}</p>
                    {item.ownerId != null && item.ownerName && (
                      <p className="mt-1 text-xs text-text-secondary">#{item.ownerId}</p>
                    )}
                    {participationSummary(item, t) && (
                      <p className="mt-1 text-xs leading-5 text-text-secondary">{participationSummary(item, t)}</p>
                    )}
                  </td>
                  <td className="px-3 py-3"><p className="font-medium">{formatWhoBears(item, t)}</p>{item.whoBears === "Shared" && item.ownerBearsPercent != null && <p className="mt-1 text-xs leading-5 text-text-secondary">{t("promotions.ownerShare", { percent: item.ownerBearsPercent })}<br />{t("promotions.platformShare", { percent: 100 - item.ownerBearsPercent })}</p>}</td>
                  <td className="px-3 py-3 whitespace-nowrap">{formatVehicleType(item.vehicleType, t)}</td>
                  <td className="px-3 py-3 whitespace-nowrap tabular-nums">
                    {item.usageCount}/{item.maxUsageCount}
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex justify-center"><ActiveToggle isActive={item.isActive} itemName={item.name} onToggle={() => handleToggle(item)} /></div>
                  </td>
                  <td className="px-3 py-3">
                    {item.approvalStatus === "Approved" && <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300"><CheckCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />{t("promotions.approvals.approved")}</span>}
                    {item.approvalStatus === "PendingAdmin" && (
                      currentUserId != null && currentUserId === item.createdByUserId ? (
                        <span className="inline-flex items-center whitespace-nowrap rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700 dark:border-sky-800 dark:bg-sky-950/30 dark:text-sky-300" title={t("promotions.approvals.createdByYouHint")}>
                          {t("promotions.approvals.pendingOtherAdmin")}
                        </span>
                      ) : (
                        <div className="flex flex-wrap items-center justify-center gap-1.5">
                          <span className="inline-flex items-center whitespace-nowrap rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700 dark:border-sky-800 dark:bg-sky-950/30 dark:text-sky-300">{t("promotions.approvals.pendingStep2")}</span>
                          <button type="button" onClick={() => handleAdminApprove(item)} title={t("promotions.approvals.approve")} className="inline-flex h-6 w-6 items-center justify-center rounded-md text-green-600 hover:bg-green-50"><CheckCircle className="h-3.5 w-3.5" /></button>
                          <button type="button" onClick={() => handleAdminReject(item)} title={t("promotions.approvals.reject")} className="inline-flex h-6 w-6 items-center justify-center rounded-md text-red-600 hover:bg-red-50"><XCircle className="h-3.5 w-3.5" /></button>
                        </div>
                      )
                    )}
                    {item.approvalStatus === "Pending" && item.createdByRole === "Owner" && (
                      <div className="flex flex-wrap items-center justify-center gap-1.5">
                        <span className="inline-flex items-center whitespace-nowrap rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300">{t("promotions.approvals.pending")}</span>
                        <button type="button" onClick={() => handleAdminApprove(item)} title={t("promotions.approvals.approve")} className="inline-flex h-6 w-6 items-center justify-center rounded-md text-green-600 hover:bg-green-50"><CheckCircle className="h-3.5 w-3.5" /></button>
                        <button type="button" onClick={() => handleAdminReject(item)} title={t("promotions.approvals.reject")} className="inline-flex h-6 w-6 items-center justify-center rounded-md text-red-600 hover:bg-red-50"><XCircle className="h-3.5 w-3.5" /></button>
                      </div>
                    )}
                    {item.approvalStatus === "Pending" && item.createdByRole !== "Owner" && (
                      <span className="inline-flex items-center whitespace-nowrap rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300">{t("promotions.approvals.pendingOwner")}</span>
                    )}
                    {item.approvalStatus === "Rejected" && <span className="inline-flex items-center whitespace-nowrap rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-300">{t("promotions.approvals.rejected")}</span>}
                  </td>
                  <td className="px-3 py-3 text-center">
                    <div className="flex items-center gap-1 justify-center">
                      <button aria-label={t("ui.edit")}
                        type="button"
                        onClick={() => openEdit(item)}
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-brand-100 bg-brand-50 text-brand-700 hover:bg-brand-100 dark:border-brand-800 dark:bg-brand-950/30 dark:text-brand-300"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button aria-label={t("ui.delete")}
                        type="button"
                        onClick={() => openDeleteConfirm(item)}
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-rose-100 bg-rose-50 text-rose-600 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-300"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!isLoading && items.length === 0 && (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-text-muted">
                    {t("promotions.empty")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {isLoading && (
          <div className="flex justify-center border-t border-ui-border py-4">
            <LoadingSpinner className="h-5 w-5" />
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-ui-border px-4 py-3">
            <div className="text-sm text-text-muted">
              {t("promotions.page", { page, total: totalPages })}
            </div>
            <div className="flex items-center gap-1">
              <button aria-label={t("ui.previous")}
                type="button"
                disabled={page <= 1}
                onClick={() => goToPage(page - 1)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              {pageNumbers.map((p, i) =>
                p === "..." ? (
                  <span key={`e-${i}`} className="flex h-8 w-8 items-center justify-center text-sm text-text-muted">
                    ...
                  </span>
                ) : (
                  <button
                    key={p}
                    type="button"
                    onClick={() => goToPage(p as number)}
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-md text-sm font-medium transition-colors ${p === page ? "bg-brand-700 text-white" : "text-text-secondary hover:bg-surface-subtle"}`}
                  >
                    {p}
                  </button>
                ),
              )}
              <button aria-label={t("ui.next")}
                type="button"
                disabled={page >= totalPages}
                onClick={() => goToPage(page + 1)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </section>
      </>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editItem ? t("promotions.editTitle") : t("promotions.createTitle")}
      >
        <div className="hide-scrollbar max-h-[70vh] space-y-4 overflow-y-auto">
          <OperationsField>
            <label className="block text-sm font-medium text-text-secondary">
              {t("promotions.fieldCode")} <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              disabled={!!editItem}
              maxLength={MAX_PROMOTION_CODE_LENGTH}
              placeholder={t("promotions.codePlaceholder")}
              className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm uppercase outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 disabled:bg-surface-base disabled:text-text-muted"
            />
          </OperationsField>

          <OperationsField>
            <label className="block text-sm font-medium text-text-secondary">
              {t("promotions.fieldName")} <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={MAX_PROMOTION_NAME_LENGTH}
              placeholder={t("promotions.namePlaceholder")}
              className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
            />
          </OperationsField>

          <OperationsField>
            <label className="block text-sm font-medium text-text-secondary">{t("promotions.fieldDescription")}</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={MAX_PROMOTION_DESCRIPTION_LENGTH}
              rows={3}
              placeholder={t("promotions.descriptionPlaceholder")}
              className="mt-1 w-full rounded-md border border-ui-border-strong px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
            />
          </OperationsField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <OperationsField>
              <label className="block text-sm font-medium text-text-secondary">
                {t("promotions.fieldDiscountType")} <span className="text-red-500">*</span>
              </label>
              <FormDropdown value={discountType} onChange={setDiscountType} options={discountTypeOptions} />
            </OperationsField>
            <OperationsField>
              <label className="block text-sm font-medium text-text-secondary">
                {t("promotions.fieldDiscountValue")} {discountType === "Percentage" ? t("promotions.discountPercent") : t("promotions.discountAmount")}{" "}
                <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                step="any"
                min={0}
                max={discountType === "Percentage" ? 100 : MAX_PROMOTION_AMOUNT}
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                placeholder={discountType === "Percentage" ? t("promotions.discountValuePlaceholderPercent") : t("promotions.discountValuePlaceholderAmount")}
                className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
              />
            </OperationsField>
          </div>

          {showMaxDiscount && (
            <OperationsField>
              <label className="block text-sm font-medium text-text-secondary">{t("promotions.maxDiscount")}</label>
              <input
                type="number"
                min={0}
                max={MAX_PROMOTION_AMOUNT}
                value={maxDiscountAmount}
                onChange={(e) => setMaxDiscountAmount(e.target.value)}
                placeholder={t("promotions.optionalPlaceholder")}
                className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
              />
            </OperationsField>
          )}

          <OperationsField>
            <label className="block text-sm font-medium text-text-secondary">{t("promotions.minOrder")}</label>
            <input
              type="number"
              min={0}
              max={MAX_PROMOTION_AMOUNT}
              value={minOrderAmount}
              onChange={(e) => setMinOrderAmount(e.target.value)}
              placeholder={t("promotions.optionalPlaceholder")}
              className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
            />
          </OperationsField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <OperationsField>
              <label className="block text-sm font-medium text-text-secondary">
                {t("promotions.fieldVehicleType")} <span className="text-red-500">*</span>
              </label>
              <FormDropdown value={vehicleType} onChange={setVehicleType} options={vehicleTypeOptions} />
            </OperationsField>
            <OperationsField>
              <label className="block text-sm font-medium text-text-secondary">
                {t("promotions.fieldScope")} <span className="text-red-500">*</span>
              </label>
              <FormDropdown
                value={scopeMode}
                disabled={scopeLocked}
                onChange={(v) => {
                  const next = v as PromotionScopeMode;
                  setScopeMode(next);
                  setOwnerBearsPercent("");
                  if (next === "System") {
                    setWhoBears("System");
                    setOwnerId("");
                  } else if (next === "GlobalCampaign") {
                    setOwnerId("");
                    if (whoBears === "System") setWhoBears("Owner");
                  }
                }}
                options={scopeOptions}
              />
              {scopeLocked && (
                <span className="mt-1 block text-xs text-text-muted">
                  {t("promotions.scopeLockedHint")}
                </span>
              )}
            </OperationsField>
          </div>

          {scopeMode !== "System" && (
            <OperationsField>
              <label className="block text-sm font-medium text-text-secondary">
                {t("promotions.fieldWhoBears")} <span className="text-red-500">*</span>
              </label>
              <FormDropdown
                value={effectiveWhoBears}
                onChange={(v) => {
                  setWhoBears(v);
                  setOwnerBearsPercent("");
                }}
                options={localizedWhoBearOptions}
              />
            </OperationsField>
          )}

          {scopeMode === "System" && (
            <div className="rounded-md border border-ui-border bg-surface-base px-3 py-2 text-xs text-text-muted">
              {t("promotions.systemScopeHint")}
            </div>
          )}

          {scopeMode === "GlobalCampaign" && (
            <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
              {t("promotions.globalScopeHint")}
            </div>
          )}

          {showOwnerPercent && (
            <OperationsField>
              <label className="block text-sm font-medium text-text-secondary">
                {t("promotions.ownerPercent")} <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min={10}
                max={99}
                value={ownerBearsPercent}
                onChange={(e) => setOwnerBearsPercent(e.target.value)}
                placeholder={t("promotions.ownerPercentPlaceholder")}
                className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
              />
              <span className="mt-1 block text-xs text-text-muted">
                {t("promotions.ownerPercentHint", { rest: ownerBearsPercent ? 100 - Number(ownerBearsPercent) : "—" })}
              </span>
              {ownerBearsPercent !== "" && Number(ownerBearsPercent) < 50 && (
                <span className="mt-1 block rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-medium text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
                  {t("promotions.ownerPercentWarning")}
                </span>
              )}
            </OperationsField>
          )}

          {scopeMode === "OwnerSpecific" && (
            <OperationsField>
              <label className="block text-sm font-medium text-text-secondary">
                {t("promotions.fieldOwner")} <span className="text-red-500">*</span>
              </label>
              <FormDropdown
                value={ownerId}
                disabled={scopeLocked}
                onChange={setOwnerId}
                placeholder={t("promotions.ownerPlaceholder")}
                options={ownerOptions.map((owner) => ({
                  value: String(owner.id),
                  label: `${owner.fullName}${owner.phone ? ` · ${owner.phone}` : ""}`,
                }))}
              />
              <span className="mt-1 block text-xs text-text-muted">
                {t("promotions.ownerHint")}
              </span>
              {ownerOptionsError && (
                <span className="mt-1 block text-xs text-red-600">{t(ownerOptionsError)}</span>
              )}
            </OperationsField>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <OperationsField>
              <label className="block text-sm font-medium text-text-secondary">
                {t("promotions.startAt")} <span className="text-red-500">*</span>
              </label>
              <input
                type="datetime-local"
                value={startAt}
                onChange={(e) => setStartAt(e.target.value)}
                className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
              />
            </OperationsField>
            <OperationsField>
              <label className="block text-sm font-medium text-text-secondary">{t("promotions.endAt")}</label>
              <input
                type="datetime-local"
                value={endAt}
                onChange={(e) => setEndAt(e.target.value)}
                className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
              />
              <span className="mt-1 block text-xs text-text-muted">{t("promotions.endAtHint")}</span>
            </OperationsField>
          </div>

          <OperationsField>
            <label className="block text-sm font-medium text-text-secondary">
              {t("promotions.maxUsage")} <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              min={1}
              value={maxUsageCount}
              onChange={(e) => setMaxUsageCount(e.target.value)}
              placeholder="100"
              className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
            />
          </OperationsField>

          {formError && <p className="text-sm text-red-600">{formError}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              {t("ui.cancel")}
            </Button>
            <Button onClick={handleSave} isLoading={saving}>
              {editItem ? t("promotions.save") : t("promotions.create")}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={!!deleteTarget} onClose={() => !deleting && setDeleteTarget(null)} title={t("promotions.deleteTitle")}>
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-red-100">
            <Trash2 className="h-5 w-5 text-red-600" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-text-primary">{t("promotions.deleteTitle")}</p>
            <p className="mt-1 text-sm text-text-muted">
              {t("promotions.deleteMessage", { code: deleteTarget?.code })}
            </p>
            {deleteError && (
              <div className="mt-2 flex items-start gap-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span className="flex-1">{deleteError}</span>
                <button aria-label={t("ui.close")} type="button" onClick={() => setDeleteError(null)} className="shrink-0 text-red-400 hover:text-red-600">
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2 border-t border-ui-border pt-4">
          <Button variant="secondary" onClick={() => setDeleteTarget(null)} disabled={deleting}>
            {t("ui.cancel")}
          </Button>
            <Button variant="danger" onClick={() => void handleConfirmDelete()} isLoading={deleting}>
            <CheckCircle className="h-4 w-4" />
            {t("promotions.confirmDelete")}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
