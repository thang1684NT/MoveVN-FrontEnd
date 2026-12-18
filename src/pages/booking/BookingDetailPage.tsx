import OperationsHero from "@/components/operations/OperationsHero";
import { withdrawDispute, withdrawalErrorMessage } from "@/features/disputes/disputeService";
import BookingDisputeButton from "@/features/booking/components/BookingDisputeButton";
import PayOsQrModal, { type PayOsQrPayment } from "@/features/payments/components/PayOsQrModal";
import BookingRestrictionNotice from "@/features/booking/components/BookingRestrictionNotice";
import { bookingActions } from "@/features/booking/bookingActions";
import InspectionGuide from "@/features/booking/components/InspectionGuide";
import HandoverWorkspace, { HandoverSectionHeading } from "@/features/booking/components/HandoverWorkspace";
import { HandoverDraftFooter, HandoverDraftReview, HandoverPanelHeading, HandoverPreviousReport, HandoverStage, type HandoverStep } from "@/features/booking/components/HandoverDraft";
import { missingInspectionAngles } from "@/features/booking/inspectionGuide";
import { useInspectionPhotoUploads } from "@/features/booking/useInspectionPhotoUploads";
import InspectionImageGallery from "@/features/booking/components/InspectionImageGallery";
import CheckoutInspectionPhotos from "@/features/booking/components/CheckoutInspectionPhotos";
import InspectionPdfButton from "@/features/booking/components/InspectionPdfButton";
import InspectionFinancialSummary from "@/features/booking/components/InspectionFinancialSummary";
import CheckoutConfirmation from "@/features/booking/components/CheckoutConfirmation";
import CheckoutSurchargePicker from "@/features/booking/components/CheckoutSurchargePicker";
import MileageFeePreview from "@/features/booking/components/MileageFeePreview";
import { appendSurcharges, validateSurchargeSelection } from "@/features/booking/checkoutSurcharges";
import type { CheckoutSurchargeSelection } from "@/features/booking/types";
import { deviceHandoverTime } from "@/features/booking/handoverTime";
import ReturnTimeField from "@/features/booking/components/ReturnTimeField";
import CheckoutReportEditor from "@/features/booking/components/CheckoutReportEditor";
import OutstandingSurchargeCard from "@/features/booking/components/OutstandingSurchargeCard";
import BookingFlowGuide from "@/features/booking/components/BookingFlowGuide";
import BookingStepFrame from "@/features/booking/components/BookingStepFrame";
import CheckoutPhases from "@/features/booking/components/CheckoutPhases";
import { bookingPhases } from "@/features/booking/bookingPhases";
import { bookingNextSection } from "@/features/booking/bookingNextSection";
import type { ContractItem } from "@/features/contract/types";
import CheckoutReportHistory from "@/features/booking/components/CheckoutReportHistory";
import {
  ArrowLeft,
  CalendarDays,
  Check,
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
  Timer,
  RefreshCw
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useParams, useNavigate } from "react-router-dom";
import { useBookingUpdateListener, type BookingUpdateDetail } from "@/features/notifications/realtimeBookings";
import { useTranslation } from "react-i18next";
import Alert from "@/components/common/Alert";
import Button from "@/components/common/Button";
import { Skeleton } from "@/components/common/Skeleton";
import Modal from "@/components/common/Modal";
import Card from "@/components/ui/Card";
import { getBookingById, approveBooking, rejectBooking, requestSettlement, createCheckInReport, createCheckOutReport, getInspectionReports, requestCheckInRevision, requestCheckOutRevision, confirmCheckIn, confirmCheckOut, reportReturn, cancelBookingByOwner, staffConfirmCheckIn, confirmReceipt } from "@/features/booking/bookingService";
import { createPaymentLink, payDepositWithWallet, createBookingTopUpLink, getPendingTopUp } from "@/features/payments/services/paymentService";
import type { BookingTopUpPendingResponse } from "@/features/payments/services/paymentService";
import { usePaymentStatusPolling } from "@/features/payments/hooks/usePaymentStatusPolling";
import { getApiErrorMessage } from "@/services/apiClient";
import type { BookingResponse, InspectionReportResponse } from "@/features/booking/types";
import { escrowHoldInfo, canOwnerSettle, canOwnerCancelBooking, isPickupReached, checkoutStartDate, hasPaidDeposit } from "@/features/booking/bookingStatus";
import { showToast } from "@/components/common/toastStore";
import RiskScoreBadge from "@/features/booking/components/RiskScoreBadge";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { getRoleFromPath } from "@/features/auth/utils/roleRedirect";
import { getFormatLocale } from "@/i18n/formatLocale";
import ReportViolationButton from "@/features/violations/ReportViolationButton";
import BookingCancellationCard from "@/features/booking/components/BookingCancellationCard";
import BookingCancellationPaymentSummary from "@/features/booking/components/BookingCancellationPaymentSummary";
import UnavailablePickupCard from "@/features/booking/components/UnavailablePickupCard";
import LatePickupWaitCard from "@/features/booking/components/LatePickupWaitCard";
import ContractSection from "@/features/contract/components/ContractSection";
import { getBookingReviews, createCustomerReview, createOwnerReview, hasReviewed, replyReview } from "@/features/review/reviewService";
import type { ReviewResponse } from "@/features/review/reviewService";
import ReviewCard from "@/features/review/components/ReviewCard";
import StarRatingInput from "@/features/review/components/StarRatingInput";
import SponsorStatementPanel from "@/features/promotions/components/SponsorStatementPanel";
import { usePendingAutoCancelHours } from "@/features/systemConfig/configService";
import { useGpsPublishStore } from "@/features/tracking/gpsPublishStore";
import { clearStoredConsent } from "@/features/tracking/gpsConsentStorage";
import GpsPublishBanner from "@/features/tracking/components/GpsPublishBanner";
import GpsConsentDialog from "@/features/tracking/components/GpsConsentDialog";
import { useGpsTrackingEnabled } from "@/features/systemConfig/configService";

