import { useEffect, useState } from "react";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import { getSponsorBudget } from "../services/promotionService";
import type { SponsorBudgetSnapshot } from "../types";

function formatCurrency(n: number) {
  return new Intl.NumberFormat("vi-VN").format(n) + "đ";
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
          <h2 className="text-sm font-semibold text-text-primary">Ngân sách tài trợ voucher</h2>
          <p className="text-xs text-text-muted">Kỳ hiện tại · tổng / đã cam kết / đã chi / còn lại.</p>
        </div>
        {snapshot && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`rounded-full px-2 py-0.5 font-semibold ${
                snapshot.featureEnabled ? "bg-emerald-100 text-emerald-700" : "bg-surface-subtle text-text-secondary"
              }`}
            >
              SYSTEM/SHARED: {snapshot.featureEnabled ? "BẬT" : "TẮT"}
            </span>
            <span className="rounded-full bg-surface-subtle px-2 py-0.5 font-semibold text-text-secondary">
              Ghi nghĩa vụ: {snapshot.recordObligationEnabled ? "BẬT" : "TẮT"}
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
          <p className="text-sm text-text-muted">Không tải được ngân sách (kiểm tra quyền Admin).</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Metric
              label="Tổng ngân sách"
              value={snapshot.budgetTotal > 0 ? formatCurrency(snapshot.budgetTotal) : "Chưa cấu hình"}
            />
            <Metric label="Đã cam kết" value={formatCurrency(snapshot.budgetCommitted)} tone="muted" />
            <Metric label="Đã chi" value={formatCurrency(snapshot.budgetSpent)} tone="muted" />
            <Metric
              label="Còn lại"
              value={snapshot.budgetTotal > 0 ? formatCurrency(snapshot.budgetRemaining) : "Chưa cấu hình"}
              tone="accent"
            />
            {snapshot.featureEnabled && (snapshot.budgetTotal <= 0 || snapshot.maxPerVoucher <= 0) ? (
              <p className="col-span-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-caption font-medium leading-relaxed text-amber-800 lg:col-span-4 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-300">
                Cấu hình tài trợ chưa hợp lệ: ngân sách mỗi kỳ và trần mỗi voucher đều phải lớn hơn 0. Voucher
                SYSTEM/SHARED sẽ bị từ chối cho đến khi Admin cập nhật đủ hai hạn mức. Giá trị 0 không phải là không
                giới hạn.
              </p>
            ) : null}
            <p className="col-span-2 text-caption leading-relaxed text-text-muted lg:col-span-4">
              Kỳ {snapshot.budgetPeriodDays} ngày, bắt đầu {new Date(snapshot.periodStart).toLocaleDateString("vi-VN")}.
              Trần mỗi voucher: {snapshot.maxPerVoucher > 0 ? formatCurrency(snapshot.maxPerVoucher) : "Chưa cấu hình"}.
              "Đã cam kết" gồm giữ chỗ và đã chi; ngân sách được giữ nguyên khi đã giải ngân, chỉ giải phóng khi hủy trước tất toán.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
