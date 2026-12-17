import { getEvidenceRounds } from "@/features/disputes/evidenceRounds";
import FilePhotoPreview from "@/components/common/FilePhotoPreview";
import ImagePreviewModal from "@/components/common/ImagePreviewModal";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import useDialogFocus from "@/hooks/useDialogFocus";
import OperationsHero from "@/components/operations/OperationsHero";
import { AlertTriangle, CalendarDays, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, ClipboardCheck, Eye, FileImage, FileText, FolderOpen, Gavel, History, Info, LockKeyhole, MessageSquare, RefreshCw, Search, Send, ShieldAlert, X } from "lucide-react";
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import DisputeEscalationForm from "@/features/disputes/DisputeEscalationForm";
import DisputeWorkflowSummary from "@/features/disputes/DisputeWorkflowSummary";
import DisputeConfirmationStatus from "@/features/disputes/DisputeConfirmationStatus";
import DisputeBookingDocuments from "@/features/disputes/DisputeBookingDocuments";
import DisputeBookingPicker from "@/features/disputes/DisputeBookingPicker";
import DisputeInspectionReview from "@/features/disputes/DisputeInspectionReview";
import DisputeEvidenceReference from "@/features/disputes/DisputeEvidenceReference";
import DisputePdfButton from "@/features/disputes/DisputePdfButton";
import DisputeCompensationEditor, { DisputeCompensationSummary } from "@/features/disputes/DisputeCompensationEditor";
import { compensationAllocation } from "@/features/disputes/compensationAllocation";
import { canParticipantEscalate, canStaffEscalate, canStaffHandle, getDisputeEvidenceProgress, hasDisputeReception, canRequestAdminReview, isAdminDispute } from "@/features/disputes/disputeWorkflow";
import { validateDisputeDecision } from "@/features/disputes/disputeDecisionValidation";
import { useDisputeUpdateListener } from "@/features/notifications/realtimeDisputes";
import TrafficFinePanel, { getTrafficFineStatusLabels } from "@/features/disputes/TrafficFinePanel";
import { MAX_EVIDENCE_IMAGES, isValidDisputeEvidence, validProofFiles } from "@/features/disputes/disputeEvidence";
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
import type { CompensationDirection, DisputeDetailResponse, DisputeListItem, DisputeListRequest, EvidenceRequestedFrom } from "@/features/disputes/types";
import { getApiErrorMessage } from "@/services/apiClient";
import { getFormatLocale } from "@/i18n/formatLocale";
import "@/features/disputes/disputeDetail.css";

const PAGE_SIZE = 10;
type PendingAction = "create" | "investigate" | "resolve" | "override" | "escalate" | "requestEvidence" | "submitEvidence" | "confirmExternal" | "close" | "accept" | "trafficFine";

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

