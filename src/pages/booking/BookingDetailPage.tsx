import OperationsHero from "@/components/operations/OperationsHero";
import { useOperationsScope } from "@/components/operations/operationsContext";
import { bookingActions } from "@/features/booking/bookingActions";
import InspectionCamera from "@/features/booking/components/InspectionCamera";
import { useInspectionPhotoUploads } from "@/features/booking/useInspectionPhotoUploads";
import InspectionUploadPreview from "@/features/booking/components/InspectionUploadPreview";
import InspectionImageGallery from "@/features/booking/components/InspectionImageGallery";
import InspectionPdfButton from "@/features/booking/components/InspectionPdfButton";
import InspectionFinancialSummary from "@/features/booking/components/InspectionFinancialSummary";
import CheckoutConfirmation from "@/features/booking/components/CheckoutConfirmation";
import CheckoutSurchargePicker from "@/features/booking/components/CheckoutSurchargePicker";
import MileageFeePreview from "@/features/booking/components/MileageFeePreview";
import { appendSurcharges, validateSurchargeSelection } from "@/features/booking/checkoutSurcharges";
import type { CheckoutSurchargeSelection } from "@/features/booking/types";
import { deviceHandoverTime } from "@/features/booking/handoverTime";
import CheckoutReportEditor from "@/features/booking/components/CheckoutReportEditor";
import OutstandingSurchargeCard from "@/features/booking/components/OutstandingSurchargeCard";
import CheckoutReportHistory from "@/features/booking/components/CheckoutReportHistory";
import {
  ArrowLeft,
  CalendarDays,
  Camera,
  Check,
  ClipboardCheck,
  Clock,
  DollarSign,
  MapPin,
  TicketPercent,
  X,
  ExternalLink,
  Car,
  User,
  History,
  AlertTriangle,
  Info,
  CheckCircle2,
  Lock,
  Tag,
  Star,
  Wallet,
  Ban,
  Timer
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useParams, useNavigate } from "react-router-dom";
import Alert from "@/components/common/Alert";
import Button from "@/components/common/Button";
import { Skeleton } from "@/components/common/Skeleton";
import Modal from "@/components/common/Modal";
import Card from "@/components/ui/Card";
import { getBookingById, approveBooking, rejectBooking, requestSettlement, createCheckInReport, createCheckOutReport, getInspectionReports, requestCheckInRevision, confirmCheckIn, confirmCheckOut, reportReturn, cancelBookingByOwner, staffConfirmCheckIn, confirmReceipt } from "@/features/booking/bookingService";
import { createPaymentLink, payDepositWithWallet, createBookingTopUpLink, getPendingTopUp, createRemainingPaymentLink, payRemainingWithWallet } from "@/features/payments/services/paymentService";
import type { BookingTopUpPendingResponse } from "@/features/payments/services/paymentService";
import { usePaymentStatusPolling } from "@/features/payments/hooks/usePaymentStatusPolling";
import { getApiErrorMessage } from "@/services/apiClient";
import type { BookingResponse, InspectionReportResponse } from "@/features/booking/types";
  import { escrowHoldInfo, canOwnerSettle, canOwnerCancelBooking, isPickupReached, checkoutStartDate } from "@/features/booking/bookingStatus";
import { showToast } from "@/components/common/toastStore";
import RiskScoreBadge from "@/features/booking/components/RiskScoreBadge";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { getRoleFromPath } from "@/features/auth/utils/roleRedirect";
import ReportViolationButton from "@/features/violations/ReportViolationButton";
import BookingCancellationCard from "@/features/booking/components/BookingCancellationCard";
import UnavailablePickupCard from "@/features/booking/components/UnavailablePickupCard";
import ContractSection from "@/features/contract/components/ContractSection";
import { getBookingReviews, createCustomerReview, createOwnerReview, hasReviewed, replyReview } from "@/features/review/reviewService";
import type { ReviewResponse } from "@/features/review/reviewService";
import ReviewCard from "@/features/review/components/ReviewCard";
import StarRatingInput from "@/features/review/components/StarRatingInput";
import SponsorStatementPanel from "@/features/promotions/components/SponsorStatementPanel";
import { usePendingAutoCancelHours } from "@/features/systemConfig/configService";

function BookingDetailSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-24" />
        <Skeleton className="h-6 w-32 rounded-full" />
      </div>
      <div className="rounded-xl border border-ui-border bg-surface-card p-6 shadow-sm space-y-3">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-48" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 space-y-6">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="rounded-xl border border-ui-border bg-surface-card p-5 shadow-sm space-y-3">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          ))}
        </div>
        <div className="space-y-6">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="rounded-xl border border-ui-border bg-surface-card p-5 shadow-sm space-y-3">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const statusLabels: Record<string, string> = {  Pending: "Chờ duyệt",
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
  Pending: "border-amber-200 bg-amber-50 text-amber-700",
  Approved: "border-blue-200 bg-blue-50 text-blue-700",
  Rejected: "border-rose-200 bg-rose-50 text-rose-750",
  Cancelled: "border-ui-border bg-surface-base text-text-secondary",
  DepositPaid: "border-violet-200 bg-violet-50 text-violet-750",
  Confirmed: "border-emerald-250 bg-emerald-50 text-emerald-800",
  InProgress: "border-cyan-200 bg-cyan-50 text-cyan-755",
  Returning: "border-indigo-200 bg-indigo-50 text-indigo-700",
  Returned: "border-cyan-200 bg-cyan-50 text-cyan-755",
  Completed: "border-emerald-200 bg-emerald-50 text-emerald-850",
};

