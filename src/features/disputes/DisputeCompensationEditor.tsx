import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Scale } from "lucide-react";
import { getFormatLocale } from "@/i18n/formatLocale";
import type { CompensationDirection, DisputeListItem } from "./types";
import { compensationAllocation, validResponsibilityPercent } from "./compensationAllocation";
import DisputeSelect from "./DisputeSelect";

type Draft = {
  compensationDirection: CompensationDirection;
  compensationAmount: string;
  customerResponsibilityPercent: string;
  ownerResponsibilityPercent: string;
};

export function CompensationShares({ total, customerPercent, ownerPercent }: { total: number; customerPercent: number; ownerPercent: number }) {
  const { t } = useTranslation("disputes");
  const allocation = compensationAllocation(total, customerPercent);
  if (!allocation) return null;
  const money = (value: number) => `${value.toLocaleString(getFormatLocale())}đ`;
  return <div className="space-y-2.5" aria-live="polite">
    <div className="flex h-2 w-full overflow-hidden rounded-full border border-ui-border bg-surface-subtle">
      <div className="bg-primary transition-all" style={{ width: `${Math.min(100, Math.max(0, customerPercent))}%` }} />
      <div className="bg-emerald-500 transition-all" style={{ width: `${Math.min(100, Math.max(0, ownerPercent))}%` }} />
    </div>
    <div className="dispute-allocation-shares">
      <div><p>{t("allocation.customerShare", { percent: customerPercent })}</p><p className="text-brand-700 dark:text-brand-300">{money(allocation.customerAmount)}</p></div>
      <div><p>{t("allocation.ownerShare", { percent: ownerPercent })}</p><p className="text-emerald-700 dark:text-emerald-400">{money(allocation.ownerAmount)}</p></div>
    </div>
  </div>;
}

export function DisputeCompensationSummary({ dispute }: { dispute: DisputeListItem }) {
  const { t } = useTranslation("disputes");
  if (dispute.compensationTotalAmount == null || dispute.customerResponsibilityPercent == null || dispute.ownerResponsibilityPercent == null) return null;
  return <div className="space-y-3 py-2">{dispute.customerResponsibilityPercent > 0 && dispute.ownerResponsibilityPercent > 0 && <p className="text-sm font-bold text-primary">{t("allocation.bothParties")}</p>}<p className="text-sm font-bold text-text-primary">{t("allocation.total")}: <span className="tabular-nums">{dispute.compensationTotalAmount.toLocaleString(getFormatLocale())}đ</span></p><CompensationShares total={dispute.compensationTotalAmount} customerPercent={dispute.customerResponsibilityPercent} ownerPercent={dispute.ownerResponsibilityPercent} /></div>;
}

