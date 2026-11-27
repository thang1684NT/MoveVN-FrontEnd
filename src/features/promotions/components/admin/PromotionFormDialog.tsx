import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";
import Modal from "@/components/common/Modal";
import FormDropdown from "@/components/common/FormDropdown";
import { getApiErrorMessage } from "@/services/apiClient";
import { createPromotion, getPromotionOwnerOptions, updatePromotion } from "../../services/promotionService";
import type { Promotion, PromotionOwnerOption } from "../../types";
import { buildCreatePromotionPayload, buildUpdatePromotionPayload, MAX_PROMOTION_AMOUNT, MAX_PROMOTION_CODE_LENGTH, MAX_PROMOTION_DESCRIPTION_LENGTH, MAX_PROMOTION_NAME_LENGTH, toDatetimeLocal, type PromotionFormState } from "../../promotionPayload";
import { isGlobalPromotion, promotionScope } from "../../promotionReportUtils";
import { inputClass, usePromotionFormat } from "./PromotionReportShared";

type ScopeMode = "System" | "GlobalCampaign" | "OwnerSpecific";
function initialForm(item: Promotion | null): PromotionFormState {
  return {
    code: item?.code ?? "", name: item?.name ?? "", description: item?.description ?? "",
    discountType: item?.discountType ?? "Fixed", discountValue: item ? String(item.discountValue) : "",
    maxDiscountAmount: item?.maxDiscountAmount != null ? String(item.maxDiscountAmount) : "",
    minOrderAmount: item?.minOrderAmount != null ? String(item.minOrderAmount) : "",
    vehicleType: item?.vehicleType ?? "All", whoBears: item?.whoBears ?? "System",
    ownerBearsPercent: item?.ownerBearsPercent != null ? String(item.ownerBearsPercent) : "",
    ownerId: item?.ownerId != null ? String(item.ownerId) : "", sendToAllOwners: item ? isGlobalPromotion(item) : false,
    startAt: toDatetimeLocal(item?.startAt), endAt: toDatetimeLocal(item?.endAt), maxUsageCount: String(item?.maxUsageCount ?? 100),
  };
}
function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return <div className="min-w-0"><label className="block space-y-2 text-xs font-medium text-text-secondary"><span>{label}</span>{children}</label>{hint && <p className="mt-2 text-xs font-normal leading-5 text-text-muted">{hint}</p>}</div>;
}

