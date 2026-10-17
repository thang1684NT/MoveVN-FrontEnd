import CheckoutReportEditor from "@/features/booking/components/CheckoutReportEditor";
import OutstandingSurchargeCard from "@/features/booking/components/OutstandingSurchargeCard";
import ReportViolationButton from "@/features/violations/ReportViolationButton";
import CheckoutReportHistory from "@/features/booking/components/CheckoutReportHistory";
import { ArrowLeft, CalendarDays, Camera, Car, Check, ClipboardCheck, DollarSign, MapPin, TicketPercent, X, Star, MessageSquare, Tag, Timer, Ban, User } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Alert from "@/components/common/Alert";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Modal from "@/components/common/Modal";
import Card from "@/components/ui/Card";
import { getBookingById, approveBooking, rejectBooking, createCheckInReport, createCheckOutReport, getInspectionReports, ownerCompleteBooking, cancelBookingByOwner, confirmReceipt } from "@/features/booking/bookingService";
import type { BookingResponse, InspectionReportResponse } from "@/features/booking/types";
  import { escrowHoldInfo, canOwnerSettle, canOwnerCancelBooking, isPickupReached } from "@/features/booking/bookingStatus";
  import { showToast } from "@/components/common/toastStore";
import { getApiErrorMessage } from "@/services/apiClient";
import { getPendingTopUp } from "@/features/payments/services/paymentService";
import type { BookingTopUpPendingResponse } from "@/features/payments/services/paymentService";
import RiskScoreBadge from "@/features/booking/components/RiskScoreBadge";
import { createOwnerReview, getBookingReviews, hasReviewed } from "@/features/review/reviewService";
import type { ReviewResponse } from "@/features/review/reviewService";
import StarRatingInput from "@/features/review/components/StarRatingInput";
import ReviewCard from "@/features/review/components/ReviewCard";
import ContractSection from "@/features/contract/components/ContractSection";
  import { usePendingAutoCancelHours } from "@/features/systemConfig/configService";

const statusLabels: Record<string, string> = {
  Pending: "Chờ duyệt",
  Approved: "Đã duyệt",
  Rejected: "Đã từ chối",
  Cancelled: "Đã hủy",
  DepositPaid: "Đã đặt cọc",
  Confirmed: "Đã xác nhận",
  InProgress: "Đang nhận xe",
  Returning: "Đang trả xe",
  Returned: "Đã trả xe, chờ nhận",
  Completed: "Hoàn thành",
};

const statusColors: Record<string, string> = {
  Pending: "bg-amber-100 text-amber-700",
  Approved: "bg-blue-100 text-blue-700",
  Rejected: "bg-red-100 text-red-700",
  Cancelled: "bg-slate-100 text-slate-600",
  DepositPaid: "bg-violet-100 text-violet-700",
  Confirmed: "bg-green-100 text-green-700",
  InProgress: "bg-cyan-100 text-cyan-700",
  Returning: "bg-indigo-100 text-indigo-700",
  Returned: "bg-cyan-100 text-cyan-700",
  Completed: "bg-emerald-100 text-emerald-700",
};

function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  return `${d.getDate().toString().padStart(2, "0")}/${(d.getMonth() + 1).toString().padStart(2, "0")}/${d.getFullYear()}`;
}

