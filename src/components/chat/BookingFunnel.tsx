import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { getConversationState, getDraft, patchDraft, prepareDraft, type AssistantBookingState, type AssistantCoords, type BookingDraft, type DraftSlots, type ResourceCard } from "@/features/assistant/assistantService";
import { getApiErrorMessage } from "@/services/apiClient";
import { BookingPaymentCard, QuoteCard } from "./AssistantBookingCards";
import AddressAutocomplete from "@/features/locations/components/AddressAutocomplete";
import { calcDeliveryPreview, effectiveDeliveryConfig } from "@/features/locations/utils/delivery";
import { getDeliveryConfig, type DeliveryConfig } from "@/features/systemConfig/configService";
import { getPublicVehicleById } from "@/features/vehicles/services/publicVehicleService";
import { getActivePromotions } from "@/features/promotions/services/promotionService";
import type { Promotion } from "@/features/promotions/types";
import { getVoucherWallet } from "@/features/voucherClaims/services/voucherClaimService";
import type { VoucherClaimResponse } from "@/features/voucherClaims/types";

const money = (value: number) => new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(value);
const promoText = (discountType: string, discountValue: number, max?: number | null) =>
  discountType === "Percentage" || discountType === "Percent"
    ? `Giảm ${discountValue}%${max ? ` (tối đa ${money(max)})` : ""}`
    : `Giảm ${money(discountValue ?? 0)}`;

