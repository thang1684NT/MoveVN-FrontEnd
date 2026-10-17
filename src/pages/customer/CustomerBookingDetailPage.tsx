import OutstandingSurchargeCard from "@/features/booking/components/OutstandingSurchargeCard";
import ReportViolationButton from "@/features/violations/ReportViolationButton";
import CheckoutReportHistory from "@/features/booking/components/CheckoutReportHistory";
import { ArrowLeft, CalendarDays, Car, DollarSign, MapPin, TicketPercent, ExternalLink, CheckCircle, Star, ShieldAlert, MessageSquare, Tag, ClipboardCheck, Clock, User, Wallet } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Card from "@/components/ui/Card";
import Alert from "@/components/common/Alert";
import { getBookingById, confirmCheckIn, confirmCheckOut, reportReturn, getInspectionReports } from "@/features/booking/bookingService";
import { createPaymentLink, payDepositWithWallet, createBookingTopUpLink, getPendingTopUp } from "@/features/payments/services/paymentService";
import type { BookingTopUpPendingResponse } from "@/features/payments/services/paymentService";
import { usePaymentStatusPolling } from "@/features/payments/hooks/usePaymentStatusPolling";
import { getApiErrorMessage } from "@/services/apiClient";
import type { BookingResponse, InspectionReportResponse } from "@/features/booking/types";
import { showToast } from "@/components/common/toastStore";
import { createCustomerReview, getBookingReviews, hasReviewed } from "@/features/review/reviewService";
import type { ReviewResponse } from "@/features/review/reviewService";
import StarRatingInput from "@/features/review/components/StarRatingInput";
import ReviewCard from "@/features/review/components/ReviewCard";
import BookingCancellationCard from "@/features/booking/components/BookingCancellationCard";
import UnavailablePickupCard from "@/features/booking/components/UnavailablePickupCard";
import ContractSection from "@/features/contract/components/ContractSection";
import { usePendingAutoCancelHours } from "@/features/systemConfig/configService";
import { isPickupReached } from "@/features/booking/bookingStatus";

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

