import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { confirmAction, getAssistantPaymentStatus, getDraft, getDraftPaymentLink, prepareDraft, type AssistantBlock, type AssistantQuote, type BookingDraft, type DraftSlots, type CancellationProposal, type ConfirmResult, type PaymentLink } from "@/features/assistant/assistantService";
import { getApiErrorMessage } from "@/services/apiClient";
import { actionIsExpired } from "@/features/assistant/assistantProtocol";

const money = (v: number) => new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(v);
const date = (s: string) => new Date(s).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
const button = "mt-2 rounded-lg bg-emerald-700 px-3 py-2 text-sm text-white disabled:opacity-40";

export function QuoteCard({ quote, slots }: { quote: AssistantQuote; slots?: DraftSlots }) {
  return <div className="space-y-1 rounded-lg border border-ui-border bg-surface-card p-3 text-xs">
    <p className="font-semibold">Báo giá chuyến đi</p><p>{date(quote.startAt)} → {date(quote.endAt)}</p>
    <p>Tiền thuê: {money(quote.rental)}</p>
    {quote.rentalDiscount > 0 && <p>Giảm theo thời gian thuê: −{money(quote.rentalDiscount)}</p>}
    {quote.promotionDiscount > 0 && <p>Khuyến mãi: −{money(quote.promotionDiscount)}</p>}
    {(quote.deliveryDistanceKm != null || (quote.deliveryFee ?? 0) > 0) && <p>Phí giao xe{quote.deliveryDistanceKm != null ? ` (${quote.deliveryDistanceKm.toLocaleString("vi-VN")} km)` : ""}: {(quote.deliveryFee ?? 0) > 0 ? money(quote.deliveryFee!) : "Miễn phí"}</p>}
    <p className="font-semibold">Tổng tiền thuê: {money(quote.total)}</p>
    <p>Thanh toán trước: {money(quote.deposit)}</p><p>Tiền bảo đảm: {money(quote.securityDeposit)}</p>
    <p className="text-text-muted">{slots?.pickupMode === "delivery" || quote.deliveryDistanceKm != null ? `Giao xe${slots?.pickupAddress ? `: ${slots.pickupAddress}` : " tới địa chỉ đã chọn"}.` : "Nhận xe tại địa chỉ của chủ xe."} Giá được kiểm tra lại khi xác nhận.</p>
    {slots?.returnAddress && <p className="text-text-muted">Trả xe: {slots.returnAddress}</p>}
  </div>;
}

export function BookingPaymentCard({ conversationId, bookingId, initial }: { conversationId: string; bookingId: number; initial?: PaymentLink }) {
  const [payment, setPayment] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const actionLock = useRef(false);
  async function act(check: boolean) {
    if (actionLock.current) return;
    actionLock.current = true;
    setBusy(true);
    try {
      if (check) {
        const result = await getAssistantPaymentStatus(bookingId);
        setMessage(typeof result.status === "string" ? "Chưa ghi nhận thanh toán." : result.status.isConfirmed ? "Đã ghi nhận thanh toán." : result.status.message);
      } else setPayment(await getDraftPaymentLink(conversationId));
    } catch (err) { setMessage(getApiErrorMessage(err, "Chưa kết nối được thanh toán. Bạn có thể mở đơn để thử lại.")); }
    finally { actionLock.current = false; setBusy(false); }
  }
  let safeCheckout: string | null = null;
  try { const url = new URL(payment?.checkoutUrl ?? ""); if (url.protocol === "https:") safeCheckout = url.href; } catch { /* invalid provider URL */ }
  return <div className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs">
    <Link to={`/customer/bookings/${bookingId}`} className="font-semibold underline">Xem đơn #{bookingId}</Link>
    {safeCheckout ? <><a href={safeCheckout} target="_blank" rel="noopener noreferrer" className="mt-2 block font-semibold text-emerald-800">Mở trang thanh toán</a>
      {payment?.qrCode && <QRCodeSVG value={payment.qrCode} size={144} className="mx-auto my-3" aria-label="Mã QR thanh toán" />}</>
      : <button disabled={busy} onClick={() => void act(false)} className={button}>Lấy đường dẫn thanh toán</button>}
    <button disabled={busy} onClick={() => void act(true)} className="mt-2 block underline">Tôi đã thanh toán — kiểm tra</button>
    {message && <p role="status" className="mt-2">{message}</p>}
  </div>;
}

