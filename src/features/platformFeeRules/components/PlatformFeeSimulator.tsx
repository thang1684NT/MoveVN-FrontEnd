import { Calculator } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import FormDropdown from "@/components/common/FormDropdown";
import Modal from "@/components/common/Modal";
import type { PlatformFeeRuleResponse } from "../types";
import { formatFeeRange, formatFeeValue, formatShortDate } from "../format";
import PlatformFeePreview from "./PlatformFeePreview";

type PlatformFeeSimulatorProps = {
  rules: PlatformFeeRuleResponse[];
  onClose: () => void;
};

/** Read-only fee calculator. Picks an existing rule and applies it to a sample order. */
export default function PlatformFeeSimulator({ rules, onClose }: PlatformFeeSimulatorProps) {
  const { t } = useTranslation("finance");
  const [ruleId, setRuleId] = useState(() => String(rules[0]?.id ?? ""));
  const rule = rules.find((item) => String(item.id) === ruleId) ?? rules[0] ?? null;
  const options = rules.map((item) => ({
    value: String(item.id),
    label: `${item.name} — ${formatFeeValue(item) ?? t("rules.notSet")}`,
  }));

  return (
    <Modal isOpen onClose={onClose} title={t("rules.simulateTitle")} className="max-w-xl">
      <p className="text-sm leading-6 text-text-muted">{t("rules.simulateDesc")}</p>

      {rules.length === 0 ? (
        <p className="mt-4 rounded-lg border border-ui-border bg-surface-base px-3 py-3 text-sm text-text-muted">{t("rules.simulateEmpty")}</p>
      ) : (
        <>
          <div className="mt-4">
            <label className="block text-sm font-medium text-text-secondary">{t("rules.simulateRule")}</label>
            <FormDropdown value={ruleId} onChange={setRuleId} options={options} />
          </div>

          {rule && (
            <div className="mt-3 rounded-lg border border-ui-border bg-surface-base p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-text-primary">
                  <Calculator className="h-4 w-4 text-brand-600 dark:text-brand-300" />
                  {rule.name}
                </span>
                <span className="text-sm font-semibold tabular-nums text-brand-700 dark:text-brand-300">{formatFeeValue(rule)}</span>
              </div>
              <p className="mt-1 text-xs text-text-secondary">{formatFeeRange(t, rule)}</p>
              <p className="mt-0.5 text-[11px] text-text-muted">
                {t("rules.preview.validity", {
                  from: rule.startAt ? formatShortDate(rule.startAt) : t("rules.preview.validityUnlimited"),
                  to: rule.endAt ? formatShortDate(rule.endAt) : t("rules.preview.validityUnlimited"),
                })}
                {" · "}
                {t("rules.priorityShort", { value: rule.priority })}
              </p>
            </div>
          )}

          {rule && (
            <PlatformFeePreview
              className="mt-4"
              feeType={rule.feeType}
              feeValue={rule.feeValue}
              minFee={rule.minFee}
              maxFee={rule.maxFee}
            />
          )}
        </>
      )}
    </Modal>
  );
}