export default function PromotionFormDialog({ item, onClose, onSaved }: { item: Promotion | null; onClose: () => void; onSaved: () => void }) {
  const { t } = useTranslation("admin");
  const { t: w } = useTranslation("promotionAdmin");
  const { money } = usePromotionFormat();
  const [form, setForm] = useState(() => initialForm(item));
  const [scope, setScope] = useState<ScopeMode>(() => item ? promotionScope(item) === "OwnerSpecific" ? "OwnerSpecific" : isGlobalPromotion(item) ? "GlobalCampaign" : "System" : "System");
  const [owners, setOwners] = useState<PromotionOwnerOption[]>([]);
  const [ownersError, setOwnersError] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const saveLock = useRef(false);
  const policyLocked = !!item && item.usageCount > 0;
  const set = (key: keyof PromotionFormState, value: string | boolean) => setForm((f) => ({ ...f, [key]: value }));
  useEffect(() => {
    let active = true;
    getPromotionOwnerOptions().then((data) => { if (active) setOwners(data); }).catch(() => { if (active) setOwnersError(true); });
    return () => { active = false; };
  }, []);
  const options = (keys: string[], prefix: string) => keys.map((value) => ({ value, label: t(`${prefix}.${value}`) }));
  const whoBearOptions = scope === "GlobalCampaign" ? ["Owner", "Shared"] : ["System", "Owner", "Shared"];

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (saveLock.current) return;
    const dv = Number(form.discountValue);
    const quota = Number(form.maxUsageCount);
    const validation = !form.code.trim() || !form.name.trim() ? "codeNameRequired"
      : form.code.trim().length > MAX_PROMOTION_CODE_LENGTH ? "codeTooLong"
      : form.name.trim().length > MAX_PROMOTION_NAME_LENGTH ? "nameTooLong"
      : form.description.trim().length > MAX_PROMOTION_DESCRIPTION_LENGTH ? "descriptionTooLong" : "";
    if (validation) { setError(t(`promotions.validation.${validation}`, { max: validation === "codeTooLong" ? MAX_PROMOTION_CODE_LENGTH : validation === "nameTooLong" ? MAX_PROMOTION_NAME_LENGTH : MAX_PROMOTION_DESCRIPTION_LENGTH })); return; }
    if (!policyLocked) {
      if (!Number.isFinite(dv) || dv <= 0) { setError(t("promotions.validation.discountPositive")); return; }
      if (form.discountType === "Percentage" && dv > 100) { setError(t("promotions.validation.discountMaxPercent")); return; }
      if (form.discountType === "Fixed" && dv > MAX_PROMOTION_AMOUNT) { setError(t("promotions.validation.discountTooLarge", { max: money(MAX_PROMOTION_AMOUNT) })); return; }
      if (!Number.isInteger(quota) || quota < 1 || quota > 2147483647) { setError(t("promotions.validation.usageMin")); return; }
      if (!form.startAt || !Number.isFinite(Date.parse(form.startAt))) { setError(t("promotions.validation.startRequired")); return; }
      if (form.endAt && (!Number.isFinite(Date.parse(form.endAt)) || Date.parse(form.endAt) <= Date.parse(form.startAt))) { setError(w("endValidation")); return; }
      if (scope === "OwnerSpecific" && !form.ownerId) { setError(t("promotions.validation.ownerRequired")); return; }
      if (scope === "GlobalCampaign" && form.whoBears === "System") { setError(t("promotions.validation.globalWhoBears")); return; }
      if (form.whoBears === "Shared" && (!Number.isFinite(Number(form.ownerBearsPercent)) || Number(form.ownerBearsPercent) < 10 || Number(form.ownerBearsPercent) >= 100)) { setError(t("promotions.validation.ownerPercentRange")); return; }
      for (const [key, legacy, allowZero] of [["maxDiscountAmount", item?.maxDiscountAmount, false], ["minOrderAmount", item?.minOrderAmount, true]] as const) {
        const raw = form[key].trim();
        const value = Number(raw);
        if (raw && (!Number.isFinite(value) || value > MAX_PROMOTION_AMOUNT || (allowZero ? value < 0 : value <= 0 && legacy !== value))) { setError(w("amountValidation", { max: money(MAX_PROMOTION_AMOUNT) })); return; }
      }
    }
    saveLock.current = true; setSaving(true); setError("");
    try {
      if (item) await updatePromotion(item.id, policyLocked ? { name: form.name.trim(), description: form.description.trim() } : buildUpdatePromotionPayload(form));
      else await createPromotion(buildCreatePromotionPayload(form));
      onSaved();
    } catch (err) { setError(getApiErrorMessage(err, t(item ? "promotions.updateFailed" : "promotions.createFailed"))); }
    finally { saveLock.current = false; setSaving(false); }
  }

  return <Modal isOpen onClose={() => { if (!saving) onClose(); }} className="!max-w-4xl" title={t(item ? "promotions.editTitle" : "promotions.createTitle")}><form onSubmit={save} className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_260px]">
    <div className="space-y-6"><section className="space-y-4"><h3 className="font-semibold text-text-primary">{w("formInformation")}</h3><div className="grid gap-4 sm:grid-cols-2"><Field label={`${t("promotions.fieldName")} *`}><input className={inputClass} value={form.name} maxLength={MAX_PROMOTION_NAME_LENGTH} onChange={(e) => set("name", e.target.value)} required /></Field><Field label={`${t("promotions.fieldCode")} *`}><input className={`${inputClass} uppercase disabled:opacity-50`} value={form.code} maxLength={MAX_PROMOTION_CODE_LENGTH} disabled={!!item} onChange={(e) => set("code", e.target.value.toUpperCase())} required /></Field></div><Field label={t("promotions.fieldDescription")}><textarea className={`${inputClass} !h-auto py-3`} rows={3} value={form.description} maxLength={MAX_PROMOTION_DESCRIPTION_LENGTH} onChange={(e) => set("description", e.target.value)} /></Field></section>
    {policyLocked && <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-6 text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">{w("policyLockHint")}</p>}
    <fieldset disabled={policyLocked || saving} className="space-y-6 disabled:opacity-60"><section className="space-y-4 border-t border-ui-border pt-5"><h3 className="font-semibold text-text-primary">{w("formFunding")}</h3><Field label={`${t("promotions.fieldScope")} *`} hint={item ? t("promotions.scopeLockedHint") : undefined}><FormDropdown value={scope} disabled={!!item} options={[{ value: "System", label: t("promotions.scopeOptions.system") }, { value: "GlobalCampaign", label: t("promotions.scopeOptions.globalCampaign") }, { value: "OwnerSpecific", label: t("promotions.scopeOptions.ownerSpecific") }]} onChange={(value) => { const next = value as ScopeMode; setScope(next); setForm((f) => ({ ...f, sendToAllOwners: next === "GlobalCampaign", ownerId: "", whoBears: next === "System" ? "System" : next === "GlobalCampaign" && f.whoBears === "System" ? "Owner" : f.whoBears, ownerBearsPercent: "" })); }} /></Field>
    {scope === "System" ? <p className="text-xs leading-6 text-text-muted">{t("promotions.systemScopeHint")}</p> : <Field label={`${t("promotions.fieldWhoBears")} *`}><FormDropdown value={form.whoBears} options={options(whoBearOptions, "promotions.whoBears")} onChange={(value) => { set("whoBears", value); set("ownerBearsPercent", ""); }} /></Field>}
    {scope === "GlobalCampaign" && <p className="rounded-lg bg-brand-50 p-3 text-xs leading-6 text-brand-800 dark:bg-brand-950/30 dark:text-brand-200">{t("promotions.globalScopeHint")}</p>}
    {scope === "OwnerSpecific" && <Field label={`${t("promotions.fieldOwner")} *`} hint={ownersError ? t("promotions.ownersLoadError") : t("promotions.ownerHint")}><FormDropdown value={form.ownerId} disabled={!!item} options={owners.map((owner) => ({ value: String(owner.id), label: `${owner.fullName}${owner.phone ? ` · ${owner.phone}` : ""}` }))} placeholder={t("promotions.ownerPlaceholder")} onChange={(value) => set("ownerId", value)} /></Field>}
    {form.whoBears === "Shared" && <Field label={`${t("promotions.ownerPercent")} *`} hint={t("promotions.ownerPercentHint", { rest: form.ownerBearsPercent ? 100 - Number(form.ownerBearsPercent) : "—" })}><input type="number" min={10} max={99.99} step="any" className={inputClass} value={form.ownerBearsPercent} onChange={(e) => set("ownerBearsPercent", e.target.value)} required /></Field>}</section>
    <section className="space-y-4 border-t border-ui-border pt-5"><h3 className="font-semibold text-text-primary">{w("formOffer")}</h3><div className="grid gap-4 sm:grid-cols-2"><Field label={`${t("promotions.fieldDiscountType")} *`}><FormDropdown value={form.discountType} options={options(["Fixed", "Percentage"], "promotions.discountTypes")} onChange={(value) => set("discountType", value)} /></Field><Field label={`${t("promotions.fieldDiscountValue")} ${form.discountType === "Percentage" ? "(%)" : "(VND)"} *`}><input type="number" min="0.01" max={form.discountType === "Percentage" ? 100 : MAX_PROMOTION_AMOUNT} step="any" className={inputClass} value={form.discountValue} onChange={(e) => set("discountValue", e.target.value)} required /></Field><Field label={t("promotions.maxDiscount")}><input type="number" min={0} max={MAX_PROMOTION_AMOUNT} className={inputClass} value={form.maxDiscountAmount} placeholder={t("promotions.optionalPlaceholder")} onChange={(e) => set("maxDiscountAmount", e.target.value)} /></Field><Field label={t("promotions.minOrder")}><input type="number" min={0} max={MAX_PROMOTION_AMOUNT} className={inputClass} value={form.minOrderAmount} placeholder={t("promotions.optionalPlaceholder")} onChange={(e) => set("minOrderAmount", e.target.value)} /></Field></div></section>
    <section className="space-y-4 border-t border-ui-border pt-5"><h3 className="font-semibold text-text-primary">{w("formConditions")}</h3><div className="grid gap-4 sm:grid-cols-2"><Field label={t("promotions.fieldVehicleType")}><FormDropdown value={form.vehicleType} options={["All", "Motorbike", "Car"].map((value) => ({ value, label: w(`vehicle.${value}`) }))} onChange={(value) => set("vehicleType", value)} /></Field><Field label={`${t("promotions.maxUsage")} *`}><input type="number" min={1} step={1} className={inputClass} value={form.maxUsageCount} onChange={(e) => set("maxUsageCount", e.target.value)} required /></Field><Field label={`${t("promotions.startAt")} *`}><input type="datetime-local" className={inputClass} value={form.startAt} onChange={(e) => set("startAt", e.target.value)} required /></Field><Field label={t("promotions.endAt")} hint={t("promotions.endAtHint")}><input type="datetime-local" className={inputClass} value={form.endAt} onChange={(e) => set("endAt", e.target.value)} /></Field></div></section></fieldset>
    </div><aside className="sticky top-0 rounded-2xl border border-brand-200 bg-brand-50/40 p-5 dark:border-brand-800 dark:bg-brand-950/20"><p className="text-[10px] font-bold uppercase tracking-widest text-brand-700 dark:text-brand-300">{w("preview")}</p><h3 className="mt-4 break-words font-semibold text-text-primary">{form.name || w("previewName")}</h3><div className="my-5 rounded-xl border border-dashed border-brand-300 bg-surface-card px-3 py-5 text-center"><strong className="break-words text-3xl font-bold text-brand-700 dark:text-brand-300">{form.discountType === "Fixed" ? money(Number(form.discountValue) || 0) : `${form.discountValue || 0}%`}</strong><p className="mt-3 text-[11px] leading-6 text-text-muted">{form.maxDiscountAmount ? w("capValue", { value: money(Number(form.maxDiscountAmount)) }) : w("unlimited")} · {w("minimumValue", { value: money(Number(form.minOrderAmount) || 0) })}</p><p className="mt-4 break-all border-t border-dashed border-brand-200 pt-4 font-mono text-xs font-semibold text-brand-700 dark:text-brand-300">{form.code || "MOVEVN"}</p></div><p className="text-xs leading-6 text-text-secondary">{w(`funding.${form.whoBears}`)}{form.whoBears === "Shared" ? ` · ${w("funding.Owner")} ${form.ownerBearsPercent || "—"}%` : ""}</p><p className="mt-4 text-xs leading-6 text-text-muted">{w("previewApprovalHint")}</p></aside>
    <footer className="col-span-full flex flex-wrap items-center justify-between gap-3 border-t border-ui-border pt-4">{error && <p role="alert" className="w-full text-sm text-rose-600 dark:text-rose-300">{error}</p>}<span className="text-xs text-text-muted">{w("requiredFields")}</span><div className="flex gap-2"><Button type="button" variant="secondary" disabled={saving} onClick={onClose}>{t("ui.cancel")}</Button><Button type="submit" isLoading={saving}>{t(item ? "promotions.save" : "promotions.create")}</Button></div></footer>
  </form></Modal>;
}
