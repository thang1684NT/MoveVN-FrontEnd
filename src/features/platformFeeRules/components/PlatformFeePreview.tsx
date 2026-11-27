import { Sparkles } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { calculatePlatformFee } from "../feeMath";
import { formatMoney } from "../format";
import { cn } from "@/utils/cn";

type PlatformFeePreviewProps = {
  feeType: string;
  feeValue: number;
  minFee: number | null;
  maxFee: number | null;
  initialAmount?: number;
  className?: string;
};

/**
 * Live "what will this rule charge?" card. It never persists anything; the same
 * formula is shared with the simulator.
 */
export default function PlatformFeePreview({
  feeType,
  feeValue,
  minFee,
  maxFee,
  initialAmount = 4_200_000,
  className,
}: PlatformFeePreviewProps) {
  const { t } = useTranslation("finance");
  const [amountInput, setAmountInput] = useState(String(initialAmount));
  const amount = Math.max(Number(amountInput) || 0, 0);
  const fee = calculatePlatformFee({ feeType, feeValue, minFee, maxFee }, amount);
  const ratio = amount > 0 ? Math.min((fee.total / amount) * 100, 100) : 0;

  const clampCopy =
    fee.clamp === "min" ? t("rules.preview.clampMin") : fee.clamp === "max" ? t("rules.preview.clampMax") : t("rules.preview.clampNone");

  const note =
    amount <= 0
      ? t("rules.preview.noteEmpty")
      : fee.clamp === "min"
        ? t("rules.preview.noteMin", { raw: formatMoney(fee.raw), total: formatMoney(fee.total) })
        : fee.clamp === "max"
          ? t("rules.preview.noteMax", { raw: formatMoney(fee.raw), total: formatMoney(fee.total) })
          : t("rules.preview.note", { total: formatMoney(fee.total), amount: formatMoney(amount) });

  return (
    <aside className={cn("rounded-xl border border-ui-border bg-surface-base p-4", className)} aria-label={t("rules.preview.title")}>
      <div className="flex items-center gap-2 text-xs font-semibold text-text-primary">
        <Sparkles className="h-3.5 w-3.5 text-brand-600 dark:text-brand-300" />
        {t("rules.preview.title")}
      </div>

      <div className="mt-3 rounded-lg border border-brand-100 bg-brand-50 px-3 py-2.5 dark:border-brand-500/25 dark:bg-brand-500/10">
        <p className="text-[11px] font-medium text-brand-700 dark:text-brand-200">{t("rules.preview.feeOnOrder")}</p>
        <p className="mt-0.5 text-2xl font-bold leading-none tabular-nums text-brand-800 dark:text-brand-100">{formatMoney(fee.total)}</p>
      </div>

      <label htmlFor="fee-preview-amount" className="mt-3 block text-xs font-medium text-text-secondary">
        {t("rules.preview.amount")}
      </label>
      <input
        id="fee-preview-amount"
        type="number"
        min={0}
        step={100000}
        value={amountInput}
        onChange={(event) => setAmountInput(event.target.value)}
        className="mt-1 h-9 w-full rounded-md border border-ui-border-strong bg-surface-card px-2.5 text-sm tabular-nums text-text-primary outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
      />

      <dl className="mt-3 space-y-1.5 text-xs">
        <div className="flex items-center justify-between gap-3">
          <dt className="text-text-secondary">
            {feeType === "Percentage" ? t("rules.preview.formula", { value: `${feeValue}%` }) : t("rules.preview.formulaFixed")}
          </dt>
          <dd className="font-medium tabular-nums text-text-primary">{formatMoney(fee.raw)}</dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-text-secondary">{t("rules.preview.clamp")}</dt>
          <dd className={cn("font-medium", fee.clamp ? "text-amber-700 dark:text-amber-300" : "text-text-muted")}>{clampCopy}</dd>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-ui-border pt-1.5">
          <dt className="font-medium text-text-secondary">{t("rules.preview.ownerShare")}</dt>
          <dd className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">{formatMoney(fee.ownerShare)}</dd>
        </div>
      </dl>

      <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-ui-border" aria-hidden="true">
        <span className="bg-brand-500" style={{ width: `${ratio}%` }} />
        <span className="bg-emerald-400/60" style={{ width: `${100 - ratio}%` }} />
      </div>
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] text-text-muted">
        <span className="inline-flex items-center gap-1"><i className="h-1.5 w-1.5 rounded-full bg-brand-500" />{t("rules.preview.platformFee")}</span>
        <span className="inline-flex items-center gap-1"><i className="h-1.5 w-1.5 rounded-full bg-emerald-400/70" />{t("rules.preview.ownerShare")}</span>
      </div>

      <p className="mt-3 text-[11px] leading-4 text-text-muted">{note}</p>
    </aside>
  );
}
