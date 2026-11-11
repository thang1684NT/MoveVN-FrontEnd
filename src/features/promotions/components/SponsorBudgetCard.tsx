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
    <div className="rounded-md border border-ui-border bg-surface-card p-3">
      <p className="text-caption font-medium uppercase tracking-wide text-text-muted">{label}</p>
      <p className={`mt-1 text-lg font-semibold tabular-nums ${valueClass}`}>{value}</p>
    </div>
  );
}

// Admin card: platform-sponsored voucher budget for the current period.
export default function SponsorBudgetCard() {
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
    <section className="rounded-md border border-ui-border bg-surface-base">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ui-border px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-text-primary">{t("sponsorBudget.title")}</h2>
          <p className="text-xs text-text-muted">{t("sponsorBudget.description")}</p>
        </div>
        {snapshot && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`rounded-full px-2 py-0.5 font-semibold ${
                snapshot.featureEnabled ? "bg-emerald-100 text-emerald-700" : "bg-surface-subtle text-text-secondary"
              }`}
            >
              {t("sponsorBudget.featureFlag", {
                state: snapshot.featureEnabled ? t("sponsorBudget.on") : t("sponsorBudget.off"),
              })}
            </span>
            <span className="rounded-full bg-surface-subtle px-2 py-0.5 font-semibold text-text-secondary">
              {t("sponsorBudget.obligationFlag", {
                state: snapshot.recordObligationEnabled ? t("sponsorBudget.on") : t("sponsorBudget.off"),
              })}
            </span>
          </div>
        )}
      </div>

      <div className="p-4">
        {loading ? (
          <div className="flex h-16 items-center justify-center">
            <LoadingSpinner className="h-5 w-5" />
          </div>
        ) : error || !snapshot ? (
          <p className="text-sm text-text-muted">{t("sponsorBudget.loadError")}</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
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
              <p className="col-span-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-caption font-medium leading-relaxed text-amber-800 lg:col-span-4 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-300">
                {t("sponsorBudget.invalidConfig")}
              </p>
            ) : null}
            <p className="col-span-2 text-caption leading-relaxed text-text-muted lg:col-span-4">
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
