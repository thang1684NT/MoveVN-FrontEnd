import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { getConversationState, getDraft, patchDraft, prepareDraft, type BookingDraft, type DraftSlots, type ResourceCard } from "@/features/assistant/assistantService";
import { getApiErrorMessage } from "@/services/apiClient";
import { BookingPaymentCard, ConfirmationCard } from "./AssistantBookingCards";

const steps = ["Ngày thuê", "Chọn xe", "Khuyến mãi", "Nhận xe", "Xác nhận"];
const inputClass = "mt-1 w-full rounded-lg border border-ui-border p-2 text-sm";
const localDate = (iso?: string | null) => {
  if (!iso) return "";
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export default function BookingFunnel({ conversationId, vehicles, revision, onClose }: {
  conversationId: string; vehicles: ResourceCard[]; revision: number; onClose: () => void;
}) {
  const [draft, setDraft] = useState<BookingDraft | null>(null);
  const [slots, setSlots] = useState<DraftSlots>({});
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const dirty = useRef(false);
  useEffect(() => {
    const abort = new AbortController();
    getDraft(conversationId, abort.signal).then(async current => {
      if (abort.signal.aborted) return;
      const state = current ? null : await getConversationState(conversationId, abort.signal);
      if (abort.signal.aborted || dirty.current) return;
      setDraft(previous => previous?.version === current?.version && previous?.confirmToken ? previous : current);
      setSlots(current?.slots ?? { startAt: state?.activeFilters.startAt as string | undefined, endAt: state?.activeFilters.endAt as string | undefined, vehicleId: state?.focusVehicleId }); setLoaded(true);
    }).catch(err => { if (!abort.signal.aborted) setError(getApiErrorMessage(err, "Chưa tải được thông tin đặt xe.")); });
    return () => abort.abort();
  }, [conversationId, revision]);
  function edit(patch: Partial<DraftSlots>) { dirty.current = true; setSlots(current => ({ ...current, ...patch })); }
  async function next() {
    if (lock.current) return;
    const start = Date.parse(slots.startAt ?? ""), end = Date.parse(slots.endAt ?? "");
    if (step === 0 && (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || start <= Date.now())) { setError("Chọn ngày nhận và ngày trả hợp lệ; ngày nhận phải ở tương lai."); return; }
    if (step === 1 && !slots.vehicleId) { setError("Bạn chọn một xe để tiếp tục nhé."); return; }
    if (step === 3 && (!slots.pickupMode || (slots.pickupMode === "delivery" && !slots.pickupAddress?.trim()))) { setError("Chọn cách nhận xe và nhập địa chỉ nếu cần giao xe."); return; }
    lock.current = true;
    setBusy(true); setError("");
    try {
      const changed = Object.fromEntries(Object.entries(slots).filter(([key, value]) => value !== draft?.slots[key as keyof DraftSlots])) as Partial<DraftSlots>;
      let saved = Object.keys(changed).length || !draft ? await patchDraft(conversationId, draft?.version ?? 0, changed) : draft;
      if (step === 3) saved = await prepareDraft(conversationId, saved.version);
      setDraft(saved); setSlots(saved.slots); dirty.current = false; setStep(step + 1);
    } catch (err) {
      setError(getApiErrorMessage(err, "Thông tin đã thay đổi hoặc chưa hợp lệ. Vui lòng kiểm tra lại."));
      const latest = await getDraft(conversationId).catch(() => null);
      if (latest) { setDraft(latest); setSlots(latest.slots); dirty.current = false; }
    } finally { lock.current = false; setBusy(false); }
  }
  return <section role="dialog" aria-label="Đặt xe nhanh" className="absolute bottom-[72px] right-0 flex h-[min(640px,calc(100dvh-116px))] w-[min(400px,calc(100vw-40px))] flex-col overflow-hidden rounded-lg border border-ui-border bg-surface-card text-text-primary shadow-xl">
    <header className="flex items-center justify-between border-b border-ui-border px-4 py-3"><h2 className="text-sm font-semibold">Đặt xe nhanh</h2><button onClick={onClose} className="px-2 py-1 text-sm text-text-muted">Đóng</button></header>
    <ol className="flex gap-1 overflow-x-auto border-b px-3 py-2">{steps.map((label, index) => <li key={label} className={"whitespace-nowrap rounded-full px-2 py-1 text-caption " + (step === index ? "bg-emerald-700 text-white" : "bg-surface-subtle")}>{index + 1}. {label}</li>)}</ol>
    <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs text-rose-800">{error}</p>}
      {!loaded ? <Loader2 className="animate-spin text-emerald-700" /> : draft?.bookingId ? <BookingPaymentCard conversationId={conversationId} bookingId={draft.bookingId} /> : <>
        {step === 0 && <><label className="block text-sm">Ngày nhận<input type="datetime-local" value={localDate(slots.startAt)} onChange={e => edit({ startAt: e.target.value ? new Date(e.target.value).toISOString() : null })} className={inputClass} /></label>
          <label className="block text-sm">Ngày trả<input type="datetime-local" value={localDate(slots.endAt)} onChange={e => edit({ endAt: e.target.value ? new Date(e.target.value).toISOString() : null })} className={inputClass} /></label></>}
        {step === 1 && <>{vehicles.length === 0 && <p className="text-sm text-text-muted">Nhờ trợ lý tìm xe trong chat; xe tìm được sẽ xuất hiện ở đây.</p>}
          {vehicles.map(vehicle => <button key={vehicle.id} onClick={() => edit({ vehicleId: vehicle.id })} className={"block w-full rounded-lg border p-3 text-left text-sm " + (slots.vehicleId === vehicle.id ? "border-emerald-600 bg-emerald-50" : "border-ui-border")}>
            <span className="font-semibold">{vehicle.brandName} {vehicle.modelName}</span><span className="mt-1 block text-xs text-text-muted">{vehicle.areaName}</span></button>)}</>}
        {step === 2 && <><label className="block text-sm">Mã khuyến mãi (nếu có)<input value={slots.promoCode ?? ""} onChange={e => edit({ promoCode: e.target.value.toUpperCase() || null })} maxLength={50} className={inputClass} /></label><p className="text-xs text-text-muted">Mã sẽ được kiểm tra trên tổng tiền thuê ở bước báo giá.</p></>}
        {step === 3 && <><label className="block text-sm">Cách nhận xe<select value={slots.pickupMode ?? ""} onChange={e => edit({ pickupMode: e.target.value as DraftSlots["pickupMode"] })} className={inputClass}><option value="">Chọn cách nhận</option><option value="self_pickup">Tự đến nhận tại chủ xe</option><option value="delivery">Giao xe — cần nhân viên báo phí</option></select></label>
          {slots.pickupMode === "delivery" && <label className="block text-sm">Địa chỉ giao<input value={slots.pickupAddress ?? ""} onChange={e => edit({ pickupAddress: e.target.value })} maxLength={500} className={inputClass} /></label>}
          <label className="block text-sm">Ghi chú<input value={slots.customerNote ?? ""} onChange={e => edit({ customerNote: e.target.value })} maxLength={500} className={inputClass} /></label></>}
        {step === 4 && draft && <ConfirmationCard conversationId={conversationId} proposal={draft} />}
      </>}
    </div>
    {loaded && !draft?.bookingId && <footer className="flex justify-between border-t p-4"><button disabled={step === 0 || busy} onClick={() => setStep(step - 1)} className="text-sm text-text-secondary disabled:opacity-40">Quay lại</button>{step < 4 && <button disabled={busy} onClick={() => void next()} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm text-white disabled:opacity-40">{busy ? "Đang lưu…" : "Tiếp tục"}</button>}</footer>}
  </section>;
}
