import { CheckCircle, XCircle, Tag, TicketPercent, DollarSign, Plus, X, Loader2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import Alert from "@/components/common/Alert";
import Button from "@/components/common/Button";
import FormDropdown from "@/components/common/FormDropdown";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import {
  createPromotion,
  getMyPromotions,
  getPendingPromotions,
  getPromotionInvitations,
  setPromotionParticipation,
  approvePromotion,
  rejectPromotion,
} from "@/features/promotions/services/promotionService";
import type { Promotion } from "@/features/promotions/types";
import {
  MAX_PROMOTION_AMOUNT,
  MAX_PROMOTION_CODE_LENGTH,
  MAX_PROMOTION_DESCRIPTION_LENGTH,
  MAX_PROMOTION_NAME_LENGTH,
  toUtcIso,
} from "@/features/promotions/promotionPayload";
import { showToast } from "@/components/common/toastStore";

const DISCOUNT_TYPE_OPTIONS = [
  { value: "Fixed", labelKey: "promotions.option.discountFixed" },
  { value: "Percentage", labelKey: "promotions.option.discountPercentage" },
];

const VEHICLE_TYPE_OPTIONS = [
  { value: "All", labelKey: "promotions.option.vehicleAll" },
  { value: "Motorbike", labelKey: "promotions.option.vehicleMotorbike" },
  { value: "Car", labelKey: "promotions.option.vehicleCar" },
];

const WHO_BEAR_OPTIONS = [
  { value: "Owner", labelKey: "promotions.option.whoBearsOwner" },
  { value: "Shared", labelKey: "promotions.option.whoBearsShared" },
];

function formatCurrency(n: number, currencySuffix: string) {
  return new Intl.NumberFormat("vi-VN").format(n) + currencySuffix;
}

function formatDiscount(p: Promotion, currencySuffix: string) {
  return p.discountType === "Fixed" ? formatCurrency(p.discountValue, currencySuffix) : `${p.discountValue}%`;
}

function formatWhoBears(p: Promotion, t: TFunction) {
  if (p.whoBears === "Owner") return t("promotions.option.whoBearsOwner");
  if (p.whoBears === "Shared" && p.ownerBearsPercent != null) {
    const owner = p.ownerBearsPercent;
    const sys = 100 - owner;
    return t("promotions.meta.whoBearsSharedDetail", { owner, system: sys });
  }
  return t("promotions.option.whoBearsShared");
}

function formatVehicleType(value: string, t: TFunction) {
  return value === "All" ? t("promotions.option.vehicleAll") : value === "Motorbike" ? t("promotions.option.vehicleMotorbike") : t("promotions.option.vehicleCar");
}

function StatusBadge({ status }: { status: string }) {
  const { t } = useTranslation("owner");
  if (status === "Approved") return <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700"><CheckCircle className="h-3 w-3" />{t("promotions.badge.approved")}</span>;
  if (status === "Pending") return <span className="inline-flex items-center gap-1 rounded-full bg-yellow-100 px-2 py-0.5 text-xs font-medium text-yellow-700">{t("promotions.badge.pending")}</span>;
  if (status === "Rejected") return <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">{t("promotions.badge.rejected")}</span>;
  return null;
}

// Absence of a participation row means "Pending": the owner has not opted in
// yet, so the campaign cannot be used on their vehicles.
function ParticipationBadge({ status }: { status?: string }) {
  const { t } = useTranslation("owner");
  if (status === "Accepted") return <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700"><CheckCircle className="h-3 w-3" />{t("promotions.badge.participating")}</span>;
  if (status === "Rejected") return <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700"><XCircle className="h-3 w-3" />{t("promotions.badge.participationRejected")}</span>;
  if (status === "Withdrawn") return <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">{t("promotions.badge.withdrawn")}</span>;
  return <span className="inline-flex items-center gap-1 rounded-full bg-yellow-100 px-2 py-0.5 text-xs font-medium text-yellow-700">{t("promotions.badge.awaitingSignup")}</span>;
}

export default function OwnerPromotionsPage() {
  const { t } = useTranslation("owner");
  const discountTypeOptions = DISCOUNT_TYPE_OPTIONS.map((option) => ({ value: option.value, label: t(option.labelKey) }));
  const vehicleTypeOptions = VEHICLE_TYPE_OPTIONS.map((option) => ({ value: option.value, label: t(option.labelKey) }));
  const whoBearOptions = WHO_BEAR_OPTIONS.map((option) => ({ value: option.value, label: t(option.labelKey) }));
  const [tab, setTab] = useState<"pending" | "invitations" | "mine">("invitations");
  const [pending, setPending] = useState<Promotion[]>([]);
  const [invitations, setInvitations] = useState<Promotion[]>([]);
  const [mine, setMine] = useState<Promotion[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState<number | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState("");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [discountType, setDiscountType] = useState("Fixed");
  const [discountValue, setDiscountValue] = useState("");
  const [maxDiscountAmount, setMaxDiscountAmount] = useState("");
  const [minOrderAmount, setMinOrderAmount] = useState("");
  const [vehicleType, setVehicleType] = useState("All");
  const [whoBears, setWhoBears] = useState("Owner");
  const [ownerBearsPercent, setOwnerBearsPercent] = useState("");
  const [startAt, setStartAt] = useState("");
  const [endAt, setEndAt] = useState("");
  const [maxUsageCount, setMaxUsageCount] = useState("50");

  const fetchPending = useCallback(async () => {
    setLoading(true);
    try {
      setPending(await getPendingPromotions());
    } catch {
      showToast({ type: "error", title: t("promotions.common.errorTitle"), message: t("promotions.common.loadListFailed") });
    } finally {
      setLoading(false);
    }
  }, [t]);

  const fetchMine = useCallback(async () => {
    setLoading(true);
    try {
      setMine(await getMyPromotions());
    } catch {
      showToast({ type: "error", title: t("promotions.common.errorTitle"), message: t("promotions.common.loadListFailed") });
    } finally {
      setLoading(false);
    }
  }, [t]);

  const fetchInvitations = useCallback(async () => {
    setLoading(true);
    try {
      setInvitations(await getPromotionInvitations());
    } catch {
      showToast({ type: "error", title: t("promotions.common.errorTitle"), message: t("promotions.toast.loadInvitationsFailed") });
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    if (tab === "pending") void fetchPending();
    else if (tab === "invitations") void fetchInvitations();
    else void fetchMine();
  }, [tab, fetchPending, fetchInvitations, fetchMine]);

  const handleApprove = useCallback(async (id: number) => {
    setActionId(id);
    try {
      await approvePromotion(id);
      showToast({ type: "success", title: t("promotions.common.approveSuccessTitle"), message: t("promotions.common.approveSuccessMessage") });
      setPending((prev) => prev.filter((p) => p.id !== id));
    } catch (err: any) {
      const msg = err?.response?.data?.errors?.[0] || err?.response?.data?.message || t("promotions.common.approveErrorFallback");
      showToast({ type: "error", title: t("promotions.common.errorTitle"), message: msg });
    } finally {
      setActionId(null);
    }
  }, [t]);

  const handleReject = useCallback(async (id: number) => {
    setActionId(id);
    try {
      await rejectPromotion(id);
      showToast({ type: "success", title: t("promotions.common.rejectSuccessTitle"), message: t("promotions.common.rejectSuccessMessage") });
      setPending((prev) => prev.filter((p) => p.id !== id));
    } catch (err: any) {
      const msg = err?.response?.data?.errors?.[0] || err?.response?.data?.message || t("promotions.common.rejectErrorFallback");
      showToast({ type: "error", title: t("promotions.common.errorTitle"), message: msg });
    } finally {
      setActionId(null);
    }
  }, [t]);

  const handleParticipation = useCallback(async (promotion: Promotion, accept: boolean) => {
    setActionId(promotion.id);
    try {
      const updated = await setPromotionParticipation(promotion.id, accept);
      setInvitations((prev) =>
        prev.map((p) =>
          p.id === updated.id
            ? { ...p, participationStatus: updated.participationStatus }
            : p,
        ),
      );
      showToast({
        type: "success",
        title: accept ? t("promotions.toast.joinSuccessTitle") : t("promotions.toast.withdrawSuccessTitle"),
        message: accept
          ? t("promotions.toast.joinSuccessMessage")
          : t("promotions.toast.withdrawSuccessMessage"),
      });
    } catch (err: any) {
      const msg = err?.response?.data?.errors?.[0] || err?.response?.data?.message
        || (accept ? t("promotions.toast.joinErrorFallback") : t("promotions.toast.withdrawErrorFallback"));
      showToast({ type: "error", title: t("promotions.common.errorTitle"), message: msg });
    } finally {
      setActionId(null);
    }
  }, [t]);

  function resetForm() {
    setCode(""); setName(""); setDescription(""); setDiscountType("Fixed");
    setDiscountValue(""); setMaxDiscountAmount(""); setMinOrderAmount("");
    setVehicleType("All"); setWhoBears("Owner"); setOwnerBearsPercent("");
    setStartAt(""); setEndAt(""); setMaxUsageCount("50"); setFormError("");
  }

  async function handleCreate() {
    const dv = Number(discountValue);
    const muc = Number(maxUsageCount);
    if (!code.trim() || !name.trim()) { setFormError(t("promotions.validation.codeAndNameRequired")); return; }
    if (code.trim().length > MAX_PROMOTION_CODE_LENGTH) { setFormError(t("promotions.validation.codeTooLong", { max: MAX_PROMOTION_CODE_LENGTH })); return; }
    if (name.trim().length > MAX_PROMOTION_NAME_LENGTH) { setFormError(t("promotions.validation.nameTooLong", { max: MAX_PROMOTION_NAME_LENGTH })); return; }
    if (description.trim().length > MAX_PROMOTION_DESCRIPTION_LENGTH) { setFormError(t("promotions.validation.descriptionTooLong", { max: MAX_PROMOTION_DESCRIPTION_LENGTH })); return; }
    if (isNaN(dv) || dv <= 0) { setFormError(t("promotions.validation.discountValuePositive")); return; }
    if (discountType === "Percentage" && dv > 100) { setFormError(t("promotions.validation.percentTooHigh")); return; }
    if (discountType === "Fixed" && dv > MAX_PROMOTION_AMOUNT) { setFormError(t("promotions.validation.discountAmountTooHigh", { amount: MAX_PROMOTION_AMOUNT.toLocaleString("vi-VN") })); return; }
    if (isNaN(muc) || muc < 1) { setFormError(t("promotions.validation.maxUsageTooLow")); return; }
    const parsedMaxDiscount = maxDiscountAmount.trim() === "" ? null : Number(maxDiscountAmount);
    if (parsedMaxDiscount !== null) {
      if (parsedMaxDiscount <= 0) { setFormError(t("promotions.validation.maxDiscountPositive")); return; }
      if (parsedMaxDiscount > MAX_PROMOTION_AMOUNT) { setFormError(t("promotions.validation.maxDiscountTooHigh", { amount: MAX_PROMOTION_AMOUNT.toLocaleString("vi-VN") })); return; }
    }
    const parsedMinOrder = minOrderAmount.trim() === "" ? null : Number(minOrderAmount);
    if (parsedMinOrder !== null) {
      if (parsedMinOrder < 0) { setFormError(t("promotions.validation.minOrderNegative")); return; }
      if (parsedMinOrder > MAX_PROMOTION_AMOUNT) { setFormError(t("promotions.validation.minOrderTooHigh", { amount: MAX_PROMOTION_AMOUNT.toLocaleString("vi-VN") })); return; }
    }
    if (whoBears === "Shared") {
      const obp = Number(ownerBearsPercent);
      if (isNaN(obp) || obp < 10 || obp >= 100) { setFormError(t("promotions.validation.ownerPercentRange")); return; }
    }
    if (!startAt) { setFormError(t("promotions.validation.startAtRequired")); return; }

    setCreating(true);
    setFormError("");
    try {
      await createPromotion({
        code: code.trim().toUpperCase(),
        name: name.trim(),
        description: description.trim() || undefined,
        discountType,
        discountValue: dv,
        maxDiscountAmount: maxDiscountAmount ? Number(maxDiscountAmount) : undefined,
        minOrderAmount: minOrderAmount ? Number(minOrderAmount) : undefined,
        vehicleType,
        whoBears,
        ownerBearsPercent: whoBears === "Shared" ? Number(ownerBearsPercent) : undefined,
        startAt: toUtcIso(startAt) ?? startAt,
        endAt: toUtcIso(endAt) ?? undefined,
        maxUsageCount: muc,
      });
      showToast({ type: "success", title: t("promotions.common.successTitle"), message: t("promotions.toast.createSuccessMessage") });
      setShowCreate(false);
      resetForm();
      setTab("mine");
    } catch (err: any) {
      const msg = err?.response?.data?.errors?.[0] || err?.response?.data?.message || t("promotions.toast.createErrorFallback");
      setFormError(msg);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="member-page-banner">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">{t("promotions.title")}</h1>
          <p className="text-sm text-text-muted">{t("promotions.subtitle")}</p>
        </div>
        <Button variant="primary" onClick={() => { resetForm(); setShowCreate(true); }} className="flex items-center gap-1.5">
          <Plus className="h-4 w-4" />
          {t("promotions.createNew")}
        </Button>
      </div>

      <div className="mb-6 flex gap-1 rounded-lg bg-surface-subtle p-1">
        <button
          onClick={() => setTab("invitations")}
          className={`flex-1 rounded-md px-4 py-2 text-sm font-medium transition-colors ${tab === "invitations" ? "bg-surface-card text-brand-700 shadow-sm" : "text-text-secondary hover:text-text-primary"}`}
        >
          {t("promotions.tabs.invitations", { count: invitations.length })}
        </button>
        <button
          onClick={() => setTab("pending")}
          className={`flex-1 rounded-md px-4 py-2 text-sm font-medium transition-colors ${tab === "pending" ? "bg-surface-card text-brand-700 shadow-sm" : "text-text-secondary hover:text-text-primary"}`}
        >
          {t("promotions.tabs.pending", { count: pending.length })}
        </button>
        <button
          onClick={() => setTab("mine")}
          className={`flex-1 rounded-md px-4 py-2 text-sm font-medium transition-colors ${tab === "mine" ? "bg-surface-card text-brand-700 shadow-sm" : "text-text-secondary hover:text-text-primary"}`}
        >
          {t("promotions.tabs.mine", { count: mine.length })}
        </button>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : tab === "pending" ? (
        pending.length === 0 ? (
          <Alert variant="info" title={t("promotions.pending.emptyTitle")}>{t("promotions.pending.emptyText")}</Alert>
        ) : (
          <div className="space-y-4">
            {pending.map((p) => (
              <div key={p.id} className="rounded-xl border border-ui-border bg-surface-card p-5 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-bold text-brand-700">
                        <Tag className="h-3 w-3" />{p.code}
                      </span>
                      <span className="font-semibold text-text-primary">{p.name}</span>
                    </div>
                    {p.description && <p className="text-sm text-text-muted">{p.description}</p>}
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-text-secondary">
                      <span className="flex items-center gap-1">
                        <TicketPercent className="h-3.5 w-3.5 text-green-600" />
                        {t("promotions.meta.discount", { value: formatDiscount(p, t("common:currencySymbol")) })}
                        {p.maxDiscountAmount && <span className="text-text-muted">{t("promotions.meta.maxDiscount", { amount: formatCurrency(p.maxDiscountAmount, t("common:currencySymbol")) })}</span>}
                      </span>
                      <span>{t("promotions.meta.fee", { value: formatWhoBears(p, t) })}</span>
                      <span>{t("promotions.meta.vehicle", { value: formatVehicleType(p.vehicleType, t) })}</span>
                      {p.minOrderAmount && <span>{t("promotions.meta.minOrder", { amount: formatCurrency(p.minOrderAmount, t("common:currencySymbol")) })}</span>}
                      <span>{t("promotions.meta.usage", { used: p.usageCount, max: p.maxUsageCount })}</span>
                      <span>{t("promotions.meta.validity", { range: `${new Date(p.startAt).toLocaleDateString("vi-VN")}${p.endAt ? ` - ${new Date(p.endAt).toLocaleDateString("vi-VN")}` : t("promotions.meta.unlimited")}` })}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button variant="primary" isLoading={actionId === p.id} onClick={() => handleApprove(p.id)} className="flex items-center gap-1.5">
                      <CheckCircle className="h-4 w-4" /> {t("promotions.common.approve")}
                    </Button>
                    <Button variant="danger" isLoading={actionId === p.id} onClick={() => handleReject(p.id)} className="flex items-center gap-1.5">
                      <XCircle className="h-4 w-4" /> {t("promotions.common.reject")}
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : tab === "invitations" ? (
        invitations.length === 0 ? (
          <Alert variant="info" title={t("promotions.invitations.emptyTitle")}>{t("promotions.invitations.emptyText")}</Alert>
        ) : (
          <div className="space-y-4">
            <Alert variant="info" title={t("promotions.invitations.howItWorksTitle")}>
              {t("promotions.invitations.howItWorksText")}
            </Alert>
            {invitations.map((p) => {
              const accepted = p.participationStatus === "Accepted";
              const unavailableLabel = !p.isActive
                ? t("promotions.invitations.paused")
                : p.endAt && new Date(p.endAt) < new Date()
                  ? t("promotions.invitations.expired")
                  : null;
              return (
                <div key={p.id} className="rounded-xl border border-ui-border bg-surface-card p-5 shadow-sm">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-bold text-brand-700">
                          <Tag className="h-3 w-3" />{p.code}
                        </span>
                        <span className="font-semibold text-text-primary">{p.name}</span>
                        <ParticipationBadge status={p.participationStatus} />
                      </div>
                      {p.description && <p className="text-sm text-text-muted">{p.description}</p>}
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-text-secondary">
                        <span className="flex items-center gap-1">
                          <TicketPercent className="h-3.5 w-3.5 text-green-600" />
                          {t("promotions.meta.discount", { value: formatDiscount(p, t("common:currencySymbol")) })}
                          {p.maxDiscountAmount ? t("promotions.meta.maxDiscountInline", { amount: formatCurrency(p.maxDiscountAmount, t("common:currencySymbol")) }) : ""}
                        </span>
                        <span>{t("promotions.meta.fee", { value: formatWhoBears(p, t) })}</span>
                        <span>{t("promotions.meta.vehicle", { value: formatVehicleType(p.vehicleType, t) })}</span>
                        {p.minOrderAmount && <span>{t("promotions.meta.minOrder", { amount: formatCurrency(p.minOrderAmount, t("common:currencySymbol")) })}</span>}
                        <span>{t("promotions.meta.validity", { range: `${new Date(p.startAt).toLocaleDateString("vi-VN")}${p.endAt ? ` - ${new Date(p.endAt).toLocaleDateString("vi-VN")}` : t("promotions.meta.unlimited")}` })}</span>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {unavailableLabel ? (
                        <Button variant="secondary" disabled title={t("promotions.invitations.closedTitle")}>
                          {unavailableLabel}
                        </Button>
                      ) : accepted ? (
                        <Button variant="secondary" isLoading={actionId === p.id} onClick={() => handleParticipation(p, false)}>
                          {t("promotions.invitations.withdraw")}
                        </Button>
                      ) : (
                        <Button variant="primary" isLoading={actionId === p.id} onClick={() => handleParticipation(p, true)}>
                          <CheckCircle className="h-4 w-4" />
                          {p.participationStatus === "Rejected" || p.participationStatus === "Withdrawn" ? t("promotions.invitations.joinAgain") : t("promotions.invitations.join")}
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
        mine.length === 0 ? (
          <Alert variant="info" title={t("promotions.mine.emptyTitle")}>{t("promotions.mine.emptyText")}</Alert>
        ) : (
          <div className="space-y-3">
            {mine.map((p) => (
              <div key={p.id} className="rounded-xl border border-ui-border bg-surface-card p-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1 rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-bold text-brand-700">
                      <Tag className="h-3 w-3" />{p.code}
                    </span>
                    <span className="font-medium text-text-primary">{p.name}</span>
                    <span className="text-sm text-text-muted">{t("promotions.meta.discount", { value: formatDiscount(p, t("common:currencySymbol")) })}</span>
                  </div>
                  <StatusBadge status={p.approvalStatus} />
                </div>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-secondary">
                  <span>{t("promotions.meta.scopeOwnVehicles")}</span>
                  <span>{t("promotions.meta.fee", { value: formatWhoBears(p, t) })}</span>
                  <span>{t("promotions.meta.vehicle", { value: formatVehicleType(p.vehicleType, t) })}</span>
                  <span>{t("promotions.meta.usage", { used: p.usageCount, max: p.maxUsageCount })}</span>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setShowCreate(false)}>
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-surface-card p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-text-primary">{t("promotions.form.title")}</h2>
              <button onClick={() => setShowCreate(false)} className="rounded-md p-1 text-text-muted hover:bg-surface-subtle hover:text-text-secondary"><X className="h-5 w-5" /></button>
            </div>

            {formError && <Alert variant="error" title={t("promotions.common.errorTitle")}>{formError}</Alert>}

            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-text-secondary">{t("promotions.form.code")} <span className="text-red-500">*</span></label>
                  <input type="text" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={MAX_PROMOTION_CODE_LENGTH} placeholder={t("promotions.form.codePlaceholder")}
                    className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm uppercase outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-text-secondary">{t("promotions.form.name")} <span className="text-red-500">*</span></label>
                  <input type="text" value={name} onChange={(e) => setName(e.target.value)} maxLength={MAX_PROMOTION_NAME_LENGTH} placeholder={t("promotions.form.namePlaceholder")}
                    className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-text-secondary">{t("promotions.form.description")}</label>
                <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={MAX_PROMOTION_DESCRIPTION_LENGTH} rows={2} placeholder={t("promotions.form.descriptionPlaceholder")}
                  className="mt-1 w-full rounded-md border border-ui-border-strong px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-text-secondary">{t("promotions.form.discountType")} <span className="text-red-500">*</span></label>
                  <FormDropdown value={discountType} onChange={setDiscountType} options={discountTypeOptions} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-text-secondary">{t("promotions.form.value")} {discountType === "Percentage" ? t("promotions.form.valuePercentSuffix") : t("promotions.form.valueAmountSuffix")} <span className="text-red-500">*</span></label>
                  <input type="number" step="any" min={0} max={discountType === "Percentage" ? 100 : MAX_PROMOTION_AMOUNT} value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} placeholder={discountType === "Percentage" ? "10" : "50000"}
                    className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-text-secondary">{t("promotions.form.vehicleType")}</label>
                  <FormDropdown value={vehicleType} onChange={setVehicleType} options={vehicleTypeOptions} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-text-secondary">{t("promotions.form.whoBears")} <span className="text-red-500">*</span></label>
                  <FormDropdown value={whoBears} onChange={(v) => { setWhoBears(v); setOwnerBearsPercent(""); }} options={whoBearOptions} />
                </div>
              </div>

              {whoBears === "Shared" && (
                <div>
                  <label className="block text-sm font-medium text-text-secondary">{t("promotions.form.ownerBearsPercent")} <span className="text-red-500">*</span></label>
                  <input type="number" min={10} max={99} value={ownerBearsPercent} onChange={(e) => setOwnerBearsPercent(e.target.value)} placeholder="60"
                    className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
                  <span className="mt-1 block text-xs text-text-muted">{t("promotions.form.ownerBearsHint", { percent: ownerBearsPercent ? 100 - Number(ownerBearsPercent) : "—" })}</span>
                  {ownerBearsPercent !== "" && Number(ownerBearsPercent) < 50 && (
                    <span className="mt-1 block rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-medium text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
                      {t("promotions.form.ownerBearsBudgetWarning")}
                    </span>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-text-secondary">{t("promotions.form.startAt")} <span className="text-red-500">*</span></label>
                  <input type="datetime-local" value={startAt} onChange={(e) => setStartAt(e.target.value)}
                    className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-text-secondary">{t("promotions.form.endAt")}</label>
                  <input type="datetime-local" value={endAt} onChange={(e) => setEndAt(e.target.value)}
                    className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-text-secondary">{t("promotions.form.maxDiscountAmount")}</label>
                  <input type="number" min={0} max={MAX_PROMOTION_AMOUNT} value={maxDiscountAmount} onChange={(e) => setMaxDiscountAmount(e.target.value)} placeholder={t("promotions.form.optionalPlaceholder")}
                    className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-text-secondary">{t("promotions.form.minOrderAmount")}</label>
                  <input type="number" min={0} max={MAX_PROMOTION_AMOUNT} value={minOrderAmount} onChange={(e) => setMinOrderAmount(e.target.value)} placeholder={t("promotions.form.optionalPlaceholder")}
                    className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-text-secondary">{t("promotions.form.maxUsageCount")}</label>
                <input type="number" min={1} value={maxUsageCount} onChange={(e) => setMaxUsageCount(e.target.value)}
                  className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <Button variant="secondary" onClick={() => setShowCreate(false)}>{t("promotions.form.cancel")}</Button>
                <Button variant="primary" isLoading={creating} onClick={handleCreate} className="flex items-center gap-1.5">
                  {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  {t("promotions.form.submit")}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
