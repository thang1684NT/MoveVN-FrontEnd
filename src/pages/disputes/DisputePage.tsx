import { createPortal } from "react-dom";
import useDialogFocus from "@/hooks/useDialogFocus";
import OperationsHero from "@/components/operations/OperationsHero";
import { useOperationsScope } from "@/components/operations/operationsContext";
import { AlertTriangle, ChevronDown, ChevronLeft, ChevronRight, Eye, FileImage, FileText, Gavel, Search, Send, ShieldAlert, X } from "lucide-react";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import CheckoutDecisionSummary from "@/features/booking/components/CheckoutDecisionSummary";
import TrafficFinePanel, { validProofFiles, trafficFineStatusLabels } from "@/features/disputes/TrafficFinePanel";
import TrafficFineCreateFields, { emptyTrafficFineForm } from "@/features/disputes/TrafficFineCreateFields";
import { auditActionLabels, formatAuditDetail, formatAuditRole } from "@/features/admin/auditLogLabels";
import { useSearchParams, useLocation } from "react-router-dom";
import Button from "@/components/common/Button";
import EmptyState from "@/components/common/EmptyState";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import TableTimestamp from "@/components/common/TableTimestamp";
import { showToast } from "@/components/common/toastStore";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { getRoleFromPath } from "@/features/auth/utils/roleRedirect";
import { getMyBookings, getOwnerBookings } from "@/features/booking/bookingService";
import type { BookingResponse } from "@/features/booking/types";
import {
  acceptDisputeResolution,
  adminCloseDispute,
  adminOverrideDispute,
  addDisputeEvidence,
  confirmExternalSettlement,
  createDispute,
  escalateDispute,
  getDisputeById,
  getMyDisputes,
  getStaffDisputes,
  investigateDispute,
  requestMoreDisputeEvidence,
  resolveDispute,
  uploadDisputeEvidenceImages,
} from "@/features/disputes/disputeService";
import type { CompensationDirection, DisputeDetailResponse, DisputeListItem, DisputeListRequest, DisputeSettlementMethod, EvidenceRequestedFrom } from "@/features/disputes/types";
import { getApiErrorMessage } from "@/services/apiClient";

const PAGE_SIZE = 10;
const MAX_EVIDENCE_IMAGES = 6;
const MAX_EVIDENCE_IMAGE_SIZE = 5 * 1024 * 1024;

type EvidenceImage = {
  id: string;
  file: File;
  previewUrl: string;
};

const statusLabels: Record<string, string> = {
  Open: "Mới mở",
  Investigating: "Đang điều tra",
  Escalated: "Chuyển Admin",
  Resolved: "Đã xử lý",
};

const statusColors: Record<string, string> = {
  Open: "bg-blue-50 text-blue-700 ring-blue-100",
  Investigating: "bg-amber-50 text-amber-700 ring-amber-100",
  Escalated: "bg-violet-50 text-violet-700 ring-violet-100",
  Resolved: "bg-emerald-50 text-emerald-700 ring-emerald-100",
};

statusLabels.NeedMoreEvidence = "Chờ bổ sung";
statusColors.NeedMoreEvidence = "bg-orange-50 text-orange-700 ring-orange-100";
statusLabels.DecisionIssued = "Chờ xác nhận kết quả";
statusLabels.AwaitingExternalSettlement = "Chờ xác nhận quyết toán";
statusColors.DecisionIssued = "bg-cyan-50 text-cyan-700 ring-cyan-100";
statusColors.AwaitingExternalSettlement = "bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-100";

const compensationDirectionLabels: Record<CompensationDirection, string> = {
  CustomerPaysOwner: "Khách bồi thường cho chủ xe",
  OwnerRefundsCustomer: "Chủ xe hoàn/giảm tiền cho khách",
  NoCompensation: "Không phát sinh bồi thường",
};

const settlementMethodLabels: Record<DisputeSettlementMethod, string> = {
  ExternalOnly: "Thanh toán trực tiếp giữa hai bên",
  DepositThenExternal: "Thanh toán từ ví, phần thiếu thanh toán trực tiếp",
};

const problemLabels: Record<string, string> = {
  Damage: "Hư hại xe", Payment: "Thanh toán", LateReturn: "Trả xe muộn",
  Accident: "Tai nạn", TrafficFine: "Phạt nguội", Other: "Khác",
};

const evidenceTargetLabels: Record<EvidenceRequestedFrom, string> = {
  Customer: "Khách thuê",
  Owner: "Chủ xe",
  Both: "Cả hai bên",
};