export default function CustomerBookingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const pendingAutoCancelHours = usePendingAutoCancelHours();
  const [booking, setBooking] = useState<BookingResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [reviews, setReviews] = useState<ReviewResponse[]>([]);
  const [alreadyReviewed, setAlreadyReviewed] = useState(false);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewCleanliness, setReviewCleanliness] = useState(0);
  const [reviewAccuracy, setReviewAccuracy] = useState(0);
  const [reviewSupport, setReviewSupport] = useState(0);
  const [reviewComment, setReviewComment] = useState("");
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [inspectionReports, setInspectionReports] = useState<InspectionReportResponse[]>([]);
  const [isConfirmingCheckIn, setIsConfirmingCheckIn] = useState(false);
  const [isConfirmingCheckOut, setIsConfirmingCheckOut] = useState(false);
  const [isReportingReturn, setIsReportingReturn] = useState(false);
  const [isPayingWithWallet, setIsPayingWithWallet] = useState(false);
  const [pendingTopUp, setPendingTopUp] = useState<BookingTopUpPendingResponse | null>(null);
  const [isPayingTopUp, setIsPayingTopUp] = useState(false);
  const [contractRefresh, setContractRefresh] = useState(0);
  const bumpContracts = () => setContractRefresh((v) => v + 1);

  const load = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    try {
      const bookingId = Number(id);
      const result = await getBookingById(bookingId);
      setBooking(result);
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

  usePaymentStatusPolling({
    refresh: load,
    successMessage: "Thanh toán cọc thành công!",
    extraParams: [],
  });

  async function handleConfirmCheckOut() {
    if (!booking || isConfirmingCheckOut) return;
    setIsConfirmingCheckOut(true);
    try {
      const updated = await confirmCheckOut(booking.id, inspectionReports.find(r => r.type === "CheckOut")?.version ?? 1);
      setBooking(updated);
      bumpContracts();
      const reports = await getInspectionReports(booking.id);
      setInspectionReports(reports);
      showToast({ type: "success", title: "Thành công", message: "Đã xác nhận biên bản, đang chờ chủ xe xác nhận nhận lại xe." });
    } catch (err) {
      showToast({ type: "error", title: "Lỗi", message: getApiErrorMessage(err, "Không thể hoàn tất chuyến đi.") });
      await load();
    } finally {
      setIsConfirmingCheckOut(false);
    }
  }

  async function handleReportReturn() {
    if (!booking || isReportingReturn) return;
    setIsReportingReturn(true);
    try {
      const updated = await reportReturn(booking.id);
      setBooking(updated);
      bumpContracts();
      showToast({ type: "success", title: "Đã báo trả xe", message: "Bạn đã báo đã trả xe. Chủ xe sẽ lập biên bản và xác nhận." });
    } catch (err) {
      showToast({ type: "error", title: "Lỗi", message: getApiErrorMessage(err, "Không thể gửi thông báo trả xe.") });
    } finally {
      setIsReportingReturn(false);
    }
  }

  async function handleConfirmCheckIn() {
    if (!booking || isConfirmingCheckIn) return;
    setIsConfirmingCheckIn(true);
    try {
      const updated = await confirmCheckIn(booking.id);
      setBooking(updated);
      bumpContracts();
      const reports = await getInspectionReports(booking.id);
      setInspectionReports(reports);
      showToast({ type: "success", title: "Đã xác nhận", message: "Bạn đã xác nhận nhận xe." });
    } catch (err) {
      showToast({ type: "error", title: "Lỗi", message: getApiErrorMessage(err, "Không thể xác nhận nhận xe.") });
    } finally {
      setIsConfirmingCheckIn(false);
    }
  }

  async function handlePayDepositWithWallet() {
    if (!booking || isPayingWithWallet) return;
    setIsPayingWithWallet(true);
    try {
      await payDepositWithWallet(booking.id);
      void load();
      showToast({ type: "success", title: "Đã đặt cọc", message: "Đặt cọc bằng ví thành công!" });
    } catch (err) {
      showToast({ type: "error", title: "Lỗi", message: getApiErrorMessage(err, "Không thể thanh toán cọc bằng ví.") });
    } finally {
      setIsPayingWithWallet(false);
    }
  }

  async function handlePayTopUp() {
    if (!booking || isPayingTopUp) return;
    setIsPayingTopUp(true);
    try {
      const result = await createBookingTopUpLink(booking.id, window.location.href);
      if (result.checkoutUrl) {
        window.location.href = result.checkoutUrl;
      } else {
        showToast({ type: "success", title: "Đã thanh toán", message: "Cọc bổ sung đã được xác nhận. Đang cập nhật..." });
        void load();
      }
    } catch (err) {
      showToast({ type: "error", title: "Lỗi", message: getApiErrorMessage(err, "Không thể tạo liên kết thanh toán cọc bổ sung.") });
    } finally {
      setIsPayingTopUp(false);
    }
  }

  async function handleSubmitReview() {
    if (!booking || reviewRating === 0 || isSubmittingReview) return;
    setIsSubmittingReview(true);
    try {
      await createCustomerReview({
        bookingId: booking.id,
        rating: reviewRating,
        cleanlinessScore: reviewCleanliness || undefined,
        accuracyScore: reviewAccuracy || undefined,
        supportScore: reviewSupport || undefined,
        comment: reviewComment || undefined,
      });
      showToast({ type: "success", title: "Thành công", message: "Đã gửi đánh giá." });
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

  if (isLoading) return <LoadingSpinner />;
  if (!booking) return <p className="text-sm text-red-600">Không tìm thấy booking.</p>;
  const userProfilePath = (userId: number) => `/users/${userId}`;
  const checkInReport = inspectionReports.find((report) => report.type === "CheckIn");
  const checkOutReport = inspectionReports.find((report) => report.type === "CheckOut");
  const damageDisputeUrl = `/customer/disputes?bookingId=${booking.id}&reportType=Damage&description=${encodeURIComponent("Tôi không đồng ý với biên bản check-out và yêu cầu kiểm tra lại.")}`;
  const pickupReached = isPickupReached(booking.startDate);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex items-center gap-3">
        <Link to="/customer/bookings">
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
          <span className={`inline-flex items-center rounded-full border px-3.5 py-1 text-xs font-semibold shadow-sm ${statusColors[booking.status] ?? "border-slate-200 bg-slate-50 text-slate-700"}`}>
            <span className="mr-1.5 h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
            {statusLabels[booking.status] ?? booking.status}
          </span>
        </div>
      </section>

      <Card className="overflow-hidden p-0 border border-slate-200 shadow-sm rounded-xl">
        <div className="bg-gradient-to-r from-slate-50 to-slate-100/50 px-5 py-4 border-b border-slate-100 flex items-center gap-2">
          <Car className="h-5 w-5 text-brand-600" />
          <h2 className="text-base font-bold text-slate-900">Thông tin phương tiện</h2>
        </div>
        <div className="p-5 flex flex-col sm:flex-row gap-5 items-start sm:items-center">
          {booking.vehicleImage ? (
            <div className="relative group overflow-hidden rounded-lg border border-slate-200 bg-slate-50 shrink-0">
              <img
                src={booking.vehicleImage}
                alt={booking.vehicleName ?? "Phương tiện"}
                className="h-24 w-36 object-cover transition duration-300 group-hover:scale-105"
              />
            </div>
          ) : (
            <div className="h-24 w-36 rounded-lg bg-gradient-to-br from-brand-50 to-violet-50 border border-brand-100 flex flex-col items-center justify-center shrink-0 text-brand-400">
              <Car className="h-8 w-8 mb-1" />
              <span className="text-[10px] font-medium uppercase tracking-wider text-brand-600">MoveVN</span>
            </div>
          )}
          <div className="space-y-1.5">
            <h3 className="text-lg font-bold text-slate-900 leading-tight">
              <Link to={`/vehicle/${booking.vehicleId}`} className="hover:text-brand-700 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500">
                {booking.vehicleName ?? `Phương tiện #${booking.vehicleId}`}
              </Link>
            </h3>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-slate-500">
              <div className="flex items-center gap-1.5">
                <User className="h-4 w-4 text-slate-400" />
                <span>Chủ xe: <Link to={userProfilePath(booking.ownerId)} className="font-semibold text-brand-700 underline decoration-brand-200 underline-offset-2 hover:text-brand-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500">{booking.ownerName?.trim() || `Chủ xe #${booking.ownerId}`}</Link></span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-slate-355" />
                <span>Người nhận xe: <span className="font-semibold text-slate-700">{booking.customerName?.trim() || `Khách hàng #${booking.customerId}`}</span></span>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {pendingTopUp && pendingTopUp.amount > 0 && (
        <Card className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex-1 text-sm">
              <p className="font-bold">
                <Clock className="mr-1.5 inline h-4 w-4 text-amber-700" />
                Thanh toán cọc bổ sung để hoàn tất việc gia hạn hợp đồng
              </p>
              <p className="mt-1 text-amber-800">
                Sau khi gia hạn, tổng tiền thuê tăng lên nên bạn cần bổ sung thêm{" "}
                <strong>{formatCurrency(pendingTopUp.amount)}</strong>
                {pendingTopUp.dueAt && (
                  <>
                    {" "}
                    trước <strong>{formatDateTime(pendingTopUp.dueAt)}</strong>
                  </>
                )}
                . Nếu quá hạn, yêu cầu gia hạn sẽ bị hủy và hợp đồng cũ tiếp tục hiệu lực.
              </p>
            </div>
            <Button variant="primary" onClick={handlePayTopUp} isLoading={isPayingTopUp} className="shrink-0 font-bold">
              <ExternalLink className="h-4 w-4 mr-1.5" /> Thanh toán qua PayOS
            </Button>
          </div>
        </Card>
      )}

      {booking.status === "Pending" && (
        <Card className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 shadow-sm">
          Chủ xe có {pendingAutoCancelHours} giờ để duyệt yêu cầu. Nếu không phản hồi trước <strong>{formatDateTime(new Date(new Date(booking.createdAt).getTime() + pendingAutoCancelHours * 60 * 60 * 1000).toISOString())}</strong>, hệ thống sẽ tự động từ chối booking.
        </Card>
      )}

      {checkInReport && (
        <Card className="space-y-4 rounded-xl border-2 border-cyan-200 bg-cyan-50 p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <CheckCircle className="h-6 w-6 text-cyan-600" />
            <div>
              <h2 className="text-lg font-bold text-slate-950">Biên bản nhận xe (Check-in)</h2>
              <p className="text-sm text-slate-600">Thông tin biên bản check-in do chủ xe lập.</p>
            </div>
          </div>
          <div className="grid gap-3 rounded-md bg-white/70 p-3 text-sm sm:grid-cols-2">
            <p><span className="font-semibold text-slate-700">Km:</span> {checkInReport.odometerKm ?? "-"}</p>
            <p><span className="font-semibold text-slate-700">Nhiên liệu:</span> {checkInReport.fuelLevel || "-"}</p>
            <p><span className="font-semibold text-slate-700">Tình trạng:</span> {checkInReport.damageNoted ? "Có ghi nhận hư hỏng" : "Không ghi nhận hư hỏng"}</p>
            <p><span className="font-semibold text-slate-700">Ngày lập:</span> {formatDateTime(checkInReport.createdAt)}</p>
          </div>
          {checkInReport.damageDescription && <p className="text-sm text-slate-700">{checkInReport.damageDescription}</p>}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {checkInReport.images.map((image) => (
              <a key={image.id} href={image.imageUrl} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-md border border-cyan-100 bg-white">
                <img src={image.imageUrl} alt="Check-in" className="aspect-square w-full object-cover" />
              </a>
            ))}
          </div>
          {(booking.status === "DepositPaid" || booking.status === "Confirmed") && pickupReached && (
            <>
              <p className="text-sm text-slate-600">Vui lòng kiểm tra biên bản check-in và ảnh xe trước khi xác nhận.</p>
              <Button variant="primary" className="bg-cyan-700 hover:bg-cyan-800" onClick={handleConfirmCheckIn} isLoading={isConfirmingCheckIn}>
                <CheckCircle className="h-4 w-4" /> Xác nhận nhận xe
              </Button>
            </>
          )}
          {(booking.status === "DepositPaid" || booking.status === "Confirmed") && !pickupReached && (
            <p className="rounded-md bg-amber-50 px-3 py-2 text-sm font-medium text-amber-800 ring-1 ring-inset ring-amber-200">
              Chưa đến ngày nhận xe ({formatDate(booking.startDate)}). Nút xác nhận sẽ mở sau thời điểm nhận xe.
            </p>
          )}
          {checkInReport.isCustomerConfirmed && (
            <span className="inline-block rounded-full bg-cyan-100 px-3 py-1 text-xs font-medium text-cyan-700">Đã xác nhận</span>
          )}
        </Card>
      )}

      {booking.status === "InProgress" && !checkOutReport && pickupReached && (
        <Card className="space-y-3 rounded-xl border-2 border-brand-200 bg-brand-50 p-5 shadow-sm">
          <h2 className="text-lg font-bold text-slate-950">Trả xe</h2>
          <p className="text-sm text-slate-600">
            Bạn đã đưa xe về đúng điểm trả? Bấm để báo chủ xe đã trả xe, chủ xe sẽ kiểm tra và lập biên bản.
          </p>
          <Button variant="primary" onClick={handleReportReturn} isLoading={isReportingReturn} className="font-bold shadow-md">
            <CheckCircle className="h-4 w-4" /> Tôi đã trả xe
          </Button>
        </Card>
      )}

      {booking.status === "Returning" && !checkOutReport && (
        <Card className="space-y-3 rounded-xl border-2 border-indigo-200 bg-indigo-50 p-5 shadow-sm">
          <h2 className="text-lg font-bold text-indigo-900">Đang trả xe</h2>
          <p className="text-sm text-indigo-800">
            Bạn đã báo trả xe. Chủ xe sẽ lập biên bản check-out và bạn xác nhận để hoàn tất chuyến đi.
          </p>
        </Card>
      )}

      {checkOutReport && (
        <Card className="space-y-4 rounded-xl border-2 border-emerald-200 bg-emerald-50 p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <CheckCircle className="h-6 w-6 text-emerald-600" />
            <div>
              <h2 className="text-lg font-bold text-slate-950">Biên bản trả xe (Check-out)</h2>
              <p className="text-sm text-slate-600">Thông tin biên bản check-out do chủ xe lập.</p>
            </div>
          </div>
          <div className="grid gap-3 rounded-md bg-white/70 p-3 text-sm sm:grid-cols-2">
            <p><span className="font-semibold text-slate-700">Km:</span> {checkOutReport.odometerKm ?? "-"}</p>
            <p><span className="font-semibold text-slate-700">Nhiên liệu:</span> {checkOutReport.fuelLevel || "-"}</p>
            <p><span className="font-semibold text-slate-700">Tình trạng:</span> {checkOutReport.damageNoted ? "Có ghi nhận hư hỏng" : "Không ghi nhận hư hỏng"}</p>
            <p><span className="font-semibold text-slate-700">Ngày lập:</span> {formatDateTime(checkOutReport.createdAt)}</p>
            <p>Giờ bàn giao thực tế: {checkOutReport.actualReturnAt ? formatDateTime(checkOutReport.actualReturnAt) : "Biên bản cũ chưa ghi riêng"}</p>
            <p>Phụ phí trả trễ: {(checkOutReport.lateReturnFee ?? 0).toLocaleString("vi-VN")}đ</p>
          </div>
          <CheckoutReportHistory report={checkOutReport} />
          {checkOutReport.damageDescription && <p className="text-sm text-slate-700">{checkOutReport.damageDescription}</p>}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {checkOutReport.images.map((image) => (
              <a key={image.id} href={image.imageUrl} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-md border border-emerald-100 bg-white">
                <img src={image.imageUrl} alt="Check-out" className="aspect-square w-full object-cover" />
              </a>
            ))}
          </div>
          {(booking.status === "Returning" || booking.status === "InProgress") && pickupReached && (
            <>
              <p className="text-sm text-slate-600">Kiểm tra giờ bàn giao, hình ảnh và phụ phí. Khi xác nhận, bạn đồng ý biên bản và cho phép thu phụ phí trả trễ từ ví; nếu thiếu tiền, khoản phí còn chờ thanh toán. Nếu có sai sót, hãy mở tranh chấp trước khi xác nhận.</p>
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" className="bg-emerald-600 hover:bg-emerald-700" onClick={handleConfirmCheckOut} isLoading={isConfirmingCheckOut}>
                  <CheckCircle className="h-4 w-4" /> Đồng ý biên bản và phụ phí
                </Button>
                <Link to={damageDisputeUrl}>
                  <Button type="button" variant="secondary" className="border-red-200 text-red-700 hover:bg-red-50">
                    <ShieldAlert className="h-4 w-4" /> Có sai sót / Mở tranh chấp
                  </Button>
                </Link>
              </div>
            </>
          )}
          {booking.status === "InProgress" && !pickupReached && (
            <p className="rounded-md bg-amber-50 px-3 py-2 text-sm font-medium text-amber-800 ring-1 ring-inset ring-amber-200">
              Chưa đến ngày nhận xe ({formatDate(booking.startDate)}). Nút xác nhận sẽ mở sau thời điểm nhận xe.
            </p>
          )}
          {checkOutReport.isCustomerConfirmed && (
            <span className="inline-block rounded-full bg-emerald-100 px-3 py-1 text-xs font-medium text-emerald-700">Đã xác nhận</span>
          )}
        </Card>
      )}

      {(checkInReport || checkOutReport) && (
        <Card className="space-y-4 rounded-xl p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <ClipboardCheck className="h-5 w-5 text-brand-700" />
            <h2 className="text-lg font-bold text-slate-950">Biên bản nhận/trả xe</h2>
          </div>

          {checkInReport && (
            <div className="space-y-3 rounded-md border border-cyan-200 bg-cyan-50/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-slate-900">Biên bản check-in / nhận xe</p>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${checkInReport.isCustomerConfirmed ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-amber-50 text-amber-700 ring-amber-200"}`}>
                  {checkInReport.isCustomerConfirmed ? "Khách đã xác nhận" : "Chờ khách xác nhận"}
                </span>
              </div>
              <div className="grid gap-2 text-sm sm:grid-cols-2">
                <p><span className="font-semibold text-slate-700">Km:</span> {checkInReport.odometerKm ?? "-"}</p>
                <p><span className="font-semibold text-slate-700">Nhiên liệu:</span> {checkInReport.fuelLevel || "-"}</p>
                <p><span className="font-semibold text-slate-700">Tình trạng:</span> {checkInReport.damageNoted ? "Có ghi nhận hư hỏng" : "Không ghi nhận hư hỏng"}</p>
                <p><span className="font-semibold text-slate-700">Ngày lập:</span> {formatDateTime(checkInReport.createdAt)}</p>
              </div>
              {checkInReport.damageDescription && <p className="text-sm text-slate-700">{checkInReport.damageDescription}</p>}
              {checkInReport.images.length > 0 && (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {checkInReport.images.map((image) => (
                    <a key={image.id} href={image.imageUrl} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-md border border-cyan-100 bg-white">
                      <img src={image.imageUrl} alt="Check-in" className="aspect-square w-full object-cover" />
                    </a>
                  ))}
                </div>
              )}
            </div>
)}
          {checkOutReport && (
            <div className="space-y-3 rounded-md border border-emerald-200 bg-emerald-50/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-slate-900">Biên bản check-out / trả xe</p>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${checkOutReport.isCustomerConfirmed ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-amber-50 text-amber-700 ring-amber-200"}`}>
                  {checkOutReport.isCustomerConfirmed ? "Khách đã xác nhận" : "Chờ khách xác nhận"}
                </span>
              </div>
              <div className="grid gap-2 text-sm sm:grid-cols-2">
                <p><span className="font-semibold text-slate-700">Km:</span> {checkOutReport.odometerKm ?? "-"}</p>
                <p><span className="font-semibold text-slate-700">Nhiên liệu:</span> {checkOutReport.fuelLevel || "-"}</p>
                <p><span className="font-semibold text-slate-700">Tình trạng:</span> {checkOutReport.damageNoted ? "Có ghi nhận hư hỏng" : "Không ghi nhận hư hỏng"}</p>
                <p><span className="font-semibold text-slate-700">Ngày lập:</span> {formatDateTime(checkOutReport.createdAt)}</p>
              </div>
              {checkOutReport.damageDescription && <p className="text-sm text-slate-700">{checkOutReport.damageDescription}</p>}
              {checkOutReport.images.length > 0 && (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {checkOutReport.images.map((image) => (
                    <a key={image.id} href={image.imageUrl} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-md border border-emerald-100 bg-white">
                      <img src={image.imageUrl} alt="Check-out" className="aspect-square w-full object-cover" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </Card>
      )}

      {booking.status === "Approved" && (() => {
        const now = Date.now();
        const dueAt = booking.paymentDueAt ? new Date(booking.paymentDueAt).getTime() : null;
        const startAt = new Date(booking.startDate).getTime();
        const depositExpired = !dueAt || dueAt <= now || startAt <= now;
        return (
          <Card className="space-y-4 rounded-md p-5">
            <h2 className="text-lg font-bold text-slate-950">Thanh toán đặt cọc</h2>
            <p className="text-sm text-slate-600">
              Chủ xe đã duyệt booking của bạn. Vui lòng thanh toán cọc{" "}
              <span className="font-semibold text-slate-900">{formatCurrency(booking.depositAmount)}</span>{" "}
              qua PayOS để xác nhận đặt xe.
            </p>
            {booking.paymentDueAt && (
              <p className="text-sm font-medium text-amber-700 flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-amber-600" />
                Hạn thanh toán: {new Date(booking.paymentDueAt).toLocaleString("vi-VN")}. Quá hạn booking sẽ tự hủy.
              </p>
            )}
            {depositExpired ? (
              <Alert variant="error">
                Booking không còn hiệu lực để nhận cọc (đã hết hạn thanh toán hoặc đã đến giờ nhận xe). Hệ thống sẽ tự hủy booking này.
              </Alert>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-slate-600">
                  Chọn thanh toán qua cổng PayOS hoặc trừ trực tiếp số dư ví MoveVN của bạn.
                </p>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <Button
                    variant="primary"
                    isLoading={isPayingWithWallet}
                    onClick={handlePayDepositWithWallet}
                    className="flex-1"
                  >
                    <Wallet className="h-4 w-4" /> Đặt cọc bằng ví
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={async () => {
                      try {
                        const result = await createPaymentLink(booking.id, window.location.href);
                        if (result.checkoutUrl) {
                          window.location.href = result.checkoutUrl;
                        } else {
                          showToast({ type: "success", title: "Đã thanh toán", message: "Cọc đã được xác nhận. Đang cập nhật trạng thái..." });
                          void load();
                        }
                      } catch (err) {
                        showToast({ type: "error", title: "Lỗi", message: getApiErrorMessage(err, "Không thể tạo liên kết thanh toán.") });
                      }
                    }}
                    className="flex-1"
                  >
                    <ExternalLink className="h-4 w-4" /> Thanh toán qua PayOS
                  </Button>
                </div>
              </div>
            )}
          </Card>
        );
      })()}

      <ContractSection booking={booking} refreshToken={contractRefresh} />

      <OutstandingSurchargeCard booking={booking} />
      <UnavailablePickupCard booking={booking} hasCheckIn={!!checkInReport} onCancelled={(b) => { setBooking(b); bumpContracts(); }} />
      <BookingCancellationCard booking={booking} onCancelled={(b) => { setBooking(b); bumpContracts(); }} />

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
            <p className="text-xs text-slate-500">Ghi chú</p>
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
            <span className="text-slate-600">Phí nền tảng (đã gồm trong tổng)</span>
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
            <span className="text-brand-700">Thanh toán ngay (đặt cọc)</span>
            <span className="font-bold text-brand-900 text-base">{formatCurrency(booking.depositAmount)}</span>
          </div>
          {booking.totalAmount > booking.depositAmount && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-brand-700">Trả khi nhận xe</span>
              <span className="font-bold text-brand-900 text-base">{formatCurrency(booking.totalAmount - booking.depositAmount)}</span>
            </div>
          )}
          <p className="text-xs text-brand-600">
            {booking.status === "Approved"
              ? "Vui lòng thanh toán đặt cọc qua PayOS để xác nhận đặt xe."
              : booking.status === "DepositPaid" || booking.status === "Confirmed"
                ? "Đã thanh toán đặt cọc. Số còn lại thanh toán trực tiếp khi nhận xe."
                : "Tiền cọc xác nhận đặt xe. Số còn lại thanh toán khi nhận xe."}
          </p>
        </div>

        {(booking.securityDepositAmount ?? 0) > 0 && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 space-y-2">
            <h3 className="text-sm font-bold text-amber-800">Tiền thế chấp với chủ xe</h3>
            <div className="flex items-center justify-between text-sm">
              <span className="text-amber-700">Thế chấp khi nhận xe</span>
              <span className="font-bold text-amber-900 text-base">{formatCurrency(booking.securityDepositAmount)}</span>
            </div>
            <p className="text-xs text-amber-600">
              Số tiền này được thỏa thuận trực tiếp giữa bạn và chủ xe. MoveVN không thu giữ tiền thế chấp.
            </p>
          </div>
        )}
      </Card>

      {booking.status === "Completed" && (
        <Card className="space-y-4 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-950">Đánh giá chuyến đi</h2>
            {!alreadyReviewed && !showReviewForm && (
              <Button variant="secondary" size="sm" onClick={() => setShowReviewForm(true)}>
                <Star className="h-4 w-4" /> Viết đánh giá
              </Button>
            )}
          </div>

          {showReviewForm && !alreadyReviewed && (
            <div className="space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <h3 className="font-semibold text-slate-800">Đánh giá xe và chủ xe</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <StarRatingInput value={reviewRating} onChange={setReviewRating} label="Đánh giá tổng quan" />
                <StarRatingInput value={reviewCleanliness} onChange={setReviewCleanliness} label="Vệ sinh" />
                <StarRatingInput value={reviewAccuracy} onChange={setReviewAccuracy} label="Chính xác mô tả" />
                <StarRatingInput value={reviewSupport} onChange={setReviewSupport} label="Hỗ trợ" />
              </div>
              <div>
                <p className="mb-1 text-xs font-medium text-slate-500">Nhận xét</p>
                <textarea value={reviewComment} onChange={(e) => setReviewComment(e.target.value)} rows={3} placeholder="Chia sẻ trải nghiệm của bạn..." className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
              </div>
              <div className="flex gap-2">
                <Button variant="primary" onClick={handleSubmitReview} isLoading={isSubmittingReview} disabled={reviewRating === 0}>
                  Gửi đánh giá
                </Button>
                <Button variant="ghost" onClick={() => setShowReviewForm(false)}>Hủy</Button>
              </div>
            </div>
          )}

          {alreadyReviewed && reviews.filter((r) => r.reviewType === "Customer").length === 0 && (
            <p className="text-sm text-slate-500">Bạn đã gửi đánh giá cho chuyến đi này.</p>
          )}

          {reviews.filter((r) => r.reviewType === "Customer").length > 0 && (
            <div className="space-y-3">
              {reviews.filter((r) => r.reviewType === "Customer").map((r) => (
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

    </div>
  );
}