function formatDateTime(dateStr: string) {
  const d = new Date(dateStr);
  return `${d.getDate().toString().padStart(2, "0")}/${(d.getMonth() + 1).toString().padStart(2, "0")}/${d.getFullYear()} ${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;
}

function formatCurrency(n: number) {
  return new Intl.NumberFormat("vi-VN").format(n) + "đ";
}

export default function OwnerBookingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const pendingAutoCancelHours = usePendingAutoCancelHours();
  const [booking, setBooking] = useState<BookingResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [rejectReason, setRejectReason] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [reviews, setReviews] = useState<ReviewResponse[]>([]);
  const [alreadyReviewed, setAlreadyReviewed] = useState(false);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewComment, setReviewComment] = useState("");
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [inspectionReports, setInspectionReports] = useState<InspectionReportResponse[]>([]);
  const [actualReturnAt, setActualReturnAt] = useState("");
  const [odometerKm, setOdometerKm] = useState("");
  const [fuelLevel, setFuelLevel] = useState("");
  const [damageNoted, setDamageNoted] = useState(false);
  const [damageDescription, setDamageDescription] = useState("");
  const [inspectionImages, setInspectionImages] = useState<File[]>([]);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [pendingTopUp, setPendingTopUp] = useState<BookingTopUpPendingResponse | null>(null);
  const [contractRefresh, setContractRefresh] = useState(0);
  const bumpContracts = () => setContractRefresh((v) => v + 1);

  const load = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    try {
      const bookingId = Number(id);
      setBooking(await getBookingById(bookingId));
      const [reviewList, reviewed, reports, topUp] = await Promise.all([
        getBookingReviews(bookingId),
        hasReviewed(bookingId),
        getInspectionReports(bookingId).catch(() => []),
        getPendingTopUp(bookingId).catch(() => null),
      ]);
      setReviews(reviewList);
      setAlreadyReviewed(reviewed);
      setInspectionReports(reports);
      setPendingTopUp(topUp);
    } catch {
      setBooking(null);
      setInspectionReports([]);
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => { void load(); }, [load]);

  async function handleSubmitReview() {
    if (!booking || reviewRating === 0 || isSubmittingReview) return;
    setIsSubmittingReview(true);
    try {
      await createOwnerReview({
        bookingId: booking.id,
        rating: reviewRating,
        comment: reviewComment || undefined,
      });
      showToast({ type: "success", title: "Thành công", message: "Đã gửi đánh giá khách hàng." });
      setShowReviewForm(false);
      setAlreadyReviewed(true);
      const updated = await getBookingReviews(booking.id);
      setReviews(updated);
    } catch {
      showToast({ type: "error", title: "Lỗi", message: "Không thể gửi đánh giá." });
    } finally {
      setIsSubmittingReview(false);
    }
  }

  async function handleApprove() {
    if (!booking || isProcessing) return;
    setIsProcessing(true);
    try {
      const updated = await approveBooking(booking.id);
      setBooking(updated);
      bumpContracts();
      showToast({ type: "success", title: "Đã duyệt", message: "Booking đã được duyệt thành công. Khách hàng đã nhận được thông báo." });
    } catch (err) {
      showToast({ type: "error", title: "Lỗi", message: getApiErrorMessage(err, "Không thể duyệt booking.") });
    } finally {
      setIsProcessing(false);
    }
  }

  async function handleReject() {
    if (!booking || isProcessing || !rejectReason.trim()) return;
    setIsProcessing(true);
    try {
      const updated = await rejectBooking(booking.id, { reason: rejectReason.trim() });
      setBooking(updated);
      bumpContracts();
      showToast({ type: "success", title: "Đã từ chối", message: "Booking đã bị từ chối." });
    } catch (err) {
      showToast({ type: "error", title: "Lỗi", message: getApiErrorMessage(err, "Không thể từ chối booking.") });
    } finally {
      setIsProcessing(false);
    }
  }

  async function handleOwnerComplete() {
    if (!booking || isProcessing) return;
    setIsProcessing(true);
    try {
      const updated = await ownerCompleteBooking(booking.id);
      setBooking(updated);
      bumpContracts();
      showToast({ type: "success", title: "Hoàn tất", message: "Booking đã hoàn tất. Tiền cọc đã được giải ngân cho chủ xe." });
    } catch (err: any) {
      const message = getApiErrorMessage(err, "Không thể hoàn tất booking.");
      showToast({ type: "error", title: "Không thể giải ngân", message });
    } finally {
      setIsProcessing(false);
    }
  }

  async function handleOwnerConfirmReceipt() {
    if (!booking || isProcessing) return;
    setIsProcessing(true);
    try {
      const updated = await confirmReceipt(booking.id);
      setBooking(updated);
      bumpContracts();
      showToast({ type: "success", title: "Đã nhận xe", message: "Bạn đã xác nhận đã nhận xe. Chuyến đi đã hoàn tất." });
    } catch (err: any) {
      const message = getApiErrorMessage(err, "Không thể xác nhận nhận xe.");
      showToast({ type: "error", title: "Xác nhận thất bại", message });
    } finally {
      setIsProcessing(false);
    }
  }

  async function handleOwnerCancel() {
    if (!booking || isProcessing) return;
    setIsProcessing(true);
    try {
      const updated = await cancelBookingByOwner(booking.id, cancelReason.trim() || undefined);
      setBooking(updated);
      bumpContracts();
      setShowCancelModal(false);
      setCancelReason("");
      showToast({ type: "success", title: "Đã hủy booking", message: "Booking đã bị hủy. Toàn bộ tiền cọc đã được hoàn vào ví khách hàng." });
    } catch (err: any) {
      const message = getApiErrorMessage(err, "Không thể hủy booking.");
      showToast({ type: "error", title: "Hủy thất bại", message });
    } finally {
      setIsProcessing(false);
    }
  }

  async function handleCreateInspectionReport(type: "CheckIn" | "CheckOut") {
    if (!booking || isProcessing || inspectionImages.length === 0) return;
    setIsProcessing(true);
    try {
      const formData = new FormData();
      if (type === "CheckOut") {
        if (!actualReturnAt) throw new Error("Vui lòng nhập giờ bàn giao thực tế.");
        formData.append("actualReturnAt", new Date(actualReturnAt).toISOString());
      }
      if (odometerKm) formData.append("odometerKm", odometerKm);
      if (fuelLevel) formData.append("fuelLevel", fuelLevel);
      formData.append("damageNoted", String(damageNoted));
      if (damageDescription) formData.append("damageDescription", damageDescription);
      inspectionImages.forEach((file) => formData.append("images", file));

      if (type === "CheckIn") {
        await createCheckInReport(booking.id, formData);
      } else {
        await createCheckOutReport(booking.id, formData);
      }

      setInspectionReports(await getInspectionReports(booking.id));
      setOdometerKm("");
      setFuelLevel("");
      setDamageNoted(false);
      setDamageDescription("");
      setInspectionImages([]);
      showToast({
        type: "success",
        title: "Đã tạo biên bản",
        message: type === "CheckIn" ? "Biên bản nhận xe đang chờ khách xác nhận." : "Biên bản trả xe đang chờ khách xác nhận.",
      });
    } catch {
      showToast({ type: "error", title: "Lỗi", message: "Không thể tạo biên bản." });
    } finally {
      setIsProcessing(false);
    }
  }

  if (isLoading) return <LoadingSpinner />;
  if (!booking) return <p className="text-sm text-red-600">Không tìm thấy booking.</p>;
  const checkInReport = inspectionReports.find((report) => report.type === "CheckIn");
  const checkOutReport = inspectionReports.find((report) => report.type === "CheckOut");
  const canCreateCheckIn = (booking.status === "DepositPaid" || booking.status === "Confirmed") && !checkInReport;
  const canCreateCheckOut = (booking.status === "InProgress" || booking.status === "Returning") && !checkOutReport;
  const escrowSettling = canOwnerSettle(booking.status, booking.escrowStatus);
  const { withinHoldWindow, remainingHours: holdRemainingHours } = escrowHoldInfo(checkOutReport, booking.completedAt);
  const canCancelByOwner = canOwnerCancelBooking(booking.status, booking.startDate, Date.now());
  const pickupReached = isPickupReached(booking.startDate);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex items-center gap-3">
        <Link to="/owner/bookings">
          <Button variant="ghost" size="sm"><ArrowLeft className="h-4 w-4" /> Quay lại</Button>
        </Link>
      </div>

      <section className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-6 shadow-sm shadow-slate-950/5">
        <div className="pointer-events-none absolute right-0 top-0 -mr-4 -mt-4 h-24 w-24 rounded-full bg-brand-50/50 blur-xl" />
        <div className="relative flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-600">Chi tiết yêu cầu thuê xe</p>
            <h1 className="mt-2 flex flex-wrap items-center gap-3 text-2xl font-extrabold tracking-tight text-slate-900 md:text-3xl">
              Booking <span className="select-all font-mono text-brand-600">{booking.bookingCode}</span>
            </h1>
            <p className="mt-1.5 text-xs text-slate-400">Ngày yêu cầu: {formatDateTime(booking.createdAt)}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <ReportViolationButton targetType="Booking" targetId={booking.id} targetLabel={booking.bookingCode} />
              <Link to={`/chat/booking/${booking.id}`}>
                <Button variant="secondary" size="sm"><MessageSquare className="h-4 w-4" /> Tin nhắn</Button>
              </Link>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className={`inline-flex items-center rounded-full border px-3.5 py-1 text-xs font-semibold shadow-sm ${statusColors[booking.status] ?? "border-slate-200 bg-slate-50 text-slate-700"}`}>
              <span className="mr-1.5 h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
              {statusLabels[booking.status] ?? booking.status}
            </span>
            <RiskScoreBadge score={booking.riskScore} />
          </div>
        </div>
      </section>

      <Card className="overflow-hidden rounded-xl border border-slate-200 p-0 shadow-sm">
        <div className="flex items-center gap-2 border-b border-slate-100 bg-gradient-to-r from-slate-50 to-slate-100/50 px-5 py-4">
          <Car className="h-5 w-5 text-brand-600" />
          <h2 className="text-base font-bold text-slate-900">Thông tin phương tiện</h2>
        </div>
        <div className="flex flex-col items-start gap-5 p-5 sm:flex-row sm:items-center">
          {booking.vehicleImage ? <img src={booking.vehicleImage} alt={booking.vehicleName || "Phương tiện"} className="h-24 w-36 shrink-0 rounded-lg border border-slate-200 bg-slate-50 object-cover" /> : <div className="flex h-24 w-36 shrink-0 flex-col items-center justify-center rounded-lg border border-brand-100 bg-gradient-to-br from-brand-50 to-violet-50 text-brand-600"><Car className="mb-1 h-8 w-8" /><span className="text-[10px] font-medium uppercase tracking-wider">MoveVN</span></div>}
          <div className="space-y-1.5">
            <h3 className="text-lg font-bold leading-tight text-slate-900">{booking.vehicleName || `Phương tiện #${booking.vehicleId}`}</h3>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-slate-500">
              <span className="inline-flex items-center gap-1.5"><User className="h-4 w-4 text-slate-400" />Khách thuê: <strong className="text-slate-700">{booking.customerName?.trim() || `#${booking.customerId}`}</strong></span>
              <span>Ngày yêu cầu: {formatDateTime(booking.createdAt)}</span>
            </div>
          </div>
        </div>
      </Card>

      <Card className="rounded-xl p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-950">Đánh giá rủi ro</h2>
            <p className="mt-1 text-sm text-slate-600">
              Chỉ số tổng hợp giúp chủ xe nhận diện các yếu tố cần xem xét trước khi duyệt yêu cầu.
            </p>
          </div>
          <RiskScoreBadge score={booking.riskScore} />
        </div>
        <div className="mt-4 border-t border-slate-100 pt-4">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">Yếu tố cần lưu ý</p>
          {booking.riskFactors && booking.riskFactors.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {booking.riskFactors.map((factor) => (
                <span
                  key={factor}
                  className="rounded-md bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 ring-1 ring-inset ring-slate-200"
                >
                  {factor}
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-sm text-slate-500">
              Chưa có yếu tố rủi ro chi tiết cho booking này.
            </p>
          )}
        </div>
      </Card>

      {pendingTopUp && pendingTopUp.amount > 0 && (
        <Card className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900 shadow-sm">
          <p className="text-sm font-bold">
            <Timer className="mr-1.5 inline h-4 w-4 text-amber-700" />
            Khách cần thanh toán cọc bổ sung để hoàn tất việc gia hạn hợp đồng
          </p>
          <p className="mt-1 text-sm text-amber-800">
            Sau khi gia hạn, tổng tiền thuê tăng lên nên khách cần bổ sung thêm{" "}
            <strong>{formatCurrency(pendingTopUp.amount)}</strong>
            {pendingTopUp.dueAt && (
              <>
                {" "}
                trước <strong>{formatDateTime(pendingTopUp.dueAt)}</strong>
              </>
            )}
            . Nếu quá hạn, yêu cầu gia hạn sẽ bị hủy và hợp đồng cũ tiếp tục hiệu lực.
          </p>
        </Card>
      )}

      {booking.status === "Pending" && (
        <Card className="space-y-4 rounded-xl p-5 shadow-sm">
          <h2 className="text-lg font-bold text-slate-950">Xử lý yêu cầu</h2>
          <p className="text-sm text-amber-700">Vui lòng phản hồi trước <strong>{formatDateTime(new Date(new Date(booking.createdAt).getTime() + pendingAutoCancelHours * 60 * 60 * 1000).toISOString())}</strong>. Quá {pendingAutoCancelHours} giờ hệ thống sẽ tự động từ chối.</p>
          <div className="flex flex-wrap gap-3">
            <Button variant="primary" onClick={handleApprove} isLoading={isProcessing}>
              <Check className="h-4 w-4" /> Duyệt booking
            </Button>
            <div className="flex flex-1 items-center gap-2">
              <input
                type="text"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Nhập lý do từ chối..."
                className="h-9 flex-1 rounded-md border border-slate-300 px-3 text-sm"
              />
              <Button variant="secondary" onClick={handleReject} isLoading={isProcessing} disabled={!rejectReason.trim()}>
                <X className="h-4 w-4" /> Từ chối
              </Button>
            </div>
          </div>
        </Card>
      )}

      <Card className="space-y-4 rounded-xl p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <ClipboardCheck className="h-5 w-5 text-brand-700" />
          <div>
            <h2 className="text-lg font-bold text-slate-950">Biên bản nhận/trả xe</h2>
            <p className="text-sm text-slate-600">Chủ xe lập biên bản và khách xác nhận trước khi đổi trạng thái booking.</p>
          </div>
        </div>

        <OutstandingSurchargeCard booking={booking} />
        {checkOutReport && <>
          <CheckoutReportEditor booking={booking} report={checkOutReport} onSaved={load} />
          <CheckoutReportHistory report={checkOutReport} />
        </>}
        {(checkInReport || checkOutReport) && (
          <div className="space-y-3">
            {[checkInReport, checkOutReport].filter(Boolean).map((report) => (
              <div key={report!.id} className="space-y-3 rounded-md border border-slate-200 bg-slate-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-slate-900">{report!.type === "CheckIn" ? "Check-in / nhận xe" : "Check-out / trả xe"}</p>
                  <span className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-slate-600 ring-1 ring-slate-200">
                    {report!.isCustomerConfirmed ? "Khách đã xác nhận" : "Chờ khách xác nhận"}
                  </span>
                </div>
                <div className="grid gap-3 text-sm sm:grid-cols-2">
                  <p><span className="font-semibold text-slate-700">Km:</span> {report!.odometerKm ?? "-"}</p>
                  <p><span className="font-semibold text-slate-700">Nhiên liệu:</span> {report!.fuelLevel || "-"}</p>
                  <p><span className="font-semibold text-slate-700">Tình trạng:</span> {report!.damageNoted ? "Có ghi nhận hư hỏng" : "Không ghi nhận hư hỏng"}</p>
                  <p><span className="font-semibold text-slate-700">Ngày lập:</span> {formatDateTime(report!.createdAt)}</p>
                </div>
                {report!.damageDescription && <p className="text-sm text-slate-700">{report!.damageDescription}</p>}
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {report!.images.map((image) => (
                    <a key={image.id} href={image.imageUrl} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-md border border-slate-200 bg-white">
                      <img src={image.imageUrl} alt={report!.type} className="aspect-square w-full object-cover" />
                    </a>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {(canCreateCheckIn || canCreateCheckOut) && pickupReached && (
          <div className="space-y-4 rounded-md border border-slate-200 p-4">
            <p className="text-sm font-semibold text-slate-900">
              {canCreateCheckIn ? "Tạo biên bản check-in" : "Tạo biên bản check-out"}
            </p>
            {canCreateCheckOut && <label className="block text-sm">Giờ thực tế nhận lại xe (khách sẽ kiểm tra trước khi xác nhận)<input type="datetime-local" value={actualReturnAt} onChange={e => setActualReturnAt(e.target.value)} className="mt-1 block w-full rounded-md border p-2" /></label>}
            <div className="grid gap-3 sm:grid-cols-2">
              <input type="number" min="0" value={odometerKm} onChange={(e) => setOdometerKm(e.target.value)} placeholder="Số km hiện tại" className="h-10 rounded-md border border-slate-300 px-3 text-sm" />
              <input type="text" value={fuelLevel} onChange={(e) => setFuelLevel(e.target.value)} placeholder="Mức nhiên liệu" className="h-10 rounded-md border border-slate-300 px-3 text-sm" />
            </div>
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <input type="checkbox" checked={damageNoted} onChange={(e) => setDamageNoted(e.target.checked)} className="h-4 w-4 rounded border-slate-300" />
              Co ghi nhận hư hỏng/tình trạng cần lưu ý
            </label>
            <textarea value={damageDescription} onChange={(e) => setDamageDescription(e.target.value)} rows={3} placeholder="Mô tả tình trạng xe, vết xước, phụ kiện đi kèm..." className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-md border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center text-sm text-slate-600 hover:bg-slate-100">
              <Camera className="mb-2 h-6 w-6 text-brand-700" />
              <span className="font-semibold">{canCreateCheckIn ? "Chọn ảnh before" : "Chọn ảnh after"}</span>
              <span className="mt-1 text-xs">JPG, PNG, WebP - tối đa 12 ảnh</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={(e) => setInspectionImages(Array.from(e.target.files ?? []).slice(0, 12))} />
            </label>
            {inspectionImages.length > 0 && <p className="text-xs font-medium text-slate-500">Đã chọn {inspectionImages.length} ảnh</p>}
            <Button variant="primary" onClick={() => handleCreateInspectionReport(canCreateCheckIn ? "CheckIn" : "CheckOut")} isLoading={isProcessing} disabled={inspectionImages.length === 0 || (canCreateCheckOut && !actualReturnAt)}>
              {canCreateCheckIn ? "Tạo biên bản check-in" : "Tạo biên bản check-out"}
            </Button>
          </div>
        )}
        {(canCreateCheckIn || canCreateCheckOut) && !pickupReached && (
          <p className="rounded-md bg-amber-50 px-3 py-2 text-sm font-medium text-amber-800 ring-1 ring-inset ring-amber-200">
            Chưa đến ngày nhận xe ({formatDate(booking.startDate)}). Chỉ có thể lập biên bản sau thời điểm nhận xe.
          </p>
        )}
      </Card>

      <ContractSection booking={booking} refreshToken={contractRefresh} />

      {booking.status === "Returning" && !checkOutReport && (
        <Card className="space-y-2 rounded-xl p-5 border-indigo-200 bg-indigo-50/60 shadow-sm">
          <h2 className="text-lg font-bold text-indigo-900">Khách hàng đang trả xe</h2>
          <p className="text-sm text-indigo-800">Khách đã báo trả xe. Lập biên bản check-out bên trên để tiếp tục.</p>
        </Card>
      )}

      {booking.status === "Returning" && checkOutReport && (
        <Card className="space-y-2 rounded-xl p-5 border-amber-200 bg-amber-50/60 shadow-sm">
          <h2 className="text-lg font-bold text-amber-900">Chờ khách xác nhận</h2>
          <p className="text-sm text-amber-800">Đã lập biên bản check-out. Khách sẽ xác nhận đã trả xe, sau đó bạn xác nhận đã nhận để hoàn tất.</p>
        </Card>
      )}

      {booking.status === "Returned" && (
        <Card className="space-y-4 rounded-xl p-5 border-cyan-200 bg-cyan-50/60 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-950">Xác nhận đã nhận xe</h2>
              <p className="mt-1 text-sm text-slate-600">
                Khách đã trả xe. Kiểm tra phương tiện rồi xác nhận đã nhận để hoàn tất chuyến đi.
              </p>
            </div>
            <Button variant="primary" onClick={handleOwnerConfirmReceipt} isLoading={isProcessing} className="bg-cyan-700 hover:bg-cyan-800">
              <Check className="h-4 w-4" /> Xác nhận đã nhận xe
            </Button>
          </div>
        </Card>
      )}

      {escrowSettling && (
        <Card className="space-y-4 rounded-xl p-5 border-emerald-200 bg-emerald-50 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-emerald-800">Giải ngân tiền cọc</h2>
              {withinHoldWindow ? (
                <>
                  <p className="text-sm text-emerald-700 mt-1">
                    Khoản cọc ({formatCurrency(booking.depositAmount)}) được sàn giữ trong <strong>48 giờ</strong> sau khi hoàn tất để khách có thể mở tranh chấp.
                  </p>
                  <p className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">
                    <Timer className="h-3.5 w-3.5" /> Có thể nhận tiền sau khoảng {holdRemainingHours} giờ nữa
                  </p>
                </>
              ) : (
                <p className="text-sm text-emerald-700 mt-1">
                  Hoàn tất giải ngân tiền cọc ({formatCurrency(booking.depositAmount)}) về ví và tự động chuyển về tài khoản ngân hàng của bạn.
                </p>
              )}
            </div>
            {!withinHoldWindow && pickupReached && (
              <Button variant="primary" onClick={handleOwnerComplete} isLoading={isProcessing} className="bg-emerald-600 hover:bg-emerald-700">
                <Check className="h-4 w-4" /> Hoàn tất & nhận tiền
              </Button>
            )}
            {!withinHoldWindow && !pickupReached && (
              <p className="rounded-md bg-amber-50 px-3 py-2 text-sm font-medium text-amber-800 ring-1 ring-inset ring-amber-200">
                Chưa đến ngày nhận xe ({formatDate(booking.startDate)}). Chỉ có thể hoàn tất và giải ngân sau thời điểm nhận xe.
              </p>
            )}
          </div>
        </Card>
      )}

      {canCancelByOwner && (
        <Card className="flex flex-col gap-4 rounded-xl p-5 sm:flex-row sm:items-center sm:justify-between border-red-200 bg-red-50/60 shadow-sm">
          <div className="flex items-start gap-3">
            <Ban className="mt-0.5 h-5 w-5 text-red-600" />
            <div>
              <h2 className="font-bold text-slate-950">Hủy booking & hoàn cọc</h2>
              <p className="mt-1 text-sm text-slate-600">
                Chủ xe hủy: toàn bộ tiền cọc được hoàn 100% vào ví khách hàng, booking chuyển sang trạng thái Đã hủy.
              </p>
            </div>
          </div>
          <Button variant="secondary" className="shrink-0 border-red-200 text-red-700 hover:bg-red-50" onClick={() => setShowCancelModal(true)}>
            <Ban className="h-4 w-4" /> Hủy booking
          </Button>
        </Card>
      )}

      {booking.cancelReason && (
        <Alert variant="warning" title="Lý do từ chối / hủy">{booking.cancelReason}</Alert>
      )}

      <Card className="space-y-4 rounded-xl p-5 shadow-sm">
        <h2 className="text-lg font-bold text-slate-950">Thông tin thuê xe</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex items-center gap-3">
            <CalendarDays className="h-5 w-5 text-brand-700" />
            <div>
              <p className="text-xs text-slate-500">Ngày nhận xe</p>
              <p className="text-sm font-medium text-slate-900">{formatDateTime(booking.startDate)}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <CalendarDays className="h-5 w-5 text-brand-700" />
            <div>
              <p className="text-xs text-slate-500">Ngày trả xe</p>
              <p className="text-sm font-medium text-slate-900">{formatDateTime(booking.endDate)}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <MapPin className="h-5 w-5 text-brand-700" />
            <div>
              <p className="text-xs text-slate-500">Địa chỉ nhận xe</p>
              <p className="text-sm font-medium text-slate-900">{booking.pickupAddress}</p>
            </div>
          </div>
          {booking.returnAddress && (
            <div className="flex items-center gap-3">
              <MapPin className="h-5 w-5 text-brand-700" />
              <div>
                <p className="text-xs text-slate-500">Địa chỉ trả xe</p>
                <p className="text-sm font-medium text-slate-900">{booking.returnAddress}</p>
              </div>
            </div>
          )}
        </div>
        {booking.customerNote && (
          <div>
            <p className="text-xs text-slate-500">Ghi chú khách hàng</p>
            <p className="text-sm text-slate-700">{booking.customerNote}</p>
          </div>
        )}
      </Card>

      <Card className="space-y-4 rounded-xl p-5 shadow-sm">
        <h2 className="text-lg font-bold text-slate-950">Chi tiết chi phí</h2>
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-600">Giá thuê ({booking.totalDays} ngày)</span>
            <span className="font-medium text-slate-900">{formatCurrency(booking.basePrice)}</span>
          </div>
          {booking.pricingDetails?.map((day) => (
            <div key={day.rentalDate} className="flex items-center justify-between pl-3 text-xs text-slate-500">
              <span>{new Date(`${day.rentalDate}T00:00:00`).toLocaleDateString("vi-VN")} · {day.appliedRuleNames.join(", ")}</span>
              <span>{formatCurrency(day.finalDailyPrice)}</span>
            </div>
          ))}
          {booking.discountPercent > 0 && (
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-1 text-slate-600">
                <TicketPercent className="h-4 w-4 text-green-600" />
                Giảm giá ({booking.discountPercent}%)
              </span>
              <span className="font-medium text-green-600">-{formatCurrency(booking.discountAmount)}</span>
            </div>
          )}
          {(booking as any).promotionDiscount > 0 && (
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-1 text-green-600">
                <Tag className="h-4 w-4" />
                Mã {(booking as any).promotionCode}
              </span>
              <span className="font-medium text-green-600">-{formatCurrency((booking as any).promotionDiscount)}</span>
            </div>
          )}
          {booking.deliveryFee > 0 && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600">
                Phí giao xe tận nơi{booking.deliveryDistanceKm != null ? ` (${booking.deliveryDistanceKm} km)` : ""}
              </span>
              <span className="font-medium text-slate-900">+{formatCurrency(booking.deliveryFee)}</span>
            </div>
          )}
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-600">Phí nền tảng{booking.platformFeeType
              ? ` (${booking.platformFeeType === "Fixed" ? formatCurrency(booking.platformFeeValue ?? 0) : (booking.platformFeeValue ?? 10) + "%"}, đã gồm trong tổng)`
              : " (đã gồm trong tổng)"}</span>
            <span className="font-medium text-slate-900">{formatCurrency(booking.platformFee)}</span>
          </div>
          <div className="flex items-center justify-between border-t border-slate-200 pt-2">
            <span className="flex items-center gap-1 font-semibold text-slate-900">
              <DollarSign className="h-5 w-5 text-brand-700" />
              Tổng cộng
            </span>
            <span className="text-xl font-bold text-brand-700">{formatCurrency(booking.totalAmount)}</span>
          </div>
        </div>

        <div className="rounded-lg border border-brand-200 bg-brand-50 p-4 space-y-3">
          <h3 className="text-sm font-bold text-brand-800">Lịch thanh toán</h3>
          <div className="flex items-center justify-between text-sm">
            <span className="text-brand-700">Khách đặt cọc</span>
            <span className="font-bold text-brand-900 text-base">{formatCurrency(booking.depositAmount)}</span>
          </div>
          {booking.totalAmount > booking.depositAmount && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-brand-700">Thu khi giao xe</span>
              <span className="font-bold text-brand-900 text-base">{formatCurrency(booking.totalAmount - booking.depositAmount)}</span>
            </div>
          )}
          <p className="text-xs text-brand-600">
            {booking.status === "DepositPaid" || booking.status === "Confirmed"
              ? "Khách đã thanh toán đặt cọc. Số còn lại thu khi giao xe."
              : "Khách thanh toán đặt cọc qua PayOS. Số còn lại thu khi giao xe."}
          </p>
        </div>

        {(booking.securityDepositAmount ?? 0) > 0 && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 space-y-2">
            <h3 className="text-sm font-bold text-amber-800">Tiền thế chấp với khách thuê</h3>
            <div className="flex items-center justify-between text-sm">
              <span className="text-amber-700">Thu thế chấp khi giao xe</span>
              <span className="font-bold text-amber-900 text-base">{formatCurrency(booking.securityDepositAmount)}</span>
            </div>
            <p className="text-xs text-amber-600">
              Số tiền này được thỏa thuận trực tiếp giữa bạn và khách thuê. MoveVN không thu giữ tiền thế chấp.
            </p>
          </div>
        )}
      </Card>

      {booking.status === "Completed" && (
        <Card className="space-y-4 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-950">Đánh giá khách hàng</h2>
            {!alreadyReviewed && !showReviewForm && (
              <Button variant="secondary" size="sm" onClick={() => setShowReviewForm(true)}>
                <Star className="h-4 w-4" /> Đánh giá khách
              </Button>
            )}
          </div>

          {showReviewForm && !alreadyReviewed && (
            <div className="space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <h3 className="font-semibold text-slate-800">Đánh giá khách hàng</h3>
              <StarRatingInput value={reviewRating} onChange={setReviewRating} label="Đánh giá" />
              <div>
                <p className="mb-1 text-xs font-medium text-slate-500">Nhận xét</p>
                <textarea value={reviewComment} onChange={(e) => setReviewComment(e.target.value)} rows={3} placeholder="Nhận xét về khách hàng..." className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
              </div>
              <div className="flex gap-2">
                <Button variant="primary" onClick={handleSubmitReview} isLoading={isSubmittingReview} disabled={reviewRating === 0}>
                  Gửi đánh giá
                </Button>
                <Button variant="ghost" onClick={() => setShowReviewForm(false)}>Hủy</Button>
              </div>
            </div>
          )}

          {reviews.filter((r) => r.reviewType === "Owner").length > 0 && (
            <div className="space-y-3">
              {reviews.filter((r) => r.reviewType === "Owner").map((r) => (
                <ReviewCard key={r.id} review={r} />
              ))}
            </div>
          )}
        </Card>
      )}

      <Card className="rounded-xl p-5 shadow-sm">
        <h2 className="mb-3 text-lg font-bold text-slate-950">Lịch sử trạng thái</h2>
        <div className="space-y-3">
          {booking.statusHistory.map((h, i) => (
            <div key={i} className="flex gap-3">
              <div className="flex flex-col items-center">
                <div className="h-2.5 w-2.5 rounded-full bg-brand-700" />
                {i < booking.statusHistory.length - 1 && <div className="h-full w-px bg-slate-200" />}
              </div>
              <div className="pb-3">
                <p className="text-sm font-medium text-slate-900">
                  {h.fromStatus ? `${statusLabels[h.fromStatus] ?? h.fromStatus} → ${statusLabels[h.toStatus] ?? h.toStatus}` : statusLabels[h.toStatus] ?? h.toStatus}
                </p>
                <p className="text-xs text-slate-500">{formatDateTime(h.createdAt)}</p>
                {h.note && <p className="text-xs text-slate-500">{h.note}</p>}
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Modal
        isOpen={showCancelModal}
        onClose={() => !isProcessing && setShowCancelModal(false)}
        title="Hủy booking & hoàn cọc"
      >
        <div className="space-y-4">
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-slate-700">
            <p className="font-semibold text-slate-900">Bạn có chắc muốn hủy booking này?</p>
            <p className="mt-1">
              Toàn bộ tiền cọc {booking.depositAmount > 0 ? `(${formatCurrency(booking.depositAmount)})` : ""} sẽ được hoàn <strong>100%</strong> vào ví khách hàng. Hợp đồng (nếu có) sẽ bị hủy và lịch xe của bạn được mở lại.
            </p>
          </div>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">
              Lý do hủy <span className="font-normal text-slate-400">(không bắt buộc)</span>
            </span>
            <textarea
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              rows={3}
              maxLength={500}
              placeholder="Nhập lý do để khách hàng và bộ phận hỗ trợ nắm được..."
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
            />
          </label>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setShowCancelModal(false)} disabled={isProcessing}>Quay lại</Button>
            <Button className="bg-red-600 hover:bg-red-700" onClick={handleOwnerCancel} isLoading={isProcessing}>
              Xác nhận hủy & hoàn cọc
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
