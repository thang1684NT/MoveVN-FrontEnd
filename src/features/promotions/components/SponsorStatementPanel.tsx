import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import SectionPanel from "@/components/dashboard/SectionPanel";
import i18n from "@/i18n";
import { getFormatLocale } from "@/i18n/formatLocale";
import { collectFeeReceivable, getFeeReceivable, getSponsorStatement, waiveFeeReceivable } from "../services/promotionService";
import type { BookingSponsorStatement, FeeReceivable, SponsorObligationLine } from "../types";

function newIdempotencyKey(prefix: string) {
  const rand = typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${prefix}_${rand}`;
}

function formatCurrency(n: number) {
  return new Intl.NumberFormat(getFormatLocale()).format(n) + "đ";
}

function sponsorTypeLabel(type: string) {
  switch (type) {
    case "Owner":
      return i18n.t("sponsorStatement.sponsorType.owner", { ns: "promo" });
    case "System":
      return i18n.t("sponsorStatement.sponsorType.system", { ns: "promo" });
    case "Shared":
      return i18n.t("sponsorStatement.sponsorType.shared", { ns: "promo" });
    default:
      return type;
  }
}

const obligationStatusKeys: Record<string, string> = {
  Pending: "sponsorStatement.obligationStatus.pending",
  Eligible: "sponsorStatement.obligationStatus.eligible",
  Paid: "sponsorStatement.obligationStatus.paid",
  Cancelled: "sponsorStatement.obligationStatus.cancelled",
  OnHold: "sponsorStatement.obligationStatus.onHold",
  RecoveryPending: "sponsorStatement.obligationStatus.recoveryPending",
};

const escrowStatusKeys: Record<string, string> = {
  None: "sponsorStatement.escrowStatus.none",
  Held: "sponsorStatement.escrowStatus.held",
  Released: "sponsorStatement.escrowStatus.released",
  Refunded: "sponsorStatement.escrowStatus.refunded",
  Forfeited: "sponsorStatement.escrowStatus.forfeited",
  PartiallyForfeited: "sponsorStatement.escrowStatus.partiallyForfeited",
};

const payoutStatusKeys: Record<string, string> = {
  Released: "sponsorStatement.payoutStatus.released",
  RefundedOrCancelled: "sponsorStatement.payoutStatus.refundedOrCancelled",
  Held: "sponsorStatement.payoutStatus.held",
};

const feeReceivableStatusKeys: Record<string, string> = {
  Pending: "sponsorStatement.feeStatus.pending",
  PartiallyPaid: "sponsorStatement.feeStatus.partiallyPaid",
  Paid: "sponsorStatement.feeStatus.paid",
  Waived: "sponsorStatement.feeStatus.waived",
  Cancelled: "sponsorStatement.feeStatus.cancelled",
};

const methodKeys: Record<string, string> = {
  Manual: "sponsorStatement.method.manual",
  BankTransfer: "sponsorStatement.method.bankTransfer",
  Cash: "sponsorStatement.method.cash",
  PayOS: "sponsorStatement.method.payOS",
  Wallet: "sponsorStatement.method.wallet",
};

function statusLabel(keys: Record<string, string>, status: string) {
  const key = keys[status];
  return key ? i18n.t(key, { ns: "promo" }) : status;
}

function obligationStatusLabel(status: string) {
  return statusLabel(obligationStatusKeys, status);
}

function escrowStatusLabel(status: string | null) {
  if (!status) return i18n.t("sponsorStatement.escrowStatus.none", { ns: "promo" });
  return statusLabel(escrowStatusKeys, status);
}

function payoutStatusLabel(status: string) {
  return statusLabel(payoutStatusKeys, status);
}

function feeReceivableStatusLabel(status: string | null) {
  if (!status) return "—";
  return statusLabel(feeReceivableStatusKeys, status);
}

function methodLabel(method: string) {
  return statusLabel(methodKeys, method);
}

function Pillar({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-ui-border bg-surface-base/60 p-4">
      <p className="text-caption font-bold uppercase tracking-wider text-text-muted">{title}</p>
      <div className="mt-2 space-y-1.5 text-sm text-text-primary">{children}</div>
    </div>
  );
}

function Line({ label, value, tone = "default" }: { label: string; value: ReactNode; tone?: "default" | "muted" | "accent" }) {
  const valueClass = tone === "accent" ? "font-semibold text-emerald-700" : tone === "muted" ? "font-medium text-text-muted" : "font-semibold text-text-primary";
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-text-muted">{label}</span>
      <span className={valueClass}>{value}</span>
    </div>
  );
}

function ObligationRow({ line }: { line: SponsorObligationLine }) {
  const { t } = useTranslation("promo");
  return (
    <div className="rounded-md border border-ui-border bg-surface-card p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-text-secondary">
          {sponsorTypeLabel(line.sponsorType)} · #{line.promotionId}
        </span>
        <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-caption font-semibold text-text-secondary">
          {obligationStatusLabel(line.status)}
        </span>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
        <span className="text-text-muted">{t("sponsorStatement.obligationRow.recordedObligation")}</span>
        <span className="text-right font-semibold text-text-primary">{formatCurrency(line.obligatedAmount)}</span>
        <span className="text-text-muted">{t("sponsorStatement.obligationRow.eligible")}</span>
        <span className="text-right font-medium text-text-secondary">{formatCurrency(line.eligibleAmount)}</span>
        <span className="text-text-muted">{t("sponsorStatement.obligationRow.paidPerObligation")}</span>
        <span className="text-right font-medium text-text-secondary">{formatCurrency(line.paidAmount)}</span>
        {line.cancelledAmount > 0 && (
          <>
            <span className="text-text-muted">{t("sponsorStatement.obligationRow.cancelled")}</span>
            <span className="text-right font-medium text-text-secondary">{formatCurrency(line.cancelledAmount)}</span>
          </>
        )}
      </div>
    </div>
  );
}

function FeeReceivableActions({
  bookingId,
  outstanding,
  onDone,
}: {
  bookingId: number;
  outstanding: number;
  onDone: () => void;
}) {
  const [amount, setAmount] = useState<string>(String(outstanding));
  const [method, setMethod] = useState("Manual");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [waiveConfirm, setWaiveConfirm] = useState(false);
  const [waiveReason, setWaiveReason] = useState("");
  const [waiving, setWaiving] = useState(false);

  const { t } = useTranslation("promo");

  async function handleCollect() {
    const value = Number(amount);
    if (submitting) return;
    if (!value || value <= 0) {
      setError(t("sponsorStatement.feeActions.amountError"));
      return;
    }
    setSubmitting(true);
    setError(null);
    setMessage(null);
    try {
      const res = await collectFeeReceivable(bookingId, {
        amount: value,
        method,
        note: note.trim() || undefined,
        idempotencyKey: newIdempotencyKey("collect"),
      });
      setMessage(
        res.applied
          ? t("sponsorStatement.feeActions.collectedMessage", {
              collected: formatCurrency(value),
              remaining: formatCurrency(res.outstanding),
            })
          : t("sponsorStatement.feeActions.notRecordedMessage", {
              reason: res.reason ?? t("sponsorStatement.feeActions.invalidReason"),
            }),
      );
      setNote("");
      onDone();
    } catch {
      setError(t("sponsorStatement.feeActions.collectFailed"));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleWaive() {
    if (waiving) return;
    if (!waiveReason.trim()) {
      setError(t("sponsorStatement.feeActions.waiveReasonRequired"));
      return;
    }
    setWaiving(true);
    setError(null);
    setMessage(null);
    try {
      const res = await waiveFeeReceivable(bookingId, { reason: waiveReason.trim() });
      setMessage(t("sponsorStatement.feeActions.waivedMessage", { remaining: formatCurrency(res.outstanding) }));
      setWaiveConfirm(false);
      setWaiveReason("");
      onDone();
    } catch {
      setError(t("sponsorStatement.feeActions.waiveFailed"));
    } finally {
      setWaiving(false);
    }
  }

  return (
    <div className="mt-3 space-y-2 border-t border-ui-border pt-3">
      {message && <p className="text-xs font-medium text-emerald-700">{message}</p>}
      {error && <p className="text-xs font-medium text-red-600">{error}</p>}

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <div>
          <label className="block text-caption font-medium text-text-muted">{t("sponsorStatement.feeActions.amountLabel")}</label>
          <input
            type="number"
            min={1}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            disabled={submitting}
            className="mt-1 h-9 w-full rounded-md border border-ui-border-strong px-2 text-sm outline-none focus:border-brand-500"
          />
        </div>
        <div>
          <label className="block text-caption font-medium text-text-muted">{t("sponsorStatement.feeActions.methodLabel")}</label>
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value)}
            disabled={submitting}
            className="mt-1 h-9 w-full rounded-md border border-ui-border-strong px-2 text-sm outline-none focus:border-brand-500"
          >
            <option value="Manual">{methodLabel("Manual")}</option>
            <option value="BankTransfer">{methodLabel("BankTransfer")}</option>
            <option value="Cash">{methodLabel("Cash")}</option>
          </select>
        </div>
        <div>
          <label className="block text-caption font-medium text-text-muted">{t("sponsorStatement.feeActions.noteLabel")}</label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            disabled={submitting}
            placeholder={t("sponsorStatement.feeActions.notePlaceholder")}
            className="mt-1 h-9 w-full rounded-md border border-ui-border-strong px-2 text-sm outline-none focus:border-brand-500"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void handleCollect()} isLoading={submitting} disabled={submitting || waiving}>
          {t("sponsorStatement.feeActions.collectCta")}
        </Button>
        {!waiveConfirm ? (
          <Button variant="secondary" onClick={() => setWaiveConfirm(true)} disabled={submitting || waiving}>
            {t("sponsorStatement.feeActions.waiveCta")}
          </Button>
        ) : null}
      </div>

      {waiveConfirm && (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-3">
          <p className="text-xs font-medium text-amber-800">
            {t("sponsorStatement.feeActions.waiveConfirmText", { amount: formatCurrency(outstanding) })}
          </p>
          <input
            type="text"
            value={waiveReason}
            onChange={(e) => setWaiveReason(e.target.value)}
            disabled={waiving}
            placeholder={t("sponsorStatement.feeActions.waiveReasonPlaceholder")}
            className="mt-2 h-9 w-full rounded-md border border-amber-300 px-2 text-sm outline-none focus:border-amber-500"
          />
          <div className="mt-2 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setWaiveConfirm(false)} disabled={waiving}>
              {t("sponsorStatement.feeActions.cancel")}
            </Button>
            <Button onClick={() => void handleWaive()} isLoading={waiving} disabled={waiving}>
              {t("sponsorStatement.feeActions.confirmWaive")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function SponsorStatementPanel({ bookingId }: { bookingId: number }) {
  const { t } = useTranslation("promo");
  const [statement, setStatement] = useState<BookingSponsorStatement | null>(null);
  const [receivable, setReceivable] = useState<FeeReceivable | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(false);
    Promise.allSettled([getSponsorStatement(bookingId), getFeeReceivable(bookingId)])
      .then(([statementRes, receivableRes]) => {
        if (!alive) return;
        if (statementRes.status === "fulfilled") {
          setStatement(statementRes.value);
        } else {
          setStatement(null);
          setError(true);
        }
        setReceivable(receivableRes.status === "fulfilled" ? receivableRes.value : null);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [bookingId, reloadKey]);

  const hasVoucher = (statement?.attributedDiscount ?? 0) > 0 || (statement?.obligations.length ?? 0) > 0;

  const voucherLabels = (statement?.obligations ?? [])
    .filter((o) => o.discountAmount > 0)
    .map((o) => t("sponsorStatement.voucherLabel", { code: o.promotionCode ?? `#${o.promotionId}`, sponsor: sponsorTypeLabel(o.sponsorType) }));

  return (
    <SectionPanel
      title={t("sponsorStatement.title")}
      description={t("sponsorStatement.description")}
    >
      {loading ? (
        <div className="flex h-24 items-center justify-center">
          <LoadingSpinner />
        </div>
      ) : error ? (
        <p className="text-sm text-text-muted">{t("sponsorStatement.loadError")}</p>
      ) : !statement || !hasVoucher ? (
        <p className="text-sm text-text-muted">{t("sponsorStatement.noVoucher")}</p>
      ) : (
        <div className="space-y-4">
          <Pillar title={t("sponsorStatement.pillars.allocation")}>
            <Line
              label={t("sponsorStatement.totalVoucherDiscount")}
              value={
                <span className="inline-flex items-center gap-2">
                  {formatCurrency(statement.attributedDiscount)}
                  {statement.voucherCancelled && (
                    <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-caption font-semibold text-text-secondary">
                      {t("sponsorStatement.cancelledBadge")}
                    </span>
                  )}
                </span>
              }
            />
            {voucherLabels.length > 0 && (
              <p className="text-caption font-medium text-text-muted">{voucherLabels.join(" · ")}</p>
            )}
            <Line label={t("sponsorStatement.ownerShare")} value={formatCurrency(statement.attributedOwnerShare)} tone="muted" />
            <Line label={t("sponsorStatement.systemShare")} value={formatCurrency(statement.attributedSystemShare)} tone="muted" />
            {statement.voucherCancelled && (
              <p className="text-caption leading-relaxed text-text-muted">
                {t("sponsorStatement.budgetReleased")}
              </p>
            )}
          </Pillar>

          <Pillar title={t("sponsorStatement.pillars.obligations")}>
            {statement.obligations.length === 0 ? (
              <p className="text-sm text-text-muted">{t("sponsorStatement.noObligations")}</p>
            ) : (
              <div className="space-y-2">
                {statement.obligations.map((line) => (
                  <ObligationRow key={line.id} line={line} />
                ))}
                <p className="pt-1 text-caption leading-relaxed text-text-muted">
                  {t("sponsorStatement.obligationsNote")}
                </p>
              </div>
            )}
          </Pillar>

          <Pillar title={t("sponsorStatement.pillars.verifiedCollected")}>
            <Line label={t("sponsorStatement.verifiedDeposit")} value={formatCurrency(statement.verifiedCollected)} tone="accent" />
            <p className="text-caption leading-relaxed text-text-muted">{t("sponsorStatement.verifiedDepositNote")}</p>
          </Pillar>

          <Pillar title={t("sponsorStatement.pillars.sponsorPaid")}>
            {statement.sponsorPaid == null || statement.sponsorPaidStatus !== "Tracked" ? (
              <p className="font-medium text-amber-700">{t("sponsorStatement.noSponsorPaidData")}</p>
            ) : (
              <Line label={t("sponsorStatement.sponsorPaidActual")} value={formatCurrency(statement.sponsorPaid)} tone="accent" />
            )}
          </Pillar>

          <Pillar title={t("sponsorStatement.pillars.feeDue")}>
            {statement.feeReceivableDue > 0 ? (
              <>
                <Line label={t("sponsorStatement.feeReceivable")} value={formatCurrency(statement.feeReceivableDue)} />
                <Line label={t("sponsorStatement.feeCollected")} value={formatCurrency(statement.feeReceivableCollected)} tone="muted" />
                {statement.feeReceivableWaived > 0 && (
                  <Line label={t("sponsorStatement.feeWaived")} value={formatCurrency(statement.feeReceivableWaived)} tone="muted" />
                )}
                <Line label={t("sponsorStatement.feeOutstanding")} value={formatCurrency(statement.feeReceivableOutstanding)} tone="accent" />
                <p className="text-caption leading-relaxed text-text-muted">
                  {t("sponsorStatement.feeStatusNote", { status: feeReceivableStatusLabel(statement.feeReceivableStatus) })}
                </p>

                {receivable && receivable.payments.length > 0 && (
                  <div className="mt-2 rounded-md border border-ui-border bg-surface-card p-2">
                    <p className="text-caption font-semibold uppercase tracking-wide text-text-muted">{t("sponsorStatement.paymentHistory")}</p>
                    <ul className="mt-1 space-y-1 text-xs text-text-secondary">
                      {receivable.payments.map((p) => (
                        <li key={p.id} className="flex items-center justify-between gap-2">
                          <span>{new Date(p.createdAt).toLocaleString("vi-VN")} · {methodLabel(p.method)}</span>
                          <span className="font-semibold text-text-primary">{formatCurrency(p.amount)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {statement.feeReceivableOutstanding > 0 && (
                  <FeeReceivableActions
                    bookingId={bookingId}
                    outstanding={statement.feeReceivableOutstanding}
                    onDone={() => setReloadKey((k) => k + 1)}
                  />
                )}
              </>
            ) : (
              <p className="text-sm text-text-muted">{t("sponsorStatement.noFeeDue")}</p>
            )}
          </Pillar>

          <Pillar title={t("sponsorStatement.pillars.feesAndPayout")}>
            <Line label={t("sponsorStatement.platformFeeDue")} value={formatCurrency(statement.platformFeeDue)} />
            <Line label={t("sponsorStatement.platformFeeCollected")} value={formatCurrency(statement.platformFeeCollected)} tone="muted" />
            <Line
              label={t("sponsorStatement.escrowAmount")}
              value={`${formatCurrency(statement.escrowAmount)} · ${escrowStatusLabel(statement.escrowStatus)}`}
              tone="muted"
            />
            <Line label={t("sponsorStatement.payout")} value={payoutStatusLabel(statement.payoutStatus)} tone="muted" />
          </Pillar>
        </div>
      )}
    </SectionPanel>
  );
}
