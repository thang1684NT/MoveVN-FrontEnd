import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import SectionPanel from "@/components/dashboard/SectionPanel";
import { collectFeeReceivable, getFeeReceivable, getSponsorStatement, waiveFeeReceivable } from "../services/promotionService";
import type { BookingSponsorStatement, FeeReceivable, SponsorObligationLine } from "../types";

function newIdempotencyKey(prefix: string) {
  const rand = typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${prefix}_${rand}`;
}

function formatCurrency(n: number) {
  return new Intl.NumberFormat("vi-VN").format(n) + "đ";
}

function sponsorTypeLabel(type: string) {
  switch (type) {
    case "Owner":
      return "Chủ xe tài trợ";
    case "System":
      return "MoveVN tài trợ";
    case "Shared":
      return "Đồng tài trợ";
    default:
      return type;
  }
}

const obligationStatusLabels: Record<string, string> = {
  Pending: "Chờ ghi nhận",
  Eligible: "Đủ điều kiện",
  Paid: "Đã chi",
  Cancelled: "Đã hủy",
  OnHold: "Tạm giữ",
  RecoveryPending: "Chờ thu hồi",
};

const escrowStatusLabels: Record<string, string> = {
  None: "Chưa giữ",
  Held: "Đang giữ",
  Released: "Đã giải ngân",
  Refunded: "Đã hoàn tiền",
  Forfeited: "Đã khấu trừ",
  PartiallyForfeited: "Khấu trừ một phần",
};

const payoutStatusLabels: Record<string, string> = {
  Released: "Đã giải ngân",
  RefundedOrCancelled: "Đã hoàn/hủy",
  Held: "Đang giữ",
};

const feeReceivableStatusLabels: Record<string, string> = {
  Pending: "Chờ thu",
  PartiallyPaid: "Thu một phần",
  Paid: "Đã thu đủ",
  Waived: "Đã miễn",
  Cancelled: "Đã hủy",
};

const methodLabels: Record<string, string> = {
  Manual: "Thủ công",
  BankTransfer: "Chuyển khoản",
  Cash: "Tiền mặt",
  PayOS: "Cổng PayOS",
  Wallet: "Ví MoveVN",
};

function escrowStatusLabel(status: string | null) {
  if (!status) return "Chưa giữ";
  return escrowStatusLabels[status] ?? status;
}

function payoutStatusLabel(status: string) {
  return payoutStatusLabels[status] ?? status;
}

function feeReceivableStatusLabel(status: string | null) {
  if (!status) return "—";
  return feeReceivableStatusLabels[status] ?? status;
}

function methodLabel(method: string) {
  return methodLabels[method] ?? method;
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
  return (
    <div className="rounded-md border border-ui-border bg-surface-card p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-text-secondary">
          {sponsorTypeLabel(line.sponsorType)} · #{line.promotionId}
        </span>
        <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-caption font-semibold text-text-secondary">
          {obligationStatusLabels[line.status] ?? line.status}
        </span>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
        <span className="text-text-muted">Nghĩa vụ ghi nhận</span>
        <span className="text-right font-semibold text-text-primary">{formatCurrency(line.obligatedAmount)}</span>
        <span className="text-text-muted">Đủ điều kiện</span>
        <span className="text-right font-medium text-text-secondary">{formatCurrency(line.eligibleAmount)}</span>
        <span className="text-text-muted">Đã chi (theo nghĩa vụ)</span>
        <span className="text-right font-medium text-text-secondary">{formatCurrency(line.paidAmount)}</span>
        {line.cancelledAmount > 0 && (
          <>
            <span className="text-text-muted">Đã hủy</span>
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

  async function handleCollect() {
    const value = Number(amount);
    if (submitting) return;
    if (!value || value <= 0) {
      setError("Số tiền thu phải lớn hơn 0.");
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
          ? `Đã thu ${formatCurrency(value)}. Còn thiếu ${formatCurrency(res.outstanding)}.`
          : `Không ghi nhận: ${res.reason ?? "không hợp lệ"}.`,
      );
      setNote("");
      onDone();
    } catch {
      setError("Thu công nợ thất bại. Vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleWaive() {
    if (waiving) return;
    if (!waiveReason.trim()) {
      setError("Vui lòng nhập lý do miễn công nợ.");
      return;
    }
    setWaiving(true);
    setError(null);
    setMessage(null);
    try {
      const res = await waiveFeeReceivable(bookingId, { reason: waiveReason.trim() });
      setMessage(`Đã miễn công nợ. Còn thiếu ${formatCurrency(res.outstanding)}.`);
      setWaiveConfirm(false);
      setWaiveReason("");
      onDone();
    } catch {
      setError("Miễn công nợ thất bại. Vui lòng thử lại.");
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
          <label className="block text-caption font-medium text-text-muted">Số tiền thu (đ)</label>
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
          <label className="block text-caption font-medium text-text-muted">Phương thức</label>
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value)}
            disabled={submitting}
            className="mt-1 h-9 w-full rounded-md border border-ui-border-strong px-2 text-sm outline-none focus:border-brand-500"
          >
            <option value="Manual">Thủ công</option>
            <option value="BankTransfer">Chuyển khoản</option>
            <option value="Cash">Tiền mặt</option>
          </select>
        </div>
        <div>
          <label className="block text-caption font-medium text-text-muted">Ghi chú</label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            disabled={submitting}
            placeholder="Không bắt buộc"
            className="mt-1 h-9 w-full rounded-md border border-ui-border-strong px-2 text-sm outline-none focus:border-brand-500"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void handleCollect()} isLoading={submitting} disabled={submitting || waiving}>
          Thu công nợ
        </Button>
        {!waiveConfirm ? (
          <Button variant="secondary" onClick={() => setWaiveConfirm(true)} disabled={submitting || waiving}>
            Miễn công nợ
          </Button>
        ) : null}
      </div>

      {waiveConfirm && (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-3">
          <p className="text-xs font-medium text-amber-800">
            Xác nhận miễn toàn bộ khoản phí sàn còn thiếu {formatCurrency(outstanding)}? Hành động này sẽ được ghi audit.
          </p>
          <input
            type="text"
            value={waiveReason}
            onChange={(e) => setWaiveReason(e.target.value)}
            disabled={waiving}
            placeholder="Lý do miễn (bắt buộc)"
            className="mt-2 h-9 w-full rounded-md border border-amber-300 px-2 text-sm outline-none focus:border-amber-500"
          />
          <div className="mt-2 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setWaiveConfirm(false)} disabled={waiving}>
              Hủy
            </Button>
            <Button onClick={() => void handleWaive()} isLoading={waiving} disabled={waiving}>
              Xác nhận miễn
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function SponsorStatementPanel({ bookingId }: { bookingId: number }) {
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
    .map((o) => `Voucher ${o.promotionCode ?? `#${o.promotionId}`} · ${sponsorTypeLabel(o.sponsorType)}`);

  return (
    <SectionPanel
      title="Đối soát tài trợ voucher"
      description="Bảng chỉ đọc cho Admin. Nghĩa vụ tài trợ là cam kết kế toán, không phải tiền đã chi."
    >
      {loading ? (
        <div className="flex h-24 items-center justify-center">
          <LoadingSpinner />
        </div>
      ) : error ? (
        <p className="text-sm text-text-muted">Không tải được dữ liệu đối soát (kiểm tra quyền Admin).</p>
      ) : !statement || !hasVoucher ? (
        <p className="text-sm text-text-muted">Booking này không áp dụng voucher tài trợ.</p>
      ) : (
        <div className="space-y-4">
          <Pillar title="1. Phân bổ giá trị voucher">
            <Line
              label="Tổng giảm giá voucher"
              value={
                <span className="inline-flex items-center gap-2">
                  {formatCurrency(statement.attributedDiscount)}
                  {statement.voucherCancelled && (
                    <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-caption font-semibold text-text-secondary">
                      Đã hủy
                    </span>
                  )}
                </span>
              }
            />
            {voucherLabels.length > 0 && (
              <p className="text-caption font-medium text-text-muted">{voucherLabels.join(" · ")}</p>
            )}
            <Line label="Phần chủ xe chịu" value={formatCurrency(statement.attributedOwnerShare)} tone="muted" />
            <Line label="Phần MoveVN chịu" value={formatCurrency(statement.attributedSystemShare)} tone="muted" />
            {statement.voucherCancelled && (
              <p className="text-caption leading-relaxed text-text-muted">
                Ngân sách đã được giải phóng; không phát sinh thanh toán.
              </p>
            )}
          </Pillar>

          <Pillar title="2. Nghĩa vụ tài trợ">
            {statement.obligations.length === 0 ? (
              <p className="text-sm text-text-muted">Chưa ghi nhận nghĩa vụ tài trợ cho booking này.</p>
            ) : (
              <div className="space-y-2">
                {statement.obligations.map((line) => (
                  <ObligationRow key={line.id} line={line} />
                ))}
                <p className="pt-1 text-caption leading-relaxed text-text-muted">
                  Đây là cam kết kế toán, không phải biên nhận tiền mặt và không phải khoản đã được trích trước.
                </p>
              </div>
            )}
          </Pillar>

          <Pillar title="3. Tiền thực thu đã xác minh">
            <Line label="Cọc đã xác minh qua cổng" value={formatCurrency(statement.verifiedCollected)} tone="accent" />
            <p className="text-caption leading-relaxed text-text-muted">Chỉ tính giao dịch cọc đã xác nhận; đã trừ khoản hoàn tiền.</p>
          </Pillar>

          <Pillar title="4. Tài trợ đã thực chi">
            {statement.sponsorPaid == null || statement.sponsorPaidStatus !== "Tracked" ? (
              <p className="font-medium text-amber-700">Chưa có dữ liệu thực chi.</p>
            ) : (
              <Line label="Đã thực chi" value={formatCurrency(statement.sponsorPaid)} tone="accent" />
            )}
          </Pillar>

          <Pillar title="5. Khoản phí sàn còn thiếu">
            {statement.feeReceivableDue > 0 ? (
              <>
                <Line label="Phải thu" value={formatCurrency(statement.feeReceivableDue)} />
                <Line label="Đã thu" value={formatCurrency(statement.feeReceivableCollected)} tone="muted" />
                {statement.feeReceivableWaived > 0 && (
                  <Line label="Được miễn" value={formatCurrency(statement.feeReceivableWaived)} tone="muted" />
                )}
                <Line label="Còn thiếu" value={formatCurrency(statement.feeReceivableOutstanding)} tone="accent" />
                <p className="text-caption leading-relaxed text-text-muted">
                  Trạng thái: {feeReceivableStatusLabel(statement.feeReceivableStatus)}. Giải ngân bị giữ đến khi tất toán khoản này.
                </p>

                {receivable && receivable.payments.length > 0 && (
                  <div className="mt-2 rounded-md border border-ui-border bg-surface-card p-2">
                    <p className="text-caption font-semibold uppercase tracking-wide text-text-muted">Lịch sử thu</p>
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
              <p className="text-sm text-text-muted">Không phát sinh khoản phí sàn còn thiếu.</p>
            )}
          </Pillar>

          <Pillar title="6. Phí sàn, tiền giữ hộ & giải ngân">
            <Line label="Phí sàn phải thu" value={formatCurrency(statement.platformFeeDue)} />
            <Line label="Phí sàn đã thu" value={formatCurrency(statement.platformFeeCollected)} tone="muted" />
            <Line
              label="Tiền giữ hộ"
              value={`${formatCurrency(statement.escrowAmount)} · ${escrowStatusLabel(statement.escrowStatus)}`}
              tone="muted"
            />
            <Line label="Giải ngân" value={payoutStatusLabel(statement.payoutStatus)} tone="muted" />
          </Pillar>
        </div>
      )}
    </SectionPanel>
  );
}
