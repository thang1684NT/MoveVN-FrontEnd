import FilePhotoPreview from "@/components/common/FilePhotoPreview";
import ImagePreviewModal from "@/components/common/ImagePreviewModal";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import useDialogFocus from "@/hooks/useDialogFocus";
import OperationsHero from "@/components/operations/OperationsHero";
import { AlertTriangle, ChevronDown, ChevronLeft, ChevronRight, Eye, FileImage, FileText, Gavel, Search, Send, ShieldAlert, X } from "lucide-react";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import CheckoutDecisionSummary from "@/features/booking/components/CheckoutDecisionSummary";
import TrafficFinePanel, { validProofFiles, getTrafficFineStatusLabels } from "@/features/disputes/TrafficFinePanel";
import OwnerPaymentCard from "@/features/disputes/OwnerPaymentCard";
import TrafficFineCreateFields, { emptyTrafficFineForm } from "@/features/disputes/TrafficFineCreateFields";
import { formatAuditAction, formatAuditDetail, formatAuditRole } from "@/features/admin/auditLogLabels";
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
import { getFormatLocale } from "@/i18n/formatLocale";

const PAGE_SIZE = 10;
const MAX_EVIDENCE_IMAGES = 6;
const MAX_EVIDENCE_IMAGE_SIZE = 5 * 1024 * 1024;

type EvidenceImage = {
  id: string;
  file: File;
  previewUrl: string;
};

const statusColors: Record<string, string> = {
  Open: "bg-blue-50 text-blue-700 ring-blue-100",
  Investigating: "bg-amber-50 text-amber-700 ring-amber-100",
  Escalated: "bg-violet-50 text-violet-700 ring-violet-100",
  Resolved: "bg-emerald-50 text-emerald-700 ring-emerald-100",
};

statusColors.NeedMoreEvidence = "bg-orange-50 text-orange-700 ring-orange-100";
statusColors.DecisionIssued = "bg-cyan-50 text-cyan-700 ring-cyan-100";
statusColors.AwaitingExternalSettlement = "bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-100";

