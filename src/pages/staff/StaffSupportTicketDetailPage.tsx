import OperationsFilterField from "@/components/operations/OperationsFilterField";
import { ArrowLeft, Save, Send, UserRound } from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import i18n from "@/i18n";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import { showToast } from "@/components/common/toastStore";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import SectionPanel from "@/components/dashboard/SectionPanel";
import TicketQualityPanel from "@/features/supportQuality/components/TicketQualityPanel";
import StatusBadge from "@/components/dashboard/StatusBadge";
import SupportTicketAttachmentGallery from "@/features/supportTickets/components/SupportTicketAttachmentGallery";
import SupportTicketNumber from "@/features/supportTickets/components/SupportTicketNumber";
import TicketReopenForm from "@/features/supportTickets/components/TicketReopenForm";
import SupportTicketAttachmentInput from "@/features/supportTickets/components/SupportTicketAttachmentInput";
import { serializeSupportTicketAttachmentUrls } from "@/features/supportTickets/supportTicketAttachments";
import {
  formatSupportTicketDateTime,
  supportTicketEditableStatusOptions,
  supportTicketPriorityLabels,
  supportTicketStatusLabels,
  ticketCategory,
} from "@/features/supportTickets/supportTicketConstants";
import { addSupportTicketMessage, getSupportTicketById, updateSupportTicketStatus } from "@/features/supportTickets/supportTicketService";
import type { SupportTicketDetailResponse, TicketMessageResponse } from "@/features/supportTickets/types";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { apiClient, getApiErrorMessage } from "@/services/apiClient";
import { getHistory } from "@/features/assistant/assistantService";
import type { TimelineItem } from "@/features/assistant/assistantService";

function isStaffMessage(message: TicketMessageResponse) {
  return message.senderRoles.some((role) => role === "Staff" || role === "Admin");
}

function getStatusTone(status: string) {
  if (["Resolved", "Closed"].includes(status)) return "emerald" as const;
  if (status === "InProgress") return "blue" as const;
  if (status === "Open") return "amber" as const;
  return "slate" as const;
}

function getPriorityTone(priority: string) {
  if (priority === "Urgent" || priority === "High") return "rose" as const;
  if (priority === "Normal") return "blue" as const;
  return "slate" as const;
}