export default function DisputeCompensationEditor({ value, onChange, errors }: {
  value: Draft;
  onChange: (patch: Partial<Draft>) => void;
  errors: Record<string, string>;
}) {
  const { t } = useTranslation("disputes");
  const id = useId();
  const enabled = value.compensationDirection !== "NoCompensation";
  const shared = enabled && Number(value.customerResponsibilityPercent) > 0 && Number(value.ownerResponsibilityPercent) > 0;
  const responsibility = !enabled ? "NoCompensation" : shared ? "BothParties" : Number(value.ownerResponsibilityPercent) === 100 ? "OwnerRefundsCustomer" : "CustomerPaysOwner";
  const inputClass = "mt-1 h-11 w-full rounded-lg border border-ui-border-strong bg-surface-card px-3 text-sm tabular-nums text-text-primary outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100 disabled:bg-surface-base disabled:text-text-muted";
  function percentChanged(side: "customer" | "owner", percent: string) {
    const counterpart = validResponsibilityPercent(percent) ? String(Math.round((100 - Number(percent)) * 100) / 100) : "";
    const customer = side === "customer" ? percent : counterpart;
    const owner = side === "owner" ? percent : counterpart;
    onChange({ customerResponsibilityPercent: customer, ownerResponsibilityPercent: owner,
      ...(validResponsibilityPercent(customer) && Number(customer) > 0 && validResponsibilityPercent(owner) ? { compensationDirection: "CustomerPaysOwner" as const }
        : validResponsibilityPercent(owner) && Number(owner) === 100 ? { compensationDirection: "OwnerRefundsCustomer" as const } : {}) });
  }
  const allocation = enabled && value.compensationAmount.trim() && validResponsibilityPercent(value.customerResponsibilityPercent)
    && validResponsibilityPercent(value.ownerResponsibilityPercent) ? compensationAllocation(Number(value.compensationAmount), Number(value.customerResponsibilityPercent)) : null;
  const a11y = (field: string) => ({ "aria-invalid": errors[field] ? true as const : undefined, "aria-describedby": errors[field] ? `${id}-${field}-error` : undefined });
  const error = (field: string) => errors[field] ? <p id={`${id}-${field}-error`} className="mt-1 text-sm text-rose-700 dark:text-rose-300">{t(errors[field])}</p> : null;

  return <section className="dispute-allocation space-y-4" aria-label={t("allocation.title")}>
    <div><h4 className="flex items-center gap-2 text-sm font-semibold text-text-primary"><Scale className="h-4 w-4 text-brand-600" />{t("allocation.title")}</h4><p className="mt-1 text-xs leading-relaxed text-text-muted">{t("allocation.hint")}</p></div>
    <DisputeSelect label={t("detail.compensationDirectionAria")} value={responsibility} options={[
      { value: "NoCompensation", label: t("compensationDirection.NoCompensation") },
      { value: "CustomerPaysOwner", label: t("allocation.customerOnly"), description: t("allocation.customerOnlyHint") },
      { value: "OwnerRefundsCustomer", label: t("allocation.ownerOnly"), description: t("allocation.ownerOnlyHint") },
      { value: "BothParties", label: t("allocation.bothParties"), description: t("allocation.bothPartiesHint") },
    ]} onChange={mode => {
      if (mode === responsibility) return;
      const both = mode === "BothParties";
      const direction = both ? "CustomerPaysOwner" : mode as CompensationDirection;
      onChange({ compensationDirection: direction, ...(mode === "NoCompensation" ? { compensationAmount: "" } : {}),
        customerResponsibilityPercent: both ? "50" : mode === "OwnerRefundsCustomer" ? "0" : "100",
        ownerResponsibilityPercent: both ? "50" : mode === "OwnerRefundsCustomer" ? "100" : "0" });
    }} />
    <fieldset disabled={!enabled} className="min-w-0 space-y-4 disabled:opacity-50">
      <label className="block text-sm font-medium text-text-secondary">{t("allocation.total")}
        <input {...a11y("compensationAmount")} aria-label={t("detail.compensationAmountAria")} type="number" min="0" max="1000000000000" step="1" inputMode="numeric" className={inputClass} value={value.compensationAmount} onChange={event => onChange({ compensationAmount: event.target.value })} />
        {error("compensationAmount")}
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-sm font-medium text-text-secondary">{t("allocation.customerPercent")}
          <input {...a11y("responsibilityPercent")} type="number" inputMode="decimal" min="0" max="100" step="0.01" className={inputClass} value={value.customerResponsibilityPercent} onChange={event => percentChanged("customer", event.target.value)} />
        </label>
        <label className="block text-sm font-medium text-text-secondary">{t("allocation.ownerPercent")}
          <input {...a11y("responsibilityPercent")} type="number" inputMode="decimal" min="0" max="100" step="0.01" className={inputClass} value={value.ownerResponsibilityPercent} onChange={event => percentChanged("owner", event.target.value)} />
        </label>
      </div>
      {error("responsibilityPercent")}
      <p className="text-xs text-text-muted">{t("allocation.sumHint")}</p>
    </fieldset>
    {allocation && <>
      <CompensationShares total={Number(value.compensationAmount)} customerPercent={Number(value.customerResponsibilityPercent)} ownerPercent={Number(value.ownerResponsibilityPercent)} />
      <p className="dispute-allocation-transfer">{t(value.compensationDirection === "CustomerPaysOwner" ? "allocation.customerTransfers" : "allocation.ownerTransfers", {
        amount: `${(value.compensationDirection === "CustomerPaysOwner" ? allocation.customerAmount : allocation.ownerAmount).toLocaleString(getFormatLocale())}đ`,
      })}</p>
    </>}
  </section>;
}