function formatDateTime(value?: string | null) {
  if (!value) return "-";
  return new Date(value).toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function evidenceList(value?: string | null) {
  if (!value) return [];
  return value.split(/[\n,]+/).map((item) => item.trim()).filter(Boolean);
}

function formatCurrency(value?: number | null) {
  if (value == null) return "-";
  return value.toLocaleString("vi-VN") + "đ";
}

export default function DisputePage() {
  const operations = useOperationsScope();
  const [searchParams] = useSearchParams();
  const linkedDisputeId = Number(searchParams.get("disputeId"));
  useEffect(() => {
    if (Number.isSafeInteger(linkedDisputeId) && linkedDisputeId > 0) void openDetail(linkedDisputeId);
  }, [linkedDisputeId]);
  const activeRole = useAuthStore((state) => state.activeRole);
  const user = useAuthStore((state) => state.user);
  const location = useLocation();
  const role = getRoleFromPath(location.pathname) ?? activeRole ?? user?.roles[0] ?? "Customer";
  const isStaff = role === "Staff";
  const isAdmin = role === "Admin";
  const canCreate = role === "Customer" || role === "Owner";

  const [items, setItems] = useState<DisputeListItem[]>([]);
  const [bookings, setBookings] = useState<BookingResponse[]>([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [selected, setSelected] = useState<DisputeDetailResponse | null>(null);
  const detailRef = useDialogFocus(!!selected, () => setSelected(null));
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [fineStatusFilter, setFineStatusFilter] = useState("");
  const [keywordDraft, setKeywordDraft] = useState("");
  const [keyword, setKeyword] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createEvidenceImages, setCreateEvidenceImages] = useState<EvidenceImage[]>([]);
  const [evidenceFiles, setEvidenceFiles] = useState<File[]>([]);
  const [escalationReason, setEscalationReason] = useState("");
  const [paymentScope, setPaymentScope] = useState("BookingDeposit");
  const [paymentNote, setPaymentNote] = useState("");
  const [fineForm, setFineForm] = useState({ ...emptyTrafficFineForm });
  const [ownerReceiptFiles, setOwnerReceiptFiles] = useState<File[]>([]);
  const [showCreateConfirm, setShowCreateConfirm] = useState(false);
  const [showCreateFormModal, setShowCreateFormModal] = useState(false);
  const [openSections, setOpenSections] = useState<Set<string>>(new Set(["info", "actions", "settlement", "evidenceRequest", "resolution"]));

  const [createForm, setCreateForm] = useState({
    bookingId: searchParams.get("bookingId") ?? "",
    reportType: searchParams.get("reportType") ?? "Other",
    description: searchParams.get("description") ?? "",
    evidenceUrls: "",
  });
  const [actionForm, setActionForm] = useState({
    adjustCheckout: false,
    finalLateReturnFee: "",
    finalExcessMileageFee: "",
    additionalAmounts: {} as Record<string, string>,
    refundExternalPaymentsToWallet: false,
    correctedReturnAt: "",
    resolution: "",
    compensationDirection: "NoCompensation" as CompensationDirection,
    settlementMethod: "ExternalOnly" as DisputeSettlementMethod,
    compensationAmount: "",
    evidenceRequestedFrom: "Customer" as EvidenceRequestedFrom,
    evidenceRequestMessage: "",
    evidenceMessage: "",
    evidenceUrls: "",
    adminCloseReason: "",
  });

  useEffect(() => {
    if (!showCreateFormModal) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, [showCreateFormModal]);

  const title = useMemo(() => {
    if (isAdmin) return "Quản lý tranh chấp";
    if (isStaff) return "Xử lý tranh chấp";
    return "Tranh chấp của tôi";
  }, [isAdmin, isStaff]);

  function toggleSection(id: string) {
    setOpenSections((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const load = useCallback(async (nextPage: number, status: string, search: string) => {
    setIsLoading(true);
    try {
      const params: DisputeListRequest = { page: nextPage, pageSize: PAGE_SIZE };
      if (status) params.status = status;
      if (typeFilter) params.reportType = typeFilter;
      if (typeFilter === "TrafficFine" && fineStatusFilter) params.trafficFineStatus = fineStatusFilter;
      if (search) params.keyword = search;
      const result = isStaff || isAdmin ? await getStaffDisputes(params) : await getMyDisputes(params);
      setItems(result.items);
      setTotalCount(result.totalCount);
      setTotalPages(result.totalPages ?? Math.ceil(result.totalCount / PAGE_SIZE));
      setPage(result.page);
    } catch {
      setItems([]);
      setTotalCount(0);
      setTotalPages(0);
      showToast({ type: "error", title: "Lỗi", message: "Không thể tải danh sách tranh chấp." });
    } finally {
      setIsLoading(false);
    }
  }, [isAdmin, isStaff, typeFilter, fineStatusFilter]);

  useEffect(() => {
    void load(1, statusFilter, keyword);
  }, [keyword, load, statusFilter]);

  useEffect(() => {
    const bookingId = searchParams.get("bookingId");
    if (!bookingId) return;
    if (canCreate) setShowCreateFormModal(true);
    setCreateForm((prev) => ({
      ...prev,
      bookingId,
      reportType: searchParams.get("reportType") ?? prev.reportType,
      description: searchParams.get("description") ?? prev.description,
    }));
  }, [searchParams, canCreate]);

  useEffect(() => {
    if (!showCreateFormModal || !canCreate) return;
    let cancelled = false;
    setBookingsLoading(true);
    void (async () => {
      try {
        const loaded: BookingResponse[] = [];
        for (const s of createForm.reportType === "TrafficFine" ? ["Completed", "Returned", "Returning", "InProgress"] : ["Completed", "Returned", "Returning"]) {
          let fetched = 0;
          for (let bookingPage = 1; ; bookingPage++) {
            const result = await (role === "Owner" ? getOwnerBookings : getMyBookings)({ status: s, page: bookingPage, pageSize: 50 });
            loaded.push(...result.items);
            fetched += result.items.length;
            if (cancelled) return;
            if (!result.items.length || fetched >= result.totalCount) break;
          }
        }
        loaded.sort((a, b) => +new Date(b.startDate) - +new Date(a.startDate));
        setBookings(loaded);
      } catch (error) {
        if (!cancelled) showToast({ type: "error", title: "Lỗi", message: getApiErrorMessage(error, "Không thể tải booking đã hoàn tất hoặc đã trả xe.") });
      } finally { if (!cancelled) setBookingsLoading(false); }
    })();
    return () => { cancelled = true; };
  }, [showCreateFormModal, canCreate, role, createForm.reportType]);

  async function openDetail(id: number) {
    try {
      const detail = await getDisputeById(id);
      setSelected(detail);
      setEvidenceFiles([]);
      setEscalationReason("");
      setPaymentNote(detail.paymentAdjustmentNote ?? "");
      setActionForm({
        adjustCheckout: detail.reportType === "LateReturn",
        finalLateReturnFee: String(detail.inspectionReports.find(r => r.type === "CheckOut")?.lateReturnFee ?? 0),
        finalExcessMileageFee: String(detail.inspectionReports.find(r => r.type === "CheckOut")?.excessMileageFee ?? 0),
        additionalAmounts: Object.fromEntries((detail.inspectionReports.find(r => r.type === "CheckOut")?.additionalSurcharges ?? []).map(f => [String(f.termId), String(f.amount)])),
        refundExternalPaymentsToWallet: false,
        correctedReturnAt: "",
        resolution: detail.resolution ?? "",
        compensationDirection: detail.compensationDirection ?? "NoCompensation",
        settlementMethod: detail.settlementMethod ?? "ExternalOnly",
        compensationAmount: detail.finalCompensationAmount != null ? String(detail.finalCompensationAmount) : "",
        evidenceRequestedFrom: "Customer",
        evidenceRequestMessage: detail.evidenceRequestMessage ?? "",
        evidenceMessage: "",
        evidenceUrls: "",
        adminCloseReason: "",
      });
    } catch (error) {
      showToast({ type: "error", title: "Lỗi", message: getApiErrorMessage(error, "Không thể tải chi tiết tranh chấp.") });
    }
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setKeyword(keywordDraft.trim());
  }

  function goToPage(nextPage: number) {
    if (nextPage < 1 || nextPage > totalPages) return;
    void load(nextPage, statusFilter, keyword);
  }

  function handleCreateClick(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (createForm.reportType === "TrafficFine" && (!validProofFiles(createEvidenceImages.map(i => i.file))
      || !fineForm.noticeNumber.trim() || !fineForm.issuingAuthority.trim() || !fineForm.licensePlate.trim()
      || !fineForm.violationAt || !fineForm.dueAt || !Number.isSafeInteger(Number(fineForm.amount)) || Number(fineForm.amount) <= 0
      || (fineForm.paymentMode === "ReimburseOwner" && (!fineForm.ownerPaidAt || !validProofFiles(ownerReceiptFiles))))) {
      showToast({ type: "error", title: "Thông tin phạt nguội chưa đầy đủ", message: "Nhập thông tin thông báo, số tiền nguyên VND và tải ảnh thông báo. Nếu chủ xe đã ứng tiền, cần thêm ngày nộp và biên lai." });
      return;
    }
    setShowCreateConfirm(true);
  }

  async function confirmCreateDispute() {
    setShowCreateConfirm(false);
    setIsSubmitting(true);
    try {
      const uploadedUrls = createEvidenceImages.length > 0
        ? await uploadDisputeEvidenceImages(createEvidenceImages.map((image) => image.file))
        : { urls: [], tokens: [] };
      const evidenceUrls = uploadedUrls.urls.join("\n");
      const ownerReceipt = createForm.reportType === "TrafficFine" && fineForm.paymentMode === "ReimburseOwner"
        ? await uploadDisputeEvidenceImages(ownerReceiptFiles) : undefined;
      const dispute = await createDispute({
        bookingId: Number(createForm.bookingId),
        reportType: createForm.reportType,
        paymentScope: createForm.reportType === "Payment" ? paymentScope : null,
        description: createForm.description,
        evidenceUrls: evidenceUrls || null,
        evidenceUploadTokens: uploadedUrls.tokens,
        trafficFine: createForm.reportType === "TrafficFine" ? {
          noticeNumber: fineForm.noticeNumber, issuingAuthority: fineForm.issuingAuthority, licensePlate: fineForm.licensePlate,
          amount: Number(fineForm.amount), paymentMode: fineForm.paymentMode,
          violationAt: new Date(`${fineForm.violationAt}+07:00`).toISOString(),
          dueAt: new Date(`${fineForm.dueAt}T23:59:59+07:00`).toISOString(),
          ...(ownerReceipt ? { ownerPaidAt: new Date(`${fineForm.ownerPaidAt}+07:00`).toISOString(),
            ownerPaymentEvidenceUrls: ownerReceipt.urls.join("\n"), ownerPaymentEvidenceTokens: ownerReceipt.tokens } : {}),
        } : undefined,
      });
      createEvidenceImages.forEach((image) => URL.revokeObjectURL(image.previewUrl));
      setCreateEvidenceImages([]);
      setFineForm({ ...emptyTrafficFineForm }); setOwnerReceiptFiles([]);
      setCreateForm({ bookingId: "", reportType: "Other", description: "", evidenceUrls: "" });
      setShowCreateFormModal(false);
      await openDetail(dispute.id);
      showToast({ type: "success", title: "Đã tạo tranh chấp", message: "Hồ sơ đã được gửi đến staff." });
      await load(1, statusFilter, keyword);
    } catch (error) {
      showToast({ type: "error", title: "Lỗi", message: getApiErrorMessage(error, "Không thể tạo tranh chấp.") });
    } finally {
      setIsSubmitting(false);
    }
  }

  function selectCreateEvidenceImages(files: FileList | null) {
    if (!files) return;

    const selectedFiles = Array.from(files);
    if (selectedFiles.length > MAX_EVIDENCE_IMAGES - createEvidenceImages.length) {
      showToast({ type: "error", title: "Quá nhiều ảnh", message: `Chỉ được chọn tối đa ${MAX_EVIDENCE_IMAGES} ảnh bằng chứng.` });
      return;
    }

    const invalidFile = selectedFiles.find((file) =>
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > MAX_EVIDENCE_IMAGE_SIZE,
    );
    if (invalidFile) {
      showToast({ type: "error", title: "Ảnh không hợp lệ", message: "Chỉ nhận JPG, PNG, WebP và mỗi ảnh phải dưới 5MB." });
      return;
    }

    setCreateEvidenceImages((current) => [
      ...current,
      ...selectedFiles.map((file) => ({
        id: `${file.name}-${file.size}-${file.lastModified}-${crypto.randomUUID()}`,
        file,
        previewUrl: URL.createObjectURL(file),
      })),
    ]);
  }

  function removeCreateEvidenceImage(id: string) {
    setCreateEvidenceImages((current) => {
      const removed = current.find((image) => image.id === id);
      if (removed) URL.revokeObjectURL(removed.previewUrl);
      return current.filter((image) => image.id !== id);
    });
  }

  async function runAction(action: "investigate" | "resolve" | "escalate" | "override") {
    if (!selected) return;
    if ((action === "resolve" || action === "override") && actionForm.adjustCheckout
      && (!actionForm.finalLateReturnFee.trim() || !Number.isInteger(Number(actionForm.finalLateReturnFee)) || Number(actionForm.finalLateReturnFee) < 0)) {
      showToast({ type: "error", title: "Phụ phí chưa hợp lệ", message: "Nhập số nguyên VND không âm; nhập 0 để miễn phạt." });
      return;
    }
    if ((action === "resolve" || action === "override") && actionForm.adjustCheckout
      && [actionForm.finalExcessMileageFee, ...Object.values(actionForm.additionalAmounts)].some(value => !value.trim() || !Number.isSafeInteger(Number(value)) || Number(value) < 0)) {
      showToast({ type: "error", title: "Phụ phí chưa hợp lệ", message: "Nhập số nguyên VND không âm cho từng khoản phụ thu." });
      return;
    }
    setIsSubmitting(true);
    try {
      const payload = {
        checkoutAdjustment: actionForm.adjustCheckout && action !== "escalate" ? {
          expectedVersion: selected.inspectionReports.find(r => r.type === "CheckOut")?.version ?? 1,
          finalLateReturnFee: Number(actionForm.finalLateReturnFee),
          finalExcessMileageFee: Number(actionForm.finalExcessMileageFee),
          additionalSurchargeAdjustments: Object.entries(actionForm.additionalAmounts).map(([termId, amount]) => ({ termId: Number(termId), finalAmount: Number(amount) })),
          refundExternalPaymentsToWallet: actionForm.refundExternalPaymentsToWallet,
          actualReturnAt: actionForm.correctedReturnAt ? new Date(actionForm.correctedReturnAt).toISOString() : undefined,
        } : undefined,
        resolution: action === "escalate" && canCreate ? escalationReason : actionForm.resolution,
        paymentAdjustmentNote: selected.reportType === "Payment" ? paymentNote : null,
        compensationDirection: actionForm.adjustCheckout || ["Payment", "Accident", "TrafficFine"].includes(selected.reportType) ? "NoCompensation" as const : actionForm.compensationDirection,
        settlementMethod: ["Payment", "Accident", "TrafficFine"].includes(selected.reportType) || actionForm.compensationDirection === "NoCompensation" ? "ExternalOnly" : actionForm.settlementMethod,
        compensationAmount: actionForm.adjustCheckout || ["Payment", "Accident", "TrafficFine"].includes(selected.reportType) || actionForm.compensationDirection === "NoCompensation" ? null : actionForm.compensationAmount ? Number(actionForm.compensationAmount) : null,
        updatedAt: selected.updatedAt,
      };
      const updated =
        action === "investigate" ? await investigateDispute(selected.id)
        : action === "resolve" ? await resolveDispute(selected.id, payload)
        : action === "escalate" ? await escalateDispute(selected.id, payload)
        : await adminOverrideDispute(selected.id, payload);

      setSelected(updated);
      showToast({ type: "success", title: "Đã cập nhật", message: "Trạng thái tranh chấp đã được cập nhật." });
      await load(page, statusFilter, keyword);
    } catch (error) {
      showToast({ type: "error", title: "Lỗi", message: getApiErrorMessage(error, "Không thể cập nhật tranh chấp.") });
      await openDetail(selected.id);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function requestEvidence() {
    if (!selected || !actionForm.evidenceRequestMessage.trim()) return;
    setIsSubmitting(true);
    try {
      const updated = await requestMoreDisputeEvidence(selected.id, {
        requestedFrom: actionForm.evidenceRequestedFrom,
        message: actionForm.evidenceRequestMessage.trim(),
        updatedAt: selected.updatedAt,
      });
      setSelected(updated);
      showToast({ type: "success", title: "Đã yêu cầu", message: "Yêu cầu bổ sung bằng chứng đã được gửi." });
      await load(page, statusFilter, keyword);
    } catch (error) {
      showToast({ type: "error", title: "Lỗi", message: getApiErrorMessage(error, "Không thể yêu cầu bổ sung bằng chứng.") });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function submitEvidence() {
    if (!selected || (!actionForm.evidenceMessage.trim() && !evidenceFiles.length)) return;
    setIsSubmitting(true);
    try {
      const uploadedUrls = evidenceFiles.length ? await uploadDisputeEvidenceImages(evidenceFiles) : { urls: [], tokens: [] };
      const updated = await addDisputeEvidence(selected.id, {
        message: actionForm.evidenceMessage.trim(),
        evidenceUrls: uploadedUrls.urls.join("\n") || null,
        evidenceUploadTokens: uploadedUrls.tokens,
        updatedAt: selected.updatedAt,
      });
      setSelected(updated);
      setEvidenceFiles([]);
      setActionForm((prev) => ({ ...prev, evidenceMessage: "", evidenceUrls: "" }));
      showToast({ type: "success", title: "Đã bổ sung", message: "Bằng chứng đã được gửi lại cho staff." });
      await load(page, statusFilter, keyword);
    } catch (error) {
      showToast({ type: "error", title: "Lỗi", message: getApiErrorMessage(error, "Không thể bổ sung bằng chứng.") });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function confirmExternal() {
    if (!selected) return;
    setIsSubmitting(true);
    try {
      const updated = await confirmExternalSettlement(selected.id, selected.updatedAt);
      setSelected(updated);
      await load(page, statusFilter, keyword);
      showToast({
        type: "success",
        title: "Đã xác nhận",
        message: "Đã ghi nhận xác nhận quyết toán trực tiếp của bạn.",
      });
    } catch (error) {
      showToast({ type: "error", title: "Lỗi", message: getApiErrorMessage(error, "Không thể xác nhận thanh toán.") });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function forceClose() {
    if (!selected || !actionForm.adminCloseReason.trim()) return;
    setIsSubmitting(true);
    try {
      const updated = await adminCloseDispute(selected.id, actionForm.adminCloseReason.trim(), selected.updatedAt);
      setSelected(updated);
      await load(page, statusFilter, keyword);
      showToast({ type: "success", title: "Đã đóng", message: "Admin đã đóng hồ sơ kèm lý do." });
    } catch (error) {
      showToast({ type: "error", title: "Lỗi", message: getApiErrorMessage(error, "Không thể đóng hồ sơ.") });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function acceptResult() {
    if (!selected) return;
    setIsSubmitting(true);
    try {
      setSelected(await acceptDisputeResolution(selected.id, selected.updatedAt));
      await load(page, statusFilter, keyword);
    } catch (error) {
      showToast({ type: "error", title: "Lỗi", message: getApiErrorMessage(error, "Không thể xác nhận kết quả.") });
    } finally { setIsSubmitting(false); }
  }

  const partyRole = selected?.customerId === user?.userId ? "Customer" : selected?.ownerId === user?.userId ? "Owner" : null;
  const restrictedCompensation = !!selected && ["Payment", "Accident", "TrafficFine"].includes(selected.reportType);
  const canHandle = !!selected && selected.reportType !== "TrafficFine" && selected.status !== "Resolved" && (isAdmin || (isStaff && !selected.adminManaged && selected.status !== "Escalated"));
  const requestedParty = partyRole && (selected?.evidenceRequestedFrom === "Both" || selected?.evidenceRequestedFrom === partyRole);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-0 sm:px-6" style={{ contain: "inline-size" }}>
      <OperationsHero><section className={operations ? "ops-hero-content flex flex-wrap items-start justify-between gap-4" : "flex flex-col gap-4 border-b border-ui-border pb-5 sm:flex-row sm:items-center sm:justify-between"}>
        <div>
          <h1 className="mt-1 max-w-full truncate text-3xl font-bold text-primary">{title}</h1>
          <p className="mt-1 max-w-2xl text-sm text-text-secondary">
            MoveVN hỗ trợ đối chiếu bằng chứng. Hai bên tự thỏa thuận và thanh toán trực tiếp ngoài nền tảng.
          </p>
        </div>
        {canCreate && (
          <Button variant="primary" size="md" onClick={() => setShowCreateFormModal(true)} className="sm:self-center shrink-0">
            <ShieldAlert className="h-4 w-4" /> Tạo tranh chấp
          </Button>
        )}
      </section></OperationsHero>

      <div className="space-y-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setPage(1);
              }}
              className="h-9 rounded-md border border-ui-border-strong bg-surface-card px-3 text-sm text-text-secondary"
            >
              <option value="">Tất cả trạng thái</option>
              {Object.entries(statusLabels).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
            <span className="text-sm text-text-muted">{totalCount} tranh chấp</span>
            <select aria-label="Lọc loại vấn đề" value={typeFilter} onChange={e => { setTypeFilter(e.target.value); setFineStatusFilter(""); }} className="h-9 rounded-md border px-3 text-sm">
              <option value="">Tất cả loại vấn đề</option>{Object.entries(problemLabels).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
            </select>
            {typeFilter === "TrafficFine" && <select aria-label="Lọc trạng thái phạt nguội" value={fineStatusFilter} onChange={e => setFineStatusFilter(e.target.value)} className="h-9 rounded-md border px-3 text-sm">
              <option value="">Tất cả hồ sơ phạt nguội</option>{Object.entries(trafficFineStatusLabels).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
            </select>}
          </div>

          <form onSubmit={submitSearch} className="flex w-full gap-2 lg:w-auto">
            <div className="relative min-w-0 flex-1 lg:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
              <input
                value={keywordDraft}
                onChange={(event) => setKeywordDraft(event.target.value)}
                placeholder="Tìm booking, khách, chủ xe"
                className="h-9 w-full rounded-md border border-ui-border-strong bg-surface-card pl-9 pr-3 text-sm text-text-secondary outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
              />
            </div>
            <Button type="submit" size="sm" variant="secondary">
              <Search className="h-4 w-4" /> Tìm
            </Button>
          </form>
        </div>

        {isLoading ? (
          <LoadingSpinner />
        ) : items.length === 0 ? (
          <EmptyState title="Chưa có tranh chấp" description="Các hồ sơ phù hợp bộ lọc sẽ xuất hiện tại đây." />
        ) : (
          <div className="relative overflow-x-auto rounded-md border border-ui-border bg-surface-card">
            <table className="w-full min-w-[1040px] table-fixed text-left text-sm">
              <colgroup>
                <col className="w-[17%]" />
                <col className="w-[14%]" />
                <col className="w-[28%]" />
                <col className="w-[13%]" />
                <col className="w-[14%]" />
                <col className="w-[10%]" />
                <col className="w-[4%]" />
              </colgroup>
              <thead className="border-b border-ui-border bg-gradient-to-r from-brand-50 via-white to-sky-50 text-caption font-bold uppercase tracking-[0.08em] text-text-secondary">
                <tr>
                  <th className="whitespace-nowrap px-3 py-3">Mã đặt xe</th>
                  <th className="whitespace-nowrap px-3 py-3">Người mở</th>
                  <th className="whitespace-nowrap px-3 py-3">Nội dung</th>
                  <th className="whitespace-nowrap px-3 py-3">Ngày, giờ tạo</th>
                  <th className="whitespace-nowrap px-3 py-3">Trạng thái</th>
                  <th className="whitespace-nowrap px-3 py-3">Nhân viên</th>
                  <th className="whitespace-nowrap px-3 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-ui-border">
                {items.map((item) => (
                  <tr key={item.id} className="transition-colors hover:bg-surface-base">
                    <td className="px-3 py-3 align-top">
                      <p className="truncate font-medium text-text-primary">{item.bookingCode}</p>
                      <p className="truncate text-xs text-text-muted">#{item.id}</p>
                    </td>
                    <td className="px-3 py-3 align-top text-text-secondary">
                      <p className="line-clamp-2">{item.openedByName}</p>
                    </td>
                    <td className="px-3 py-3 align-top">
                      <p className="font-medium">{problemLabels[item.reportType] ?? item.reportType}</p>
                      <p className="line-clamp-2 text-text-secondary">{item.description}</p>
                      {item.trafficFineAmount != null && <p className="mt-1 text-xs text-text-muted">{formatCurrency(item.trafficFineAmount)} · Hạn {formatDateTime(item.trafficFineDueAt)}</p>}
                    </td>
                    <td className="px-3 py-3 align-top">
                      <TableTimestamp value={item.createdAt} />
                    </td>
                    <td className="px-3 py-3 align-top">
                      <span className={`inline-flex max-w-full whitespace-normal rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${statusColors[item.status] ?? "bg-surface-base text-text-secondary ring-slate-200"}`}>
                        {item.trafficFineStatus ? trafficFineStatusLabels[item.trafficFineStatus] ?? item.trafficFineStatus : statusLabels[item.status] ?? item.status}
                      </span>
                    </td>
                    <td className="px-3 py-3 align-top text-text-secondary">
                      <p className="line-clamp-2">{item.assignedStaffName ?? "Chưa nhận"}</p>
                    </td>
                    <td className="px-3 py-3 align-top">
                      <Button variant="ghost" size="sm" className="px-2" onClick={() => void openDetail(item.id)}>
                        <Eye className="h-4 w-4" />
                        <span className="sr-only">Chi tiết</span>
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2">
            <button type="button" onClick={() => goToPage(page - 1)} disabled={page <= 1} className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-ui-border-strong text-text-secondary transition-colors hover:bg-surface-base disabled:opacity-40">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-24 text-center text-sm font-medium text-text-secondary">{page}/{totalPages}</span>
            <button type="button" onClick={() => goToPage(page + 1)} disabled={page >= totalPages} className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-ui-border-strong text-text-secondary transition-colors hover:bg-surface-base disabled:opacity-40">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* Right Drawer for Dispute Details */}
      {selected && (
        createPortal(<div ref={detailRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Chi tiết tranh chấp" className="fixed left-0 top-0 z-[100] h-dvh w-dvw overflow-hidden">
          {/* Overlay */}
          <div
            className="absolute inset-0 bg-slate-900/40 transition-opacity"
            onClick={() => setSelected(null)}
          />

          <div className="absolute inset-y-0 right-0 flex w-full max-w-2xl">
            <div className="w-full min-w-0 max-w-2xl bg-surface-card shadow-2xl flex min-h-0 flex-col h-full">
              {/* Header */}
              <div className="flex shrink-0 items-center justify-between border-b border-ui-border bg-surface-base px-6 py-4">
                <div className="flex items-center gap-3">
                  <FileText className="h-5 w-5 text-brand-700" />
                  <h2 className="text-lg font-bold text-text-primary">Chi tiết tranh chấp</h2>
                </div>
                <button
                  type="button"
                  aria-label="Đóng chi tiết"
                  onClick={() => setSelected(null)}
                  className="rounded-md p-1.5 text-text-muted hover:bg-surface-subtle hover:text-text-secondary transition"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Scrollable Content */}
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-4">
                {selected.adminManaged && <p className="text-sm font-medium text-rose-700">Do Admin xử lý</p>}
                <p className="text-sm font-medium">{problemLabels[selected.reportType] ?? selected.reportType}</p>
                <div className="space-y-2">
                  {/* --- Thông tin cơ bản --- */}
                  <div className="overflow-hidden rounded-md border border-ui-border bg-surface-card">
                    <button type="button" onClick={() => toggleSection("info")} className="flex w-full flex-wrap items-center justify-between gap-2 bg-surface-base px-4 py-3 text-left transition hover:bg-surface-subtle">
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-bold text-text-primary">{selected.bookingCode}</span>
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${statusColors[selected.status] ?? ""}`}>
                          {statusLabels[selected.status] ?? selected.status}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-xs text-text-muted">#{selected.id} · {formatDateTime(selected.createdAt)}</span>
                        <ChevronDown className={`h-4 w-4 text-text-muted transition-transform duration-200 ${openSections.has("info") ? "rotate-180" : ""}`} />
                      </div>
                    </button>
                    {openSections.has("info") && (
                      <div className="border-t border-ui-border p-5 space-y-4">
                        <div className="grid gap-4 sm:grid-cols-2">
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-text-muted">Khách hàng</p>
                            <p className="mt-1 text-sm font-medium text-text-primary">{selected.customerName}</p>
                          </div>
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-text-muted">Chủ xe</p>
                            <p className="mt-1 text-sm font-medium text-text-primary">{selected.ownerName}</p>
                          </div>
                        </div>
                        <div className="border-t border-ui-border pt-3">
                          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-text-muted">Mô tả</p>
                          <p className="mt-1 whitespace-pre-line text-sm text-text-secondary">{selected.description}</p>
                        </div>
                      </div>
                    )}
                  </div>

            {/* --- Bằng chứng ban đầu --- */}
            {evidenceList(selected.evidenceUrls).length > 0 && (
              <div className="overflow-hidden rounded-md border border-ui-border bg-surface-card">
                <button type="button" onClick={() => toggleSection("evidence")} className="flex w-full items-center justify-between bg-gradient-to-r from-slate-50 to-slate-100/50 px-5 py-3 text-left transition hover:bg-surface-subtle">
                  <h3 className="text-sm font-bold text-text-primary">Bằng chứng ban đầu</h3>
                  <ChevronDown className={`h-4 w-4 text-text-muted transition-transform duration-200 ${openSections.has("evidence") ? "rotate-180" : ""}`} />
                </button>
                {openSections.has("evidence") && (
                  <div className="border-t border-ui-border p-5">
                    <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                      {evidenceList(selected.evidenceUrls).map((url) => (
                        <a key={url} href={url} target="_blank" rel="noreferrer" className="group block overflow-hidden rounded-lg border border-ui-border">
                          <img src={url} alt="Evidence" className="h-28 w-full object-cover transition group-hover:scale-105" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* --- Biên bản giao/nhận xe --- */}
            <section className="border-t border-ui-border py-4">
              <h3 className="flex items-center gap-2 text-sm font-semibold"><FileText className="h-4 w-4" /> Hợp đồng điện tử</h3>
              <p className="mt-2 text-sm text-text-muted">Chưa có hợp đồng đính kèm.</p>
            </section>
            {selected.inspectionReports.length > 0 && (
              <div className="overflow-hidden rounded-md border border-ui-border bg-surface-card">
                <button type="button" onClick={() => toggleSection("reports")} className="flex w-full items-center justify-between bg-gradient-to-r from-slate-50 to-slate-100/50 px-5 py-3 text-left transition hover:bg-surface-subtle">
                  <h3 className="text-sm font-bold text-text-primary">Biên bản giao/nhận xe</h3>
                  <ChevronDown className={`h-4 w-4 text-text-muted transition-transform duration-200 ${openSections.has("reports") ? "rotate-180" : ""}`} />
                </button>
                {openSections.has("reports") && (
                  <div className="border-t border-ui-border p-5 space-y-4">
                    {selected.inspectionReports.map((report) => (
                      <div key={report.id} className="rounded-lg border border-ui-border bg-surface-base/60 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-semibold text-text-primary">{report.type === "CheckIn" ? "Trước khi giao xe" : "Sau khi nhận/trả xe"}</p>
                          <span className="rounded-full bg-surface-card px-2.5 py-0.5 text-xs font-medium text-text-secondary ring-1 ring-slate-200">
                            {report.type === "CheckIn" ? "Check-in" : "Check-out"}
                          </span>
                        </div>
                        <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                          <p><span className="font-semibold text-text-secondary">Km:</span> {report.odometerKm ?? "-"}</p>
                          <p><span className="font-semibold text-text-secondary">Nhiên liệu:</span> {report.fuelLevel || "-"}</p>
                          <p><span className="font-semibold text-text-secondary">Tình trạng:</span> {report.damageNoted ? "Có ghi nhận hư hỏng" : "Không ghi nhận hư hỏng"}</p>
                          <p><span className="font-semibold text-text-secondary">Ngày lập:</span> {formatDateTime(report.createdAt)}</p>
                          {report.actualReturnAt && <p><span className="font-semibold text-text-secondary">Giờ bàn giao thực tế:</span> {formatDateTime(report.actualReturnAt)}</p>}
                        </div>
                        {report.type === "CheckOut" && <div className="mt-3 space-y-1 text-sm">
                          <p>Trả trễ: {formatCurrency(report.lateReturnFee ?? 0)} · Vượt km: {formatCurrency(report.excessMileageFee ?? 0)}</p>
                          {(report.additionalSurcharges ?? []).map(fee => <p key={fee.termId}>{fee.name}: {formatCurrency(fee.amount)} · {fee.note}</p>)}
                          <p>Chờ đồng ý: {formatCurrency(report.pendingSurchargeAmount ?? 0)} · Đã trả: {formatCurrency(report.paidSurchargeAmount ?? 0)} · Còn thiếu: {formatCurrency(report.outstandingSurchargeAmount ?? 0)}</p>
                          <p>{report.isCustomerConfirmed ? "Khách đã xác nhận biên bản" : "Khách chưa xác nhận biên bản"}</p>
                        </div>}
                        {report.damageDescription && <p className="mt-2 whitespace-pre-line text-sm text-text-secondary">{report.damageDescription}</p>}
                        {report.images.length > 0 && (
                          <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
                            {report.images.map((image) => (
                              <a key={image.id} href={image.imageUrl} target="_blank" rel="noreferrer" className="overflow-hidden rounded-md border border-ui-border bg-surface-card">
                                <img src={image.imageUrl} alt={report.type} className="h-24 w-full object-cover" />
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {selected.reportType === "TrafficFine" && <TrafficFinePanel key={selected.id} dispute={selected} userId={user?.userId} role={role} onChange={detail => { setSelected(detail); void load(page, statusFilter, keyword); }} />}
            {/* --- Phán quyết --- */}
            {selected.resolution && (
              <div className="overflow-hidden rounded-md border border-emerald-200 bg-surface-card">
                <button type="button" onClick={() => toggleSection("resolution")} className="flex w-full items-center justify-between bg-gradient-to-r from-emerald-50 to-emerald-100/50 px-5 py-3 text-left transition hover:bg-emerald-100/50">
                  <h3 className="text-sm font-bold text-emerald-900">Kết quả xử lý</h3>
                  <ChevronDown className={`h-4 w-4 text-emerald-400 transition-transform duration-200 ${openSections.has("resolution") ? "rotate-180" : ""}`} />
                </button>
                {openSections.has("resolution") && (
                  <div className="border-t border-emerald-100 p-5 space-y-2 text-sm">
                    <p className="whitespace-pre-line text-text-secondary">{selected.resolution}</p>
                    <CheckoutDecisionSummary json={selected.checkoutAdjustmentJson} appliedAt={selected.checkoutAdjustmentAppliedAt} />
                    {selected.reportType === "Payment" ? (
                      <p className="whitespace-pre-line text-text-secondary">Ghi chú đề xuất điều chỉnh thanh toán: {selected.paymentAdjustmentNote}</p>
                    ) : selected.reportType === "TrafficFine" ? (
                      <p>Trạng thái thanh toán được theo dõi trong hồ sơ phạt nguội và lịch sử chứng từ.</p>
                    ) : restrictedCompensation ? (
                      <p>Không phát sinh bồi thường qua nền tảng. Hồ sơ được chuyển cho bên có thẩm quyền.</p>
                    ) : (
                      <><p>{compensationDirectionLabels[selected.compensationDirection]}</p>
                      <p className="font-semibold">Số tiền bồi thường tham khảo: {formatCurrency(selected.finalCompensationAmount)}</p>
                      <p>{settlementMethodLabels[selected.settlementMethod]}</p><p>{selected.platformSettlementCompletedAt ? "Đã thanh toán qua ví" : "Dự kiến thanh toán qua ví"}: {formatCurrency(selected.platformSettledAmount)}</p><p>Quyết toán trực tiếp: {formatCurrency(selected.externalSettlementAmount)}</p></>
                    )}
                  </div>
                )}
              </div>
            )}

            {selected.followUpDueAt && <p className={selected.followUpOverdue ? "rounded bg-amber-50 p-3 text-sm text-amber-800" : "text-sm text-text-secondary"}>Hạn phản hồi/theo dõi: {formatDateTime(selected.followUpDueAt)}{selected.followUpOverdue ? " · Quá hạn, cần Admin theo dõi. Không tự chấp nhận hoặc ghi đã thanh toán." : ""}</p>}
            {/* --- Phản hồi bằng chứng --- */}
            {selected.evidenceSubmissions.length > 0 && (
              <div className="overflow-hidden rounded-md border border-ui-border bg-surface-card">
                <button type="button" onClick={() => toggleSection("submissions")} className="flex w-full items-center justify-between bg-gradient-to-r from-slate-50 to-slate-100/50 px-5 py-3 text-left transition hover:bg-surface-subtle">
                  <h3 className="text-sm font-bold text-text-primary">Phản hồi bằng chứng</h3>
                  <ChevronDown className={`h-4 w-4 text-text-muted transition-transform duration-200 ${openSections.has("submissions") ? "rotate-180" : ""}`} />
                </button>
                {openSections.has("submissions") && (
                  <div className="border-t border-ui-border p-5 space-y-3">
                    {selected.evidenceSubmissions.map((submission) => (
                      <div key={submission.id} className="rounded-lg bg-surface-base p-3 text-sm">
                        <div className="flex items-center justify-between">
                          <p className="font-semibold text-text-primary">{submission.submittedByName}</p>
                          <span className="text-xs text-text-muted">{submission.submittedRole}</span>
                        </div>
                        <p className="mt-1 whitespace-pre-line text-text-secondary">{submission.message}</p>
                        <div className="mt-2 grid grid-cols-3 gap-2">
                          {evidenceList(submission.evidenceUrls).map(url => <a key={url} href={url} target="_blank" rel="noreferrer"><img src={url} alt="Bằng chứng bổ sung" className="aspect-square w-full rounded-md object-cover" /></a>)}
                        </div>
                        <p className="mt-1 text-xs text-text-muted">{formatDateTime(submission.createdAt)}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* --- Thao tác xử lý (Staff/Admin) --- */}
            {canHandle && (isAdmin || ["Open", "Investigating", "NeedMoreEvidence", "DecisionIssued"].includes(selected.status)) && (
              <div className="overflow-hidden rounded-md border border-amber-200 bg-surface-card">
                <button type="button" onClick={() => toggleSection("actions")} className="flex w-full items-center justify-between bg-gradient-to-r from-amber-50 to-amber-100/50 px-5 py-3 text-left transition hover:bg-amber-100/50">
                  <h3 className="text-sm font-bold text-amber-900">Thao tác xử lý</h3>
                  <ChevronDown className={`h-4 w-4 text-amber-400 transition-transform duration-200 ${openSections.has("actions") ? "rotate-180" : ""}`} />
                </button>
                {openSections.has("actions") && (
                  <div className="border-t border-amber-100 p-5 space-y-4">
                  <label className="block text-sm font-medium text-text-secondary">
                    Ghi chú / kết quả xử lý
                    <textarea
                      rows={4}
                      value={actionForm.resolution}
                      onChange={(event) => setActionForm((prev) => ({ ...prev, resolution: event.target.value }))}
                      className="mt-1 w-full resize-y rounded-md border border-ui-border-strong px-3 py-2 text-sm text-text-secondary outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                    />
                  </label>
                  {selected.inspectionReports.some(r => r.type === "CheckOut") && <div className="space-y-3 rounded-md border border-blue-200 bg-blue-50 p-3">
                    <label className="flex items-center gap-2"><input type="checkbox" checked={actionForm.adjustCheckout} disabled={selected.reportType === "LateReturn"} onChange={e => setActionForm(prev => ({ ...prev, adjustCheckout: e.target.checked, compensationDirection: "NoCompensation", compensationAmount: "" }))} /> Điều chỉnh phụ phí checkout theo quyết định</label>
                    {actionForm.adjustCheckout && <>
                      <label className="block">Phụ phí trả trễ cuối cùng (0đ để miễn phạt)<input aria-label="Phụ phí trả trễ cuối cùng" type="number" min="0" step="1" value={actionForm.finalLateReturnFee} onChange={e => setActionForm(prev => ({ ...prev, finalLateReturnFee: e.target.value }))} className="mt-1 w-full rounded border p-2" /></label>
                      <label className="block">Phụ phí vượt km cuối cùng<input aria-label="Phụ phí vượt km cuối cùng" type="number" min="0" step="1" value={actionForm.finalExcessMileageFee} onChange={e => setActionForm(prev => ({ ...prev, finalExcessMileageFee: e.target.value }))} className="mt-1 w-full rounded border p-2" /></label>
                      {(selected.inspectionReports.find(r => r.type === "CheckOut")?.additionalSurcharges ?? []).map(fee => <label key={fee.termId} className="block">{fee.name} · Số tiền cuối cùng<input aria-label={fee.name + " · Số tiền cuối cùng"} type="number" min="0" step="1" value={actionForm.additionalAmounts[String(fee.termId)] ?? String(fee.amount)} onChange={e => setActionForm(prev => ({ ...prev, additionalAmounts: { ...prev.additionalAmounts, [String(fee.termId)]: e.target.value } }))} className="mt-1 w-full rounded border p-2" /></label>)}
                      <label className="flex items-start gap-2"><input type="checkbox" checked={actionForm.refundExternalPaymentsToWallet} onChange={e => setActionForm(prev => ({ ...prev, refundExternalPaymentsToWallet: e.target.checked }))} />Nếu khoản phí đã được chủ xe xác nhận nhận trực tiếp, hoàn chênh lệch từ ví chủ xe vào ví khách. Chỉ ghi nhận hoàn khi ví đủ tiền.</label>
                      <label className="block">Sửa giờ bàn giao nếu biên bản sai (không bắt buộc)<input type="datetime-local" value={actionForm.correctedReturnAt} onChange={e => setActionForm(prev => ({ ...prev, correctedReturnAt: e.target.value }))} className="mt-1 w-full rounded border p-2" /></label>
                      <p className="text-xs">Chỉ áp dụng khi quyết định có hiệu lực. Phí mới thay phí cũ; phần đã thu vượt mức mới được hoàn vào ví khách. Không nhập lại khoản chênh lệch này thành bồi thường.</p>
                    </>}
                  </div>}
                  {actionForm.compensationDirection !== "NoCompensation" && (
                    <p className="text-sm text-text-secondary">
                      {actionForm.settlementMethod === "DepositThenExternal"
                        ? "Phần bồi thường được chuyển từ ví bên phải trả; phần thiếu tiếp tục xử lý bên ngoài."
                        : "Hai bên tự thanh toán bên ngoài hệ thống."}
                    </p>
                  )}
                  {selected.reportType === "Payment" && <label className="block text-sm font-medium">Ghi chú đề xuất điều chỉnh thanh toán<textarea aria-label="Ghi chú đề xuất điều chỉnh thanh toán" rows={3} value={paymentNote} onChange={event => setPaymentNote(event.target.value)} className="mt-1 w-full rounded-md border border-ui-border-strong p-2" /></label>}
                  {restrictedCompensation && selected.reportType !== "Payment" && <p className="text-sm">Không phát sinh bồi thường qua nền tảng.</p>}
                  <div className="grid gap-3 sm:grid-cols-3">
                    <label className="block text-sm font-medium text-text-secondary">
                      Hướng bồi thường
                      <select
                        aria-label="Hướng bồi thường"
                        disabled={restrictedCompensation || actionForm.adjustCheckout}
                        value={restrictedCompensation ? "NoCompensation" : actionForm.compensationDirection}
                        onChange={(event) => setActionForm((prev) => ({ ...prev, compensationDirection: event.target.value as CompensationDirection, settlementMethod: event.target.value === "NoCompensation" ? "ExternalOnly" : prev.settlementMethod, compensationAmount: event.target.value === "NoCompensation" ? "" : prev.compensationAmount }))}
                        className="mt-1 h-10 w-full rounded-md border border-ui-border-strong bg-surface-card px-3 text-sm text-text-secondary outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                      >
                        {Object.entries(compensationDirectionLabels).map(([value, label]) => (
                          <option key={value} value={value}>{label}</option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-sm font-medium text-text-secondary">
                      Phương thức thanh toán
                      <select
                        aria-label="Phương thức thanh toán"
                        disabled={restrictedCompensation || actionForm.adjustCheckout || actionForm.compensationDirection === "NoCompensation"}
                        value={actionForm.settlementMethod}
                        onChange={(event) => setActionForm((prev) => ({ ...prev, settlementMethod: event.target.value as DisputeSettlementMethod }))}
                        className="mt-1 h-10 w-full rounded-md border border-ui-border-strong bg-surface-card px-3 text-sm text-text-secondary outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                      >
                        {Object.entries(settlementMethodLabels).map(([value, label]) => (
                          <option key={value} value={value}>{label}</option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-sm font-medium text-text-secondary">
                      Số tiền bồi thường tham khảo
                      <input
                        aria-label="Số tiền bồi thường tham khảo"
                        type="number"
                        min="0"
                        disabled={restrictedCompensation || actionForm.compensationDirection === "NoCompensation"}
                        value={restrictedCompensation ? "" : actionForm.compensationAmount}
                        onChange={(event) => setActionForm((prev) => ({ ...prev, compensationAmount: event.target.value }))}
                        className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm text-text-secondary outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                      />
                    </label>
                  </div>
                  {(isAdmin || selected.status !== "DecisionIssued") && <div className="space-y-2 border-t border-ui-border py-3">
                    <p className="text-sm font-semibold text-text-primary">Yêu cầu bổ sung bằng chứng</p>
                    <select
                      value={actionForm.evidenceRequestedFrom}
                      onChange={(event) => setActionForm((prev) => ({ ...prev, evidenceRequestedFrom: event.target.value as EvidenceRequestedFrom }))}
                      className="h-9 w-full rounded-md border border-ui-border-strong bg-surface-card px-3 text-sm"
                    >
                      {Object.entries(evidenceTargetLabels).map(([value, label]) => (
                        <option key={value} value={value}>{label}</option>
                      ))}
                    </select>
                    <textarea
                      rows={2}
                      value={actionForm.evidenceRequestMessage}
                      onChange={(event) => setActionForm((prev) => ({ ...prev, evidenceRequestMessage: event.target.value }))}
                      placeholder="Cần bổ sung ảnh, hóa đơn hoặc giải trình..."
                      className="w-full resize-y rounded-md border border-ui-border-strong px-3 py-2 text-sm"
                    />
                    <Button type="button" variant="secondary" size="sm" onClick={() => void requestEvidence()} isLoading={isSubmitting} disabled={!actionForm.evidenceRequestMessage.trim()}>
                      Yêu cầu bổ sung
                    </Button>
                  </div>}
                  <div className="flex flex-wrap gap-2">
                    {["Open", "Investigating"].includes(selected.status) && (
                      <Button type="button" variant="secondary" size="sm" onClick={() => void runAction("investigate")} isLoading={isSubmitting}>
                        <AlertTriangle className="h-4 w-4" /> Điều tra
                      </Button>
                    )}
                    {isStaff && ["Investigating", "NeedMoreEvidence"].includes(selected.status) && (
                      <Button type="button" size="sm" onClick={() => void runAction("resolve")} isLoading={isSubmitting} disabled={!actionForm.resolution.trim()}>
                        <Gavel className="h-4 w-4" /> Ghi nhận kết quả xử lý
                      </Button>
                    )}
                    {isStaff && ["Open", "Investigating", "NeedMoreEvidence", "DecisionIssued"].includes(selected.status) && (
                      <Button type="button" variant="secondary" size="sm" onClick={() => void runAction("escalate")} isLoading={isSubmitting}>
                        Chuyển Admin
                      </Button>
                    )}
                    {isAdmin && (
                      <Button type="button" variant="secondary" size="sm" onClick={() => void runAction("override")} isLoading={isSubmitting} disabled={!actionForm.resolution.trim()}>
                        Ghi nhận kết quả (Admin)
                      </Button>
                    )}
                  </div>
                  </div>
                )}
              </div>
            )}

            {canCreate && partyRole && !selected.adminManaged && ["Open", "Investigating", "NeedMoreEvidence", "DecisionIssued"].includes(selected.status) && (
              <section className="space-y-3 border-t border-ui-border py-4">
                {selected.reportType !== "TrafficFine" && selected.status === "DecisionIssued" && <>
                  <h3 className="font-semibold">Chờ xác nhận kết quả</h3>
                  <p className="text-sm">Khách: {selected.customerAccepted ? "Đã chấp nhận" : "Chưa chấp nhận"} · Chủ xe: {selected.ownerAccepted ? "Đã chấp nhận" : "Chưa chấp nhận"}</p>
                  <Button onClick={() => void acceptResult()} isLoading={isSubmitting} disabled={partyRole === "Customer" ? selected.customerAccepted : selected.ownerAccepted}>Chấp nhận kết quả xử lý</Button>
                </>}
                <label className="block text-sm">Lý do chuyển Admin<textarea value={escalationReason} onChange={event => setEscalationReason(event.target.value)} className="mt-1 w-full rounded-md border border-ui-border-strong p-2" /></label>
                <Button variant="secondary" onClick={() => void runAction("escalate")} isLoading={isSubmitting} disabled={!escalationReason.trim()}>Chuyển Admin (không đồng ý)</Button>
              </section>
            )}
            {/* --- Khách: Xác nhận quyết toán --- */}
            {canCreate && selected.reportType !== "TrafficFine" && selected.status === "AwaitingExternalSettlement" && (
              <div className="overflow-hidden rounded-md border border-fuchsia-200 bg-surface-card">
                <button type="button" onClick={() => toggleSection("settlement")} className="flex w-full items-center justify-between bg-gradient-to-r from-fuchsia-50 to-fuchsia-100/50 px-5 py-3 text-left transition hover:bg-fuchsia-100/50">
                  <h3 className="text-sm font-bold text-fuchsia-900">Chờ xác nhận quyết toán</h3>
                  <ChevronDown className={`h-4 w-4 text-fuchsia-400 transition-transform duration-200 ${openSections.has("settlement") ? "rotate-180" : ""}`} />
                </button>
                {openSections.has("settlement") && (
                  <div className="border-t border-fuchsia-100 p-5 space-y-2 text-sm">
                    {selected.compensationDirection === "CustomerPaysOwner" && partyRole === "Customer" && !selected.customerExternalConfirmed && (
                      <p className="text-fuchsia-800">
                        Toàn bộ {formatCurrency(selected.externalSettlementAmount)} do hai bên tự thanh toán bên ngoài hệ thống.
                      </p>
                    )}
                    <p>Khách: {selected.customerExternalConfirmed ? "Đã xác nhận" : "Chưa xác nhận"}</p>
                    <p>Chủ xe: {selected.ownerExternalConfirmed ? "Đã xác nhận" : "Chưa xác nhận"}</p>
                    {!((partyRole === "Customer" && selected.customerExternalConfirmed) || (partyRole === "Owner" && selected.ownerExternalConfirmed)) && (
                      <Button type="button" size="sm" onClick={() => void confirmExternal()} isLoading={isSubmitting} className="mt-2">
                        {(partyRole === "Customer") === (selected.compensationDirection === "CustomerPaysOwner")
                          ? "Xác nhận đã thanh toán"
                          : "Xác nhận đã nhận tiền"}
                      </Button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* --- Khách: Bổ sung bằng chứng --- */}
            {canCreate && requestedParty && selected.status === "NeedMoreEvidence" && (
              <div className="overflow-hidden rounded-md border border-orange-200 bg-surface-card">
                <button type="button" onClick={() => toggleSection("evidenceRequest")} className="flex w-full items-center justify-between bg-gradient-to-r from-orange-50 to-orange-100/50 px-5 py-3 text-left transition hover:bg-orange-100/50">
                  <h3 className="text-sm font-bold text-orange-900">Cần bổ sung bằng chứng</h3>
                  <ChevronDown className={`h-4 w-4 text-orange-400 transition-transform duration-200 ${openSections.has("evidenceRequest") ? "rotate-180" : ""}`} />
                </button>
                {openSections.has("evidenceRequest") && (
                  <div className="border-t border-orange-100 p-5 space-y-3">
                    {selected.evidenceRequestMessage && <p className="whitespace-pre-line text-sm text-orange-800">{selected.evidenceRequestMessage}</p>}
                    {selected.inspectionReports.length > 0 && <label className="block text-sm">Tham chiếu biên bản<select value="" onChange={event => {
                      const report = selected.inspectionReports.find(item => String(item.id) === event.target.value);
                      if (report) setActionForm(prev => ({ ...prev, evidenceMessage: `${prev.evidenceMessage}${prev.evidenceMessage ? "\n" : ""}Tham chiếu biên bản ${report.type === "CheckIn" ? "nhận xe" : "trả xe"} #${report.id}, ngày ${formatDateTime(report.createdAt)}.` }));
                    }} className="mt-1 w-full rounded-md border border-ui-border-strong p-2"><option value="">Chọn biên bản giao/nhận xe</option>{selected.inspectionReports.map(report => <option key={report.id} value={report.id}>{report.type === "CheckIn" ? "Nhận xe" : "Trả xe"} #{report.id}</option>)}</select></label>}
                    <textarea
                      rows={3}
                      value={actionForm.evidenceMessage}
                      onChange={(event) => setActionForm((prev) => ({ ...prev, evidenceMessage: event.target.value }))}
                      placeholder="Nội dung phản hồi..."
                      className="w-full resize-y rounded-md border border-orange-200 px-3 py-2 text-sm"
                    />
                    <input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={event => {
                      const files = Array.from(event.target.files ?? []);
                      if (files.length + evidenceFiles.length > 6 || files.some(file => !["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > MAX_EVIDENCE_IMAGE_SIZE || file.size === 0)) {
                        showToast({ type: "error", title: "Ảnh không hợp lệ", message: "Tối đa 6 ảnh JPG, PNG, WebP; mỗi ảnh tối đa 5MB." });
                      } else setEvidenceFiles(current => [...current, ...files]);
                      event.target.value = "";
                    }} />
                    {evidenceFiles.map((file, index) => <div key={index} className="flex items-center gap-2 text-sm"><span className="min-w-0 break-all">{file.name}</span><button title="Xóa ảnh" onClick={() => setEvidenceFiles(files => files.filter((_, i) => i !== index))}><X className="h-4 w-4" /></button></div>)}
                    <Button type="button" size="sm" onClick={() => void submitEvidence()} isLoading={isSubmitting} disabled={!actionForm.evidenceMessage.trim() && evidenceFiles.length === 0}>
                      Gửi bổ sung
                    </Button>
                  </div>
                )}
              </div>
            )}

            {/* --- Admin: Cưỡng chế đóng --- */}
            {isAdmin && selected.reportType !== "TrafficFine" && selected.status !== "Resolved" && (
              <div className="overflow-hidden rounded-md border border-red-200 bg-surface-card">
                <button type="button" onClick={() => toggleSection("adminClose")} className="flex w-full items-center justify-between bg-gradient-to-r from-red-50 to-red-100/50 px-5 py-3 text-left transition hover:bg-red-100/50">
                  <h3 className="text-sm font-bold text-red-900">Đóng hồ sơ</h3>
                  <ChevronDown className={`h-4 w-4 text-red-400 transition-transform duration-200 ${openSections.has("adminClose") ? "rotate-180" : ""}`} />
                </button>
                {openSections.has("adminClose") && (
                  <div className="border-t border-red-100 p-5 space-y-3">
                    <textarea rows={2} value={actionForm.adminCloseReason} onChange={(event) => setActionForm((prev) => ({ ...prev, adminCloseReason: event.target.value }))} placeholder="Lý do đóng hồ sơ..." className="w-full rounded-md border border-red-200 px-3 py-2 text-sm" />
                    <Button type="button" variant="secondary" size="sm" onClick={() => void forceClose()} isLoading={isSubmitting} disabled={!actionForm.adminCloseReason.trim()}>
                      Đóng hồ sơ
                    </Button>
                  </div>
                )}
              </div>
            )}

            {/* --- Audit log --- */}
            {selected.auditLogs.length > 0 && (
              <div className="overflow-hidden rounded-md border border-ui-border bg-surface-card">
                <button type="button" onClick={() => toggleSection("audit")} className="flex w-full items-center justify-between bg-gradient-to-r from-slate-50 to-slate-100/50 px-5 py-3 text-left transition hover:bg-surface-subtle">
                  <h3 className="text-sm font-bold text-text-primary">Lịch sử thao tác</h3>
                  <ChevronDown className={`h-4 w-4 text-text-muted transition-transform duration-200 ${openSections.has("audit") ? "rotate-180" : ""}`} />
                </button>
                {openSections.has("audit") && (
                  <div className="border-t border-ui-border p-5">
                    <div className="relative pl-6 border-l-2 border-ui-border space-y-4 ml-1">
                      {selected.auditLogs.map((log) => (
                        <div key={log.id} className="relative group">
                          <div className="absolute -left-[31px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-brand-500 bg-surface-card" />
                          <p className="text-sm font-medium text-text-primary">{auditActionLabels[log.action] ?? log.action}</p>
                          <p className="text-xs text-text-muted">{log.actorName} · {formatAuditRole(log.actorRole)} · {formatDateTime(log.createdAt)}</p>
                          {log.newValue && <p className="mt-1 whitespace-pre-wrap break-words text-xs text-text-secondary">{formatAuditDetail(log.newValue, "Dispute")}</p>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
                </div>
              </div>
            </div>
          </div>
        </div>, document.body)
      )}

      {showCreateFormModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-lg bg-surface-card p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-text-primary">Tạo tranh chấp mới</h3>
              <button type="button" onClick={() => setShowCreateFormModal(false)} className="text-text-muted hover:text-text-secondary">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateClick} className="mt-4 space-y-4">
              <label className="block text-sm font-medium text-text-secondary">
                Mã booking
                <select
                  required
                  disabled={bookingsLoading}
                  value={createForm.bookingId}
                  onChange={(event) => setCreateForm((prev) => ({ ...prev, bookingId: event.target.value }))}
                  className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                >
                  <option value="">{bookingsLoading ? "Đang tải booking..." : "Chọn booking đã hoàn tất"}</option>
                  {bookings.map(booking => <option key={booking.id} value={booking.id}>{booking.bookingCode}</option>)}
                </select>
              </label>
              <label className="block text-sm font-medium text-text-secondary">
                Loại vấn đề
                <select
                  value={createForm.reportType}
                  aria-label="Loại vấn đề"
                  onChange={(event) => setCreateForm((prev) => ({ ...prev, reportType: event.target.value }))}
                  className="mt-1 h-10 w-full rounded-md border border-ui-border-strong bg-surface-card px-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                >
                  {Object.entries(problemLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              {createForm.reportType === "Damage" && <p className="text-sm text-amber-800">Cần biên bản trả xe và gửi trong 48 giờ kể từ lúc trả xe.</p>}
              {createForm.reportType === "Accident" && <p className="text-sm">Không giới hạn 48 giờ. Không phát sinh bồi thường qua nền tảng.</p>}
              {createForm.reportType === "TrafficFine" && <TrafficFineCreateFields value={fineForm} onChange={setFineForm} owner={role === "Owner"} receipts={ownerReceiptFiles} onReceipts={setOwnerReceiptFiles} />}
              {createForm.reportType === "Payment" && <label className="block text-sm">Khoản thanh toán<select value={paymentScope} onChange={event => setPaymentScope(event.target.value)} className="mt-1 w-full rounded-md border p-2"><option value="BookingDeposit">Tiền cọc booking qua nền tảng</option><option value="PlatformCommission">Phí nền tảng</option></select><span className="mt-1 block text-sm text-amber-800">Không tiếp nhận tiền thế chấp và tiền thuê còn lại thanh toán trực tiếp.</span></label>}
              <label className="block text-sm font-medium text-text-secondary">
                Mô tả sự việc
                <textarea
                  required
                  rows={4}
                  value={createForm.description}
                  onChange={(event) => setCreateForm((prev) => ({ ...prev, description: event.target.value }))}
                  placeholder="Mô tả chi tiết sự việc..."
                  className="mt-1 w-full resize-y rounded-md border border-ui-border-strong px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                />
              </label>
              <div className="space-y-2">
                <p className="text-sm font-medium text-text-secondary">Ảnh bằng chứng ({createEvidenceImages.length}/{MAX_EVIDENCE_IMAGES})</p>
                <div className="flex flex-wrap gap-2">
                  {createEvidenceImages.map((image) => (
                    <div key={image.id} className="group relative h-20 w-20 overflow-hidden rounded-md border border-ui-border">
                      <img src={image.previewUrl} alt="Evidence" className="h-full w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => removeCreateEvidenceImage(image.id)}
                        className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-white opacity-0 transition-opacity group-hover:opacity-100"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                  {createEvidenceImages.length < MAX_EVIDENCE_IMAGES && (
                    <label className="flex h-20 w-20 cursor-pointer items-center justify-center rounded-md border-2 border-dashed border-ui-border-strong text-text-muted transition-colors hover:border-brand-400 hover:text-brand-500">
                      <FileImage className="h-5 w-5" />
                      <input type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => selectCreateEvidenceImages(event.target.files)} />
                    </label>
                  )}
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <Button type="button" variant="secondary" onClick={() => setShowCreateFormModal(false)}>
                  Hủy
                </Button>
                <Button type="submit" isLoading={isSubmitting} disabled={!createForm.bookingId || !createForm.description.trim()}>
                  <Send className="h-4 w-4" /> Gửi tranh chấp
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showCreateConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-lg bg-surface-card p-6 shadow-xl">
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-6 w-6 text-amber-500" />
              <h3 className="text-lg font-bold text-text-primary">Trước khi tạo tranh chấp</h3>
            </div>
            <p className="mt-3 text-sm text-text-secondary">
              {createForm.reportType === "TrafficFine"
                ? "Kiểm tra thông báo, biển số, thời điểm vi phạm và ảnh chứng từ. Hồ sơ được gửi để xác minh, chưa ghi nhận trách nhiệm hoặc đã nộp phạt."
                : "Vui lòng liên hệ trực tiếp với bên kia để giải quyết vấn đề. Nếu không thể thống nhất, hãy tiếp tục tạo tranh chấp trên hệ thống."}
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <Button variant="secondary" onClick={() => setShowCreateConfirm(false)}>
                Hủy
              </Button>
              <Button variant="primary" onClick={() => void confirmCreateDispute()} isLoading={isSubmitting}>
                Tiếp tục tạo
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
