import { useEffect, useRef, useState } from "react";
import { BellRing, ChevronDown } from "lucide-react";
import { Link } from "react-router-dom";
import Button from "@/components/common/Button";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { getApiErrorMessage } from "@/services/apiClient";
import { alertPeriodError, registerAvailabilityAlert } from "./availabilityAlertService";

export default function AvailabilityAlertForm({ vehicleId, ownerId, startDate, endDate }: {
  vehicleId: number; ownerId: number; startDate: string; endDate: string;
}) {
  const user = useAuthStore(s => s.user);
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState(startDate);
  const [end, setEnd] = useState(endDate);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const version = useRef(0);
  useEffect(() => { version.current++; }, [vehicleId, start, end, user?.userId]);
  useEffect(() => { setStart(startDate); setEnd(endDate); setSaved(false); setError(""); }, [vehicleId, startDate, endDate, user?.userId]);
  if (user && (user.userId === ownerId || !user.roles.some(role => role === "Customer" || role === "Owner"))) return null;
  return <section className="rounded-xl border border-brand-200 bg-brand-50/60 p-4">
    <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center gap-2 text-left text-sm font-semibold text-brand-700">
      <BellRing className="h-4 w-4 shrink-0" /><span className="flex-1">Nhận thông báo khi xe trống</span><ChevronDown className={`h-4 w-4 ${open ? "rotate-180" : ""}`} />
    </button>
    {open && <div className="mt-3 space-y-3 text-xs text-text-primary">
      <p>Chọn cả ngày và giờ bạn muốn thuê, kể cả ngày xe đang bận. MoveVN sẽ báo trong app một lần khi toàn bộ khoảng này trống. Thông báo không giữ chỗ xe.</p>
      {!user ? <Link to="/login" className="inline-block font-semibold text-brand-700">Đăng nhập để đăng ký →</Link> : <>
        <label className="block font-semibold">Ngày giờ nhận (Việt Nam)<input type="datetime-local" value={start} onChange={e => { setStart(e.target.value); setSaved(false); setError(""); }} className="mt-1 w-full rounded-lg border border-ui-border bg-surface-card p-2 text-text-primary" /></label>
        <label className="block font-semibold">Ngày giờ trả (Việt Nam)<input type="datetime-local" value={end} onChange={e => { setEnd(e.target.value); setSaved(false); setError(""); }} className="mt-1 w-full rounded-lg border border-ui-border bg-surface-card p-2 text-text-primary" /></label>
        {error && <p role="alert" className="text-red-700">{error}</p>}
        {saved ? <p role="status" className="font-semibold text-emerald-700">Đã đăng ký theo dõi khoảng thuê này.</p> : <Button type="button" isLoading={busy} disabled={!start || !end} onClick={async () => {
          const validation = alertPeriodError(start, end);
          if (validation) { setError(validation); return; }
          const expectedVersion = version.current;
          setBusy(true); setError("");
          try { const item = await registerAvailabilityAlert(vehicleId, start, end); if (expectedVersion === version.current) setSaved(item.status === "Active"); }
          catch (e) { if (expectedVersion === version.current) setError(getApiErrorMessage(e, "Chưa thể đăng ký. Vui lòng thử lại.")); }
          finally { setBusy(false); }
        }} className="w-full text-xs">Đăng ký theo dõi</Button>}
        <Link to="/availability-alerts" className="inline-block font-semibold text-brand-700">Xem và hủy đăng ký của tôi →</Link>
      </>}
    </div>}
  </section>;
}
