import { getEvidenceRounds } from "@/features/disputes/evidenceRounds";
import { formatVietnamDateTime } from "@/utils/formatDate";
import FilePhotoPreview from "@/components/common/FilePhotoPreview";
import ImagePreviewModal from "@/components/common/ImagePreviewModal";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import useDialogFocus from "@/hooks/useDialogFocus";
import OperationsHero from "@/components/operations/OperationsHero";
import { AlertTriangle, CalendarDays, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, ClipboardCheck, Eye, FileImage, FileText, FolderOpen, Gavel, History, Info, LockKeyhole, MessageSquare, RefreshCw, Search, Send, ShieldAlert, X } from "lucide-react";
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import DisputeEscalationForm from "@/features/disputes/DisputeEscalationForm";
import DisputeConfirmationStatus from "@/features/disputes/DisputeConfirmationStatus";
import DisputeBookingDocuments from "@/features/disputes/DisputeBookingDocuments";
import DisputeBookingPicker from "@/features/disputes/DisputeBookingPicker";
import DisputeInspectionReview from "@/features/disputes/DisputeInspectionReview";
import DisputeEvidenceReference from "@/features/disputes/DisputeEvidenceReference";
import DisputePdfButton from "@/features/disputes/DisputePdfButton";
import FormDropdown from "@/components/common/FormDropdown";
import OperationsFilterDropdown from "@/components/operations/OperationsFilterDropdown";
import DisputeCompensationEditor, { DisputeCompensationSummary } from "@/features/disputes/DisputeCompensationEditor";
import { compensationAllocation } from "@/features/disputes/compensationAllocation";
import { canParticipantEscalate, canStaffEscalate, canStaffHandle, getDisputeEvidenceProgress, hasDisputeReception, canRequestAdminReview, isAdminDispute } from "@/features/disputes/disputeWorkflow";
import { validateDisputeDecision } from "@/features/disputes/disputeDecisionValidation";
import { useDisputeUpdateListener } from "@/features/notifications/realtimeDisputes";
import TrafficFinePanel, { getTrafficFineStatusLabels } from "@/features/disputes/TrafficFinePanel";
import { MAX_EVIDENCE_IMAGES, isValidDisputeEvidence, validProofFiles } from "@/features/disputes/disputeEvidence";
import OwnerPaymentCard from "@/features/disputes/OwnerPaymentCard";
import TrafficFineCreateFields, { emptyTrafficFineForm } from "@/features/disputes/TrafficFineCreateFields";
import { formatAuditAction, formatAuditRole, parseAuditDetailEntries } from "@/features/admin/auditLogLabels";
import { Link, useSearchParams, useLocation } from "react-router-dom";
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
  withdrawDispute,
  withdrawalErrorMessage,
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
type PendingAction = "withdraw" | "create" | "investigate" | "resolve" | "override" | "escalate" | "requestEvidence" | "submitEvidence" | "confirmExternal" | "close" | "accept" | "trafficFine";

type EvidenceImage = {
  id: string;
  file: File;
  previewUrl: string;
};

const statusColors: Record<string, string> = {
  Open: "bg-blue-100 text-blue-800 ring-blue-300 dark:bg-blue-950/70 dark:text-blue-200 dark:ring-blue-700",
  Investigating: "bg-amber-100 text-amber-900 ring-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:ring-amber-700",
  NeedMoreEvidence: "bg-orange-100 text-orange-900 ring-orange-300 dark:bg-orange-950/70 dark:text-orange-200 dark:ring-orange-700",
  DecisionIssued: "bg-sky-100 text-sky-900 ring-sky-300 dark:bg-sky-950/70 dark:text-sky-200 dark:ring-sky-700",
  AwaitingExternalSettlement: "bg-fuchsia-100 text-fuchsia-900 ring-fuchsia-300 dark:bg-fuchsia-950/70 dark:text-fuchsia-200 dark:ring-fuchsia-700",
  Escalated: "bg-violet-100 text-violet-900 ring-violet-300 dark:bg-violet-950/70 dark:text-violet-200 dark:ring-violet-700",
  Resolved: "bg-emerald-100 text-emerald-900 ring-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-200 dark:ring-emerald-700",
};

const statusDots: Record<string, string> = {
  Open: "bg-blue-600 dark:bg-blue-400",
  Investigating: "bg-amber-500 dark:bg-amber-400",
  NeedMoreEvidence: "bg-orange-600 dark:bg-orange-400",
  DecisionIssued: "bg-sky-600 dark:bg-sky-400",
  AwaitingExternalSettlement: "bg-fuchsia-600 dark:bg-fuchsia-400",
  Escalated: "bg-violet-600 dark:bg-violet-400",
  Resolved: "bg-emerald-600 dark:bg-emerald-400",
};

const fineStatusColors: Record<string, string> = {
  Submitted: "bg-blue-100 text-blue-800 ring-blue-300 dark:bg-blue-950/70 dark:text-blue-200 dark:ring-blue-700",
  AwaitingCustomerResponse: "bg-amber-100 text-amber-900 ring-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:ring-amber-700",
  ResponsibilityDisputed: "bg-orange-100 text-orange-900 ring-orange-300 dark:bg-orange-950/70 dark:text-orange-200 dark:ring-orange-700",
  AwaitingPayment: "bg-fuchsia-100 text-fuchsia-900 ring-fuchsia-300 dark:bg-fuchsia-950/70 dark:text-fuchsia-200 dark:ring-fuchsia-700",
  PaymentProofSubmitted: "bg-sky-100 text-sky-900 ring-sky-300 dark:bg-sky-950/70 dark:text-sky-200 dark:ring-sky-700",
  Resolved: "bg-emerald-100 text-emerald-900 ring-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-200 dark:ring-emerald-700",
  Rejected: "bg-rose-100 text-rose-900 ring-rose-300 dark:bg-rose-950/70 dark:text-rose-200 dark:ring-rose-700",
};

const fineStatusDots: Record<string, string> = {
  Submitted: "bg-blue-600 dark:bg-blue-400",
  AwaitingCustomerResponse: "bg-amber-500 dark:bg-amber-400",
  ResponsibilityDisputed: "bg-orange-600 dark:bg-orange-400",
  AwaitingPayment: "bg-fuchsia-600 dark:bg-fuchsia-400",
  PaymentProofSubmitted: "bg-sky-600 dark:bg-sky-400",
  Resolved: "bg-emerald-600 dark:bg-emerald-400",
  Rejected: "bg-rose-600 dark:bg-rose-400",
};

function formatDateTime(value?: string | null) {
  return formatVietnamDateTime(value, "-");
}

function evidenceList(value?: string | null) {
  if (!value) return [];
  return value.split(/[\n,]+/).map((item) => item.trim()).filter(Boolean);
}

function formatCurrency(value?: number | null) {
  if (value == null) return "-";
  return value.toLocaleString(getFormatLocale()) + "đ";
}