export function ConfirmationCard({ conversationId, proposal, onChanged, onBooked, disabled = false }: { conversationId: string; proposal: BookingDraft | CancellationProposal; onChanged?: () => void; onBooked?: (bookingId: number) => void; disabled?: boolean }) {
  const navigate = useNavigate();
  const [current, setCurrent] = useState(proposal);
  const [result, setResult] = useState<ConfirmResult | null>(null);
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [, tick] = useState(0);
  const actionLock = useRef(false);
  const proposalKey = proposal.confirmToken;
  useEffect(() => { setCurrent(proposal); setAck(false); setResult(null); }, [proposalKey]); // token changes invalidate prior consent
  useEffect(() => { const delay = Date.parse(current.expiresAt) - Date.now(); if (!Number.isFinite(delay) || delay <= 0) return; const timer = setTimeout(() => tick(value => value + 1), Math.min(delay + 1, 2147483647)); return () => clearTimeout(timer); }, [current.expiresAt]);
  const cancel = "kind" in current;
  const bookingDraft = cancel ? null : current;
  const rose = bookingDraft?.quote && bookingDraft.previousTotal != null && bookingDraft.quote.total > bookingDraft.previousTotal;
  async function confirm() {
    if (disabled || actionIsExpired(current) || !current.confirmToken || actionLock.current || Boolean(rose && !ack)) return;
    actionLock.current = true;
    setBusy(true); setError("");
    try {
      const response = await confirmAction(current.confirmToken, ack);
      if (response.status === "PriceChanged" && response.draft) { setCurrent(response.draft); setAck(false); setError(response.message ?? "Giá thay đổi, vui lòng xác nhận lại."); }
      else setResult(response);
      onChanged?.();
      if (!cancel && response.status === "PaymentPending" && Number.isSafeInteger(response.bookingId) && response.bookingId! > 0) {
        onBooked?.(response.bookingId!);
        navigate(`/customer/bookings/${response.bookingId}`);
      }
    } catch (err) { setError(getApiErrorMessage(err, "Xác nhận đã hết hạn hoặc thông tin đã thay đổi. Vui lòng báo giá lại.")); }
    finally { actionLock.current = false; setBusy(false); }
  }
  async function requote() {
    if (actionLock.current) return;
    actionLock.current = true;
    setBusy(true); setError("");
    try { const latest = await getDraft(conversationId); if (latest) { setCurrent(await prepareDraft(conversationId, latest.version)); setAck(false); onChanged?.(); } }
    catch (err) { setError(getApiErrorMessage(err, "Chưa thể báo giá lại.")); }
    finally { actionLock.current = false; setBusy(false); }
  }
  return <div className="mt-3 rounded-lg border border-ui-border p-3 text-xs">
    {cancel ? <><p className="font-semibold">Xác nhận hủy đơn #{current.bookingId}</p><p className="mt-1">{current.quote.policyMessage}</p>
      <p>Hoàn: {money(current.quote.refundAmount)} · Khấu trừ: {money(current.quote.forfeitedAmount)}</p></>
      : bookingDraft?.quote && <QuoteCard quote={bookingDraft.quote} slots={bookingDraft.slots} />}
    {rose && !result && <label className="mt-2 flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-amber-900"><input type="checkbox" checked={ack} onChange={e => setAck(e.target.checked)} />Giá tăng so với báo giá trước. Tôi đồng ý giá mới.</label>}
    {error && <p role="alert" className="mt-2 text-rose-700">{error}</p>}
    {result ? <><p role="status" className="mt-2 font-semibold">{result.status === "Cancelled" ? "Đơn đã hủy." : "Đơn đã tạo, bạn có thể thanh toán bên dưới."}</p>
      {result.message && <p>{result.message}</p>}
      {result.status === "PaymentPending" && result.bookingId && <BookingPaymentCard conversationId={conversationId} bookingId={result.bookingId} initial={result.payment} />}</>
      : <>{(disabled || actionIsExpired(current)) && <p className="mt-2 text-text-muted">Thông tin đã thay đổi hoặc hết hạn. Hãy báo giá lại trước khi xác nhận.</p>}<button disabled={disabled || actionIsExpired(current) || busy || !current.confirmToken || Boolean(rose && !ack)} onClick={() => void confirm()} className={button}>{busy ? <Loader2 size={16} className="animate-spin" /> : cancel ? "Xác nhận hủy đơn" : "Xác nhận đặt xe"}</button>
      {!cancel && <button disabled={busy} onClick={() => void requote()} className="ml-3 text-emerald-700 underline">Báo giá lại</button>}</>}
  </div>;
}

export function AgentBlocks({ blocks, conversationId, onChanged, onBooked, disabled = false }: { blocks: AssistantBlock[]; conversationId: string; onChanged: () => void; onBooked?: (bookingId: number) => void; disabled?: boolean }) {
  return <>{blocks.map((block, index) => {
    if (block.type === "confirmCard") return <ConfirmationCard key={index} conversationId={conversationId} proposal={block.data as unknown as BookingDraft | CancellationProposal} onChanged={onChanged} onBooked={onBooked} disabled={disabled} />;
    if (block.type === "quoteCard") return <div key={index} className="mt-3"><QuoteCard quote={block.data as unknown as AssistantQuote} /></div>;
    if (block.type === "draftCard") return <p key={index} className="mt-2 text-xs text-text-muted">Thông tin đặt xe đã lưu. Bạn có thể tiếp tục trong chat hoặc mở Đặt xe nhanh.</p>;
    return null; // Vehicle/booking/policy blocks share the existing accessible resource card renderer.
  })}</>;
}
