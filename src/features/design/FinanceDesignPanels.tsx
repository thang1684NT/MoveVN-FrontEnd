import { useState } from "react";
import { ArrowRight, Banknote, CircleAlert, Clock3, HandCoins, Hourglass, PiggyBank, ReceiptText, Wallet } from "lucide-react";
import Button from "@/components/common/Button";
import SectionPanel from "@/components/dashboard/SectionPanel";
import { FinanceKpiCard } from "@/features/finance/components/FinanceWidgets";
import { ExplorerPagination } from "@/features/reporting/components/ExplorerCommon";
import { amountCell, cell, ComparisonChart, control, EmptyRow, linkButton, Methodology, PreviewTable,
  PromotionKpis, PromotionLedger, StateBadge } from "./FinanceDesignShared";
import { campaignRows, cashEvents, fundingLabels, heldExample, inRange, money, payoutExamples, periodRows, promotionOffer, promotionRowsForState, promotionScopeLabels, promotionSortLabels, promotionVehicleLabels, shortDate, stateLabels, sum, totals, vehicleFor, vehicleRows,
  type DateRange, type PreviewRow, type PreviewTab, type PromotionSort, type PromotionView } from "./financeDesignData";

type PanelProps = { rows: PreviewRow[]; range: DateRange; openBooking: (row: PreviewRow) => void; go: (tab: PreviewTab, state?: string) => void };
export function FinanceDesignOverview({ rows, range, openBooking, go }: PanelProps) {
  const values = totals(rows);
  const held = rows.find(row => row.id === heldExample.bookingId && row.state === "reserved");
  const events = cashEvents.filter(event => rows.some(row => row.id === event.bookingId) && inRange(event.date, range));
  const payout = sum(payoutExamples.filter(event => inRange(event.date, range) && rows.some(row => row.id === event.bookingId)), event => event.amount);
  const contextCards = [
    { label: "Phí nền tảng đã ghi nhận", value: values.fees, note: "Từ giao dịch phí trong kỳ.", icon: Banknote, tab: "ledger" as const, tone: "bg-brand-50 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300" },
    { label: "Tiền cọc đang giữ", value: held ? heldExample.amount : 0, note: "Tiền cọc chưa quyết toán tại cuối kỳ.", icon: Hourglass, tab: "escrow" as const, tone: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300" },
    { label: "Phí nền tảng dự kiến", value: held ? heldExample.plannedFee : 0, note: "Phần dự kiến từ cọc đang giữ.", icon: PiggyBank, tab: "escrow" as const, tone: "bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300" },
    { label: "Dự kiến về ví chủ xe", value: held ? heldExample.ownerAmount : 0, note: "Phần chủ xe từ cọc đang giữ.", icon: HandCoins, tab: "escrow" as const, tone: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" },
    { label: "Đã chi qua ngân hàng", value: payout, note: "Dòng tiền rút ví trong dữ liệu minh họa.", icon: Wallet, tab: "ledger" as const, tone: "bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300" },
    { label: "Giao dịch đã đối chiếu", value: events.length, note: "Các giao dịch phí và bù voucher trong bản mẫu.", icon: ReceiptText, tab: "ledger" as const, tone: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" },
  ];
  return <>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{contextCards.map(card => <FinanceKpiCard key={card.label} label={card.label} value={card.label === "Giao dịch đã đối chiếu" ? card.value : money(card.value)} note={card.note} icon={card.icon} tone={card.tone} onClick={() => go(card.tab)} />)}</div>
    <SectionPanel title="Chi khuyến mãi của hệ thống" description="Bổ sung vào tổng quan để nhìn thấy chi bù và phần phí còn lại."
      action={<Button variant="secondary" size="sm" onClick={() => go("promotions")}>Xem sổ chi khuyến mãi<ArrowRight size={15} /></Button>}>
      <PromotionKpis rows={rows} range={range} onState={state => go("promotions", state)} />
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-amber-50/70 p-3 text-sm dark:bg-amber-950/30">
        <p className="text-amber-900 dark:text-amber-200"><strong>{rows.filter(row => row.review > 0).length} khoản cần đối soát · {money(values.review)}</strong><span className="mt-0.5 block text-xs">Chưa khớp chứng từ chi; đang được tách khỏi thực chi đã xác minh.</span></p>
        <Button size="sm" variant="outline" onClick={() => go("promotions", "review")}>Kiểm tra khoản lệch</Button>
      </div>
    </SectionPanel>
    <div className="grid gap-4 xl:grid-cols-2">
      <SectionPanel title="Phí và chi bù khuyến mãi" description="So sánh theo ngày giao dịch trong kỳ, đơn vị VND.">
        <ComparisonChart rows={periodRows(rows, range)} label="Phí và chi khuyến mãi theo ngày" />
      </SectionPanel>
      <SectionPanel title="Phí còn lại sau bù khuyến mãi" description="Bổ sung dòng chi bù vào bảng tổng hợp phí hiện có.">
        <dl className="space-y-3 text-sm">
          <div className="flex justify-between gap-3 rounded-lg bg-surface-subtle px-3 py-3"><dt>Phí nền tảng đã ghi nhận</dt><dd className="font-semibold text-emerald-700 dark:text-emerald-300">{money(values.fees)}</dd></div>
          <div className="flex justify-between gap-3 rounded-lg bg-surface-subtle px-3 py-3"><dt>Trừ khuyến mãi sàn đã chi</dt><dd className="font-semibold text-rose-600 dark:text-rose-300">−{money(values.spent)}</dd></div>
          <div className="flex justify-between gap-3 border-t border-ui-border px-3 pt-4"><dt className="font-semibold">Phí còn lại {values.review ? "(tạm tính)" : ""}</dt><dd className="text-lg font-bold text-brand-700 dark:text-brand-300">{money(values.net)}</dd></div>
        </dl>
        <p className="mt-4 rounded-lg bg-surface-subtle p-3 text-xs leading-5 text-text-secondary">Chỉ số này chưa bao gồm các chi phí vận hành khác. Tiền cọc và tiền rút ví chủ xe được theo dõi riêng. {values.review > 0 ? `Còn ${money(values.review)} cần đối soát trước khi kết luận.` : ""}</p>
        <Button className="mt-3" size="sm" variant="secondary" onClick={() => go("vehicles")}>Xem phần bù theo từng xe<ArrowRight size={15} /></Button>
      </SectionPanel>
    </div>
    <SectionPanel title="Booking cần chú ý" description="Mở booking để xem khoản chi, xe nhận phân bổ và giao dịch đối chiếu.">
      <PromotionLedger rows={rows.filter(row => ["pending", "recovery", "review"].includes(row.state))} openBooking={openBooking} pageKey={range.from + range.to} />
    </SectionPanel>
  </>;
}

export function FinancePromotionPanel({ rows, range, openBooking, state, onState, view, onView, sort, onSort, promotionCode, onCampaign }: PanelProps & {
  state: string; onState: (state: string) => void; view: PromotionView; onView: (view: PromotionView) => void;
  sort: PromotionSort; onSort: (sort: PromotionSort) => void; promotionCode?: string; onCampaign: (code: string) => void;
}) {
  const [page, setPage] = useState(1);
  const promoted = rows.filter(row => row.promotion);
  const matches = promotionRowsForState(rows, state);
  const campaigns = campaignRows(matches, range, sort);
  const current = Math.min(page, Math.max(1, Math.ceil(campaigns.length / 10)));
  return <>
    <PromotionKpis rows={rows} range={range} onState={onState} />
    <SectionPanel title="Sổ chi khuyến mãi" description="Mỗi khoản đi từ chương trình đến booking và đúng xe được thuê."
      action={<label className="flex flex-wrap items-center gap-2 text-sm"><span>Trạng thái</span><select aria-label="Lọc trạng thái tài trợ" value={state} onChange={event => { setPage(1); onState(event.target.value); }} className={`${control} !w-auto`}>
        <option value="">Tất cả trạng thái</option>{Object.entries(stateLabels).filter(([key]) => key !== "none").map(([key, value]) => <option key={key} value={key}>{value}</option>)}
      </select></label>}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Cách xem chi khuyến mãi">
          <Button size="sm" variant={view === "bookings" ? "primary" : "outline"} aria-pressed={view === "bookings"} onClick={() => { setPage(1); onView("bookings"); }}>Theo booking</Button>
          <Button size="sm" variant={view === "campaigns" ? "primary" : "outline"} aria-pressed={view === "campaigns"} onClick={() => { setPage(1); onView("campaigns"); }}>Theo chương trình</Button>
        </div>
        {view === "campaigns" && <label className="flex flex-wrap items-center gap-2 text-sm"><span>Sắp xếp mã</span><select aria-label="Sắp xếp mã khuyến mãi" value={sort} onChange={event => { setPage(1); onSort(event.target.value as PromotionSort); }} className={`${control} !w-auto max-w-full`}>
          {Object.entries(promotionSortLabels).map(([key, value]) => <option key={key} value={key}>{value}</option>)}
        </select></label>}
      </div>
      {view === "bookings" && promotionCode && <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-subtle px-3 py-2 text-sm"><span>Chương trình: <strong>{promotionCode}</strong></span><Button size="sm" variant="ghost" onClick={() => onCampaign("")}>Xem tất cả chương trình</Button></div>}
      {view === "bookings" ? <PromotionLedger rows={matches} openBooking={openBooking} pageKey={`${state}-${range.from}-${range.to}-${matches.map(row => row.id).join()}`} />
        : <>
          <PreviewTable label="Chi khuyến mãi theo chương trình" headers={["Mã / Loại chương trình", "Ưu đãi / Áp dụng", "Lượt dùng trong kỳ", "Nguồn tài trợ", "Sàn đã chi trong kỳ", "Chờ chi cuối kỳ", "Chờ thu hồi cuối kỳ", "Chi tiết"]} minWidth={1280} numericColumns={[2, 4, 5, 6]}>
            {campaigns.slice((current - 1) * 10, current * 10).map(item => <tr key={item.code}>
              <td className={`${cell} min-w-[200px] max-w-[250px] !whitespace-normal`}><button className={linkButton} onClick={() => onCampaign(item.code)}>{item.code}</button><p className="mt-1 text-xs leading-5">{promotionScopeLabels[item.promotion.scope]}</p></td>
              <td className={`${cell} min-w-[210px] max-w-[260px] !whitespace-normal`}><strong className="text-text-primary">{promotionOffer(item.promotion)}</strong><p className="mt-1 text-xs">{promotionVehicleLabels[item.promotion.vehicleType]}</p></td>
              <td className={amountCell}><strong className="text-text-primary">{item.uses} lượt</strong><p className="mt-1 text-xs font-normal text-text-muted">{item.cancelledUses} lượt gắn với đơn hủy</p></td>
              <td className={cell}>{fundingLabels[item.promotion.whoBears]}</td>
              <td className={`${amountCell} text-rose-600 dark:text-rose-300`}>{money(item.spent)}{item.review > 0 && <p className="mt-1 text-xs text-amber-700">Còn {money(item.review)} chưa xác minh</p>}</td>
              <td className={amountCell}>{money(item.pending)}</td><td className={amountCell}>{money(item.recovery)}</td>
              <td className={cell}><button className={linkButton} onClick={() => onCampaign(item.code)}>Xem booking của {item.code}</button></td>
            </tr>)}{!campaigns.length && <EmptyRow columns={8} />}
          </PreviewTable>
          <ExplorerPagination page={current} pageSize={10} totalCount={campaigns.length} onPage={setPage} />
          <p className="mt-3 text-xs leading-5 text-text-muted">Lượt dùng trong kỳ đếm mỗi booking áp dụng mã một lần theo ngày dùng mã, gồm cả đơn hủy và ghi riêng số lượt hủy. Khoản chi cho booking từ kỳ trước không tạo lượt dùng mới. Xếp hạng áp dụng trên toàn bộ mã phù hợp bộ lọc và trạng thái đang chọn.</p>
        </>}
      <p className="mt-4 text-xs leading-5 text-text-secondary">Đang cam kết: <strong>{money(totals(promoted).reserved)}</strong> · Cần đối soát: <strong>{money(totals(promoted).review)}</strong>. Hai khoản này chưa tính vào thực chi xác minh.</p>
      <p className="mt-2 text-xs leading-5 text-text-muted">“Sàn đã chi” theo ngày giao dịch; “chờ chi / chờ thu hồi” là tồn tại {shortDate(range.to)}. Tổng giảm giá trên booking gồm cả phần chủ xe chịu, nên có thể khác chi phí thực trả của sàn. Khi lọc “Đã chi”, bao gồm cả khoản đã chi đang chờ thu hồi. Các thẻ tổng giữ nguyên phạm vi xe và kỳ báo cáo.</p>
    </SectionPanel>
    <Methodology />
  </>;
}

export function FinanceVehiclePanel({ rows, range, openBooking, initialVehicleId }: PanelProps & { initialVehicleId?: number }) {
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState("spent");
  const [selected, setSelected] = useState<number | null>(initialVehicleId ?? null);
  const items = vehicleRows(rows).sort((a, b) => sort === "net" ? a.net - b.net : b.spent - a.spent);
  const current = Math.min(page, Math.max(1, Math.ceil(items.length / 5)));
  const detail = items.find(item => item.id === selected);
  const negative = items.filter(item => item.net < 0 && !item.review);
  return <>
    <PromotionKpis rows={rows} range={range} />
    <SectionPanel title="Chi khuyến mãi gắn vào xe" description="Phí và phần sàn đã chi trong kỳ; mỗi khoản gắn trực tiếp qua booking. Đơn vị VND.">
      <ComparisonChart rows={items.map(item => ({ key: String(item.id), label: item.plate, fees: item.fees, spent: item.spent }))} label="Phí nền tảng và chi khuyến mãi theo từng xe" />
      <p className="mt-3 text-xs leading-5 text-text-secondary">{negative.length} xe có phí còn lại âm sau bù khuyến mãi. {items.filter(item => item.review > 0).length} xe còn khoản cần đối soát.</p>
    </SectionPanel>
    <SectionPanel title="Hiệu quả sau khuyến mãi theo xe" description="Thấy số tiền sàn đã bù vào từng xe, phần còn phải chi và phần phí còn lại."
      action={<label className="flex flex-wrap items-center gap-2 text-sm"><span>Sắp xếp</span><select aria-label="Sắp xếp hiệu quả xe" className={`${control} !w-auto`} value={sort} onChange={event => { setSort(event.target.value); setPage(1); }}><option value="spent">Chi khuyến mãi cao nhất</option><option value="net">Phí còn lại thấp nhất</option></select></label>}>
      <PreviewTable label="Hiệu quả tài chính từng xe" headers={["Xe / Biển số", "Chủ xe", "Phí đã ghi nhận", "KM sàn đã chi", "Chờ chi cuối kỳ", "Phí còn lại sau KM", "Chi tiết"]} minWidth={1120}>
        {items.slice((current - 1) * 5, current * 5).map(item => <tr key={item.id} className={item.net < 0 && !item.review ? "bg-rose-50/40 dark:bg-rose-950/10" : "hover:bg-surface-subtle/60"}>
          <td className={cell}><button onClick={() => setSelected(item.id)} className={linkButton}>{item.name} · {item.plate}</button><p className="mt-1 text-xs">{item.variant} · {item.city}</p></td>
          <td className={cell}>{item.owner}<p className="mt-1 text-xs">{item.bookings} booking phát sinh phí / chi</p></td>
          <td className={amountCell}>{money(item.fees)}</td><td className={amountCell}>{money(item.spent)}{item.review > 0 && <p className="mt-1 text-xs text-amber-700">+ {money(item.review)} chưa xác minh</p>}</td>
          <td className={amountCell}>{money(item.pending)}</td><td className={`${amountCell} ${item.net < 0 && !item.review ? "text-rose-600 dark:text-rose-300" : "text-text-primary"}`}>{item.review ? <span className="text-amber-700 dark:text-amber-300">Chưa đủ dữ liệu</span> : money(item.net)}</td>
          <td className={cell}><button className={linkButton} onClick={() => setSelected(item.id)}>Xem booking</button></td>
        </tr>)}{!items.length && <EmptyRow columns={7} />}
      </PreviewTable>
      <ExplorerPagination page={current} pageSize={5} totalCount={items.length} onPage={setPage} />
      <p className="mt-4 text-xs leading-5 text-text-muted">Phí còn lại = phí đã ghi nhận trong kỳ − phần sàn thực chi trong kỳ. Giữ nguyên số âm; chưa bao gồm các chi phí vận hành khác. Dòng có khoản chưa xác minh chưa được kết luận.</p>
    </SectionPanel>
    {detail && <SectionPanel title={`Booking của ${detail.name} · ${detail.plate}`} description={`Các khoản chi gắn với xe trong phạm vi đang xem, tồn đến ${shortDate(range.to)}.`}
      action={<Button size="sm" variant="outline" onClick={() => setSelected(null)}>Đóng chi tiết xe</Button>}>
      <PromotionLedger rows={detail.items} openBooking={openBooking} pageKey={`${detail.id}-${range.from}-${range.to}`} />
    </SectionPanel>}
    <Methodology />
  </>;
}

export function FinanceExistingLedger({ rows, range, openBooking }: PanelProps) {
  const [kind, setKind] = useState("all");
  const events = cashEvents.filter(event => rows.some(row => row.id === event.bookingId) && inRange(event.date, range) && (kind === "all" || kind === event.kind)).sort((a, b) => b.date.localeCompare(a.date));
  return <SectionPanel title="Sổ chi tiết giao dịch" description="Giữ cách xem giao dịch hiện tại; bổ sung loại Chi bù khuyến mãi để tra cứu."
    action={<select aria-label="Loại giao dịch mẫu" value={kind} onChange={event => setKind(event.target.value)} className={control}><option value="all">Tất cả giao dịch mẫu</option><option value="fee">Phí nền tảng</option><option value="subsidy">Chi bù khuyến mãi</option></select>}>
    <PreviewTable label="Giao dịch phí và khuyến mãi" headers={["Ngày / Mã giao dịch", "Booking / Xe", "Phí ghi nhận", "Chi khuyến mãi", "Trạng thái"]} minWidth={900}>
      {events.map(event => { const row = rows.find(item => item.id === event.bookingId)!; return <tr key={event.id}>
        <td className={cell}>{shortDate(event.date)}<p className="mt-1 text-xs">{event.id}</p></td>
        <td className={cell}><button className={linkButton} onClick={() => openBooking(row)}>{row.code}</button><p className="mt-1 text-xs">{vehicleFor(row).name} · {vehicleFor(row).plate}</p></td>
        <td className={amountCell}>{event.kind === "fee" ? money(event.amount) : "—"}</td><td className={`${amountCell} text-rose-600 dark:text-rose-300`}>{event.kind === "subsidy" ? money(event.amount) : "—"}</td>
        <td className={cell}><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">Đã xác nhận</span></td>
      </tr>; })}{!events.length && <EmptyRow columns={5} />}
    </PreviewTable>
  </SectionPanel>;
}

export function FinanceEscrowPreview({ rows, openBooking, go }: PanelProps) {
  const held = rows.find(row => row.id === heldExample.bookingId && row.state === "reserved");
  return <>
    <SectionPanel title="Đối soát cọc & chi trả" description="Giữ luồng cọc và chi trả hiện có. Chi bù khuyến mãi được theo dõi ở mục riêng.">
      <PreviewTable label="Cọc đang giữ trong dữ liệu mẫu" headers={["Booking", "Xe", "Cọc đang giữ", "Phí dự kiến", "Dự kiến về ví chủ xe", "Chi tiết"]} minWidth={900}>
        {held ? <tr><td className={cell}><button className={linkButton} onClick={() => openBooking(held)}>{held.code}</button></td><td className={cell}>{vehicleFor(held).name}</td><td className={amountCell}>{money(heldExample.amount)}</td><td className={amountCell}>{money(heldExample.plannedFee)}</td><td className={amountCell}>{money(heldExample.ownerAmount)}</td><td className={cell}><StateBadge state="reserved" /></td></tr> : <EmptyRow columns={6} />}
      </PreviewTable>
    </SectionPanel>
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-ui-border bg-surface-card p-4 text-sm"><CircleAlert className="h-5 w-5 shrink-0 text-amber-500" /><p className="min-w-0 flex-1 text-text-secondary">Ngân sách voucher đang cam kết không được cộng vào thực chi. Khoản tài trợ đủ điều kiện nhưng chưa chi xuất hiện trong sổ khuyến mãi.</p><Button size="sm" variant="secondary" onClick={() => go("promotions", "pending")}><Clock3 size={15} />Xem khoản chờ chi</Button></div>
  </>;
}
