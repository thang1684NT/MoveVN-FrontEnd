import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { I18nextProvider } from "react-i18next";
import { BookOpenText, CarFront, ChevronRight, Download, FlaskConical, Landmark, LayoutDashboard, Menu, Moon, RotateCcw, ShieldCheck, Sun, TicketPercent, X } from "lucide-react";
import BrandLogo from "@/components/common/BrandLogo";
import Button from "@/components/common/Button";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import { OperationsFilterPanel } from "@/components/operations/OperationsPanel";
import { OperationsContext, operationsDomain } from "@/components/operations/operationsContext";
import { financePeriodRange, type FinancePeriod } from "@/features/finance/financePeriod";
import { downloadCsv } from "@/features/finance/csv";
import { FinanceDesignOverview, FinanceEscrowPreview, FinanceExistingLedger, FinancePromotionPanel, FinanceVehiclePanel } from "@/features/design/FinanceDesignPanels";
import { BookingTrace, control, DesignPromotionFilters, DesignScopeFilters } from "@/features/design/FinanceDesignShared";
import designerI18n from "@/features/design/financeDesignI18n";
import { campaignRows, defaultRange, demoToday, discountTypeLabels, filteredRows, fundingLabels, promotionCatalog, promotionFor, promotionOffer, promotionRowsForState, promotionScopeLabels, promotionSortLabels, promotionVehicleLabels, shortDate, stateLabels, vehicleFor, vehicleRows,
  type DateRange, type PreviewFilters, type PreviewRow, type PreviewTab, type PromotionView } from "@/features/design/financeDesignData";
import useDialogFocus from "@/hooks/useDialogFocus";
import useTheme from "@/hooks/useTheme";
import "@/components/layout/operationsNavigation.css";
import "@/features/design/financeDesigner.css";

