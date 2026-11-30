import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, Banknote, Clock3, TicketPercent, Wallet } from "lucide-react";
import Button from "@/components/common/Button";
import SectionPanel from "@/components/dashboard/SectionPanel";
import { FinanceGroupedBarChart, FinanceKpiCard } from "@/features/finance/components/FinanceWidgets";
import Dialog from "@/features/reportCenter/components/ReportCenterDialog";
import { ExplorerPagination, explorerControl } from "@/features/reporting/components/ExplorerCommon";
import { cashEvents, discountTypeLabels, fundingLabels, inRange, money, options, promotionCatalog, promotionFor, promotionOffer, promotionScopeLabels, promotionVehicleLabels, shortDate, stateLabels, totals, vehicleFor,
  type DateRange, type PreviewFilters, type PreviewRow, type RowState } from "./financeDesignData";

export const control = "w-full rounded-md border border-ui-border bg-surface-card px-3 py-2.5 text-sm text-text-primary focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20";
export const cell = "whitespace-nowrap px-4 py-3 text-sm text-text-secondary";
export const amountCell = `${cell} text-right font-medium tabular-nums`;
export const linkButton = "text-left font-semibold text-brand-700 hover:underline focus-visible:outline-brand-500 dark:text-brand-300";

export function DesignScopeFilters({ value, onChange }: { value: PreviewFilters; onChange: (value: PreviewFilters) => void }) {
  const brands = options.brands.filter(brand => !value.vehicleType || brand.vehicleType === value.vehicleType);
  const models = options.models.filter(model => model.brandId === value.brandId);
  return <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
    <label className="space-y-1.5 text-sm font-medium">Loại xe<select className={explorerControl} value={value.vehicleType ?? ""} onChange={event => onChange({ ...value, vehicleType: event.target.value || undefined, brandId: undefined, modelId: undefined })}>
      <option value="">Tất cả loại xe</option>{options.vehicleTypes.map(type => <option key={type} value={type}>{type === "Car" ? "Ô tô" : "Xe máy"}</option>)}
    </select></label>
    <label className="space-y-1.5 text-sm font-medium">Hãng<select className={explorerControl} value={value.brandId ?? ""} onChange={event => onChange({ ...value, brandId: Number(event.target.value) || undefined, modelId: undefined })}>
      <option value="">Tất cả hãng</option>{brands.map(brand => <option key={brand.id} value={brand.id}>{brand.name}</option>)}
    </select></label>
    <label className="space-y-1.5 text-sm font-medium">Dòng xe<select className={explorerControl} value={value.modelId ?? ""} disabled={!value.brandId} onChange={event => onChange({ ...value, modelId: Number(event.target.value) || undefined })}>
      <option value="">{value.brandId ? "Tất cả dòng xe" : "Chọn hãng trước"}</option>{models.map(model => <option key={model.id} value={model.id}>{model.name}</option>)}
    </select></label>
    <label className="space-y-1.5 text-sm font-medium">Tỉnh / Thành phố<select className={explorerControl} value={value.city ?? ""} onChange={event => onChange({ ...value, city: event.target.value || undefined })}>
      <option value="">Tất cả tỉnh / thành phố</option>{options.cities.map(city => <option key={city} value={city}>{city}</option>)}
    </select></label>
  </div>;
}