export default function StaffSupportTicketDetailPage() {
  const { t } = useTranslation("staff");
  const { id } = useParams<{ id: string }>();
  const user = useAuthStore((state) => state.user);
  const [ticket, setTicket] = useState<SupportTicketDetailResponse | null>(null);
  const [selectedStatus, setSelectedStatus] = useState("Open");
  const [message, setMessage] = useState("");
  const [replyAttachmentUrls, setReplyAttachmentUrls] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSavingStatus, setIsSavingStatus] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isUploadingAttachment, setIsUploadingAttachment] = useState(false);
  const [assistantId, setAssistantId] = useState<string | null>(null);
  const [assistantHistory, setAssistantHistory] = useState<TimelineItem[]>([]);
  const [claiming, setClaiming] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    try {
      const result = await getSupportTicketById(Number(id));
      setTicket(result);
      setSelectedStatus(result.status);
      const linked = await apiClient.get<{ data: { conversationId: string | null } }>(`/api/support-tickets/${id}/assistant-conversation`);
      setAssistantId(linked.data.data.conversationId);
      setAssistantHistory([]);
    } catch {
      setTicket(null);
      showToast({ type: "error", title: i18n.t("staff:tickets.list.toastLoadTitle"), message: i18n.t("staff:tickets.list.toastLoadMessage") });
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function saveStatus() {
    if (!ticket) return;
    setIsSavingStatus(true);
    try {
      const updated = await updateSupportTicketStatus(ticket.id, { status: selectedStatus });
      setTicket(updated);
      setSelectedStatus(updated.status);
      showToast({ type: "success", title: t("tickets.detail.statusSavedTitle"), message: t("tickets.detail.statusSavedMessage") });
    } catch {
      showToast({ type: "error", title: t("tickets.detail.statusErrorTitle"), message: t("tickets.detail.retryLater") });
    } finally {
      setIsSavingStatus(false);
    }
  }

  async function claimTicket() {
    if (!ticket) return;
    setClaiming(true);
    try { await apiClient.post(`/api/support-tickets/${ticket.id}/claim`); await load(); }
    catch (err) { showToast({ type: "error", title: t("tickets.detail.claimErrorTitle"), message: getApiErrorMessage(err, t("tickets.detail.claimErrorMessage")) }); }
    finally { setClaiming(false); }
  }

  async function readAssistantHistory() {
    if (!assistantId) return;
    try {
      const first = await getHistory(assistantId);
      const all = [...first.items];
      for (let page = 2; page <= Math.ceil(first.totalCount / first.pageSize); page++) all.push(...(await getHistory(assistantId, page)).items);
      setAssistantHistory(all);
    } catch (err) { showToast({ type: "error", title: t("tickets.detail.historyErrorTitle"), message: getApiErrorMessage(err, t("tickets.detail.retry")) }); }
  }

  async function submitReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ticket || !message.trim()) return;

    setIsSending(true);
    try {
      const updated = await addSupportTicketMessage(ticket.id, {
        attachmentUrls: serializeSupportTicketAttachmentUrls(replyAttachmentUrls),
        message: message.trim(),
      });
      setTicket(updated);
      setSelectedStatus(updated.status);
      setMessage("");
      setReplyAttachmentUrls([]);
      showToast({ type: "success", title: t("tickets.detail.replySentTitle"), message: t("tickets.detail.replySentMessage") });
    } catch {
      showToast({ type: "error", title: t("tickets.detail.replyErrorTitle"), message: t("tickets.detail.retryLater") });
    } finally {
      setIsSending(false);
    }
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[420px] items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  if (!ticket) return <p className="text-sm text-red-600">{t("tickets.detail.notFound")}</p>;

  const isClosed = ticket.status === "Closed" || ticket.status === "Resolved";
  const canHandle = !assistantId || (!isClosed && ticket.assignedStaffId === user?.userId);
  const ticketListPath = user?.roles.includes("Admin")
    ? "/admin/support-tickets"
    : "/staff/support-tickets";

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <Link to={ticketListPath}>
        <Button variant="ghost" size="sm">
          <ArrowLeft className="h-4 w-4" />
          {t("tickets.detail.back")}
        </Button>
      </Link>

      <DashboardHeader
        eyebrow={t("tickets.eyebrow")}
        title={<><SupportTicketNumber value={ticket.ticketNumber} /> · {ticket.subject}</>}
        description={t("tickets.detail.description")}
        actions={
          <>
            <StatusBadge tone={getStatusTone(ticket.status)}>{supportTicketStatusLabels[ticket.status] ?? ticket.status}</StatusBadge>
            <StatusBadge tone={getPriorityTone(ticket.priority)}>{supportTicketPriorityLabels[ticket.priority] ?? ticket.priority}</StatusBadge>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          {assistantId && <section className="border-b border-ui-border pb-5">
            <div className="flex flex-wrap items-center gap-3"><h2 className="text-sm font-semibold">{t("tickets.detail.handoverTitle")}</h2>
              {!ticket.assignedStaffId && !isClosed && <Button onClick={() => void claimTicket()} isLoading={claiming}><UserRound size={16} />{t("tickets.detail.claim")}</Button>}
              <Button variant="ghost" size="sm" onClick={() => void readAssistantHistory()}>{t("tickets.detail.viewHistory")}</Button>
            </div>
            {assistantHistory.length > 0 && <div className="mt-4 max-h-96 space-y-3 overflow-y-auto">{assistantHistory.map((item) => <div key={item.id} className="border-l-2 border-emerald-200 pl-3"><p className="text-xs font-semibold text-text-muted">{item.role === "user" ? t("tickets.detail.roleCustomer") : item.role === "staff" ? t("tickets.detail.roleStaff") : t("tickets.detail.roleAssistant")}</p><p className="whitespace-pre-wrap break-words text-sm leading-6">{item.content}</p></div>)}</div>}
          </section>}
          <SectionPanel title={t("tickets.detail.conversationTitle")} description={t("tickets.detail.conversationDescription")}>
            <div className="space-y-4">
              {ticket.messages.map((item) => {
                const fromStaff = isStaffMessage(item);
                return (
                  <div key={item.id} className={`flex gap-3 ${fromStaff ? "justify-end" : "justify-start"}`}>
                    {!fromStaff ? (
                      <div className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-surface-subtle text-text-secondary ring-1 ring-slate-200">
                        <UserRound className="h-4 w-4" />
                      </div>
                    ) : null}
                    <div
                      className={
                        fromStaff
                          ? "max-w-[min(42rem,100%)] rounded-md bg-brand-700 px-4 py-3 text-white shadow-sm "
                          : "max-w-[min(42rem,100%)] rounded-md bg-surface-subtle px-4 py-3 text-text-primary"
                      }
                    >
                      <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                        <span className="font-semibold">{item.senderName}</span>
                        <span className={fromStaff ? "text-brand-100" : "text-text-muted"}>{formatSupportTicketDateTime(item.createdAt)}</span>
                      </div>
                      <p className="whitespace-pre-wrap text-sm leading-6">{item.message}</p>
                      <SupportTicketAttachmentGallery attachmentUrls={item.attachmentUrls} contrast={fromStaff ? "dark" : "light"} />
                    </div>
                  </div>
                );
              })}
            </div>
          </SectionPanel>

          <SectionPanel
            title={t("tickets.detail.replyTitle")}
            description={isClosed ? t("tickets.detail.replyClosedDescription") : t("tickets.detail.replyDescription")}
          >
            {isClosed ? (
              <p className="text-sm text-text-secondary">{t("tickets.detail.ticketClosed")}</p>
            ) : (
              <form onSubmit={submitReply} className="space-y-3">
                <OperationsFilterField label={t("tickets.detail.replyPlaceholder")}><textarea
                  disabled={!canHandle}
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  required
                  maxLength={4000}
                  rows={5}
                  placeholder={t("tickets.detail.replyPlaceholder")}
                  className="w-full resize-y rounded-md border border-ui-border-strong px-3 py-2 text-sm leading-6 text-text-secondary outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                /></OperationsFilterField>
                <SupportTicketAttachmentInput
                  value={replyAttachmentUrls}
                  onChange={setReplyAttachmentUrls}
                  disabled={isSending}
                  onUploadingChange={setIsUploadingAttachment}
                />
                <div className="flex justify-end">
                  <Button type="submit" isLoading={isSending} disabled={isUploadingAttachment || !canHandle}>
                    <Send className="h-4 w-4" />
                    {t("tickets.detail.sendReply")}
                  </Button>
                </div>
              </form>
            )}
          </SectionPanel>
        </div>

        <div className="space-y-6">
          <TicketQualityPanel ticketId={ticket.id} revision={`${ticket.status}:${ticket.messages.length}`} />
          {ticket.reopenRequestedAt && <SectionPanel title={i18n.t("support:reopen.title")}>
            <TicketReopenForm key={ticket.id} ticket={ticket} staff onUpdated={updated => {
              setTicket(updated);
              setSelectedStatus(updated.status);
            }} />
          </SectionPanel>}
          <SectionPanel title={t("tickets.detail.handleTitle")} description={t("tickets.detail.handleDescription")}>
            <div className="space-y-4">
              <label className="block text-sm font-semibold text-text-secondary">
                {t("tickets.detail.statusLabel")}
                <select
                  disabled={!canHandle}
                  value={selectedStatus}
                  onChange={(event) => setSelectedStatus(event.target.value)}
                  className="mt-1 h-10 w-full rounded-md border border-ui-border-strong bg-surface-card px-3 text-sm text-text-secondary outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                >
                  {supportTicketEditableStatusOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <Button type="button" className="w-full" onClick={saveStatus} isLoading={isSavingStatus} disabled={!canHandle}>
                <Save className="h-4 w-4" />
                {t("tickets.detail.saveStatus")}
              </Button>
            </div>
          </SectionPanel>

          <SectionPanel title={t("tickets.detail.infoTitle")} contentClassName="space-y-4 text-sm">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-text-muted">{t("tickets.detail.requester")}</p>
              <p className="mt-1 font-semibold text-text-primary">{ticket.customerName}</p>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-text-muted">{t("tickets.detail.categoryLabel")}</p>
              <p className="mt-1 font-semibold text-text-primary">{ticketCategory(ticket.category)}</p>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-text-muted">{t("tickets.detail.assignedStaff")}</p>
              <p className="mt-1 font-semibold text-text-primary">{ticket.assignedStaffName ?? t("tickets.list.unassigned")}</p>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-text-muted">{t("tickets.detail.createdAt")}</p>
              <p className="mt-1 font-semibold text-text-primary">{formatSupportTicketDateTime(ticket.createdAt)}</p>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-text-muted">{t("tickets.detail.updatedAt")}</p>
              <p className="mt-1 font-semibold text-text-primary">{formatSupportTicketDateTime(ticket.lastMessageAt ?? ticket.createdAt)}</p>
            </div>
            {ticket.resolvedAt && <div>
              <p className="text-xs text-text-muted">{i18n.t("support:reopen.resolvedAt")}</p>
              <p className="mt-1 font-semibold">{formatSupportTicketDateTime(ticket.resolvedAt)}</p>
            </div>}
            {ticket.closedAt && <div>
              <p className="text-xs text-text-muted">{i18n.t("support:reopen.closedAt")}</p>
              <p className="mt-1 font-semibold">{formatSupportTicketDateTime(ticket.closedAt)}</p>
            </div>}
          </SectionPanel>
        </div>
      </div>
    </div>
  );
}
