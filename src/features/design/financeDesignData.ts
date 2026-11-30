import type { VehicleScopeFilters, VehicleScopeOptions } from "@/features/reporting/types";
import type { Promotion, PromotionScope } from "@/features/promotions/types";

// Isolated preview data. No API, wallet or booking mutation is used by the designer.
export const demoToday = "2026-11-29";
export const defaultRange = { from: "2026-11-01", to: demoToday };
export type DateRange = typeof defaultRange;
export type Funding = "System" | "Shared" | "Owner";
export type PreviewTab = "overview" | "ledger" | "escrow" | "promotions" | "vehicles";
export type PreviewVehicle = {
  id: number; name: string; plate: string; owner: string; type: string;
  brandId: number; brand: string; modelId: number; model: string; variant: string; city: string;
};
export type PreviewBooking = {
  id: number; code: string; vehicleId: number; createdAt: string; promotion?: string;
  promotionUsedAt?: string;
  funding?: Funding; systemShare: number; ownerShare: number; eligibleAt?: string;
  cancelledAt?: string; recoveryAt?: string; unverifiedPaid?: number;
};
export type CashEvent = { id: string; bookingId: number; date: string; kind: "fee" | "subsidy"; amount: number };
export type PreviewPromotion = Pick<Promotion, "code" | "name" | "discountType" | "discountValue" | "maxDiscountAmount" | "vehicleType" | "whoBears"> & { scope: PromotionScope };
export const promotionScopeLabels: Record<PromotionScope, string> = {
  System: "Mã hệ thống", OwnerSpecific: "Mã riêng chủ xe",
  GlobalOwnerCampaign: "Chiến dịch chủ xe tài trợ", GlobalSharedCampaign: "Chiến dịch đồng tài trợ",
};
export const discountTypeLabels = { Percentage: "Phần trăm (%)", Fixed: "Số tiền cố định" };
export const promotionVehicleLabels = { All: "Ô tô & xe máy", Car: "Chỉ ô tô", Motorbike: "Chỉ xe máy" };
export const promotionSortLabels = {
  usageDesc: "Sử dụng nhiều nhất", usageAsc: "Sử dụng ít nhất", validUsageDesc: "Lượt dùng chưa hủy nhiều nhất",
  spentDesc: "Sàn chi nhiều nhất", pendingDesc: "Chờ chi cao nhất", codeAsc: "Mã A–Z",
};
export type PromotionSort = keyof typeof promotionSortLabels;
export type PromotionView = "campaigns" | "bookings";
export const promotionCatalog: PreviewPromotion[] = [
  { code: "MOVE100", name: "Ưu đãi MoveVN 100K", scope: "System", discountType: "Fixed", discountValue: 100000, vehicleType: "All", whoBears: "System" },
  { code: "DONGHANH", name: "Đồng hành cùng chủ xe", scope: "GlobalSharedCampaign", discountType: "Percentage", discountValue: 20, maxDiscountAmount: 300000, vehicleType: "Car", whoBears: "Shared" },
  { code: "CHUYENDAU", name: "Ưu đãi chuyến đầu", scope: "System", discountType: "Fixed", discountValue: 200000, vehicleType: "Car", whoBears: "System" },
  { code: "CHUXE50", name: "Ưu đãi từ chủ xe", scope: "OwnerSpecific", discountType: "Fixed", discountValue: 50000, vehicleType: "Motorbike", whoBears: "Owner" },
];
export type PreviewFilters = VehicleScopeFilters & {
  keyword: string; funding: string; promotionScope?: PromotionScope; discountType?: Promotion["discountType"];
  promotionVehicleType?: Promotion["vehicleType"]; promotionCode?: string;
};
export const emptyFilters: PreviewFilters = { keyword: "", funding: "" };
export const vehicles: PreviewVehicle[] = [
  { id: 11, name: "Toyota Vios", plate: "51K-218.46", owner: "Nguyễn Minh An", type: "Car", brandId: 1, brand: "Toyota", modelId: 1, model: "Vios", variant: "1.5G CVT", city: "TP. Hồ Chí Minh" },
  { id: 12, name: "Honda City", plate: "30K-562.18", owner: "Trần Thu Hà", type: "Car", brandId: 2, brand: "Honda", modelId: 2, model: "City", variant: "RS", city: "Hà Nội" },
  { id: 13, name: "Mazda 3", plate: "43A-485.21", owner: "Lê Quốc Bảo", type: "Car", brandId: 3, brand: "Mazda", modelId: 3, model: "3", variant: "1.5 Premium", city: "Đà Nẵng" },
  { id: 14, name: "Kia Morning", plate: "51H-781.39", owner: "Phạm Hoàng Nam", type: "Car", brandId: 4, brand: "Kia", modelId: 4, model: "Morning", variant: "AT", city: "TP. Hồ Chí Minh" },
  { id: 15, name: "Yamaha Janus", plate: "59S2-245.68", owner: "Võ Thảo Vy", type: "Motorbike", brandId: 5, brand: "Yamaha", modelId: 5, model: "Janus", variant: "Tiêu chuẩn", city: "TP. Hồ Chí Minh" },
  { id: 16, name: "Toyota Corolla Cross", plate: "30L-329.65", owner: "Trần Thu Hà", type: "Car", brandId: 1, brand: "Toyota", modelId: 6, model: "Corolla Cross", variant: "1.8V", city: "Hà Nội" },
];
export const bookings: PreviewBooking[] = [
  { id: 2601, code: "MV-202611-2601", vehicleId: 11, createdAt: "2026-11-02", promotionUsedAt: "2026-11-02", promotion: "MOVE100", funding: "System", systemShare: 100000, ownerShare: 0, eligibleAt: "2026-11-06" },
  { id: 2602, code: "MV-202611-2602", vehicleId: 11, createdAt: "2026-11-05", promotionUsedAt: "2026-11-05", promotion: "DONGHANH", funding: "Shared", systemShare: 120000, ownerShare: 80000, eligibleAt: "2026-11-11" },
  { id: 2603, code: "MV-202611-2603", vehicleId: 12, createdAt: "2026-11-07", promotionUsedAt: "2026-11-07", promotion: "MOVE100", funding: "System", systemShare: 100000, ownerShare: 0, eligibleAt: "2026-11-12" },
  { id: 2604, code: "MV-202611-2604", vehicleId: 13, createdAt: "2026-11-10", promotionUsedAt: "2026-11-10", promotion: "DONGHANH", funding: "Shared", systemShare: 180000, ownerShare: 120000, eligibleAt: "2026-11-18" },
  { id: 2605, code: "MV-202611-2605", vehicleId: 14, createdAt: "2026-11-12", promotionUsedAt: "2026-11-12", promotion: "CHUYENDAU", funding: "System", systemShare: 200000, ownerShare: 0, eligibleAt: "2026-11-15" },
  { id: 2606, code: "MV-202611-2606", vehicleId: 15, createdAt: "2026-11-14", promotionUsedAt: "2026-11-14", promotion: "CHUXE50", funding: "Owner", systemShare: 0, ownerShare: 50000, eligibleAt: "2026-11-17" },
  { id: 2607, code: "MV-202611-2607", vehicleId: 12, createdAt: "2026-11-18", promotionUsedAt: "2026-11-18", promotion: "DONGHANH", funding: "Shared", systemShare: 120000, ownerShare: 80000, eligibleAt: "2026-11-20", cancelledAt: "2026-11-23", recoveryAt: "2026-11-23" },
  { id: 2608, code: "MV-202611-2608", vehicleId: 16, createdAt: "2026-11-20", promotionUsedAt: "2026-11-20", promotion: "CHUYENDAU", funding: "System", systemShare: 200000, ownerShare: 0 },
  { id: 2609, code: "MV-202611-2609", vehicleId: 13, createdAt: "2026-11-21", promotionUsedAt: "2026-11-21", promotion: "MOVE100", funding: "System", systemShare: 100000, ownerShare: 0, cancelledAt: "2026-11-22" },
  { id: 2610, code: "MV-202611-2610", vehicleId: 16, createdAt: "2026-11-22", promotionUsedAt: "2026-11-22", promotion: "DONGHANH", funding: "Shared", systemShare: 180000, ownerShare: 120000, eligibleAt: "2026-11-25", unverifiedPaid: 180000 },
  { id: 2611, code: "MV-202611-2611", vehicleId: 11, createdAt: "2026-11-23", systemShare: 0, ownerShare: 0, eligibleAt: "2026-11-27" },
  { id: 2612, code: "MV-202611-2612", vehicleId: 15, createdAt: "2026-11-24", promotionUsedAt: "2026-11-24", promotion: "MOVE100", funding: "System", systemShare: 100000, ownerShare: 0, eligibleAt: "2026-11-28" },
  { id: 2513, code: "MV-202610-2513", vehicleId: 11, createdAt: "2026-10-24", promotionUsedAt: "2026-10-24", promotion: "MOVE100", funding: "System", systemShare: 100000, ownerShare: 0, eligibleAt: "2026-10-29" },
];
export const cashEvents: CashEvent[] = [
  { id: "F-2601", bookingId: 2601, date: "2026-11-06", kind: "fee", amount: 240000 },
  { id: "S-2601", bookingId: 2601, date: "2026-11-06", kind: "subsidy", amount: 100000 },
  { id: "F-2602", bookingId: 2602, date: "2026-11-11", kind: "fee", amount: 360000 },
  { id: "S-2602", bookingId: 2602, date: "2026-11-11", kind: "subsidy", amount: 120000 },
  { id: "F-2603", bookingId: 2603, date: "2026-11-12", kind: "fee", amount: 210000 },
  { id: "S-2603", bookingId: 2603, date: "2026-11-12", kind: "subsidy", amount: 100000 },
  { id: "F-2604", bookingId: 2604, date: "2026-11-18", kind: "fee", amount: 320000 },
  { id: "F-2605", bookingId: 2605, date: "2026-11-15", kind: "fee", amount: 90000 },
  { id: "S-2605", bookingId: 2605, date: "2026-11-15", kind: "subsidy", amount: 200000 },
  { id: "F-2606", bookingId: 2606, date: "2026-11-17", kind: "fee", amount: 60000 },
  { id: "S-2607", bookingId: 2607, date: "2026-11-20", kind: "subsidy", amount: 120000 },
  { id: "F-2610", bookingId: 2610, date: "2026-11-25", kind: "fee", amount: 360000 },
  { id: "F-2611", bookingId: 2611, date: "2026-11-27", kind: "fee", amount: 180000 },
  { id: "F-2612", bookingId: 2612, date: "2026-11-28", kind: "fee", amount: 40000 },
  { id: "S-2612", bookingId: 2612, date: "2026-11-28", kind: "subsidy", amount: 100000 },
  { id: "F-2513", bookingId: 2513, date: "2026-10-29", kind: "fee", amount: 200000 },
  { id: "S-2513", bookingId: 2513, date: "2026-11-03", kind: "subsidy", amount: 100000 },
];
export const fundingLabels: Record<Funding, string> = { System: "Hệ thống tài trợ", Shared: "Đồng tài trợ", Owner: "Chủ xe tài trợ" };
export const heldExample = { bookingId: 2608, heldAt: "2026-11-20", amount: 800000, plannedFee: 240000, ownerAmount: 560000 };
export const payoutExamples = [{ id: "P-1101", bookingId: 2601, date: "2026-11-12", amount: 600000 }, { id: "P-1102", bookingId: 2603, date: "2026-11-19", amount: 900000 }];
export const stateLabels = { paid: "Đã chi", pending: "Chờ chi", reserved: "Đang cam kết", recovery: "Chờ thu hồi", cancelled: "Đã hủy nghĩa vụ", review: "Cần đối soát", owner: "Chủ xe chịu", none: "Không dùng KM" };
export type RowState = keyof typeof stateLabels;
export const money = (amount: number) => `${new Intl.NumberFormat("vi-VN").format(amount)}đ`;
export const shortDate = (date: string) => date.split("-").reverse().join("/");
export const sum = <T,>(items: T[], pick: (row: T) => number) => items.reduce((total, row) => total + pick(row), 0);
export const inRange = (date: string, range: DateRange) => date >= range.from && date <= range.to;
export const vehicleFor = (booking: PreviewBooking) => vehicles.find(vehicle => vehicle.id === booking.vehicleId)!;
export const promotionFor = (booking: PreviewBooking) => promotionCatalog.find(promotion => promotion.code === booking.promotion);
export const promotionOffer = (promotion: PreviewPromotion) => promotion.discountType === "Percentage"
  ? `Giảm ${promotion.discountValue}%${promotion.maxDiscountAmount ? ` · Tối đa ${money(promotion.maxDiscountAmount)}` : ""}`
  : `Giảm ${money(promotion.discountValue)}`;
