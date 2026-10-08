import { useCallback, useEffect, useState } from "react";
import { History, Search } from "lucide-react";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Alert from "@/components/common/Alert";
import Card from "@/components/ui/Card";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import { getAuditLogs, type AuditLogItem } from "@/features/admin/services/auditLogService";

const entityTabs = [
  { value: "", label: "Tất cả" },
  { value: "User", label: "Người dùng" },
  { value: "Contract", label: "Hợp đồng" },
  { value: "Booking", label: "Booking" },
  { value: "Wallet", label: "Ví" },
  { value: "WithdrawalRequest", label: "Rút tiền" },
];

const roleTones: Record<string, string> = {
  Admin: "bg-purple-100 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300",
  Staff: "bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300",
  Owner: "bg-brand-100 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300",
  Customer: "bg-cyan-100 text-cyan-700 dark:bg-cyan-950/40 dark:text-cyan-300",
  System: "bg-slate-200 text-slate-600 dark:bg-white/10 dark:text-gray-300",
};

function formatDateTime(value: string) {
  return new Date(value).toLocaleString("vi-VN");
}

function formatDetail(value?: string | null) {
  if (!value) return "-";
  try {
    const parsed: unknown = JSON.parse(value);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const text = Object.entries(parsed as Record<string, unknown>)
        .map(([key, val]) => `${key}: ${typeof val === "object" ? JSON.stringify(val) : String(val)}`)
        .join(" · ");
      return text.length > 120 ? `${text.slice(0, 120)}…` : text;
    }
  } catch {
    // Không phải JSON thì hiện nguyên văn.
  }
  return value.length > 120 ? `${value.slice(0, 120)}…` : value;
}

export default function AdminAuditLogPage() {
  const [items, setItems] = useState<AuditLogItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [entityType, setEntityType] = useState("");
  const [actionKeyword, setActionKeyword] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await getAuditLogs({
        entityType: entityType || undefined,
        action: actionKeyword.trim() || undefined,
        from: fromDate || undefined,
        to: toDate || undefined,
        page,
        pageSize,
      });
      setItems(res.items);
      setTotalCount(res.totalCount);
    } catch {
      setError("Không tải được nhật ký hoạt động.");
      setItems([]);
      setTotalCount(0);
    } finally {
      setIsLoading(false);
    }
  }, [entityType, actionKeyword, fromDate, toDate, page]);

  useEffect(() => { void load(); }, [load]);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  function applyFilters(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    void load();
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <DashboardHeader
        eyebrow="System audit"
        title="Nhật ký hoạt động"
        description="Theo dõi ai đã làm gì trên hệ thống: hợp đồng, booking, ví, rút tiền và hồ sơ người dùng."
      />

      <Card className="p-4">
        <div className="mb-4 flex flex-wrap gap-2 border-b border-slate-100 pb-3 dark:border-[#30283d]">
          {entityTabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => { setEntityType(tab.value); setPage(1); }}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-bold transition-colors ${
                entityType === tab.value
                  ? "bg-brand-600 text-white shadow-sm"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/10 dark:text-gray-300 dark:hover:bg-white/15"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <form onSubmit={applyFilters} className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-500">Hành động</label>
            <input
              value={actionKeyword}
              onChange={(e) => setActionKeyword(e.target.value)}
              placeholder="VD: Contract.Sign"
              className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-brand-500 dark:border-ui-border dark:bg-surface-card dark:text-gray-100"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-500">Từ ngày</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-brand-500 dark:border-ui-border dark:bg-surface-card dark:text-gray-100"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-500">Đến ngày</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-brand-500 dark:border-ui-border dark:bg-surface-card dark:text-gray-100"
            />
          </div>
          <Button type="submit" variant="primary" size="sm" className="h-10">
            <Search className="h-4 w-4" />
            Lọc
          </Button>
        </form>
      </Card>

      {error && <Alert variant="error" title="Lỗi">{error}</Alert>}

      <Card className="overflow-hidden !p-0">
        {isLoading ? (
          <div className="flex min-h-[280px] items-center justify-center">
            <LoadingSpinner />
          </div>
        ) : items.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500 dark:text-gray-400">Chưa có bản ghi nào phù hợp bộ lọc.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm dark:text-gray-200">
              <thead className="bg-slate-50 text-xs font-bold uppercase tracking-[0.12em] text-slate-500 dark:bg-surface-elevated dark:text-gray-300">
                <tr>
                  <th className="px-5 py-4">Thời gian</th>
                  <th className="px-5 py-4">Người thực hiện</th>
                  <th className="px-5 py-4">Hành động</th>
                  <th className="px-5 py-4">Đối tượng</th>
                  <th className="px-5 py-4">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#30283d]">
                {items.map((item) => (
                  <tr key={item.id} className="transition hover:bg-slate-50/70 dark:hover:bg-white/[0.04]">
                    <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-gray-300">{formatDateTime(item.createdAt)}</td>
                    <td className="px-5 py-4">
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${roleTones[item.actorRole ?? ""] ?? roleTones.System}`}>
                        {item.actorRole ?? "Hệ thống"}
                      </span>
                      {item.actorId != null && (
                        <span className="ml-2 text-xs text-slate-500">#{item.actorId}</span>
                      )}
                    </td>
                    <td className="px-5 py-4 font-semibold text-slate-900 dark:text-gray-100">{item.action}</td>
                    <td className="px-5 py-4 text-slate-600 dark:text-gray-300">
                      {item.entityType}{item.entityId != null ? ` #${item.entityId}` : ""}
                    </td>
                    <td className="max-w-xs px-5 py-4 text-xs text-slate-500 dark:text-gray-400">
                      <p className="truncate" title={item.newValue ?? item.oldValue ?? undefined}>{formatDetail(item.newValue ?? item.oldValue)}</p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!isLoading && totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-sm dark:border-[#30283d]">
            <span className="text-slate-500">Trang {page}/{totalPages} · {totalCount} bản ghi</span>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                Trước
              </Button>
              <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                Sau
              </Button>
            </div>
          </div>
        )}
      </Card>

      <p className="flex items-center gap-1.5 text-xs text-slate-400">
        <History className="h-3.5 w-3.5" />
        Nhật ký chi tiết từng hợp đồng / yêu cầu rút tiền xem trực tiếp tại trang chi tiết của chúng.
      </p>
    </div>
  );
}