function BookingDetailSkeleton() {
  return (
    <div className="booking-detail-compact mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-24" />
        <Skeleton className="h-6 w-32 rounded-full" />
      </div>
      <div className="rounded-xl border border-ui-border bg-surface-card p-6 shadow-sm space-y-3">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-48" />
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <div className="xl:col-span-2 space-y-6">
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

const statusLabelKeys: Record<string, string> = {  Pending: "status.pending",
  Approved: "status.approved",
  Rejected: "status.rejected",
  Cancelled: "status.cancelled",
  DepositPaid: "status.depositPaid",
  Confirmed: "status.confirmed",
  InProgress: "status.inProgress",
  Returning: "status.returning",
  Returned: "status.returned",
  Completed: "status.completed",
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
  return new Intl.NumberFormat(getFormatLocale()).format(n) + "đ";
}

export default function BookingDetailPage() {
  const { t } = useTranslation("booking");
  const gpsEnabled = useGpsTrackingEnabled();
  const statusLabel = (status: string) => statusLabelKeys[status] ? t(statusLabelKeys[status]) : status;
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
  const [handoverStep, setHandoverStep] = useState<HandoverStep>(1);
  const [booking, setBooking] = useState<BookingResponse | null>(null);
  const [contractState, setContractState] = useState<{ bookingId: number; items: ContractItem[] } | null>(null);
  const handleContractsLoaded = useCallback((items: ContractItem[]) => {
    setContractState({ bookingId: Number(id), items });
  }, [id]);
  // Dashboard routes select their own role. Public booking links instead use
  // the user's relationship to this booking, independent of role array order.
  const participantRole = booking && user?.userId === booking.ownerId && user.roles.includes("Owner") ? "Owner"
    : booking && user?.userId === booking.customerId && user.roles.includes("Customer") ? "Customer" : null;
  const primaryRole = getRoleFromPath(location.pathname) ?? participantRole ?? activeRole ?? user?.roles[0] ?? "Customer";
  const [isLoading, setIsLoading] = useState(true);
  const [rejectReason, setRejectReason] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [withdrawTarget, setWithdrawTarget] = useState<InspectionReportResponse["activeDispute"]>(null);
  const [withdrawing, setWithdrawing] = useState(false);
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
  const [showOwnerCancelModal, setShowOwnerCancelModal] = useState(false);
  const [showVehicleDetails, setShowVehicleDetails] = useState(false);
  const [ownerCancelReason, setOwnerCancelReason] = useState("");
  const [showStaffCheckInModal, setShowStaffCheckInModal] = useState(false);
  const [staffCheckInReason, setStaffCheckInReason] = useState("");
  const [pendingTopUp, setPendingTopUp] = useState<BookingTopUpPendingResponse | null>(null);
  const [isPayingTopUp, setIsPayingTopUp] = useState(false);
  const [qrPayment, setQrPayment] = useState<PayOsQrPayment | null>(null);
  useEffect(() => { setQrPayment(null); }, [id]);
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
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const syncedTimer = useRef(0);
  const load = useCallback(async (options?: { silent?: boolean }) => {
    if (!id) return;
    if (!options?.silent) setIsLoading(true);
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
      if (!options?.silent) {
        setBooking(null);
        setInspectionReports([]);
        setReviews([]);
      }
    } finally {
      setIsLoading(false);
    }
  }, [id, user]);

  useEffect(() => { void load(); }, [load]);

  const handleBookingUpdate = useCallback((detail: BookingUpdateDetail) => {
    if (!id || detail.bookingId !== Number(id)) return;
    void load({ silent: true });
    setLastSyncedAt(detail.receivedAt);
    window.clearTimeout(syncedTimer.current);
    syncedTimer.current = window.setTimeout(() => setLastSyncedAt(null), 5000);
  }, [id, load]);
  useBookingUpdateListener(handleBookingUpdate);
  useEffect(() => () => window.clearTimeout(syncedTimer.current), []);

  const checkoutIdentity = inspectionReports.find(report => report.type === "CheckOut");
  useEffect(() => { setCheckoutToConfirm(null); }, [id, checkoutIdentity?.id, checkoutIdentity?.version, checkoutIdentity?.activeDispute?.id]);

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
    successMessage: t("detail.toast.depositSuccessMessage"),
    extraParams: ["code"],
  });

  async function handleApprove() {
    if (!booking || isProcessing) return;
    setIsProcessing(true);
    try {
      const updated = await approveBooking(booking.id);
      setBooking(updated);
      bumpContracts();
      showToast({ type: "success", title: t("detail.toast.approvedTitle"), message: t("detail.toast.approvedMessage") });
    } catch (err) {
      showToast({ type: "error", title: t("detail.toast.errorTitle"), message: getApiErrorMessage(err, t("detail.toast.approveError")) });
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
      showToast({ type: "success", title: t("detail.toast.rejectedTitle"), message: t("detail.toast.rejectedMessage") });
    } catch (err) {
      showToast({ type: "error", title: t("detail.toast.errorTitle"), message: getApiErrorMessage(err, t("detail.toast.rejectError")) });
    } finally {
      setIsProcessing(false);
    }
  }

  async function handlePayDeposit() {
    if (!booking || isProcessing) return;
    setIsProcessing(true);
    try {
      const result = await createPaymentLink(booking.id, window.location.href);
      setQrPayment({ ...result, title: t("payments:qr.depositTitle") });
    } catch (err) {
      showToast({ type: "error", title: t("detail.toast.errorTitle"), message: getApiErrorMessage(err, t("detail.toast.paymentLinkError")) });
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
      showToast({ type: "success", title: t("detail.toast.completedTitle"), message: t("detail.toast.completedMessage") });
    } catch (err) {
      showToast({ type: "error", title: t("detail.toast.errorTitle"), message: getApiErrorMessage(err, t("detail.toast.completeError")) });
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
      showToast({ type: "success", title: t("detail.toast.receivedTitle"), message: t("detail.toast.receivedMessage") });
    } catch (err) {
      showToast({ type: "error", title: t("detail.toast.errorTitle"), message: getApiErrorMessage(err, t("detail.toast.confirmReceiptError")) });
    } finally {
      setIsProcessing(false);
    }
  }

  const [missingPhotoPrompt, setMissingPhotoPrompt] = useState<"CheckIn" | "CheckOut" | null>(null);
  function confirmSuggestedPhotos(type: "CheckIn" | "CheckOut", allowMissing: boolean) {
    const photos = type === "CheckIn" ? checkInUpload.photos : checkOutUpload.photos;
    if (!allowMissing && missingInspectionAngles(booking?.vehicleType, photos).length) { setMissingPhotoPrompt(type); return false; }
    return true;
  }

  async function handleCreateCheckInReport(allowMissing = false) {
    if (!booking || isProcessing || checkInImages.length === 0 || checkInUpload.preparing) return;
    if (!confirmSuggestedPhotos("CheckIn", allowMissing)) return;
    setIsProcessing(true);
    try {
      if (damageNoted && !damageDescription.trim()) throw new Error(t("detail.validationDamageDescription"));
      const formData = new FormData();
      formData.append("expectedVersion", String(inspectionReports.find(r => r.type === "CheckIn")?.version ?? 1));
      if (odometerKm) formData.append("odometerKm", odometerKm);
      if (fuelLevel) formData.append("fuelLevel", fuelLevel);
      formData.append("damageNoted", String(damageNoted));
      if (damageDescription) formData.append("damageDescription", damageDescription);
      const stamped = checkInUpload.prepared;
      stamped.forEach(photo => { formData.append("images", photo.file); formData.append("capturedAts", photo.capturedAt); formData.append("photoCategories", photo.photoCategory); });

      await createCheckInReport(booking.id, formData);
      const reports = await getInspectionReports(booking.id);
      setInspectionReports(reports);
      setOdometerKm("");
      setFuelLevel("");
      setDamageNoted(false);
      setDamageDescription("");
      checkInUpload.clear();
      showToast({ type: "success", title: t("detail.toast.reportCreatedTitle"), message: t("detail.toast.checkInCreated") });
    } catch (err) {
      showToast({ type: "error", title: t("detail.toast.errorTitle"), message: getApiErrorMessage(err, err instanceof Error ? err.message : t("detail.toast.checkInCreateError")) });
    } finally {
      setIsProcessing(false);
    }
  }

  async function handleCreateCheckOutReport(allowMissing = false) {
    if (!booking || isProcessing || checkOutImages.length === 0 || checkOutUpload.preparing) return;
    if (!confirmSuggestedPhotos("CheckOut", allowMissing)) return;
    setIsProcessing(true);
    try {
      if (!actualReturnAt) throw new Error(t("detail.validationReturnTimeRequired"));
      const at = new Date(actualReturnAt).getTime();
      if (!Number.isFinite(at) || at < new Date(checkoutStartDate(booking)).getTime() || at > Date.now()) throw new Error(t("detail.validationReturnTimeRange"));
      const initial = inspectionReports.find(r => r.type === "CheckIn")?.odometerKm;
      if (odometerOutKm.trim() && (!/^\d+$/.test(odometerOutKm.trim()) || Number(odometerOutKm) > 2147483647)) throw new Error(t("detail.validationOdometerInvalid"));
      if (initial != null && (!odometerOutKm.trim() || Number(odometerOutKm) < initial)) throw new Error(t("detail.validationOdometerLower"));
      if (damageOutNoted && !damageOutDescription.trim()) throw new Error(t("detail.validationDamageDescription"));
      const formData = new FormData();
      validateSurchargeSelection(booking, additionalSurcharges);
      appendSurcharges(formData, additionalSurcharges);
      formData.append("actualReturnAt", new Date(actualReturnAt).toISOString());
      if (odometerOutKm) formData.append("odometerKm", odometerOutKm);
      if (fuelOutLevel) formData.append("fuelLevel", fuelOutLevel);
      formData.append("damageNoted", String(damageOutNoted));
      if (damageOutDescription) formData.append("damageDescription", damageOutDescription);
      const stamped = checkOutUpload.prepared;
      stamped.forEach(photo => { formData.append("images", photo.file); formData.append("capturedAts", photo.capturedAt); formData.append("photoCategories", photo.photoCategory); });

      await createCheckOutReport(booking.id, formData);
      const reports = await getInspectionReports(booking.id);
      setInspectionReports(reports);
      setOdometerOutKm("");
      setFuelOutLevel("");
      setDamageOutNoted(false);
      setDamageOutDescription("");
      checkOutUpload.clear();
      setAdditionalSurcharges([]);
      showToast({ type: "success", title: t("detail.toast.reportCreatedTitle"), message: t("detail.toast.checkOutCreated") });
    } catch (err) {
      showToast({ type: "error", title: t("detail.toast.errorTitle"), message: getApiErrorMessage(err, err instanceof Error ? err.message : t("detail.toast.checkOutCreateError")) });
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
      showToast({ type: "success", title: t("detail.toast.confirmedTitle"), message: t("detail.toast.checkInConfirmed") });
    } catch (err) {
      showToast({ type: "error", title: t("detail.toast.errorTitle"), message: getApiErrorMessage(err, t("detail.toast.confirmCheckInError")) });
    } finally {
      setIsConfirmingCheckIn(false);
    }
  }

  async function withdrawCheckoutDispute() {
    if (!withdrawTarget?.canWithdraw || withdrawing) return;
    setWithdrawing(true);
    try {
      await withdrawDispute(withdrawTarget.id, withdrawTarget.updatedAt);
      showToast({ type: "success", title: t("disputes:withdraw.done"), message: booking?.bookingCode ?? "" });
    } catch (err) {
      showToast({ type: "error", title: t("detail.toast.errorTitle"), message: withdrawalErrorMessage(err) });
    } finally {
      setWithdrawTarget(null);
      await load({ silent: true });
      setWithdrawing(false);
    }
  }

  async function handleRequestRevision() {
    if (!booking || !revisionReport || !revisionReason.trim() || isRequestingRevision || isConfirmingCheckIn) return;
    setIsRequestingRevision(true);
    setRevisionError("");
    try {
      const submitRevision = revisionReport.type === "CheckOut" ? requestCheckOutRevision : requestCheckInRevision;
      const report = await submitRevision(booking.id, revisionReport.version ?? 1, revisionReason.trim());
      setInspectionReports(items => items.map(item => item.id === report.id ? report : item));
      setRevisionReport(null);
      showToast({ type: "success", title: t("detail.toast.revisionSentTitle"), message: t(revisionReport.type === "CheckOut" ? "inspection.checkoutRevisionSent" : "detail.toast.revisionSentMessage") });
    } catch (err) {
      setRevisionError(getApiErrorMessage(err, t("detail.toast.revisionError")));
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
      showToast({ type: "success", title: t("detail.toast.confirmedTitle"), message: t("detail.toast.checkOutConfirmed") });
    } catch (err) {
      showToast({ type: "error", title: t("detail.toast.errorTitle"), message: getApiErrorMessage(err, t("detail.toast.checkOutConfirmError")) });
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
      showToast({ type: "success", title: t("detail.toast.returnReportedTitle"), message: t("detail.toast.returnReportedMessage") });
    } catch (err) {
      showToast({ type: "error", title: t("detail.toast.errorTitle"), message: getApiErrorMessage(err, t("detail.toast.returnReportError")) });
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
      showToast({ type: "success", title: t("detail.toast.depositPaidTitle"), message: t("detail.toast.depositPaidMessage") });
    } catch (err) {
      showToast({ type: "error", title: t("detail.toast.errorTitle"), message: getApiErrorMessage(err, t("detail.toast.depositWalletError")) });
    } finally {
      setIsPayingWithWallet(false);
    }
  }

  async function handlePayTopUp() {
    if (!booking || isPayingTopUp) return;
    setIsPayingTopUp(true);
    try {
      const result = await createBookingTopUpLink(booking.id, window.location.href);
      setQrPayment({ ...result, title: t("payments:qr.extensionTitle") });
    } catch (err) {
      showToast({ type: "error", title: t("detail.toast.errorTitle"), message: getApiErrorMessage(err, t("detail.toast.topUpLinkError")) });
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
      showToast({ type: "success", title: t("cancel.cancelledTitle"), message: t("detail.toast.ownerCancelledMessage") });
    } catch (err) {
      showToast({ type: "error", title: t("detail.toast.cancelFailedTitle"), message: getApiErrorMessage(err, t("detail.toast.cancelError")) });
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
      showToast({ type: "success", title: t("detail.toast.confirmedTitle"), message: t("detail.toast.staffConfirmedMessage") });
    } catch (err) {
      showToast({ type: "error", title: t("detail.toast.errorTitle"), message: getApiErrorMessage(err, t("detail.toast.staffConfirmError")) });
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
      showToast({ type: "success", title: t("detail.toast.successTitle"), message: t("detail.toast.reviewOwnerSent") });
      setShowReviewForm(false);
      setAlreadyReviewed(true);
      const updated = await getBookingReviews(booking.id);
      setReviews(updated);
    } catch {
      showToast({ type: "error", title: t("detail.toast.errorTitle"), message: t("detail.toast.reviewError") });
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
      showToast({ type: "success", title: t("detail.toast.successTitle"), message: t("detail.toast.reviewSent") });
      setShowReviewForm(false);
      setAlreadyReviewed(true);
      const updated = await getBookingReviews(booking.id);
      setReviews(updated);
    } catch {
      showToast({ type: "error", title: t("detail.toast.errorTitle"), message: t("detail.toast.reviewError") });
    } finally {
      setIsSubmittingReview(false);
    }
  }

  async function handleReplyReview(reviewId: number, comment: string, version?: number) {
    const updated = await replyReview(reviewId, comment, version);
    setReviews((current) => current.map((review) => review.id === updated.id ? updated : review));
    showToast({ type: "success", title: t("detail.toast.replySavedTitle"), message: t("detail.toast.replySavedMessage") });
  }

  useEffect(() => {
    if (booking?.status === "InProgress" || booking?.status === "Returning") {
      setActualReturnAt(deviceHandoverTime());
    }
  }, [booking?.id, booking?.status]);

  // Kích hoạt chia sẻ GPS khi khách thuê mở booking đang chạy (như mobile kích hoạt ở TripDetail).
  // KHÔNG gỡ khi rời trang — publisher tự ngừng khi server từ chối (chuyến đã kết thúc/khả dụng).
  useEffect(() => {
    const isCustomerHere = Boolean(booking && user
      && user.userId === booking.customerId
      && user.roles.includes("Customer"));
    if (!isCustomerHere) return;
    if (booking!.status === "InProgress" || booking!.status === "Returning") {
      useGpsPublishStore.getState().setActivePublishBooking(booking!.id);
    } else {
      // Chuyến đã kết thúc: dọn lựa chọn đã lưu để lần thuê sau hỏi lại từ đầu.
      clearStoredConsent(booking!.id);
      const store = useGpsPublishStore.getState();
      if (store.activePublishBookingId === booking!.id) {
        store.setActivePublishBooking(null);
        store.setSharingState("ended");
      }
    }
  }, [booking, user]);

  if (isLoading) return <BookingDetailSkeleton />;
  if (!booking) return <p className="text-sm text-red-600">{t("detail.notFound")}</p>;
  const checkInReport = inspectionReports.find((report) => report.type === "CheckIn");
  const checkOutReport = inspectionReports.find((report) => report.type === "CheckOut");
  const nextSection = bookingNextSection(booking, inspectionReports, contractState?.bookingId === booking.id ? contractState.items : undefined);
  const phases = bookingPhases(booking, inspectionReports, contractState?.bookingId === booking.id ? contractState.items : undefined);
  const actualPickupTime = checkInReport?.createdAt ?? null;
  const actualReturnedTime = checkOutReport?.actualReturnAt ?? checkOutReport?.createdAt ?? booking.returnedAt ?? null;
  // Owner nhận phần escrow còn lại sau khi sàn khấu trừ phí nền tảng (khớp SponsorSettlementCalculator).
  const ownerEscrowHeld = Math.max(booking.escrowAmount, 0);
  const ownerFeeFromEscrow = Math.min(booking.platformFee, ownerEscrowHeld);
  const ownerNetReceive = Math.max(ownerEscrowHeld - ownerFeeFromEscrow, 0);
  const paymentClosed = booking.status === "Cancelled" || booking.status === "Rejected";
  const escrowReleased = booking.escrowStatus === "Released";
  const pickupCompleted = ["InProgress", "Returning", "Returned", "Completed"].includes(booking.status);
  const isOwner = primaryRole === "Owner" && user?.userId === booking.ownerId;
  const isCustomer = primaryRole === "Customer" && user?.userId === booking.customerId;
  const isStaffViewer = !isOwner && !isCustomer
    && Boolean(user?.roles.some((role) => role === "Staff" || role === "Admin"));
  const actions = bookingActions(booking, inspectionReports, isOwner ? "Owner" : isCustomer ? "Customer" : undefined);
  const staffReturn = isStaffViewer && booking.restrictionCode === "Owner" && !checkOutReport
    && ["InProgress", "Returning"].includes(booking.status);
  const escrowSettling = canOwnerSettle(booking.status, booking.escrowStatus);
  const { withinHoldWindow, remainingHours: holdRemainingHours } = escrowHoldInfo(checkOutReport, booking.completedAt);
  const canCancelByOwner = canOwnerCancelBooking(booking.status, booking.startDate);
  const pickupReached = isPickupReached(checkoutStartDate(booking));
  const canCheckInNow = booking.status === "DepositPaid" && booking.canCheckInNow === true;
  const checkInBlockedMessage = booking.checkInUnavailableReason || t("detail.checkInBlockedDefault");

  const handoverView = location.pathname.endsWith("/check-in") ? "CheckIn" : location.pathname.endsWith("/check-out") ? "CheckOut" : null;
  const bookingPath = location.pathname.replace(/\/check-(in|out)$/, "");
  const checkInSection = <>
{/* Inspection & Check-in Details */}
          <Card className="handover-report-card overflow-hidden p-0 border border-ui-border shadow-sm rounded-xl">
            <HandoverPanelHeading type="CheckIn" step={handoverStep} draft={isOwner && canCheckInNow && (!checkInReport || checkInReport.requiresRevision === true)} />

              <div className="handover-report-body p-5 space-y-4">
                {checkInReport ? (
                  <HandoverPreviousReport collapsed={isOwner && canCheckInNow && checkInReport.requiresRevision === true}>
                  <div className="handover-existing-report space-y-4 rounded-xl border border-ui-border bg-surface-base/60 p-4">
                    <div className="flex items-center justify-between border-b border-ui-border/60 pb-3">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                        <div>
                          <span className="text-sm font-bold text-text-primary">{t("inspection.checkInReport")}</span>
                          <div className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs font-normal text-text-secondary">
                            <Clock className="h-3.5 w-3.5 shrink-0 text-brand-600" />
                            <span className="font-medium text-brand-700">{t("inspection.checkInTime")}:</span>
                            <time dateTime={checkInReport.createdAt} className="font-normal tabular-nums">
                              {new Date(checkInReport.createdAt).toLocaleTimeString(getFormatLocale(), { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" })}
                            </time>
                            <time dateTime={checkInReport.createdAt} className="font-normal tabular-nums">
                              {new Date(checkInReport.createdAt).toLocaleDateString(getFormatLocale(), { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric" })}
                            </time>
                          </div>
                        </div>
                      </div>
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold shadow-sm border ${checkInReport.isCustomerConfirmed ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-amber-50 text-amber-700 border-amber-200"}`}>
                        {checkInReport.requiresRevision ? t("inspection.statusRevisionRequested") : checkInReport.isCustomerConfirmed ? t("inspection.statusConfirmed") : t("inspection.statusAwaiting")}
                      </span>
                    </div>

                    <div className="handover-report-stats grid gap-3 sm:grid-cols-3" data-handover-section="condition">
                      <div className="bg-surface-card p-3 rounded-lg border border-ui-border shadow-sm">
                        <p className="text-xs text-text-muted font-semibold uppercase tracking-wider">{t("inspection.odometer")}</p>
                        <p className="text-base font-bold text-text-primary mt-0.5">{checkInReport.odometerKm !== undefined ? `${checkInReport.odometerKm} km` : "-"}</p>
                      </div>
                      <div className="bg-surface-card p-3 rounded-lg border border-ui-border shadow-sm">
                        <p className="text-xs text-text-muted font-semibold uppercase tracking-wider">{t("inspection.fuel")}</p>
                        <p className="text-base font-bold text-text-primary mt-0.5">{checkInReport.fuelLevel || "-"}</p>
                      </div>
                      <div className="bg-surface-card p-3 rounded-lg border border-ui-border shadow-sm">
                        <p className="text-xs text-text-muted font-semibold uppercase tracking-wider">{t("inspection.damageStatus")}</p>
                        <p className={`text-base font-bold mt-0.5 ${checkInReport.damageNoted ? "text-rose-600" : "text-emerald-600"}`}>
                          {checkInReport.damageNoted ? t("inspection.damageRecorded") : t("inspection.noDamage")}
                        </p>
                      </div>
                    </div>

                    <p className="text-sm font-semibold text-brand-700 dark:text-brand-300">
                      {t("detail.reportVersion", { version: checkInReport.displayVersion ?? checkInReport.version ?? 1 })}
                    </p>
                    {!!checkInReport.previousCheckIns?.length && (
                      <section className="space-y-2 text-sm">
                        <h3 className="font-semibold">{t("inspection.checkInHistory", { count: checkInReport.previousCheckIns.length })}</h3>
                        {checkInReport.previousCheckIns.map(old => (
                          <details key={old.displayVersion} className="rounded-lg border border-ui-border bg-surface-card p-3">
                            <summary className="cursor-pointer font-semibold">
                              {t("detail.reportVersion", { version: old.displayVersion })} · {formatDateTime(old.createdAt)}
                            </summary>
                            <div className="mt-3 space-y-2 break-words">
                              <p>{old.odometerKm == null ? "—" : `${old.odometerKm} km`} · {t("inspection.fuel")} {old.fuelLevel || "—"}</p>
                              <p>{old.damageNoted ? old.damageDescription || t("inspection.damageRecorded") : t("inspection.noDamage")}</p>
                              {old.revisionReason && <p>{t("inspection.changeRequested", { reason: old.revisionReason })}</p>}
                              {!!old.images.length && <InspectionImageGallery images={old.images} />}
                            </div>
                          </details>
                        ))}
                      </section>
                    )}
                    <InspectionPdfButton booking={booking} report={checkInReport} />
                    {checkInReport.damageDescription && (
                      <div className="bg-surface-card p-3.5 rounded-lg border border-ui-border shadow-sm">
                        <p className="text-xs font-bold uppercase tracking-wider text-text-muted mb-1">{t("inspection.description")}</p>
                        <p className="text-sm text-text-secondary">{checkInReport.damageDescription}</p>
                      </div>
                    )}

                    {checkInReport.images && checkInReport.images.length > 0 && (
                      <div className="space-y-2" data-handover-section="photos">
                        <p className="text-xs font-bold uppercase tracking-wider text-text-muted">{t("inspection.checkInPhotos")}</p>
<InspectionImageGallery images={checkInReport.images} />
                      </div>
                    )}

                    <InspectionFinancialSummary booking={booking} report={checkInReport} />

                    <div className="handover-record-actions" data-handover-section="actions">
                    {isCustomer && !checkInReport.requiresRevision && !checkInReport.isCustomerConfirmed && ["DepositPaid", "Confirmed"].includes(booking.status) && canCheckInNow && (
                      <Button variant="primary" onClick={handleConfirmCheckIn} disabled={isRequestingRevision || revisionReport !== null} isLoading={isConfirmingCheckIn} className="w-full font-bold shadow-md">
                        <Check className="h-4 w-4 mr-1.5" /> {t("inspection.agreeAndPickup")}
                      </Button>
                    )}
                    {checkInReport.requiresRevision && (
                      <Alert variant="warning">{t("inspection.revisionRequestedAlert", { reason: checkInReport.revisionReason })}</Alert>
                    )}
                    {isCustomer && !booking.restrictionCode && booking.status === "DepositPaid" && !checkInReport.isCustomerConfirmed && !checkInReport.requiresRevision && (
                      <Button variant="outline" className="w-full" disabled={isConfirmingCheckIn || isRequestingRevision} onClick={() => { setRevisionReport(checkInReport); setRevisionReason(""); setRevisionError(""); }}>
                        {t("inspection.disagree")}
                      </Button>
                    )}
                    {isCustomer && !checkInReport.isCustomerConfirmed && ["DepositPaid", "Confirmed"].includes(booking.status) && !canCheckInNow && (
                      <div className="flex gap-2.5 items-center rounded-xl bg-amber-50 p-4 border border-amber-200">
                        <Clock className="h-5 w-5 text-amber-600 shrink-0" />
                        <p className="text-sm text-amber-800">
                          {checkInBlockedMessage} {booking.checkInOpensAt ? t("detail.checkInOpensAt", { time: formatDateTime(booking.checkInOpensAt) }) : ""}
                        </p>
                      </div>
                    )}
                    </div>
                  </div>
                  </HandoverPreviousReport>
                ) : null}
                {(!checkInReport || checkInReport.requiresRevision) && (booking.status === "DepositPaid" || booking.status === "Confirmed") ? (
                  <div className="space-y-4">
                    {isOwner && canCheckInNow && (
                    <div className="handover-create-form space-y-4 rounded-xl border border-dashed border-brand-200 bg-brand-50/10 p-5">
                    <HandoverStage active={handoverStep === 1}><div data-handover-section="condition">

                    <div className="handover-fields grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <label htmlFor="checkin-odometer" className="text-xs font-bold text-text-secondary">{t("inspection.odometerLabel")}</label>
                        <input
                          id="checkin-odometer"
                          type="number"
                          min="0"
                          value={odometerKm}
                          onChange={(e) => setOdometerKm(e.target.value)}
                          placeholder={t("inspection.odometerPlaceholder")}
                          className="h-10 w-full rounded-lg border border-ui-border-strong bg-surface-card px-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 transition"
                        />
                      </div>
                      <div className="space-y-1">
                        <label htmlFor="checkin-fuel" className="text-xs font-bold text-text-secondary">{t("inspection.fuelLabel")}</label>
                        <details className="handover-custom-fuel" open={fuelLevel !== "" && !["25%", "50%", "75%", "100%"].includes(fuelLevel)}><summary>{t("handover.customFuel")}</summary>
                        <input
                          id="checkin-fuel"
                          type="text"
                          value={fuelLevel}
                          onChange={(e) => setFuelLevel(e.target.value)}
                          placeholder={t("inspection.fuelPlaceholder")}
                          className="h-10 w-full rounded-lg border border-ui-border-strong bg-surface-card px-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 transition"
                        />
                        </details>
                        <div className="handover-fuel-options" role="group" aria-label={t("handover.fuelPresets")}>
                          {["25%", "50%", "75%", "100%"].map(value => <button key={value} type="button" aria-pressed={fuelLevel === value} onClick={() => setFuelLevel(value)}>{value}</button>)}
                        </div>
                      </div>
                    </div>

                    <div className="handover-damage space-y-3 pt-1">
                      <label className="handover-damage-toggle flex items-center gap-2 text-sm font-medium text-text-secondary cursor-pointer">
                        <input
                          type="checkbox"
                          checked={damageNoted}
                          onChange={(e) => setDamageNoted(e.target.checked)}
                          className="h-4.5 w-4.5 rounded border-ui-border-strong text-brand-600 focus:ring-brand-500"
                        />
                        <span>{t("inspection.damageCheckIn")}</span>
                      </label>

                      <details className="handover-damage-note" open={damageNoted || !!damageDescription}><summary>{t("inspection.descLabel")}</summary><div className="space-y-1">
                        <label htmlFor="checkin-description" className="text-xs font-bold text-text-secondary">{t("inspection.descLabel")}</label>
                        <textarea
                          id="checkin-description"
                          value={damageDescription}
                          onChange={(e) => setDamageDescription(e.target.value)}
                          rows={3}
                          placeholder={t("inspection.descPlaceholderCheckIn")}
                          className="w-full rounded-lg border border-ui-border-strong bg-surface-card px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 transition"
                        />
                      </div></details>
                    </div>

                    </div></HandoverStage>
                    <HandoverStage active={handoverStep === 2}>
                    <div className="handover-photo-group space-y-2">
                      <HandoverSectionHeading section="photos" title={t("inspection.photosLabelCheckIn")} />
                      <InspectionGuide upload={checkInUpload} vehicleType={booking.vehicleType} disabled={isProcessing} damageNoted={damageNoted} />

                    {checkInImages.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <p className="text-xs font-semibold text-brand-700 bg-brand-50 border border-brand-100 rounded px-2.5 py-1">
                            {t("inspection.selectedCount", { count: checkInImages.length })}
                          </p>
                          <button
                            type="button"
                            onClick={() => checkInUpload.clear()}
                            className="text-xs text-rose-600 hover:underline font-bold"
                          >
                            {t("inspection.clearSelection")}
                          </button>
                        </div>
                      )}
                    </div>

                    </HandoverStage>
                    <HandoverStage active={handoverStep === 3}>
                      <HandoverDraftReview booking={booking} odometer={odometerKm} fuel={fuelLevel} damage={damageNoted} description={damageDescription} photos={checkInUpload.photos} onEdit={setHandoverStep} />
                    </HandoverStage>
                    <HandoverDraftFooter step={handoverStep} onStepChange={setHandoverStep} busy={isProcessing}>
                    <div className="handover-submit-group" data-handover-section="actions">
                    <HandoverSectionHeading section="actions" title={t("handover.confirmation")} description={t("handover.checkinNote")} />
                    <Button
                      variant="primary"
                      onClick={() => void handleCreateCheckInReport()}
                      isLoading={isProcessing}
                      disabled={checkInImages.length === 0 || checkInUpload.preparing}
                      className="w-full shadow-md font-bold"
                    >
                      {checkInReport?.requiresRevision ? t("inspection.resendRevised") : t("handover.sendReport")}
                    </Button>
                    </div>
                    </HandoverDraftFooter>
                  </div>
                    )}
                    {isOwner && !canCheckInNow && (
                  <div className="flex gap-2.5 items-center rounded-xl bg-amber-50 p-4 border border-amber-200">
                    <Clock className="h-5 w-5 text-amber-600 shrink-0" />
                    <p className="text-sm text-amber-800">
                      {checkInBlockedMessage} {booking.checkInOpensAt ? t("detail.checkInOpensAt", { time: formatDateTime(booking.checkInOpensAt) }) : ""}
                    </p>
                  </div>
                    )}
                    {isCustomer && !checkInReport && (
                  <div className="flex gap-2.5 items-center rounded-xl bg-brand-50 p-4 border border-brand-200">
                    <Clock className="h-5 w-5 text-brand-600 shrink-0" />
                    <p className="text-sm text-text-secondary">
                      {t("inspection.customerWaitingCheckIn")}
                    </p>
                  </div>
                    )}
                  </div>
                ) : !checkInReport ? (
                  <div className="flex gap-2.5 items-center rounded-xl bg-surface-base p-4 border border-ui-border">
                    <Lock className="h-5 w-5 text-text-muted shrink-0" />
                    <p className="text-sm text-text-muted">
                      {t("inspection.checkInLockedDeposit")}
                    </p>
                  </div>
                ) : null}
                {isStaffViewer && !booking.restrictionCode && booking.status === "DepositPaid" && checkInReport && !checkInReport.isCustomerConfirmed && (
                  <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
                    <div className="flex gap-2.5 items-start">
                      <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-bold text-text-primary">{t("inspection.staffCheckInTitle")}</p>
                        <p className="text-xs text-text-secondary mt-0.5">{t("inspection.staffCheckInHint")}</p>
                      </div>
                    </div>
                    <Button variant="secondary" onClick={() => setShowStaffCheckInModal(true)} disabled={!canCheckInNow || checkInReport.requiresRevision} className="w-full border-amber-200 text-amber-800 hover:bg-amber-100 font-bold">
                      {t("inspection.staffCheckInButton")}
                    </Button>
                    {!canCheckInNow && <p className="text-xs font-medium text-amber-700">{checkInBlockedMessage}</p>}
                  </div>
                )}
              </div>
          </Card>
  </>;
  const checkOutSection = <>
{/* Inspection & Check-out Details */}
          <Card className="handover-report-card overflow-hidden p-0 border border-ui-border shadow-sm rounded-xl">
            <HandoverPanelHeading type="CheckOut" step={handoverStep} draft={(actions.createCheckOut || staffReturn)} />
            <div className="handover-report-body p-5 space-y-4">
              {checkOutReport ? (
                <div className="handover-existing-report space-y-4 rounded-xl border border-ui-border bg-surface-base/60 p-4">
                  <div className="flex items-center justify-between border-b border-ui-border/60 pb-3">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                      <span className="text-sm font-bold text-text-primary">{t("inspection.checkOutReport")}</span>
                    </div>
                    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold shadow-sm border ${checkOutReport.isCustomerConfirmed ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-amber-50 text-amber-700 border-amber-200"}`}>
                      {checkOutReport.requiresRevision ? t("inspection.statusRevisionRequested") : checkOutReport.isCustomerConfirmed ? t("inspection.statusConfirmed") : t("inspection.statusAwaiting")}
                    </span>
                  </div>
                  <div className="handover-report-stats grid gap-3 sm:grid-cols-3" data-handover-section="condition">
                    <div className="bg-surface-card p-3 rounded-lg border border-ui-border shadow-sm">
                      <p className="text-xs text-text-muted font-semibold uppercase tracking-wider">Odometer</p>
                      <p className="text-base font-bold text-text-primary mt-0.5">{checkOutReport.odometerKm !== undefined ? `${checkOutReport.odometerKm} km` : "-"}</p>
                    </div>
                    <div className="bg-surface-card p-3 rounded-lg border border-ui-border shadow-sm">
                      <p className="text-xs text-text-muted font-semibold uppercase tracking-wider">{t("inspection.fuel")}</p>
                      <p className="text-base font-bold text-text-primary mt-0.5">{checkOutReport.fuelLevel || "-"}</p>
                    </div>
                    <div className="bg-surface-card p-3 rounded-lg border border-ui-border shadow-sm">
                      <p className="text-xs text-text-muted font-semibold uppercase tracking-wider">{t("inspection.damageStatus")}</p>
                      <p className={`text-base font-bold mt-0.5 ${checkOutReport.damageNoted ? "text-rose-600" : "text-emerald-600"}`}>
                        {checkOutReport.damageNoted ? t("inspection.damageRecorded") : t("inspection.noDamage")}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-lg border border-emerald-100 bg-emerald-50/60 px-3 py-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                      <Clock className="h-4 w-4 shrink-0" />
                      {t("inspection.handoverTimeLabel")}
                    </span>
                    {checkOutReport.actualReturnAt ? (
                      <>
                        <time dateTime={checkOutReport.actualReturnAt} className="text-sm font-semibold tabular-nums text-text-primary">
                          {new Date(checkOutReport.actualReturnAt).toLocaleTimeString(getFormatLocale(), { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" })}
                        </time>
                        <time dateTime={checkOutReport.actualReturnAt} className="text-xs font-medium tabular-nums text-text-secondary">
                          {new Date(checkOutReport.actualReturnAt).toLocaleDateString(getFormatLocale(), { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric" })}
                        </time>
                      </>
                    ) : (
                      <span className="text-xs font-medium text-text-secondary">{t("inspection.legacyReportNoTime")}</span>
                    )}
                  </div>
                  <InspectionPdfButton booking={booking} report={checkOutReport} />
                  <CheckoutReportHistory report={checkOutReport} />
                  {isOwner && <CheckoutReportEditor booking={booking} report={checkOutReport} initialKm={checkInReport?.odometerKm} onSaved={load} />}
                  {checkOutReport.damageDescription && (
                    <div className="bg-surface-card p-3.5 rounded-lg border border-ui-border shadow-sm">
                      <p className="text-xs font-bold uppercase tracking-wider text-text-muted mb-1">{t("inspection.description")}</p>
                      <p className="text-sm text-text-secondary">{checkOutReport.damageDescription}</p>
                    </div>
                  )}
                  {checkOutReport.images && checkOutReport.images.length > 0 && (
                    <CheckoutInspectionPhotos before={checkInReport?.images ?? []} after={checkOutReport.images} />
                  )}
                  <InspectionFinancialSummary booking={booking} report={checkOutReport} />
                  <div className="handover-record-actions" data-handover-section="actions">
                  {isOwner && !checkOutReport.requiresRevision && booking.status === "Returning" && (
                    <div className="flex gap-2.5 items-center rounded-xl bg-amber-50 p-4 border border-amber-200">
                      <Clock className="h-5 w-5 text-amber-600 shrink-0" />
                      <p className="text-sm text-amber-800">
                        {t("inspection.ownerWaitingCustomerConfirm")}
                      </p>
                    </div>
                  )}
                  {isCustomer && checkOutReport.activeDispute ? <>
                    <Link className="block text-sm font-semibold text-brand-700 underline dark:text-brand-300" to={`/customer/disputes?disputeId=${checkOutReport.activeDispute.id}`}>
                      {t("disputes:viewActive")}
                    </Link>
                    {checkOutReport.activeDispute.canWithdraw && (
                      <Button variant="danger" className="w-full" disabled={withdrawing} onClick={() => setWithdrawTarget(checkOutReport.activeDispute)}>
                        {t("disputes:withdraw.button")}
                      </Button>
                    )}
                  </> : actions.disputeCheckOut && <Link className="handover-dispute-link block text-sm text-red-700 underline" to={`/customer/disputes?bookingId=${booking.id}&reportType=Damage`}><AlertTriangle className="h-5 w-5" aria-hidden="true" />{t("inspection.disputeLink")}</Link>}
                  {actions.confirmCheckOut && (
                    <Button variant="primary" onClick={() => setCheckoutToConfirm(checkOutReport)} disabled={isConfirmingCheckOut || isRequestingRevision || !!revisionReport} className="w-full font-bold">{t("inspection.reviewAndConfirmReturn")}</Button>
                  )}
                  {checkOutReport.requiresRevision && <Alert variant="warning">{t("inspection.checkoutRevisionRequested", { reason: checkOutReport.revisionReason })}</Alert>}
                  {actions.requestCheckOutRevision && <Button variant="outline" className="w-full" disabled={isConfirmingCheckOut || isRequestingRevision} onClick={() => { setRevisionReport(checkOutReport); setRevisionReason(""); setRevisionError(""); }}>{t("inspection.checkoutDisagree")}</Button>}
                  {isCustomer && !checkOutReport.isCustomerConfirmed && (booking.status === "Returning" || booking.status === "InProgress") && !pickupReached && (
                    <div className="flex gap-2.5 items-center rounded-xl bg-amber-50 p-4 border border-amber-200">
                      <Clock className="h-5 w-5 text-amber-600 shrink-0" />
                      <p className="text-sm text-amber-800">
                        {t("inspection.notPickupDay", { date: new Date(booking.startDate).toLocaleDateString(getFormatLocale()) })}
                      </p>
                    </div>
                  )}
                  </div>
                </div>
              ) : (actions.createCheckOut || staffReturn) ? (
                <div className="handover-create-form space-y-4 rounded-xl border border-dashed border-brand-200 bg-brand-50/10 p-5">
                  <HandoverStage active={handoverStep === 1}><div data-handover-section="condition">
                  <ReturnTimeField id="checkout-return-at" value={actualReturnAt} onChange={setActualReturnAt} startDate={checkoutStartDate(booking)} disabled={isProcessing} />
                  <div className="handover-fields grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <label htmlFor="checkout-odometer" className="text-xs font-bold text-text-secondary">{t("inspection.odometerLabel")}</label>
                      <input id="checkout-odometer" type="number" min="0" value={odometerOutKm} onChange={(e) => setOdometerOutKm(e.target.value)} placeholder={t("inspection.odometerPlaceholderOut")} className="h-10 w-full rounded-lg border border-ui-border-strong bg-surface-card px-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 transition" />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="checkout-fuel" className="text-xs font-bold text-text-secondary">{t("inspection.fuelLabel")}</label>
                      <details className="handover-custom-fuel" open={fuelOutLevel !== "" && !["25%", "50%", "75%", "100%"].includes(fuelOutLevel)}><summary>{t("handover.customFuel")}</summary>
                      <input id="checkout-fuel" type="text" value={fuelOutLevel} onChange={(e) => setFuelOutLevel(e.target.value)} placeholder={t("inspection.fuelPlaceholder")} className="h-10 w-full rounded-lg border border-ui-border-strong bg-surface-card px-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 transition" />
                      </details>
                      <div className="handover-fuel-options" role="group" aria-label={t("handover.fuelPresets")}>
                        {["25%", "50%", "75%", "100%"].map(value => <button key={value} type="button" aria-pressed={fuelOutLevel === value} onClick={() => setFuelOutLevel(value)}>{value}</button>)}
                      </div>
                    </div>
                  </div>
                  <MileageFeePreview booking={booking} initialKm={checkInReport?.odometerKm} finalKm={odometerOutKm} />
                  <div className="handover-damage space-y-3 pt-1">
                    <label className="handover-damage-toggle flex items-center gap-2 text-sm font-medium text-text-secondary cursor-pointer">
                      <input type="checkbox" checked={damageOutNoted} onChange={(e) => setDamageOutNoted(e.target.checked)} className="h-4.5 w-4.5 rounded border-ui-border-strong text-brand-600 focus:ring-brand-500" />
                      <span>{t("inspection.damageCheckOut")}</span>
                    </label>
                    <details className="handover-damage-note" open={damageOutNoted || !!damageOutDescription}><summary>{t("inspection.descLabel")}</summary><div className="space-y-1">
                      <label htmlFor="checkout-description" className="text-xs font-bold text-text-secondary">{t("inspection.descLabel")}</label>
                      <textarea id="checkout-description" value={damageOutDescription} onChange={(e) => setDamageOutDescription(e.target.value)} rows={3} placeholder={t("inspection.descPlaceholderCheckOut")} className="w-full rounded-lg border border-ui-border-strong bg-surface-card px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 transition" />
                    </div></details>
                  </div>
                  <div className="handover-fee-group"><CheckoutSurchargePicker booking={booking} value={additionalSurcharges} onChange={setAdditionalSurcharges} disabled={isProcessing} /></div>
                  </div></HandoverStage>
                  <HandoverStage active={handoverStep === 2}>
                  <div className="handover-photo-group space-y-2">
                    <HandoverSectionHeading section="photos" title={t("inspection.photosLabelCheckOut")} />
                    <InspectionGuide upload={checkOutUpload} vehicleType={booking.vehicleType} disabled={isProcessing} damageNoted={damageOutNoted} references={inspectionReports.find(report => report.type === "CheckIn")?.images} />

                    {checkOutImages.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <p className="text-xs font-semibold text-brand-700 bg-brand-50 border border-brand-100 rounded px-2.5 py-1">{t("inspection.selectedCount", { count: checkOutImages.length })}</p>
                        <button type="button" onClick={() => checkOutUpload.clear()} className="text-xs text-rose-600 hover:underline font-bold">{t("inspection.clearSelection")}</button>
                      </div>
                    )}
                  </div>
                  </HandoverStage>
                  <HandoverStage active={handoverStep === 3}>
                    <HandoverDraftReview booking={booking} odometer={odometerOutKm} fuel={fuelOutLevel} damage={damageOutNoted} description={damageOutDescription} photos={checkOutUpload.photos} onEdit={setHandoverStep} initialKm={checkInReport?.odometerKm} returnAt={actualReturnAt} surcharges={additionalSurcharges} />
                  </HandoverStage>
                  <HandoverDraftFooter step={handoverStep} onStepChange={setHandoverStep} busy={isProcessing}>
                  <div className="handover-submit-group" data-handover-section="actions">
                  <HandoverSectionHeading section="actions" title={t("handover.confirmation")} description={t("handover.checkoutNote")} />
                  <Button variant="primary" onClick={() => void handleCreateCheckOutReport()} isLoading={isProcessing} disabled={checkOutImages.length === 0 || checkOutUpload.preparing} className="w-full shadow-md font-bold">
                    {t("handover.sendReport")}
                  </Button>
                  </div>
                  </HandoverDraftFooter>
                </div>
              ) : isCustomer && booking.status === "InProgress" && pickupReached ? (
                <div className="flex gap-2.5 items-center rounded-xl bg-brand-50 p-4 border border-brand-200">
                  <Check className="h-5 w-5 text-brand-600 shrink-0" />
                  <div className="flex-1 text-sm text-text-secondary">
                    {t("inspection.reportReturnPrompt")}
                  </div>
                  <Button variant="primary" onClick={handleReportReturn} isLoading={isReportingReturn} className="font-bold shadow-md shrink-0">
                    <Check className="h-4 w-4 mr-1.5" /> {t("inspection.reportReturnButton")}
                  </Button>
                </div>
              ) : isCustomer && booking.status === "Returning" ? (
                <div className="flex gap-2.5 items-center rounded-xl bg-indigo-50 p-4 border border-indigo-200">
                  <Clock className="h-5 w-5 text-indigo-600 shrink-0" />
                  <p className="text-sm text-text-secondary">
                    {t("inspection.customerReportedReturn")}
                  </p>
                </div>
              ) : isCustomer && booking.status === "InProgress" ? (
                <div className="flex gap-2.5 items-center rounded-xl bg-brand-50 p-4 border border-brand-200">
                  <Clock className="h-5 w-5 text-brand-600 shrink-0" />
                  <p className="text-sm text-text-secondary">
                    {t("inspection.customerWaitingCheckOut")}
                  </p>
                </div>
              ) : (
                <div className="flex gap-2.5 items-center rounded-xl bg-surface-base p-4 border border-ui-border">
                  <Lock className="h-5 w-5 text-text-muted shrink-0" />
                  <p className="text-sm text-text-muted">
                    {t("inspection.checkOutLocked")}
                  </p>
                </div>
              )}
            </div>
          </Card>
    <CheckoutPhases booking={booking} report={checkOutReport} role={isOwner ? "Owner" : isCustomer ? "Customer" : undefined} />
    <OutstandingSurchargeCard booking={booking} report={checkOutReport} role={isOwner ? "Owner" : isCustomer ? "Customer" : undefined} onUpdated={() => load({ silent: true })} />
    {isOwner && booking.status === "Returned" && <div className="space-y-2"><Button onClick={handleOwnerConfirmReceipt} disabled={!actions.confirmReceipt} isLoading={isProcessing}>{t("detail.confirmReceipt")}</Button>{!actions.confirmReceipt && <p className="text-sm text-text-muted">{t("phases.receiptLocked")}</p>}</div>}
  </>;

  return (
    <div className={`booking-detail-compact ${handoverView ? "handover-page " : ""}mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6`}>
      <PayOsQrModal payment={qrPayment} onClose={() => setQrPayment(null)} onSettled={() => { setQrPayment(null); void load(); }} />
      <Modal isOpen={showVehicleDetails} title={t("detail.vehicleTitle")} onClose={() => setShowVehicleDetails(false)}>
        <div className="space-y-4">
          <h3 className="font-semibold text-text-primary">{booking.vehicleName ?? t("detail.vehicleFallback", { id: booking.vehicleId })}</h3>
          {booking.vehicleDetails && (
            <dl className="grid grid-cols-2 gap-3 text-sm text-text-secondary sm:grid-cols-3">
              {booking.vehicleDetails.year > 0 && <div><dt>{t("bookedVehicle.year")}</dt><dd className="font-semibold text-text-primary">{booking.vehicleDetails.year}</dd></div>}
              {booking.vehicleDetails.variantName && <div><dt>{t("bookedVehicle.variant")}</dt><dd className="font-semibold text-text-primary">{booking.vehicleDetails.variantName}</dd></div>}
              {booking.vehicleDetails.licensePlate && <div><dt>{t("bookedVehicle.plate")}</dt><dd className="font-semibold text-text-primary">{booking.vehicleDetails.licensePlate}</dd></div>}
            </dl>
          )}
          {(booking.vehicleDetails?.imageUrls.length || booking.vehicleImage) ? (
            <div className="grid grid-cols-2 gap-3">
              {(booking.vehicleDetails?.imageUrls.length ? booking.vehicleDetails.imageUrls : booking.vehicleImage ? [booking.vehicleImage] : []).map((url, index) => (
                <img key={`${url}-${index}`} src={url} loading="lazy" className="aspect-[4/3] w-full rounded-lg object-contain bg-surface-base" alt={t("bookedVehicle.photo", { number: index + 1 })} />
              ))}
            </div>
          ) : <p className="text-sm text-text-muted">{t("bookedVehicle.photosUnavailable")}</p>}
          {booking.vehicleDetails?.isPublicListing && (
            <Link to={`/vehicle/${booking.vehicleId}`} className="text-sm font-semibold text-brand-700 underline">{t("bookedVehicle.listing")}</Link>
          )}
        </div>
      </Modal>

      <Modal isOpen={missingPhotoPrompt !== null} title={t("bookingGuide:missingTitle", { count: missingInspectionAngles(booking.vehicleType, missingPhotoPrompt === "CheckIn" ? checkInUpload.photos : checkOutUpload.photos).length })} onClose={() => setMissingPhotoPrompt(null)}>
        <p className="text-sm text-text-secondary">{t("bookingGuide:missingMessage", { angles: missingInspectionAngles(booking.vehicleType, missingPhotoPrompt === "CheckIn" ? checkInUpload.photos : checkOutUpload.photos).map(angle => t(`bookingGuide:labels.${angle}`)).join(", ") })}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button variant="secondary" onClickCapture={() => setHandoverStep(2)} onClick={() => setMissingPhotoPrompt(null)}>{t("bookingGuide:supplement")}</Button>
          <Button onClick={() => { const type = missingPhotoPrompt; setMissingPhotoPrompt(null); if (type === "CheckIn") void handleCreateCheckInReport(true); else if (type === "CheckOut") void handleCreateCheckOutReport(true); }}>{t("bookingGuide:sendAnyway")}</Button>
        </div>
      </Modal>
      {/* Navigation Top */}
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" onClick={() => handoverView ? navigate(bookingPath) : navigate(-1)} className="hover:bg-surface-subtle text-text-secondary font-medium">
          <ArrowLeft className="h-4 w-4 mr-1.5" /> {t("detail.back")}
        </Button>
        <div className="flex items-center gap-2">
          {lastSyncedAt !== null && (
            <span
              role="status"
              className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 dark:border-brand-800 dark:bg-brand-950/30 dark:text-brand-200"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              {t("detail.refreshedAt", { time: new Date(lastSyncedAt).toLocaleTimeString(getFormatLocale(), { hour: "2-digit", minute: "2-digit" }) })}
            </span>
          )}
          <span className="text-xs font-semibold uppercase tracking-wider text-text-muted bg-surface-subtle border border-ui-border px-3 py-1 rounded-full">
            {t("detail.roleLabel", { role: primaryRole === "Owner" ? t("detail.roleOwner") : primaryRole === "Customer" ? t("detail.roleCustomer") : t("detail.roleStaff") })}
          </span>
        </div>
      </div>

      <BookingRestrictionNotice key={booking.id} booking={booking} staff={isStaffViewer} customer={isCustomer} checkoutVersion={checkOutReport?.version} onResolved={setBooking} />
      {staffReturn && !handoverView && <Link className="font-semibold text-brand-700 underline" to={`${bookingPath}/check-out`}>{t("restriction.assist")}</Link>}
      {handoverView ? <HandoverWorkspace booking={booking} type={handoverView} report={handoverView === "CheckIn" ? checkInReport : checkOutReport} status={statusLabel(booking.status)}
        draft={handoverView === "CheckIn" ? isOwner && canCheckInNow && (!checkInReport || checkInReport.requiresRevision === true) : (actions.createCheckOut || staffReturn)} step={handoverStep} onStepChange={setHandoverStep}
        photoCount={handoverView === "CheckIn" ? isOwner && canCheckInNow && checkInReport?.requiresRevision ? checkInUpload.photos.length : checkInUpload.photos.length || checkInReport?.images.length || 0 : checkOutUpload.photos.length || checkOutReport?.images.length || 0}>
        {handoverView === "CheckIn" ? checkInSection : checkOutSection}
      </HandoverWorkspace> : <>
      {/* Hero Header Card */}
      <OperationsHero><div className="ops-page-heading-row">
          <div className="ops-page-heading-copy">
            <h1 className="flex flex-wrap items-center gap-2">
              {t("detail.bookingTitle")} <span className="font-mono select-all">{booking.bookingCode}</span>
            </h1>
            <p className="mt-1.5 text-xs text-text-muted">{t("detail.requestedAt", { date: formatDateTime(booking.createdAt) })}</p>
          </div>
          <div className="ops-page-heading-actions">
            <span className={`inline-flex items-center rounded-full border px-3.5 py-1 text-xs font-semibold shadow-sm ${statusColors[booking.status] ?? "border-ui-border bg-surface-base text-text-secondary"}`}>
              <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-current animate-pulse" />
              {statusLabel(booking.status)}
            </span>
            {primaryRole === "Owner" && (
              <RiskScoreBadge score={booking.riskScore} />
            )}
            {(isOwner || isCustomer) && <Link to={`${isOwner ? "/owner" : "/customer"}/support-tickets?bookingId=${booking.id}`} className="inline-flex min-h-10 items-center rounded-xl border border-teal-200 bg-teal-50 px-3 text-sm font-semibold text-teal-800 hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/30 dark:text-teal-200">{t("detail.support")}</Link>}
            {(isOwner || isCustomer || isStaffViewer) && <BookingDisputeButton key={`${booking.id}-${primaryRole}`} bookingId={booking.id} bookingCode={booking.bookingCode} role={primaryRole} />}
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
                  ? t("detail.topUpCustomer")
                  : t("detail.topUpOwner")}
              </p>
              <p className="mt-1 text-xs text-amber-700">
                {pendingTopUp.dueAt
                  ? t("detail.topUpBodyWithDue", { amount: formatCurrency(pendingTopUp.amount), dueAt: formatDateTime(pendingTopUp.dueAt) })
                  : t("detail.topUpBody", { amount: formatCurrency(pendingTopUp.amount) })}
              </p>
            </div>
            {isCustomer && (
              <Button
                variant="primary"
                onClick={handlePayTopUp}
                isLoading={isPayingTopUp}
                className="shrink-0 font-bold shadow-md"
              >
                <ExternalLink className="h-4 w-4 mr-1.5" /> {t("detail.payViaPayOS")}
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Main Two-Column Grid Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">

        {/* Left Column - Main Content */}
        <div className="xl:col-span-2 space-y-6">

          {/* Hướng dẫn bước tiếp theo (chỉ cho 2 bên trong đơn) */}
          {(isOwner || isCustomer) && !booking.restrictionCode ? (
            <BookingFlowGuide booking={booking} reports={inspectionReports} role={isOwner ? "Owner" : "Customer"} nextSection={nextSection} />
          ) : null}

          {/* Vehicle Information */}
          <Card className="overflow-hidden p-0 border border-ui-border shadow-sm rounded-xl">
            <div className="bg-gradient-to-r from-slate-50 to-slate-100/50 px-5 py-4 border-b border-ui-border flex items-center gap-2">
              <Car className="h-5 w-5 text-brand-600" />
              <h2 className="text-base font-bold text-text-primary">{t("detail.vehicleTitle")}</h2>
            </div>
            <div className="p-5 flex flex-col sm:flex-row gap-5 items-start sm:items-center">
              {booking.vehicleImage ? (
                <div className="relative group overflow-hidden rounded-lg border border-ui-border bg-surface-base shrink-0">
                  <img
                    src={booking.vehicleImage}
                    alt={booking.vehicleName ?? t("detail.vehicleAlt")}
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
                  <button type="button" onClick={() => setShowVehicleDetails(true)} className="text-left hover:text-brand-700 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500">
                    {booking.vehicleName ?? t("detail.vehicleFallback", { id: booking.vehicleId })}
                  </button>
                </h3>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-text-muted">
                  <div className="flex items-center gap-1.5">
                    <User className="h-4 w-4 text-text-muted" />
                    <span>{t("detail.owner")} <Link to={userProfilePath(booking.ownerId)} className="font-semibold text-brand-700 underline decoration-brand-200 underline-offset-2 hover:text-brand-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500">{booking.ownerName?.trim() || t("detail.ownerFallback", { id: booking.ownerId })}</Link></span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-slate-355" />
                    <span>{t("detail.customer")} <Link to={userProfilePath(booking.customerId)} className="font-semibold text-brand-700 underline decoration-brand-200 underline-offset-2 hover:text-brand-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500">{booking.customerName?.trim() || t("detail.customerFallback", { id: booking.customerId })}</Link></span>
                  </div>
                </div>
              </div>
            </div>
          </Card>

          {/* Schedule & Pickup/Return Address */}
          <Card className="overflow-hidden p-0 border border-ui-border shadow-sm rounded-xl">
            <div className="bg-gradient-to-r from-slate-50 to-slate-100/50 px-5 py-4 border-b border-ui-border flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-brand-600" />
              <h2 className="text-base font-bold text-text-primary">{t("detail.scheduleTitle")}</h2>
            </div>

            <div className="p-5 space-y-5">
              <div className="grid gap-6 sm:grid-cols-2 relative">
                {/* Pick up */}
                <div className="relative pl-5 border-l-2 border-brand-500 space-y-1">
                  <div className="absolute -left-[6px] top-1.5 h-2.5 w-2.5 rounded-full bg-brand-600 ring-4 ring-brand-100" />
                  <p className="text-xs font-bold uppercase tracking-wider text-brand-600">{t("detail.pickup")}</p>
                  <p className="text-lg font-bold text-text-primary">{formatDateTime(booking.startDate)}</p>
                  <div className="flex items-center gap-1 text-sm font-semibold text-brand-700 pt-0.5">
                    <Clock className="h-4 w-4 shrink-0" />
                    <span>{formatTime(booking.startDate)}</span>
                  </div>
                  {actualPickupTime && (
                    <div className="flex items-center gap-1 text-sm font-semibold text-emerald-700 pt-0.5">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>{t("detail.actualPickupTime")}: {formatDateTime(actualPickupTime)}</span>
                    </div>
                  )}
                  <div className="flex items-start gap-1 text-sm text-text-secondary pt-0.5">
                    <MapPin className="h-4.5 w-4.5 text-text-muted shrink-0 mt-0.5" />
                    <span>{booking.pickupAddress}</span>
                  </div>
                </div>

                {/* Return */}
                <div className="relative pl-5 border-l-2 border-emerald-500 space-y-1">
                  <div className="absolute -left-[6px] top-1.5 h-2.5 w-2.5 rounded-full bg-emerald-600 ring-4 ring-emerald-100" />
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-600">{t("detail.return")}</p>
                  <p className="text-lg font-bold text-text-primary">{formatDateTime(booking.endDate)}</p>
                  <div className="flex items-center gap-1 text-sm font-semibold text-emerald-700 pt-0.5">
                    <Clock className="h-4 w-4 shrink-0" />
                    <span>{formatTime(booking.endDate)}</span>
                  </div>
                  {actualReturnedTime && (
                    <div className="flex items-center gap-1 text-sm font-semibold text-amber-700 pt-0.5">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>{t("detail.actualReturnTime")}: {formatDateTime(actualReturnedTime)}</span>
                    </div>
                  )}
                  <div className="flex items-start gap-1 text-sm text-text-secondary pt-0.5">
                    <MapPin className="h-4.5 w-4.5 text-text-muted shrink-0 mt-0.5" />
                    <span>{booking.returnAddress || booking.pickupAddress}</span>
                  </div>
                </div>
              </div>

              {isCustomer && ["InProgress", "Returning"].includes(booking.status) && (
                <>
                  <GpsConsentDialog bookingId={booking.id} />
                  <GpsPublishBanner bookingId={booking.id} />
                </>
              )}

              {isOwner && gpsEnabled === true && ["InProgress", "Returning"].includes(booking.status) && (
                <Link
                  to={`/owner/bookings/${booking.id}/tracking`}
                  className="inline-flex items-center gap-2 text-sm font-bold text-brand-700 transition-colors hover:text-brand-800 hover:underline"
                >
                  <MapPin className="h-4 w-4" />
                  {t("detail.viewLiveGps")}
                </Link>
              )}

              {isOwner && booking.status === "Completed" && (
                <Link
                  to={`/owner/bookings/${booking.id}/playback`}
                  className="inline-flex items-center gap-2 text-sm font-bold text-brand-700 transition-colors hover:text-brand-800 hover:underline"
                >
                  <MapPin className="h-4 w-4" />
                  {t("detail.viewTripPlayback")}
                </Link>
              )}

              {isCustomer && booking.status === "Completed" && (
                <Link
                  to={`/customer/bookings/${booking.id}/playback`}
                  className="inline-flex items-center gap-2 text-sm font-bold text-brand-700 transition-colors hover:text-brand-800 hover:underline"
                >
                  <MapPin className="h-4 w-4" />
                  {t("detail.viewTripPlayback")}
                </Link>
              )}

              {booking.customerNote && (
                <div className="rounded-lg border border-ui-border bg-surface-base/50 p-4">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-text-muted tracking-wider mb-1">
                    <Info className="h-3.5 w-3.5 text-text-muted" />
                    <span>{t("detail.rentalNote")}</span>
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
                  <h2 className="text-base font-bold text-text-primary">{t("detail.riskTitle")}</h2>
                </div>
                <RiskScoreBadge score={booking.riskScore} />
              </div>
              <div className="p-5 space-y-4">
                <p className="text-sm text-text-secondary">
                  {t("detail.riskDescription")}
                </p>

                <div className="border-t border-ui-border pt-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-text-muted">{t("detail.riskSignals")}</p>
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
                      {t("detail.riskNoSignals")}
                    </p>
                  )}
                </div>
              </div>
            </Card>
          )}

          <BookingStepFrame section="Contract" phase={phases[0]}>
            <ContractSection booking={booking} refreshToken={contractRefresh} onContractsLoaded={handleContractsLoaded} onBookingChanged={() => void load()} />
          </BookingStepFrame>
          <div className="space-y-5">
            {(["CheckIn", "CheckOut"] as const).map(type => {
              const report = type === "CheckIn" ? checkInReport : checkOutReport;
              return <BookingStepFrame key={type} section={type} phase={phases[type === "CheckIn" ? 1 : 2]}><Link to={`${bookingPath}/${type === "CheckIn" ? "check-in" : "check-out"}`} className="flex items-center justify-between gap-4 rounded-xl border border-ui-border bg-surface-card p-5 transition-colors hover:bg-surface-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
                <div><h2 className="font-semibold text-text-primary">{type === "CheckIn" ? t("detail.handoverCheckIn") : t("detail.handoverCheckOut")}</h2><p className="mt-1 text-sm text-text-muted">{!report ? t("detail.noReport") : report.requiresRevision ? t("detail.reportNeedsRevision") : report.isCustomerConfirmed ? t("detail.reportConfirmed") : t("detail.reportAwaiting")}{report ? t("detail.reportVersion", { version: report.displayVersion ?? report.version ?? 1 }) : ""}</p><span className="mt-2 block text-sm font-medium text-brand-700">{t("detail.viewReport")}</span></div><ExternalLink className="h-4 w-4 shrink-0 text-brand-600" />
              </Link></BookingStepFrame>;
            })}
          </div>

          {["Returning", "Returned", "Completed"].includes(booking.status) && <CheckoutPhases booking={booking} report={checkOutReport} role={isOwner ? "Owner" : isCustomer ? "Customer" : undefined} />}
          <OutstandingSurchargeCard booking={booking} report={checkOutReport} role={isOwner ? "Owner" : isCustomer ? "Customer" : undefined} onUpdated={() => load({ silent: true })} />

          {/* Surcharge Terms (snapshot tại thời điểm đặt xe) */}
          <details className="overflow-hidden p-0 border border-ui-border shadow-sm rounded-xl">
            <summary className="bg-gradient-to-r from-slate-50 to-slate-100/50 px-5 py-4 border-b border-ui-border flex items-center gap-2">
              <Tag className="h-5 w-5 text-brand-600" />
              <h2 className="text-base font-bold text-text-primary">{t("detail.surchargeTermsTitle")}</h2>
            </summary>
            <div className="p-5">
              <div className="flex gap-2 items-start rounded-lg bg-brand-50/40 border border-brand-100 p-3 text-xs text-brand-800">
                <Info className="h-4 w-4 shrink-0 text-brand-600 mt-0.5" />
                <span>
                  {t("detail.surchargeTermsNote")}
                </span>
              </div>

              {booking.surchargeTerms?.length > 0 ? (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-ui-border text-left text-xs font-bold uppercase tracking-wider text-text-muted">
                        <th className="px-3 py-2.5">{t("detail.colFee")}</th>
                        <th className="px-3 py-2.5">{t("detail.colCalc")}</th>
                        <th className="px-3 py-2.5 text-right">{t("detail.colUnitPrice")}</th>
                        <th className="px-3 py-2.5">{t("detail.colAllowance")}</th>
                        <th className="px-3 py-2.5 text-right">{t("detail.colMax")}</th>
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
                            {term.calculationMethod === "Fixed" ? t("detail.calcFixed") : term.calculationMethod === "PerKm" ? t("detail.calcPerKm") : t("detail.calcPerHour")}
                          </td>
                          <td className="px-3 py-3 text-right font-semibold text-text-primary whitespace-nowrap">
                            {formatCurrency(term.unitPrice)}
                          </td>
                          <td className="px-3 py-3 text-text-secondary whitespace-nowrap">
                            {term.includedKm ? `${term.includedKm} km` : "-"}
                            <span className="text-xs text-text-muted block">
                              {term.allowanceScope === "PerDay" ? t("detail.perDay") : term.allowanceScope === "PerBooking" ? t("detail.perBooking") : ""}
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
                <p className="mt-4 text-sm text-text-muted italic">{t("detail.noSurchargeTerms")}</p>
              )}
            </div>
          </details>

          {booking.status === "Completed" && isOwner && (
            <Card className="space-y-4 rounded-xl p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-text-primary">{t("detail.reviewCustomerTitle")}</h2>
                {!alreadyReviewed && !showReviewForm && (
                  <Button variant="secondary" size="sm" onClick={() => setShowReviewForm(true)}>
                    <Star className="h-4 w-4" /> {t("detail.reviewCustomerButton")}
                  </Button>
                )}
              </div>

              {showReviewForm && !alreadyReviewed && (
                <div className="space-y-4 rounded-lg border border-ui-border bg-surface-base p-4">
                  <h3 className="font-semibold text-text-primary">{t("detail.reviewCustomerTitle")}</h3>
                  <StarRatingInput value={reviewRating} onChange={setReviewRating} label={t("detail.reviewLabel")} />
                  <div>
                    <p className="mb-1 text-xs font-medium text-text-muted">{t("detail.reviewComment")}</p>
                    <textarea value={reviewComment} onChange={(e) => setReviewComment(e.target.value)} rows={3} placeholder={t("detail.reviewCommentPlaceholderOwner")} className="w-full rounded-md border border-ui-border-strong px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
                  </div>
                  <div className="flex gap-2">
                    <Button variant="primary" onClick={handleSubmitOwnerReview} isLoading={isSubmittingReview} disabled={reviewRating === 0}>
                      {t("detail.submitReview")}
                    </Button>
                    <Button variant="ghost" onClick={() => setShowReviewForm(false)}>{t("detail.cancelAction")}</Button>
                  </div>
                </div>
              )}

              {alreadyReviewed && reviews.filter((r) => r.reviewType === "Owner").length === 0 && (
                <p className="text-sm text-text-muted">{t("detail.reviewSubmitted")}</p>
              )}
            </Card>
          )}

          {booking.status === "Completed" && isCustomer && (
            <Card className="space-y-4 rounded-xl p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-text-primary">{t("detail.reviewTripTitle")}</h2>
                {!alreadyReviewed && !showReviewForm && (
                  <Button variant="secondary" size="sm" onClick={() => setShowReviewForm(true)}>
                    <Star className="h-4 w-4" /> {t("detail.writeReview")}
                  </Button>
                )}
              </div>

              {showReviewForm && !alreadyReviewed && (
                <div className="space-y-4 rounded-lg border border-ui-border bg-surface-base p-4">
                  <h3 className="font-semibold text-text-primary">{t("detail.reviewVehicleOwner")}</h3>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <StarRatingInput value={reviewRating} onChange={setReviewRating} label={t("detail.reviewOverall")} />
                    <StarRatingInput value={reviewCleanliness} onChange={setReviewCleanliness} label={t("detail.reviewCleanliness")} />
                    <StarRatingInput value={reviewAccuracy} onChange={setReviewAccuracy} label={t("detail.reviewAccuracy")} />
                    <StarRatingInput value={reviewSupport} onChange={setReviewSupport} label={t("detail.reviewSupport")} />
                  </div>
                  <div>
                    <p className="mb-1 text-xs font-medium text-text-muted">{t("detail.reviewComment")}</p>
                    <textarea value={reviewComment} onChange={(e) => setReviewComment(e.target.value)} rows={3} placeholder={t("detail.reviewCommentPlaceholderCustomer")} className="w-full rounded-md border border-ui-border-strong px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500" />
                  </div>
                  <div className="flex gap-2">
                    <Button variant="primary" onClick={handleSubmitCustomerReview} isLoading={isSubmittingReview} disabled={reviewRating === 0}>
                      {t("detail.submitReview")}
                    </Button>
                    <Button variant="ghost" onClick={() => setShowReviewForm(false)}>{t("detail.cancelAction")}</Button>
                  </div>
                </div>
              )}

              {alreadyReviewed && reviews.filter((r) => r.reviewType === "Customer").length === 0 && (
                <p className="text-sm text-text-muted">{t("detail.reviewSubmitted")}</p>
              )}
            </Card>
          )}

          {reviews.length > 0 && (
            <Card className="border border-ui-border shadow-sm rounded-xl">              <h2 className="mb-4 text-lg font-bold text-text-primary">{t("detail.bookingReviews")}</h2>
              <div className="space-y-5">
                {(["Customer", "Owner"] as const).map((type) => {
                  const group = reviews.filter((review) => review.reviewType === type);
                  if (group.length === 0) return null;
                  return (
                    <section key={type}>
                      <h3 className="mb-3 text-sm font-semibold text-text-secondary">
                        {type === "Customer" ? t("detail.reviewsByCustomer") : t("detail.reviewsByOwner")}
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
              <h2 className="text-base font-bold text-text-primary">{t("detail.historyTitle")}</h2>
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
                              <span className="text-text-muted font-medium text-xs">{statusLabel(h.fromStatus)}</span>
                              <span className="text-text-muted text-xs">→</span>
                              <span className="text-brand-600 font-bold">{statusLabel(h.toStatus)}</span>
                            </span>
                          ) : (
                            <span className="text-brand-600 font-bold">{statusLabel(h.toStatus)}</span>
                          )}
                        </p>
                        <p className="text-xs font-medium text-text-muted">{formatDateTime(h.createdAt)}</p>
                      </div>
                      {h.note && (
                        <p className="text-xs text-text-muted bg-surface-base rounded-lg p-2.5 border border-ui-border/60 mt-1 italic leading-relaxed">
                          {t("detail.historyNote", { note: h.note })}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </details>

        </div>

        {/* Right Column - Sidebar Panels */}
        <div className="space-y-6">

          {/* Context Actions Sidebar Panel */}
          {((isOwner && booking.status === "Pending") ||
            (isOwner && booking.status === "Returned") ||
            (isCustomer && !booking.restrictionCode && booking.status === "Approved") ||
            escrowSettling ||
            canCancelByOwner ||
            booking.cancelReason) && (
            <Card className="border border-brand-100 bg-brand-50/10 p-5 rounded-xl shadow-sm space-y-4">
              <h3 className="text-base font-bold text-text-primary border-b border-ui-border pb-2">{t("detail.actionsTitle")}</h3>

              {/* Owner decision form */}
              {isOwner && booking.status === "Pending" && (
                <div className="space-y-4">
                  <div className="rounded-lg bg-amber-55 border border-amber-200 p-3.5 text-xs text-amber-800 leading-relaxed flex gap-2">
                    <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
                    <span>
                      {t("detail.ownerRespondBy", { time: formatDateTime(new Date(new Date(booking.createdAt).getTime() + pendingAutoCancelHours * 60 * 60 * 1000).toISOString()), hours: pendingAutoCancelHours })}
                    </span>
                  </div>
                  <Button variant="primary" disabled={!actions.approve} onClick={handleApprove} isLoading={isProcessing} className="w-full font-bold shadow-md">
                    <Check className="h-4.5 w-4.5 mr-1" /> {t("detail.approveBooking")}
                  </Button>

                  <div className="border-t border-ui-border/60 pt-3.5 space-y-2">
                    <p className="text-xs font-bold text-text-secondary">{t("detail.rejectPrompt")}</p>
                    <textarea
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder={t("detail.rejectPlaceholder")}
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
                      <X className="h-4 w-4 mr-1" /> {t("detail.confirmReject")}
                    </Button>
                  </div>
                </div>
              )}

              {/* Customer Payment Form */}
              {isCustomer && !booking.restrictionCode && booking.status === "Approved" && (() => {
                const now = Date.now();
                const dueAt = booking.paymentDueAt ? new Date(booking.paymentDueAt).getTime() : null;
                const depositExpired = !dueAt || dueAt <= now;
                return (
                <div className="space-y-4">
                  <p className="text-sm text-text-secondary leading-relaxed">
                    {t("detail.customerPayBody", { amount: formatCurrency(booking.depositAmount) })}
                  </p>
                  {booking.paymentDueAt && (
                    <div className="rounded-lg bg-amber-50 border border-amber-250 p-3 text-xs font-medium text-amber-700 flex items-center gap-1.5">
                      <Clock className="h-4 w-4 text-amber-600" />
                      <span>{t("detail.paymentDue", { date: new Date(booking.paymentDueAt).toLocaleString(getFormatLocale()) })}</span>
                    </div>
                  )}
                  {depositExpired ? (
                    <Alert variant="error">
                      {t("detail.depositExpired")}
                    </Alert>
                  ) : (
                    <div className="space-y-2">
                      <Button variant="primary" onClick={handlePayDepositWithWallet} isLoading={isPayingWithWallet} className="w-full font-bold shadow-md">
                        <Wallet className="h-4 w-4 mr-1.5" /> {t("detail.payDepositWallet")}
                      </Button>
                      <Button variant="secondary" onClick={handlePayDeposit} isLoading={isProcessing} className="w-full font-bold">
                        <ExternalLink className="h-4 w-4 mr-1.5" /> {t("detail.payViaPayOS")}
                      </Button>
                    </div>
                  )}
                </div>
                );
              })()}

              {/* Owner Confirm Receipt */}
              {isOwner && booking.status === "Returned" && (
                <div className="space-y-4">
                  <p className="text-sm text-text-secondary leading-relaxed">
                    {t("detail.confirmReceiptBody")}
                  </p>
                  {!actions.confirmReceipt && <p className="text-sm text-text-muted">{t("phases.receiptLocked")}</p>}
                  <Button variant="primary" onClick={handleOwnerConfirmReceipt} disabled={!actions.confirmReceipt} isLoading={isProcessing} className="w-full font-bold bg-cyan-700 hover:bg-cyan-800 border-none shadow-md">
                    <Check className="h-4.5 w-4.5 mr-1" /> {t("detail.confirmReceipt")}
                  </Button>
                </div>
              )}

              {/* Owner Settle Escrow Card */}
              {isOwner && escrowSettling && (
                <div className="space-y-4">
                  <p className="text-sm text-text-secondary leading-relaxed">
                    {t("detail.settleBody", { amount: formatCurrency(booking.depositAmount) })}
                  </p>
                  {withinHoldWindow ? (
                    <div className="rounded-lg bg-amber-50 border border-amber-250 p-3 text-xs font-medium text-amber-700 flex items-center gap-1.5">
                      <Timer className="h-4 w-4 text-amber-600" />
                      <span>
                        {t("detail.holdWindow", { hours: holdRemainingHours })}
                      </span>
                    </div>
                  ) : actions.settle ? (
                    <Button variant="primary" onClick={handleComplete} isLoading={isProcessing} className="w-full font-bold bg-emerald-600 hover:bg-emerald-700 border-none shadow-md shadow-emerald-600/10">
                      <Check className="h-4.5 w-4.5 mr-1" /> {t("detail.settle")}
                    </Button>
                  ) : (
                    <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs font-medium text-amber-700 flex items-center gap-1.5">
                      <Timer className="h-4 w-4 text-amber-600" />
                      <span>
                        {t("detail.settleNotStarted", { date: new Date(booking.startDate).toLocaleDateString(getFormatLocale()) })}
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
                      <p className="text-sm font-bold text-text-primary">{t("detail.ownerCancelTitle")}</p>
                      <p className="text-xs text-text-secondary leading-relaxed mt-0.5">
                        {t("detail.ownerCancelBody")}
                      </p>
                    </div>
                  </div>
                  <Button variant="secondary" onClick={() => setShowOwnerCancelModal(true)} className="w-full border-red-200 text-red-700 hover:bg-red-50 font-bold">
                    <Ban className="h-4 w-4 mr-1.5" /> {t("detail.cancelBooking")}
                  </Button>
                </div>
              )}

              {/* Alert Cancellation Reason */}
              {booking.cancelReason && (
                <div className="bg-rose-50 border border-rose-200 rounded-lg p-3 text-xs text-rose-800 space-y-1">
                  <p className="font-bold">{t("detail.cancelReasonTitle")}</p>
                  <p className="italic">"{booking.cancelReason}"</p>
                </div>
              )}
            </Card>
          )}

          {/* Customer Cancellation Request */}
          {isCustomer && (
            <div className="w-full">
              {!booking.restrictionCode && <LatePickupWaitCard booking={booking} hasCheckIn={!!checkInReport} onUpdated={setBooking} />}
              {!booking.restrictionCode && <UnavailablePickupCard booking={booking} hasCheckIn={!!checkInReport} onCancelled={setBooking} />}
              <BookingCancellationCard booking={booking} onCancelled={setBooking} />
            </div>
          )}

          {/* Cost Details Breakdown */}
          <Card className="overflow-hidden p-0 border border-ui-border shadow-sm rounded-xl">
            <div className="bg-gradient-to-r from-slate-50 to-slate-100/50 px-5 py-4 border-b border-ui-border flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-brand-600" />
              <h2 className="text-base font-bold text-text-primary">{t("detail.costTitle")}</h2>
            </div>

            <div className="p-3 space-y-4 sm:p-4">
              {/* Payment Schedule / Deposit Summary at the top */}
              {paymentClosed ? <BookingCancellationPaymentSummary booking={booking} /> : (
              <div className="rounded-xl border border-brand-200 bg-brand-50/30 p-3 space-y-3.5">
                <div className="flex items-center justify-between gap-1.5 border-b border-brand-100 pb-2 sm:gap-2">
                  <span className="whitespace-nowrap text-xs font-bold text-brand-700">{t("detail.paymentSchedule")}</span>
                  {hasPaidDeposit(booking.status) ? (
                    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-emerald-50 px-2.5 py-0.5 text-caption font-bold text-emerald-700 border border-emerald-200">
                      <CheckCircle2 className="h-3 w-3" /> {booking.remainingAmount > 0 ? t("detail.depositPaid") : t("detail.fullyPaid")}
                    </span>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-amber-50 px-2.5 py-0.5 text-caption font-bold text-amber-700 border border-amber-200">
                      {t("detail.awaitingDeposit")}
                    </span>
                  )}
                </div>

                <div className="space-y-3">
                  {/* Milestones */}
                  <div className="flex items-center justify-between p-3 bg-surface-card rounded-lg border border-brand-100 shadow-sm relative overflow-hidden">
                    <div className="space-y-0.5">
                      <p className="text-xs text-text-muted font-bold uppercase tracking-wider">
                        {hasPaidDeposit(booking.status)
                          ? t("detail.depositPaidAmount")
                          : t("detail.depositDueAmount")}
                      </p>
                      <p className="text-caption text-text-muted font-medium">
                        {booking.depositPaymentMethod === "Wallet"
                          ? t("detail.depositViaWallet")
                          : booking.depositPaymentMethod === "PayOS"
                            ? t("detail.depositViaPayOS")
                            : t("detail.depositViaBoth")}
                      </p>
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
                        <p className="text-xs text-text-muted font-bold uppercase tracking-wider">{t(pickupCompleted ? "detail.directPaymentAmount" : "detail.remainingAtPickup")}</p>
                        <p className="text-caption text-text-muted">{t(pickupCompleted ? "detail.directPaymentHistoryHint" : "detail.remainingAtPickupHint")}</p>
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
                    {hasPaidDeposit(booking.status)
                      ? booking.remainingAmount > 0
                        ? t("detail.depositRemainingHint")
                        : t(escrowReleased ? "detail.paymentReleasedHint" : "detail.depositFullyPaidHint")
                      : t("detail.depositPendingOnlineHint")}
                  </span>
                </div>
              </div>
              )}

              <div className="border-t border-ui-border my-4" />

              {/* Price details breakdown */}
              <div className="space-y-3 pt-1">
                <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted mb-2">{t("detail.priceBreakdown")}</h3>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-text-muted">{t("detail.rentalPrice")}</span>
                  <span className="font-semibold text-text-primary">{formatCurrency(booking.basePrice)}</span>
                </div>
                {booking.pricingDetails?.map((day) => (
                  <div key={day.rentalDate} className="flex justify-between items-center text-xs text-text-muted pl-3">
                    <span>{new Date(`${day.rentalDate}T00:00:00`).toLocaleDateString(getFormatLocale())} · {day.appliedRuleNames.join(", ")}</span>
                    <span>{formatCurrency(day.finalDailyPrice)}</span>
                  </div>
                ))}
                <div className="flex justify-between items-center text-sm">
                  <span className="text-text-muted">{t("detail.rentalDuration")}</span>
                  <span className="font-bold text-text-primary">{t("detail.daysCount", { count: booking.totalDays })}</span>
                </div>
                {booking.discountPercent > 0 && (
                  <div className="flex justify-between items-center text-sm">
                    <span className="flex items-center gap-1 text-text-muted">
                      <TicketPercent className="h-4.5 w-4.5 text-emerald-650 animate-bounce" />
                      {t("detail.discount", { percent: booking.discountPercent })}
                    </span>
                    <span className="font-bold text-emerald-650">-{formatCurrency(booking.discountAmount)}</span>
                  </div>
                )}
                {booking.promotionDiscount > 0 && (
                  <div className="flex justify-between items-center text-sm">
                    <span className="flex items-center gap-1 text-green-600">
                      <Tag className="h-4 w-4" />
                      {t("detail.promoCode", { code: booking.promotionCode })}
                    </span>
                    <span className="font-bold text-green-600">-{formatCurrency(booking.promotionDiscount)}</span>
                  </div>
                )}
                {booking.deliveryFee > 0 && (
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-text-muted">
                      {booking.deliveryDistanceKm != null ? t("detail.deliveryFeeWithKm", { km: booking.deliveryDistanceKm }) : t("detail.deliveryFee")}
                    </span>
                    <span className="font-semibold text-text-primary">+{formatCurrency(booking.deliveryFee)}</span>
                  </div>
                )}
                <div className="flex justify-between items-center text-sm border-t border-ui-border pt-2.5">
                  <span className="text-text-muted text-xs">{t("detail.platformFee")}</span>
                  <span className="text-xs font-medium text-text-muted">{formatCurrency(booking.platformFee)}</span>
                </div>
              </div>

              {/* Total amount bold row */}
              <div className="border-t-2 border-dashed border-ui-border pt-4 flex justify-between items-center">
                <span className="text-sm font-bold text-text-primary">{t("detail.total")}</span>
                <span className="text-lg font-bold text-text-primary">{formatCurrency(booking.totalAmount)}</span>
              </div>

              {/* Owner: tiền escrow đang được sàn giữ và số thực nhận */}
              {isOwner && !paymentClosed && ownerEscrowHeld > 0 && ["Held", "Released"].includes(booking.escrowStatus) && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700">
                      <Wallet className="h-4 w-4" /> {t(escrowReleased ? "detail.ownerSettlementReleasedTitle" : "detail.ownerSettlementTitle")}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-caption font-bold border ${
                        escrowReleased
                          ? "bg-emerald-100 text-emerald-700 border-emerald-200"
                          : "bg-amber-50 text-amber-700 border-amber-200"
                      }`}
                    >
                      {escrowReleased
                        ? t("detail.escrowReleased")
                        : t("detail.escrowHeld")}
                    </span>
                  </div>
                  <div className="space-y-1.5 text-sm">
                    <div className="flex justify-between items-center">
                      <span className="text-text-secondary">{t(escrowReleased ? "detail.ownerEscrowReleased" : "detail.ownerEscrowHeld")}</span>
                      <span className="font-semibold text-text-primary">{formatCurrency(ownerEscrowHeld)}</span>
                    </div>
                    {ownerFeeFromEscrow > 0 && (
                      <div className="flex justify-between items-center">
                        <span className="text-text-secondary">{t("detail.ownerPlatformFeeDeducted")}</span>
                        <span className="font-semibold text-rose-600">-{formatCurrency(ownerFeeFromEscrow)}</span>
                      </div>
                    )}
                    <div className="flex justify-between items-center border-t border-emerald-200/70 pt-1.5">
                      <span className="font-bold text-emerald-800">{t(escrowReleased ? "detail.ownerNetReceived" : "detail.ownerNetReceive")}</span>
                      <span className="text-base font-bold text-emerald-800">{formatCurrency(ownerNetReceive)}</span>
                    </div>
                  </div>
                  <p className="text-caption text-emerald-700 leading-relaxed">{t(escrowReleased ? "detail.ownerSettlementReleasedNote" : "detail.ownerSettlementNote")}</p>
                  {booking.remainingAmount > 0 && !pickupCompleted && (
                    <p className="text-caption text-emerald-700 leading-relaxed">
                      {t("detail.ownerDirectRemainingHint", { amount: formatCurrency(booking.remainingAmount) })}
                    </p>
                  )}
                </div>
              )}

              {(booking.securityDepositAmount ?? 0) > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-700">{t("detail.securityTitle")}</span>
                    <span className="text-base font-bold text-amber-800">{formatCurrency(booking.securityDepositAmount)}</span>
                  </div>
                  <p className="text-caption text-amber-600 leading-relaxed">
                    {t("detail.securityNote")}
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
      <Modal isOpen={!!withdrawTarget && withdrawTarget.id === checkOutReport?.activeDispute?.id && !!checkOutReport?.activeDispute?.canWithdraw} title={t("disputes:withdraw.button")} onClose={() => { if (!withdrawing) setWithdrawTarget(null); }}>
        <p className="mb-5 text-sm text-text-secondary">{t("disputes:withdraw.hint")}</p>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" disabled={withdrawing} onClick={() => setWithdrawTarget(null)}>{t("disputes:withdraw.keep")}</Button>
          <Button variant="danger" isLoading={withdrawing} onClick={withdrawCheckoutDispute}>{t("disputes:withdraw.confirm")}</Button>
        </div>
      </Modal>
      <Modal isOpen={revisionReport !== null} title={revisionReport?.type === "CheckOut" ? t("inspection.checkoutRevisionModalTitle") : t("inspection.revisionModalTitle")} onClose={() => { if (!isRequestingRevision) setRevisionReport(null); }}>
        <div className="space-y-4">
          <p className="text-sm text-text-secondary">{revisionReport?.type === "CheckOut" ? t("inspection.checkoutRevisionModalHint") : t("inspection.revisionModalHint")}</p>
          <label className="block text-sm font-semibold" htmlFor="inspection-revision-reason">{t("inspection.revisionReasonLabel")}</label>
          <textarea id="inspection-revision-reason" value={revisionReason} onChange={event => setRevisionReason(event.target.value)} maxLength={1000} disabled={isRequestingRevision} rows={4} className="w-full rounded-lg border border-ui-border-strong p-3 text-sm" placeholder={t("inspection.revisionReasonPlaceholder")} />
          {revisionError && <Alert variant="error">{revisionError}</Alert>}
          <Button className="w-full" onClick={handleRequestRevision} disabled={!revisionReason.trim() || isConfirmingCheckIn} isLoading={isRequestingRevision}>{t("inspection.revisionSubmit")}</Button>
        </div>
      </Modal>
      <Modal
        isOpen={showOwnerCancelModal}
        onClose={() => !isProcessing && setShowOwnerCancelModal(false)}
        title={t("detail.ownerCancelTitle")}
      >
        {booking && (
          <div className="space-y-4">
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-text-secondary">
              <p className="font-semibold text-text-primary">{t("detail.ownerCancelConfirm")}</p>
              <p className="mt-1">
                {t("detail.ownerCancelModalBody", { amount: booking.depositAmount > 0 ? ` (${formatCurrency(booking.depositAmount)})` : "" })}
              </p>
            </div>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-text-secondary">
                {t("detail.cancelReasonLabel")} <span className="font-normal text-text-muted">{t("detail.optional")}</span>
              </span>
              <textarea
                value={ownerCancelReason}
                onChange={(e) => setOwnerCancelReason(e.target.value)}
                rows={3}
                maxLength={500}
                placeholder={t("detail.cancelReasonPlaceholder")}
                className="w-full rounded-md border border-ui-border-strong px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
              />
            </label>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setShowOwnerCancelModal(false)} disabled={isProcessing}>{t("detail.back")}</Button>
              <Button className="bg-red-600 hover:bg-red-700" onClick={handleOwnerCancel} isLoading={isProcessing}>
                {t("detail.confirmCancelRefund")}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    <Modal
        isOpen={showStaffCheckInModal}
        onClose={() => !isProcessing && setShowStaffCheckInModal(false)}
        title={t("detail.staffModalTitle")}
      >
        <div className="space-y-4">
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-text-secondary">
            <p className="font-semibold text-text-primary">{t("detail.staffModalQuestion")}</p>
            <p className="mt-1">
              {t("detail.staffModalBody")}
            </p>
          </div>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-text-secondary">
              {t("detail.staffReasonLabel")} <span className="text-red-500">*</span>
            </span>
            <textarea
              value={staffCheckInReason}
              onChange={(e) => setStaffCheckInReason(e.target.value)}
              rows={3}
              maxLength={500}
              placeholder={t("detail.staffReasonPlaceholder")}
              className="w-full rounded-md border border-ui-border-strong px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
            />
          </label>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setShowStaffCheckInModal(false)} disabled={isProcessing}>{t("detail.back")}</Button>
            <Button variant="warning" onClick={handleStaffConfirmCheckIn} isLoading={isProcessing} disabled={!staffCheckInReason.trim()}>
              {t("detail.staffConfirmAction")}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