export const options: VehicleScopeOptions = {
  vehicleTypes: ["Car", "Motorbike"],
  brands: vehicles.filter((v, index, all) => all.findIndex(other => other.brandId === v.brandId) === index).map(v => ({ id: v.brandId, name: v.brand, vehicleType: v.type })),
  models: vehicles.map(v => ({ id: v.modelId, name: v.model, brandId: v.brandId })),
  cities: [...new Set(vehicles.map(v => v.city))].sort(),
};
export function bookingAmounts(booking: PreviewBooking, range: DateRange) {
  const events = cashEvents.filter(event => event.bookingId === booking.id);
  const paidBeforeEnd = sum(events.filter(event => event.kind === "subsidy" && event.date <= range.to), event => event.amount);
  const fees = sum(events.filter(event => event.kind === "fee" && inRange(event.date, range)), event => event.amount);
  const spent = sum(events.filter(event => event.kind === "subsidy" && inRange(event.date, range)), event => event.amount);
  const exists = booking.createdAt <= range.to;
  const cancelled = exists && !!booking.cancelledAt && booking.cancelledAt <= range.to;
  const eligible = exists && !!booking.eligibleAt && booking.eligibleAt <= range.to;
  const review = eligible && !!booking.unverifiedPaid && paidBeforeEnd === 0 && !cancelled;
  const pending = exists && eligible && !cancelled && !review ? Math.max(0, booking.systemShare - paidBeforeEnd) : 0;
  const reserved = exists && !eligible && !cancelled ? booking.systemShare : 0;
  const recovery = exists && booking.recoveryAt && booking.recoveryAt <= range.to ? paidBeforeEnd : 0;
  const state: RowState = review ? "review" : recovery ? "recovery" : cancelled ? "cancelled" : paidBeforeEnd ? "paid" : pending ? "pending" : reserved ? "reserved" : booking.funding === "Owner" ? "owner" : "none";
  return { fees, spent, pending, reserved, recovery, review: review ? booking.unverifiedPaid! : 0,
    cancelled: cancelled && !paidBeforeEnd ? booking.systemShare : 0, state, net: fees - spent };
}
export type PreviewRow = PreviewBooking & ReturnType<typeof bookingAmounts>;
export function filteredRows(range: DateRange, filters: PreviewFilters): PreviewRow[] {
  const keyword = filters.keyword.trim().toLocaleLowerCase("vi-VN");
  return bookings.filter(booking => {
    const vehicle = vehicleFor(booking);
    const promotion = promotionFor(booking);
    const amounts = bookingAmounts(booking, range);
    const relevant = booking.createdAt <= range.to && (inRange(booking.createdAt, range)
      || (!!booking.promotionUsedAt && inRange(booking.promotionUsedAt, range))
      || cashEvents.some(event => event.bookingId === booking.id && inRange(event.date, range))
      || amounts.pending > 0 || amounts.reserved > 0 || amounts.recovery > 0 || amounts.review > 0);
    return relevant && (!filters.vehicleType || vehicle.type === filters.vehicleType)
      && (!filters.brandId || vehicle.brandId === filters.brandId) && (!filters.modelId || vehicle.modelId === filters.modelId)
      && (!filters.city || vehicle.city === filters.city) && (!filters.funding || booking.funding === filters.funding)
      && (!filters.promotionScope || promotion?.scope === filters.promotionScope)
      && (!filters.discountType || promotion?.discountType === filters.discountType)
      && (!filters.promotionVehicleType || promotion?.vehicleType === filters.promotionVehicleType)
      && (!filters.promotionCode || promotion?.code === filters.promotionCode)
      && (!keyword || `${booking.code} ${booking.promotion ?? ""} ${vehicle.name} ${vehicle.plate} ${vehicle.owner}`.toLocaleLowerCase("vi-VN").includes(keyword));
  }).map(booking => ({ ...booking, ...bookingAmounts(booking, range) }));
}
export function totals(rows: PreviewRow[]) {
  return { fees: sum(rows, row => row.fees), spent: sum(rows, row => row.spent), pending: sum(rows, row => row.pending),
    reserved: sum(rows, row => row.reserved), recovery: sum(rows, row => row.recovery), review: sum(rows, row => row.review),
    net: sum(rows, row => row.net) };
}
export function promotionRowsForState(rows: PreviewRow[], state: string) {
  return rows.filter(row => row.promotion && (!state || (state === "paid" ? row.spent > 0 : row.state === state)));
}
export function campaignRows(rows: PreviewRow[], range: DateRange, sort: PromotionSort = "usageDesc") {
  const codes = [...new Set(rows.filter(row => row.promotion).map(row => row.promotion!))];
  return codes.map(code => {
    const items = rows.filter(row => row.promotion === code);
    const used = items.filter(row => row.promotionUsedAt && inRange(row.promotionUsedAt, range));
    const cancelledUses = used.filter(row => row.cancelledAt && row.cancelledAt <= range.to).length;
    return { code, promotion: promotionFor(items[0])!, items, ...totals(items), uses: used.length,
      cancelledUses, validUses: used.length - cancelledUses };
  }).sort((a, b) => {
    const difference = sort === "usageAsc" ? a.uses - b.uses : sort === "spentDesc" ? b.spent - a.spent
      : sort === "pendingDesc" ? b.pending - a.pending : sort === "validUsageDesc" ? b.validUses - a.validUses
        : sort === "codeAsc" ? 0 : b.uses - a.uses;
    return difference || a.code.localeCompare(b.code, "vi");
  });
}
export function vehicleRows(rows: PreviewRow[]) {
  return vehicles.map(vehicle => {
    const items = rows.filter(row => row.vehicleId === vehicle.id);
    return { ...vehicle, ...totals(items), bookings: items.filter(row => row.fees > 0 || row.spent > 0).length, items };
  }).filter(vehicle => vehicle.items.length).sort((a, b) => b.spent - a.spent || a.id - b.id);
}
export function periodRows(rows: PreviewRow[], range: DateRange) {
  const ids = new Set(rows.map(row => row.id));
  const groups = new Map<string, { fees: number; spent: number }>();
  for (const event of cashEvents.filter(event => ids.has(event.bookingId) && inRange(event.date, range))) {
    const values = groups.get(event.date) ?? { fees: 0, spent: 0 };
    values[event.kind === "fee" ? "fees" : "spent"] += event.amount;
    groups.set(event.date, values);
  }
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, values]) => ({ key: date, label: date.slice(8) + "/" + date.slice(5, 7), ...values }));
}
