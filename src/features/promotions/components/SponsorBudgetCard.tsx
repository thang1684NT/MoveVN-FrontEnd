import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import { getFormatLocale } from "@/i18n/formatLocale";
import { getSponsorBudget } from "../services/promotionService";
import type { SponsorBudgetSnapshot } from "../types";

function formatCurrency(n: number) {
  return new Intl.NumberFormat(getFormatLocale()).format(n) + "đ";
}

function Metric({ label, value, tone = "default" }: { label: string; value: string; tone?: "default" | "muted" | "accent" }) {
  const valueClass =
    tone === "accent" ? "text-emerald-700" : tone === "muted" ? "text-text-muted" : "text-text-primary";
  return (
    <div className="min-w-0 rounded-xl border border-ui-border bg-surface-card p-3 sm:p-4">
      <p className="text-xs font-medium leading-5 text-text-muted">{label}</p>
      <p className={`mt-2 break-words text-base font-semibold leading-7 tabular-nums sm:text-lg ${valueClass}`}>{value}</p>
    </div>
  );
}

// Admin card: platform-sponsored voucher budget for the current period.
export default function SponsorBudgetCard({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation("promo");
  const [snapshot, setSnapshot] = useState<SponsorBudgetSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(false);
    getSponsorBudget()
      .then((data) => {
        if (alive) setSnapshot(data);
      })
      .catch(() => {
        if (alive) setError(true);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <section className="min-w-0 rounded-2xl border border-ui-border bg-surface-card" aria-labelledby="sponsor-budget-title">
      <div className={`flex gap-3 border-b border-ui-border px-5 py-4 ${compact ? "flex-col items-start" : "flex-wrap items-center justify-between"}`}>
        <div>
          <h2 id="sponsor-budget-title" className="text-sm font-semibold leading-6 text-text-primary">{t("sponsorBudget.title")}</h2>
          <p className="mt-1 text-xs leading-5 text-text-muted">{t("sponsorBudget.description")}</p>
        </div>
        {snapshot && (
           <div className="flex max-w-full flex-wrap items-center gap-2 text-[11px] leading-5">
            <span
               className={`rounded-md px-2 py-1 font-medium ${
                snapshot.featureEnabled ? "bg-emerald-100 text-emerald-700" : "bg-surface-subtle text-text-secondary"
              }`}
            >
              {t("sponsorBudget.featureFlag", {
                state: snapshot.featureEnabled ? t("sponsorBudget.on") : t("sponsorBudget.off"),
              })}
            </span>
             <span className="rounded-md bg-surface-subtle px-2 py-1 font-medium text-text-secondary">
              {t("sponsorBudget.obligationFlag", {
                state: snapshot.recordObligationEnabled ? t("sponsorBudget.on") : t("sponsorBudget.off"),
              })}
            </span>
          </div>
        )}
      </div>

       <div className="p-4 sm:p-5">
        {loading ? (
          <div className="flex h-16 items-center justify-center">
            <LoadingSpinner variant="inline" className="h-5 w-5" />
          </div>
        ) : error || !snapshot ? (
          <p className="text-sm text-text-muted">{t("sponsorBudget.loadError")}</p>
        ) : (
           <div className={`grid min-w-0 grid-cols-2 gap-3 ${compact ? "" : "lg:grid-cols-4"}`}>
            <Metric
              label={t("sponsorBudget.budgetTotal")}
              value={snapshot.budgetTotal > 0 ? formatCurrency(snapshot.budgetTotal) : t("sponsorBudget.notConfigured")}
            />
            <Metric label={t("sponsorBudget.committed")} value={formatCurrency(snapshot.budgetCommitted)} tone="muted" />
            <Metric label={t("sponsorBudget.spent")} value={formatCurrency(snapshot.budgetSpent)} tone="muted" />
            <Metric
              label={t("sponsorBudget.remaining")}
              value={snapshot.budgetTotal > 0 ? formatCurrency(snapshot.budgetRemaining) : t("sponsorBudget.notConfigured")}
              tone="accent"
            />
            {snapshot.featureEnabled && (snapshot.budgetTotal <= 0 || snapshot.maxPerVoucher <= 0) ? (
               <p className="col-span-full rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs font-medium leading-6 text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-300">
                {t("sponsorBudget.invalidConfig")}
              </p>
            ) : null}
             <p className="col-span-full mt-1 border-t border-ui-border pt-4 text-xs leading-6 text-text-muted">
              {t("sponsorBudget.periodSummary", {
                days: snapshot.budgetPeriodDays,
                date: new Date(snapshot.periodStart).toLocaleDateString(getFormatLocale()),
                cap: snapshot.maxPerVoucher > 0 ? formatCurrency(snapshot.maxPerVoucher) : t("sponsorBudget.notConfigured"),
              })}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
