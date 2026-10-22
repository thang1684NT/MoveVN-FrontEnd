import { useEffect, useState } from "react";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import { getSponsorBudget } from "../services/promotionService";
import type { SponsorBudgetSnapshot } from "../types";

function formatCurrency(n: number) {
  return new Intl.NumberFormat("vi-VN").format(n) + "đ";
}

function Metric({ label, value, tone = "default" }: { label: string; value: string; tone?: "default" | "muted" | "accent" }) {
  const valueClass =
    tone === "accent" ? "text-emerald-700" : tone === "muted" ? "text-slate-500" : "text-slate-900";
  return (
    <div className="rounded-md border border-slate-200 bg-white p-3">
      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{label}</p>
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
    <section className="rounded-md border border-slate-200 bg-slate-50">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Ngân sách tài trợ voucher</h2>
          <p className="text-xs text-slate-500">Kỳ hiện tại · tổng / đã cam kết / đã chi / còn lại.</p>
        </div>
        {snapshot && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`rounded-full px-2 py-0.5 font-semibold ${
                snapshot.featureEnabled ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"
              }`}
            >
              SYSTEM/SHARED: {snapshot.featureEnabled ? "BẬT" : "TẮT"}
            </span>
            <span className="rounded-full bg-slate-200 px-2 py-0.5 font-semibold text-slate-600">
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
          <p className="text-sm text-slate-500">Không tải được ngân sách (kiểm tra quyền Admin).</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Metric
              label="Tổng ngân sách"
              value={snapshot.budgetTotal > 0 ? formatCurrency(snapshot.budgetTotal) : "Không giới hạn"}
            />
            <Metric label="Đã cam kết" value={formatCurrency(snapshot.budgetCommitted)} tone="muted" />
            <Metric label="Đã chi" value={formatCurrency(snapshot.budgetSpent)} tone="muted" />
            <Metric
              label="Còn lại"
              value={snapshot.budgetTotal > 0 ? formatCurrency(snapshot.budgetRemaining) : "—"}
              tone="accent"
            />
            <p className="col-span-2 text-[11px] leading-relaxed text-slate-500 lg:col-span-4">
              Kỳ {snapshot.budgetPeriodDays} ngày, bắt đầu {new Date(snapshot.periodStart).toLocaleDateString("vi-VN")}.
              Trần mỗi voucher: {snapshot.maxPerVoucher > 0 ? formatCurrency(snapshot.maxPerVoucher) : "Không giới hạn"}.
              "Đã cam kết" gồm giữ chỗ và đã chi; ngân sách được giữ nguyên khi đã giải ngân, chỉ giải phóng khi hủy trước tất toán.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
