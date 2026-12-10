import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useAssistantText } from "@/features/assistant/assistantLocale";
import { assistantFailure, patchDraft, type AssistantBlock } from "@/features/assistant/assistantService";
import { autocompleteGoongPlaces, getGoongPlaceDetail } from "@/features/locations/services/locationService";
import type { GoongPlaceDetailResponse, GoongPlacePrediction } from "@/features/locations/types";

const MapWithPin = lazy(() => import("@/features/locations/components/MapWithPin"));

export function AssistantAddressCard({ data, conversationId, disabled, onChanged, onContinue }: {
  data: AssistantBlock["data"]; conversationId: string; disabled?: boolean;
  onChanged: () => void; onContinue?: (content: string) => Promise<void>;
}) {
  const { text, locale } = useAssistantText();
  const [query, setQuery] = useState(String(data.query ?? ""));
  const [suggestions, setSuggestions] = useState<GoongPlacePrediction[]>([]);
  const [selected, setSelected] = useState<GoongPlaceDetailResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const saved = useRef(false);
  useEffect(() => {
    if (disabled || selected || saved.current || query.trim().length < 3) { setSuggestions([]); setSearching(false); return; }
    let active = true;
    const timer = setTimeout(() => {
      setSearching(true); setError("");
      autocompleteGoongPlaces(query.trim(), 5).then(items => { if (active) { setSuggestions(items); if (!items.length) setError(text("Chưa tìm được địa chỉ. Bạn kiểm tra lại số nhà, đường và khu vực nhé.")); } })
        .catch(() => { if (active) setError(text("Chưa tìm được địa chỉ. Bạn kiểm tra lại số nhà, đường và khu vực nhé.")); })
        .finally(() => { if (active) setSearching(false); });
    }, 350);
    return () => { active = false; clearTimeout(timer); };
  }, [query, selected, disabled, text]);
  async function choose(placeId: string) {
    if (lock.current || disabled) return;
    lock.current = true; setBusy(true); setError("");
    try {
      const place = await getGoongPlaceDetail(placeId);
      if (!place || !Number.isFinite(place.latitude) || !Number.isFinite(place.longitude)) throw new Error("invalid location");
      setSelected(place); setSuggestions([]);
    } catch { setError(text("Chưa xác định được vị trí. Bạn chọn lại địa chỉ giúp mình nhé.")); }
    finally { lock.current = false; setBusy(false); }
  }
  async function confirm() {
    if (lock.current || disabled || !selected) return;
    lock.current = true; setBusy(true); setError("");
    try {
      if (!saved.current) {
        const prefix = data.field === "return" ? "return" : "pickup";
        await patchDraft(conversationId, Number(data.version), {
          [`${prefix}Address`]: selected.formattedAddress.slice(0, 500),
          [`${prefix}Latitude`]: selected.latitude, [`${prefix}Longitude`]: selected.longitude,
        });
        saved.current = true; onChanged();
      }
      if (onContinue) await onContinue(text("Tiếp tục đặt xe với địa chỉ vừa xác nhận"));
    } catch (failure) { setError(assistantFailure(failure, text("Thông tin đã thay đổi. Bạn tiếp tục đặt xe để lấy địa chỉ và báo giá mới nhé."), locale, true)); }
    finally { lock.current = false; setBusy(false); }
  }
  return <div className="mt-3 space-y-2 rounded-lg border border-ui-border bg-surface-card p-3 text-sm">
    <p className="font-semibold">{data.field === "return" ? text("Vị trí trả xe") : text("Vị trí giao xe")}</p>
    {!saved.current && <input aria-label={text("Tìm địa chỉ")} maxLength={500} value={query} disabled={disabled || busy}
      onChange={event => { setQuery(event.target.value); setSelected(null); setSuggestions([]); }} className="w-full rounded border border-ui-border bg-surface-card p-2" />}
    {searching && <p role="status">{text("Đang tìm địa chỉ...")}</p>}
    {!selected && suggestions.map(place => <button type="button" key={place.placeId} disabled={disabled || busy}
      className="block w-full rounded border border-ui-border p-2 text-left disabled:opacity-50" onClick={() => void choose(place.placeId)}>{place.description}</button>)}
    {selected && <><p>{selected.formattedAddress}</p><Suspense fallback={<p>{text("Đang tải bản đồ...")}</p>}>
      <MapWithPin latitude={selected.latitude} longitude={selected.longitude} address={selected.formattedAddress} className="h-48" />
    </Suspense><button type="button" disabled={disabled || busy} onClick={() => void confirm()} className="rounded bg-brand-700 px-3 py-2 text-white disabled:opacity-50">
      {busy ? text("Đang xử lý...") : saved.current ? text("Tiếp tục đặt xe") : text("Xác nhận vị trí và tiếp tục")}</button></>}
    {error && <p role="alert" className="text-rose-700">{error}</p>}
    {disabled && <p>{text("Thông tin đã thay đổi. Bạn tiếp tục trong tin nhắn mới nhất nhé.")}</p>}
  </div>;
}