function formatDateTime(value?: string | null) {
  if (!value) return "-";
  return new Date(value).toLocaleString(getFormatLocale(), {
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
  return value.toLocaleString(getFormatLocale()) + "đ";
}

export default function DisputePage() {
  const { t } = useTranslation(["disputes", "common"]);
  const statusLabels = useMemo<Record<string, string>>(() => ({
    Open: t("status.Open"),
    Investigating: t("status.Investigating"),
    Escalated: t("status.Escalated"),
    Resolved: t("status.Resolved"),
    NeedMoreEvidence: t("status.NeedMoreEvidence"),
    DecisionIssued: t("status.DecisionIssued"),
    AwaitingExternalSettlement: t("status.AwaitingExternalSettlement"),
  }), [t]);
  const compensationDirectionLabels = useMemo<Record<CompensationDirection, string>>(() => ({
    CustomerPaysOwner: t("compensationDirection.CustomerPaysOwner"),
    OwnerRefundsCustomer: t("compensationDirection.OwnerRefundsCustomer"),
    NoCompensation: t("compensationDirection.NoCompensation"),
  }), [t]);
  const settlementMethodLabels = useMemo<Record<DisputeSettlementMethod, string>>(() => ({
    ExternalOnly: t("settlementMethod.ExternalOnly"),
    DepositThenExternal: t("settlementMethod.DepositThenExternal"),
  }), [t]);
  const problemLabels = useMemo<Record<string, string>>(() => ({
    Damage: t("problem.Damage"),
    Payment: t("problem.Payment"),
    LateReturn: t("problem.LateReturn"),
    Accident: t("problem.Accident"),
    TrafficFine: t("problem.TrafficFine"),
    Other: t("problem.Other"),
  }), [t]);
  const evidenceTargetLabels = useMemo<Record<EvidenceRequestedFrom, string>>(() => ({
    Customer: t("party.Customer"),
    Owner: t("party.Owner"),
    Both: t("party.Both"),
  }), [t]);
  const trafficFineStatusLabels = useMemo(() => getTrafficFineStatusLabels(t), [t]);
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
  const [previewImage, setPreviewImage] = useState<string | null>(null);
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
    if (isAdmin) return t("title.admin");
    if (isStaff) return t("title.staff");
    return t("title.mine");
  }, [isAdmin, isStaff, t]);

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
      showToast({ type: "error", title: t("toast.errorTitle"), message: t("errors.loadListFailed") });
    } finally {
      setIsLoading(false);
    }
  }, [isAdmin, isStaff, typeFilter, fineStatusFilter, t]);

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
        if (!cancelled) showToast({ type: "error", title: t("toast.errorTitle"), message: getApiErrorMessage(error, t("errors.loadBookingsFailed")) });
      } finally { if (!cancelled) setBookingsLoading(false); }
    })();
    return () => { cancelled = true; };
  }, [showCreateFormModal, canCreate, role, createForm.reportType, t]);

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
      showToast({ type: "error", title: t("toast.errorTitle"), message: getApiErrorMessage(error, t("errors.loadDetailFailed")) });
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
      showToast({ type: "error", title: t("toast.fineMissingTitle"), message: t("toast.fineMissingMessage") });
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
      showToast({ type: "success", title: t("toast.createdTitle"), message: t("toast.createdMessage") });
      await load(1, statusFilter, keyword);
    } catch (error) {
      showToast({ type: "error", title: t("toast.errorTitle"), message: getApiErrorMessage(error, t("errors.createFailed")) });
    } finally {
      setIsSubmitting(false);
    }
  }

  function selectCreateEvidenceImages(files: FileList | null) {
    if (!files) return;

    const selectedFiles = Array.from(files);
    if (selectedFiles.length > MAX_EVIDENCE_IMAGES - createEvidenceImages.length) {
      showToast({ type: "error", title: t("toast.tooManyImagesTitle"), message: t("toast.tooManyImagesMessage", { max: MAX_EVIDENCE_IMAGES }) });
      return;
    }

    const invalidFile = selectedFiles.find((file) =>
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > MAX_EVIDENCE_IMAGE_SIZE,
    );
    if (invalidFile) {
      showToast({ type: "error", title: t("toast.invalidImageTitle"), message: t("toast.invalidImageMessage") });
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
      showToast({ type: "error", title: t("toast.invalidSurchargeTitle"), message: t("toast.invalidSurchargeLateReturn") });
      return;
    }
    if ((action === "resolve" || action === "override") && actionForm.adjustCheckout
      && [actionForm.finalExcessMileageFee, ...Object.values(actionForm.additionalAmounts)].some(value => !value.trim() || !Number.isSafeInteger(Number(value)) || Number(value) < 0)) {
      showToast({ type: "error", title: t("toast.invalidSurchargeTitle"), message: t("toast.invalidSurchargeEach") });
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
      showToast({ type: "success", title: t("toast.updatedTitle"), message: t("toast.updatedMessage") });
      await load(page, statusFilter, keyword);
    } catch (error) {
      showToast({ type: "error", title: t("toast.errorTitle"), message: getApiErrorMessage(error, t("errors.updateFailed")) });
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
      showToast({ type: "success", title: t("toast.evidenceRequestedTitle"), message: t("toast.evidenceRequestedMessage") });
      await load(page, statusFilter, keyword);
    } catch (error) {
      showToast({ type: "error", title: t("toast.errorTitle"), message: getApiErrorMessage(error, t("errors.requestEvidenceFailed")) });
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
      showToast({ type: "success", title: t("toast.evidenceSubmittedTitle"), message: t("toast.evidenceSubmittedMessage") });
      await load(page, statusFilter, keyword);
    } catch (error) {
      showToast({ type: "error", title: t("toast.errorTitle"), message: getApiErrorMessage(error, t("errors.submitEvidenceFailed")) });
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
        title: t("toast.settlementConfirmedTitle"),
        message: t("toast.settlementConfirmedMessage"),
      });
    } catch (error) {
      showToast({ type: "error", title: t("toast.errorTitle"), message: getApiErrorMessage(error, t("errors.confirmSettlementFailed")) });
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
      showToast({ type: "success", title: t("toast.closedTitle"), message: t("toast.closedMessage") });
    } catch (error) {
      showToast({ type: "error", title: t("toast.errorTitle"), message: getApiErrorMessage(error, t("errors.closeFailed")) });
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
      showToast({ type: "error", title: t("toast.errorTitle"), message: getApiErrorMessage(error, t("errors.acceptResultFailed")) });
    } finally { setIsSubmitting(false); }
  }

  const partyRole = selected?.customerId === user?.userId ? "Customer" : selected?.ownerId === user?.userId ? "Owner" : null;
  const restrictedCompensation = !!selected && ["Payment", "Accident", "TrafficFine"].includes(selected.reportType);
  const canHandle = !!selected && selected.reportType !== "TrafficFine" && selected.status !== "Resolved" && (isAdmin || (isStaff && !selected.adminManaged && selected.status !== "Escalated"));
  const requestedParty = partyRole && (selected?.evidenceRequestedFrom === "Both" || selected?.evidenceRequestedFrom === partyRole);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-0 sm:px-6" style={{ contain: "inline-size" }}>
      {previewImage ? <ImagePreviewModal src={previewImage} onClose={() => setPreviewImage(null)} /> : null}
      <OperationsHero><section className="ops-hero-content flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="mt-1 max-w-full truncate text-3xl font-bold text-primary">{title}</h1>
          <p className="mt-1 max-w-2xl text-sm text-text-secondary">
            {t("hero.description")}
          </p>
        </div>
        {canCreate && (
          <Button variant="primary" size="md" onClick={() => setShowCreateFormModal(true)} className="sm:self-center shrink-0">
            <ShieldAlert className="h-4 w-4" /> {t("hero.create")}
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
              <option value="">{t("list.statusAll")}</option>
              {Object.entries(statusLabels).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
            <span className="text-sm text-text-muted">{t("list.count", { count: totalCount })}</span>
            <select aria-label={t("list.typeFilterAria")} value={typeFilter} onChange={e => { setTypeFilter(e.target.value); setFineStatusFilter(""); }} className="h-9 rounded-md border px-3 text-sm">
              <option value="">{t("list.typeAll")}</option>{Object.entries(problemLabels).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
            </select>
            {typeFilter === "TrafficFine" && <select aria-label={t("list.fineFilterAria")} value={fineStatusFilter} onChange={e => setFineStatusFilter(e.target.value)} className="h-9 rounded-md border px-3 text-sm">
              <option value="">{t("list.fineAll")}</option>{Object.entries(trafficFineStatusLabels).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
            </select>}
          </div>

          <form onSubmit={submitSearch} className="flex w-full gap-2 lg:w-auto">
            <div className="relative min-w-0 flex-1 lg:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
              <input
                value={keywordDraft}
                onChange={(event) => setKeywordDraft(event.target.value)}
                placeholder={t("list.searchPlaceholder")}
                className="h-9 w-full rounded-md border border-ui-border-strong bg-surface-card pl-9 pr-3 text-sm text-text-secondary outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
              />
            </div>
            <Button type="submit" size="sm" variant="secondary">
              <Search className="h-4 w-4" /> {t("list.search")}
            </Button>
          </form>
        </div>

        {isLoading ? (
          <LoadingSpinner />
        ) : items.length === 0 ? (
          <EmptyState title={t("list.emptyTitle")} description={t("list.emptyDescription")} />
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
                  <th className="whitespace-nowrap px-3 py-3">{t("list.colBooking")}</th>
                  <th className="whitespace-nowrap px-3 py-3">{t("list.colOpenedBy")}</th>
                  <th className="whitespace-nowrap px-3 py-3">{t("list.colContent")}</th>
                  <th className="whitespace-nowrap px-3 py-3">{t("list.colCreatedAt")}</th>
                  <th className="whitespace-nowrap px-3 py-3">{t("list.colStatus")}</th>
                  <th className="whitespace-nowrap px-3 py-3">{t("list.colStaff")}</th>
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
                      {item.trafficFineAmount != null && <p className="mt-1 text-xs text-text-muted">{formatCurrency(item.trafficFineAmount)} · {t("list.dueAt", { date: formatDateTime(item.trafficFineDueAt) })}</p>}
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
                      <p className="line-clamp-2">{item.assignedStaffName ?? t("list.unassigned")}</p>
                    </td>
                    <td className="px-3 py-3 align-top">
                      <Button variant="ghost" size="sm" className="px-2" onClick={() => void openDetail(item.id)}>
                        <Eye className="h-4 w-4" />
                        <span className="sr-only">{t("list.viewDetail")}</span>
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
        createPortal(<div ref={detailRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t("detail.drawerAria")} className="fixed left-0 top-0 z-[100] h-dvh w-dvw overflow-hidden">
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
                  <h2 className="text-lg font-bold text-text-primary">{t("detail.title")}</h2>
                </div>
                <button
                  type="button"
                  aria-label={t("detail.closeAria")}
                  onClick={() => setSelected(null)}
                  className="rounded-md p-1.5 text-text-muted hover:bg-surface-subtle hover:text-text-secondary transition"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Scrollable Content */}
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-4">
                {selected.adminManaged && <p className="text-sm font-medium text-rose-700">{t("detail.adminManaged")}</p>}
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
                            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-text-muted">{t("detail.infoCustomer")}</p>
                            <p className="mt-1 text-sm font-medium text-text-primary">{selected.customerName}</p>
                          </div>
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-text-muted">{t("detail.infoOwner")}</p>
                            <p className="mt-1 text-sm font-medium text-text-primary">{selected.ownerName}</p>
                          </div>
                        </div>
                        <div className="border-t border-ui-border pt-3">
                          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-text-muted">{t("detail.infoDescription")}</p>
                          <p className="mt-1 whitespace-pre-line text-sm text-text-secondary">{selected.description}</p>
                        </div>
                      </div>
                    )}
                  </div>

            {/* --- Bằng chứng ban đầu --- */}
            {evidenceList(selected.evidenceUrls).length > 0 && (
              <div className="overflow-hidden rounded-md border border-ui-border bg-surface-card">
                <button type="button" onClick={() => toggleSection("evidence")} className="flex w-full items-center justify-between bg-gradient-to-r from-slate-50 to-slate-100/50 px-5 py-3 text-left transition hover:bg-surface-subtle">
                  <h3 className="text-sm font-bold text-text-primary">{t("detail.initialEvidence")}</h3>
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
              <h3 className="flex items-center gap-2 text-sm font-semibold"><FileText className="h-4 w-4" /> {t("detail.contractTitle")}</h3>
              <p className="mt-2 text-sm text-text-muted">{t("detail.contractEmpty")}</p>
            </section>
            {selected.inspectionReports.length > 0 && (
              <div className="overflow-hidden rounded-md border border-ui-border bg-surface-card">
                <button type="button" onClick={() => toggleSection("reports")} className="flex w-full items-center justify-between bg-gradient-to-r from-slate-50 to-slate-100/50 px-5 py-3 text-left transition hover:bg-surface-subtle">
                  <h3 className="text-sm font-bold text-text-primary">{t("detail.reportsTitle")}</h3>
                  <ChevronDown className={`h-4 w-4 text-text-muted transition-transform duration-200 ${openSections.has("reports") ? "rotate-180" : ""}`} />
                </button>
                {openSections.has("reports") && (
                  <div className="border-t border-ui-border p-5 space-y-4">
                    {selected.inspectionReports.map((report) => (
                      <div key={report.id} className="rounded-lg border border-ui-border bg-surface-base/60 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-semibold text-text-primary">{report.type === "CheckIn" ? t("detail.reportCheckIn") : t("detail.reportCheckOut")}</p>
                          <span className="rounded-full bg-surface-card px-2.5 py-0.5 text-xs font-medium text-text-secondary ring-1 ring-slate-200">
                            {report.type === "CheckIn" ? "Check-in" : "Check-out"}
                          </span>
                        </div>
                        <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                          <p><span className="font-semibold text-text-secondary">{t("detail.km")}</span> {report.odometerKm ?? "-"}</p>
                          <p><span className="font-semibold text-text-secondary">{t("detail.fuel")}</span> {report.fuelLevel || "-"}</p>
                          <p><span className="font-semibold text-text-secondary">{t("detail.condition")}</span> {report.damageNoted ? t("detail.damageNoted") : t("detail.damageNone")}</p>
                          <p><span className="font-semibold text-text-secondary">{t("detail.createdAt")}</span> {formatDateTime(report.createdAt)}</p>
                          {report.actualReturnAt && <p><span className="font-semibold text-text-secondary">{t("detail.actualReturnAt")}</span> {formatDateTime(report.actualReturnAt)}</p>}
                        </div>
                        {report.type === "CheckOut" && <div className="mt-3 space-y-1 text-sm">
                          <p>{t("detail.lateReturn")} {formatCurrency(report.lateReturnFee ?? 0)} · {t("detail.excessKm")} {formatCurrency(report.excessMileageFee ?? 0)}</p>
                          {(report.additionalSurcharges ?? []).map(fee => <p key={fee.termId}>{fee.name}: {formatCurrency(fee.amount)} · {fee.note}</p>)}
                          <p>{t("detail.pendingSurcharge")} {formatCurrency(report.pendingSurchargeAmount ?? 0)} · {t("detail.paidSurcharge")} {formatCurrency(report.paidSurchargeAmount ?? 0)} · {t("detail.outstandingSurcharge")} {formatCurrency(report.outstandingSurchargeAmount ?? 0)}</p>
                          <p>{report.isCustomerConfirmed ? t("detail.reportConfirmed") : t("detail.reportUnconfirmed")}</p>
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
                  <h3 className="text-sm font-bold text-emerald-900">{t("detail.resolutionTitle")}</h3>
                  <ChevronDown className={`h-4 w-4 text-emerald-400 transition-transform duration-200 ${openSections.has("resolution") ? "rotate-180" : ""}`} />
                </button>
                {openSections.has("resolution") && (
                  <div className="border-t border-emerald-100 p-5 space-y-2 text-sm">
                    <p className="whitespace-pre-line text-text-secondary">{selected.resolution}</p>
                    <CheckoutDecisionSummary json={selected.checkoutAdjustmentJson} appliedAt={selected.checkoutAdjustmentAppliedAt} />
                    {selected.reportType === "Payment" ? (
                      <p className="whitespace-pre-line text-text-secondary">{t("detail.paymentAdjustmentNote")} {selected.paymentAdjustmentNote}</p>
                    ) : selected.reportType === "TrafficFine" ? (
                      <p>{t("detail.trafficFineResolutionNote")}</p>
                    ) : restrictedCompensation ? (
                      <p>{t("detail.noPlatformCompensation")}</p>
                    ) : (
                      <><p>{compensationDirectionLabels[selected.compensationDirection]}</p>
                      <p className="font-semibold">{t("detail.referenceCompensation")} {formatCurrency(selected.finalCompensationAmount)}</p>
                      <p>{settlementMethodLabels[selected.settlementMethod]}</p><p>{selected.platformSettlementCompletedAt ? t("detail.platformSettled") : t("detail.platformSettlementPending")}: {formatCurrency(selected.platformSettledAmount)}</p><p>{t("detail.externalSettlement")} {formatCurrency(selected.externalSettlementAmount)}</p></>
                    )}
                  </div>
                )}
              </div>
            )}

            {selected.followUpDueAt && <p className={selected.followUpOverdue ? "rounded bg-amber-50 p-3 text-sm text-amber-800" : "text-sm text-text-secondary"}>{t("detail.followUpDueAt")} {formatDateTime(selected.followUpDueAt)}{selected.followUpOverdue ? ` · ${t("detail.followUpOverdue")}` : ""}</p>}
            {/* --- Phản hồi bằng chứng --- */}
            {selected.evidenceSubmissions.length > 0 && (
              <div className="overflow-hidden rounded-md border border-ui-border bg-surface-card">
                <button type="button" onClick={() => toggleSection("submissions")} className="flex w-full items-center justify-between bg-gradient-to-r from-slate-50 to-slate-100/50 px-5 py-3 text-left transition hover:bg-surface-subtle">
                  <h3 className="text-sm font-bold text-text-primary">{t("detail.submissionsTitle")}</h3>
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
                          {evidenceList(submission.evidenceUrls).map(url => <a key={url} href={url} target="_blank" rel="noreferrer"><img src={url} alt={t("detail.submissionImageAlt")} className="aspect-square w-full rounded-md object-cover" /></a>)}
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
                  <h3 className="text-sm font-bold text-amber-900">{t("detail.actionsTitle")}</h3>
                  <ChevronDown className={`h-4 w-4 text-amber-400 transition-transform duration-200 ${openSections.has("actions") ? "rotate-180" : ""}`} />
                </button>
                {openSections.has("actions") && (
                  <div className="border-t border-amber-100 p-5 space-y-4">
                  <label className="block text-sm font-medium text-text-secondary">
                    {t("detail.resolutionLabel")}
                    <textarea
                      rows={4}
                      value={actionForm.resolution}
                      onChange={(event) => setActionForm((prev) => ({ ...prev, resolution: event.target.value }))}
                      className="mt-1 w-full resize-y rounded-md border border-ui-border-strong px-3 py-2 text-sm text-text-secondary outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                    />
                  </label>
                  {selected.inspectionReports.some(r => r.type === "CheckOut") && <div className="space-y-3 rounded-md border border-blue-200 bg-blue-50 p-3">
                    <label className="flex items-center gap-2"><input type="checkbox" checked={actionForm.adjustCheckout} disabled={selected.reportType === "LateReturn"} onChange={e => setActionForm(prev => ({ ...prev, adjustCheckout: e.target.checked, compensationDirection: "NoCompensation", compensationAmount: "" }))} /> {t("detail.adjustCheckout")}</label>
                    {actionForm.adjustCheckout && <>
                      <label className="block">{t("detail.finalLateReturnFee")}<input aria-label={t("detail.finalLateReturnFeeAria")} type="number" min="0" step="1" value={actionForm.finalLateReturnFee} onChange={e => setActionForm(prev => ({ ...prev, finalLateReturnFee: e.target.value }))} className="mt-1 w-full rounded border p-2" /></label>
                      <label className="block">{t("detail.finalExcessMileageFee")}<input aria-label={t("detail.finalExcessMileageFeeAria")} type="number" min="0" step="1" value={actionForm.finalExcessMileageFee} onChange={e => setActionForm(prev => ({ ...prev, finalExcessMileageFee: e.target.value }))} className="mt-1 w-full rounded border p-2" /></label>
                      {(selected.inspectionReports.find(r => r.type === "CheckOut")?.additionalSurcharges ?? []).map(fee => <label key={fee.termId} className="block">{fee.name} · {t("detail.surchargeFinalAmount")}<input aria-label={`${fee.name} · ${t("detail.surchargeFinalAmount")}`} type="number" min="0" step="1" value={actionForm.additionalAmounts[String(fee.termId)] ?? String(fee.amount)} onChange={e => setActionForm(prev => ({ ...prev, additionalAmounts: { ...prev.additionalAmounts, [String(fee.termId)]: e.target.value } }))} className="mt-1 w-full rounded border p-2" /></label>)}
                      <label className="flex items-start gap-2"><input type="checkbox" checked={actionForm.refundExternalPaymentsToWallet} onChange={e => setActionForm(prev => ({ ...prev, refundExternalPaymentsToWallet: e.target.checked }))} />{t("detail.refundExternalPayments")}</label>
                      <label className="block">{t("detail.correctedReturnAt")}<input type="datetime-local" value={actionForm.correctedReturnAt} onChange={e => setActionForm(prev => ({ ...prev, correctedReturnAt: e.target.value }))} className="mt-1 w-full rounded border p-2" /></label>
                      <p className="text-xs">{t("detail.checkoutAdjustmentHint")}</p>
                    </>}
                  </div>}
                  {actionForm.compensationDirection !== "NoCompensation" && (
                    <p className="text-sm text-text-secondary">
                      {actionForm.settlementMethod === "DepositThenExternal"
                        ? t("detail.settlementFromWallet")
                        : t("detail.settlementExternalOnly")}
                    </p>
                  )}
                  {selected.reportType === "Payment" && <label className="block text-sm font-medium">{t("detail.paymentNoteLabel")}<textarea aria-label={t("detail.paymentNoteAria")} rows={3} value={paymentNote} onChange={event => setPaymentNote(event.target.value)} className="mt-1 w-full rounded-md border border-ui-border-strong p-2" /></label>}
                  {restrictedCompensation && selected.reportType !== "Payment" && <p className="text-sm">{t("detail.noCompensationHint")}</p>}
                  <div className="grid gap-3 sm:grid-cols-3">
                    <label className="block text-sm font-medium text-text-secondary">
                      {t("detail.compensationDirectionLabel")}
                      <select
                        aria-label={t("detail.compensationDirectionAria")}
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
                      {t("detail.settlementMethodLabel")}
                      <select
                        aria-label={t("detail.settlementMethodAria")}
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
                      {t("detail.compensationAmountLabel")}
                      <input
                        aria-label={t("detail.compensationAmountAria")}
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
                    <p className="text-sm font-semibold text-text-primary">{t("detail.evidenceRequestTitle")}</p>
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
                      placeholder={t("detail.evidenceRequestPlaceholder")}
                      className="w-full resize-y rounded-md border border-ui-border-strong px-3 py-2 text-sm"
                    />
                    <Button type="button" variant="secondary" size="sm" onClick={() => void requestEvidence()} isLoading={isSubmitting} disabled={!actionForm.evidenceRequestMessage.trim()}>
                      {t("detail.evidenceRequestSubmit")}
                    </Button>
                  </div>}
                  <div className="flex flex-wrap gap-2">
                    {["Open", "Investigating"].includes(selected.status) && (
                      <Button type="button" variant="secondary" size="sm" onClick={() => void runAction("investigate")} isLoading={isSubmitting}>
                        <AlertTriangle className="h-4 w-4" /> {t("detail.investigate")}
                      </Button>
                    )}
                    {isStaff && ["Investigating", "NeedMoreEvidence"].includes(selected.status) && (
                      <Button type="button" size="sm" onClick={() => void runAction("resolve")} isLoading={isSubmitting} disabled={!actionForm.resolution.trim()}>
                        <Gavel className="h-4 w-4" /> {t("detail.resolve")}
                      </Button>
                    )}
                    {isStaff && ["Open", "Investigating", "NeedMoreEvidence", "DecisionIssued"].includes(selected.status) && (
                      <Button type="button" variant="secondary" size="sm" onClick={() => void runAction("escalate")} isLoading={isSubmitting}>
                        {t("detail.escalate")}
                      </Button>
                    )}
                    {isAdmin && (
                      <Button type="button" variant="secondary" size="sm" onClick={() => void runAction("override")} isLoading={isSubmitting} disabled={!actionForm.resolution.trim()}>
                        {t("detail.adminOverride")}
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
                  <h3 className="font-semibold">{t("decision.title")}</h3>
                  <p className="text-sm">{t("decision.customer")} {selected.customerAccepted ? t("decision.accepted") : t("decision.notAccepted")} · {t("decision.owner")} {selected.ownerAccepted ? t("decision.accepted") : t("decision.notAccepted")}</p>
                  <Button onClick={() => void acceptResult()} isLoading={isSubmitting} disabled={partyRole === "Customer" ? selected.customerAccepted : selected.ownerAccepted}>{t("decision.accept")}</Button>
                </>}
                <label className="block text-sm">{t("decision.escalateReasonLabel")}<textarea value={escalationReason} onChange={event => setEscalationReason(event.target.value)} className="mt-1 w-full rounded-md border border-ui-border-strong p-2" /></label>
                <Button variant="secondary" onClick={() => void runAction("escalate")} isLoading={isSubmitting} disabled={!escalationReason.trim()}>{t("decision.escalateDisagree")}</Button>
              </section>
            )}
            {/* --- Khách: Xác nhận quyết toán --- */}
            {canCreate && selected.reportType !== "TrafficFine" && selected.status === "AwaitingExternalSettlement" && (
              <div className="overflow-hidden rounded-md border border-fuchsia-200 bg-surface-card">
                <button type="button" onClick={() => toggleSection("settlement")} className="flex w-full items-center justify-between bg-gradient-to-r from-fuchsia-50 to-fuchsia-100/50 px-5 py-3 text-left transition hover:bg-fuchsia-100/50">
                  <h3 className="text-sm font-bold text-fuchsia-900">{t("settlementConfirm.title")}</h3>
                  <ChevronDown className={`h-4 w-4 text-fuchsia-400 transition-transform duration-200 ${openSections.has("settlement") ? "rotate-180" : ""}`} />
                </button>
                {openSections.has("settlement") && (
                  <div className="border-t border-fuchsia-100 p-5 space-y-2 text-sm">
                    {selected.compensationDirection === "CustomerPaysOwner" && partyRole === "Customer" && !selected.customerExternalConfirmed && <OwnerPaymentCard payment={selected.ownerPayment} />}
                    {selected.compensationDirection === "CustomerPaysOwner" && partyRole === "Customer" && !selected.customerExternalConfirmed && (
                      <p className="text-fuchsia-800">
                        {t("settlementConfirm.externalFullAmount", { amount: formatCurrency(selected.externalSettlementAmount) })}
                      </p>
                    )}
                    <p>{t("settlementConfirm.customer")} {selected.customerExternalConfirmed ? t("settlementConfirm.confirmed") : t("settlementConfirm.notConfirmed")}</p>
                    <p>{t("settlementConfirm.owner")} {selected.ownerExternalConfirmed ? t("settlementConfirm.confirmed") : t("settlementConfirm.notConfirmed")}</p>
                    {!((partyRole === "Customer" && selected.customerExternalConfirmed) || (partyRole === "Owner" && selected.ownerExternalConfirmed)) && (
                      <Button type="button" size="sm" onClick={() => void confirmExternal()} isLoading={isSubmitting} className="mt-2">
                        {(partyRole === "Customer") === (selected.compensationDirection === "CustomerPaysOwner")
                          ? t("settlementConfirm.confirmPaid")
                          : t("settlementConfirm.confirmReceived")}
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
                  <h3 className="text-sm font-bold text-orange-900">{t("evidenceSubmit.title")}</h3>
                  <ChevronDown className={`h-4 w-4 text-orange-400 transition-transform duration-200 ${openSections.has("evidenceRequest") ? "rotate-180" : ""}`} />
                </button>
                {openSections.has("evidenceRequest") && (
                  <div className="border-t border-orange-100 p-5 space-y-3">
                    {selected.evidenceRequestMessage && <p className="whitespace-pre-line text-sm text-orange-800">{selected.evidenceRequestMessage}</p>}
                    {selected.inspectionReports.length > 0 && <label className="block text-sm">{t("evidenceSubmit.referenceReport")}<select value="" onChange={event => {
                      const report = selected.inspectionReports.find(item => String(item.id) === event.target.value);
                      if (report) setActionForm(prev => ({ ...prev, evidenceMessage: `${prev.evidenceMessage}${prev.evidenceMessage ? "\n" : ""}${t("evidenceSubmit.referenceMessage", { type: report.type === "CheckIn" ? t("evidenceSubmit.typeHandover") : t("evidenceSubmit.typeReturn"), id: report.id, date: formatDateTime(report.createdAt) })}` }));
                    }} className="mt-1 w-full rounded-md border border-ui-border-strong p-2"><option value="">{t("evidenceSubmit.selectReport")}</option>{selected.inspectionReports.map(report => <option key={report.id} value={report.id}>{report.type === "CheckIn" ? t("evidenceSubmit.handover") : t("evidenceSubmit.return")} #{report.id}</option>)}</select></label>}
                    <textarea
                      rows={3}
                      value={actionForm.evidenceMessage}
                      onChange={(event) => setActionForm((prev) => ({ ...prev, evidenceMessage: event.target.value }))}
                      placeholder={t("evidenceSubmit.messagePlaceholder")}
                      className="w-full resize-y rounded-md border border-orange-200 px-3 py-2 text-sm"
                    />
                    <input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={event => {
                      const files = Array.from(event.target.files ?? []);
                      if (files.length + evidenceFiles.length > 6 || files.some(file => !["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > MAX_EVIDENCE_IMAGE_SIZE || file.size === 0)) {
                        showToast({ type: "error", title: t("toast.invalidImagesLimitTitle"), message: t("toast.invalidImagesLimitMessage") });
                      } else setEvidenceFiles(current => [...current, ...files]);
                      event.target.value = "";
                    }} />
                    <FilePhotoPreview files={evidenceFiles} disabled={isSubmitting} onRemove={index => setEvidenceFiles(files => files.filter((_, i) => i !== index))} />
                    <Button type="button" size="sm" onClick={() => void submitEvidence()} isLoading={isSubmitting} disabled={!actionForm.evidenceMessage.trim() && evidenceFiles.length === 0}>
                      {t("evidenceSubmit.submit")}
                    </Button>
                  </div>
                )}
              </div>
            )}

            {/* --- Admin: Cưỡng chế đóng --- */}
            {isAdmin && selected.reportType !== "TrafficFine" && selected.status !== "Resolved" && (
              <div className="overflow-hidden rounded-md border border-red-200 bg-surface-card">
                <button type="button" onClick={() => toggleSection("adminClose")} className="flex w-full items-center justify-between bg-gradient-to-r from-red-50 to-red-100/50 px-5 py-3 text-left transition hover:bg-red-100/50">
                  <h3 className="text-sm font-bold text-red-900">{t("adminClose.title")}</h3>
                  <ChevronDown className={`h-4 w-4 text-red-400 transition-transform duration-200 ${openSections.has("adminClose") ? "rotate-180" : ""}`} />
                </button>
                {openSections.has("adminClose") && (
                  <div className="border-t border-red-100 p-5 space-y-3">
                    <textarea rows={2} value={actionForm.adminCloseReason} onChange={(event) => setActionForm((prev) => ({ ...prev, adminCloseReason: event.target.value }))} placeholder={t("adminClose.reasonPlaceholder")} className="w-full rounded-md border border-red-200 px-3 py-2 text-sm" />
                    <Button type="button" variant="secondary" size="sm" onClick={() => void forceClose()} isLoading={isSubmitting} disabled={!actionForm.adminCloseReason.trim()}>
                      {t("adminClose.submit")}
                    </Button>
                  </div>
                )}
              </div>
            )}

            {/* --- Audit log --- */}
            {selected.auditLogs.length > 0 && (
              <div className="overflow-hidden rounded-md border border-ui-border bg-surface-card">
                <button type="button" onClick={() => toggleSection("audit")} className="flex w-full items-center justify-between bg-gradient-to-r from-slate-50 to-slate-100/50 px-5 py-3 text-left transition hover:bg-surface-subtle">
                  <h3 className="text-sm font-bold text-text-primary">{t("audit.title")}</h3>
                  <ChevronDown className={`h-4 w-4 text-text-muted transition-transform duration-200 ${openSections.has("audit") ? "rotate-180" : ""}`} />
                </button>
                {openSections.has("audit") && (
                  <div className="border-t border-ui-border p-5">
                    <div className="relative pl-6 border-l-2 border-ui-border space-y-4 ml-1">
                      {selected.auditLogs.map((log) => (
                        <div key={log.id} className="relative group">
                          <div className="absolute -left-[31px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-brand-500 bg-surface-card" />
                          <p className="text-sm font-medium text-text-primary">{formatAuditAction(log.action)}</p>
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
              <h3 className="text-lg font-bold text-text-primary">{t("create.title")}</h3>
              <button type="button" onClick={() => setShowCreateFormModal(false)} className="text-text-muted hover:text-text-secondary">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateClick} className="mt-4 space-y-4">
              <label className="block text-sm font-medium text-text-secondary">
                {t("create.bookingLabel")}
                <select
                  required
                  disabled={bookingsLoading}
                  value={createForm.bookingId}
                  onChange={(event) => setCreateForm((prev) => ({ ...prev, bookingId: event.target.value }))}
                  className="mt-1 h-10 w-full rounded-md border border-ui-border-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                >
                  <option value="">{bookingsLoading ? t("create.bookingLoading") : t("create.bookingPlaceholder")}</option>
                  {bookings.map(booking => <option key={booking.id} value={booking.id}>{booking.bookingCode}</option>)}
                </select>
              </label>
              <label className="block text-sm font-medium text-text-secondary">
                {t("create.typeLabel")}
                <select
                  value={createForm.reportType}
                  aria-label={t("create.typeAria")}
                  onChange={(event) => setCreateForm((prev) => ({ ...prev, reportType: event.target.value }))}
                  className="mt-1 h-10 w-full rounded-md border border-ui-border-strong bg-surface-card px-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                >
                  {Object.entries(problemLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              {createForm.reportType === "Damage" && <p className="text-sm text-amber-800">{t("create.damageHint")}</p>}
              {createForm.reportType === "Accident" && <p className="text-sm">{t("create.accidentHint")}</p>}
              {createForm.reportType === "TrafficFine" && <TrafficFineCreateFields value={fineForm} onChange={setFineForm} owner={role === "Owner"} receipts={ownerReceiptFiles} onReceipts={setOwnerReceiptFiles} />}
              {createForm.reportType === "Payment" && <label className="block text-sm">{t("create.paymentScopeLabel")}<select value={paymentScope} onChange={event => setPaymentScope(event.target.value)} className="mt-1 w-full rounded-md border p-2"><option value="BookingDeposit">{t("create.paymentScopeDeposit")}</option><option value="PlatformCommission">{t("create.paymentScopeCommission")}</option></select><span className="mt-1 block text-sm text-amber-800">{t("create.paymentScopeHint")}</span></label>}
              <label className="block text-sm font-medium text-text-secondary">
                {t("create.descriptionLabel")}
                <textarea
                  required
                  rows={4}
                  value={createForm.description}
                  onChange={(event) => setCreateForm((prev) => ({ ...prev, description: event.target.value }))}
                  placeholder={t("create.descriptionPlaceholder")}
                  className="mt-1 w-full resize-y rounded-md border border-ui-border-strong px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                />
              </label>
              <div className="space-y-2">
                <p className="text-sm font-medium text-text-secondary">{t("create.evidenceLabel", { count: createEvidenceImages.length, max: MAX_EVIDENCE_IMAGES })}</p>
                <div className="flex flex-wrap gap-2">
                  {createEvidenceImages.map((image) => (
                    <div key={image.id} className="group relative h-20 w-20 overflow-hidden rounded-md border border-ui-border">
                      <button type="button" className="h-full w-full" aria-label={t("bookingGuide:view", { index: 1 })} onClick={() => setPreviewImage(image.previewUrl)}><img src={image.previewUrl} alt="Evidence" className="h-full w-full object-cover" /></button>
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
                  {t("common:cancel")}
                </Button>
                <Button type="submit" isLoading={isSubmitting} disabled={!createForm.bookingId || !createForm.description.trim()}>
                  <Send className="h-4 w-4" /> {t("create.submit")}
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
              <h3 className="text-lg font-bold text-text-primary">{t("confirmCreate.title")}</h3>
            </div>
            <p className="mt-3 text-sm text-text-secondary">
              {createForm.reportType === "TrafficFine"
                ? t("confirmCreate.trafficFineDescription")
                : t("confirmCreate.generalDescription")}
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <Button variant="secondary" onClick={() => setShowCreateConfirm(false)}>
                {t("common:cancel")}
              </Button>
              <Button variant="primary" onClick={() => void confirmCreateDispute()} isLoading={isSubmitting}>
                {t("confirmCreate.continue")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
