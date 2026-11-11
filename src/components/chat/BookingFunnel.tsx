import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { getConversationState, getDraft, patchDraft, prepareDraft, type BookingDraft, type DraftSlots, type ResourceCard } from "@/features/assistant/assistantService";
import { getApiErrorMessage } from "@/services/apiClient";
import { BookingPaymentCard, ConfirmationCard } from "./AssistantBookingCards";
import { bookingPeriodFromCard } from "@/features/assistant/assistantProtocol";
import AddressAutocomplete from "@/features/locations/components/AddressAutocomplete";
import { getActivePromotions } from "@/features/promotions/services/promotionService";
import type { Promotion } from "@/features/promotions/types";

const steps = ["Ngày thuê", "Khuyến mãi", "Nhận xe", "Xác nhận"];
const inputClass = "mt-1 w-full min-w-0 max-w-full rounded-lg border border-ui-border p-2 text-sm";
const localParts = (iso?: string | null) => {
  if (!iso) return { date: "", time: "" };
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return { date: iso, time: "" };
  const value = new Date(iso);
  if (!Number.isFinite(value.getTime())) return { date: "", time: "" };
  const local = new Date(value.getTime() - value.getTimezoneOffset() * 60000).toISOString();
  return { date: local.slice(0, 10), time: local.slice(11, 16) };
};
const toInstant = (parts: { date: string; time: string }) => {
  if (!parts.date || !parts.time) return null;
  const value = new Date(`${parts.date}T${parts.time}`);
  return Number.isFinite(value.getTime()) ? value.toISOString() : null;
};