function EvidenceSubmissions({ dispute, defaultOpen = false }: {
  dispute: DisputeDetailResponse;
  defaultOpen?: boolean;
}) {
  const { t } = useTranslation("disputes");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const rounds = useMemo(() => getEvidenceRounds(dispute), [dispute]);
  if (!rounds.length) return null;

  return (
    <section className="dispute-section">
      <h3 className="dispute-section-icon px-4 py-3 text-sm font-bold text-text-primary">
        <MessageSquare aria-hidden="true" />{t("detail.submissionsTitle")}
      </h3>
      {rounds.map((round, index) => {
        const key = round.requestedAt ?? "earlier";
        const open = expanded[key] ?? (defaultOpen && index === 0);
        return (
          <div key={key} className="border-t border-ui-border">
            <button type="button" aria-expanded={open} className="dispute-section-toggle"
              onClick={() => setExpanded(current => ({ ...current, [key]: !open }))}>
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-brand-700 dark:text-brand-300">
                  {round.number ? t("detail.evidenceRound", { number: round.number }) : t("detail.unmatchedEvidence")}
                </span>
                <span className="rounded-md bg-surface-subtle px-2 py-1 text-xs font-medium text-text-secondary">
                  {t("detail.responseCount", { count: round.submissions.length })}
                </span>
                {round.requestedAt && <time className="text-xs font-normal text-text-muted" dateTime={round.requestedAt}>{formatDateTime(round.requestedAt)}</time>}
              </span>
              <ChevronDown className={open ? "rotate-180" : ""} />
            </button>
            {open && (
              <div className="dispute-section-content space-y-3">
                {round.message && <p className="whitespace-pre-line break-words text-sm text-text-secondary">{round.message}</p>}
                {!round.submissions.length && <p className="text-xs text-text-muted">{t("detail.noEvidenceResponses")}</p>}
                {round.submissions.map((submission) => (
                  <div key={submission.id} className="rounded-lg bg-surface-base p-3 text-sm">
                    <div className="flex items-center justify-between">
                      <p className="font-semibold text-text-primary">{submission.submittedByName}</p>
                      <span className="text-xs text-text-muted">{formatAuditRole(submission.submittedRole)}</span>
                    </div>
                    <p className="mt-1 whitespace-pre-line text-text-secondary">{submission.message}</p>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      {evidenceList(submission.evidenceUrls).map(url => <a key={url} href={url} target="_blank" rel="noreferrer"><img src={url} loading="lazy" decoding="async" alt={t("detail.submissionImageAlt")} className="aspect-square w-full rounded-md object-cover" /></a>)}
                    </div>
                    <p className="mt-1 text-xs text-text-muted">{formatDateTime(submission.createdAt)}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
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
  const bookingCache = useRef(new Map<string, { loadedAt: number; result: Promise<BookingResponse[]> }>());
  const [selected, setSelected] = useState<DisputeDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailClosing, setDetailClosing] = useState(false);
  const [detailRefreshing, setDetailRefreshing] = useState(false);
  const [detailSection, setDetailSection] = useState<"documents" | "inspections" | "handling">("documents");
  const detailRequest = useRef(0);
  const detailRefreshRequest = useRef(0);
  const listRequest = useRef(0);
  const detailRef = useDialogFocus(!!selected || detailLoading, closeDetail);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState(() => searchParams.get("status") ?? "");
  const [typeFilter, setTypeFilter] = useState("");
  const [fineStatusFilter, setFineStatusFilter] = useState("");
  const [keywordDraft, setKeywordDraft] = useState(() => searchParams.get("keyword") ?? "");
  const [keyword, setKeyword] = useState(() => searchParams.get("keyword") ?? "");
  const [isLoading, setIsLoading] = useState(true);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const isSubmitting = pendingAction !== null;
  const [actionError, setActionError] = useState<string | null>(null);
  const [decisionAttempted, setDecisionAttempted] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [createEvidenceImages, setCreateEvidenceImages] = useState<EvidenceImage[]>([]);
  const [evidenceFiles, setEvidenceFiles] = useState<File[]>([]);
  const [evidenceReferenceId, setEvidenceReferenceId] = useState<number | null>(null);
  const [escalationReason, setEscalationReason] = useState("");
  const [paymentScope, setPaymentScope] = useState("BookingDeposit");
  const [paymentNote, setPaymentNote] = useState("");
  const [fineForm, setFineForm] = useState({ ...emptyTrafficFineForm });
  const [ownerReceiptFiles, setOwnerReceiptFiles] = useState<File[]>([]);
  const [showCreateConfirm, setShowCreateConfirm] = useState(false);
  const [showCreateFormModal, setShowCreateFormModal] = useState(false);
  const [task, setTask] = useState<"plan" | "more" | null>(null);
  const [objection, setObjection] = useState<string | null>(null);
  const [closeVersion, setCloseVersion] = useState<string | null>(null);
  const [openSections, setOpenSections] = useState<Set<string>>(new Set(["info", "actions", "settlement", "evidenceRequest", "resolution"]));

  const [createForm, setCreateForm] = useState({
    bookingId: searchParams.get("bookingId") ?? "",
    reportType: searchParams.get("reportType") ?? "Other",
    description: searchParams.get("description") ?? "",
    evidenceUrls: "",
  });
  const [actionForm, setActionForm] = useState({
    contactAuthoritiesIfUnresolved: false,
    resolution: "",
    compensationDirection: "NoCompensation" as CompensationDirection,
    compensationAmount: "",
    customerResponsibilityPercent: "100",
    ownerResponsibilityPercent: "0",
    evidenceRequestedFrom: "Customer" as EvidenceRequestedFrom,
    evidenceRequestMessage: "",
    evidenceMessage: "",
    evidenceUrls: "",
    adminCloseReason: "",
  });

  const createRef = useDialogFocus(showCreateFormModal, () => { if (!isSubmitting && !showCreateConfirm) setShowCreateFormModal(false); });
  const confirmRef = useDialogFocus(showCreateConfirm, () => { if (!isSubmitting) setShowCreateConfirm(false); });
  const isTrafficFineCreate = createForm.reportType === "TrafficFine";
  const selectedBooking = useMemo(() => bookings.find(booking => String(booking.id) === createForm.bookingId), [bookings, createForm.bookingId]);
  const disputeDeadline = showCreateFormModal && !isTrafficFineCreate && selectedBooking &&
    (selectedBooking.status === "Completed" || selectedBooking.status === "Returned")
    ? Date.parse(selectedBooking.completedAt ?? selectedBooking.returnedAt ?? "") + 48 * 60 * 60 * 1000
    : NaN;
  const [checkedAt, setCheckedAt] = useState(Date.now);
  const windowExpired = checkedAt > disputeDeadline;
  useEffect(() => {
    // The API checks the return report if neither booking timestamp is available.
    if (!Number.isFinite(disputeDeadline)) return;
    const now = Date.now();
    setCheckedAt(now);
    if (now > disputeDeadline || disputeDeadline - now >= 2_147_483_647) return;
    const timer = window.setTimeout(() => setCheckedAt(Date.now()), disputeDeadline - now + 1);
    return () => window.clearTimeout(timer);
  }, [disputeDeadline]);
  function checkDisputeDeadline() {
    const now = Date.now();
    if (!Number.isFinite(disputeDeadline) || now <= disputeDeadline) return true;
    setCheckedAt(now);
    return false;
  }
  const selectBooking = useCallback((bookingId: string) => setCreateForm(prev => ({ ...prev, bookingId })), []);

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

  function closeDetail() {
    if (isSubmitting || detailClosing) return;
    detailRequest.current++;
    setDetailClosing(true);
  }

  useEffect(() => {
    if (!detailClosing) return;
    const requestId = detailRequest.current;
    let cancelled = false;
    const transitions = detailRef.current?.getAnimations() ?? [];
    void Promise.allSettled(transitions.map(transition => transition.finished)).then(() => {
      if (cancelled || requestId !== detailRequest.current) return;
      setSelected(null);
      setDetailLoading(false);
      setDetailClosing(false);
    });
    return () => { cancelled = true; };
  }, [detailClosing, detailRef]);

  const load = useCallback(async (nextPage: number, status: string, search: string, background = false) => {
    const requestId = ++listRequest.current;
    if (!background) setIsLoading(true);
    try {
      const params: DisputeListRequest = { page: nextPage, pageSize: PAGE_SIZE };
      if (status) params.status = status;
      if (typeFilter) params.reportType = typeFilter;
      if (typeFilter === "TrafficFine" && fineStatusFilter) params.trafficFineStatus = fineStatusFilter;
      if (search) params.keyword = search;
      const fetchPage = isStaff || isAdmin ? getStaffDisputes : getMyDisputes;
      let result = await fetchPage(params);
      if (requestId !== listRequest.current) return;
      const lastPage = Math.max(1, Math.ceil(result.totalCount / PAGE_SIZE));
      if (nextPage > lastPage) {
        result = await fetchPage({ ...params, page: lastPage });
        if (requestId !== listRequest.current) return;
      }
      setItems(result.items);
      setTotalCount(result.totalCount);
      setTotalPages(result.totalPages ?? Math.ceil(result.totalCount / PAGE_SIZE));
      setPage(result.page);
    } catch {
      if (requestId !== listRequest.current) return;
      if (!background) {
        setItems([]);
        setTotalCount(0);
        setTotalPages(0);
      }
      showToast({ type: "error", title: t("toast.errorTitle"), message: t("errors.loadListFailed") });
    } finally {
      if (requestId === listRequest.current) setIsLoading(false);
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
        const statuses = isTrafficFineCreate ? ["Completed", "Returned", "Returning", "InProgress"] : ["Completed", "Returned", "Returning"];
        const groups = await Promise.all(statuses.map(status => {
          const key = `${user?.userId}:${role}:${status}`;
          const cached = bookingCache.current.get(key);
          if (cached && Date.now() - cached.loadedAt < 60_000) return cached.result;
          const result = (async () => {
            const loaded: BookingResponse[] = [];
            for (let bookingPage = 1; ; bookingPage++) {
              const result = await (role === "Owner" ? getOwnerBookings : getMyBookings)({ status, page: bookingPage, pageSize: 50 });
              loaded.push(...result.items);
              if (!result.items.length || loaded.length >= result.totalCount) return loaded;
            }
          })().catch(error => { bookingCache.current.delete(key); throw error; });
          bookingCache.current.set(key, { loadedAt: Date.now(), result });
          return result;
        }));
        if (cancelled) return;
        const loaded = [...new Map(groups.flat().map(booking => [booking.id, booking])).values()];
        loaded.sort((a, b) => +new Date(b.startDate) - +new Date(a.startDate));
        setBookings(loaded);
      } catch (error) {
        if (!cancelled) showToast({ type: "error", title: t("toast.errorTitle"), message: getApiErrorMessage(error, t("errors.loadBookingsFailed")) });
      } finally { if (!cancelled) setBookingsLoading(false); }
    })();
    return () => { cancelled = true; };
  }, [showCreateFormModal, canCreate, role, user?.userId, isTrafficFineCreate, t]);

  const openDetail = useCallback(async (id: number) => {
    const requestId = ++detailRequest.current;
    setDetailClosing(false);
    setDetailLoading(true);
    setDetailSection(canCreate ? "handling" : "documents");
    setSelected(null);
    setActionError(null);
    setDecisionAttempted(false);
    try {
      const detail = await getDisputeById(id);
      if (requestId !== detailRequest.current) return;
      setSelected(detail);
      setTask(null);
      setObjection(null);
      setCloseVersion(null);
      setOpenSections(new Set(["info", "actions", "settlement", "evidenceRequest", "resolution"]));
      setEvidenceFiles([]);
      setEvidenceReferenceId(null);
      setEscalationReason("");
      setPaymentNote(detail.paymentAdjustmentNote ?? "");
      setActionForm({
        contactAuthoritiesIfUnresolved: detail.contactAuthoritiesIfUnresolved ?? false,
        resolution: detail.resolution ?? "",
        compensationDirection: detail.compensationDirection ?? "NoCompensation",
        compensationAmount: detail.compensationTotalAmount != null ? String(detail.compensationTotalAmount) : detail.finalCompensationAmount != null ? String(detail.finalCompensationAmount) : "",
        customerResponsibilityPercent: String(detail.customerResponsibilityPercent ?? (detail.compensationDirection === "OwnerRefundsCustomer" ? 0 : 100)),
        ownerResponsibilityPercent: String(detail.ownerResponsibilityPercent ?? (detail.compensationDirection === "OwnerRefundsCustomer" ? 100 : 0)),
        evidenceRequestedFrom: detail.evidenceRequestedFrom ?? "Customer",
        evidenceRequestMessage: detail.evidenceRequestMessage ?? "",
        evidenceMessage: "",
        evidenceUrls: "",
        adminCloseReason: "",
      });
    } catch (error) {
      if (requestId === detailRequest.current) showToast({ type: "error", title: t("toast.errorTitle"), message: getApiErrorMessage(error, t("errors.loadDetailFailed")) });
    } finally {
      if (requestId === detailRequest.current) setDetailLoading(false);
    }
  }, [canCreate, t]);

  useEffect(() => {
    if (Number.isSafeInteger(linkedDisputeId) && linkedDisputeId > 0) void openDetail(linkedDisputeId);
  }, [linkedDisputeId, openDetail]);

  useEffect(() => {
    if (!selected || detailLoading) return;
    const panel = detailRef.current;
    if (panel && !panel.contains(document.activeElement)) panel.focus({ preventScroll: true });
  }, [selected, detailLoading, detailRef]);

  async function refreshDetail(silent = true) {
    if (!selected) return;
    const requestId = detailRequest.current;
    const refreshId = ++detailRefreshRequest.current;
    setDetailRefreshing(true);
    try {
      const latest = await getDisputeById(selected.id);
      if (requestId === detailRequest.current && refreshId === detailRefreshRequest.current) {
        setSelected(current => current?.id === latest.id && +new Date(current.updatedAt) <= +new Date(latest.updatedAt) ? latest : current);
      }
    } catch (error) {
      if (!silent) showToast({ type: "error", title: t("toast.errorTitle"), message: getApiErrorMessage(error, t("errors.loadDetailFailed")) });
    } finally {
      if (refreshId === detailRefreshRequest.current) setDetailRefreshing(false);
    }
  }

  useDisputeUpdateListener(({ disputeId }) => {
    if (isSubmitting || detailLoading) return;
    void load(page, statusFilter, keyword, true);
    if (!detailClosing && selected?.id === disputeId) void refreshDetail();
  });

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
    if (isSubmitting || bookingsLoading || !selectedBooking || !createForm.description.trim() || !checkDisputeDeadline()) return;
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
    if (!checkDisputeDeadline()) return;
    setPendingAction("create");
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
      bookingCache.current.clear();
      await openDetail(dispute.id);
      showToast({ type: "success", title: t("toast.createdTitle"), message: t("toast.createdMessage") });
      await load(1, statusFilter, keyword);
    } catch (error) {
      showToast({ type: "error", title: t("toast.errorTitle"), message: getApiErrorMessage(error, t("errors.createFailed")) });
    } finally {
      setPendingAction(null);
    }
  }

  function selectCreateEvidenceImages(files: FileList | null) {
    if (!files) return;

    const selectedFiles = Array.from(files);
    if (selectedFiles.length > MAX_EVIDENCE_IMAGES - createEvidenceImages.length) {
      showToast({ type: "error", title: t("toast.tooManyImagesTitle"), message: t("toast.tooManyImagesMessage", { max: MAX_EVIDENCE_IMAGES }) });
      return;
    }

    if (!selectedFiles.every(isValidDisputeEvidence)) {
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

  async function runAction(action: "investigate" | "resolve" | "override") {
    if (!selected || isSubmitting) return;
    if (action !== "investigate" && !hasReception) return;
    if (action !== "investigate") {
      setDecisionAttempted(true);
      setActionError(null);
      if (Object.keys(validateDisputeDecision(actionForm, paymentNote, selected)).length) return;
    }
    setPendingAction(action);
    setActionError(null);
    try {
      const allocation = compensationAllocation(Number(actionForm.compensationAmount), Number(actionForm.customerResponsibilityPercent));
      const hasCompensation = actionForm.compensationDirection !== "NoCompensation";
      const payload = {
        contactAuthoritiesIfUnresolved: actionForm.contactAuthoritiesIfUnresolved,
        resolution: actionForm.resolution.trim(),
        paymentAdjustmentNote: selected.reportType === "Payment" ? paymentNote : null,
        compensationDirection: actionForm.compensationDirection,
        settlementMethod: "ExternalOnly" as const,
        compensationAmount: !hasCompensation ? null : actionForm.compensationDirection === "CustomerPaysOwner" ? allocation?.customerAmount : allocation?.ownerAmount,
        compensationTotalAmount: hasCompensation ? Number(actionForm.compensationAmount) : null,
        customerResponsibilityPercent: hasCompensation ? Number(actionForm.customerResponsibilityPercent) : null,
        ownerResponsibilityPercent: hasCompensation ? Number(actionForm.ownerResponsibilityPercent) : null,
        updatedAt: selected.updatedAt,
      };
      const updated =
        action === "investigate" ? await investigateDispute(selected.id)
        : action === "resolve" ? await resolveDispute(selected.id, payload)
        : await adminOverrideDispute(selected.id, payload);

      setSelected(updated);
      setTask(null);
      showToast({ type: "success", title: t("toast.updatedTitle"), message: t("toast.updatedMessage") });
      await load(page, statusFilter, keyword, true);
    } catch (error) {
      setActionError(getApiErrorMessage(error, t("errors.updateFailed")));
      showToast({ type: "error", title: t("toast.errorTitle"), message: getApiErrorMessage(error, t("errors.updateFailed")) });
      await refreshDetail();
    } finally {
      setPendingAction(null);
    }
  }

  async function handoffToAdmin(reason: string) {
    if (!selected || isSubmitting || !reason.trim()) return;
    const review = !isStaff && canRequestAdminReview(selected, user?.userId);
    if (isStaff ? !canStaffEscalate(selected, user?.userId) : !review && !canParticipantEscalate(selected, user?.userId)) throw new Error(t("handoff.lockedHint"));
    setPendingAction("escalate");
    try {
      const updated = await escalateDispute(selected.id, {
        resolution: reason.trim(),
        agreementFailed: isStaff,
        ...(review && { requestAdminReview: true }),
        compensationDirection: "NoCompensation",
        settlementMethod: "ExternalOnly",
        updatedAt: selected.updatedAt,
      });
      setSelected(updated);
      setTask(null);
      setDecisionAttempted(false);
      setEscalationReason("");
      showToast({ type: "success", title: t(review ? "guide.reviewSent" : "handoff.successTitle"), message: t("handoff.successMessage") });
      await load(page, statusFilter, keyword, true);
    } catch (error) {
      await refreshDetail();
      throw error;
    } finally {
      setPendingAction(null);
    }
  }

  async function requestEvidence() {
    if (!selected || isSubmitting || !hasReception || !actionForm.evidenceRequestMessage.trim()) return;
    setPendingAction("requestEvidence");
    setActionError(null);
    try {
      const updated = await requestMoreDisputeEvidence(selected.id, {
        requestedFrom: actionForm.evidenceRequestedFrom,
        message: actionForm.evidenceRequestMessage.trim(),
        updatedAt: selected.updatedAt,
      });
      setSelected(updated);
      setTask(null);
      showToast({ type: "success", title: t("toast.evidenceRequestedTitle"), message: t("toast.evidenceRequestedMessage") });
      await load(page, statusFilter, keyword, true);
    } catch (error) {
      setActionError(getApiErrorMessage(error, t("errors.requestEvidenceFailed")));
      showToast({ type: "error", title: t("toast.errorTitle"), message: getApiErrorMessage(error, t("errors.requestEvidenceFailed")) });
      await refreshDetail();
    } finally {
      setPendingAction(null);
    }
  }

  async function submitEvidence() {
    if (!selected || isSubmitting) return;
    const reference = selected.inspectionReports.find(report => report.id === evidenceReferenceId);
    const referenceMessage = reference ? t("evidenceSubmit.referenceMessage", { type: reference.type === "CheckIn" ? "check-in" : "check-out", date: formatDateTime(reference.createdAt) }) : "";
    const message = [actionForm.evidenceMessage.trim(), referenceMessage].filter(Boolean).join("\n");
    if (!message && !evidenceFiles.length) return;
    setPendingAction("submitEvidence");
    try {
      const uploadedUrls = evidenceFiles.length ? await uploadDisputeEvidenceImages(evidenceFiles) : { urls: [], tokens: [] };
      const updated = await addDisputeEvidence(selected.id, {
        message,
        evidenceUrls: uploadedUrls.urls.join("\n") || null,
        evidenceUploadTokens: uploadedUrls.tokens,
        updatedAt: selected.updatedAt,
      });
      setSelected(updated);
      setTask(null);
      setEvidenceFiles([]);
      setEvidenceReferenceId(null);
      setActionForm((prev) => ({ ...prev, evidenceMessage: "", evidenceUrls: "" }));
      showToast({ type: "success", title: t("toast.evidenceSubmittedTitle"), message: t("toast.evidenceSubmittedMessage") });
      await load(page, statusFilter, keyword, true);
    } catch (error) {
      showToast({ type: "error", title: t("toast.errorTitle"), message: getApiErrorMessage(error, t("errors.submitEvidenceFailed")) });
      await refreshDetail();
    } finally {
      setPendingAction(null);
    }
  }

  async function confirmExternal() {
    if (!selected || isSubmitting) return;
    setPendingAction("confirmExternal");
    try {
      const updated = await confirmExternalSettlement(selected.id, selected.updatedAt);
      setSelected(updated);
      setTask(null);
      await load(page, statusFilter, keyword, true);
      showToast({
        type: "success",
        title: t("toast.settlementConfirmedTitle"),
        message: t("toast.settlementConfirmedMessage"),
      });
    } catch (error) {
      showToast({ type: "error", title: t("toast.errorTitle"), message: getApiErrorMessage(error, t("errors.confirmSettlementFailed")) });
      await refreshDetail();
    } finally {
      setPendingAction(null);
    }
  }

  async function forceClose() {
    if (!selected || isSubmitting || !hasReception || closeVersion !== selected.updatedAt || !actionForm.adminCloseReason.trim()) return;
    setPendingAction("close");
    try {
      const updated = await adminCloseDispute(selected.id, actionForm.adminCloseReason.trim(), selected.updatedAt);
      setSelected(updated);
      setTask(null);
      await load(page, statusFilter, keyword, true);
      showToast({ type: "success", title: t("toast.closedTitle"), message: t("toast.closedMessage") });
    } catch (error) {
      showToast({ type: "error", title: t("toast.errorTitle"), message: getApiErrorMessage(error, t("errors.closeFailed")) });
    } finally {
      setPendingAction(null);
    }
  }

  async function acceptResult() {
    if (!selected || isSubmitting) return;
    setPendingAction("accept");
    try {
      setSelected(await acceptDisputeResolution(selected.id, selected.updatedAt));
      showToast({ type: "success", title: t("toast.acceptedTitle"), message: t("toast.acceptedMessage") });
      await load(page, statusFilter, keyword, true);
    } catch (error) {
      showToast({ type: "error", title: t("toast.errorTitle"), message: getApiErrorMessage(error, t("errors.acceptResultFailed")) });
      await refreshDetail();
    } finally { setPendingAction(null); }
  }

  const partyRole = selected?.customerId === user?.userId ? "Customer" : selected?.ownerId === user?.userId ? "Owner" : null;
  const canHandle = !!selected && selected.reportType !== "TrafficFine" && selected.status !== "Resolved" && (isAdmin || (isStaff && canStaffHandle(selected, user?.userId)));
  const hasReception = !!selected && hasDisputeReception(selected, isAdmin ? "Admin" : isStaff ? "Staff" : "", user?.userId);
  const needsReception = canHandle && !hasReception;
  const evidenceProgress = selected ? getDisputeEvidenceProgress(selected) : null;
  const canIssueDecision = canHandle && (isAdmin || (["Investigating", "NeedMoreEvidence"].includes(selected.status) && !evidenceProgress?.blocking));
  const decisionErrors = decisionAttempted && selected ? validateDisputeDecision(actionForm, paymentNote, selected) : {};
  const requestedParty = partyRole && (selected?.evidenceRequestedFrom === "Both" || selected?.evidenceRequestedFrom === partyRole);

  const accepted = partyRole === "Customer" ? selected?.customerAccepted : selected?.ownerAccepted;
  const isPayer = (partyRole === "Customer") === (selected?.compensationDirection === "CustomerPaysOwner");
  const reviewing = selected && canRequestAdminReview(selected, user?.userId);
  const disagreeing = selected && objection === (selected.decisionIssuedAt || "fine") && !!objection;

  function fieldError(field: string) {
    return decisionErrors[field] ? <p id={`dispute-${field}-error`} className="mt-1 text-sm text-rose-700 dark:text-rose-300">{t(decisionErrors[field])}</p> : null;
  }

  function fieldA11y(field: string) {
    return { "aria-invalid": decisionErrors[field] ? true as const : undefined, "aria-describedby": decisionErrors[field] ? `dispute-${field}-error` : undefined };
  }

  function jumpToDetail(section: "documents" | "inspections" | "handling", nextAction = false) {
    const scroller = detailRef.current?.querySelector<HTMLElement>(
      ".dispute-detail-scroll",
    );
    const records = scroller?.querySelector<HTMLDetailsElement>(".dispute-records");
    if (section !== "handling" && records) records.open = true;
    const direct = nextAction && scroller?.querySelector<HTMLElement>("[data-dispute-task]");
    const target = direct || scroller?.querySelector<HTMLElement>(
      `[data-dispute-section="${section}"]`,
    );
    if (!scroller || !target) return;

    setDetailSection(section);
    if (section === "handling" && !canCreate) target.scrollTop = 0;

    const top =
      scroller.scrollTop +
      target.getBoundingClientRect().top -
      scroller.getBoundingClientRect().top -
      16;

    target.focus({ preventScroll: true });
    scroller.scrollTo({
      top: Math.max(0, top),
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-0 sm:px-6" style={{ contain: "inline-size" }}>
      {previewImage ? <ImagePreviewModal src={previewImage} onClose={() => setPreviewImage(null)} /> : null}
      <OperationsHero><section className="ops-hero-content flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="mt-1 max-w-full truncate text-3xl font-bold text-primary">{title}</h1>
          <p className="mt-1 max-w-2xl text-sm text-text-secondary">
            {t(isAdmin || isStaff ? "hero.operationsDescription" : "hero.description")}
          </p>
        </div>
        {canCreate && (
          <Button variant="primary" size="md" onClick={() => setShowCreateFormModal(true)} className="sm:self-center shrink-0">
            <ShieldAlert className="h-4 w-4" /> {t("hero.create")}
          </Button>
        )}
      </section></OperationsHero>

      <div className="space-y-6">
        {(isStaff || isAdmin) && <div role="group" aria-label={t("list.quickFilters")} className="flex flex-wrap gap-2">
          {["", "Open", "Investigating", "NeedMoreEvidence", "Escalated"].map(status => <Button key={status} type="button" size="sm" variant={statusFilter === status ? "primary" : "secondary"} aria-pressed={statusFilter === status} onClick={() => { if (status === statusFilter) return; setStatusFilter(status); setPage(1); }}>
            {status === "" ? t("list.statusAll") : status === "Escalated" ? t("list.awaitingAdmin") : statusLabels[status]}
          </Button>)}
        </div>}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label={t("list.statusFilterAria")}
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
                <col className="w-[24%]" />
                <col className="w-[13%]" />
                <col className="w-[14%]" />
                <col className="w-[10%]" />
                <col className="w-[8%]" />
              </colgroup>
              <thead className="border-b border-ui-border bg-surface-subtle text-xs font-bold text-text-primary">
                <tr>
                  <th className="whitespace-nowrap px-3 py-3">{t("list.colBooking")}</th>
                  <th className="whitespace-nowrap px-3 py-3">{t("list.colOpenedBy")}</th>
                  <th className="whitespace-nowrap px-3 py-3">{t("list.colContent")}</th>
                  <th className="whitespace-nowrap px-3 py-3">{t("list.colCreatedAt")}</th>
                  <th className="whitespace-nowrap px-3 py-3">{t("list.colStatus")}</th>
                  <th className="whitespace-nowrap px-3 py-3">{t("list.colStaff")}</th>
                  <th scope="col" className="sticky right-0 z-10 border-l border-ui-border bg-surface-subtle px-3 py-3 text-center">
                    <span className="sr-only">{t("list.viewDetail")}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ui-border">
                {items.map((item) => (
                  <tr key={item.id} className="transition-colors hover:bg-surface-base">
                    <td className="px-3 py-3 align-top">
                      <p className="truncate font-bold text-text-primary">{item.bookingCode}</p>
                      <p className="truncate text-xs text-text-muted">#{item.id}</p>
                    </td>
                    <td className="px-3 py-3 align-top text-text-secondary">
                      <p className="line-clamp-2">{item.openedByName}</p>
                    </td>
                    <td className="px-3 py-3 align-top">
                      <p className="font-bold text-text-primary">{problemLabels[item.reportType] ?? item.reportType}</p>
                      <p className="line-clamp-2 text-text-secondary">{item.description}</p>
                      {item.trafficFineAmount != null && <p className="mt-1 text-xs text-text-muted">{formatCurrency(item.trafficFineAmount)} · {t("list.dueAt", { date: formatDateTime(item.trafficFineDueAt) })}</p>}
                    </td>
                    <td className="px-3 py-3 align-top">
                      <TableTimestamp value={item.createdAt} />
                    </td>
                    <td className="px-3 py-3 align-top">
                      <span className={`inline-flex max-w-full whitespace-normal rounded-full px-2 py-0.5 text-xs font-bold ring-1 ring-inset ${statusColors[item.status] ?? "bg-surface-base text-text-secondary ring-slate-200"}`}>
                        {item.trafficFineStatus ? trafficFineStatusLabels[item.trafficFineStatus] ?? item.trafficFineStatus : statusLabels[item.status] ?? item.status}
                      </span>
                      {item.trafficFineStatus && item.status === "Escalated" && <p className="mt-1 text-xs text-text-muted">{statusLabels.Escalated}</p>}
                    </td>
                    <td className="px-3 py-3 align-top text-text-secondary">
                      <p className="line-clamp-2">{(isStaff || isAdmin) && isAdminDispute(item) ? t("workflow.admin") : item.assignedStaffName ?? t("list.unassigned")}</p>
                    </td>
                    <td className="sticky right-0 z-10 border-l border-ui-border bg-surface-card px-3 py-3 text-center align-top">
                      <Button type="button" variant="outline" size="icon" aria-label={t("list.viewDetail")} title={t("list.viewDetail")} aria-haspopup="dialog" className="shrink-0 text-brand-700 dark:text-brand-300" onClick={() => void openDetail(item.id)}>
                        <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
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
            <button type="button" aria-label={t("list.previousPage")} onClick={() => goToPage(page - 1)} disabled={isLoading || page <= 1} className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-ui-border-strong text-text-secondary transition-colors hover:bg-surface-base disabled:opacity-40">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-24 text-center text-sm font-medium text-text-secondary">{page}/{totalPages}</span>
            <button type="button" aria-label={t("list.nextPage")} onClick={() => goToPage(page + 1)} disabled={isLoading || page >= totalPages} className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-ui-border-strong text-text-secondary transition-colors hover:bg-surface-base disabled:opacity-40">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* Centered dispute workspace */}
      {(selected || detailLoading) && (
        createPortal(<div className="dispute-detail-modal fixed inset-0 z-[100] overflow-hidden" data-closing={detailClosing || undefined}>
          {/* Overlay */}
          <div
            className="dispute-modal-overlay absolute inset-0"
            onClick={closeDetail}
          />

          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-2 sm:p-5 lg:p-8">
            <div
              ref={detailRef}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-label={t("detail.drawerAria")}
              className="dispute-detail pointer-events-auto" data-layout={canCreate ? "participant" : "operations"}
              onClickCapture={detailClosing ? event => {
                event.preventDefault();
                event.stopPropagation();
              } : undefined}
            >
              {/* Header */}
              <header className="dispute-detail-header">
                <div className="dispute-detail-heading">
                  <div className="dispute-detail-eyebrow"><FolderOpen aria-hidden="true" /><span>{t("detail.title")}</span>{selected && <><ChevronRight aria-hidden="true" /><span>#{selected.id}</span><span className="dispute-case-status" data-status={selected.status}>{statusLabels[selected.status] ?? selected.status}</span></>}</div>
                  <h2>{selected ? problemLabels[selected.reportType] ?? selected.reportType : t("detail.loading")}</h2>
                  {selected && <div className="dispute-detail-meta"><span><FileText aria-hidden="true" /><strong>{selected.bookingCode}</strong></span><span className="dispute-detail-created"><CalendarDays aria-hidden="true" />{formatDateTime(selected.createdAt)}</span></div>}
                </div>
                <div className="dispute-detail-tools">
                {selected && <Button type="button" variant="ghost" size="icon" aria-label={t("detail.refresh")} title={t("detail.refresh")} disabled={isSubmitting || detailRefreshing} onClick={() => void refreshDetail(false)}>
                  <RefreshCw className={`h-4 w-4 ${detailRefreshing ? "motion-safe:animate-spin" : ""}`} />
                </Button>}
                <button
                  type="button"
                  aria-label={t("detail.closeAria")}
                  onClick={closeDetail}
                  disabled={isSubmitting}
                  className="inline-flex items-center justify-center transition-colors disabled:opacity-50"
                >
                  <X className="h-5 w-5" />
                </button>
                </div>
              </header>

               {selected && <nav aria-label={t("navigation.label")} className="dispute-detail-nav">
                 {(canCreate ? ["handling", "documents", "inspections"] as const : ["documents", "inspections", "handling"] as const).map(section => {
                   const Icon = section === "documents" ? FolderOpen : section === "inspections" ? FileImage : MessageSquare;
                   return <button key={section} type="button" aria-current={detailSection === section ? "location" : undefined} onClick={() => jumpToDetail(section, canCreate && section === "handling")}><Icon aria-hidden="true" />{t(`navigation.${section}`)}</button>;
                 })}
               </nav>}
               {/* Scrollable Content */}
               <div className="dispute-detail-scroll">
                {detailLoading ? <div role="status" aria-label={t("detail.loading")} className="dispute-detail-skeleton motion-safe:animate-pulse">
                  <span className="sr-only">{t("detail.loading")}</span>
                  <div className="h-36 rounded-lg bg-surface-subtle" />
                  <div className="h-48 rounded-lg bg-surface-subtle" />
                  <div className="h-32 rounded-lg bg-surface-subtle" />
                </div> : selected && <>
                <div className="dispute-detail-progress"><DisputeWorkflowSummary onHandle={() => {
                  setOpenSections(prev => new Set([...prev, "actions", "resolution", "settlement", "evidenceRequest"]));
                  requestAnimationFrame(() => jumpToDetail("handling", true));
                }} dispute={selected} role={role} userId={user?.userId} /></div>
                 <div className="dispute-case-grid">
             <div data-dispute-section="handling" tabIndex={-1} className="dispute-case-column">
             <div className="dispute-column-heading"><h3><MessageSquare aria-hidden="true" />{t("workspace.handling")}</h3>{canHandle && hasReception && <span className="dispute-received"><CheckCircle2 aria-hidden="true" />{t("workspace.received")}</span>}</div>
             {selected.reportType === "TrafficFine" && <TrafficFinePanel key={selected.id} dispute={selected} userId={user?.userId} role={role} onBusyChange={busy => setPendingAction(busy ? "trafficFine" : null)} onChange={detail => { setSelected(detail); void load(page, statusFilter, keyword, true); }} />}
             {/* Keep the recorded proposal beside handling and participant responses. */}
             {selected.resolution && (
               <div className="dispute-section" data-dispute-proposal>
                 <button type="button" aria-expanded={openSections.has("resolution")} onClick={() => toggleSection("resolution")} className="dispute-section-toggle">
                   <h3 className="dispute-section-icon"><ClipboardCheck aria-hidden="true" />{t(selected.status === "Investigating" || selected.status === "Escalated" || selected.status === "NeedMoreEvidence" || selected.adminCloseReason ? "guide.old" : "detail.resolutionTitle")}</h3>
                   <ChevronDown className={`h-4 w-4 text-emerald-400 transition-transform duration-200 ${openSections.has("resolution") ? "rotate-180" : ""}`} />
                 </button>
                 {openSections.has("resolution") && (
                   <div className="dispute-section-content space-y-3 text-sm">
                     <p className="whitespace-pre-line break-words text-text-secondary">{selected.resolution}</p>
                     {selected.contactAuthoritiesIfUnresolved && <div className="dispute-authority-note"><ShieldAlert aria-hidden="true" /><div><strong>{t("authorities.label")}</strong><p>{t("authorities.savedHint")}</p></div></div>}
                     {selected.reportType === "Payment" && (
                       <p className="whitespace-pre-line text-text-secondary"><strong>{t("detail.paymentAdjustmentNote")}</strong> {selected.paymentAdjustmentNote}</p>
                     )}
                     {selected.reportType === "TrafficFine" ? (
                       <p>{t("detail.trafficFineResolutionNote")}</p>
                     ) : (
                       <><p className="font-bold">{compensationDirectionLabels[selected.compensationDirection]}</p>
                         {selected.compensationDirection !== "NoCompensation" && <p className="font-bold">{t("detail.referenceCompensation")} {formatCurrency(selected.finalCompensationAmount)}</p>}
                         <DisputeCompensationSummary dispute={selected} />
                         <p className="rounded-md bg-surface-base p-3 text-text-secondary">{t("detail.proposalOnly")}</p></>
                     )}
                   </div>
                 )}
               </div>
             )}
             {/* --- Thao tác xử lý (Staff/Admin) --- */}
            {canHandle && (isAdmin || ["Open", "Investigating", "NeedMoreEvidence"].includes(selected.status)) && (
              <div className="dispute-section">
                <button type="button" aria-expanded={openSections.has("actions")} onClick={() => toggleSection("actions")} className="dispute-section-toggle">
                  <h3>{t("detail.actionsTitle")}</h3>
                  <ChevronDown className={`h-4 w-4 text-amber-400 transition-transform duration-200 ${openSections.has("actions") ? "rotate-180" : ""}`} />
                </button>
                {openSections.has("actions") && (
                   <div className="dispute-section-content space-y-4">
                   {actionError && <div role="alert" className="space-y-1 rounded-md bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950/30 dark:text-rose-200"><p>{actionError}</p><p>{t("handoff.draftPreserved")}</p></div>}
                   {Object.keys(decisionErrors).length > 0 && <p role="alert" className="rounded-md bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950/30 dark:text-rose-200">{t("validation.checkFields")}</p>}
                   {evidenceProgress?.blocking && <p className="rounded-md bg-surface-base p-3 text-sm text-text-secondary">{t(isAdmin ? "workflow.adminEvidenceOverride" : "workflow.waitForEvidence")}</p>}
                    {needsReception && <div className="dispute-reception">
                      <div className="dispute-reception-heading"><LockKeyhole aria-hidden="true" />{t("workspace.receptionTitle")}</div>
                      <p>{t(isAdmin ? "reception.adminLockedHint" : "reception.lockedHint")}</p>
                     <Button type="button" size="sm" onClick={() => void runAction("investigate")} isLoading={pendingAction === "investigate"} disabled={isSubmitting}>
                       <ClipboardCheck className="h-4 w-4" /> {t(isAdmin ? "detail.adminTakeover" : "detail.investigate")}
                     </Button>
                   </div>}
                    {hasReception && <fieldset disabled={isSubmitting} className="dispute-handling-form">
                    {!task && selected.resolution && !evidenceProgress?.blocking && <p className="dispute-task-hint">{t("guide.replace")}</p>}
                    <div className="dispute-task-options">
                      {canIssueDecision && <button type="button" aria-expanded={task === "plan"} onClick={() => setTask(task === "plan" ? null : "plan")}><Gavel aria-hidden="true" />{t("guide.plan")}</button>}
                      <button type="button" aria-expanded={task === "more"} onClick={() => setTask(task === "more" ? null : "more")}><MessageSquare aria-hidden="true" />{t("guide.more")}</button>
                    </div>
                    {canIssueDecision && task === "plan" && <>
                  <label className="block text-sm font-medium text-text-secondary">
                    {t("detail.resolutionLabel")}
                     <textarea
                       {...fieldA11y("resolution")}
                       rows={4}
                       placeholder={t("workspace.resolutionPlaceholder")}
                      value={actionForm.resolution}
                      onChange={(event) => setActionForm((prev) => ({ ...prev, resolution: event.target.value }))}
                      className="mt-1 w-full resize-y rounded-md border border-ui-border-strong px-3 py-2 text-sm text-text-secondary outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                     />
                     {fieldError("resolution")}
                   </label>
                  {selected.reportType === "Payment" && <label className="block text-sm font-medium">{t("detail.paymentNoteLabel")}<textarea {...fieldA11y("paymentNote")} aria-label={t("detail.paymentNoteAria")} rows={3} value={paymentNote} onChange={event => setPaymentNote(event.target.value)} className="mt-1 w-full rounded-md border border-ui-border-strong p-2" />{fieldError("paymentNote")}</label>}
                     <DisputeCompensationEditor value={actionForm} errors={decisionErrors} onChange={patch => setActionForm(prev => ({ ...prev, ...patch }))} />
                    <label className="dispute-choice">
                      <input type="checkbox" checked={actionForm.contactAuthoritiesIfUnresolved} onChange={event => setActionForm(prev => ({ ...prev, contactAuthoritiesIfUnresolved: event.target.checked }))} />
                      <span><strong>{t("authorities.label")}</strong><small>{t("authorities.hint")}</small></span>
                    </label>
                   <div className="dispute-form-note"><Info aria-hidden="true" /><p>{t("detail.proposalOnly")}</p></div>
                   <div className="dispute-decision-submit">
                     <Button type="button" size="sm" onClick={() => void runAction(isAdmin ? "override" : "resolve")} isLoading={pendingAction === "override" || pendingAction === "resolve"} disabled={isSubmitting}>
                       <Gavel className="h-4 w-4" /> {t(isAdmin ? "detail.adminOverride" : "detail.resolve")}
                     </Button>
                     <p>{t(isAdmin ? "workflow.adminDecisionHint" : "workflow.staffDecisionHint")}</p>
                   </div>
                   </>}
                   {task === "more" && <div className="dispute-evidence-request">
                    {selected.evidenceRequestedAt && <p className="dispute-task-hint">{t("guide.newRound")}</p>}
                    <p><MessageSquare aria-hidden="true" />{t("detail.evidenceRequestTitle")}</p>
                    <select
                      aria-label={t("detail.evidenceTargetAria")}
                      value={actionForm.evidenceRequestedFrom}
                      onChange={(event) => setActionForm((prev) => ({ ...prev, evidenceRequestedFrom: event.target.value as EvidenceRequestedFrom }))}
                      className="h-9 w-full rounded-md border border-ui-border-strong bg-surface-card px-3 text-sm"
                    >
                      {Object.entries(evidenceTargetLabels).map(([value, label]) => (
                        <option key={value} value={value}>{label}</option>
                      ))}
                    </select>
                    <textarea
                      aria-label={t("detail.evidenceRequestTitle")}
                      rows={2}
                      value={actionForm.evidenceRequestMessage}
                      onChange={(event) => setActionForm((prev) => ({ ...prev, evidenceRequestMessage: event.target.value }))}
                      placeholder={t("detail.evidenceRequestPlaceholder")}
                      className="w-full resize-y rounded-md border border-ui-border-strong px-3 py-2 text-sm"
                    />
                    <Button type="button" variant="secondary" size="sm" onClick={() => void requestEvidence()} isLoading={pendingAction === "requestEvidence"} disabled={isSubmitting || !actionForm.evidenceRequestMessage.trim()}>
                      {t("detail.evidenceRequestSubmit")}
                    </Button>
                  </div>}
                   </fieldset>}
                  </div>
             )}
               </div>
             )}
              {(isStaff || isAdmin) && (
                <EvidenceSubmissions key={`handling-submissions-${selected.id}`} dispute={selected} defaultOpen />
              )}
              {isStaff && selected.reportType !== "TrafficFine" && canStaffEscalate(selected, user?.userId) && <DisputeEscalationForm key={selected.id} disabled={isSubmitting || !hasReception} onSubmit={handoffToAdmin} />}

            {canCreate && partyRole && (selected.reportType === "TrafficFine" ? canParticipantEscalate(selected, user?.userId) : selected.status === "DecisionIssued") && (
              <section aria-label={t("decision.actionsTitle")} className="dispute-section dispute-party-actions">
                {selected.reportType !== "TrafficFine" && <>
                  <header><h3>{t("decision.title")}</h3><p>{t(accepted ? "guide.done" : "decision.reviewHint")}</p></header>
                  {selected.externalSettlementAmount > 0
                    ? <div className="dispute-transfer"><span>{t(isPayer ? "guide.paid" : "guide.received")}</span><strong>{formatCurrency(selected.externalSettlementAmount)}</strong></div>
                    : <p className="dispute-task-hint">{t("guide.noTransfer")}</p>}
                  <DisputeConfirmationStatus dispute={selected} />
                </>}
                {!accepted && !disagreeing && <div className="dispute-response-buttons">
                  {(reviewing || canParticipantEscalate(selected, user?.userId)) && <Button variant="secondary" disabled={isSubmitting} onClick={() => setObjection(selected.decisionIssuedAt || "fine")}>
                    {t("guide.disagree")}
                  </Button>}
                  {selected.reportType !== "TrafficFine" && <Button onClick={() => void acceptResult()} isLoading={pendingAction === "accept"} disabled={isSubmitting}>{t("decision.accept")}</Button>}
                </div>}
                {disagreeing && !accepted && <div className="dispute-party-review">
                  <p>{t("guide.reviewHint")}</p>
                  <label className="block text-sm">{t(reviewing ? "guide.reason" : "decision.escalateReasonLabel")}
                    <textarea value={escalationReason} disabled={isSubmitting} onChange={event => setEscalationReason(event.target.value)} placeholder={t("decision.reasonPlaceholder")} className="mt-2 w-full rounded-md border border-ui-border-strong p-2" />
                  </label>
                  <div className="dispute-response-buttons">
                    <Button variant="secondary" disabled={isSubmitting} onClick={() => setObjection(null)}>{t("guide.reset")}</Button>
                    <Button onClick={() => void handoffToAdmin(escalationReason).catch(error => showToast({ type: "error", title: t("toast.errorTitle"), message: getApiErrorMessage(error, t("errors.updateFailed")) }))} isLoading={pendingAction === "escalate"} disabled={isSubmitting || !escalationReason.trim()}>{t(reviewing ? "guide.review" : "decision.escalateDisagree")}</Button>
                  </div>
                </div>}
              </section>
            )}
            {/* --- Khách: Xác nhận quyết toán --- */}
            {canCreate && selected.reportType !== "TrafficFine" && selected.status === "AwaitingExternalSettlement" && (
              <div data-dispute-task tabIndex={-1} className="dispute-section">
                <button type="button" aria-expanded={openSections.has("settlement")} onClick={() => toggleSection("settlement")} className="dispute-section-toggle">
                  <h3 className="dispute-section-icon"><ClipboardCheck aria-hidden="true" />{t("settlementConfirm.title")}</h3>
                  <ChevronDown className={`h-4 w-4 text-fuchsia-400 transition-transform duration-200 ${openSections.has("settlement") ? "rotate-180" : ""}`} />
                </button>
                {openSections.has("settlement") && (
                  <div className="dispute-section-content space-y-3 text-sm">
                    {selected.compensationDirection === "CustomerPaysOwner" && partyRole === "Customer" && !selected.customerExternalConfirmed && <OwnerPaymentCard payment={selected.ownerPayment} />}
                    {selected.compensationDirection === "CustomerPaysOwner" && partyRole === "Customer" && !selected.customerExternalConfirmed && (
                      <p className="text-text-secondary">
                        {t("settlementConfirm.externalFullAmount", { amount: formatCurrency(selected.externalSettlementAmount) })}
                      </p>
                    )}
                    <p className="dispute-task-hint">{t("guide.settlement")}</p>
                    <DisputeConfirmationStatus dispute={selected} settlement />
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
              <div data-dispute-task tabIndex={-1} className="dispute-section">
                <button type="button" aria-expanded={openSections.has("evidenceRequest")} onClick={() => toggleSection("evidenceRequest")} className="dispute-section-toggle">
                  <h3 className="dispute-section-icon"><MessageSquare aria-hidden="true" />{t("evidenceSubmit.title")}</h3>
                  <ChevronDown className={`h-4 w-4 text-orange-400 transition-transform duration-200 ${openSections.has("evidenceRequest") ? "rotate-180" : ""}`} />
                </button>
                {openSections.has("evidenceRequest") && (
                  <div className="dispute-section-content space-y-3">
                    {selected.evidenceRequestMessage && <p className="whitespace-pre-line text-sm text-text-secondary">{selected.evidenceRequestMessage}</p>}
                    {evidenceProgress?.responded.has(partyRole) && <p className="rounded-md bg-surface-base p-3 text-sm text-text-secondary">{t("workflow.evidenceAlreadySent")}</p>}
                    {selected.inspectionReports.length > 0 && <DisputeEvidenceReference key={selected.id} reports={selected.inspectionReports} value={evidenceReferenceId} onChange={setEvidenceReferenceId} disabled={isSubmitting} formatDateTime={formatDateTime} />}
                    <textarea
                      rows={3}
                      aria-label={t("evidenceSubmit.messagePlaceholder")}
                      disabled={isSubmitting}
                      value={actionForm.evidenceMessage}
                      onChange={(event) => setActionForm((prev) => ({ ...prev, evidenceMessage: event.target.value }))}
                      placeholder={t("evidenceSubmit.messagePlaceholder")}
                      className="dispute-evidence-message"
                    />
                    <input type="file" multiple aria-label={t("create.evidenceLabel", { count: evidenceFiles.length, max: MAX_EVIDENCE_IMAGES })} disabled={isSubmitting || evidenceFiles.length >= MAX_EVIDENCE_IMAGES} className="dispute-evidence-upload" accept="image/jpeg,image/png,image/webp" onChange={event => {
                      const files = Array.from(event.target.files ?? []);
                      if (files.length + evidenceFiles.length > MAX_EVIDENCE_IMAGES || !files.every(isValidDisputeEvidence)) {
                        showToast({ type: "error", title: t("toast.invalidImagesLimitTitle"), message: t("toast.invalidImagesLimitMessage") });
                      } else setEvidenceFiles(current => [...current, ...files]);
                      event.target.value = "";
                    }} />
                    <FilePhotoPreview files={evidenceFiles} disabled={isSubmitting} onRemove={index => setEvidenceFiles(files => files.filter((_, i) => i !== index))} />
                    <Button type="button" size="sm" onClick={() => void submitEvidence()} isLoading={isSubmitting} disabled={!actionForm.evidenceMessage.trim() && evidenceFiles.length === 0 && !selected.inspectionReports.some(report => report.id === evidenceReferenceId)}>
                      {t("evidenceSubmit.submit")}
                    </Button>
                  </div>
                )}
              </div>
            )}

            {/* --- Admin: Cưỡng chế đóng --- */}
            {isAdmin && hasReception && selected.reportType !== "TrafficFine" && selected.status !== "Resolved" && (
              <div className="dispute-section dispute-danger">
                <button type="button" aria-expanded={openSections.has("adminClose")} onClick={() => { setCloseVersion(null); toggleSection("adminClose"); }} className="dispute-section-toggle">
                  <h3>{t("adminClose.title")}</h3>
                  <ChevronDown className={`h-4 w-4 text-red-400 transition-transform duration-200 ${openSections.has("adminClose") ? "rotate-180" : ""}`} />
                </button>
                {openSections.has("adminClose") && (
                  <fieldset disabled={isSubmitting || !hasReception} className="dispute-section-content space-y-3 disabled:opacity-50">
                    <p className="dispute-task-hint">{t("guide.closeHint")}</p>
                    <textarea aria-label={t("guide.closure")} rows={2} value={actionForm.adminCloseReason} onChange={(event) => { setCloseVersion(null); setActionForm((prev) => ({ ...prev, adminCloseReason: event.target.value })); }} placeholder={t("adminClose.reasonPlaceholder")} className="w-full rounded-md border border-red-200 px-3 py-2 text-sm" />
                    <label className="dispute-choice"><input type="checkbox" disabled={!actionForm.adminCloseReason.trim()} checked={closeVersion === selected.updatedAt} onChange={event => setCloseVersion(event.target.checked ? selected.updatedAt : null)} />{t("guide.confirmClose")}</label>
                    <Button type="button" variant="danger" size="sm" onClick={() => void forceClose()} isLoading={pendingAction === "close"} disabled={isSubmitting || closeVersion !== selected.updatedAt || !actionForm.adminCloseReason.trim()}>
                      {t("adminClose.submit")}
                    </Button>
                  </fieldset>
                )}
              </div>
            )}

            {/* --- Audit log --- */}
            {selected.auditLogs.length > 0 && (
              <div className="dispute-section">
                <button type="button" aria-expanded={openSections.has("audit")} onClick={() => toggleSection("audit")} className="dispute-section-toggle">
                  <h3 className="dispute-section-icon"><History aria-hidden="true" />{t("audit.title")}<span className="dispute-section-count">{selected.auditLogs.length}</span></h3>
                  <ChevronDown className={`h-4 w-4 text-text-muted transition-transform duration-200 ${openSections.has("audit") ? "rotate-180" : ""}`} />
                </button>
                {openSections.has("audit") && (
                  <div className="dispute-section-content">
                    <div className="relative pl-6 border-l-2 border-ui-border space-y-4 ml-1">
                      {selected.auditLogs.map((log) => (
                        <div key={log.id} className="relative group">
                          <div className="absolute -left-[31px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-brand-500 bg-surface-card" />
                          <p className="text-sm font-bold text-text-primary">{formatAuditAction(log.action)}</p>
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
                 <details key={selected.id} className="dispute-records" open={canCreate ? undefined : true}>
                   <summary><FolderOpen aria-hidden="true" />{t("workspace.record")}<ChevronDown aria-hidden="true" /></summary>
                 <div data-dispute-section="documents" tabIndex={-1} className="dispute-case-column">
                  <div className="dispute-column-heading"><h3><FolderOpen aria-hidden="true" />{t("workspace.record")}</h3></div>
                  {/* --- Thông tin cơ bản --- */}
                  <div className="dispute-section">
                    <button type="button" aria-expanded={openSections.has("info")} onClick={() => toggleSection("info")} className="dispute-section-toggle">
                      <span className="dispute-section-icon"><FileText aria-hidden="true" />{t("workspace.caseInfo")}</span>
                      <ChevronDown className={openSections.has("info") ? "rotate-180" : ""} />
                    </button>
                    {openSections.has("info") && (
                      <div className="dispute-section-content">
                        <div className="dispute-case-parties">
                          <div className="dispute-case-person">
                            <span aria-hidden="true" className="dispute-case-avatar">{selected.customerName.trim().split(/\s+/).slice(-2).map(part => part[0]).join("")}</span>
                            <div><p>{t("detail.infoCustomer")}</p><strong>{selected.customerName}</strong></div>
                          </div>
                          <div className="dispute-case-person">
                            <span aria-hidden="true" className="dispute-case-avatar">{selected.ownerName.trim().split(/\s+/).slice(-2).map(part => part[0]).join("")}</span>
                            <div><p>{t("detail.infoOwner")}</p><strong>{selected.ownerName}</strong></div>
                          </div>
                        </div>
                        <div className="dispute-case-description">
                          <p>{t("detail.infoDescription")}</p>
                          <p>{selected.description}</p>
                        </div>
                        <p className="dispute-case-opened"><CalendarDays aria-hidden="true" />{t("workspace.openedAt", { date: formatDateTime(selected.createdAt) })}</p>
                      </div>
                    )}
                  </div>

            {/* --- Bằng chứng ban đầu --- */}
            {evidenceList(selected.evidenceUrls).length > 0 && (
              <div className="dispute-section">
                <button type="button" aria-expanded={openSections.has("evidence")} onClick={() => toggleSection("evidence")} className="dispute-section-toggle">
                  <h3 className="dispute-section-icon"><FileImage aria-hidden="true" />{t("detail.initialEvidence")}<span className="dispute-section-count">{evidenceList(selected.evidenceUrls).length}</span></h3>
                  <ChevronDown className={`h-4 w-4 text-text-muted transition-transform duration-200 ${openSections.has("evidence") ? "rotate-180" : ""}`} />
                </button>
                {openSections.has("evidence") && (
                  <div className="dispute-section-content">
                    <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                      {evidenceList(selected.evidenceUrls).map((url) => (
                        <button type="button" key={url} onClick={() => setPreviewImage(url)} className="group block overflow-hidden rounded-lg border border-ui-border" aria-label={t("workspace.zoomEvidence")}>
                          <img src={url} loading="lazy" decoding="async" alt={t("detail.initialEvidence")} className="aspect-square w-full object-cover transition-transform group-hover:scale-105" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

             <DisputeBookingDocuments key={selected.bookingId} bookingId={selected.bookingId} />
             <div data-dispute-section="inspections" tabIndex={-1} className="outline-none"><DisputeInspectionReview key={selected.id} reports={selected.inspectionReports} /></div>

            {/* --- Phản hồi bằng chứng --- */}
            <EvidenceSubmissions key={selected.id} dispute={selected} defaultOpen={canCreate} />

             </div>
                 </details>
                 </div>
                 </>}
              </div>
              {selected && <footer className="dispute-detail-footer"><span><History aria-hidden="true" />{t("workspace.updatedAt", { date: formatDateTime(selected.updatedAt) })}</span><div className="dispute-footer-actions"><span className="dispute-escape-hint"><kbd>Esc</kbd>{t("workspace.escapeHint")}</span><DisputePdfButton key={selected.id} disputeId={selected.id} disabled={isSubmitting || detailRefreshing} /></div></footer>}
            </div>
          </div>
        </div>, document.body)
      )}

      {showCreateFormModal && (
        createPortal(<div className="dispute-modal-overlay dispute-create-overlay fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5">
          <div ref={createRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t("create.title")} aria-describedby="dispute-create-hint" className="dispute-create">
            <header className="dispute-create-header">
              <span className="dispute-create-header-icon"><ClipboardCheck aria-hidden="true" /></span>
              <div className="dispute-create-heading"><h3>{t("create.title")}</h3><p id="dispute-create-hint">{t("create.hint")}</p></div>
              <button type="button" aria-label={t("detail.closeAria")} disabled={isSubmitting} onClick={() => setShowCreateFormModal(false)} className="ui-icon-button text-text-muted hover:text-text-secondary">
                <X className="h-5 w-5" />
              </button>
            </header>
            <form onSubmit={handleCreateClick} className="dispute-create-form">
              <div className="dispute-create-scroll">
                <fieldset disabled={isSubmitting} className="dispute-create-fields">
                  <DisputeBookingPicker bookings={bookings} loading={bookingsLoading} value={createForm.bookingId} onChange={selectBooking} />
                   {(() => {
                     const booking = selectedBooking;
                     return booking ? <dl className="dispute-booking-facts grid gap-3 rounded-xl border border-ui-border bg-surface-base p-4 text-sm sm:grid-cols-2">
                       <div className="sm:col-span-2"><dt className="text-xs text-text-muted">{t("create.vehicleLabel")}</dt><dd className="mt-1 font-semibold">{booking.vehicleName || t("create.vehicleFallback")}{booking.vehicleDetails?.licensePlate ? ` · ${booking.vehicleDetails.licensePlate}` : ""}</dd></div>
                       <div><dt className="text-xs text-text-muted">{t("create.pickupAt")}</dt><dd className="mt-1 tabular-nums">{formatDateTime(booking.startDate)}</dd></div>
                       <div><dt className="text-xs text-text-muted">{t("create.returnAt")}</dt><dd className="mt-1 tabular-nums">{formatDateTime(booking.endDate)}</dd></div>
                       <div><dt className="text-xs text-text-muted">{t("create.bookedAt")}</dt><dd className="mt-1 tabular-nums">{formatDateTime(booking.createdAt)}</dd></div>
                       <div><dt className="text-xs text-text-muted">{t("create.pickupAddress")}</dt><dd className="mt-1">{booking.pickupAddress || "—"}</dd></div>
                     </dl> : !bookingsLoading && bookings.length === 0 ? <p className="text-sm text-text-muted">{t("create.noBookings")}</p> : null;
                   })()}
                  <label className="dispute-create-field">
                    {t("create.typeLabel")}
                    <select
                      value={createForm.reportType}
                      aria-label={t("create.typeAria")}
                      onChange={(event) => setCreateForm((prev) => ({ ...prev, reportType: event.target.value }))}
                    >
                      {Object.entries(problemLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </label>
                  {!isTrafficFineCreate && (windowExpired
                    ? <p role="alert" className="text-sm text-red-600">{t("create.windowExpired")}</p>
                    : <p className="text-sm text-amber-800">{t(createForm.reportType === "Damage" ? "create.damageHint" : "create.windowHint")}</p>)}
                  {createForm.reportType === "Accident" && !windowExpired && <p className="text-sm">{t("create.accidentHint")}</p>}
                  {createForm.reportType === "TrafficFine" && <TrafficFineCreateFields value={fineForm} onChange={setFineForm} owner={role === "Owner"} receipts={ownerReceiptFiles} onReceipts={setOwnerReceiptFiles} />}
                  {createForm.reportType === "Payment" && <label className="block text-sm">{t("create.paymentScopeLabel")}<select value={paymentScope} onChange={event => setPaymentScope(event.target.value)} className="mt-1 w-full rounded-md border p-2"><option value="BookingDeposit">{t("create.paymentScopeDeposit")}</option><option value="PlatformCommission">{t("create.paymentScopeCommission")}</option></select><span className="mt-1 block text-sm text-amber-800">{t("create.paymentScopeHint")}</span></label>}
                  <label className="dispute-create-field">
                    {t("create.descriptionLabel")}
                    <textarea
                      required
                      rows={4}
                      value={createForm.description}
                      onChange={(event) => setCreateForm((prev) => ({ ...prev, description: event.target.value }))}
                      placeholder={t("create.descriptionPlaceholder")}
                    />
                  </label>
                  <div className="dispute-create-evidence">
                    <p className="dispute-create-label">{t("create.evidenceLabel", { count: createEvidenceImages.length, max: MAX_EVIDENCE_IMAGES })}</p>
                    <div className="flex flex-wrap gap-2">
                      {createEvidenceImages.map((image) => (
                        <div key={image.id} className="dispute-create-thumbnail group relative overflow-hidden rounded-md border border-ui-border">
                          <button type="button" className="h-full w-full" aria-label={t("bookingGuide:view", { index: 1 })} onClick={() => setPreviewImage(image.previewUrl)}><img src={image.previewUrl} alt="Evidence" className="h-full w-full object-cover" /></button>
                          <button
                            type="button"
                            aria-label={t("create.removeEvidence")}
                            onClick={() => removeCreateEvidenceImage(image.id)}
                            className="absolute right-0 top-0 flex h-5 w-5 items-center justify-center rounded bg-slate-950/70 text-white"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                      {createEvidenceImages.length < MAX_EVIDENCE_IMAGES && (
                        <label className="dispute-create-upload">
                          <FileImage aria-hidden="true" className="h-5 w-5" />
                          {t("create.addEvidence")}
                          <input type="file" aria-label={t("create.addEvidence")} multiple accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => { selectCreateEvidenceImages(event.target.files); event.target.value = ""; }} />
                        </label>
                      )}
                    </div>
                    <p className="dispute-create-evidence-hint">{t("create.evidenceHint")}</p>
                  </div>
                </fieldset>
              </div>
              <footer className="dispute-create-footer">
                <Button type="button" size="sm" variant="secondary" disabled={isSubmitting} onClick={() => setShowCreateFormModal(false)}>
                  {t("common:cancel")}
                </Button>
                <Button type="submit" size="sm" isLoading={isSubmitting} disabled={isSubmitting || bookingsLoading || !selectedBooking || windowExpired || !createForm.description.trim()}>
                  <Send className="h-4 w-4" /> {t("create.submit")}
                </Button>
              </footer>
            </form>
          </div>
        </div>, document.body)
      )}

      {showCreateConfirm && (
        createPortal(<div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/50 p-4">
          <div ref={confirmRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t("confirmCreate.title")} className="dispute-create-confirm w-full max-w-md rounded-xl bg-surface-card p-5 shadow-xl">
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-6 w-6 text-amber-500" />
              <h3 className="text-base font-semibold text-text-primary">{t("confirmCreate.title")}</h3>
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
        </div>, document.body)
      )}
    </div>
  );
}
