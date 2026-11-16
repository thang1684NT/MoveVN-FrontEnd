import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { AlertTriangle, ArrowRight, CircleCheck, Landmark } from "lucide-react";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import SectionPanel from "@/components/dashboard/SectionPanel";
import Button from "@/components/common/Button";
import { getFormatLocale } from "@/i18n/formatLocale";
import { getFinanceDetails, type FinanceAlerts, type FinanceDetailsBatch, type FinanceEntry, type FinanceOverview } from "../services/financeService";
import { EscrowAging, statusTone } from "./FinanceWidgets";
import { HeldReleaseCountdown, useHeldBookingInfo } from "./HeldReleaseCountdown";

const money = (value: number) => `${new Intl.NumberFormat(getFormatLocale()).format(value)}đ`;

function ageDays(value: string) {
  return Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 86_400_000));
}

export default function FinanceEscrowTab({
  overview,
  alerts,
  range,
  basePath,
  held,
  loadingHeld,
}: {
  overview: FinanceOverview | null;
  alerts: FinanceAlerts | null;
  range: { from: string; to: string };
  basePath: string;
  held: FinanceDetailsBatch | null;
  loadingHeld: boolean;
}) {
  const { t } = useTranslation("finance");
  const [payouts, setPayouts] = useState<FinanceEntry[]>([]);
  const [payoutsLoading, setPayoutsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setPayoutsLoading(true);
    void getFinanceDetails({ kind: "payouts", from: range.from, to: range.to, page: 1, pageSize: 5 })
      .then((result) => { if (active) setPayouts(result.items); })
      .catch(() => { if (active) setPayouts([]); })
      .finally(() => { if (active) setPayoutsLoading(false); });
    return () => { active = false; };
  }, [range.from, range.to]);

  const checks = [
    {
      key: "wallet",
      ok: alerts?.platformWalletConfigured === true,
      title: t("escrowTab.checkPlatformWallet"),
      detail: alerts?.platformWalletConfigured ? t("escrowTab.checkPlatformWalletOk") : t("escrowTab.checkPlatformWalletBad"),
    },
    {
      key: "missing",
      ok: (alerts?.completedMissingCheckoutCount ?? 0) === 0,
      title: t("escrowTab.checkMissing"),
      detail: t("overview.alertMissingCheckoutTitle", { count: alerts?.completedMissingCheckoutCount ?? 0 }),
    },
    {
      key: "overdue",
      ok: (alerts?.inProgressOverdueCount ?? 0) === 0,
      title: t("escrowTab.checkOverdue"),
      detail: t("overview.alertOverdueTitle", { count: alerts?.inProgressOverdueCount ?? 0 }),
    },
    {
      key: "returning",
      ok: (alerts?.returningStuckCount ?? 0) === 0,
      title: t("escrowTab.checkReturning"),
      detail: t("overview.alertReturningTitle", { count: alerts?.returningStuckCount ?? 0 }),
    },
    {
      key: "fee",
      ok: (alerts?.pendingPlatformFeeCount ?? 0) === 0,
      title: t("escrowTab.checkFee"),
      detail: t("overview.alertPendingFeeTitle", { count: alerts?.pendingPlatformFeeCount ?? 0 }),
    },
  ];

  const heldRows = (held?.items ?? [])
    .slice()
    .sort((a, b) => new Date(a.occurredAt).getTime() - new Date(b.occurredAt).getTime())
    .slice(0, 20);
  const heldBookingInfo = useHeldBookingInfo(heldRows.map((entry) => entry.bookingId));

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { key: "held", label: t("escrowTab.held"), value: overview?.heldAmount ?? 0, meta: t("escrowTab.heldMeta", { count: overview?.heldCount ?? 0 }), tone: "text-amber-700 dark:text-amber-300" },
          { key: "pending", label: t("escrowTab.pending"), value: overview?.pendingWithdrawalAmount ?? 0, meta: t("escrowTab.pendingMeta", { count: overview?.pendingWithdrawalCount ?? 0 }), tone: "text-sky-700 dark:text-sky-300" },
          { key: "all", label: t("escrowTab.allHeld"), value: overview?.allHeldAmount ?? 0, meta: t("escrowTab.allHeldMeta"), tone: "text-brand-700 dark:text-brand-300" },
        ].map((card) => (
          <div key={card.key} className="rounded-xl border border-ui-border bg-surface-card p-4 shadow-xs dark:border-ui-border dark:bg-surface-elevated">
            <p className="text-xs font-semibold text-text-secondary">{card.label}</p>
            <p className={`mt-2 text-xl font-bold tabular-nums ${card.tone}`}>{money(card.value)}</p>
            <p className="mt-1 text-xs text-text-muted">{card.meta}</p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm leading-6 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/20 dark:text-amber-200">
        <p className="flex items-start gap-2">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t("overview.reconciliationManual")}</span>
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionPanel title={t("escrowTab.checklistTitle")} description={t("escrowTab.checklistDescription")}>
          <div className="divide-y divide-ui-border dark:divide-ui-border">
            {checks.map((check) => (
              <div key={check.key} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                <span
                  className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${
                    check.ok
                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                      : "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                  }`}
                >
                  {check.ok ? <CircleCheck className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-text-primary">{check.title}</p>
                  <p className="mt-0.5 text-xs text-text-muted">{check.detail}</p>
                </div>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${check.ok ? "bg-emerald-50 text-emerald-700 ring-emerald-600/15 dark:bg-emerald-500/10 dark:text-emerald-300" : "bg-amber-50 text-amber-700 ring-amber-600/15 dark:bg-amber-500/10 dark:text-amber-300"}`}>
                  {check.ok ? t("escrowTab.checkOk") : t("escrowTab.checkWarn")}
                </span>
              </div>
            ))}
          </div>
        </SectionPanel>

        <SectionPanel title={t("overview.agingTitle")} description={t("overview.agingDescription")}>
          {loadingHeld ? (
            <div className="flex min-h-40 items-center justify-center"><LoadingSpinner /></div>
          ) : (
            <EscrowAging entries={held?.items ?? []} truncated={held?.truncated} totalCount={held?.totalCount} />
          )}
        </SectionPanel>
      </div>

      <SectionPanel
        title={t("escrowTab.heldTitle")}
        description={t("escrowTab.heldDescription")}
        action={
          <Link to={`${basePath}/finance?tab=ledger&kind=held`}>
            <Button size="sm" variant="secondary">{t("escrowTab.heldViewAll")}<ArrowRight className="h-3.5 w-3.5" /></Button>
          </Link>
        }
      >
        {loadingHeld ? (
          <div className="flex min-h-40 items-center justify-center"><LoadingSpinner /></div>
        ) : heldRows.length === 0 ? (
          <p className="py-8 text-center text-sm text-text-muted">{t("escrowTab.heldEmpty")}</p>
        ) : (
          <div className="ops-table-scroll overflow-x-auto">
            <table className="ops-data-table w-full min-w-[1040px] text-left text-sm">
              <thead className="bg-surface-base text-xs font-bold uppercase tracking-[0.08em] text-text-muted dark:bg-surface-base/40 dark:text-text-secondary">
                <tr>
                  <th className="px-4 py-3">{t("escrowTab.heldBooking")}</th>
                  <th className="px-4 py-3">{t("escrowTab.heldCustomer")}</th>
                  <th className="px-4 py-3">{t("escrowTab.heldOwner")}</th>
                  <th className="px-4 py-3 text-right">{t("escrowTab.heldDeposit")}</th>
                  <th className="px-4 py-3 text-right">{t("escrowTab.heldAge")}</th>
                  <th className="px-4 py-3">{t("escrowTab.heldRelease")}</th>
                  <th className="px-4 py-3">{t("escrowTab.heldNote")}</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-ui-border dark:divide-ui-border">
                {heldRows.map((entry) => {
                  const days = ageDays(entry.occurredAt);
                  const chip = days > 30
                    ? "bg-rose-50 text-rose-700 ring-rose-600/15 dark:bg-rose-500/10 dark:text-rose-300"
                    : days > 14
                      ? "bg-orange-50 text-orange-700 ring-orange-600/15 dark:bg-orange-500/10 dark:text-orange-300"
                      : "bg-emerald-50 text-emerald-700 ring-emerald-600/15 dark:bg-emerald-500/10 dark:text-emerald-300";
                  return (
                    <tr key={entry.id} className="transition hover:bg-surface-base/50 dark:hover:bg-surface-card/[0.04]">
                      <td className="whitespace-nowrap px-4 py-3 font-semibold text-text-primary">
                        {entry.bookingId ? <Link to={`${basePath}/bookings/${entry.bookingId}`} className="hover:text-brand-700 hover:underline">{entry.bookingCode || `#${entry.bookingId}`}</Link> : `#${entry.id}`}
                      </td>
                      <td className="px-4 py-3">{entry.customerName || "—"}</td>
                      <td className="px-4 py-3">{entry.ownerName || "—"}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums">{money(entry.amount)}</td>
                      <td className="px-4 py-3 text-right">
                        <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${chip}`}>{t("escrowTab.ageDays", { count: days })}</span>
                      </td>
                      <td className="px-4 py-3">
                        <HeldReleaseCountdown info={entry.bookingId ? heldBookingInfo[entry.bookingId] : undefined} />
                      </td>
                      <td className="max-w-64 truncate px-4 py-3 text-xs text-text-muted" title={entry.note || undefined}>{entry.note || "—"}</td>
                      <td className="px-4 py-3 text-right">
                        {entry.bookingId ? <Link to={`${basePath}/bookings/${entry.bookingId}`} className="text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300">{t("escrowTab.heldAction")}</Link> : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </SectionPanel>

      <SectionPanel
        title={t("escrowTab.payoutsTitle")}
        description={t("escrowTab.payoutsDescription")}
        action={
          <Link to={`${basePath}/withdrawals`}>
            <Button size="sm" variant="secondary"><Landmark className="h-3.5 w-3.5" />{t("overview.openWithdrawals")}</Button>
          </Link>
        }
      >
        {payoutsLoading ? (
          <div className="flex min-h-32 items-center justify-center"><LoadingSpinner /></div>
        ) : payouts.length === 0 ? (
          <p className="py-8 text-center text-sm text-text-muted">{t("escrowTab.payoutsEmpty")}</p>
        ) : (
          <div className="ops-table-scroll overflow-x-auto">
            <table className="ops-data-table w-full min-w-[720px] text-left text-sm">
              <thead className="bg-surface-base text-xs font-bold uppercase tracking-[0.08em] text-text-muted dark:bg-surface-base/40 dark:text-text-secondary">
                <tr>
                  <th className="px-4 py-3">{t("escrowTab.payoutId")}</th>
                  <th className="px-4 py-3">{t("escrowTab.payoutOwner")}</th>
                  <th className="px-4 py-3 text-right">{t("escrowTab.payoutAmount")}</th>
                  <th className="px-4 py-3">{t("escrowTab.payoutChannel")}</th>
                  <th className="px-4 py-3">{t("escrowTab.payoutStatus")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ui-border dark:divide-ui-border">
                {payouts.map((entry) => (
                  <tr key={entry.id} className="transition hover:bg-surface-base/50 dark:hover:bg-surface-card/[0.04]">
                    <td className="whitespace-nowrap px-4 py-3 font-semibold text-text-primary">#{entry.withdrawalId ?? entry.id}</td>
                    <td className="px-4 py-3">{entry.ownerName || entry.userName || "—"}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums">{money(entry.amount)}</td>
                    <td className="px-4 py-3 text-xs text-text-muted">{t("escrowTab.manualChannel")}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${statusTone(entry.status)}`}>
                        {t(`withdrawals.statuses.${entry.status}`, { defaultValue: entry.status })}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionPanel>
    </div>
  );
}