export default function BookingFunnel({ conversationId, vehicle, initialPeriod, revision, onClose, onBooked }: {
  conversationId: string; vehicle: ResourceCard; initialPeriod: { startAt?: string; endAt?: string }; revision: number; onClose: () => void; onBooked?: (bookingId: number) => void;
}) {
  const [draft, setDraft] = useState<BookingDraft | null>(null);
  const [slots, setSlots] = useState<DraftSlots>({});
  const [dates, setDates] = useState({ startAt: localParts(null), endAt: localParts(null) });
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [promoLoading, setPromoLoading] = useState(false);
  const [promoError, setPromoError] = useState("");
  const [promoRetry, setPromoRetry] = useState(0);
  useEffect(() => {
    if (step !== 1) return;
    let active = true;
    setPromoLoading(true); setPromoError("");
    getActivePromotions(vehicle.id).then(items => {
      if (active) setPromotions(Array.isArray(items) ? items : []);
    }).catch(() => { if (active) setPromoError("Chưa tải được danh sách khuyến mãi."); })
      .finally(() => { if (active) setPromoLoading(false); });
    return () => { active = false; };
  }, [step, promoRetry, vehicle.id]);
  const lock = useRef(false);
  const dirty = useRef(false);
  const hydrated = useRef(false);
  const savedVersion = useRef(0);
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.focus({ preventScroll: true });
    return () => { if (previous?.isConnected) previous.focus({ preventScroll: true }); };
  }, []);
  useEffect(() => {
    // Disabling/removing the Next button can move focus to the document body.
    // Keep keyboard interaction in this form after every step transition.
    if (!busy && panel.current && !panel.current.contains(document.activeElement))
      panel.current.focus({ preventScroll: true });
  }, [busy, step]);
  useEffect(() => {
    const abort = new AbortController();
    getDraft(conversationId, abort.signal).then(async current => {
      if (abort.signal.aborted) return;
      const state = await getConversationState(conversationId, abort.signal).catch(() => null);
      if (abort.signal.aborted || dirty.current || lock.current) return;
      if ((current?.version ?? 0) < savedVersion.current) return;
      savedVersion.current = current?.version ?? 0;
      setDraft(previous => previous?.version === current?.version && previous?.confirmToken ? previous : current);
      const period = { ...bookingPeriodFromCard(state?.activeFilters), ...bookingPeriodFromCard(current?.slots) };
      // Chat may know the day only. Do not erase a clock already saved by the
      // customer, and do not reapply the original suggestion on realtime refresh.
      if (!hydrated.current) for (const key of ["startAt", "endAt"] as const) {
        const suggestion = initialPeriod[key];
        if (suggestion && !(suggestion.length === 10 && localParts(period[key]).date === suggestion && localParts(period[key]).time))
          period[key] = suggestion;
      }
      for (const key of ["startAt", "endAt"] as const) {
        if (!current?.slots[key] && !initialPeriod[key] && state?.slotEvidence?.[key]?.precision === "DateOnly" && period[key])
          period[key] = new Date(period[key]!).toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
      }
      const fields = { startAt: localParts(period.startAt), endAt: localParts(period.endAt) };
      setDates(fields);
      hydrated.current = true;
      setSlots({ ...current?.slots, startAt: toInstant(fields.startAt), endAt: toInstant(fields.endAt), vehicleId: vehicle.id }); setLoaded(true);
    }).catch(err => { if (!abort.signal.aborted) setError(getApiErrorMessage(err, "Chưa tải được thông tin đặt xe.")); });
    return () => abort.abort();
  }, [conversationId, revision, vehicle.id, initialPeriod]);
  function edit(patch: Partial<DraftSlots>) { dirty.current = true; setSlots(current => ({ ...current, ...patch })); }
  function editDate(key: "startAt" | "endAt", part: "date" | "time", value: string) {
    const next = { ...dates[key], [part]: value };
    const updated = { ...dates, [key]: next };
    // Clear an incompatible return instead of silently inventing a new rental period.
    if (updated.startAt.date && updated.endAt.date && updated.endAt.date < updated.startAt.date)
      updated.endAt = { date: "", time: "" };
    else if (updated.startAt.date === updated.endAt.date && updated.startAt.time && updated.endAt.time && updated.endAt.time <= updated.startAt.time)
      updated.endAt = { ...updated.endAt, time: "" };
    setDates(updated);
    edit({ startAt: toInstant(updated.startAt), endAt: toInstant(updated.endAt) });
    setError("");
  }
  async function next() {
    if (lock.current) return;
    if (step === 0) {
      const missing = [!dates.startAt.date && "ngày nhận", !dates.startAt.time && "giờ nhận", !dates.endAt.date && "ngày trả", !dates.endAt.time && "giờ trả"].filter(Boolean);
      if (missing.length) { setError(`Bạn bổ sung ${missing.join(", ")} nhé; phần đã có vẫn được giữ nguyên.`); return; }
    }
    const start = Date.parse(slots.startAt ?? ""), end = Date.parse(slots.endAt ?? "");
    if (step === 0 && (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || start <= Date.now())) { setError("Chọn ngày nhận và ngày trả hợp lệ; ngày nhận phải ở tương lai."); return; }
    if (!slots.vehicleId || slots.vehicleId !== vehicle.id) { setError("Xe đã chọn thay đổi. Bạn đóng form và chọn lại xe nhé."); return; }
    if (step === 2 && (!slots.pickupMode || (slots.pickupMode === "delivery" && !slots.pickupAddress?.trim()))) { setError("Chọn cách nhận xe và nhập địa chỉ nếu cần giao xe."); return; }
    if (step === 2 && slots.pickupMode === "delivery" && (slots.pickupLatitude == null || slots.pickupLongitude == null)) { setError("Bạn chọn địa chỉ giao từ danh sách gợi ý để tính phí theo khoảng cách nhé."); return; }
    if (step === 2 && slots.returnAddress?.trim() && (slots.returnLatitude == null || slots.returnLongitude == null)) { setError("Bạn chọn địa chỉ trả từ danh sách gợi ý hoặc để trống để trả tại điểm nhận nhé."); return; }
    lock.current = true;
    setBusy(true); setError("");
    try {
      const changed = Object.fromEntries(Object.entries(slots).filter(([key, value]) => value !== draft?.slots[key as keyof DraftSlots])) as Partial<DraftSlots>;
      for (const [address, latitude, longitude] of [["pickupAddress", "pickupLatitude", "pickupLongitude"], ["returnAddress", "returnLatitude", "returnLongitude"]] as const)
        if ([address, latitude, longitude].some(key => key in changed)) { changed[latitude] = slots[latitude] ?? null; changed[longitude] = slots[longitude] ?? null; }
      let saved = Object.keys(changed).length || !draft ? await patchDraft(conversationId, draft?.version ?? 0, changed) : draft;
      savedVersion.current = saved.version;
      if (step === 2) {
        const missing = saved.missing ?? [];
        if (missing.length) {
          setDraft(saved); setSlots(saved.slots);
          setDates({ startAt: localParts(saved.slots.startAt), endAt: localParts(saved.slots.endAt) });
          setStep(missing.some(key => ["startAt", "endAt", "vehicleId"].includes(key)) ? 0 : 2);
          setError("Thông tin đặt xe còn thiếu: " + missing.map(key => ({ startAt: "ngày và giờ nhận", endAt: "ngày và giờ trả", vehicleId: "xe đã chọn", pickupMode: "cách nhận xe", pickupAddress: "địa chỉ giao xe", pickupCoordinates: "chọn địa chỉ giao từ gợi ý", returnCoordinates: "chọn địa chỉ trả từ gợi ý" })[key] ?? key).join(", ") + ". Bạn bổ sung phần này nhé.");
          return;
        }
        saved = await prepareDraft(conversationId, saved.version);
      }
      setDraft(saved); setSlots(saved.slots); dirty.current = false; setStep(step + 1);
      savedVersion.current = saved.version;
    } catch (err) {
      setError(getApiErrorMessage(err, "Thông tin đã thay đổi hoặc chưa hợp lệ. Vui lòng kiểm tra lại."));
      const latest = await getDraft(conversationId).catch(() => null);
      if (latest && latest.version >= savedVersion.current) { savedVersion.current = latest.version; setDraft(latest); setSlots({ ...latest.slots, vehicleId: vehicle.id }); setDates({ startAt: localParts(latest.slots.startAt), endAt: localParts(latest.slots.endAt) }); dirty.current = false; }
    } finally { lock.current = false; setBusy(false); }
  }
  return <section ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Đặt xe nhanh" onKeyDown={event => {
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); onClose(); }
    if (event.key !== "Tab") return;
    const focusable = Array.from(panel.current?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), a[href]') ?? []);
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && (document.activeElement === last || document.activeElement === panel.current)) { event.preventDefault(); first?.focus(); }
  }} className="absolute inset-0 z-20 flex min-h-0 min-w-0 flex-col overflow-hidden bg-surface-card text-text-primary outline-none">
    <header className="flex items-center justify-between border-b border-ui-border px-4 py-3"><h2 className="text-sm font-semibold">Đặt xe nhanh</h2><button onClick={onClose} className="px-2 py-1 text-sm text-text-muted">Đóng</button></header>
    <div aria-label="Xe đã chọn" className="border-b border-ui-border px-4 py-2.5"><p className="text-caption text-text-muted">Xe đã chọn</p><p className="break-words text-sm font-semibold">{vehicle.vehicleName || `${vehicle.brandName ?? ""} ${vehicle.modelName ?? ""}`.trim()}</p></div>
    <ol className="grid shrink-0 grid-cols-4 gap-1 border-b px-3 py-2">{steps.map((label, index) => <li key={label} aria-current={step === index ? "step" : undefined} className={"min-w-0 rounded-lg px-1 py-1 text-center text-[10px] leading-4 " + (step === index ? "bg-emerald-700 text-white" : "bg-surface-subtle")}>{index + 1}. {label}</li>)}</ol>
    <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs text-rose-800">{error}</p>}
      {!loaded ? <Loader2 className="animate-spin text-emerald-700" /> : draft?.bookingId ? draft.slots.vehicleId === vehicle.id ? <BookingPaymentCard conversationId={conversationId} bookingId={draft.bookingId} /> : <p className="text-sm">Hội thoại này đã có đơn thuê cho xe khác. Bạn mở cuộc trò chuyện mới để đặt xe này nhé.</p> : <>
        {step === 0 && <><p className="text-xs text-text-muted">Thông tin đã nói trong chat được điền sẵn. Bạn kiểm tra lại và bổ sung phần còn thiếu nhé.</p>
          {([['startAt', 'nhận'], ['endAt', 'trả']] as const).map(([key, label]) => <div key={key} className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,0.7fr)] gap-3"><label className="min-w-0 text-sm">Ngày {label}<input type="date" min={key === "endAt" ? dates.startAt.date || localParts(new Date().toISOString()).date : localParts(new Date().toISOString()).date} value={dates[key].date} onChange={e => editDate(key, "date", e.target.value)} className={inputClass} /></label><label className="min-w-0 text-sm">Giờ {label}<input type="time" min={key === "endAt" && dates.endAt.date === dates.startAt.date && dates.startAt.time ? new Date(Date.UTC(2000, 0, 1, 0, Math.min(1439, Number(dates.startAt.time.slice(0, 2)) * 60 + Number(dates.startAt.time.slice(3)) + 1))).toISOString().slice(11, 16) : undefined} value={dates[key].time} onChange={e => editDate(key, "time", e.target.value)} className={inputClass} /></label></div>)}
        </>}
        {step === 1 && <><div aria-label="Danh sách khuyến mãi" className="space-y-2">
          <p className="text-sm font-semibold">Khuyến mãi đang có</p>
          {promoLoading ? <p role="status" className="text-xs text-text-muted">Đang tải khuyến mãi…</p> : promoError ? <p className="text-xs text-rose-700">{promoError} <button onClick={() => setPromoRetry(value => value + 1)} className="underline">Tải lại</button></p> : promotions.length === 0 ? <p className="text-xs text-text-muted">Hiện chưa có khuyến mãi. Bạn vẫn có thể nhập mã riêng hoặc tiếp tục.</p> : promotions.map(promo => <button key={promo.id} type="button" aria-pressed={slots.promoCode === promo.code} onClick={() => edit({ promoCode: slots.promoCode === promo.code ? null : promo.code })} className={"w-full rounded-lg border p-3 text-left text-xs " + (slots.promoCode === promo.code ? "border-emerald-600 bg-emerald-50 text-emerald-900" : "border-ui-border")}>
            <span className="block font-semibold">{promo.code} — {promo.name}</span>
            <span className="mt-1 block">Giảm {promo.discountType === "Percentage" ? `${promo.discountValue}%` : `${promo.discountValue.toLocaleString("vi-VN")}đ`}{promo.maxDiscountAmount ? ` · Tối đa ${promo.maxDiscountAmount.toLocaleString("vi-VN")}đ` : ""}</span>
            {promo.minOrderAmount != null && <span className="mt-1 block">Đơn từ {promo.minOrderAmount.toLocaleString("vi-VN")}đ</span>}
            {promo.description && <span className="mt-1 block break-words">{promo.description}</span>}
            <span className="mt-1 block">{slots.promoCode === promo.code ? "Đã chọn · Bấm để bỏ" : "Chọn mã này"}</span>
          </button>)}
        </div><label className="block text-sm">Mã khuyến mãi (nếu có)<input value={slots.promoCode ?? ""} onChange={e => edit({ promoCode: e.target.value.toUpperCase() || null })} maxLength={50} className={inputClass} /></label><p className="text-xs text-text-muted">Mã sẽ được kiểm tra trên tổng tiền thuê ở bước báo giá.</p></>}
        {step === 2 && <><label className="block text-sm">Cách nhận xe<select value={slots.pickupMode ?? ""} onChange={e => edit({ pickupMode: e.target.value as DraftSlots["pickupMode"], pickupAddress: null, pickupLatitude: null, pickupLongitude: null })} className={inputClass}><option value="">Chọn cách nhận</option><option value="self_pickup">Tự đến nhận tại chủ xe</option><option value="delivery">Giao xe tận nơi — tính phí theo khoảng cách</option></select></label>
          {slots.pickupMode === "delivery" && <><AddressAutocomplete label="Địa chỉ giao" value={slots.pickupAddress ?? ""} disabled={busy}
            onChange={value => edit({ pickupAddress: value.slice(0, 500), pickupLatitude: null, pickupLongitude: null })}
            onManualChange={() => edit({ pickupLatitude: null, pickupLongitude: null })}
            onSelect={selected => edit({ pickupAddress: selected.address.slice(0, 500), pickupLatitude: selected.latitude, pickupLongitude: selected.longitude })} />
            <p className="text-xs text-text-muted">Phí giao dùng cùng cấu hình với booking thông thường và sẽ hiện trong báo giá trước khi xác nhận.</p></>}
          {(slots.pickupMode === "delivery" || slots.returnAddress) && <AddressAutocomplete label="Địa chỉ trả (nếu khác điểm nhận)" value={slots.returnAddress ?? ""} disabled={busy}
            onChange={value => edit({ returnAddress: value.slice(0, 500) || null, returnLatitude: null, returnLongitude: null })}
            onManualChange={() => edit({ returnLatitude: null, returnLongitude: null })}
            onSelect={selected => edit({ returnAddress: selected.address.slice(0, 500), returnLatitude: selected.latitude, returnLongitude: selected.longitude })} />}
          <label className="block text-sm">Ghi chú<input value={slots.customerNote ?? ""} onChange={e => edit({ customerNote: e.target.value })} maxLength={500} className={inputClass} /></label></>}
        {step === 3 && draft && <ConfirmationCard conversationId={conversationId} proposal={draft} onBooked={id => { onClose(); onBooked?.(id); }} />}
      </>}
    </div>
    {loaded && !draft?.bookingId && <footer className="flex shrink-0 justify-between border-t p-4"><button disabled={step === 0 || busy} onClick={() => setStep(step - 1)} className="text-sm text-text-secondary disabled:opacity-40">Quay lại</button>{step < 3 && <button disabled={busy} onClick={() => void next()} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm text-white disabled:opacity-40">{busy ? "Đang lưu…" : "Tiếp tục"}</button>}</footer>}
  </section>;
}