function formatDateTime(dateStr: string) {
  const d = new Date(dateStr);
  return `${d.getDate().toString().padStart(2, "0")}/${(d.getMonth() + 1).toString().padStart(2, "0")}/${d.getFullYear()} ${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;
}

function formatTime(dateStr: string) {
  const d = new Date(dateStr);
  return `${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;
}

function formatCurrency(n: number) {
  return new Intl.NumberFormat("vi-VN").format(n) + "đ";
}

export default function BookingDetailPage() {
  const operations = useOperationsScope();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAuthStore((state) => state.user);
  const activeRole = useAuthStore((state) => state.activeRole);
  const userProfilePath = (userId: number) =>
    user?.roles.includes("Admin") ? `/admin/users/${userId}`
      : user?.roles.includes("Staff") ? `/staff/users/${userId}` : `/users/${userId}`;
  const pendingAutoCancelHours = usePendingAutoCancelHours();
  const [checkoutToConfirm, setCheckoutToConfirm] = useState<InspectionReportResponse | null>(null);
  const [booking, setBooking] = useState<BookingResponse | null>(null);
  // Dashboard routes select their own role. Public booking links instead use
  // the user's relationship to this booking, independent of role array order.
  const participantRole = booking && user?.userId === booking.ownerId && user.roles.includes("Owner") ? "Owner"
    : booking && user?.userId === booking.customerId && user.roles.includes("Customer") ? "Customer" : null;
  const primaryRole = getRoleFromPath(location.pathname) ?? participantRole ?? activeRole ?? user?.roles[0] ?? "Customer";
  const [isLoading, setIsLoading] = useState(true);
  const [rejectReason, setRejectReason] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [inspectionReports, setInspectionReports] = useState<InspectionReportResponse[]>([]);
  const [additionalSurcharges, setAdditionalSurcharges] = useState<CheckoutSurchargeSelection[]>([]);
  const [actualReturnAt, setActualReturnAt] = useState(deviceHandoverTime);
  const [odometerKm, setOdometerKm] = useState("");
  const [fuelLevel, setFuelLevel] = useState("");
  const [damageNoted, setDamageNoted] = useState(false);
  const [damageDescription, setDamageDescription] = useState("");
  const checkInUpload = useInspectionPhotoUploads(booking?.bookingCode ?? "", "CheckIn");
  const checkOutUpload = useInspectionPhotoUploads(booking?.bookingCode ?? "", "CheckOut");
  const checkInImages = checkInUpload.files;
  const checkOutImages = checkOutUpload.files;
  const [odometerOutKm, setOdometerOutKm] = useState("");
  const [fuelOutLevel, setFuelOutLevel] = useState("");
  const [damageOutNoted, setDamageOutNoted] = useState(false);
  const [damageOutDescription, setDamageOutDescription] = useState("");
  const [revisionReport, setRevisionReport] = useState<InspectionReportResponse | null>(null);
  const [revisionReason, setRevisionReason] = useState("");
  const [revisionError, setRevisionError] = useState("");
  const [isRequestingRevision, setIsRequestingRevision] = useState(false);
  const [isConfirmingCheckIn, setIsConfirmingCheckIn] = useState(false);
  const [isConfirmingCheckOut, setIsConfirmingCheckOut] = useState(false);
  const [isReportingReturn, setIsReportingReturn] = useState(false);
  const [isPayingWithWallet, setIsPayingWithWallet] = useState(false);
  const [isPayingRemaining, setIsPayingRemaining] = useState(false);
  const [isPayingRemainingWithWallet, setIsPayingRemainingWithWallet] = useState(false);
  const [showOwnerCancelModal, setShowOwnerCancelModal] = useState(false);
  const [ownerCancelReason, setOwnerCancelReason] = useState("");
  const [showStaffCheckInModal, setShowStaffCheckInModal] = useState(false);
  const [staffCheckInReason, setStaffCheckInReason] = useState("");
  const [pendingTopUp, setPendingTopUp] = useState<BookingTopUpPendingResponse | null>(null);
  const [isPayingTopUp, setIsPayingTopUp] = useState(false);
  const [contractRefresh, setContractRefresh] = useState(0);
  const [reviews, setReviews] = useState<ReviewResponse[]>([]);
  const [alreadyReviewed, setAlreadyReviewed] = useState(false);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewCleanliness, setReviewCleanliness] = useState(0);
  const [reviewAccuracy, setReviewAccuracy] = useState(0);
  const [reviewSupport, setReviewSupport] = useState(0);
  const [reviewComment, setReviewComment] = useState("");
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const bumpContracts = () => setContractRefresh((v) => v + 1);
  const load = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    try {
      const bookingId = Number(id);
      const result = await getBookingById(bookingId);
      setBooking(result);
      const [reviewList, reviewed] = await Promise.all([
        getBookingReviews(bookingId).catch(() => []),
        hasReviewed(bookingId).catch(() => false),
      ]);
      setReviews(reviewList);
      setAlreadyReviewed(reviewed);
      if (user) {
        const reports = await getInspectionReports(bookingId).catch(() => []);
        setInspectionReports(reports);
      }
      setPendingTopUp(await getPendingTopUp(bookingId).catch(() => null));
    } catch {
      setBooking(null);
      setInspectionReports([]);
      setReviews([]);
    } finally {
      setIsLoading(false);
    }
  }, [id, user]);

  useEffect(() => { void load(); }, [load]);

  const checkoutIdentity = inspectionReports.find(report => report.type === "CheckOut");
  useEffect(() => { setCheckoutToConfirm(null); }, [id, checkoutIdentity?.id, checkoutIdentity?.version]);

  // Refresh server availability when the two-hour window opens while this page
  // is already on screen, without hiding the handover form during polling.
  useEffect(() => {
    if (!id || booking?.status !== "DepositPaid") return;
    let cancelled = false;
    const refreshAvailability = async () => {
      try {
        const latest = await getBookingById(Number(id));
        if (!cancelled) setBooking(latest);
      } catch { /* Keep the current booking when connectivity is interrupted. */ }
    };
    const timer = window.setInterval(() => { void refreshAvailability(); }, 30000);
    const focus = () => { void refreshAvailability(); };
    window.addEventListener("focus", focus);
    return () => { cancelled = true; window.clearInterval(timer); window.removeEventListener("focus", focus); };
  }, [id, booking?.status]);

  usePaymentStatusPolling({
    refresh: load,
    successMessage: "Thanh toán thành công!",
    extraParams: ["code"],
  });

  async function handleApprove() {
    if (!booking || isProcessing) return;
    setIsProcessing(true);
    try {
      const updated = await approveBooking(booking.id);
      setBooking(updated);
      bumpContracts();
      showToast({ type: "success", title: "Đã duyệt", message: "Booking đã được duyệt thành công." });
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

  async function handlePayDeposit() {
    if (!booking || isProcessing) return;
    setIsProcessing(true);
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
    } finally {
      setIsProcessing(false);
    }
  }

  async function handleComplete() {
    if (!booking || isProcessing) return;
    setIsProcessing(true);
    try {
      const updated = await requestSettlement(booking.id);
      setBooking(updated);
      bumpContracts();
      showToast({ type: "success", title: "Hoàn thành chuyến đi", message: "Xác nhận chuyến đi hoàn thành thành công." });
    } catch (err) {
      showToast({ type: "error", title: "Lỗi", message: getApiErrorMessage(err, "Không thể hoàn thành chuyến đi.") });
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
    } catch (err) {
      showToast({ type: "error", title: "Lỗi", message: getApiErrorMessage(err, "Không thể xác nhận nhận xe.") });
    } finally {
      setIsProcessing(false);
    }
  }

  async function handleCreateCheckInReport() {
    if (!booking || isProcessing || checkInImages.length === 0 || checkInUpload.preparing) return;
    setIsProcessing(true);
    try {
      const formData = new FormData();
      formData.append("expectedVersion", String(inspectionReports.find(r => r.type === "CheckIn")?.version ?? 1));
      if (odometerKm) formData.append("odometerKm", odometerKm);
      if (fuelLevel) formData.append("fuelLevel", fuelLevel);
      formData.append("damageNoted", String(damageNoted));
      if (damageDescription) formData.append("damageDescription", damageDescription);
      const stamped = checkInUpload.prepared;
      stamped.forEach(photo => { formData.append("images", photo.file); formData.append("capturedAts", photo.capturedAt); });

      await createCheckInReport(booking.id, formData);
      const reports = await getInspectionReports(booking.id);
      setInspectionReports(reports);
      setOdometerKm("");
      setFuelLevel("");
      setDamageNoted(false);
      setDamageDescription("");
      checkInUpload.clear();
      showToast({ type: "success", title: "Đã tạo biên bản", message: "Biên bản check-in đang chờ khách xác nhận." });
    } catch (err) {
      showToast({ type: "error", title: "Lỗi", message: getApiErrorMessage(err, err instanceof Error ? err.message : "Không thể tạo biên bản check-in.") });
    } finally {
      setIsProcessing(false);
    }
  }

  async function handleCreateCheckOutReport() {
    if (!booking || isProcessing || checkOutImages.length === 0 || checkOutUpload.preparing) return;
    setIsProcessing(true);
    try {
      if (!actualReturnAt) throw new Error("Vui lòng nhập giờ bàn giao thực tế.");
      const at = new Date(actualReturnAt).getTime();
      if (!Number.isFinite(at) || at < new Date(checkoutStartDate(booking)).getTime() || at > Date.now()) throw new Error("Giờ bàn giao phải từ lúc nhận xe đến hiện tại.");
      const initial = inspectionReports.find(r => r.type === "CheckIn")?.odometerKm;
      if (odometerOutKm.trim() && (!/^\d+$/.test(odometerOutKm.trim()) || Number(odometerOutKm) > 2147483647)) throw new Error("Số km phải là số nguyên không âm hợp lệ.");
      if (initial != null && (!odometerOutKm.trim() || Number(odometerOutKm) < initial)) throw new Error("Kilomet trả xe không được thấp hơn kilomet nhận xe.");
      if (damageOutNoted && !damageOutDescription.trim()) throw new Error("Vui lòng mô tả hư hại.");
      const formData = new FormData();
      validateSurchargeSelection(booking, additionalSurcharges);
      appendSurcharges(formData, additionalSurcharges);
      formData.append("actualReturnAt", new Date(actualReturnAt).toISOString());
      if (odometerOutKm) formData.append("odometerKm", odometerOutKm);
      if (fuelOutLevel) formData.append("fuelLevel", fuelOutLevel);
      formData.append("damageNoted", String(damageOutNoted));
      if (damageOutDescription) formData.append("damageDescription", damageOutDescription);
      const stamped = checkOutUpload.prepared;
      stamped.forEach(photo => { formData.append("images", photo.file); formData.append("capturedAts", photo.capturedAt); });

      await createCheckOutReport(booking.id, formData);
      const reports = await getInspectionReports(booking.id);
      setInspectionReports(reports);
      setOdometerOutKm("");
      setFuelOutLevel("");
      setDamageOutNoted(false);
      setDamageOutDescription("");
      checkOutUpload.clear();
      setAdditionalSurcharges([]);
      showToast({ type: "success", title: "Đã tạo biên bản", message: "Biên bản check-out đang chờ khách xác nhận." });
    } catch (err) {
      showToast({ type: "error", title: "Lỗi", message: getApiErrorMessage(err, err instanceof Error ? err.message : "Không thể tạo biên bản check-out.") });
    } finally {
      setIsProcessing(false);
    }
  }

  async function handleConfirmCheckIn() {
    if (!booking || isConfirmingCheckIn || isRequestingRevision) return;
    const report = inspectionReports.find(r => r.type === "CheckIn");
    if (!report || report.requiresRevision) return;
    setIsConfirmingCheckIn(true);
    try {
      const updated = await confirmCheckIn(booking.id, report.version ?? 1);
      setBooking(updated);
      setInspectionReports(await getInspectionReports(booking.id));
      showToast({ type: "success", title: "Đã xác nhận", message: "Bạn đã xác nhận nhận xe." });
    } catch (err) {
      showToast({ type: "error", title: "Lỗi", message: getApiErrorMessage(err, "Không thể xác nhận nhận xe.") });
    } finally {
      setIsConfirmingCheckIn(false);
    }
  }

  async function handleRequestCheckInRevision() {
    if (!booking || !revisionReport || !revisionReason.trim() || isRequestingRevision || isConfirmingCheckIn) return;
    setIsRequestingRevision(true);
    setRevisionError("");
    try {
      const report = await requestCheckInRevision(booking.id, revisionReport.version ?? 1, revisionReason.trim());
      setInspectionReports(items => items.map(item => item.id === report.id ? report : item));
      setRevisionReport(null);
      showToast({ type: "success", title: "Đã gửi yêu cầu", message: "Chờ chủ xe sửa và gửi lại biên bản nhận xe." });
    } catch (err) {
      setRevisionError(getApiErrorMessage(err, "Không thể gửi yêu cầu. Vui lòng tải lại biên bản nếu nội dung đã thay đổi."));
    } finally {
      setIsRequestingRevision(false);
    }
  }

  async function handleConfirmCheckOut(report: InspectionReportResponse, paymentMethod: "Wallet" | "External") {
    if (!booking || isConfirmingCheckOut) return;
    setIsConfirmingCheckOut(true);
    try {
      const updated = await confirmCheckOut(booking.id, report.version ?? 1, paymentMethod);
      setBooking(updated);
      setCheckoutToConfirm(null);
      setInspectionReports(await getInspectionReports(booking.id));
      showToast({ type: "success", title: "Đã xác nhận", message: "Bạn đã xác nhận trả xe. Chờ chủ xe xác nhận nhận lại xe." });
    } catch (err) {
      showToast({ type: "error", title: "Lỗi", message: getApiErrorMessage(err, "Không thể hoàn tất chuyến đi.") });
      setCheckoutToConfirm(null);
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
      showToast({ type: "success", title: "Đã báo trả xe", message: "Bạn đã báo đã trả xe. Chủ xe sẽ lập biên bản và xác nhận." });
    } catch (err) {
      showToast({ type: "error", title: "Lỗi", message: getApiErrorMessage(err, "Không thể gửi thông báo trả xe.") });
    } finally {
      setIsReportingReturn(false);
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

  async function handlePayRemaining() {
    if (!booking || isPayingRemaining) return;
    setIsPayingRemaining(true);
    try {
      const result = await createRemainingPaymentLink(booking.id, window.location.href);
      if (result.checkoutUrl) {
        window.location.href = result.checkoutUrl;
      } else {
        showToast({ type: "success", title: "Đã thanh toán", message: "Phần còn lại đã được xác nhận. Đang cập nhật..." });
        void load();
      }
    } catch (err) {
      showToast({ type: "error", title: "Lỗi", message: getApiErrorMessage(err, "Không thể tạo liên kết thanh toán phần còn lại.") });
    } finally {
      setIsPayingRemaining(false);
    }
  }

  async function handlePayRemainingWithWallet() {
    if (!booking || isPayingRemainingWithWallet) return;
    setIsPayingRemainingWithWallet(true);
    try {
      await payRemainingWithWallet(booking.id);
      void load();
      showToast({ type: "success", title: "Đã thanh toán", message: "Thanh toán phần còn lại bằng ví thành công!" });
    } catch (err) {
      showToast({ type: "error", title: "Lỗi", message: getApiErrorMessage(err, "Không thể thanh toán phần còn lại bằng ví.") });
    } finally {
      setIsPayingRemainingWithWallet(false);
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

  async function handleOwnerCancel() {
    if (!booking || isProcessing) return;
    setIsProcessing(true);
    try {
      const updated = await cancelBookingByOwner(booking.id, ownerCancelReason.trim() || undefined);
      setBooking(updated);
      bumpContracts();
      setShowOwnerCancelModal(false);
      setOwnerCancelReason("");
      showToast({ type: "success", title: "Đã hủy booking", message: "Booking đã bị hủy. Toàn bộ tiền cọc đã được hoàn vào ví khách hàng." });
    } catch (err) {
      showToast({ type: "error", title: "Hủy thất bại", message: getApiErrorMessage(err, "Không thể hủy booking.") });
    } finally {
      setIsProcessing(false);
    }
  }

  async function handleStaffConfirmCheckIn() {
    if (!booking || isProcessing || !staffCheckInReason.trim()) return;
    setIsProcessing(true);
    try {
      const updated = await staffConfirmCheckIn(booking.id, staffCheckInReason.trim());
      setBooking(updated);
      setInspectionReports(await getInspectionReports(booking.id));
      setShowStaffCheckInModal(false);
      setStaffCheckInReason("");
      showToast({ type: "success", title: "Đã xác nhận", message: "Nhân viên đã xác nhận check-in thay khách." });
    } catch (err) {
      showToast({ type: "error", title: "Lỗi", message: getApiErrorMessage(err, "Không thể xác nhận check-in.") });
    } finally {
      setIsProcessing(false);
    }
  }

  async function handleSubmitOwnerReview() {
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

  async function handleSubmitCustomerReview() {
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

  async function handleReplyReview(reviewId: number, comment: string, version?: number) {
    const updated = await replyReview(reviewId, comment, version);
    setReviews((current) => current.map((review) => review.id === updated.id ? updated : review));
    showToast({ type: "success", title: "Đã lưu phản hồi", message: "Phản hồi đánh giá đã được cập nhật." });
  }

  useEffect(() => {
    if (booking?.status === "InProgress" || booking?.status === "Returning") {
      setActualReturnAt(deviceHandoverTime());
    }
  }, [booking?.id, booking?.status]);

  if (isLoading) return <BookingDetailSkeleton />;
  if (!booking) return <p className="text-sm text-red-600">Không tìm thấy booking.</p>;
  const checkInReport = inspectionReports.find((report) => report.type === "CheckIn");
  const checkOutReport = inspectionReports.find((report) => report.type === "CheckOut");
  const isOwner = primaryRole === "Owner" && user?.userId === booking.ownerId;
  const isCustomer = primaryRole === "Customer" && user?.userId === booking.customerId;
  const isStaffViewer = !isOwner && !isCustomer
    && Boolean(user?.roles.some((role) => role === "Staff" || role === "Admin"));
  const actions = bookingActions(booking, inspectionReports, isOwner ? "Owner" : isCustomer ? "Customer" : undefined);
  const escrowSettling = canOwnerSettle(booking.status, booking.escrowStatus);
  const { withinHoldWindow, remainingHours: holdRemainingHours } = escrowHoldInfo(checkOutReport, booking.completedAt);
  const canCancelByOwner = canOwnerCancelBooking(booking.status, booking.startDate);
  const pickupReached = isPickupReached(checkoutStartDate(booking));
  const canCheckInNow = booking.status === "DepositPaid" && booking.canCheckInNow === true;
  const checkInBlockedMessage = booking.checkInUnavailableReason || "Chỉ có thể nhận sớm tối đa 2 tiếng nếu xe trống. Tải lại booking để kiểm tra.";

  const handoverView = location.pathname.endsWith("/check-in") ? "CheckIn" : location.pathname.endsWith("/check-out") ? "CheckOut" : null;
  const bookingPath = location.pathname.replace(/\/check-(in|out)$/, "");
  const checkInSection = <>
{/* Inspection & Check-in Details */}
          <Card className="overflow-hidden p-0 border border-ui-border shadow-sm rounded-xl">
            <div className="bg-gradient-to-r from-slate-50 to-slate-100/50 px-5 py-4 border-b border-ui-border flex items-center gap-2">
              <ClipboardCheck className="h-5 w-5 text-brand-600" />
              <h2 className="text-base font-bold text-text-primary">Biên bản bàn giao xe (Check-in)</h2>
            </div>

              <div className="p-5 space-y-4">
                {checkInReport ? (
                  <div className="space-y-4 rounded-xl border border-ui-border bg-surface-base/60 p-4">
                    <div className="flex items-center justify-between border-b border-ui-border/60 pb-3">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                        <span className="text-sm font-bold text-text-primary">Biên bản check-in của xe</span>
                      </div>
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold shadow-sm border ${checkInReport.isCustomerConfirmed ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-amber-50 text-amber-700 border-amber-200"}`}>
                        {checkInReport.requiresRevision ? "Khách yêu cầu lập lại" : checkInReport.isCustomerConfirmed ? "Khách đã xác nhận" : "Chờ khách xác nhận"}
                      </span>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="bg-surface-card p-3 rounded-lg border border-ui-border shadow-sm">
                        <p className="text-xs text-text-muted font-semibold uppercase tracking-wider">Odometer</p>
                        <p className="text-base font-bold text-text-primary mt-0.5">{checkInReport.odometerKm !== undefined ? `${checkInReport.odometerKm} km` : "-"}</p>
                      </div>
                      <div className="bg-surface-card p-3 rounded-lg border border-ui-border shadow-sm">
                        <p className="text-xs text-text-muted font-semibold uppercase tracking-wider">Nhiên liệu</p>
                        <p className="text-base font-bold text-text-primary mt-0.5">{checkInReport.fuelLevel || "-"}</p>
                      </div>
                      <div className="bg-surface-card p-3 rounded-lg border border-ui-border shadow-sm">
                        <p className="text-xs text-text-muted font-semibold uppercase tracking-wider">Trạng thái hư hại</p>
                        <p className={`text-base font-bold mt-0.5 ${checkInReport.damageNoted ? "text-rose-600" : "text-emerald-600"}`}>
                          {checkInReport.damageNoted ? "Có ghi nhận" : "Không hư hại"}
                        </p>
                      </div>
                    </div>

                    <InspectionPdfButton booking={booking} report={checkInReport} />
                    <InspectionFinancialSummary booking={booking} report={checkInReport} />
                    {checkInReport.damageDescription && (
                      <div className="bg-surface-card p-3.5 rounded-lg border border-ui-border shadow-sm">
                        <p className="text-xs font-bold uppercase tracking-wider text-text-muted mb-1">Mô tả tình trạng</p>
                        <p className="text-sm text-text-secondary">{checkInReport.damageDescription}</p>
                      </div>
                    )}

                    {checkInReport.images && checkInReport.images.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs font-bold uppercase tracking-wider text-text-muted">Ảnh hiện trạng bàn giao</p>
<InspectionImageGallery images={checkInReport.images} />
                      </div>
                    )}

                    {isCustomer && !checkInReport.requiresRevision && !checkInReport.isCustomerConfirmed && ["DepositPaid", "Confirmed"].includes(booking.status) && canCheckInNow && (
                      <Button variant="primary" onClick={handleConfirmCheckIn} disabled={isRequestingRevision || revisionReport !== null} isLoading={isConfirmingCheckIn} className="w-full font-bold shadow-md">
                        <Check className="h-4 w-4 mr-1.5" /> Đồng ý biên bản và nhận xe
                      </Button>
                    )}
                    {checkInReport.requiresRevision && (
                      <Alert variant="warning">Đã yêu cầu lập lại: {checkInReport.revisionReason}. Chuyến chưa bắt đầu. Chờ chủ xe gửi biên bản mới để khách kiểm tra lại.</Alert>
                    )}
                    {isCustomer && booking.status === "DepositPaid" && !checkInReport.isCustomerConfirmed && !checkInReport.requiresRevision && (
                      <Button variant="outline" className="w-full" disabled={isConfirmingCheckIn || isRequestingRevision} onClick={() => { setRevisionReport(checkInReport); setRevisionReason(""); setRevisionError(""); }}>
                        Không đồng ý biên bản / Yêu cầu lập lại
                      </Button>
                    )}
                    {isCustomer && !checkInReport.isCustomerConfirmed && ["DepositPaid", "Confirmed"].includes(booking.status) && !canCheckInNow && (
                      <div className="flex gap-2.5 items-center rounded-xl bg-amber-50 p-4 border border-amber-200">
                        <Clock className="h-5 w-5 text-amber-600 shrink-0" />
                        <p className="text-sm text-amber-800">
                          {checkInBlockedMessage} {booking.checkInOpensAt ? `Mở nhận sớm từ ${formatDateTime(booking.checkInOpensAt)}.` : ""}
                        </p>
                      </div>
                    )}
                  </div>
                ) : null}
                {(!checkInReport || checkInReport.requiresRevision) && (booking.status === "DepositPaid" || booking.status === "Confirmed") ? (
                  <div className="space-y-4">
                    {isOwner && canCheckInNow && (
                    <div className="space-y-4 rounded-xl border border-dashed border-brand-200 bg-brand-50/10 p-5">
                    <div className="flex gap-2.5 items-start">
                      <Info className="h-5 w-5 text-brand-600 shrink-0 mt-0.5" />
                      <div>
                        <h4 className="text-sm font-bold text-text-primary">Tạo biên bản check-in xe</h4>
                        <p className="text-xs text-text-muted mt-0.5">Vui lòng cập nhật hình ảnh và các thông số hiện tại của phương tiện trước khi chính thức giao xe cho khách hàng.</p>
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-text-secondary">Chỉ số Odometer (Km)</label>
                        <input
                          type="number"
                          min="0"
                          value={odometerKm}
                          onChange={(e) => setOdometerKm(e.target.value)}
                          placeholder="Ví dụ: 15400"
                          className="h-10 w-full rounded-lg border border-ui-border-strong bg-surface-card px-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 transition"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-text-secondary">Mức nhiên liệu hiện tại</label>
                        <input
                          type="text"
                          value={fuelLevel}
                          onChange={(e) => setFuelLevel(e.target.value)}
                          placeholder="Ví dụ: Đầy bình, 4/5 vạch..."
                          className="h-10 w-full rounded-lg border border-ui-border-strong bg-surface-card px-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 transition"
                        />
                      </div>
                    </div>

                    <div className="space-y-3 pt-1">
                      <label className="flex items-center gap-2 text-sm font-medium text-text-secondary cursor-pointer">
                        <input
                          type="checkbox"
                          checked={damageNoted}
                          onChange={(e) => setDamageNoted(e.target.checked)}
                          className="h-4.5 w-4.5 rounded border-ui-border-strong text-brand-600 focus:ring-brand-500"
                        />
                        <span>Có trầy xước / vết móp méo bên ngoài cần ghi nhận</span>
                      </label>

                      <div className="space-y-1">
                        <label className="text-xs font-bold text-text-secondary">Chi tiết mô tả hiện trạng</label>
                        <textarea
                          value={damageDescription}
                          onChange={(e) => setDamageDescription(e.target.value)}
                          rows={3}
                          placeholder="Mô tả cụ thể vị trí trầy xước hoặc các phụ kiện đi kèm để đối chiếu..."
                          className="w-full rounded-lg border border-ui-border-strong bg-surface-card px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 transition"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-bold text-text-secondary">Ảnh hiện trạng bàn bàn giao (Bắt buộc)</label>
                      <InspectionCamera disabled={isProcessing || checkInUpload.preparing} remaining={12 - checkInUpload.photos.length} onCapture={checkInUpload.select} />
                      <InspectionUploadPreview photos={checkInUpload.photos} onRemove={checkInUpload.remove} disabled={isProcessing} />
                    {checkInImages.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <p className="text-xs font-semibold text-brand-700 bg-brand-50 border border-brand-100 rounded px-2.5 py-1">
                            Đã chọn {checkInImages.length} hình ảnh
                          </p>
                          <button
                            type="button"
                            onClick={() => checkInUpload.clear()}
                            className="text-xs text-rose-600 hover:underline font-bold"
                          >
                            Xóa hết chọn lại
                          </button>
                        </div>
                      )}
                    </div>

                    <Button
                      variant="primary"
                      onClick={handleCreateCheckInReport}
                      isLoading={isProcessing}
                      disabled={checkInImages.length === 0 || checkInUpload.preparing}
                      className="w-full shadow-md font-bold"
                    >
                      {checkInReport?.requiresRevision ? "Gửi lại biên bản đã sửa" : "Xác nhận tạo biên bản Check-in"}
                    </Button>
                  </div>
                    )}
                    {isOwner && !canCheckInNow && (
                  <div className="flex gap-2.5 items-center rounded-xl bg-amber-50 p-4 border border-amber-200">
                    <Clock className="h-5 w-5 text-amber-600 shrink-0" />
                    <p className="text-sm text-amber-800">
                      {checkInBlockedMessage} {booking.checkInOpensAt ? `Mở nhận sớm từ ${formatDateTime(booking.checkInOpensAt)}.` : ""}
                    </p>
                  </div>
                    )}
                    {isCustomer && !checkInReport && (
                  <div className="flex gap-2.5 items-center rounded-xl bg-brand-50 p-4 border border-brand-200">
                    <Clock className="h-5 w-5 text-brand-600 shrink-0" />
                    <p className="text-sm text-text-secondary">
                      Chủ xe sẽ lập biên bản bàn giao xe (check-in). Bạn sẽ nhận biên bản để xác nhận sau khi thanh toán cọc thành công.
                    </p>
                  </div>
                    )}
{isStaffViewer && (
                  booking.status === "DepositPaid" && checkInReport && !checkInReport.isCustomerConfirmed ? (
                    <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
                      <div className="flex gap-2.5 items-start">
                        <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                          <p className="text-sm font-bold text-text-primary">Khách chưa xác nhận check-in</p>
                          <p className="text-xs text-text-secondary mt-0.5">Nhân viên có thể xác nhận check-in thay khách (bắt buộc nhập lý do), dùng khi không có hợp đồng hiệu lực để bàn giao xe.</p>
                        </div>
                      </div>
                      <Button variant="secondary" onClick={() => setShowStaffCheckInModal(true)} disabled={!canCheckInNow} className="w-full border-amber-200 text-amber-800 hover:bg-amber-100 font-bold">
                        Xác nhận check-in thay khách
                      </Button>
                      {!canCheckInNow && (
                        <p className="text-xs font-medium text-amber-700">
                          {checkInBlockedMessage}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="flex gap-2.5 items-center rounded-xl bg-surface-base p-4 border border-ui-border">
                      <Lock className="h-5 w-5 text-text-muted shrink-0" />
                      <p className="text-sm text-text-muted">
                        Chỉ có thể check-in sau khi khách thuê đã thanh toán đặt cọc thành công.
                      </p>
                    </div>
                  )
                )}
                  </div>
                ) : (
                  <div className="flex gap-2.5 items-center rounded-xl bg-surface-base p-4 border border-ui-border">
                    <Lock className="h-5 w-5 text-text-muted shrink-0" />
                    <p className="text-sm text-text-muted">
                      Chỉ có thể check-in sau khi khách thuê đã thanh toán đặt cọc thành công.
                    </p>
                  </div>
                )}
              </div>
          </Card>
  </>;
  const checkOutSection = <>
{/* Inspection & Check-out Details */}
          <Card className="overflow-hidden p-0 border border-ui-border shadow-sm rounded-xl">
            <div className="bg-gradient-to-r from-slate-50 to-slate-100/50 px-5 py-4 border-b border-ui-border flex items-center gap-2">
              <ClipboardCheck className="h-5 w-5 text-brand-600" />
              <h2 className="text-base font-bold text-text-primary">Biên bản trả xe (Check-out)</h2>
            </div>
            <div className="p-5 space-y-4">
              {checkOutReport ? (
                <div className="space-y-4 rounded-xl border border-ui-border bg-surface-base/60 p-4">
                  <div className="flex items-center justify-between border-b border-ui-border/60 pb-3">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                      <span className="text-sm font-bold text-text-primary">Biên bản check-out của xe</span>
                    </div>
                    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold shadow-sm border ${checkOutReport.isCustomerConfirmed ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-amber-50 text-amber-700 border-amber-200"}`}>
                      {checkOutReport.isCustomerConfirmed ? "Khách đã xác nhận" : "Chờ khách xác nhận"}
                    </span>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="bg-surface-card p-3 rounded-lg border border-ui-border shadow-sm">
                      <p className="text-xs text-text-muted font-semibold uppercase tracking-wider">Odometer</p>
                      <p className="text-base font-bold text-text-primary mt-0.5">{checkOutReport.odometerKm !== undefined ? `${checkOutReport.odometerKm} km` : "-"}</p>
                    </div>
                    <div className="bg-surface-card p-3 rounded-lg border border-ui-border shadow-sm">
                      <p className="text-xs text-text-muted font-semibold uppercase tracking-wider">Nhiên liệu</p>
                      <p className="text-base font-bold text-text-primary mt-0.5">{checkOutReport.fuelLevel || "-"}</p>
                    </div>
                    <div className="bg-surface-card p-3 rounded-lg border border-ui-border shadow-sm">
                      <p className="text-xs text-text-muted font-semibold uppercase tracking-wider">Trạng thái hư hại</p>
                      <p className={`text-base font-bold mt-0.5 ${checkOutReport.damageNoted ? "text-rose-600" : "text-emerald-600"}`}>
                        {checkOutReport.damageNoted ? "Có ghi nhận" : "Không hư hại"}
                      </p>
                    </div>
                  </div>
                  <p className="text-sm">Giờ bàn giao: {checkOutReport.actualReturnAt ? new Date(checkOutReport.actualReturnAt).toLocaleString("vi-VN") : "Biên bản cũ chưa ghi riêng"}.</p>
                  <InspectionPdfButton booking={booking} report={checkOutReport} />
                  <InspectionFinancialSummary booking={booking} report={checkOutReport} />
                  <CheckoutReportHistory report={checkOutReport} />
                  {isOwner && <CheckoutReportEditor booking={booking} report={checkOutReport} initialKm={checkInReport?.odometerKm} onSaved={load} />}
                  {checkOutReport.damageDescription && (
                    <div className="bg-surface-card p-3.5 rounded-lg border border-ui-border shadow-sm">
                      <p className="text-xs font-bold uppercase tracking-wider text-text-muted mb-1">Mô tả tình trạng</p>
                      <p className="text-sm text-text-secondary">{checkOutReport.damageDescription}</p>
                    </div>
                  )}
                  {checkOutReport.images && checkOutReport.images.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-text-muted">Ảnh hiện trạng trả xe</p>
<InspectionImageGallery images={checkOutReport.images} />
                    </div>
                  )}
                  {isOwner && booking.status === "Returning" && (
                    <div className="flex gap-2.5 items-center rounded-xl bg-amber-50 p-4 border border-amber-200">
                      <Clock className="h-5 w-5 text-amber-600 shrink-0" />
                      <p className="text-sm text-amber-800">
                        Đã lập biên bản. Đang chờ khách hàng xác nhận đã trả xe, sau đó bạn có thể xác nhận đã nhận.
                      </p>
                    </div>
                  )}
                  {actions.disputeCheckOut && <Link className="block text-sm text-red-700 underline" to={`/customer/disputes?bookingId=${booking.id}&reportType=Damage`}>Không đồng ý giờ bàn giao / biên bản / phụ phí — mở tranh chấp</Link>}
                  {actions.confirmCheckOut && (
                    <Button variant="primary" onClick={() => setCheckoutToConfirm(checkOutReport)} disabled={isConfirmingCheckOut} className="w-full font-bold">Kiểm tra biên bản và xác nhận trả xe</Button>
                  )}
                  {isCustomer && !checkOutReport.isCustomerConfirmed && (booking.status === "Returning" || booking.status === "InProgress") && !pickupReached && (
                    <div className="flex gap-2.5 items-center rounded-xl bg-amber-50 p-4 border border-amber-200">
                      <Clock className="h-5 w-5 text-amber-600 shrink-0" />
                      <p className="text-sm text-amber-800">
                        Chưa đến ngày nhận xe ({new Date(booking.startDate).toLocaleDateString("vi-VN")}). Nút xác nhận sẽ mở sau thời điểm nhận xe.
                      </p>
                    </div>
                  )}
                </div>
              ) : actions.createCheckOut ? (
                <div className="space-y-4 rounded-xl border border-dashed border-brand-200 bg-brand-50/10 p-5">
                  <div className="flex gap-2.5 items-start">
                    <Info className="h-5 w-5 text-brand-600 shrink-0 mt-0.5" />
                    <div>
                      <h4 className="text-sm font-bold text-text-primary">Tạo biên bản check-out xe</h4>
                      <label className="block text-sm">Giờ thực tế nhận lại xe<input type="datetime-local" value={actualReturnAt} onChange={e => setActualReturnAt(e.target.value)} className="mt-1 block w-full rounded-md border p-2" /><button type="button" onClick={() => setActualReturnAt(deviceHandoverTime())} className="mt-2 text-sm font-medium text-brand-700 underline">Lấy giờ hiện tại</button></label>
                      <MileageFeePreview booking={booking} initialKm={checkInReport?.odometerKm} finalKm={odometerOutKm} />
                      <CheckoutSurchargePicker booking={booking} value={additionalSurcharges} onChange={setAdditionalSurcharges} disabled={isProcessing} />
                      <p className="text-xs text-text-muted mt-0.5">Ghi nhận tình trạng xe tại thời điểm nhận lại từ khách hàng.</p>
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-text-secondary">Chỉ số Odometer (Km)</label>
                      <input type="number" min="0" value={odometerOutKm} onChange={(e) => setOdometerOutKm(e.target.value)} placeholder="Ví dụ: 15800" className="h-10 w-full rounded-lg border border-ui-border-strong bg-surface-card px-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 transition" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-text-secondary">Mức nhiên liệu hiện tại</label>
                      <input type="text" value={fuelOutLevel} onChange={(e) => setFuelOutLevel(e.target.value)} placeholder="Ví dụ: Đầy bình, 4/5 vạch..." className="h-10 w-full rounded-lg border border-ui-border-strong bg-surface-card px-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 transition" />
                    </div>
                  </div>
                  <div className="space-y-3 pt-1">
                    <label className="flex items-center gap-2 text-sm font-medium text-text-secondary cursor-pointer">
                      <input type="checkbox" checked={damageOutNoted} onChange={(e) => setDamageOutNoted(e.target.checked)} className="h-4.5 w-4.5 rounded border-ui-border-strong text-brand-600 focus:ring-brand-500" />
                      <span>Có trầy xước / hư hại phát sinh trong chuyến đi</span>
                    </label>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-text-secondary">Chi tiết mô tả hiện trạng</label>
                      <textarea value={damageOutDescription} onChange={(e) => setDamageOutDescription(e.target.value)} rows={3} placeholder="Mô tả vị trí hư hại để đối chiếu với check-in..." className="w-full rounded-lg border border-ui-border-strong bg-surface-card px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 transition" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-text-secondary">Ảnh hiện trạng trả xe (Bắt buộc)</label>
                    <InspectionCamera disabled={isProcessing || checkOutUpload.preparing} remaining={12 - checkOutUpload.photos.length} onCapture={checkOutUpload.select} />
                    <InspectionUploadPreview photos={checkOutUpload.photos} onRemove={checkOutUpload.remove} disabled={isProcessing} />
                    {checkOutImages.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <p className="text-xs font-semibold text-brand-700 bg-brand-50 border border-brand-100 rounded px-2.5 py-1">Đã chọn {checkOutImages.length} hình ảnh</p>
                        <button type="button" onClick={() => checkOutUpload.clear()} className="text-xs text-rose-600 hover:underline font-bold">Xóa hết chọn lại</button>
                      </div>
                    )}
                  </div>
                  <Button variant="primary" onClick={handleCreateCheckOutReport} isLoading={isProcessing} disabled={checkOutImages.length === 0 || checkOutUpload.preparing} className="w-full shadow-md font-bold">
                    Xác nhận tạo biên bản Check-out
                  </Button>
                </div>
              ) : isCustomer && booking.status === "InProgress" && pickupReached ? (
                <div className="flex gap-2.5 items-center rounded-xl bg-brand-50 p-4 border border-brand-200">
                  <Check className="h-5 w-5 text-brand-600 shrink-0" />
                  <div className="flex-1 text-sm text-text-secondary">
                    Bạn đã đưa xe về đúng điểm trả? Bấm để báo chủ xe đã trả xe.
                  </div>
                  <Button variant="primary" onClick={handleReportReturn} isLoading={isReportingReturn} className="font-bold shadow-md shrink-0">
                    <Check className="h-4 w-4 mr-1.5" /> Tôi đã trả xe
                  </Button>
                </div>
              ) : isCustomer && booking.status === "Returning" ? (
                <div className="flex gap-2.5 items-center rounded-xl bg-indigo-50 p-4 border border-indigo-200">
                  <Clock className="h-5 w-5 text-indigo-600 shrink-0" />
                  <p className="text-sm text-text-secondary">
                    Bạn đã báo trả xe. Chủ xe sẽ lập biên bản check-out và bạn xác nhận để hoàn tất.
                  </p>
                </div>
              ) : isCustomer && booking.status === "InProgress" ? (
                <div className="flex gap-2.5 items-center rounded-xl bg-brand-50 p-4 border border-brand-200">
                  <Clock className="h-5 w-5 text-brand-600 shrink-0" />
                  <p className="text-sm text-text-secondary">
                    Chủ xe sẽ ghi nhận biên bản trả xe sau khi nhận lại phương tiện. Bạn sẽ xác nhận biên bản trước khi chuyến đi được hoàn tất.
                  </p>
                </div>
              ) : (
                <div className="flex gap-2.5 items-center rounded-xl bg-surface-base p-4 border border-ui-border">
                  <Lock className="h-5 w-5 text-text-muted shrink-0" />
                  <p className="text-sm text-text-muted">
                    Biên bản trả xe sẽ được lập sau khi chuyến đi bắt đầu và phương tiện được trả về.
                  </p>
                </div>
              )}
            </div>
          </Card>
    {actions.confirmReceipt && <Button onClick={handleOwnerConfirmReceipt} isLoading={isProcessing}>Xác nhận đã nhận xe</Button>}
    <OutstandingSurchargeCard booking={booking} report={checkOutReport} role={isOwner ? "Owner" : isCustomer ? "Customer" : undefined} onUpdated={load} />
  </>;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Navigation Top */}
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" onClick={() => handoverView ? navigate(bookingPath) : navigate(-1)} className="hover:bg-surface-subtle text-text-secondary font-medium">
          <ArrowLeft className="h-4 w-4 mr-1.5" /> Quay lại
        </Button>
        <span className="text-xs font-semibold uppercase tracking-wider text-text-muted bg-surface-subtle border border-ui-border px-3 py-1 rounded-full">
          Phân hệ: {primaryRole === "Owner" ? "Chủ xe" : primaryRole === "Customer" ? "Khách thuê" : "Nhân viên"}
        </span>
      </div>

      {handoverView ? <div className="mx-auto max-w-3xl space-y-5">
        <OperationsHero><div><h1 className={operations ? "ops-hero-content " : "text-xl font-bold text-text-primary"}>{handoverView === "CheckIn" ? "Nhận xe · Check-in" : "Trả xe · Check-out"}</h1><p className="mt-1 text-sm text-text-muted">{booking.bookingCode} · Kiểm tra biên bản, ảnh xe và các khoản thanh toán trước khi xác nhận.</p></div></OperationsHero>
        {handoverView === "CheckIn" ? checkInSection : checkOutSection}
      </div> : <>
      {/* Hero Header Card */}
      <OperationsHero><div className="ops-page-heading-row">
          <div className="ops-page-heading-copy">
            <h1 className="flex flex-wrap items-center gap-2">
              Đơn thuê <span className="font-mono select-all">{booking.bookingCode}</span>
            </h1>
            <p className="mt-1.5 text-xs text-text-muted">Ngày yêu cầu: {formatDateTime(booking.createdAt)}</p>
          </div>
          <div className="ops-page-heading-actions">
            <span className={`inline-flex items-center rounded-full border px-3.5 py-1 text-xs font-semibold shadow-sm ${statusColors[booking.status] ?? "border-ui-border bg-surface-base text-text-secondary"}`}>
              <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-current animate-pulse" />
              {statusLabels[booking.status] ?? booking.status}
            </span>
            {primaryRole === "Owner" && (
              <RiskScoreBadge score={booking.riskScore} />
            )}
            {(isOwner || isCustomer) && <Link to={`${isOwner ? "/owner" : "/customer"}/support-tickets?bookingId=${booking.id}`} className="inline-flex min-h-10 items-center rounded-xl border border-teal-200 bg-teal-50 px-3 text-sm font-semibold text-teal-800 hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/30 dark:text-teal-200">Yêu cầu hỗ trợ</Link>}
            <ReportViolationButton targetType="Booking" targetId={booking.id} targetLabel={booking.bookingCode} />
          </div>
      </div></OperationsHero>

      {/* Cọc bổ sung khi gia hạn: đang chờ khách thanh toán qua PayOS */}
      {pendingTopUp && pendingTopUp.amount > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 sm:p-5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-amber-800 flex items-center gap-2">
                <Timer className="h-4 w-4" />
                {isCustomer
                  ? "Thanh toán cọc bổ sung để hoàn tất việc gia hạn hợp đồng"
                  : "Khách cần thanh toán cọc bổ sung để hoàn tất việc gia hạn hợp đồng"}
              </p>
              <p className="mt-1 text-xs text-amber-700">
                Sau khi gia hạn, tổng tiền thuê tăng lên nên cần bổ sung thêm{" "}
                <span className="font-bold">{formatCurrency(pendingTopUp.amount)}</span>
                {pendingTopUp.dueAt && (
                  <>
                    {" "}
                    trước{" "}
                    <span className="font-bold">{formatDateTime(pendingTopUp.dueAt)}</span>
                  </>
                )}
                . Nếu quá hạn, yêu cầu gia hạn sẽ bị hủy và hợp đồng cũ tiếp tục hiệu lực.
              </p>
            </div>
            {isCustomer && (
              <Button
                variant="primary"
                onClick={handlePayTopUp}
                isLoading={isPayingTopUp}
                className="shrink-0 font-bold shadow-md"
              >
                <ExternalLink className="h-4 w-4 mr-1.5" /> Thanh toán qua PayOS
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Main Two-Column Grid Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">

        {/* Left Column - Main Content (lg:col-span-2) */}
        <div className="lg:col-span-2 space-y-6">

          {/* Vehicle Information */}
          <Card className="overflow-hidden p-0 border border-ui-border shadow-sm rounded-xl">
            <div className="bg-gradient-to-r from-slate-50 to-slate-100/50 px-5 py-4 border-b border-ui-border flex items-center gap-2">
              <Car className="h-5 w-5 text-brand-600" />
              <h2 className="text-base font-bold text-text-primary">Thông tin phương tiện</h2>
            </div>
            <div className="p-5 flex flex-col sm:flex-row gap-5 items-start sm:items-center">
              {booking.vehicleImage ? (
                <div className="relative group overflow-hidden rounded-lg border border-ui-border bg-surface-base shrink-0">
                  <img
                    src={booking.vehicleImage}
                    alt={booking.vehicleName ?? "Phương tiện"}
                    className="h-24 w-36 object-cover transition duration-300 group-hover:scale-105"
                  />
                </div>
              ) : (
                <div className="h-24 w-36 rounded-lg bg-gradient-to-br from-brand-50 to-violet-50 border border-brand-100 flex flex-col items-center justify-center shrink-0 text-brand-400">
                  <Car className="h-8 w-8 mb-1" />
                  <span className="text-caption font-medium uppercase tracking-wider text-brand-600">MoveVN</span>
                </div>
              )}
              <div className="space-y-1.5">
                <h3 className="text-lg font-bold text-text-primary leading-tight">
                  <Link to={`/vehicle/${booking.vehicleId}`} className="hover:text-brand-700 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500">
                    {booking.vehicleName ?? `Phương tiện #${booking.vehicleId}`}
                  </Link>
                </h3>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-text-muted">
                  <div className="flex items-center gap-1.5">
                    <User className="h-4 w-4 text-text-muted" />
                    <span>Chủ xe: <Link to={userProfilePath(booking.ownerId)} className="font-semibold text-brand-700 underline decoration-brand-200 underline-offset-2 hover:text-brand-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500">{booking.ownerName?.trim() || `Chủ xe #${booking.ownerId}`}</Link></span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-slate-355" />
                    <span>Khách thuê: <Link to={userProfilePath(booking.customerId)} className="font-semibold text-brand-700 underline decoration-brand-200 underline-offset-2 hover:text-brand-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500">{booking.customerName?.trim() || `Khách hàng #${booking.customerId}`}</Link></span>
                  </div>
                </div>
              </div>
            </div>
          </Card>

          {/* Schedule & Pickup/Return Address */}
          <Card className="overflow-hidden p-0 border border-ui-border shadow-sm rounded-xl">
            <div className="bg-gradient-to-r from-slate-50 to-slate-100/50 px-5 py-4 border-b border-ui-border flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-brand-600" />
              <h2 className="text-base font-bold text-text-primary">Lịch trình & Địa điểm</h2>
            </div>

            <div className="p-5 space-y-5">
              <div className="grid gap-6 sm:grid-cols-2 relative">
                {/* Pick up */}
                <div className="relative pl-5 border-l-2 border-brand-500 space-y-1">
                  <div className="absolute -left-[6px] top-1.5 h-2.5 w-2.5 rounded-full bg-brand-600 ring-4 ring-brand-100" />
                  <p className="text-xs font-bold uppercase tracking-wider text-brand-600">Nhận xe</p>
                  <p className="text-lg font-bold text-text-primary">{formatDateTime(booking.startDate)}</p>
                  <div className="flex items-center gap-1 text-sm font-semibold text-brand-700 pt-0.5">
                    <Clock className="h-4 w-4 shrink-0" />
                    <span>{formatTime(booking.startDate)}</span>
                  </div>
                  <div className="flex items-start gap-1 text-sm text-text-secondary pt-0.5">
                    <MapPin className="h-4.5 w-4.5 text-text-muted shrink-0 mt-0.5" />
                    <span>{booking.pickupAddress}</span>
                  </div>
                </div>

                {/* Return */}
                <div className="relative pl-5 border-l-2 border-emerald-500 space-y-1">
                  <div className="absolute -left-[6px] top-1.5 h-2.5 w-2.5 rounded-full bg-emerald-600 ring-4 ring-emerald-100" />
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-600">Trả xe</p>
                  <p className="text-lg font-bold text-text-primary">{formatDateTime(booking.endDate)}</p>
                  <div className="flex items-center gap-1 text-sm font-semibold text-emerald-700 pt-0.5">
                    <Clock className="h-4 w-4 shrink-0" />
                    <span>{formatTime(booking.endDate)}</span>
                  </div>
                  <div className="flex items-start gap-1 text-sm text-text-secondary pt-0.5">
                    <MapPin className="h-4.5 w-4.5 text-text-muted shrink-0 mt-0.5" />
                    <span>{booking.returnAddress || booking.pickupAddress}</span>
                  </div>
                </div>
              </div>

              {isOwner && ["InProgress", "Returning"].includes(booking.status) && (
                <Link
                  to={`/owner/bookings/${booking.id}/tracking`}
                  className="inline-flex items-center gap-2 text-sm font-bold text-brand-700 transition-colors hover:text-brand-800 hover:underline"
                >
                  <MapPin className="h-4 w-4" />
                  Xem vị trí xe theo thời gian thực (GPS)
                </Link>
              )}

              {booking.customerNote && (
                <div className="rounded-lg border border-ui-border bg-surface-base/50 p-4">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-text-muted tracking-wider mb-1">
                    <Info className="h-3.5 w-3.5 text-text-muted" />
                    <span>Ghi chú thuê xe</span>
                  </div>
                  <p className="text-sm text-text-secondary italic">"{booking.customerNote}"</p>
                </div>
              )}
            </div>
          </Card>

          {/* Owner Risk Scoring detail */}
          {primaryRole === "Owner" && (
            <Card className="overflow-hidden p-0 border border-ui-border shadow-sm rounded-xl">
              <div className="bg-gradient-to-r from-slate-50 to-slate-100/50 px-5 py-4 border-b border-ui-border flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-amber-500" />
                  <h2 className="text-base font-bold text-text-primary">Đánh giá rủi ro</h2>
                </div>
                <RiskScoreBadge score={booking.riskScore} />
              </div>
              <div className="p-5 space-y-4">
                <p className="text-sm text-text-secondary">
                  Điểm đánh giá tự động dựa trên lịch sử thuê xe và hồ sơ của khách hàng để hỗ trợ chủ xe duyệt yêu cầu.
                </p>

                <div className="border-t border-ui-border pt-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-text-muted">Các tín hiệu ghi nhận</p>
                  {booking.riskFactors && booking.riskFactors.length > 0 ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {booking.riskFactors.map((factor) => (
                        <span
                          key={factor}
                          className="rounded-lg bg-surface-base border border-ui-border px-3 py-1.5 text-xs font-medium text-text-secondary shadow-sm"
                        >
                          {factor}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-text-muted italic">
                      Không phát hiện tín hiệu bất thường. Khách hàng có điểm tín nhiệm tốt.
                    </p>
                  )}
                </div>
              </div>
            </Card>
          )}

          <div className="divide-y divide-ui-border rounded-xl border border-ui-border bg-surface-card">
            {(["CheckIn", "CheckOut"] as const).map(type => {
              const report = type === "CheckIn" ? checkInReport : checkOutReport;
              return <Link key={type} to={`${bookingPath}/${type === "CheckIn" ? "check-in" : "check-out"}`} className="flex items-center justify-between gap-4 p-5 hover:bg-surface-base">
                <div><h2 className="font-semibold text-text-primary">{type === "CheckIn" ? "Nhận xe · Check-in" : "Trả xe · Check-out"}</h2><p className="mt-1 text-sm text-text-muted">{!report ? "Chưa có biên bản" : report.requiresRevision ? "Cần lập lại biên bản" : report.isCustomerConfirmed ? "Khách đã xác nhận" : "Chờ khách xác nhận"}{report ? ` · Phiên bản ${report.version ?? 1}` : ""}</p><span className="mt-2 block text-sm font-medium text-brand-700">Xem biên bản và thao tác</span></div><ExternalLink className="h-4 w-4 shrink-0 text-brand-600" />
              </Link>;
            })}
          </div>

          <OutstandingSurchargeCard booking={booking} report={checkOutReport} role={isOwner ? "Owner" : isCustomer ? "Customer" : undefined} onUpdated={load} />

          {/* Surcharge Terms (snapshot tại thời điểm đặt xe) */}
          <details className="overflow-hidden p-0 border border-ui-border shadow-sm rounded-xl">
            <summary className="bg-gradient-to-r from-slate-50 to-slate-100/50 px-5 py-4 border-b border-ui-border flex items-center gap-2">
              <Tag className="h-5 w-5 text-brand-600" />
              <h2 className="text-base font-bold text-text-primary">Quy định phí phụ thu</h2>
            </summary>
            <div className="p-5">
              <div className="flex gap-2 items-start rounded-lg bg-brand-50/40 border border-brand-100 p-3 text-xs text-brand-800">
                <Info className="h-4 w-4 shrink-0 text-brand-600 mt-0.5" />
                <span>
                  Bản quy định phí được <strong>chốt tại thời điểm đặt xe</strong> (snapshot). Phí thực thu (nếu có) sẽ được đối chiếu với bản này.
                </span>
              </div>

              {booking.surchargeTerms?.length > 0 ? (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-ui-border text-left text-xs font-bold uppercase tracking-wider text-text-muted">
                        <th className="px-3 py-2.5">Phí</th>
                        <th className="px-3 py-2.5">Cách tính</th>
                        <th className="px-3 py-2.5 text-right">Đơn giá</th>
                        <th className="px-3 py-2.5">Định mức</th>
                        <th className="px-3 py-2.5 text-right">Tối đa</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-ui-border">
                      {booking.surchargeTerms.map((term) => (
                        <tr key={term.id} className="hover:bg-surface-base/60 transition">
                          <td className="px-3 py-3">
                            <p className="font-bold text-text-primary">{term.name}</p>
                            <p className="text-xs text-text-muted font-medium uppercase tracking-wide">{term.feeType}</p>
                          </td>
                          <td className="px-3 py-3 text-text-secondary">
                            {term.calculationMethod === "Fixed" ? "Cố định" : term.calculationMethod === "PerKm" ? "Theo km" : "Theo giờ"}
                          </td>
                          <td className="px-3 py-3 text-right font-semibold text-text-primary whitespace-nowrap">
                            {formatCurrency(term.unitPrice)}
                          </td>
                          <td className="px-3 py-3 text-text-secondary whitespace-nowrap">
                            {term.includedKm ? `${term.includedKm} km` : "-"}
                            <span className="text-xs text-text-muted block">
                              {term.allowanceScope === "PerDay" ? "mỗi ngày" : term.allowanceScope === "PerBooking" ? "mỗi lần thuê" : ""}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-right text-text-secondary whitespace-nowrap">
                            {term.maxAmount ? formatCurrency(term.maxAmount) : "-"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="mt-4 text-sm text-text-muted italic">Không có quy định phí phụ thu nào cho booking này.</p>
              )}
            </div>
          </details>

          {/* Hợp đồng thuê xe */}
          <ContractSection booking={booking} refreshToken={contractRefresh} />

          {booking.status === "Completed" && isOwner && (
            <Card className="space-y-4 rounded-xl p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-text-primary">Đánh giá khách hàng</h2>
                {!alreadyReviewed && !showReviewForm && (
                  <Button variant="secondary" size="sm" onClick={() => setShowReviewForm(true)}>
                    <Star className="h-4 w-4" /> Đánh giá khách
                  </Button>
                )}
              </div>

              {showReviewForm && !alreadyReviewed && (
                <div className="space-y-4 rounded-lg border border-ui-border bg-surface-base p-4">
                  <h3 className="font-semibold text-text-primary">Đánh giá khách hàng</h3>
                  <StarRatingInput value={reviewRating} onChange={setReviewRating} label="Đánh giá" />
                  <div>
                    <p className="mb-1 text-xs font-medium text-text-muted">Nhận xét</p>
                    <textarea value={reviewComment} onChange={(e) => setReviewComment(e.target.value)} rows={3} placeholder="Nhận xét về khách hàng..." className="w-full rounded-md border border-ui-border-strong px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
                  </div>
                  <div className="flex gap-2">
                    <Button variant="primary" onClick={handleSubmitOwnerReview} isLoading={isSubmittingReview} disabled={reviewRating === 0}>
                      Gửi đánh giá
                    </Button>
                    <Button variant="ghost" onClick={() => setShowReviewForm(false)}>Hủy</Button>
                  </div>
                </div>
              )}

              {alreadyReviewed && reviews.filter((r) => r.reviewType === "Owner").length === 0 && (
                <p className="text-sm text-text-muted">Bạn đã gửi đánh giá cho chuyến đi này.</p>
              )}
            </Card>
          )}

          {booking.status === "Completed" && isCustomer && (
            <Card className="space-y-4 rounded-xl p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-text-primary">Đánh giá chuyến đi</h2>
                {!alreadyReviewed && !showReviewForm && (
                  <Button variant="secondary" size="sm" onClick={() => setShowReviewForm(true)}>
                    <Star className="h-4 w-4" /> Viết đánh giá
                  </Button>
                )}
              </div>

              {showReviewForm && !alreadyReviewed && (
                <div className="space-y-4 rounded-lg border border-ui-border bg-surface-base p-4">
                  <h3 className="font-semibold text-text-primary">Đánh giá xe và chủ xe</h3>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <StarRatingInput value={reviewRating} onChange={setReviewRating} label="Đánh giá tổng quan" />
                    <StarRatingInput value={reviewCleanliness} onChange={setReviewCleanliness} label="Vệ sinh" />
                    <StarRatingInput value={reviewAccuracy} onChange={setReviewAccuracy} label="Chính xác mô tả" />
                    <StarRatingInput value={reviewSupport} onChange={setReviewSupport} label="Hỗ trợ" />
                  </div>
                  <div>
                    <p className="mb-1 text-xs font-medium text-text-muted">Nhận xét</p>
                    <textarea value={reviewComment} onChange={(e) => setReviewComment(e.target.value)} rows={3} placeholder="Chia sẻ trải nghiệm của bạn..." className="w-full rounded-md border border-ui-border-strong px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
                  </div>
                  <div className="flex gap-2">
                    <Button variant="primary" onClick={handleSubmitCustomerReview} isLoading={isSubmittingReview} disabled={reviewRating === 0}>
                      Gửi đánh giá
                    </Button>
                    <Button variant="ghost" onClick={() => setShowReviewForm(false)}>Hủy</Button>
                  </div>
                </div>
              )}

              {alreadyReviewed && reviews.filter((r) => r.reviewType === "Customer").length === 0 && (
                <p className="text-sm text-text-muted">Bạn đã gửi đánh giá cho chuyến đi này.</p>
              )}
            </Card>
          )}

          {reviews.length > 0 && (
            <Card className="border border-ui-border shadow-sm rounded-xl">              <h2 className="mb-4 text-lg font-bold text-text-primary">Đánh giá booking</h2>
              <div className="space-y-5">
                {(["Customer", "Owner"] as const).map((type) => {
                  const group = reviews.filter((review) => review.reviewType === type);
                  if (group.length === 0) return null;
                  return (
                    <section key={type}>
                      <h3 className="mb-3 text-sm font-semibold text-text-secondary">
                        {type === "Customer" ? "Đánh giá của khách thuê" : "Đánh giá của chủ xe"}
                      </h3>
                      <div className="space-y-3">
                        {group.map((review) => (
                          <ReviewCard
                            key={review.id}
                            review={review}
                            canReply={Boolean(user && (primaryRole === "Owner" || primaryRole === "Customer") && review.revieweeId === user.userId)}
                            onReply={(comment, version) => handleReplyReview(review.id, comment, version)}
                          />
                        ))}
                      </div>
                    </section>
                  );
                })}
              </div>
            </Card>
          )}

          {/* Status Transitions Timeline */}
          <details className="overflow-hidden p-0 border border-ui-border shadow-sm rounded-xl">
            <summary className="bg-gradient-to-r from-slate-50 to-slate-100/50 px-5 py-4 border-b border-ui-border flex items-center gap-2">
              <History className="h-5 w-5 text-brand-600" />
              <h2 className="text-base font-bold text-text-primary">Lịch sử giao dịch & Trạng thái</h2>
            </summary>
            <div className="p-5">
              <div className="relative pl-6 border-l-2 border-ui-border space-y-6 ml-2.5">
                {booking.statusHistory.map((h, i) => (
                  <div key={i} className="relative group">
                    {/* Circle dot timeline point */}
                    <div className="absolute -left-[32.5px] top-1.5 h-3 w-3 rounded-full border-2 border-brand-500 bg-surface-card ring-4 ring-white flex items-center justify-center">
                      <div className="h-1.5 w-1.5 rounded-full bg-brand-500 group-hover:scale-125 transition" />
                    </div>

                    <div className="space-y-1">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                        <p className="text-sm font-bold text-text-primary">
                          {h.fromStatus ? (
                            <span className="flex items-center gap-2 flex-wrap">
                              <span className="text-text-muted font-medium text-xs">{statusLabels[h.fromStatus] ?? h.fromStatus}</span>
                              <span className="text-text-muted text-xs">→</span>
                              <span className="text-brand-600 font-bold">{statusLabels[h.toStatus] ?? h.toStatus}</span>
                            </span>
                          ) : (
                            <span className="text-brand-600 font-bold">{statusLabels[h.toStatus] ?? h.toStatus}</span>
                          )}
                        </p>
                        <p className="text-xs font-medium text-text-muted">{formatDateTime(h.createdAt)}</p>
                      </div>
                      {h.note && (
                        <p className="text-xs text-text-muted bg-surface-base rounded-lg p-2.5 border border-ui-border/60 mt-1 italic leading-relaxed">
                          Nội dung: "{h.note}"
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </details>

        </div>

        {/* Right Column - Sidebar Panels (lg:col-span-1) */}
        <div className="space-y-6">

          {/* Context Actions Sidebar Panel */}
          {((isOwner && booking.status === "Pending") ||
            (actions.confirmReceipt) ||
            (isCustomer && booking.status === "Approved") ||
            escrowSettling ||
            canCancelByOwner ||
            booking.cancelReason) && (
            <Card className="border border-brand-100 bg-brand-50/10 p-5 rounded-xl shadow-sm space-y-4">
              <h3 className="text-base font-bold text-text-primary border-b border-ui-border pb-2">Hành động khả dụng</h3>

              {/* Owner decision form */}
              {isOwner && booking.status === "Pending" && (
                <div className="space-y-4">
                  <div className="rounded-lg bg-amber-55 border border-amber-200 p-3.5 text-xs text-amber-800 leading-relaxed flex gap-2">
                    <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
                    <span>
                      Vui lòng phản hồi trước <strong>{formatDateTime(new Date(new Date(booking.createdAt).getTime() + pendingAutoCancelHours * 60 * 60 * 1000).toISOString())}</strong>. Quá {pendingAutoCancelHours} giờ hệ thống sẽ tự động từ chối.
                    </span>
                  </div>
                  <Button variant="primary" onClick={handleApprove} isLoading={isProcessing} className="w-full font-bold shadow-md">
                    <Check className="h-4.5 w-4.5 mr-1" /> Duyệt booking này
                  </Button>

                  <div className="border-t border-ui-border/60 pt-3.5 space-y-2">
                    <p className="text-xs font-bold text-text-secondary">Từ chối yêu cầu thuê xe:</p>
                    <textarea
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="Ghi rõ lý do từ chối..."
                      rows={2.5}
                      className="w-full rounded-lg border border-ui-border-strong bg-surface-card px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 transition"
                    />
                    <Button
                      variant="danger"
                      onClick={handleReject}
                      isLoading={isProcessing}
                      disabled={!rejectReason.trim()}
                      className="w-full font-bold shadow-sm"
                    >
                      <X className="h-4 w-4 mr-1" /> Xác nhận từ chối
                    </Button>
                  </div>
                </div>
              )}

              {/* Customer Payment Form */}
              {isCustomer && booking.status === "Approved" && (() => {
                const now = Date.now();
                const dueAt = booking.paymentDueAt ? new Date(booking.paymentDueAt).getTime() : null;
                const depositExpired = !dueAt || dueAt <= now;
                return (
                <div className="space-y-4">
                  <p className="text-sm text-text-secondary leading-relaxed">
                    Chủ xe đã duyệt yêu cầu thuê xe. Bạn cần đặt cọc khoản tiền <span className="font-bold text-text-primary">{formatCurrency(booking.depositAmount)}</span> qua cổng PayOS hoặc trừ trực tiếp số dư ví MoveVN để xác nhận đặt xe.
                  </p>
                  {booking.paymentDueAt && (
                    <div className="rounded-lg bg-amber-50 border border-amber-250 p-3 text-xs font-medium text-amber-700 flex items-center gap-1.5">
                      <Clock className="h-4 w-4 text-amber-600" />
                      <span>Hạn thanh toán: {new Date(booking.paymentDueAt).toLocaleString("vi-VN")}</span>
                    </div>
                  )}
                  {depositExpired ? (
                    <Alert variant="error">
                      Booking không còn hiệu lực để nhận cọc vì đã hết hạn thanh toán. Hệ thống sẽ tự hủy booking này.
                    </Alert>
                  ) : (
                    <div className="space-y-2">
                      <Button variant="primary" onClick={handlePayDepositWithWallet} isLoading={isPayingWithWallet} className="w-full font-bold shadow-md">
                        <Wallet className="h-4 w-4 mr-1.5" /> Đặt cọc bằng ví
                      </Button>
                      <Button variant="secondary" onClick={handlePayDeposit} isLoading={isProcessing} className="w-full font-bold">
                        <ExternalLink className="h-4 w-4 mr-1.5" /> Thanh toán qua PayOS
                      </Button>
                    </div>
                  )}
                </div>
                );
              })()}

              {/* Remaining balance: the customer can settle online instead of an
                  untracked cash handover. The amount is always server-computed. */}
              {isCustomer && booking.canPayRemaining && booking.remainingAmount > 0 && (
                <div className="space-y-3 rounded-xl border border-brand-200 bg-brand-50/40 p-4">
                  <div className="flex items-start gap-2">
                    <Wallet className="h-5 w-5 shrink-0 text-brand-600 mt-0.5" />
                    <div>
                      <p className="text-sm font-bold text-text-primary">Thanh toán phần còn lại</p>
                      <p className="text-xs text-text-secondary leading-relaxed mt-0.5">
                        Còn <span className="font-bold text-brand-700">{formatCurrency(booking.remainingAmount)}</span> chưa thanh toán.
                        Bạn có thể trả ngay bằng ví hoặc PayOS; khoản này được giữ an toàn và chủ xe chỉ nhận được phần đã thu.
                      </p>
                    </div>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Button
                      variant="primary"
                      onClick={handlePayRemainingWithWallet}
                      isLoading={isPayingRemainingWithWallet}
                      disabled={isPayingRemaining}
                      className="w-full font-bold shadow-sm"
                    >
                      <Wallet className="h-4 w-4 mr-1.5" /> Trả bằng ví
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={handlePayRemaining}
                      isLoading={isPayingRemaining}
                      disabled={isPayingRemainingWithWallet}
                      className="w-full font-bold"
                    >
                      <ExternalLink className="h-4 w-4 mr-1.5" /> Thanh toán qua PayOS
                    </Button>
                  </div>
                </div>
              )}

              {/* Owner Confirm Receipt */}
              {actions.confirmReceipt && (
                <div className="space-y-4">
                  <p className="text-sm text-text-secondary leading-relaxed">
                    Khách đã trả xe. Kiểm tra phương tiện rồi xác nhận đã nhận để hoàn tất chuyến đi.
                  </p>
                  <Button variant="primary" onClick={handleOwnerConfirmReceipt} isLoading={isProcessing} className="w-full font-bold bg-cyan-700 hover:bg-cyan-800 border-none shadow-md">
                    <Check className="h-4.5 w-4.5 mr-1" /> Xác nhận đã nhận xe
                  </Button>
                </div>
              )}

              {/* Owner Settle Escrow Card */}
              {isOwner && escrowSettling && (
                <div className="space-y-4">
                  <p className="text-sm text-text-secondary leading-relaxed">
                    Khách đã đặt cọc <span className="font-semibold text-text-primary">{formatCurrency(booking.depositAmount)}</span> và khoản tiền đang được nhà xe (MoveVN) giữ an toàn. Xác nhận hoàn tất để giải ngân về ví của bạn.
                  </p>
                  {withinHoldWindow ? (
                    <div className="rounded-lg bg-amber-50 border border-amber-250 p-3 text-xs font-medium text-amber-700 flex items-center gap-1.5">
                      <Timer className="h-4 w-4 text-amber-600" />
                      <span>
                        Khoản cọc được sàn giữ <strong>48 giờ</strong> sau khi hoàn tất để khách có thể mở tranh chấp. Có thể nhận tiền sau khoảng <strong>{holdRemainingHours} giờ</strong> nữa.
                      </span>
                    </div>
                  ) : actions.settle ? (
                    <Button variant="primary" onClick={handleComplete} isLoading={isProcessing} className="w-full font-bold bg-emerald-600 hover:bg-emerald-700 border-none shadow-md shadow-emerald-600/10">
                      <Check className="h-4.5 w-4.5 mr-1" /> Hoàn tất & nhận tiền cọc
                    </Button>
                  ) : (
                    <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs font-medium text-amber-700 flex items-center gap-1.5">
                      <Timer className="h-4 w-4 text-amber-600" />
                      <span>
                        Chưa đến ngày nhận xe ({new Date(booking.startDate).toLocaleDateString("vi-VN")}). Chỉ có thể hoàn tất và giải ngân sau thời điểm nhận xe.
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Owner Cancel & Refund */}
              {isOwner && canCancelByOwner && (
                <div className="space-y-3 rounded-lg border border-red-200 bg-red-50/60 p-3.5">
                  <div className="flex gap-2.5 items-start">
                    <Ban className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-bold text-text-primary">Hủy booking & hoàn cọc</p>
                      <p className="text-xs text-text-secondary leading-relaxed mt-0.5">
                        Chủ xe hủy: toàn bộ tiền cọc được hoàn <strong>100%</strong> vào ví khách hàng. Booking sẽ chuyển sang trạng thái Đã hủy.
                      </p>
                    </div>
                  </div>
                  <Button variant="secondary" onClick={() => setShowOwnerCancelModal(true)} className="w-full border-red-200 text-red-700 hover:bg-red-50 font-bold">
                    <Ban className="h-4 w-4 mr-1.5" /> Hủy booking
                  </Button>
                </div>
              )}

              {/* Alert Cancellation Reason */}
              {booking.cancelReason && (
                <div className="bg-rose-50 border border-rose-200 rounded-lg p-3 text-xs text-rose-800 space-y-1">
                  <p className="font-bold">Lý do từ chối / hủy chuyến:</p>
                  <p className="italic">"{booking.cancelReason}"</p>
                </div>
              )}
            </Card>
          )}

          {/* Customer Cancellation Request */}
          {isCustomer && (
            <div className="w-full">
              <UnavailablePickupCard booking={booking} hasCheckIn={!!checkInReport} onCancelled={setBooking} />
              <BookingCancellationCard booking={booking} onCancelled={setBooking} />
            </div>
          )}

          {/* Cost Details Breakdown */}
          <Card className="overflow-hidden p-0 border border-ui-border shadow-sm rounded-xl">
            <div className="bg-gradient-to-r from-slate-50 to-slate-100/50 px-5 py-4 border-b border-ui-border flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-brand-600" />
              <h2 className="text-base font-bold text-text-primary">Chi tiết chi phí</h2>
            </div>

            <div className="p-5 space-y-4">
              {/* Payment Schedule / Deposit Summary at the top */}
              <div className="rounded-xl border border-brand-200 bg-brand-50/30 p-4 space-y-3.5">
                <div className="flex items-center justify-between border-b border-brand-100 pb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-brand-700">Lịch thanh toán thực tế</span>
                  {["DepositPaid", "Confirmed", "InProgress", "Completed"].includes(booking.status) ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-caption font-bold text-emerald-700 border border-emerald-200">
                      <CheckCircle2 className="h-3 w-3" /> {booking.remainingAmount > 0 ? "Đã đặt cọc" : "Đã thanh toán đủ"}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-caption font-bold text-amber-700 border border-amber-200">
                      Chờ thanh toán cọc
                    </span>
                  )}
                </div>

                <div className="space-y-3">
                  {/* Milestones */}
                  <div className="flex items-center justify-between p-3 bg-surface-card rounded-lg border border-brand-100 shadow-sm relative overflow-hidden">
                    <div className="space-y-0.5">
                      <p className="text-xs text-text-muted font-bold uppercase tracking-wider">
                        {["DepositPaid", "Confirmed", "InProgress", "Completed"].includes(booking.status)
                          ? "Số tiền đã chuyển cọc"
                          : "Số tiền cần chuyển cọc"}
                      </p>
                      <p className="text-caption text-text-muted font-medium">Thanh toán đặt cọc qua cổng PayOS</p>
                    </div>
                    <div className="text-right">
                      <span className="text-lg font-bold text-brand-600 block leading-tight">
                        {formatCurrency(booking.depositAmount)}
                      </span>
                    </div>
                  </div>

                  {booking.remainingAmount > 0 && (
                    <div className="flex items-center justify-between p-3 bg-surface-base rounded-lg border border-ui-border shadow-sm">
                      <div className="space-y-0.5">
                        <p className="text-xs text-text-muted font-bold uppercase tracking-wider">Còn lại chưa thanh toán</p>
                        <p className="text-caption text-text-muted">Có thể thanh toán trực tuyến hoặc tại bước nhận xe</p>
                      </div>
                      <div className="text-right">
                        <span className="text-base font-bold text-brand-700 block leading-tight">
                          {formatCurrency(booking.remainingAmount)}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex gap-2 items-start text-caption text-brand-700 leading-relaxed pt-2 border-t border-brand-100/50">
                  <Info className="h-3.5 w-3.5 shrink-0 text-brand-650 mt-0.5" />
                  <span>
                    {["DepositPaid", "Confirmed", "InProgress", "Completed"].includes(booking.status)
                      ? booking.remainingAmount > 0
                        ? "Khách thuê đã thanh toán cọc. Khoản còn lại có thể thanh toán trực tuyến bằng ví/PayOS để chủ xe được giải ngân đủ."
                        : "Khách thuê đã thanh toán đủ. Khoản tiền được giữ an toàn và giải ngân cho chủ xe sau khi hoàn tất."
                      : "Khách thuê thanh toán khoản cọc trực tuyến ở trên để hoàn tất giữ xe. Số còn lại có thể thanh toán trực tuyến sau khi đặt cọc."}
                  </span>
                </div>
              </div>

              <div className="border-t border-ui-border my-4" />

              {/* Price details breakdown */}
              <div className="space-y-3 pt-1">
                <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted mb-2">Chi tiết tính giá</h3>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-text-muted">Giá thuê xe</span>
                  <span className="font-semibold text-text-primary">{formatCurrency(booking.basePrice)}</span>
                </div>
                {booking.pricingDetails?.map((day) => (
                  <div key={day.rentalDate} className="flex justify-between items-center text-xs text-text-muted pl-3">
                    <span>{new Date(`${day.rentalDate}T00:00:00`).toLocaleDateString("vi-VN")} · {day.appliedRuleNames.join(", ")}</span>
                    <span>{formatCurrency(day.finalDailyPrice)}</span>
                  </div>
                ))}
                <div className="flex justify-between items-center text-sm">
                  <span className="text-text-muted">Thời gian thuê</span>
                  <span className="font-bold text-text-primary">{booking.totalDays} ngày</span>
                </div>
                {booking.discountPercent > 0 && (
                  <div className="flex justify-between items-center text-sm">
                    <span className="flex items-center gap-1 text-text-muted">
                      <TicketPercent className="h-4.5 w-4.5 text-emerald-650 animate-bounce" />
                      Giảm giá ({booking.discountPercent}%)
                    </span>
                    <span className="font-bold text-emerald-650">-{formatCurrency(booking.discountAmount)}</span>
                  </div>
                )}
                {booking.promotionDiscount > 0 && (
                  <div className="flex justify-between items-center text-sm">
                    <span className="flex items-center gap-1 text-green-600">
                      <Tag className="h-4 w-4" />
                      Mã {booking.promotionCode}
                    </span>
                    <span className="font-bold text-green-600">-{formatCurrency(booking.promotionDiscount)}</span>
                  </div>
                )}
                {booking.deliveryFee > 0 && (
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-text-muted">
                      Phí giao xe tận nơi{booking.deliveryDistanceKm != null ? ` (${booking.deliveryDistanceKm} km)` : ""}
                    </span>
                    <span className="font-semibold text-text-primary">+{formatCurrency(booking.deliveryFee)}</span>
                  </div>
                )}
                <div className="flex justify-between items-center text-sm border-t border-ui-border pt-2.5">
                  <span className="text-text-muted text-xs">Phí nền tảng (Đã gồm trong tổng)</span>
                  <span className="text-xs font-medium text-text-muted">{formatCurrency(booking.platformFee)}</span>
                </div>
              </div>

              {/* Total amount bold row */}
              <div className="border-t-2 border-dashed border-ui-border pt-4 flex justify-between items-center">
                <span className="text-sm font-bold text-text-primary">Tổng tiền booking (chưa gồm phụ thu trả xe)</span>
                <span className="text-lg font-bold text-text-primary">{formatCurrency(booking.totalAmount)}</span>
              </div>

              {(booking.securityDepositAmount ?? 0) > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-700">Thế chấp với chủ xe</span>
                    <span className="text-base font-bold text-amber-800">{formatCurrency(booking.securityDepositAmount)}</span>
                  </div>
                  <p className="text-caption text-amber-600 leading-relaxed">
                    Số tiền này được thỏa thuận trực tiếp giữa khách thuê và chủ xe. MoveVN không thu giữ tiền thế chấp.
                  </p>
                </div>
              )}
            </div>
          </Card>

          {user?.roles.includes("Admin") && (
            <SponsorStatementPanel bookingId={booking.id} />
          )}

        </div>

      </div>

      </>}

      <CheckoutConfirmation booking={booking} report={checkoutToConfirm} busy={isConfirmingCheckOut} onClose={() => setCheckoutToConfirm(null)} onConfirm={(report, method) => void handleConfirmCheckOut(report, method)} />
      <Modal isOpen={revisionReport !== null} title="Không đồng ý biên bản nhận xe" onClose={() => { if (!isRequestingRevision) setRevisionReport(null); }}>
        <div className="space-y-4">
          <p className="text-sm text-text-secondary">Ghi rõ số km, nhiên liệu, ảnh hoặc tình trạng xe cần sửa. Chuyến chỉ bắt đầu khi bạn đồng ý biên bản mới.</p>
          <label className="block text-sm font-semibold" htmlFor="checkin-revision-reason">Lý do không đồng ý</label>
          <textarea id="checkin-revision-reason" value={revisionReason} onChange={event => setRevisionReason(event.target.value)} maxLength={1000} disabled={isRequestingRevision} rows={4} className="w-full rounded-lg border border-ui-border-strong p-3 text-sm" placeholder="Nội dung cần điều chỉnh..." />
          {revisionError && <Alert variant="error">{revisionError}</Alert>}
          <Button className="w-full" onClick={handleRequestCheckInRevision} disabled={!revisionReason.trim() || isConfirmingCheckIn} isLoading={isRequestingRevision}>Gửi yêu cầu lập lại</Button>
        </div>
      </Modal>
      <Modal
        isOpen={showOwnerCancelModal}
        onClose={() => !isProcessing && setShowOwnerCancelModal(false)}
        title="Hủy booking & hoàn cọc"
      >
        {booking && (
          <div className="space-y-4">
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-text-secondary">
              <p className="font-semibold text-text-primary">Bạn có chắc muốn hủy booking này?</p>
              <p className="mt-1">
                Toàn bộ tiền cọc {booking.depositAmount > 0 ? `(${formatCurrency(booking.depositAmount)})` : ""} sẽ được hoàn <strong>100%</strong> vào ví khách hàng. Hợp đồng (nếu có) sẽ bị hủy và lịch xe của bạn được mở lại.
              </p>
            </div>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-text-secondary">
                Lý do hủy <span className="font-normal text-text-muted">(không bắt buộc)</span>
              </span>
              <textarea
                value={ownerCancelReason}
                onChange={(e) => setOwnerCancelReason(e.target.value)}
                rows={3}
                maxLength={500}
                placeholder="Nhập lý do để khách hàng và bộ phận hỗ trợ nắm được..."
                className="w-full rounded-md border border-ui-border-strong px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
              />
            </label>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setShowOwnerCancelModal(false)} disabled={isProcessing}>Quay lại</Button>
              <Button className="bg-red-600 hover:bg-red-700" onClick={handleOwnerCancel} isLoading={isProcessing}>
                Xác nhận hủy & hoàn cọc
              </Button>
            </div>
          </div>
        )}
      </Modal>
    <Modal
        isOpen={showStaffCheckInModal}
        onClose={() => !isProcessing && setShowStaffCheckInModal(false)}
        title="Nhân viên xác nhận check-in"
      >
        <div className="space-y-4">
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-text-secondary">
            <p className="font-semibold text-text-primary">Xác nhận check-in thay khách hàng?</p>
            <p className="mt-1">
              Booking sẽ chuyển sang trạng thái <strong>Đang nhận xe</strong>. Chỉ sử dụng khi khách/khâu xác nhận bị kẹt (ví dụ chưa có hợp đồng hiệu lực). Hành động được ghi lại từ lịch để đối soát.
            </p>
          </div>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-text-secondary">
              Lý do xác nhận <span className="text-red-500">*</span>
            </span>
            <textarea
              value={staffCheckInReason}
              onChange={(e) => setStaffCheckInReason(e.target.value)}
              rows={3}
              maxLength={500}
              placeholder="Nhập lý do để lưu vào lịch sử booking..."
              className="w-full rounded-md border border-ui-border-strong px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
            />
          </label>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setShowStaffCheckInModal(false)} disabled={isProcessing}>Quay lại</Button>
            <Button variant="warning" onClick={handleStaffConfirmCheckIn} isLoading={isProcessing} disabled={!staffCheckInReason.trim()}>
              Xác nhận check-in
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
