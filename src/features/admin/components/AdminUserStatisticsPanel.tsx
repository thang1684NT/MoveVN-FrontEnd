import { Activity, CalendarDays, CircleHelp, Maximize2, RefreshCw, UserPlus, UsersRound, Wifi } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import Modal from "@/components/common/Modal";
import { getAdminUserStatistics } from "@/features/admin/services/adminUserService";
import type { AdminUserStatistics, AdminUserStatisticsParams } from "@/features/admin/types";

type RangeMode = "day" | "month" | "quarter" | "year" | "custom";
type TrendPoint = AdminUserStatistics["trend"][number];
type ChartMetric = "newUsers" | "activeUsers";

const numberFormat = new Intl.NumberFormat("vi-VN");
const controlClass = "h-9 rounded-md border border-ui-border-strong bg-surface-card px-3 text-sm text-text-secondary outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500";

function todayInVietnam() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const value = (name: string) => parts.find((part) => part.type === name)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}

function lastDayOfMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function dateLabel(value: string) {
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

function periodLabel(value: string, granularity: AdminUserStatistics["granularity"]) {
  if (granularity === "month") {
    const [year, month] = value.split("-");
    return `${month}/${year}`;
  }
  return dateLabel(value);
}

function Chart({ points, metric, granularity, expanded = false }: {
  points: TrendPoint[];
  metric: ChartMetric;
  granularity: AdminUserStatistics["granularity"];
  expanded?: boolean;
}) {
  const width = Math.max(expanded ? 960 : 560, points.length * (expanded ? 60 : 46) + 64);
  const left = 46;
  const right = width - 16;
  const top = 20;
  const bottom = expanded ? 440 : 194;
  const values = points.map((point) => point[metric]);
  const max = Math.max(1, ...values.map((value) => value ?? 0));
  const slot = (right - left) / Math.max(1, points.length);
  const x = (index: number) => left + slot * (index + 0.5);
  const y = (value: number) => bottom - (value / max) * (bottom - top);
  const tickStep = Math.max(1, Math.ceil(points.length / 7));
  const lineSegments: string[] = [];
  let segment: string[] = [];

  if (metric === "activeUsers") {
    values.forEach((value, index) => {
      if (value === null) {
        if (segment.length) lineSegments.push(segment.join(" "));
        segment = [];
      } else {
        segment.push(`${x(index)},${y(value)}`);
      }
    });
    if (segment.length) lineSegments.push(segment.join(" "));
  }

  return (
    <div className="ops-table-scroll overflow-x-auto" role="img" aria-label={metric === "newUsers" ? "Biểu đồ tài khoản mới" : "Biểu đồ tài khoản có hoạt động"}>
      <svg viewBox={`0 0 ${width} ${expanded ? 490 : 236}`} style={{ minWidth: width }}
        className={expanded ? "h-[min(65vh,520px)] w-full" : "h-56 w-full"} aria-hidden="true">
        {[0, 1, 2, 3].map((index) => {
          const level = Math.round(max * (3 - index) / 3);
          const rowY = top + index * (bottom - top) / 3;
          return <g key={index}>
            <line x1={left} y1={rowY} x2={right} y2={rowY} stroke="#e2e8f0" />
            <text x={left - 8} y={rowY + 4} textAnchor="end" fontSize="11" fill="#64748b">{numberFormat.format(level)}</text>
          </g>;
        })}
        {metric === "newUsers" && points.map((point, index) => {
          const value = point.newUsers;
          const barY = y(value);
          return <rect key={point.period} x={x(index) - Math.min(15, slot * 0.34)} y={barY}
            width={Math.min(30, slot * 0.68)} height={Math.max(0, bottom - barY)} rx="3" fill="#6d28d9">
            <title>{`${periodLabel(point.period, granularity)}: ${numberFormat.format(value)} tài khoản mới`}</title>
          </rect>;
        })}
        {metric === "activeUsers" && <>
          {lineSegments.map((line, index) => <polyline key={index} points={line} fill="none" stroke="#059669" strokeWidth="2.5" strokeLinejoin="round" />)}
          {points.map((point, index) => point.activeUsers === null ? null :
            <circle key={point.period} cx={x(index)} cy={y(point.activeUsers)} r="4" fill="#059669">
              <title>{`${periodLabel(point.period, granularity)}: ${numberFormat.format(point.activeUsers)} tài khoản có hoạt động`}</title>
            </circle>)}
        </>}
        {points.map((point, index) => index % tickStep !== 0 && index !== points.length - 1 ? null :
          <text key={point.period} x={x(index)} y={expanded ? 472 : 221} textAnchor="middle" fontSize="11" fill="#64748b">
            {periodLabel(point.period, granularity)}
          </text>)}
      </svg>
    </div>
  );
}

function MetricCard({ label, value, description, icon: Icon }: {
  label: string; value: number | null; description: string; icon: typeof UsersRound;
}) {
  return <div className="ops-card rounded-lg border border-ui-border bg-surface-card p-4">
    <div className="flex items-center justify-between gap-2 text-sm text-text-muted">
      <span>{label}</span><Icon className="h-4 w-4 text-brand-700" aria-hidden="true" />
    </div>
    <div className="mt-2 text-2xl font-semibold text-text-primary">{value === null ? "—" : numberFormat.format(value)}</div>
    <p className="mt-1 text-xs text-text-muted">{description}</p>
  </div>;
}

export default function AdminUserStatisticsPanel({ roleFilter, onRoleChange }: {
  roleFilter: string;
  onRoleChange: (role: string) => void;
}) {
  const today = useMemo(todayInVietnam, []);
  const currentYear = Number(today.slice(0, 4));
  const [mode, setMode] = useState<RangeMode>("month");
  const [day, setDay] = useState(today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [quarter, setQuarter] = useState(Math.ceil(Number(today.slice(5, 7)) / 3));
  const [year, setYear] = useState(currentYear);
  const [customFrom, setCustomFrom] = useState(today.slice(0, 7) + "-01");
  const [customTo, setCustomTo] = useState(today);
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [appliedRange, setAppliedRange] = useState<Omit<AdminUserStatisticsParams, "role">>(() => ({
    fromDate: today.slice(0, 7) + "-01", toDate: today, granularity: "day",
  }));
  const [stats, setStats] = useState<AdminUserStatistics | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [expandedMetric, setExpandedMetric] = useState<ChartMetric | null>(null);

  useEffect(() => {
    if (!expandedMetric) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setExpandedMetric(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [expandedMetric]);

  const role = roleFilter as AdminUserStatisticsParams["role"];
  useEffect(() => {
    let active = true;
    setLoading(true);
    setStats(null);
    setLoadError(null);
    void getAdminUserStatistics({ ...appliedRange, role: role || undefined })
      .then((result) => { if (active) setStats(result); })
      .catch(() => { if (active) { setStats(null); setLoadError("Không thể tải thống kê người dùng."); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [appliedRange, role, refreshKey]);

  function applyRange() {
    let from = "";
    let to = "";
    if (mode === "day") from = to = day;
    if (mode === "month") {
      const [selectedYear, selectedMonth] = month.split("-").map(Number);
      from = `${month}-01`;
      to = `${month}-${String(lastDayOfMonth(selectedYear, selectedMonth)).padStart(2, "0")}`;
    }
    if (mode === "quarter") {
      const firstMonth = (quarter - 1) * 3 + 1;
      const lastMonth = firstMonth + 2;
      from = `${year}-${String(firstMonth).padStart(2, "0")}-01`;
      to = `${year}-${String(lastMonth).padStart(2, "0")}-${lastDayOfMonth(year, lastMonth)}`;
    }
    if (mode === "year") {
      from = `${year}-01-01`;
      to = `${year}-12-31`;
    }
    if (mode === "custom") { from = customFrom; to = customTo; }
    if (to > today) to = today;
    if (!from || !to || from > to || from < "2000-01-01" || !/^\d{4}-\d{2}-\d{2}$/.test(from)
      || !/^\d{4}-\d{2}-\d{2}$/.test(to)
      || ((mode === "quarter" || mode === "year") && (year < 2000 || year > currentYear))) {
      setRangeError("Vui lòng chọn khoảng ngày hợp lệ, không vượt quá hôm nay.");
      return;
    }
    const days = Math.round((Date.parse(to + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / 86_400_000) + 1;
    if (!Number.isFinite(days) || days > 366) {
      setRangeError("Mỗi lần xem tối đa 366 ngày.");
      return;
    }
    setRangeError(null);
    const granularity = mode === "year" || days > 120 ? "month" : mode === "quarter" || days > 45 ? "week" : "day";
    setAppliedRange({ fromDate: from, toDate: to, granularity });
  }

  return <section className="space-y-4" aria-label="Thống kê người dùng">
    <div className="ops-card rounded-lg border border-ui-border bg-surface-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><h2 className="text-lg font-semibold text-text-primary">Tổng quan người dùng</h2>
          <p className="mt-1 text-xs text-text-muted">Theo ngày Việt Nam (UTC+7) và vai trò hiện tại. Vai trò áp dụng cho cả bảng; thời gian chỉ lọc thống kê.</p></div>
        <button type="button" onClick={() => setRefreshKey((key) => key + 1)} disabled={loading}
          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-ui-border-strong px-3 text-sm text-text-secondary hover:bg-surface-base disabled:opacity-50">
          <RefreshCw className="h-4 w-4" /> Làm mới
        </button>
      </div>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-xs font-medium text-text-secondary">Vai trò
          <select value={roleFilter} onChange={(event) => onRoleChange(event.target.value)} className={controlClass}>
            <option value="">Tất cả</option><option value="Customer">Khách hàng</option>
            <option value="Owner">Chủ xe</option><option value="Staff">Nhân viên</option>
            <option value="Admin">Quản trị</option>
          </select>
        </label>
        <label className="grid gap-1 text-xs font-medium text-text-secondary">Xem theo
          <select value={mode} onChange={(event) => { setMode(event.target.value as RangeMode); setRangeError(null); }} className={controlClass}>
            <option value="day">Ngày</option><option value="month">Tháng</option>
            <option value="quarter">Quý</option><option value="year">Năm</option>
            <option value="custom">Khoảng ngày</option>
          </select>
        </label>
        {mode === "day" && <label className="grid gap-1 text-xs font-medium text-text-secondary">Ngày
          <input type="date" value={day} max={today} onChange={(event) => setDay(event.target.value)} className={controlClass} />
        </label>}
        {mode === "month" && <label className="grid gap-1 text-xs font-medium text-text-secondary">Tháng
          <input type="month" value={month} max={today.slice(0, 7)} onChange={(event) => setMonth(event.target.value)} className={controlClass} />
        </label>}
        {(mode === "quarter" || mode === "year") && <label className="grid gap-1 text-xs font-medium text-text-secondary">Năm
          <input type="number" min={2000} max={currentYear} value={year} onChange={(event) => setYear(Number(event.target.value))} className={`${controlClass} w-28`} />
        </label>}
        {mode === "quarter" && <label className="grid gap-1 text-xs font-medium text-text-secondary">Quý
          <select value={quarter} onChange={(event) => setQuarter(Number(event.target.value))} className={controlClass}>
            {[1, 2, 3, 4].map((value) => <option key={value} value={value}>Quý {value}</option>)}
          </select>
        </label>}
        {mode === "custom" && <>
          <label className="grid gap-1 text-xs font-medium text-text-secondary">Từ ngày
            <input type="date" value={customFrom} max={today} onChange={(event) => setCustomFrom(event.target.value)} className={controlClass} />
          </label>
          <label className="grid gap-1 text-xs font-medium text-text-secondary">Đến ngày
            <input type="date" value={customTo} max={today} onChange={(event) => setCustomTo(event.target.value)} className={controlClass} />
          </label>
        </>}
        <button type="button" onClick={applyRange}
          className="inline-flex h-9 items-center gap-1.5 rounded-md bg-brand-700 px-4 text-sm font-medium text-white hover:bg-brand-800">
          <CalendarDays className="h-4 w-4" /> Áp dụng
        </button>
      </div>
      {rangeError && <p role="alert" className="mt-2 text-sm text-red-700">{rangeError}</p>}
      {roleFilter === "Admin" && <p className="mt-2 text-xs text-text-muted">Tài khoản quản trị không nằm trong danh sách quản lý người dùng này.</p>}
    </div>

    {loadError && <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{loadError}</div>}
    {stats && <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-busy={loading}>
        <MetricCard label="Tổng tài khoản" value={stats.totalUsers} icon={UsersRound} description="Tài khoản hiện có theo vai trò đã chọn" />
        <MetricCard label="Tài khoản mới" value={stats.newUsers} icon={UserPlus} description={`${dateLabel(stats.fromDate)} – ${dateLabel(stats.toDate)}`} />
        <MetricCard label="Có hoạt động trong kỳ" value={stats.activeUsers} icon={Activity} description="Tài khoản duy nhất đăng nhập thành công trong kỳ" />
        <MetricCard label="Đang online" value={stats.onlineUsers} icon={Wifi} description="Trạng thái kết nối hiện tại" />
      </div>
      {stats.trend.some((point) => point.activeUsers === null) &&
        <div role="status" className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          <CircleHelp className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{stats.activityCoverageFrom
            ? `Dữ liệu hoạt động đầy đủ từ ${dateLabel(stats.activityCoverageFrom)}. Các kỳ trước hiển thị “—”.`
            : "Chưa thể đọc dữ liệu hoạt động. Thống kê tài khoản mới vẫn hiển thị bình thường."}</span>
        </div>}
      <div className="grid gap-4 xl:grid-cols-2">
        <div className="ops-card rounded-lg border border-ui-border bg-surface-card p-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-semibold text-text-primary">Tài khoản mới theo kỳ</h3>
            <button type="button" onClick={() => setExpandedMetric("newUsers")}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-ui-border-strong px-2.5 text-xs font-medium text-text-secondary hover:bg-surface-base"
              aria-label="Mở rộng biểu đồ tài khoản mới">
              <Maximize2 className="h-3.5 w-3.5" /> Mở rộng
            </button>
          </div>
          <p className="mt-1 text-xs text-text-muted">Dựa trên ngày tạo tài khoản.</p>
          <Chart points={stats.trend} metric="newUsers" granularity={stats.granularity} />
        </div>
        <div className="ops-card rounded-lg border border-ui-border bg-surface-card p-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-semibold text-text-primary">Tài khoản có hoạt động theo kỳ</h3>
            <button type="button" onClick={() => setExpandedMetric("activeUsers")}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-ui-border-strong px-2.5 text-xs font-medium text-text-secondary hover:bg-surface-base"
              aria-label="Mở rộng biểu đồ tài khoản có hoạt động">
              <Maximize2 className="h-3.5 w-3.5" /> Mở rộng
            </button>
          </div>
          <p className="mt-1 text-xs text-text-muted">Đăng nhập thành công; mỗi tài khoản được tính một lần trong từng kỳ.</p>
          <Chart points={stats.trend} metric="activeUsers" granularity={stats.granularity} />
        </div>
      </div>
      <Modal isOpen={expandedMetric !== null} onClose={() => setExpandedMetric(null)}
        title={expandedMetric === "newUsers" ? "Tài khoản mới theo kỳ" : "Tài khoản có hoạt động theo kỳ"}
        className="max-w-7xl">
        {expandedMetric && <>
          <p className="mb-3 text-sm text-text-muted">{dateLabel(stats.fromDate)} – {dateLabel(stats.toDate)}</p>
          <Chart points={stats.trend} metric={expandedMetric} granularity={stats.granularity} expanded />
          <details className="mt-4 rounded-md border border-ui-border p-3">
            <summary className="cursor-pointer text-sm font-medium text-text-secondary">Xem số liệu từng kỳ</summary>
            <div className="mt-3 max-h-56 overflow-auto">
              <table className="ops-data-table w-full text-left text-sm">
                <thead className="border-b border-ui-border text-text-muted"><tr><th className="py-2">Kỳ</th><th className="py-2">Số tài khoản</th></tr></thead>
                <tbody>{stats.trend.map((point) => <tr key={point.period} className="border-b border-ui-border">
                  <td className="py-2">{periodLabel(point.period, stats.granularity)}</td>
                  <td className="py-2">{point[expandedMetric] === null ? "—" : numberFormat.format(point[expandedMetric])}</td>
                </tr>)}</tbody>
              </table>
            </div>
          </details>
        </>}
      </Modal>
      <details className="rounded-lg border border-ui-border bg-surface-card p-4">
        <summary className="cursor-pointer text-sm font-medium text-text-secondary">Xem bảng số liệu biểu đồ</summary>
        <div className="mt-3 max-h-80 overflow-auto"><table className="ops-data-table w-full text-left text-sm">
          <thead className="border-b border-ui-border text-text-muted"><tr><th className="py-2">Kỳ</th><th className="py-2">Tài khoản mới</th><th className="py-2">Có hoạt động</th></tr></thead>
          <tbody>{stats.trend.map((point) => <tr key={point.period} className="border-b border-ui-border">
            <td className="py-2">{periodLabel(point.period, stats.granularity)}</td>
            <td className="py-2">{numberFormat.format(point.newUsers)}</td>
            <td className="py-2">{point.activeUsers === null ? "—" : numberFormat.format(point.activeUsers)}</td>
          </tr>)}</tbody>
        </table></div>
      </details>
    </>}
    {loading && !stats && <div className="ops-card rounded-lg border border-ui-border bg-surface-card p-6 text-sm text-text-muted">Đang tải thống kê người dùng...</div>}
  </section>;
}