export function DesignPromotionFilters({ value, onChange }: { value: PreviewFilters; onChange: (value: PreviewFilters) => void }) {
  const codes = promotionCatalog.filter(promotion => (!value.promotionScope || promotion.scope === value.promotionScope)
    && (!value.discountType || promotion.discountType === value.discountType)
    && (!value.promotionVehicleType || promotion.vehicleType === value.promotionVehicleType)
    && (!value.funding || promotion.whoBears === value.funding));
  return <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
    <label className="space-y-1.5 text-sm font-medium">Loại chương trình<select className={explorerControl} value={value.promotionScope ?? ""} onChange={event => onChange({ ...value, promotionScope: event.target.value as PreviewFilters["promotionScope"] || undefined, promotionCode: undefined })}>
      <option value="">Tất cả loại chương trình</option>{Object.entries(promotionScopeLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select></label>
    <label className="space-y-1.5 text-sm font-medium">Dạng giảm giá<select className={explorerControl} value={value.discountType ?? ""} onChange={event => onChange({ ...value, discountType: event.target.value as PreviewFilters["discountType"] || undefined, promotionCode: undefined })}>
      <option value="">Tất cả dạng giảm</option>{Object.entries(discountTypeLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select></label>
    <label className="space-y-1.5 text-sm font-medium">Mã áp dụng cho<select className={explorerControl} value={value.promotionVehicleType ?? ""} onChange={event => onChange({ ...value, promotionVehicleType: event.target.value as PreviewFilters["promotionVehicleType"] || undefined, promotionCode: undefined })}>
      <option value="">Tất cả phạm vi áp dụng</option>{Object.entries(promotionVehicleLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select></label>
    <label className="space-y-1.5 text-sm font-medium">Mã khuyến mãi<select className={explorerControl} value={value.promotionCode ?? ""} onChange={event => onChange({ ...value, promotionCode: event.target.value || undefined })}>
      <option value="">Tất cả mã khuyến mãi</option>
      {value.promotionCode && !codes.some(promotion => promotion.code === value.promotionCode) && <option value={value.promotionCode}>{value.promotionCode}</option>}
      {codes.map(promotion => <option key={promotion.code} value={promotion.code}>{promotion.code} · {promotion.name}</option>)}
    </select></label>
  </div>;
}

export function StateBadge({ state }: { state: RowState }) {
  const tone = state === "paid" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
    : state === "review" || state === "recovery" ? "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
      : state === "pending" || state === "reserved" ? "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
        : "bg-surface-subtle text-text-secondary";
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>{stateLabels[state]}</span>;
}

export function PreviewTable({ headers, children, label, minWidth = 1080, numericColumns }: {
  headers: string[]; children: ReactNode; label: string; minWidth?: number; numericColumns?: number[];
}) {
  return <div className="min-w-0">
    <p className="mb-2 text-xs text-text-muted sm:hidden">Vuốt ngang để xem đầy đủ các cột.</p>
    <div className="ops-table-scroll overflow-x-auto" tabIndex={0} role="region" aria-label={label}>
      <table className="ops-data-table w-full text-left text-sm" style={{ minWidth }}>
        <thead className="bg-surface-base text-xs font-bold text-text-muted dark:bg-surface-base/40 dark:text-text-secondary"><tr>
          {headers.map((header, index) => <th key={header} scope="col" className={`whitespace-nowrap px-4 py-3 ${(numericColumns ? numericColumns.includes(index) : index > 1 && index < headers.length - 1) ? "text-right" : "text-left"}`}>{header}</th>)}
        </tr></thead>
        <tbody className="divide-y divide-ui-border">{children}</tbody>
      </table>
    </div>
  </div>;
}

export function EmptyRow({ columns }: { columns: number }) {
  return <tr><td colSpan={columns} className="px-4 py-10 text-center text-sm text-text-muted">Không có dữ liệu minh họa phù hợp bộ lọc.</td></tr>;
}

export function PromotionKpis({ rows, range, onState }: { rows: PreviewRow[]; range: DateRange; onState?: (state: string) => void }) {
  const values = totals(rows);
  return <div className="space-y-3"><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
    <FinanceKpiCard label="Hệ thống đã chi trong kỳ" value={money(values.spent)} note="Chỉ khoản đã khớp ghi nợ ví nền tảng." icon={TicketPercent}
      tone="bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300" onClick={onState ? () => onState("paid") : undefined} />
    <FinanceKpiCard label="Chờ chi tại cuối kỳ" value={money(values.pending)} note="Đủ điều kiện, chưa có giao dịch chi xác nhận." icon={Clock3}
      tone="bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300" onClick={onState ? () => onState("pending") : undefined} />
    <FinanceKpiCard label="Chờ thu hồi tại cuối kỳ" value={money(values.recovery)} note={`Đã chi bù, sau đó booking hủy; đến ${shortDate(range.to)} vẫn chưa lấy lại tiền.`} icon={Wallet}
      tone="bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300" onClick={onState ? () => onState("recovery") : undefined} />
    <FinanceKpiCard label="Phí còn lại sau bù KM" value={money(values.net)} note={values.review ? "Tạm tính từ giao dịch đã khớp; còn khoản cần đối soát." : "Phí đã ghi nhận − KM sàn thực chi. Chưa trừ chi phí khác."} icon={Banknote}
      tone="bg-brand-50 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300" />
  </div>
    <details className="rounded-lg border border-ui-border bg-surface-card px-4 py-3 text-xs leading-5 text-text-secondary">
      <summary className="cursor-pointer font-semibold text-brand-700 dark:text-brand-300">Chờ thu hồi tại cuối kỳ là gì?</summary>
      <div className="mt-3 space-y-2">
        <p>Đây là khoản sàn đã chuyển bù khuyến mãi cho chủ xe, sau đó booking bị hủy và khoản bù được ghi nhận cần thu hồi. “Cuối kỳ” là ngày chốt báo cáo <strong>{shortDate(range.to)}</strong>; số tiền hiển thị là phần đến ngày đó vẫn chưa thu hồi được, kể cả khoản phát sinh từ kỳ trước.</p>
        <p><strong>Ví dụ minh họa:</strong> sàn đã bù 120.000đ cho một booking. Booking hủy, đến ngày chốt kỳ vẫn chưa lấy lại tiền thì 120.000đ nằm ở “Chờ thu hồi”. Khoản này vẫn nằm trong thực chi đã ghi nhận; không cộng thêm lần nữa và không tự trừ khỏi thực chi.</p>
        <p><strong>Chờ chi:</strong> chưa chuyển khoản bù. <strong>Chờ thu hồi:</strong> đã chuyển, đang chờ nhận lại. Chỉ cập nhật số đã thu hồi khi có giao dịch xác nhận; trạng thái này không có nghĩa hệ thống đã tự trừ ví chủ xe.</p>
      </div>
    </details>
  </div>;
}

export function ComparisonChart({ rows, label }: { rows: { key: string; label: string; fees: number; spent: number }[]; label: string }) {
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const measure = () => setWidth(Math.floor(element.getBoundingClientRect().width));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const compact = width > 0 && width < 400;
  const max = Math.max(1, ...rows.flatMap(row => [row.fees, row.spent]));
  const points = rows.map(row => ({ period: row.key, label: row.label, platformFeeRevenue: row.fees, withdrawalsPaid: 0, plannedPlatformFeeRevenue: 0 }));
  const amounts = new Map(rows.map(row => [row.key, row.spent]));
  return <div ref={container}>
    <div className="mb-3 flex flex-wrap gap-4 text-xs text-text-secondary">
      <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#6b19ff]" />Phí đã ghi nhận</span>
      <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-amber-500" />KM sàn đã chi</span>
    </div>
    {!rows.length ? <p className="py-12 text-center text-sm text-text-muted">Chưa có giao dịch trong kỳ đã chọn.</p>
      : compact ? <svg data-compact-comparison="true" className="block w-full" role="img" aria-label={label} viewBox={`0 0 ${width} ${rows.length * 62 + 18}`}>
        <title>{label} · Phí đã ghi nhận và khuyến mãi sàn đã chi, đơn vị VND</title>
        {rows.map((row, index) => <g key={row.key} transform={`translate(0 ${index * 62})`} tabIndex={0} role="img" aria-label={`${row.label}: phí ${money(row.fees)}, chi khuyến mãi ${money(row.spent)}`}>
          <title>{row.label}: Phí {money(row.fees)} · KM sàn đã chi {money(row.spent)}</title>
          <text x={0} y={13} fontSize={11} fontWeight={600} className="fill-text-primary">{row.label}</text>
          <text x={width} y={13} textAnchor="end" fontSize={10} className="fill-text-secondary">{money(row.fees)} / {money(row.spent)}</text>
          <rect x={0} y={24} width={width} height={9} rx={2} className="fill-surface-subtle" />
          <rect x={0} y={37} width={width} height={9} rx={2} className="fill-surface-subtle" />
          <rect x={0} y={24} width={row.fees / max * width} height={9} rx={2} fill="#6b19ff" />
          <rect x={0} y={37} width={row.spent / max * width} height={9} rx={2} fill="#f59e0b" />
        </g>)}
        <text x={0} y={rows.length * 62 + 12} fontSize={10} className="fill-text-muted">0đ</text>
        <text x={width} y={rows.length * 62 + 12} textAnchor="end" fontSize={10} className="fill-text-muted">{money(max)}</text>
      </svg> : <FinanceGroupedBarChart points={points} granularity="month" ariaLabel={label} series={[
        { key: "fees", label: "Phí đã ghi nhận", color: "#6b19ff", valueOf: point => point.platformFeeRevenue },
        { key: "subsidy", label: "KM sàn đã chi", color: "#f59e0b", valueOf: point => amounts.get(point.period) ?? 0 },
      ]} />}
  </div>;
}

export function PromotionLedger({ rows, openBooking, pageKey }: { rows: PreviewRow[]; openBooking: (row: PreviewRow) => void; pageKey: string }) {
  return <PagedPromotionLedger key={pageKey} rows={rows} openBooking={openBooking} />;
}
function PagedPromotionLedger({ rows, openBooking }: { rows: PreviewRow[]; openBooking: (row: PreviewRow) => void }) {
  const [page, setPage] = useState(1);
  const current = Math.min(page, Math.max(1, Math.ceil(rows.length / 6)));
  return <>
    <PreviewTable label="Chi khuyến mãi theo booking" headers={["Booking / Xe", "Mã / Nguồn tài trợ", "Phần sàn cam kết", "Chủ xe chịu", "Sàn đã chi trong kỳ", "Chờ chi cuối kỳ", "Trạng thái cuối kỳ"]}>
      {rows.slice((current - 1) * 6, current * 6).map(row => <tr key={row.id} className="hover:bg-surface-subtle/60">
        <td className={cell}><button className={linkButton} onClick={() => openBooking(row)}>{row.code}</button>
          <p className="mt-1 text-xs">{vehicleFor(row).name} · {vehicleFor(row).plate}</p></td>
        <td className={cell}><strong className="text-text-primary">{row.promotion ?? "—"}</strong><p className="mt-1 text-xs">{row.funding ? fundingLabels[row.funding] : "Không dùng khuyến mãi"}</p>
          {promotionFor(row) && <p className="mt-1 max-w-[260px] whitespace-normal text-xs leading-5">{promotionOffer(promotionFor(row)!)} · {promotionVehicleLabels[promotionFor(row)!.vehicleType]}</p>}</td>
        <td className={amountCell}>{money(row.systemShare)}</td><td className={amountCell}>{money(row.ownerShare)}</td>
        <td className={`${amountCell} ${row.spent ? "text-rose-600 dark:text-rose-300" : ""}`}>{row.review ? <span className="text-amber-700 dark:text-amber-300">Chưa xác minh</span> : money(row.spent)}</td>
        <td className={amountCell}>{money(row.pending)}</td><td className={cell}><StateBadge state={row.state} /></td>
      </tr>)}
      {!rows.length && <EmptyRow columns={7} />}
    </PreviewTable>
    <ExplorerPagination page={current} pageSize={6} totalCount={rows.length} onPage={setPage} />
  </>;
}

export function BookingTrace({ row, range, close, viewVehicle }: {
  row: PreviewRow | null; range: DateRange; close: () => void; viewVehicle: (row: PreviewRow) => void;
}) {
  const vehicle = row ? vehicleFor(row) : null;
  const promotion = row ? promotionFor(row) : null;
  const events = row ? cashEvents.filter(event => event.bookingId === row.id && event.date <= range.to).sort((a, b) => a.date.localeCompare(b.date)) : [];
  return <Dialog isOpen={!!row} title={row ? `Dòng tiền · ${row.code}` : "Dòng tiền booking"} onClose={close}>
    {row && vehicle && <div className="space-y-5">
      <div className="rounded-lg bg-surface-subtle p-4"><div className="flex flex-wrap items-start justify-between gap-2"><strong>{vehicle.name} · {vehicle.plate}</strong><StateBadge state={row.state} /></div>
        <p className="mt-1 text-xs text-text-secondary">{vehicle.variant} · {vehicle.city}</p><p className="mt-2 text-sm">Chủ xe: {vehicle.owner}</p></div>
      <div><h3 className="text-sm font-semibold">Ai chịu phần giảm giá?</h3><dl className="mt-3 space-y-2 text-sm">
        {[["Mã khuyến mãi", row.promotion ?? "Không áp dụng"], ...(promotion ? [["Loại chương trình", promotionScopeLabels[promotion.scope]], ["Ưu đãi của mã", promotionOffer(promotion)], ["Mã áp dụng cho", promotionVehicleLabels[promotion.vehicleType]], ["Ngày dùng mã", row.promotionUsedAt ? shortDate(row.promotionUsedAt) : "Chưa xác định"]] : []), ["Tổng giảm trên booking", money(row.systemShare + row.ownerShare)], ["Hệ thống tài trợ", money(row.systemShare)], ["Chủ xe chịu", money(row.ownerShare)]].map(([label, value]) => <div key={label} className="flex justify-between gap-3"><dt className="text-text-secondary">{label}</dt><dd className="max-w-[62%] text-right font-medium">{value}</dd></div>)}
      </dl></div>
      <div className="border-t border-ui-border pt-4"><h3 className="text-sm font-semibold">Ảnh hưởng đến xe trong kỳ</h3><dl className="mt-3 space-y-2 text-sm">
        {[["Phí đã ghi nhận", money(row.fees)], ["Trừ KM sàn đã chi", row.review ? "Chưa xác minh" : money(row.spent)], ["Chờ chi tại cuối kỳ", money(row.pending)], ["Chờ thu hồi tại cuối kỳ", money(row.recovery)]].map(([label, value]) => <div key={label} className="flex justify-between gap-3"><dt className="text-text-secondary">{label}</dt><dd className="font-medium">{value}</dd></div>)}
        <div className="flex justify-between gap-3 border-t border-ui-border pt-3"><dt className="font-semibold">Phí còn lại sau bù KM</dt><dd className={`font-bold ${row.net < 0 ? "text-rose-600" : "text-brand-700 dark:text-brand-300"}`}>{row.review ? "Chưa đủ dữ liệu" : money(row.net)}</dd></div>
      </dl><p className="mt-3 text-xs leading-5 text-text-muted">Phần sàn được gắn trực tiếp vào xe của booking. Giảm giá do chủ xe chịu được theo dõi riêng. Chỉ số này chưa bao gồm các chi phí vận hành khác.</p></div>
      {row.review > 0 && <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">Khoản {money(row.review)} được đánh dấu đã thanh toán nhưng chưa khớp giao dịch ví. Chưa cộng vào thực chi và chưa kết luận hiệu quả xe.</p>}
      {row.recovery > 0 && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950/40 dark:text-rose-300">Booking đã hủy sau khi chi tài trợ. {money(row.recovery)} đang chờ thu hồi và vẫn nằm trong chi phí đã chi. Chỉ giảm chi phí khi có khoản thu hồi được xác nhận.</p>}
      <div><h3 className="text-sm font-semibold">Giao dịch đối chiếu · dữ liệu mẫu</h3><div className="mt-3 space-y-2">
        {events.map(event => <div key={event.id} className="rounded-lg border border-ui-border p-3 text-xs"><div className="flex justify-between gap-2"><strong>{event.kind === "fee" ? "Ghi nhận phí nền tảng" : "Chi bù từ ví nền tảng"}</strong><span className={event.kind === "fee" ? "text-emerald-700 dark:text-emerald-300" : "text-rose-600 dark:text-rose-300"}>{event.kind === "fee" ? "+" : "−"}{money(event.amount)}</span></div><p className="mt-1 text-text-secondary">{shortDate(event.date)} · {event.id} · Đã xác nhận{!inRange(event.date, range) ? " · Ngoài kỳ đang xem" : ""}</p>
          {event.kind === "subsidy" && <p className="mt-2 break-all text-text-muted">Tham chiếu: sponsor_disbursement_{row.id}_debit</p>}</div>)}
        {!events.length && <p className="rounded-lg bg-surface-subtle p-3 text-sm text-text-secondary">Chưa có giao dịch ví xác nhận đến cuối kỳ.</p>}
      </div><p className="mt-3 text-xs leading-5 text-text-muted">Một lần chi được tính ở chiều ghi nợ ví sàn; bút toán nhận tương ứng ở ví chủ xe dùng để đối chiếu.</p></div>
      <div className="flex flex-wrap justify-end gap-2 border-t border-ui-border pt-4"><Button variant="outline" onClick={close}>Đóng</Button><Button onClick={() => viewVehicle(row)}>Xem xe này<ArrowRight size={15} /></Button></div>
    </div>}
  </Dialog>;
}

export function Methodology() {
  return <SectionPanel title="Cách đọc số liệu" description="Thống nhất nguồn chi và cách gắn chi phí vào từng xe.">
    <div className="grid gap-4 text-sm leading-6 text-text-secondary lg:grid-cols-3">
      <div><strong className="text-text-primary">Thực chi theo ngày giao dịch</strong><p>Chỉ tính giao dịch chi bù đã xác nhận từ ví nền tảng trong kỳ. Ngân sách đang giữ và nghĩa vụ chưa chi được trình bày riêng.</p></div>
      <div><strong className="text-text-primary">Chi phí theo booking và xe</strong><p>Mỗi khoản chi nối về booking, rồi về đúng xe. Phí còn lại = phí đã ghi nhận − phần khuyến mãi sàn đã chi; vẫn hiển thị giá trị âm.</p></div>
      <div><strong className="text-text-primary">Tồn cuối kỳ và thu hồi</strong><p>Chờ chi, cam kết và chờ thu hồi là số còn tồn đến ngày kết thúc, kể cả phát sinh trước kỳ. Chưa thu hồi được tiền thì thực chi vẫn giữ nguyên.</p></div>
    </div>
  </SectionPanel>;
}