function EvidenceSubmissions({ dispute, defaultOpen = false, onPreviewImage }: {
  dispute: DisputeDetailResponse;
  defaultOpen?: boolean;
  onPreviewImage?: (url: string) => void;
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
        const open = expanded[key] ?? (defaultOpen && (index === 0 || round.submissions.length > 0));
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
                {round.submissions.map((submission) => {
                  const urls = evidenceList(submission.evidenceUrls);
                  return (
                    <div key={submission.id} className="rounded-lg bg-surface-base p-3 text-sm">
                      <div className="flex items-center justify-between">
                        <p className="font-semibold text-text-primary">{submission.submittedByName}</p>
                        <span className="text-xs text-text-muted">{formatAuditRole(submission.submittedRole)}</span>
                      </div>
                      {submission.message && <p className="mt-1 whitespace-pre-line text-text-secondary">{submission.message}</p>}
                      {urls.length > 0 && (
                        <div className="mt-2 grid grid-cols-3 gap-2">
                          {urls.map((url, idx) => onPreviewImage ? (
                            <button
                              key={url}
                              type="button"
                              onClick={() => onPreviewImage(url)}
                              className="group overflow-hidden rounded-md border border-ui-border bg-surface-subtle text-left transition-colors hover:border-primary"
                              aria-label={t("workspace.zoomEvidence")}
                            >
                              <img src={url} loading="lazy" decoding="async" alt={`${t("detail.submissionImageAlt")} #${idx + 1}`} className="aspect-square w-full object-cover transition-transform group-hover:scale-105" />
                            </button>
                          ) : (
                            <a key={url} href={url} target="_blank" rel="noreferrer"><img src={url} loading="lazy" decoding="async" alt={t("detail.submissionImageAlt")} className="aspect-square w-full rounded-md object-cover" /></a>
                          ))}
                        </div>
                      )}
                      <p className="mt-1.5 text-xs tabular-nums text-text-muted">{formatDateTime(submission.createdAt)}</p>
                    </div>
                  );
                })}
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
  const [searchParams, setSearchParams] = useSearchParams();
  const linkedDisputeId = Number(searchParams.get("disputeId"));
  const activeDetailIdRef = useRef<number | null>(null);
  const activeRole = useAuthStore((state) => state.activeRole);
  const user = useAuthStore((state) => state.user);
  const location = useLocation();
  const role = getRoleFromPath(location.pathname) ?? activeRole ?? user?.roles[0] ?? "Customer";
  const isStaff = role === "Staff";
  const isAdmin = role === "Admin";
  const canCreate = role === "Customer" || role === "Owner";
  const bookingDetailPath = (bookingId: number) => {
    const prefix = isAdmin ? "/admin" : isStaff ? "/staff" : role === "Owner" ? "/owner" : "/customer";
    return `${prefix}/bookings/${bookingId}`;
  };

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
  const detailRef = useRef<HTMLDivElement>(null);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState(() => searchParams.get("status") ?? "");
  const [typeFilter, setTypeFilter] = useState("");
  const [fineStatusFilter, setFineStatusFilter] = useState("");
  const [keywordDraft, setKeywordDraft] = useState(() => searchParams.get("keyword") ?? "");
  const [keyword, setKeyword] = useState(() => searchParams.get("keyword") ?? "");
  const [isLoading, setIsLoading] = useState(true);
  const [withdrawId, setWithdrawId] = useState<number | null>(null);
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
  const [createStep, setCreateStep] = useState<1 | 2 | 3>(1);
  const [detailTab, setDetailTab] = useState<"overview" | "inspection" | "contract" | "audit">("overview");
  const [opsTab, setOpsTab] = useState<"plan" | "more" | "escalate" | "close">("plan");
  const [task, setTask] = useState<"plan" | "more" | null>(null);
  const [objection, setObjection] = useState<string | null>(null);
  const [closeVersion, setCloseVersion] = useState<string | null>(null);
  const [openSections, setOpenSections] = useState<Set<string>>(new Set(["info", "actions", "settlement", "evidenceRequest", "resolution"]));

  useEffect(() => {
    if (selected?.id) {
      setDetailTab("overview");
      setOpsTab("plan");
    }
  }, [selected?.id]);

  function needsMyAction(item: DisputeListItem): boolean {
    if (item.status === "Resolved") return false;
    if (isStaff && !isAdminDispute(item)) {
      return item.status === "Open" || item.status === "Investigating" || item.trafficFineStatus === "Submitted" || item.trafficFineStatus === "PaymentProofSubmitted";
    }
    if (isAdmin) {
      return item.status === "Escalated" || item.status === "Open" || item.trafficFineStatus === "PaymentProofSubmitted";
    }
    const isCust = user?.userId === item.customerId;
    const isOwn = user?.userId === item.ownerId;
    if (item.reportType === "TrafficFine") {
      if (isCust && (item.trafficFineStatus === "AwaitingCustomerResponse" || item.trafficFineStatus === "AwaitingPayment")) return true;
      if (isOwn && (item.trafficFineStatus === "PaymentProofSubmitted" || item.trafficFineStatus === "AwaitingOwnerRejectionReview")) return true;
      return false;
    }
    if (item.status === "NeedMoreEvidence") {
      if (isCust && (item.evidenceRequestedFrom === "Customer" || item.evidenceRequestedFrom === "Both")) return true;
      if (isOwn && (item.evidenceRequestedFrom === "Owner" || item.evidenceRequestedFrom === "Both")) return true;
    }
    if (item.status === "DecisionIssued") {
      if (isCust && !item.customerAccepted) return true;
      if (isOwn && !item.ownerAccepted) return true;
    }
    if (item.status === "AwaitingExternalSettlement") {
      if (isCust && !item.customerExternalConfirmed) return true;
      if (isOwn && !item.ownerExternalConfirmed) return true;
    }
    return false;
  }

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
  useEffect(() => {
    if (!showCreateFormModal) return;
    const plate = (selectedBooking?.vehicleLicensePlate ?? selectedBooking?.vehicleDetails?.licensePlate ?? "").trim();
    if (!plate) return;
    setFineForm(prev => (prev.licensePlate === plate ? prev : { ...prev, licensePlate: plate }));
  }, [showCreateFormModal, selectedBooking?.id, selectedBooking?.vehicleLicensePlate, selectedBooking?.vehicleDetails?.licensePlate]);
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
    activeDetailIdRef.current = null;
    if (searchParams.has("disputeId")) {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.delete("disputeId");
        return next;
      }, { replace: true });
    }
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
    activeDetailIdRef.current = id;
    setSearchParams((prev) => {
      if (prev.get("disputeId") === String(id)) return prev;
      const next = new URLSearchParams(prev);
      next.set("disputeId", String(id));
      return next;
    }, { replace: true });
    setWithdrawId(null);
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
  }, [canCreate, setSearchParams, t]);

  useEffect(() => {
    if (Number.isSafeInteger(linkedDisputeId) && linkedDisputeId > 0 && activeDetailIdRef.current !== linkedDisputeId) {
      void openDetail(linkedDisputeId);
    }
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

  async function withdrawCase() {
    if (!selected || isSubmitting || withdrawId !== selected.id) return;
    setPendingAction("withdraw");
    try {
      const updated = await withdrawDispute(selected.id, selected.updatedAt);
      setSelected(current => current?.id === updated.id ? updated : current);
      showToast({ type: "success", title: t("withdraw.done"), message: updated.bookingCode });
      await load(page, statusFilter, keyword, true);
    } catch (err) {
      showToast({ type: "error", title: t("toast.errorTitle"), message: withdrawalErrorMessage(err) });
      await refreshDetail();
    } finally { setWithdrawId(null); setPendingAction(null); }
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

  const needsActionCount = useMemo(() => items.filter(needsMyAction).length, [items, role, user?.userId]);
  const activePageCount = useMemo(() => items.filter((item) => item.status !== "Resolved").length, [items]);
  const finePageCount = useMemo(() => items.filter((item) => item.reportType === "TrafficFine" && item.status !== "Resolved").length, [items]);
  const isDetailView = Boolean(selected || detailLoading);

  const inspectionPhotoCount = useMemo(
    () => (selected?.inspectionReports ?? []).reduce((sum, rep) => sum + (rep.images?.length ?? 0), 0),
    [selected?.inspectionReports],
  );

  return (
    <div className="mx-auto w-full max-w-[1360px] space-y-5 px-0 sm:px-5" style={{ contain: "inline-size" }}>
      {previewImage ? <ImagePreviewModal src={previewImage} onClose={() => setPreviewImage(null)} /> : null}

      {/* ==================== LIST VIEW (Mockup design/disputes-v2) ==================== */}
      {!isDetailView && (
        <>
          <OperationsHero>
            <section className="ops-hero-content flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="mt-1 max-w-full truncate text-2xl font-bold tracking-tight text-primary">{title}</h1>
                <p className="mt-1 max-w-2xl text-[13px] text-text-secondary">
                  {t(isAdmin || isStaff ? "hero.operationsDescription" : "hero.description")}
                </p>
              </div>
              {canCreate && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => { setCreateStep(1); setShowCreateFormModal(true); }}
                  className="shrink-0 sm:self-center"
                >
                  <ShieldAlert className="h-4 w-4" /> {t("hero.create")}
                </Button>
              )}
            </section>
          </OperationsHero>

          {/* 4 KPI Summary Cards */}
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-xl border border-primary/30 bg-gradient-to-b from-primary-subtle/70 to-surface-card p-3.5 shadow-xs">
              <p className="text-[11.5px] font-medium text-text-muted">{t("workflow.nextAction")}</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-primary">{needsActionCount}</p>
            </div>
            <div className="rounded-xl border border-ui-border bg-surface-card p-3.5 shadow-xs">
              <p className="text-[11.5px] font-medium text-text-muted">{statusLabels.Investigating}</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-text-primary">{activePageCount}</p>
            </div>
            <div className="rounded-xl border border-ui-border bg-surface-card p-3.5 shadow-xs">
              <p className="text-[11.5px] font-medium text-text-muted">{problemLabels.TrafficFine}</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-text-primary">{finePageCount}</p>
            </div>
            <div className="rounded-xl border border-ui-border bg-surface-card p-3.5 shadow-xs">
              <p className="text-[11.5px] font-medium text-text-muted">{t("list.statusAll")}</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-text-primary">{totalCount}</p>
            </div>
          </section>

          {/* Unified Filter Bar */}
          <section className="space-y-3 rounded-xl border border-ui-border bg-surface-card p-3.5 shadow-xs">
            <div role="group" aria-label={t("list.quickFilters")} className="flex flex-wrap gap-1.5">
              {["", "Open", "Investigating", "NeedMoreEvidence", "DecisionIssued", "AwaitingExternalSettlement", "Escalated", "Resolved"].map(status => {
                const active = statusFilter === status;
                return (
                  <button
                    key={status}
                    type="button"
                    aria-pressed={active}
                    onClick={() => { if (status === statusFilter) return; setStatusFilter(status); setPage(1); }}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                      active
                        ? "border-primary/40 bg-primary-subtle text-primary"
                        : "border-transparent bg-surface-subtle text-text-secondary hover:bg-surface-hover hover:text-text-primary"
                    }`}
                  >
                    {status === "" ? t("list.statusAll") : status === "Escalated" && (isStaff || isAdmin) ? t("list.awaitingAdmin") : statusLabels[status]}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <OperationsFilterDropdown
                  label={t("create.typeLabel")}
                  value={typeFilter}
                  options={[
                    { value: "", label: t("list.typeAll") },
                    ...Object.entries(problemLabels).map(([value, label]) => ({ value, label })),
                  ]}
                  onChange={(next) => {
                    setTypeFilter(next);
                    setFineStatusFilter("");
                    setPage(1);
                  }}
                />
                {typeFilter === "TrafficFine" && (
                  <OperationsFilterDropdown
                    label={t("list.fineFilterAria")}
                    value={fineStatusFilter}
                    options={[
                      { value: "", label: t("list.fineAll") },
                      ...Object.entries(trafficFineStatusLabels).map(([value, label]) => ({ value, label })),
                    ]}
                    onChange={(next) => {
                      setFineStatusFilter(next);
                      setPage(1);
                    }}
                  />
                )}
                <span className="text-xs font-medium text-text-muted">{t("list.count", { count: totalCount })}</span>
              </div>

              <form onSubmit={submitSearch} className="flex w-full gap-2 lg:w-auto">
                <div className="relative min-w-0 flex-1 lg:w-72">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
                  <input
                    value={keywordDraft}
                    onChange={(event) => setKeywordDraft(event.target.value)}
                    placeholder={t("list.searchPlaceholder")}
                    className="h-8 w-full rounded-md border border-ui-border-strong bg-surface-card pl-8 pr-3 text-[13px] text-text-primary outline-none focus:border-primary focus:ring-2 focus:ring-primary-subtle"
                  />
                </div>
                <Button type="submit" size="sm" variant="secondary">
                  <Search className="h-3.5 w-3.5" /> {t("list.search")}
                </Button>
              </form>
            </div>
          </section>

          {isLoading ? (
            <LoadingSpinner />
          ) : items.length === 0 ? (
            <EmptyState title={t("list.emptyTitle")} description={t("list.emptyDescription")} />
          ) : (
            <>
              {/* Mobile Card List */}
              <div className="space-y-2.5 md:hidden">
                {items.map((item) => {
                  const actionNeeded = needsMyAction(item);
                  return (
                    <article
                      key={`card-${item.id}`}
                      onClick={() => void openDetail(item.id)}
                      className={`cursor-pointer rounded-xl border border-ui-border bg-surface-card p-3.5 shadow-xs transition-colors hover:border-primary/40 ${actionNeeded ? "border-l-4 border-l-primary" : ""}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-bold tabular-nums text-text-primary">
                            #TC-{item.id} ·{" "}
                            <Link
                              to={bookingDetailPath(item.bookingId)}
                              onClick={(e) => e.stopPropagation()}
                              className="text-primary hover:underline"
                            >
                              {item.bookingCode} ↗
                            </Link>
                          </p>
                          {(item.vehicleName || item.vehicleLicensePlate) && (
                            <p className="mt-0.5 truncate text-[11.5px] font-medium text-text-secondary">
                              {[item.vehicleName, item.vehicleLicensePlate].filter(Boolean).join(" · ")}
                            </p>
                          )}
                          <p className="mt-0.5 text-xs font-semibold text-text-primary">{problemLabels[item.reportType] ?? item.reportType}</p>
                        </div>
                        <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${item.trafficFineStatus ? fineStatusColors[item.trafficFineStatus] ?? statusColors[item.status] ?? "bg-slate-100 text-slate-700 ring-slate-300" : statusColors[item.status] ?? "bg-slate-100 text-slate-700 ring-slate-300"}`}>
                          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${item.trafficFineStatus ? fineStatusDots[item.trafficFineStatus] ?? statusDots[item.status] ?? "bg-slate-500" : statusDots[item.status] ?? "bg-slate-500"}`} aria-hidden="true" />
                          {item.trafficFineStatus ? trafficFineStatusLabels[item.trafficFineStatus] ?? item.trafficFineStatus : statusLabels[item.status] ?? item.status}
                        </span>
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-xs text-text-secondary">{item.description}</p>
                      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-ui-border pt-2 text-[11px] text-text-muted">
                        <span className="truncate">{item.openedByName} · {formatDateTime(item.createdAt)}</span>
                        <span className="shrink-0 font-semibold text-primary">{t("list.viewDetail")} →</span>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="relative hidden overflow-x-auto rounded-xl border border-ui-border bg-surface-card shadow-xs md:block">
                <table className="w-full min-w-[1060px] table-fixed text-left text-[13px]">
                  <colgroup>
                    <col className="w-[14%]" />
                    <col className="w-[15%]" />
                    <col className="w-[13%]" />
                    <col className="w-[21%]" />
                    <col className="w-[10%]" />
                    <col className="w-[14%]" />
                    <col className="w-[8%]" />
                    <col className="w-[5%]" />
                  </colgroup>
                  <thead className="border-b border-ui-border bg-surface-subtle text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                    <tr>
                      <th className="whitespace-nowrap px-3.5 py-2.5">{t("list.colBooking")}</th>
                      <th className="whitespace-nowrap px-3.5 py-2.5">{t("list.colVehicle")}</th>
                      <th className="whitespace-nowrap px-3.5 py-2.5">{t("list.colOpenedBy")}</th>
                      <th className="whitespace-nowrap px-3.5 py-2.5">{t("list.colContent")}</th>
                      <th className="whitespace-nowrap px-3.5 py-2.5">{t("list.colCreatedAt")}</th>
                      <th className="whitespace-nowrap px-3.5 py-2.5">{t("list.colStatus")}</th>
                      <th className="whitespace-nowrap px-3.5 py-2.5">{t("list.colStaff")}</th>
                      <th scope="col" className="px-3.5 py-2.5 text-right">
                        <span className="sr-only">{t("list.viewDetail")}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ui-border">
                    {items.map((item) => {
                      const actionNeeded = needsMyAction(item);
                      return (
                        <tr
                          key={item.id}
                          onClick={() => void openDetail(item.id)}
                          className={`cursor-pointer transition-colors hover:bg-surface-hover ${actionNeeded ? "shadow-[inset_3px_0_0_var(--color-primary)]" : ""}`}
                        >
                          <td className="px-3.5 py-3 align-middle">
                            <p className="truncate font-bold tabular-nums text-text-primary">#TC-{item.id}</p>
                            <Link
                              to={bookingDetailPath(item.bookingId)}
                              onClick={(e) => e.stopPropagation()}
                              className="mt-0.5 inline-flex max-w-full items-center gap-0.5 truncate text-[12px] font-semibold tabular-nums text-primary hover:underline"
                            >
                              <span className="truncate">{item.bookingCode}</span>
                              <span aria-hidden="true">↗</span>
                            </Link>
                          </td>
                          <td className="px-3.5 py-3 align-middle">
                            <p className="truncate font-medium text-text-primary" title={item.vehicleName ?? undefined}>
                              {item.vehicleName || "—"}
                            </p>
                            {item.vehicleLicensePlate ? (
                              <span className="mt-0.5 inline-block rounded border border-ui-border bg-surface-subtle px-1.5 py-0.5 font-mono text-[11px] font-semibold text-text-secondary">
                                {item.vehicleLicensePlate}
                              </span>
                            ) : null}
                          </td>
                          <td className="px-3.5 py-3 align-middle text-text-secondary">
                            <p className="truncate font-medium text-text-primary">{item.openedByName}</p>
                            <p className="truncate text-[11.5px] text-text-muted">{item.customerName}</p>
                          </td>
                          <td className="px-3.5 py-3 align-middle">
                            <p className="font-semibold text-text-primary">{problemLabels[item.reportType] ?? item.reportType}</p>
                            <p className="line-clamp-1 text-xs text-text-secondary">{item.description}</p>
                            {item.trafficFineAmount != null && <p className="mt-0.5 text-[11.5px] tabular-nums text-text-muted">{formatCurrency(item.trafficFineAmount)} · {t("list.dueAt", { date: formatDateTime(item.trafficFineDueAt) })}</p>}
                          </td>
                          <td className="px-3.5 py-3 align-middle">
                            <TableTimestamp value={item.createdAt} />
                          </td>
                          <td className="px-3.5 py-3 align-middle">
                            <div className="flex flex-col items-start gap-1">
                              <span className={`inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ring-1 ring-inset ${item.trafficFineStatus ? fineStatusColors[item.trafficFineStatus] ?? statusColors[item.status] ?? "bg-slate-100 text-slate-700 ring-slate-300" : statusColors[item.status] ?? "bg-slate-100 text-slate-700 ring-slate-300"}`}>
                                <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${item.trafficFineStatus ? fineStatusDots[item.trafficFineStatus] ?? statusDots[item.status] ?? "bg-slate-500" : statusDots[item.status] ?? "bg-slate-500"}`} aria-hidden="true" />
                                <span className="truncate">{item.trafficFineStatus ? trafficFineStatusLabels[item.trafficFineStatus] ?? item.trafficFineStatus : statusLabels[item.status] ?? item.status}</span>
                              </span>
                              {actionNeeded && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-primary-subtle px-2 py-0.5 text-[10.5px] font-bold text-primary">
                                  ● {t("workflow.nextAction")}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-3.5 py-3 align-middle text-xs text-text-secondary">
                            <p className="line-clamp-2">{(isStaff || isAdmin) && isAdminDispute(item) ? t("workflow.admin") : item.assignedStaffName ?? t("list.unassigned")}</p>
                          </td>
                          <td className="px-3.5 py-3 text-right align-middle" onClick={(e) => e.stopPropagation()}>
                            <Button type="button" variant="secondary" size="sm" aria-label={t("list.viewDetail")} title={t("list.viewDetail")} onClick={() => void openDetail(item.id)}>
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-1">
              <button type="button" aria-label={t("list.previousPage")} onClick={() => goToPage(page - 1)} disabled={isLoading || page <= 1} className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-ui-border-strong text-text-secondary transition-colors hover:bg-surface-base disabled:opacity-40">
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="min-w-20 text-center text-xs font-semibold tabular-nums text-text-secondary">{page} / {totalPages}</span>
              <button type="button" aria-label={t("list.nextPage")} onClick={() => goToPage(page + 1)} disabled={isLoading || page >= totalPages} className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-ui-border-strong text-text-secondary transition-colors hover:bg-surface-base disabled:opacity-40">
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </>
      )}

      {/* ==================== FULL-PAGE 2-COLUMN DETAIL WORKSPACE (Mockup design/disputes-v2) ==================== */}
      {isDetailView && (
        <div ref={detailRef} tabIndex={-1} className="space-y-4 outline-none">
          {/* Header Card — 100% matched to design/disputes-v2 compact layout */}
          <section className="rounded-xl border border-ui-border bg-surface-card px-4 py-3.5 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Button type="button" variant="ghost" size="sm" onClick={closeDetail} disabled={isSubmitting} className="-ml-2 h-7 px-2 text-xs">
                    <ChevronLeft className="h-3.5 w-3.5" /> {t("detail.title")}
                  </Button>
                  {selected && (
                    <>
                      <h1 className="text-base font-bold tabular-nums text-text-primary">#TC-{selected.id}</h1>
                      <span className="rounded-full border border-ui-border bg-surface-subtle px-2 py-0.5 text-[11.5px] font-semibold text-text-primary">
                        {problemLabels[selected.reportType] ?? selected.reportType}
                      </span>
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ring-1 ring-inset ${statusColors[selected.status] ?? "bg-slate-100 text-slate-700 ring-slate-300"}`}>
                        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${statusDots[selected.status] ?? "bg-slate-500"}`} aria-hidden="true" />
                        {statusLabels[selected.status] ?? selected.status}
                      </span>
                      {selected.trafficFine?.status && (
                        <span className="rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-[11.5px] font-semibold text-violet-700 dark:border-violet-800 dark:bg-violet-950/60 dark:text-violet-300">
                          {trafficFineStatusLabels[selected.trafficFine.status] ?? selected.trafficFine.status}
                        </span>
                      )}
                    </>
                  )}
                </div>
                {selected && (
                  <div className="flex flex-wrap items-center gap-x-3.5 gap-y-0.5 text-xs text-text-muted">
                    <span>
                      {t("list.colBooking")}:{" "}
                      <Link
                        to={bookingDetailPath(selected.bookingId)}
                        className="inline-flex items-center gap-0.5 font-semibold tabular-nums text-primary hover:underline"
                      >
                        <span>{selected.bookingCode}</span>
                        <span aria-hidden="true">↗</span>
                      </Link>
                    </span>
                    {(selected.vehicleName || selected.vehicleLicensePlate) && (
                      <span className="font-medium text-text-primary">
                        {[selected.vehicleName, selected.vehicleLicensePlate].filter(Boolean).join(" · ")}
                      </span>
                    )}
                    <span>{t("detail.infoCustomer")}: <strong className="text-text-primary">{selected.customerName}</strong></span>
                    <span>{t("detail.infoOwner")}: <strong className="text-text-primary">{selected.ownerName}</strong></span>
                    <span>{t("list.colStaff")}: <strong className="text-text-primary">{isAdminDispute(selected) ? t("workflow.admin") : selected.assignedStaffName ?? t("list.unassigned")}</strong></span>
                    <span className="tabular-nums">{formatDateTime(selected.createdAt)}</span>
                  </div>
                )}
              </div>

              {selected && (
                <div className="flex shrink-0 items-center gap-1.5">
                  <Button type="button" variant="ghost" size="sm" aria-label={t("detail.refresh")} disabled={isSubmitting || detailRefreshing} onClick={() => void refreshDetail(false)}>
                    <RefreshCw className={`h-3.5 w-3.5 ${detailRefreshing ? "motion-safe:animate-spin" : ""}`} />
                  </Button>
                  <DisputePdfButton key={selected.id} disputeId={selected.id} bookingCode={selected.bookingCode} disabled={isSubmitting || detailRefreshing} />
                </div>
              )}
            </div>

            {/* Compact 5-step horizontal stepper (1 single row, ~32px tall, matching design/disputes-v2) */}
            {selected && (() => {
              const isFine = selected.reportType === "TrafficFine" && selected.trafficFine;
              const steps = isFine
                ? [
                    { n: 1, label: trafficFineStatusLabels.Submitted ?? "Gửi thông báo", keys: ["Submitted"] },
                    { n: 2, label: trafficFineStatusLabels.AwaitingCustomerResponse ?? "Xác minh", keys: ["AwaitingCustomerResponse", "ResponsibilityDisputed"] },
                    { n: 3, label: trafficFineStatusLabels.AwaitingPayment ?? "Nộp phạt", keys: ["AwaitingPayment"] },
                    { n: 4, label: trafficFineStatusLabels.PaymentProofSubmitted ?? "Duyệt chứng từ", keys: ["PaymentProofSubmitted"] },
                    { n: 5, label: statusLabels.Resolved ?? "Hoàn tất", keys: ["Resolved", "Rejected"] },
                  ]
                : [
                    { n: 1, label: statusLabels.Open ?? "Mở hồ sơ", keys: ["Open"] },
                    { n: 2, label: statusLabels.Investigating ?? "Xác minh", keys: ["Investigating", "NeedMoreEvidence"] },
                    { n: 3, label: statusLabels.DecisionIssued ?? "Đề xuất", keys: ["DecisionIssued", "Escalated"] },
                    { n: 4, label: statusLabels.AwaitingExternalSettlement ?? "Thanh toán", keys: ["AwaitingExternalSettlement"] },
                    { n: 5, label: statusLabels.Resolved ?? "Hoàn tất", keys: ["Resolved"] },
                  ];
              const curKey = isFine ? selected.trafficFine!.status : selected.status;
              const curIdx = Math.max(0, steps.findIndex(s => s.keys.includes(curKey)));
              const isTerminal = selected.status === "Resolved";
              return (
                <ol className="mt-3 grid grid-cols-2 gap-1.5 border-t border-ui-border pt-2.5 sm:grid-cols-5">
                  {steps.map((step, i) => {
                    const done = i < curIdx || (isTerminal && i === steps.length - 1);
                    const current = !isTerminal && i === curIdx;
                    return (
                      <li key={step.n} className={`flex items-center gap-1.5 text-xs ${done ? "font-semibold text-emerald-700 dark:text-emerald-400" : current ? "font-bold text-primary" : "text-text-muted"}`}>
                        <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border text-[10.5px] font-bold ${
                          done ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400"
                            : current ? "border-primary bg-primary text-white"
                              : "border-ui-border-strong bg-surface-subtle text-text-muted"
                        }`}>
                          {done ? "✓" : step.n}
                        </span>
                        <span className="truncate">{step.label}</span>
                      </li>
                    );
                  })}
                </ol>
              );
            })()}
          </section>

          {detailLoading || !selected ? (
            <div role="status" aria-label={t("detail.loading")} className="space-y-3 rounded-xl border border-ui-border bg-surface-card p-6 motion-safe:animate-pulse">
              <div className="h-24 rounded-lg bg-surface-subtle" />
              <div className="h-44 rounded-lg bg-surface-subtle" />
            </div>
          ) : (
            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.42fr)_minmax(340px,0.98fr)]">
              {/* LEFT COLUMN — 4 Real Tabs (Zero Stacked Accordions) */}
              <section className="rounded-xl border border-ui-border bg-surface-card p-4 shadow-xs">
                {role === "Customer" && partyRole === "Customer" && selected.openedBy === user?.userId &&
                  selected.status === "Open" && !selected.assignedStaffId && !selected.adminManaged && selected.reportType !== "TrafficFine" && (
                  <div className="mb-4 flex flex-wrap items-center gap-2">
                    {withdrawId === selected.id ? <>
                      <p className="w-full text-sm text-text-secondary">{t("withdraw.hint")}</p>
                      <Button variant="secondary" disabled={isSubmitting} onClick={() => setWithdrawId(null)}>{t("withdraw.keep")}</Button>
                      <Button variant="danger" disabled={isSubmitting} isLoading={pendingAction === "withdraw"} onClick={withdrawCase}>{t("withdraw.confirm")}</Button>
                    </> : <Button variant="outline" className="text-rose-700 dark:text-rose-300" disabled={isSubmitting} onClick={() => setWithdrawId(selected.id)}>{t("withdraw.button")}</Button>}
                  </div>
                )}
                <div role="tablist" className="mb-4 flex gap-1 overflow-x-auto border-b border-ui-border">
                  {([
                    { key: "overview", label: t("workspace.caseInfo"), icon: FolderOpen },
                    { key: "inspection", label: `${t("navigation.inspections")} (${inspectionPhotoCount})`, icon: FileImage },
                    { key: "contract", label: t("detail.contractTitle"), icon: FileText },
                    { key: "audit", label: `${t("audit.title")} (${selected.auditLogs.length})`, icon: History },
                  ] as const).map(tabItem => {
                    const Icon = tabItem.icon;
                    const active = detailTab === tabItem.key;
                    return (
                      <button
                        key={tabItem.key}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setDetailTab(tabItem.key)}
                        className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-semibold transition-colors ${
                          active
                            ? "border-primary text-primary"
                            : "border-transparent text-text-muted hover:text-text-primary"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{tabItem.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Tab 1: Overview & Evidence Rounds */}
                {detailTab === "overview" && (
                  <div className="space-y-4 text-[13px]">
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div className="rounded-lg border border-ui-border bg-surface-subtle/60 px-3 py-2">
                        <p className="text-[11px] text-text-muted">{t("detail.infoCustomer")}</p>
                        <p className="font-semibold text-text-primary">{selected.customerName}</p>
                      </div>
                      <div className="rounded-lg border border-ui-border bg-surface-subtle/60 px-3 py-2">
                        <p className="text-[11px] text-text-muted">{t("detail.infoOwner")}</p>
                        <p className="font-semibold text-text-primary">{selected.ownerName}</p>
                      </div>
                      <div className="rounded-lg border border-ui-border bg-surface-subtle/60 px-3 py-2">
                        <p className="text-[11px] text-text-muted">{t("list.colOpenedBy")}</p>
                        <p className="font-semibold text-text-primary">{selected.openedByName} · {formatDateTime(selected.createdAt)}</p>
                      </div>
                      <div className="rounded-lg border border-ui-border bg-surface-subtle/60 px-3 py-2">
                        <p className="text-[11px] text-text-muted">{t("list.colStaff")}</p>
                        <p className="font-semibold text-text-primary">{isAdminDispute(selected) ? t("workflow.admin") : selected.assignedStaffName ?? t("list.unassigned")}</p>
                      </div>
                      {selected.paymentScope && (
                        <div className="rounded-lg border border-ui-border bg-surface-subtle/60 px-3 py-2 sm:col-span-2">
                          <p className="text-[11px] text-text-muted">{t("create.paymentScopeLabel")}</p>
                          <p className="font-semibold text-text-primary">
                            {selected.paymentScope === "BookingDeposit" ? t("create.paymentScopeDeposit") : t("create.paymentScopeCommission")}
                          </p>
                        </div>
                      )}
                    </div>

                    <div>
                      <p className="mb-1.5 text-xs font-semibold text-text-secondary">{t("detail.infoDescription")}</p>
                      <div className="whitespace-pre-line break-words rounded-lg border border-ui-border bg-surface-base p-3 text-[13px] text-text-primary">
                        {selected.description}
                      </div>
                    </div>

                    {evidenceList(selected.evidenceUrls).length > 0 && (
                      <div>
                        <p className="mb-2 text-xs font-semibold text-text-secondary">
                          {t("detail.initialEvidence")} ({evidenceList(selected.evidenceUrls).length})
                        </p>
                        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                          {evidenceList(selected.evidenceUrls).map((url, idx) => (
                            <button
                              type="button"
                              key={url}
                              onClick={() => setPreviewImage(url)}
                              className="group overflow-hidden rounded-lg border border-ui-border bg-surface-subtle text-left transition-colors hover:border-primary"
                              aria-label={t("workspace.zoomEvidence")}
                            >
                              <img src={url} loading="lazy" decoding="async" alt={`${t("detail.initialEvidence")} #${idx + 1}`} className="h-24 w-full object-cover transition-transform group-hover:scale-105" />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="border-t border-ui-border pt-3.5">
                      <EvidenceSubmissions key={selected.id} dispute={selected} defaultOpen onPreviewImage={setPreviewImage} />
                    </div>
                  </div>
                )}

                {/* Tab 2: Inspection & 24-Photo Comparison */}
                {detailTab === "inspection" && (
                  <div data-dispute-section="inspections" tabIndex={-1} className="outline-none">
                    <DisputeInspectionReview key={selected.id} reports={selected.inspectionReports} />
                  </div>
                )}

                {/* Tab 3: Booking Contract (readOnly) */}
                {detailTab === "contract" && (
                  <div data-dispute-section="documents" tabIndex={-1} className="outline-none">
                    <DisputeBookingDocuments key={selected.bookingId} bookingId={selected.bookingId} />
                  </div>
                )}

                {/* Tab 4: Audit Log Timeline — Structured key-value cards */}
                {detailTab === "audit" && (
                  <div className="ml-1.5 space-y-3.5 border-l-2 border-ui-border pl-5">
                    {selected.auditLogs.length === 0 ? (
                      <p className="text-xs text-text-muted">—</p>
                    ) : (
                      selected.auditLogs.slice().reverse().map((log) => {
                        const entries = parseAuditDetailEntries(log.newValue, "Dispute")
                          .filter(e => e.value && e.value.trim() !== "" && e.value !== "—");
                        return (
                          <div key={log.id} className="relative">
                            <span className={`absolute -left-[27px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-surface-card ${
                              log.actorRole === "Admin" ? "bg-violet-500"
                                : log.actorRole === "Staff" ? "bg-amber-500"
                                  : log.actorRole === "Owner" ? "bg-emerald-500"
                                    : "bg-blue-500"
                            }`} />
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-[13px] font-bold text-text-primary">{formatAuditAction(log.action)}</p>
                              <span className="text-[11px] tabular-nums text-text-muted">{formatDateTime(log.createdAt)}</span>
                            </div>
                            <p className="text-xs text-text-muted">{log.actorName} · {formatAuditRole(log.actorRole)}</p>
                            {entries.length > 0 && (
                              entries.length === 1 && !entries[0].label ? (
                                <p className="mt-1.5 rounded-lg border border-ui-border bg-surface-subtle/50 px-2.5 py-1.5 text-xs text-text-secondary">
                                  {entries[0].value}
                                </p>
                              ) : (
                                <dl className="mt-1.5 grid grid-cols-1 gap-x-4 gap-y-1.5 rounded-lg border border-ui-border bg-surface-subtle/50 p-2.5 text-xs sm:grid-cols-2">
                                  {entries.map((entry, idx) => (
                                    <div key={`${log.id}-${idx}`} className="min-w-0">
                                      {entry.label ? <dt className="text-[11px] text-text-muted">{entry.label}</dt> : null}
                                      <dd className="break-words font-medium text-text-primary">{entry.value}</dd>
                                    </div>
                                  ))}
                                </dl>
                              )
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </section>

              {/* RIGHT COLUMN — Role-specific Action Panel (Sticky naturally, ZERO double scroll) */}
              <div data-dispute-section="handling" tabIndex={-1} className="space-y-4 lg:sticky lg:top-4 outline-none">
                {/* Latest Disagreement / Escalation Reason Banner (visible to Admin, Staff, Customer, Owner) */}
                {selected.status !== "Resolved" && (() => {
                  const handoff = [...selected.auditLogs]
                    .filter(log => log.action === "DisputeReviewRequested" || log.action === "DisputeEscalated" || log.action === "DisputeResponseOverdue")
                    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))[0];
                  if (!handoff && !selected.escalatedAt) return null;
                  const isReviewReq = handoff?.action === "DisputeReviewRequested";
                  const reasonText = handoff?.action === "DisputeResponseOverdue"
                    ? t("handoff.automaticReason")
                    : handoff?.newValue?.trim() || t("handoff.missingReason");
                  return (
                    <section className="space-y-1.5 rounded-xl border border-violet-300 bg-violet-50/70 p-3.5 text-xs dark:border-violet-800 dark:bg-violet-950/40">
                      <p className="flex items-center gap-1.5 font-bold text-violet-900 dark:text-violet-200">
                        <AlertTriangle className="h-4 w-4 shrink-0 text-violet-600 dark:text-violet-400" aria-hidden="true" />
                        {t(isReviewReq ? "guide.reviewTitle" : "handoff.summaryTitle")}
                      </p>
                      <p className="whitespace-pre-line break-words text-[13px] font-medium text-text-primary">{reasonText}</p>
                      <p className="text-[11.5px] text-text-muted">
                        {handoff?.actorName ? `${handoff.actorName} · ` : ""}
                        {handoff?.actorRole ? `${formatAuditRole(handoff.actorRole)} · ` : ""}
                        <span className="tabular-nums">{formatDateTime(handoff?.createdAt ?? selected.escalatedAt)}</span>
                      </p>
                    </section>
                  );
                })()}

                {selected.reportType === "TrafficFine" && (
                  <div className="rounded-xl border border-ui-border bg-surface-card p-4 shadow-xs">
                    <TrafficFinePanel
                      key={selected.id}
                      dispute={selected}
                      userId={user?.userId}
                      role={role}
                      onBusyChange={busy => setPendingAction(busy ? "trafficFine" : null)}
                      onChange={detail => { setSelected(detail); void load(page, statusFilter, keyword, true); }}
                    />
                  </div>
                )}

                {/* Admin Closure Result & Competent Authority Escalation Notice */}
                {selected.adminCloseReason && (
                  <section className="space-y-3 rounded-xl border border-rose-200 bg-surface-card p-4 shadow-xs dark:border-rose-900/70" data-dispute-admin-close>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="flex items-center gap-1.5 text-sm font-bold text-rose-700 dark:text-rose-300">
                        <Gavel className="h-4 w-4 shrink-0" aria-hidden="true" />
                        {t("adminClose.closedTitle")}
                      </h3>
                      {selected.closedAt && (
                        <span className="text-[11px] font-medium tabular-nums text-text-muted">
                          {t("adminClose.closedAtLabel")}: {formatDateTime(selected.closedAt)}
                        </span>
                      )}
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-text-secondary">{t("adminClose.reasonLabel")}</p>
                      <div className="whitespace-pre-line break-words rounded-lg border border-ui-border bg-surface-base p-3 text-[13px] text-text-primary">
                        {selected.adminCloseReason}
                      </div>
                    </div>
                    <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                      <p className="flex items-center gap-1.5 font-bold">
                        <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                        {t("adminClose.authoritiesTitle")}
                      </p>
                      <p className="mt-1.5 leading-relaxed">{t("adminClose.authoritiesNotice")}</p>
                    </div>
                  </section>
                )}

                {/* Recorded Proposal & Compensation Summary */}
                {selected.resolution && (
                  <section className="space-y-3 rounded-xl border border-ui-border bg-surface-card p-4 shadow-xs" data-dispute-proposal>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="flex items-center gap-1.5 text-sm font-bold text-text-primary">
                        <ClipboardCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                        {t(selected.status === "Investigating" || selected.status === "Escalated" || selected.status === "NeedMoreEvidence" || selected.adminCloseReason ? "guide.old" : "detail.resolutionTitle")}
                      </h3>
                      {selected.reportType !== "TrafficFine" && (
                        <span className="rounded-full bg-cyan-50 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-300">
                          {compensationDirectionLabels[selected.compensationDirection]}
                        </span>
                      )}
                    </div>
                    <p className="whitespace-pre-line break-words text-[13px] text-text-secondary">{selected.resolution}</p>
                    {selected.reportType === "Payment" && selected.paymentAdjustmentNote && (
                      <p className="rounded-lg border border-blue-200 bg-blue-50/70 p-2.5 text-xs text-blue-900 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-200">
                        <strong>{t("detail.paymentAdjustmentNote")}</strong> {selected.paymentAdjustmentNote}
                      </p>
                    )}
                    {selected.reportType !== "TrafficFine" && (
                      <>
                        {selected.compensationDirection !== "NoCompensation" && (
                          <p className="text-xs font-bold text-text-primary">
                            {t("detail.referenceCompensation")} <span className="tabular-nums text-primary">{formatCurrency(selected.finalCompensationAmount)}</span>
                          </p>
                        )}
                        <DisputeCompensationSummary dispute={selected} />
                      </>
                    )}
                    {selected.reportType !== "TrafficFine" && selected.contactAuthoritiesIfUnresolved && (
                      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                        <p className="flex items-center gap-1.5 font-bold"><ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />{t("authorities.label")}</p>
                        <p className="mt-1 leading-relaxed">{t("authorities.savedHint")}</p>
                      </div>
                    )}
                    {selected.reportType !== "TrafficFine" && ["DecisionIssued", "AwaitingExternalSettlement"].includes(selected.status) && (
                      <DisputeConfirmationStatus dispute={selected} settlement={selected.status === "AwaitingExternalSettlement"} />
                    )}
                  </section>
                )}

                {/* Staff / Admin Handling Card with Reception Lock & Segmented Tabs */}
                {canHandle && (isAdmin || ["Open", "Investigating", "NeedMoreEvidence", "DecisionIssued"].includes(selected.status)) && (
                  <section className="space-y-3.5 rounded-xl border border-ui-border bg-surface-card p-4 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="flex items-center gap-1.5 text-sm font-bold text-text-primary">
                        <MessageSquare className="h-4 w-4 text-primary" aria-hidden="true" />
                        {t("workspace.handling")}
                      </h3>
                      {hasReception && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> {t("workspace.received")}
                        </span>
                      )}
                    </div>

                    {actionError && <div role="alert" className="space-y-1 rounded-lg bg-rose-50 p-3 text-xs text-rose-800 dark:bg-rose-950/40 dark:text-rose-200"><p>{actionError}</p><p>{t("handoff.draftPreserved")}</p></div>}
                    {Object.keys(decisionErrors).length > 0 && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs text-rose-800 dark:bg-rose-950/40 dark:text-rose-200">{t("validation.checkFields")}</p>}
                    {evidenceProgress?.blocking && <p className="rounded-lg border border-orange-200 bg-orange-50 p-2.5 text-xs text-orange-800 dark:border-orange-800 dark:bg-orange-950/40 dark:text-orange-200">{t(isAdmin ? "workflow.adminEvidenceOverride" : "workflow.waitForEvidence")}</p>}

                    {needsReception ? (
                      <div className="space-y-3 rounded-lg border border-blue-200 bg-blue-50/70 p-3.5 dark:border-blue-800 dark:bg-blue-950/40">
                        <p className="flex items-center gap-1.5 text-xs font-bold text-blue-900 dark:text-blue-200">
                          <LockKeyhole className="h-4 w-4" aria-hidden="true" /> {t("workspace.receptionTitle")}
                        </p>
                        <p className="text-xs text-blue-800 dark:text-blue-300">{t(isAdmin ? "reception.adminLockedHint" : "reception.lockedHint")}</p>
                        <Button type="button" size="sm" className="w-full" onClick={() => void runAction("investigate")} isLoading={pendingAction === "investigate"} disabled={isSubmitting}>
                          <ClipboardCheck className="h-4 w-4" /> {t(isAdmin ? "detail.adminTakeover" : "detail.investigate")}
                        </Button>
                      </div>
                    ) : hasReception && (
                      <fieldset disabled={isSubmitting} className="space-y-3.5">
                        {/* Segmented Ops Tabs */}
                        <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-lg border border-ui-border bg-surface-subtle p-1">
                          {canIssueDecision && (
                            <button type="button" onClick={() => { setOpsTab("plan"); setTask("plan"); }} className={`rounded-md px-2 py-1.5 text-xs font-semibold transition-colors ${opsTab === "plan" ? "bg-surface-card text-primary shadow-xs" : "text-text-secondary hover:text-text-primary"}`}>
                              {t("guide.plan")}
                            </button>
                          )}
                          <button type="button" onClick={() => { setOpsTab("more"); setTask("more"); }} className={`rounded-md px-2 py-1.5 text-xs font-semibold transition-colors ${opsTab === "more" ? "bg-surface-card text-primary shadow-xs" : "text-text-secondary hover:text-text-primary"}`}>
                            {t("guide.more")}
                          </button>
                          {isStaff && selected.reportType !== "TrafficFine" && canStaffEscalate(selected, user?.userId) && (
                            <button type="button" onClick={() => setOpsTab("escalate")} className={`rounded-md px-2 py-1.5 text-xs font-semibold transition-colors ${opsTab === "escalate" ? "bg-surface-card text-primary shadow-xs" : "text-text-secondary hover:text-text-primary"}`}>
                              {statusLabels.Escalated}
                            </button>
                          )}
                          {isAdmin && selected.reportType !== "TrafficFine" && selected.status !== "Resolved" && (
                            <button type="button" onClick={() => { setCloseVersion(null); setOpsTab("close"); }} className={`rounded-md px-2 py-1.5 text-xs font-semibold transition-colors ${opsTab === "close" ? "bg-surface-card text-rose-600 shadow-xs dark:text-rose-400" : "text-text-secondary hover:text-text-primary"}`}>
                              {t("adminClose.title")}
                            </button>
                          )}
                        </div>

                        {opsTab === "plan" && canIssueDecision && (
                          <div className="space-y-3.5">
                            {selected.resolution && (
                              <p className="flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2 text-xs text-blue-900 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-200">
                                <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                <span>{t("guide.replace")}</span>
                              </p>
                            )}
                            <label className="block text-xs font-semibold text-text-secondary">
                              {t("detail.resolutionLabel")}
                              <textarea
                                {...fieldA11y("resolution")}
                                rows={3}
                                placeholder={t("workspace.resolutionPlaceholder")}
                                value={actionForm.resolution}
                                onChange={(event) => setActionForm((prev) => ({ ...prev, resolution: event.target.value }))}
                                className="mt-1 w-full resize-y rounded-lg border border-ui-border-strong bg-surface-card px-3 py-2 text-[13px] text-text-primary outline-none focus:border-primary focus:ring-2 focus:ring-primary-subtle"
                              />
                              {fieldError("resolution")}
                            </label>
                            {selected.reportType === "Payment" && (
                              <label className="block text-xs font-semibold text-text-secondary">
                                {t("detail.paymentNoteLabel")}
                                <textarea {...fieldA11y("paymentNote")} aria-label={t("detail.paymentNoteAria")} rows={2} value={paymentNote} onChange={event => setPaymentNote(event.target.value)} className="mt-1 w-full rounded-lg border border-ui-border-strong bg-surface-card px-3 py-2 text-[13px]" />
                                {fieldError("paymentNote")}
                              </label>
                            )}
                            <DisputeCompensationEditor value={actionForm} errors={decisionErrors} onChange={patch => setActionForm(prev => ({ ...prev, ...patch }))} />
                            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-ui-border bg-surface-subtle/60 p-3 text-xs transition-colors hover:border-primary/40">
                              <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-primary" checked={actionForm.contactAuthoritiesIfUnresolved} onChange={event => setActionForm(prev => ({ ...prev, contactAuthoritiesIfUnresolved: event.target.checked }))} />
                              <span>
                                <strong className="block text-[13px] text-text-primary">{t("authorities.label")}</strong>
                                <span className="mt-0.5 block text-xs leading-relaxed text-text-muted">{t("authorities.hint")}</span>
                              </span>
                            </label>
                            <Button type="button" size="sm" className="w-full" onClick={() => void runAction(isAdmin ? "override" : "resolve")} isLoading={pendingAction === "override" || pendingAction === "resolve"} disabled={isSubmitting}>
                              <Gavel className="h-4 w-4" /> {t(isAdmin ? "detail.adminOverride" : "detail.resolve")}
                            </Button>
                          </div>
                        )}

                        {opsTab === "more" && (
                          <div className="space-y-3">
                            {selected.evidenceRequestedAt && <p className="text-xs text-text-muted">{t("guide.newRound")}</p>}
                            <FormDropdown
                              aria-label={t("detail.evidenceTargetAria")}
                              value={actionForm.evidenceRequestedFrom}
                              options={Object.entries(evidenceTargetLabels).map(([value, label]) => ({ value, label }))}
                              onChange={(next) => setActionForm((prev) => ({ ...prev, evidenceRequestedFrom: next as EvidenceRequestedFrom }))}
                              triggerClassName="min-h-9 py-1.5 text-[13px]"
                            />
                            <textarea
                              aria-label={t("detail.evidenceRequestTitle")}
                              rows={3}
                              value={actionForm.evidenceRequestMessage}
                              onChange={(event) => setActionForm((prev) => ({ ...prev, evidenceRequestMessage: event.target.value }))}
                              placeholder={t("detail.evidenceRequestPlaceholder")}
                              className="w-full resize-y rounded-lg border border-ui-border-strong bg-surface-card px-3 py-2 text-[13px]"
                            />
                            <Button type="button" variant="primary" size="sm" className="w-full" onClick={() => void requestEvidence()} isLoading={pendingAction === "requestEvidence"} disabled={isSubmitting || !actionForm.evidenceRequestMessage.trim()}>
                              {t("detail.evidenceRequestSubmit")}
                            </Button>
                          </div>
                        )}

                        {opsTab === "escalate" && isStaff && selected.reportType !== "TrafficFine" && canStaffEscalate(selected, user?.userId) && (
                          <DisputeEscalationForm key={selected.id} disabled={isSubmitting || !hasReception} onSubmit={handoffToAdmin} />
                        )}

                        {opsTab === "close" && isAdmin && selected.reportType !== "TrafficFine" && selected.status !== "Resolved" && (
                          <div className="space-y-3">
                            <p className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">{t("guide.closeHint")}</p>
                            <textarea aria-label={t("guide.closure")} rows={3} value={actionForm.adminCloseReason} onChange={(event) => { setCloseVersion(null); setActionForm((prev) => ({ ...prev, adminCloseReason: event.target.value })); }} placeholder={t("adminClose.reasonPlaceholder")} className="w-full rounded-lg border border-rose-200 bg-surface-card px-3 py-2 text-[13px] dark:border-rose-800" />
                            <label className="flex cursor-pointer items-center gap-2.5 text-xs text-text-secondary">
                              <input type="checkbox" className="h-5 w-5 shrink-0 cursor-pointer accent-rose-600" disabled={!actionForm.adminCloseReason.trim()} checked={closeVersion === selected.updatedAt} onChange={event => setCloseVersion(event.target.checked ? selected.updatedAt : null)} />
                              <span>{t("guide.confirmClose")}</span>
                            </label>
                            <Button type="button" variant="danger" size="sm" className="w-full" onClick={() => void forceClose()} isLoading={pendingAction === "close"} disabled={isSubmitting || closeVersion !== selected.updatedAt || !actionForm.adminCloseReason.trim()}>
                              {t("adminClose.submit")}
                            </Button>
                          </div>
                        )}
                      </fieldset>
                    )}
                  </section>
                )}

                {/* Participant: Respond to Proposal (Primary Accept ABOVE Secondary Disagree) */}
                {canCreate && partyRole && (selected.reportType === "TrafficFine" ? canParticipantEscalate(selected, user?.userId) : selected.status === "DecisionIssued") && (
                  <section aria-label={t("decision.actionsTitle")} className="space-y-3 rounded-xl border border-primary/30 bg-surface-card p-4 shadow-xs">
                    {selected.reportType !== "TrafficFine" && (
                      <div>
                        <h3 className="text-sm font-bold text-text-primary">{t("decision.title")}</h3>
                        <p className="mt-0.5 text-xs text-text-secondary">{t(accepted ? "guide.done" : "decision.reviewHint")}</p>
                      </div>
                    )}
                    {!accepted && !disagreeing && (
                      <div className="space-y-2">
                        {selected.reportType !== "TrafficFine" && (
                          <Button className="w-full" onClick={() => void acceptResult()} isLoading={pendingAction === "accept"} disabled={isSubmitting}>
                            {t("decision.accept")}
                          </Button>
                        )}
                        {(reviewing || canParticipantEscalate(selected, user?.userId)) && (
                          <Button variant="secondary" className="w-full" disabled={isSubmitting} onClick={() => setObjection(selected.decisionIssuedAt || "fine")}>
                            {t("guide.disagree")}
                          </Button>
                        )}
                      </div>
                    )}
                    {disagreeing && !accepted && (
                      <div className="space-y-2.5 border-t border-ui-border pt-3">
                        <p className="text-xs text-text-secondary">{t("guide.reviewHint")}</p>
                        <label className="block text-xs font-semibold text-text-secondary">
                          {t(reviewing ? "guide.reason" : "decision.escalateReasonLabel")}
                          <textarea value={escalationReason} disabled={isSubmitting} onChange={event => setEscalationReason(event.target.value)} placeholder={t("decision.reasonPlaceholder")} className="mt-1.5 w-full rounded-lg border border-ui-border-strong bg-surface-card p-2 text-[13px]" />
                        </label>
                        <div className="flex gap-2">
                          <Button variant="secondary" size="sm" className="flex-1" disabled={isSubmitting} onClick={() => setObjection(null)}>{t("guide.reset")}</Button>
                          <Button variant="danger" size="sm" className="flex-1" onClick={() => void handoffToAdmin(escalationReason).catch(error => showToast({ type: "error", title: t("toast.errorTitle"), message: getApiErrorMessage(error, t("errors.updateFailed")) }))} isLoading={pendingAction === "escalate"} disabled={isSubmitting || !escalationReason.trim()}>{t(reviewing ? "guide.review" : "decision.escalateDisagree")}</Button>
                        </div>
                      </div>
                    )}
                  </section>
                )}

                {/* Participant: External Settlement + VietQR 1-click Copy */}
                {canCreate && selected.reportType !== "TrafficFine" && selected.status === "AwaitingExternalSettlement" && (
                  <section data-dispute-task tabIndex={-1} className="space-y-3 rounded-xl border border-fuchsia-300/60 bg-surface-card p-4 shadow-xs dark:border-fuchsia-800">
                    <h3 className="flex items-center justify-between text-sm font-bold text-text-primary">
                      <span>{t("settlementConfirm.title")}</span>
                      <span className="tabular-nums text-primary">{formatCurrency(selected.externalSettlementAmount)}</span>
                    </h3>
                    {selected.compensationDirection === "CustomerPaysOwner" && partyRole === "Customer" && !selected.customerExternalConfirmed && (
                      <OwnerPaymentCard payment={selected.ownerPayment} />
                    )}
                    <p className="text-xs text-text-secondary">{t("guide.settlement")}</p>
                    <DisputeConfirmationStatus dispute={selected} settlement />
                    {!((partyRole === "Customer" && selected.customerExternalConfirmed) || (partyRole === "Owner" && selected.ownerExternalConfirmed)) && (
                      <Button type="button" size="sm" className="w-full" onClick={() => void confirmExternal()} isLoading={isSubmitting}>
                        {(partyRole === "Customer") === (selected.compensationDirection === "CustomerPaysOwner")
                          ? t("settlementConfirm.confirmPaid")
                          : t("settlementConfirm.confirmReceived")}
                      </Button>
                    )}
                  </section>
                )}

                {/* Participant: Submit Additional Evidence */}
                {canCreate && requestedParty && selected.status === "NeedMoreEvidence" && (
                  <section data-dispute-task tabIndex={-1} className="space-y-3 rounded-xl border border-orange-300/70 bg-surface-card p-4 shadow-xs dark:border-orange-800">
                    <h3 className="flex items-center gap-1.5 text-sm font-bold text-text-primary">
                      <MessageSquare className="h-4 w-4 text-orange-500" aria-hidden="true" /> {t("evidenceSubmit.title")}
                    </h3>
                    {selected.evidenceRequestMessage && (
                      <p className="rounded-lg border border-orange-200 bg-orange-50 p-2.5 text-xs text-orange-900 dark:border-orange-800 dark:bg-orange-950/40 dark:text-orange-200">
                        {selected.evidenceRequestMessage}
                      </p>
                    )}
                    {evidenceProgress?.responded.has(partyRole) && <p className="rounded-lg bg-surface-base p-2.5 text-xs text-text-secondary">{t("workflow.evidenceAlreadySent")}</p>}
                    {selected.inspectionReports.length > 0 && <DisputeEvidenceReference key={selected.id} reports={selected.inspectionReports} value={evidenceReferenceId} onChange={setEvidenceReferenceId} disabled={isSubmitting} formatDateTime={formatDateTime} />}
                    <textarea
                      rows={3}
                      aria-label={t("evidenceSubmit.messagePlaceholder")}
                      disabled={isSubmitting}
                      value={actionForm.evidenceMessage}
                      onChange={(event) => setActionForm((prev) => ({ ...prev, evidenceMessage: event.target.value }))}
                      placeholder={t("evidenceSubmit.messagePlaceholder")}
                      className="w-full rounded-lg border border-ui-border-strong bg-surface-card px-3 py-2 text-[13px]"
                    />
                    <input type="file" multiple aria-label={t("create.evidenceLabel", { count: evidenceFiles.length, max: MAX_EVIDENCE_IMAGES })} disabled={isSubmitting || evidenceFiles.length >= MAX_EVIDENCE_IMAGES} className="dispute-evidence-upload" accept="image/jpeg,image/png,image/webp" onChange={event => {
                      const files = Array.from(event.target.files ?? []);
                      if (files.length + evidenceFiles.length > MAX_EVIDENCE_IMAGES || !files.every(isValidDisputeEvidence)) {
                        showToast({ type: "error", title: t("toast.invalidImagesLimitTitle"), message: t("toast.invalidImagesLimitMessage") });
                      } else setEvidenceFiles(current => [...current, ...files]);
                      event.target.value = "";
                    }} />
                    <FilePhotoPreview files={evidenceFiles} disabled={isSubmitting} onRemove={index => setEvidenceFiles(files => files.filter((_, i) => i !== index))} />
                    <Button type="button" size="sm" className="w-full" onClick={() => void submitEvidence()} isLoading={isSubmitting} disabled={!actionForm.evidenceMessage.trim() && evidenceFiles.length === 0 && !selected.inspectionReports.some(report => report.id === evidenceReferenceId)}>
                      {t("evidenceSubmit.submit")}
                    </Button>
                  </section>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== 3-STEP CREATE DISPUTE MODAL (Mockup design/disputes-v2) ==================== */}
      {showCreateFormModal && (
        createPortal(<div className="dispute-modal-overlay dispute-create-overlay fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5">
          <div ref={createRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t("create.title")} aria-describedby="dispute-create-hint" className="dispute-create">
            <header className="dispute-create-header">
              <span className="dispute-create-header-icon"><ClipboardCheck aria-hidden="true" /></span>
              <div className="dispute-create-heading">
                <h3>{t("create.title")}</h3>
                <p id="dispute-create-hint">Bước {createStep}/3 · {createStep === 1 ? t("list.colBooking") : createStep === 2 ? t("create.typeLabel") : t("detail.initialEvidence")}</p>
              </div>
              <button type="button" aria-label={t("detail.closeAria")} disabled={isSubmitting} onClick={() => setShowCreateFormModal(false)} className="ui-icon-button text-text-muted hover:text-text-secondary">
                <X className="h-5 w-5" />
              </button>
            </header>
            <form onSubmit={handleCreateClick} className="dispute-create-form">
              <div className="dispute-create-scroll">
                <fieldset disabled={isSubmitting} className="dispute-create-fields">
                  {createStep === 1 && (
                    <>
                      <DisputeBookingPicker bookings={bookings} loading={bookingsLoading} value={createForm.bookingId} onChange={selectBooking} />
                      {selectedBooking ? (
                        <dl className="grid gap-2.5 rounded-xl border border-ui-border bg-surface-base p-3.5 text-xs sm:grid-cols-2">
                          <div className="sm:col-span-2"><dt className="text-[11px] text-text-muted">{t("create.vehicleLabel")}</dt><dd className="mt-0.5 font-semibold text-text-primary">{selectedBooking.vehicleName || t("create.vehicleFallback")}{selectedBooking.vehicleDetails?.licensePlate ? ` · ${selectedBooking.vehicleDetails.licensePlate}` : ""}</dd></div>
                          <div><dt className="text-[11px] text-text-muted">{t("create.pickupAt")}</dt><dd className="mt-0.5 tabular-nums">{formatDateTime(selectedBooking.startDate)}</dd></div>
                          <div><dt className="text-[11px] text-text-muted">{t("create.returnAt")}</dt><dd className="mt-0.5 tabular-nums">{formatDateTime(selectedBooking.endDate)}</dd></div>
                          <div><dt className="text-[11px] text-text-muted">{t("create.pickupAddress")}</dt><dd className="mt-0.5">{selectedBooking.pickupAddress || "—"}</dd></div>
                        </dl>
                      ) : !bookingsLoading && bookings.length === 0 ? (
                        <p className="text-xs text-text-muted">{t("create.noBookings")}</p>
                      ) : null}
                    </>
                  )}

                  {createStep === 2 && (
                    <>
                      {selectedBooking && (
                        <div className="rounded-lg border border-ui-border bg-surface-subtle/60 px-3 py-2 text-xs">
                          <strong>{selectedBooking.bookingCode}</strong> · {selectedBooking.vehicleName || t("create.vehicleFallback")}
                        </div>
                      )}
                      <div className="dispute-create-field">
                        <span className="block text-xs font-semibold text-text-secondary">{t("create.typeLabel")}</span>
                        <FormDropdown
                          aria-label={t("create.typeAria")}
                          value={createForm.reportType}
                          options={Object.entries(problemLabels).map(([value, label]) => ({ value, label }))}
                          onChange={(next) => setCreateForm((prev) => ({ ...prev, reportType: next }))}
                          triggerClassName="min-h-9 py-1.5 text-[13px]"
                        />
                      </div>
                      {!isTrafficFineCreate && (windowExpired
                        ? <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">{t("create.windowExpired")}</p>
                        : <p className="text-xs text-amber-800 dark:text-amber-300">{t(createForm.reportType === "Damage" ? "create.damageHint" : "create.windowHint")}</p>)}
                      {createForm.reportType === "Accident" && !windowExpired && <p className="text-xs text-text-secondary">{t("create.accidentHint")}</p>}
                      {createForm.reportType === "TrafficFine" && <TrafficFineCreateFields value={fineForm} onChange={setFineForm} owner={role === "Owner"} receipts={ownerReceiptFiles} onReceipts={setOwnerReceiptFiles} />}
                      {createForm.reportType === "Payment" && (
                        <div className="space-y-1">
                          <span className="block text-xs font-semibold text-text-secondary">{t("create.paymentScopeLabel")}</span>
                          <FormDropdown
                            aria-label={t("create.paymentScopeLabel")}
                            value={paymentScope}
                            options={[
                              { value: "BookingDeposit", label: t("create.paymentScopeDeposit") },
                              { value: "PlatformCommission", label: t("create.paymentScopeCommission") },
                            ]}
                            onChange={setPaymentScope}
                            triggerClassName="min-h-9 py-1.5 text-[13px]"
                          />
                          <span className="block text-xs text-amber-800 dark:text-amber-300">{t("create.paymentScopeHint")}</span>
                        </div>
                      )}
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
                    </>
                  )}

                  {createStep === 3 && (
                    <>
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
                      {selectedBooking && (
                        <div className="space-y-1 rounded-xl border border-ui-border bg-surface-subtle/60 p-3 text-xs">
                          <p><strong>{t("list.colBooking")}:</strong> {selectedBooking.bookingCode} · {selectedBooking.vehicleName}</p>
                          <p><strong>{t("create.typeLabel")}:</strong> {problemLabels[createForm.reportType] ?? createForm.reportType}</p>
                          <p className="line-clamp-3 text-text-secondary">{createForm.description}</p>
                        </div>
                      )}
                    </>
                  )}
                </fieldset>
              </div>
              <footer className="dispute-create-footer">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={isSubmitting}
                  onClick={() => { if (createStep === 1) setShowCreateFormModal(false); else setCreateStep((createStep - 1) as 1 | 2); }}
                >
                  {createStep === 1 ? t("common:cancel") : `← ${t("list.previousPage")}`}
                </Button>
                {createStep < 3 ? (
                  <Button
                    type="button"
                    size="sm"
                    disabled={
                      isSubmitting ||
                      (createStep === 1 && (bookingsLoading || !selectedBooking)) ||
                      (createStep === 2 && (windowExpired || !createForm.description.trim()))
                    }
                    onClick={() => setCreateStep((createStep + 1) as 2 | 3)}
                  >
                    {t("confirmCreate.continue")} →
                  </Button>
                ) : (
                  <Button type="submit" size="sm" isLoading={isSubmitting} disabled={isSubmitting || bookingsLoading || !selectedBooking || windowExpired || !createForm.description.trim()}>
                    <Send className="h-4 w-4" /> {t("create.submit")}
                  </Button>
                )}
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
