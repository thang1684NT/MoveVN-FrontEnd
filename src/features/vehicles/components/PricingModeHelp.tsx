import { HelpCircle } from "lucide-react";
import { useTranslation } from "react-i18next";

export default function PricingModeHelp() {
  const { t } = useTranslation("owner");
  return (
    <span className="group relative inline-flex">
      <button
        type="button"
        aria-label={t("vehicles.form.pricingHelp.aria")}
        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-text-muted transition hover:text-brand-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-300"
      >
        <HelpCircle className="h-4 w-4" />
      </button>
      <span className="pointer-events-none absolute left-1/2 top-7 z-50 hidden w-80 -translate-x-1/2 rounded-lg border border-ui-border bg-surface-card p-3 text-left text-xs font-normal leading-5 text-text-secondary shadow-xl group-hover:block group-focus-within:block">
        <span className="block font-semibold text-text-primary">{t("vehicles.form.pricingHelp.fixedTitle")}</span>
        <span className="block">{t("vehicles.form.pricingHelp.fixedText")}</span>
        <span className="mt-2 block font-semibold text-text-primary">{t("vehicles.form.pricingHelp.autoTitle")}</span>
        <span className="block">{t("vehicles.form.pricingHelp.autoText")}</span>
      </span>
    </span>
  );
}