const steps = ["Ngày thuê", "Chọn xe", "Khuyến mãi", "Nhận xe", "Xác nhận"];
const inputClass = "mt-1 w-full rounded-lg border border-neutral-200 bg-white p-2 text-sm dark:border-neutral-700 dark:bg-neutral-800";
const localDate = (iso?: string | null) => {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export default function BookingFunnel({ conversationId, vehicles, revision, onClose, onNavigate }: {
  conversationId: string; vehicles: ResourceCard[]; revision: number; onClose: () => void; onNavigate: () => void;
}) {
  const navigate = useNavigate();
  const edits = useRef<Partial<DraftSlots>>({});
  const saving = useRef(false);
  const savedVersion = useRef(0);
  const started = useRef(false);
  const [draft, setDraft] = useState<BookingDraft | null>(null);
  const [slots, setSlots] = useState<DraftSlots>({});
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [vouchers, setVouchers] = useState<VoucherClaimResponse[] | null>(null);
  const [promos, setPromos] = useState<Promotion[] | null>(null);
  const [pickupCoords, setPickupCoords] = useState<AssistantCoords | null>(null);
  const [returnCoords, setReturnCoords] = useState<AssistantCoords | null>(null);
  const [vehiclePos, setVehiclePos] = useState<{ address: string; latitude: number | null; longitude: number | null; deliveryFreeRadiusKm: number | null; deliveryFeePerKm: number | null; deliveryMaxRadiusKm: number | null } | null>(null);
  const [deliveryConfig, setDeliveryConfig] = useState<DeliveryConfig>({ freeKm: 5, perKm: 10000, maxKm: 50 });
  useEffect(() => {
    const abort = new AbortController();
    getDraft(conversationId, abort.signal).then(async current => {
      if (abort.signal.aborted) return;
      const state = !current?.slots.startAt || !current?.slots.endAt ? await getConversationState(conversationId, abort.signal) : null;
      if (abort.signal.aborted) return;
      if (saving.current || (current?.version ?? 0) < savedVersion.current) return;
      savedVersion.current = current?.version ?? 0;
      setDraft(previous => previous && current && previous.version >= current.version ? previous : current);
      const merged = { ...current?.slots, startAt: current?.slots.startAt ?? state?.activeFilters.startAt as string | undefined, endAt: current?.slots.endAt ?? state?.activeFilters.endAt as string | undefined, vehicleId: current?.slots.vehicleId ?? state?.focusVehicleId, ...edits.current };
      setSlots(merged); setLoaded(true);
      if (!started.current) {
        started.current = true;
        if (merged.startAt && merged.endAt && merged.vehicleId) setStep(2);
      }
    }).catch(err => { if (!abort.signal.aborted) setError(getApiErrorMessage(err, "Chưa tải được thông tin đặt xe.")); });
    return () => abort.abort();
  }, [conversationId, revision]);
  function edit(patch: Partial<DraftSlots>) { edits.current = { ...edits.current, ...patch }; setSlots(current => ({ ...current, ...patch })); }
  useEffect(() => {
    if (step !== 2 || vouchers !== null) return;
    getVoucherWallet().then(all => setVouchers(all.filter(v => !v.usedAt))).catch(() => setVouchers([]));
    getActivePromotions().then(setPromos).catch(() => setPromos([]));
  }, [step, vouchers]);
  const placeVehicle = useRef<number | null>(null);
  useEffect(() => {
    getDeliveryConfig().then(setDeliveryConfig).catch(() => {});
  }, []);
  useEffect(() => {
    if (step !== 3 || !slots.vehicleId || placeVehicle.current === slots.vehicleId) return;
    placeVehicle.current = slots.vehicleId;
    getPublicVehicleById(slots.vehicleId)
      .then(v => setVehiclePos({ address: v.address ?? "", latitude: v.latitude ?? null, longitude: v.longitude ?? null, deliveryFreeRadiusKm: v.deliveryFreeRadiusKm ?? null, deliveryFeePerKm: v.deliveryFeePerKm ?? null, deliveryMaxRadiusKm: v.deliveryMaxRadiusKm ?? null }))
      .catch(() => setVehiclePos(null));
  }, [step, slots.vehicleId]);
  const deliveryPreview = slots.pickupMode === "delivery" && vehiclePos
    ? calcDeliveryPreview(vehiclePos.latitude, vehiclePos.longitude, pickupCoords, effectiveDeliveryConfig(vehiclePos, deliveryConfig))
    : null;
  function goToBooking() {
    if (!slots.vehicleId || !slots.startAt || !slots.endAt) return;
    const params = new URLSearchParams({ vehicleId: String(slots.vehicleId), startDate: localDate(slots.startAt), endDate: localDate(slots.endAt) });
    const state: AssistantBookingState = { assistantBooking: slots, pickupCoords, returnCoords };
    navigate(`/customer/bookings/new?${params}`, { state });
    onNavigate();
  }
  async function next() {
    if (saving.current) return;
    if (step === 0 && (!slots.startAt || !slots.endAt || new Date(slots.endAt) <= new Date(slots.startAt))) { setError("Chọn ngày nhận và ngày trả hợp lệ."); return; }
    if (step === 1 && !slots.vehicleId) { setError("Bạn chọn một xe để tiếp tục nhé."); return; }
    if (step === 3 && !slots.pickupMode) { setError("Chọn cách nhận xe nhé."); return; }
    saving.current = true; setBusy(true); setError("");
    try {
      const changed = Object.fromEntries(Object.entries(slots).filter(([key, value]) => value !== draft?.slots[key as keyof DraftSlots])) as Partial<DraftSlots>;
      let saved = Object.keys(changed).length || !draft ? await patchDraft(conversationId, draft?.version ?? 0, changed) : draft;
      // Giao xe chưa có báo giá trong chat (server chỉ báo giá nhận tại xe).
      // Bỏ qua prepare để khách sang trang đặt xe tính phí giao xe đầy đủ.
      if (step === 3 && slots.pickupMode !== "delivery") saved = await prepareDraft(conversationId, saved.version);
      savedVersion.current = saved.version; edits.current = {}; setDraft(saved); setSlots(saved.slots); setStep(step + 1);
    } catch (err) {
      setError(getApiErrorMessage(err, "Thông tin đã thay đổi hoặc chưa hợp lệ. Vui lòng kiểm tra lại."));
      const latest = await getDraft(conversationId).catch(() => null);
      if (latest) { savedVersion.current = latest.version; setDraft(latest); setSlots({ ...latest.slots, ...edits.current }); }
    } finally { saving.current = false; setBusy(false); }
  }
  return <section role="dialog" aria-label="Đặt xe nhanh" className="absolute bottom-[72px] right-0 flex h-[min(640px,calc(100dvh-116px))] w-[min(400px,calc(100vw-40px))] flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white text-neutral-900 shadow-xl dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100">
    <header className="flex items-center justify-between border-b border-neutral-100 px-4 py-3 dark:border-neutral-700"><h2 className="text-sm font-semibold">Đặt xe nhanh</h2><button onClick={onClose} className="px-2 py-1 text-sm text-neutral-500 dark:text-neutral-400">Đóng</button></header>
    <ol className="flex gap-1 overflow-x-auto border-b px-3 py-2">{steps.map((label, index) => <li key={label} className={"whitespace-nowrap rounded-full px-2 py-1 text-[11px] " + (step === index ? "bg-violet-700 text-white" : "bg-neutral-100")}>{index + 1}. {label}</li>)}</ol>
    <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs text-rose-800">{error}</p>}
      <fieldset disabled={busy} className="min-w-0 space-y-3">
      {!loaded ? <Loader2 className="animate-spin text-violet-700" /> : draft?.bookingId ? <BookingPaymentCard conversationId={conversationId} bookingId={draft.bookingId} /> : <>
        {step === 0 && <><label className="block text-sm">Ngày nhận<input type="datetime-local" value={localDate(slots.startAt)} onChange={e => edit({ startAt: e.target.value ? new Date(e.target.value).toISOString() : null })} className={inputClass} /></label>
          <label className="block text-sm">Ngày trả<input type="datetime-local" value={localDate(slots.endAt)} onChange={e => edit({ endAt: e.target.value ? new Date(e.target.value).toISOString() : null })} className={inputClass} /></label>
          {slots.startAt && slots.endAt && <p className="text-xs text-violet-700">Đã điền sẵn ngày từ đoạn chat — bạn kiểm tra lại nhé.</p>}</>}
        {step === 1 && <>{vehicles.length === 0 && <p className="text-sm text-neutral-500">Nhờ trợ lý tìm xe trong chat; xe tìm được sẽ xuất hiện ở đây.</p>}
          {slots.vehicleId && !vehicles.some(vehicle => vehicle.id === slots.vehicleId) && <p className="text-xs text-violet-700">Đã chọn xe #{slots.vehicleId} từ đoạn chat.</p>}
          {vehicles.map(vehicle => <button key={vehicle.id} onClick={() => edit({ vehicleId: vehicle.id })} className={"block w-full rounded-lg border p-3 text-left text-sm " + (slots.vehicleId === vehicle.id ? "border-violet-600 bg-violet-50" : "border-neutral-200")}>
            <span className="font-semibold">{vehicle.brandName} {vehicle.modelName}</span><span className="mt-1 block text-xs text-neutral-500">{vehicle.areaName}</span></button>)}</>}
        {step === 2 && <><label className="block text-sm">Mã khuyến mãi (nếu có)<input value={slots.promoCode ?? ""} onChange={e => edit({ promoCode: e.target.value.toUpperCase() || null })} maxLength={50} className={inputClass} /></label><p className="text-xs text-neutral-500">Mã sẽ được kiểm tra trên tổng tiền thuê ở bước báo giá.</p>
          {vouchers && vouchers.length > 0 && <div className="space-y-1.5"><p className="text-xs font-semibold text-neutral-700">Ví voucher của bạn</p>
            {vouchers.slice(0, 6).map(v => <button key={v.id} type="button" onClick={() => edit({ promoCode: v.code })} className={"block w-full rounded-lg border p-2 text-left text-xs " + (slots.promoCode === v.code ? "border-violet-600 bg-violet-50" : "border-neutral-200")}>
              <span className="font-semibold text-violet-800">{v.code}</span><span className="ml-2 text-neutral-600">{promoText(v.discountType, v.discountValue, v.maxDiscountAmount)}</span></button>)}</div>}
          {promos && promos.length > 0 && <div className="space-y-1.5"><p className="text-xs font-semibold text-neutral-700">Mã đang chạy</p>
            {promos.slice(0, 6).map(p => <button key={p.id} type="button" onClick={() => edit({ promoCode: p.code })} className={"block w-full rounded-lg border p-2 text-left text-xs " + (slots.promoCode === p.code ? "border-violet-600 bg-violet-50" : "border-neutral-200")}>
              <span className="font-semibold text-violet-800">{p.code}</span><span className="ml-2 text-neutral-600">{promoText(p.discountType, p.discountValue, p.maxDiscountAmount)}</span></button>)}
            <Link to="/customer/voucher-hunt" onClick={onNavigate} className="inline-block text-xs font-semibold text-violet-700">Săn thêm mã</Link></div>}
          {vouchers !== null && promos !== null && vouchers.length === 0 && promos.length === 0 && <p className="text-xs text-neutral-500">Hiện chưa có mã nào. <Link to="/customer/voucher-hunt" onClick={onNavigate} className="font-semibold text-violet-700">Săn mã mới</Link></p>}</>}
        {step === 3 && <><label className="block text-sm">Cách nhận xe<select value={slots.pickupMode ?? ""} onChange={e => {
              const mode = e.target.value as DraftSlots["pickupMode"];
              if (mode === "self_pickup" && vehiclePos?.address) {
                edit({ pickupMode: mode, pickupAddress: vehiclePos.address });
                setPickupCoords(vehiclePos.latitude != null && vehiclePos.longitude != null ? { lat: vehiclePos.latitude, lng: vehiclePos.longitude } : null);
              } else edit({ pickupMode: mode });
            }} className={inputClass}><option value="">Chọn cách nhận</option><option value="self_pickup">Tự đến nhận tại chủ xe</option><option value="delivery">Giao xe tận nơi</option></select></label>
          {slots.pickupMode === "self_pickup" && vehiclePos?.address && <p className="text-xs text-neutral-600">Nhận tại: {vehiclePos.address}</p>}
          {slots.pickupMode === "delivery" && <AddressAutocomplete value={slots.pickupAddress ?? ""} onChange={value => edit({ pickupAddress: value || null })} onManualChange={() => setPickupCoords(null)}
            onSelect={addr => { edit({ pickupAddress: addr.address }); setPickupCoords(addr.latitude != null && addr.longitude != null ? { lat: addr.latitude, lng: addr.longitude } : null); }}
            label="Địa chỉ giao xe" placeholder="Nhập địa chỉ giao xe" />}
          {slots.pickupMode === "delivery" && pickupCoords && deliveryPreview && (deliveryPreview.overMax
            ? <p className="rounded-lg bg-rose-50 p-2 text-xs text-rose-800">Điểm giao cách vị trí xe {deliveryPreview.distanceKm} km, vượt quá {deliveryConfig.maxKm} km cho phép. Bạn chọn điểm gần hơn nhé.</p>
            : <p className="rounded-lg bg-slate-50 p-2 text-xs text-slate-600">Cách vị trí xe <strong>{deliveryPreview.distanceKm} km</strong>{deliveryPreview.fee > 0 ? <> · Phí giao xe dự kiến <strong>{money(deliveryPreview.fee)}</strong></> : <> · <span className="font-medium text-violet-700">Miễn phí giao (trong {deliveryConfig.freeKm} km)</span></>}</p>)}
          {slots.pickupMode === "delivery" && (slots.pickupAddress ?? "").trim() && !pickupCoords && <p className="text-xs font-medium text-amber-600">Bạn chọn địa chỉ từ danh sách gợi ý để tính phí giao xe nhé.</p>}
          <AddressAutocomplete value={slots.returnAddress ?? ""} onChange={value => edit({ returnAddress: value || null })} onManualChange={() => setReturnCoords(null)}
            onSelect={addr => { edit({ returnAddress: addr.address }); setReturnCoords(addr.latitude != null && addr.longitude != null ? { lat: addr.latitude, lng: addr.longitude } : null); }}
            label="Địa chỉ trả xe (tuỳ chọn)" placeholder="Để trống nếu trả cùng địa chỉ nhận" />
          <label className="block text-sm">Ghi chú<input value={slots.customerNote ?? ""} onChange={e => edit({ customerNote: e.target.value })} maxLength={500} className={inputClass} /></label></>}
        {step === 4 && draft && <>{draft.quote && <QuoteCard quote={draft.quote} />}
          {slots.pickupMode === "delivery" && !draft.quote && <p className="rounded-lg bg-slate-50 p-2 text-xs leading-5 text-slate-600">Giao xe tận nơi{deliveryPreview && !deliveryPreview.overMax ? <> · phí giao dự kiến <strong>{money(deliveryPreview.fee)}</strong></> : null}. Tổng chính xác (gồm phí giao xe) sẽ được tính ở trang đặt xe.</p>}
          <p className="text-xs leading-5 text-neutral-500">Thông tin đã chọn sẽ được điền sẵn trên trang đặt xe để bạn kiểm tra và tiếp tục thanh toán.</p><button type="button" onClick={goToBooking} className="w-full rounded-lg bg-violet-600 px-4 py-3 text-sm font-semibold text-white shadow-md transition-colors hover:bg-violet-500">Đặt xe</button></>}
      </>}
      </fieldset>
    </div>
    {loaded && !draft?.bookingId && <footer className="flex justify-between border-t p-4"><button disabled={step === 0 || busy} onClick={() => setStep(step - 1)} className="text-sm text-neutral-600 disabled:opacity-40">Quay lại</button>{step < 4 && <button disabled={busy} onClick={() => void next()} className="rounded-lg bg-violet-700 px-4 py-2 text-sm text-white disabled:opacity-40">{busy ? "Đang lưu…" : "Tiếp tục"}</button>}</footer>}
  </section>;
}