const tabs = [
  { key: "overview", label: "Tổng quan", title: "Quản lý tài chính", icon: LayoutDashboard, description: "Theo dõi phí nền tảng, tiền cọc và phần hệ thống chi cho khuyến mãi." },
  { key: "ledger", label: "Sổ cái", title: "Sổ cái tài chính", icon: BookOpenText, description: "Tra cứu giao dịch phí và chi bù khuyến mãi về từng booking, từng xe." },
  { key: "escrow", label: "Cọc & Escrow", title: "Đối soát cọc", icon: ShieldCheck, description: "Theo dõi cọc đang giữ và phần dự kiến quyết toán theo bố cục hiện tại." },
  { key: "promotions", label: "Chi khuyến mãi", title: "Chi khuyến mãi", icon: TicketPercent, description: "Biết hệ thống đã chi bao nhiêu, còn chờ chi bao nhiêu và tiền được gắn vào xe nào." },
  { key: "vehicles", label: "Hiệu quả theo xe", title: "Hiệu quả tài chính theo xe", icon: CarFront, description: "Đối chiếu phí đã ghi nhận với chi bù voucher trên từng xe, rồi mở xuống booking." },
] as const;
const periods: { key: FinancePeriod; label: string }[] = [
  { key: "day", label: "Ngày" }, { key: "week", label: "Tuần" }, { key: "month", label: "Tháng" },
  { key: "quarter", label: "Quý" }, { key: "year", label: "Năm" }, { key: "custom", label: "Tùy chọn" },
];
function listedParam<T extends string>(value: string | null, labels: Record<T, string>): T | undefined {
  return value && Object.prototype.hasOwnProperty.call(labels, value) ? value as T : undefined;
}
function validRange(range: DateRange) {
  const valid = (date: string) => /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(`${date}T00:00:00Z`)) && new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) === date;
  return valid(range.from) && valid(range.to) && range.from >= "2026-01-01" && range.from <= range.to && range.to <= demoToday;
}
function DateFilter({ range, period, apply }: { range: DateRange; period: FinancePeriod; apply: (range: DateRange, period: FinancePeriod) => void }) {
  const [draft, setDraft] = useState(range);
  const [error, setError] = useState("");
  return <OperationsFilterPanel title="Kỳ báo cáo" description="Thực chi theo ngày giao dịch; nghĩa vụ và thu hồi là số còn tồn đến cuối kỳ.">
    <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label="Chọn kỳ báo cáo">
      {periods.map(item => <button key={item.key} type="button" aria-pressed={period === item.key}
        className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${period === item.key ? "bg-brand-600 text-white" : "bg-surface-subtle text-text-secondary hover:bg-surface-subtle/80"}`}
        onClick={() => { if (item.key === "custom") { apply(range, "custom"); return; } const next = financePeriodRange(item.key, range.to); apply({ from: next.from, to: next.to > demoToday ? demoToday : next.to }, item.key); }}>{item.label}</button>)}
    </div>
    <form className="flex flex-wrap items-end gap-3" onSubmit={event => { event.preventDefault(); if (!validRange(draft)) { setError("Chọn khoảng ngày hợp lệ từ 01/01/2026 đến 29/11/2026; ngày bắt đầu không được sau ngày kết thúc."); return; } setError(""); apply(draft, "custom"); }}>
      <label className="min-w-0 space-y-1 text-sm"><span className="block font-semibold">Từ ngày</span><input aria-label="Từ ngày" className={control} type="date" min="2026-01-01" max={demoToday} required value={draft.from} onChange={event => setDraft(previous => ({ ...previous, from: event.target.value }))} /></label>
      <label className="min-w-0 space-y-1 text-sm"><span className="block font-semibold">Đến ngày</span><input aria-label="Đến ngày" className={control} type="date" min="2026-01-01" max={demoToday} required value={draft.to} onChange={event => setDraft(previous => ({ ...previous, to: event.target.value }))} /></label>
      <Button type="submit" variant="secondary">Áp dụng</Button>
    </form>
    {error && <p role="alert" className="mt-2 text-sm text-rose-600">{error}</p>}
    <p className="mt-3 text-sm text-text-muted">Đang xem <strong>{shortDate(range.from)} – {shortDate(range.to)}</strong> · Giờ Việt Nam</p>
  </OperationsFilterPanel>;
}

export default function AdminDesignPage() {
  const [params, setParams] = useSearchParams();
  const current = tabs.find(tab => tab.key === params.get("tab")) ?? tabs[0];
  const proposed = { from: params.get("from") ?? defaultRange.from, to: params.get("to") ?? defaultRange.to };
  const range = validRange(proposed) ? proposed : defaultRange;
  const period = periods.find(item => item.key === params.get("period"))?.key ?? "month";
  const filters: PreviewFilters = {
    keyword: params.get("q") ?? "", funding: Object.prototype.hasOwnProperty.call(fundingLabels, params.get("funding") ?? "") ? params.get("funding")! : "",
    vehicleType: params.get("vehicleType") || undefined, brandId: Number(params.get("brandId")) || undefined,
    modelId: Number(params.get("modelId")) || undefined, city: params.get("city") || undefined,
    promotionScope: listedParam(params.get("promotionScope"), promotionScopeLabels),
    discountType: listedParam(params.get("discountType"), discountTypeLabels),
    promotionVehicleType: listedParam(params.get("promotionVehicleType"), promotionVehicleLabels),
    promotionCode: promotionCatalog.find(promotion => promotion.code === params.get("promotionCode"))?.code,
  };
  const state = Object.prototype.hasOwnProperty.call(stateLabels, params.get("state") ?? "") ? params.get("state")! : "";
  const promotionView: PromotionView = params.get("view") === "bookings" ? "bookings" : "campaigns";
  const promotionSort = listedParam(params.get("sort"), promotionSortLabels) ?? "usageDesc";
  const rows = filteredRows(range, filters);
  const [booking, setBooking] = useState<PreviewRow | null>(null);
  const [mobileNav, setMobileNav] = useState(false);
  const [dark, setDark] = useTheme();
  const [notice, setNotice] = useState("");
  const navigation = useDialogFocus(mobileNav, () => setMobileNav(false));
  const scopeKey = `${range.from}-${range.to}-${JSON.stringify(filters)}`;

  function go(tab: PreviewTab, nextState?: string) {
    setParams(previous => { const next = new URLSearchParams(previous); next.set("tab", tab); if (nextState) next.set("state", nextState); else next.delete("state"); return next; });
    setNotice(""); setMobileNav(false);
  }
  function updateFilters(nextFilters: PreviewFilters) {
    setParams(previous => { const next = new URLSearchParams(previous); for (const [key, value] of Object.entries({ ...nextFilters, q: nextFilters.keyword })) { if (key === "keyword") continue; if (value) next.set(key, String(value)); else next.delete(key); } next.delete("vehicle"); return next; }, { replace: true });
    setNotice("");
  }
  function exportPreview() {
    const heading = [["BẢN THIẾT KẾ · DỮ LIỆU MINH HỌA"], ["Từ ngày", range.from, "Đến ngày", range.to],
      ["Phạm vi", filters.keyword || "Tất cả booking", "Nguồn tài trợ", filters.funding ? fundingLabels[filters.funding as keyof typeof fundingLabels] : "Tất cả"],
      ["Loại chương trình", filters.promotionScope ? promotionScopeLabels[filters.promotionScope] : "Tất cả", "Dạng giảm giá", filters.discountType ? discountTypeLabels[filters.discountType] : "Tất cả"],
      ["Mã áp dụng cho", filters.promotionVehicleType ? promotionVehicleLabels[filters.promotionVehicleType] : "Tất cả", "Mã khuyến mãi", filters.promotionCode ?? "Tất cả"],
      ["Trạng thái", current.key === "promotions" && state ? stateLabels[state as keyof typeof stateLabels] : "Tất cả trạng thái"],
      ["Cách tính", "Phí còn lại = phí đã ghi nhận trong kỳ - KM sàn đã chi trong kỳ; chưa trừ chi phí khác"],
      ["Lưu ý", "Khoản chưa xác minh chưa được cộng vào thực chi. Chờ thu hồi là tiền đã bù, booking hủy và đến ngày cuối kỳ vẫn chưa thu lại; không cộng thêm hay tự trừ khỏi thực chi."],
      ...(current.key === "promotions" ? [["Sắp xếp mã", promotionSortLabels[promotionSort]], ["Lượt dùng", "Mỗi booking áp dụng mã một lần theo ngày dùng mã trong kỳ; gồm đơn hủy, ghi riêng số lượt hủy. Chi cho booking kỳ trước không tạo lượt dùng mới."]] : []), []];
    const promotionRows = promotionRowsForState(rows, state);
    const exportRows = current.key === "promotions" ? promotionRows : rows;
    const content = current.key === "vehicles" ? [
      ["Xe", "Biển số", "Chủ xe", "Phí ghi nhận", "KM sàn đã chi", "Chờ chi cuối kỳ", "Chờ thu hồi cuối kỳ", "Chưa xác minh", "Phí còn lại"],
      ...vehicleRows(rows).map(row => [row.name, row.plate, row.owner, row.fees, row.spent, row.pending, row.recovery, row.review, row.review ? "Chưa đủ dữ liệu" : row.net]),
    ] : current.key === "promotions" && promotionView === "campaigns" ? [
      ["Mã khuyến mãi", "Tên chương trình", "Loại chương trình", "Dạng giảm giá", "Giá trị giảm", "Giảm tối đa (VND)", "Mã áp dụng cho", "Lượt dùng trong kỳ", "Lượt gắn với đơn hủy", "Lượt chưa hủy", "Nguồn tài trợ", "Sàn đã chi trong kỳ", "Chờ chi cuối kỳ", "Chờ thu hồi cuối kỳ", "Chưa xác minh", "Đang cam kết"],
      ...campaignRows(promotionRows, range, promotionSort).map(item => [item.code, item.promotion.name, promotionScopeLabels[item.promotion.scope], discountTypeLabels[item.promotion.discountType], item.promotion.discountValue, item.promotion.maxDiscountAmount ?? "", promotionVehicleLabels[item.promotion.vehicleType], item.uses, item.cancelledUses, item.validUses, fundingLabels[item.promotion.whoBears], item.spent, item.pending, item.recovery, item.review, item.reserved]),
    ] : [
      ["Booking", "Xe", "Biển số", "Voucher", "Loại chương trình", "Ưu đãi của mã", "Mã áp dụng cho", "Ngày dùng mã", "Nguồn tài trợ", "Phần sàn cam kết", "Chủ xe chịu", "Phí ghi nhận", "KM sàn đã chi", "Chờ chi cuối kỳ", "Chờ thu hồi cuối kỳ", "Chưa xác minh", "Phí còn lại", "Trạng thái cuối kỳ"],
      ...exportRows.map(row => { const promotion = promotionFor(row); return [row.code, vehicleFor(row).name, vehicleFor(row).plate, row.promotion ?? "", promotion ? promotionScopeLabels[promotion.scope] : "", promotion ? promotionOffer(promotion) : "", promotion ? promotionVehicleLabels[promotion.vehicleType] : "", row.promotionUsedAt ?? "", row.funding ? fundingLabels[row.funding] : "", row.systemShare, row.ownerShare,
        row.fees, row.spent, row.pending, row.recovery, row.review, row.review ? "Chưa đủ dữ liệu" : row.net, stateLabels[row.state]]; }),
    ];
    const cells = [...heading, ...content].map(row => row.map(value => typeof value === "string" && /^\s*[=+@\-\t\r]/.test(value) ? `'${value}` : value));
    downloadCsv(`movevn-finance-design-${current.key}-${range.from}-${range.to}.csv`, cells);
    setNotice(current.key === "promotions" ? "Đã xuất toàn bộ dữ liệu mẫu theo bộ lọc, trạng thái và cách xem đang chọn; bảng mã giữ thứ tự sắp xếp, không giới hạn trang." : "Đã xuất CSV dữ liệu mẫu theo phạm vi xe, khuyến mãi và kỳ báo cáo đang chọn, gồm tất cả trạng thái.");
  }
  const panelProps = { rows, range, openBooking: setBooking, go };
  const tabButton = (tab: typeof tabs[number]) => <button key={tab.key} type="button" aria-current={current.key === tab.key ? "page" : undefined} onClick={() => go(tab.key)}
    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${current.key === tab.key ? "bg-brand-600 text-white shadow-xs" : "text-text-secondary hover:bg-surface-subtle"}`}><tab.icon className="h-3.5 w-3.5" aria-hidden="true" />{tab.label}{(tab.key === "promotions" || tab.key === "vehicles") && <span className={`ml-1 rounded px-1 text-[9px] ${current.key === tab.key ? "bg-white/20" : "bg-brand-50 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300"}`}>Mới</span>}</button>;

  return <I18nextProvider i18n={designerI18n}><OperationsContext.Provider value={{ role: "Admin", ...operationsDomain("/admin/finance") }}>
    <div className={dark ? "dark" : ""}><div className="finance-designer dashboard-shell">
      <a className="ui-skip-link" href="#finance-design-main">Đến nội dung tài chính</a>
      <header className="finance-designer-header">
        <Link to="/design" aria-label="MoveVN · Bản mẫu tài chính"><BrandLogo className="w-[134px]" /></Link>
        <div className="flex min-w-0 items-center gap-2 text-xs text-text-secondary"><span className="hidden sm:inline">Quản trị hệ thống</span><ChevronRight size={14} className="hidden sm:block" /><strong className="text-text-primary">Quản lý tài chính</strong></div>
        <div className="ml-auto flex items-center gap-2"><span className="inline-flex items-center gap-1 rounded-md bg-brand-50 px-2 py-1 text-xs font-semibold text-brand-700 dark:bg-brand-950/40 dark:text-brand-300"><FlaskConical size={13} /><span className="hidden sm:inline">Bản thiết kế</span><span className="sm:hidden">Bản mẫu</span></span>
          <button className="finance-designer-icon" aria-label={dark ? "Dùng giao diện sáng" : "Dùng giao diện tối"} onClick={() => setDark(value => !value)}>{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
          <button className="finance-designer-icon md:!hidden" aria-label="Mở menu bản mẫu" aria-expanded={mobileNav} aria-controls="finance-design-navigation" onClick={() => setMobileNav(true)}><Menu size={19} /></button>
        </div>
      </header>
      {mobileNav && <button className="finance-designer-backdrop" aria-label="Đóng menu bản mẫu" onClick={() => setMobileNav(false)} />}
      <aside id="finance-design-navigation" className={`finance-designer-sidebar ${mobileNav ? "is-open" : ""}`}>
        <div ref={navigation} role={mobileNav ? "dialog" : undefined} aria-modal={mobileNav || undefined} aria-label="Điều hướng bản mẫu tài chính" tabIndex={mobileNav ? -1 : undefined} className="flex min-h-full flex-col outline-none">
          <div className="ops-navigation">
            <div className="ops-nav-workspace"><span className="ops-nav-workspace-dot" aria-hidden="true" /><div><p>KHÔNG GIAN ĐIỀU HÀNH</p><strong>Quản trị hệ thống</strong></div><button className="finance-designer-icon ml-auto md:!hidden" aria-label="Đóng điều hướng" onClick={() => setMobileNav(false)}><X size={18} /></button></div>
            <nav aria-label="Điều hướng tài chính" className="ops-nav-section"><h2 className="ops-nav-heading">TÀI CHÍNH & ĐỐI SOÁT</h2>
              <div className="ops-nav-row ops-nav-row--active"><button className="ops-nav-link w-full text-left" onClick={() => go("overview")}><span className="ops-nav-icon ops-nav-icon--emerald"><Landmark className="h-4 w-4" /></span><span className="ops-nav-label">Quản lý tài chính</span></button></div>
              <div className="ops-nav-children space-y-1">{tabs.map(tab => <div key={tab.key} className="ops-nav-item ops-nav-item--nested"><div className={`ops-nav-row ${current.key === tab.key ? "ops-nav-row--active" : ""}`}><button className="ops-nav-link w-full text-left" aria-current={current.key === tab.key ? "page" : undefined} onClick={() => go(tab.key)}><span className="ops-nav-icon ops-nav-icon--emerald"><tab.icon className="h-4 w-4" /></span><span className="ops-nav-label">{tab.label}</span></button></div></div>)}</div>
            </nav>
          </div>
          <p className="mt-auto border-t border-ui-border p-4 text-xs leading-5 text-text-muted">Dữ liệu minh họa<br />Xem trước thiết kế tài chính · 29/11/2026</p>
        </div>
      </aside>
      <main id="finance-design-main" className="finance-designer-main ops-workspace reports-compact min-w-0" tabIndex={-1}>
        <div className="mx-auto w-full max-w-7xl space-y-5 text-text-primary" style={{ contain: "inline-size" }}>
          <p className="rounded-lg border border-ui-border bg-surface-card px-4 py-2.5 text-xs leading-5 text-text-secondary"><strong className="text-brand-700 dark:text-brand-300">Bản thiết kế · Dữ liệu minh họa.</strong> Đề xuất bổ sung chi khuyến mãi và hiệu quả theo xe vào giao diện quản lý tài chính hiện tại.</p>
          <DashboardHeader eyebrow="Tài chính hệ thống" title={current.title} description={current.description} actions={<Button variant="secondary" onClick={exportPreview}><Download className="h-4 w-4" />Xuất dữ liệu mẫu</Button>} />
          <nav aria-label="Các mục quản lý tài chính" className="ops-table-scroll overflow-x-auto pb-1"><div className="flex min-w-max gap-1 rounded-lg border border-ui-border bg-surface-card p-1 shadow-xs dark:bg-surface-elevated">{tabs.map(tabButton)}</div></nav>
          <DateFilter key={`${range.from}-${range.to}-${period}`} range={range} period={period} apply={(nextRange, nextPeriod) => { setParams(previous => { const next = new URLSearchParams(previous); next.set("from", nextRange.from); next.set("to", nextRange.to); next.set("period", nextPeriod); return next; }); setNotice(""); }} />
          <OperationsFilterPanel title="Phạm vi xe & khuyến mãi" description="Bộ lọc áp dụng đồng bộ cho các chỉ số, biểu đồ và bảng; giữ khi chuyển mục.">
            <DesignScopeFilters value={filters} onChange={updateFilters} />
            <div className="mt-3 grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
              <label className="space-y-1.5 text-sm font-medium"><span>Nguồn tài trợ</span><select className={control} value={filters.funding} onChange={event => updateFilters({ ...filters, funding: event.target.value, promotionCode: undefined })}><option value="">Tất cả nguồn tài trợ</option>{Object.entries(fundingLabels).map(([key, value]) => <option key={key} value={key}>{value}</option>)}</select></label>
              <label className="space-y-1.5 text-sm font-medium"><span>Tìm booking / xe / voucher</span><input type="search" className={control} placeholder="Mã booking, biển số, mã voucher…" value={filters.keyword} onChange={event => updateFilters({ ...filters, keyword: event.target.value })} /></label>
              <Button variant="outline" onClick={() => { setParams(previous => { const next = new URLSearchParams(previous); for (const key of ["q", "funding", "vehicleType", "brandId", "modelId", "city", "vehicle", "state", "promotionScope", "discountType", "promotionVehicleType", "promotionCode", "sort"]) next.delete(key); return next; }); setNotice(""); }}><RotateCcw size={15} />Xóa bộ lọc</Button>
            </div>
            <DesignPromotionFilters value={filters} onChange={updateFilters} />
            <p className="mt-3 text-xs leading-5 text-text-muted">“Loại xe” lọc xe thực tế của booking. “Mã áp dụng cho” lọc cấu hình của mã; mã dùng chung cho ô tô và xe máy vẫn xuất hiện khi lọc xe thực tế là ô tô.</p>
            <p className="mt-3 text-xs text-text-muted">{rows.length} booking · {vehicleRows(rows).length} xe trong phạm vi. Dữ liệu mẫu gồm khoản chi trong kỳ cho booking phát sinh trước kỳ.</p>
          </OperationsFilterPanel>
          {notice && <p role="status" className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">{notice}</p>}
          <div className="space-y-5" key={`${current.key}-${scopeKey}`}>
            {current.key === "overview" && <FinanceDesignOverview {...panelProps} />}
            {current.key === "ledger" && <FinanceExistingLedger {...panelProps} />}
            {current.key === "escrow" && <FinanceEscrowPreview {...panelProps} />}
            {current.key === "promotions" && <FinancePromotionPanel {...panelProps} state={state} onState={value => { go("promotions", value); }} view={promotionView}
              onView={value => { setParams(previous => { const next = new URLSearchParams(previous); next.set("view", value); return next; }); setNotice(""); }}
              sort={promotionSort} onSort={value => { setParams(previous => { const next = new URLSearchParams(previous); next.set("sort", value); return next; }); setNotice(""); }}
              promotionCode={filters.promotionCode} onCampaign={code => { setParams(previous => { const next = new URLSearchParams(previous); if (code) { next.set("promotionCode", code); next.set("view", "bookings"); } else next.delete("promotionCode"); return next; }); setNotice(""); }} />}
            {current.key === "vehicles" && <FinanceVehiclePanel {...panelProps} initialVehicleId={Number(params.get("vehicle")) || undefined} />}
          </div>
          <footer className="py-4 text-center text-xs leading-5 text-text-muted">Bản mẫu UI · Chưa tích hợp API tài chính · Không thực hiện chi tiền</footer>
        </div>
      </main>
      <BookingTrace row={booking} range={range} close={() => setBooking(null)} viewVehicle={row => { const plate = vehicleFor(row).plate; setBooking(null); setParams(previous => { const next = new URLSearchParams(previous); next.set("tab", "vehicles"); next.set("q", plate); next.set("vehicle", String(row.vehicleId)); next.delete("state"); return next; }); }} />
    </div></div>
  </OperationsContext.Provider></I18nextProvider>;
}
