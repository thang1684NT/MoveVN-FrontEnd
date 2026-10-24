import OperationsFilterField from "@/components/operations/OperationsFilterField";
import { ArrowLeft, Save, Send, UserRound } from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import { showToast } from "@/components/common/toastStore";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import SectionPanel from "@/components/dashboard/SectionPanel";
import TicketQualityPanel from "@/features/supportQuality/components/TicketQualityPanel";
import StatusBadge from "@/components/dashboard/StatusBadge";
import SupportTicketAttachmentGallery from "@/features/supportTickets/components/SupportTicketAttachmentGallery";
import SupportTicketAttachmentInput from "@/features/supportTickets/components/SupportTicketAttachmentInput";
import { serializeSupportTicketAttachmentUrls } from "@/features/supportTickets/supportTicketAttachments";
import {
  formatSupportTicketDateTime,
  supportTicketEditableStatusOptions,
  supportTicketPriorityLabels,
  supportTicketStatusLabels,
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
      showToast({ type: "error", title: "Không thể tải ticket", message: "Vui lòng thử lại sau vài giây." });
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
      showToast({ type: "success", title: "Đã cập nhật", message: "Trạng thái ticket đã được lưu." });
    } catch {
      showToast({ type: "error", title: "Không thể cập nhật", message: "Vui lòng thử lại sau." });
    } finally {
      setIsSavingStatus(false);
    }
  }

  async function claimTicket() {
    if (!ticket) return;
    setClaiming(true);
    try { await apiClient.post(`/api/support-tickets/${ticket.id}/claim`); await load(); }
    catch (err) { showToast({ type: "error", title: "Chưa nhận được yêu cầu", message: getApiErrorMessage(err, "Yêu cầu có thể đã được nhân viên khác tiếp nhận.") }); }
    finally { setClaiming(false); }
  }

  async function readAssistantHistory() {
    if (!assistantId) return;
    try {
      const first = await getHistory(assistantId);
      const all = [...first.items];
      for (let page = 2; page <= Math.ceil(first.totalCount / first.pageSize); page++) all.push(...(await getHistory(assistantId, page)).items);
      setAssistantHistory(all);
    } catch (err) { showToast({ type: "error", title: "Không tải được hội thoại", message: getApiErrorMessage(err, "Vui lòng thử lại.") }); }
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
      showToast({ type: "success", title: "Đã gửi phản hồi", message: "Nội dung đã được gửi đến người yêu cầu hỗ trợ." });
    } catch {
      showToast({ type: "error", title: "Không thể gửi phản hồi", message: "Vui lòng thử lại sau." });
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

  if (!ticket) return <p className="text-sm text-red-600">Không tìm thấy ticket hỗ trợ.</p>;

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
          Quay lại
        </Button>
      </Link>

      <DashboardHeader
        eyebrow="Staff support"
        title={`${ticket.ticketNumber} · ${ticket.subject}`}
        description="Xem trao đổi với người gửi yêu cầu, cập nhật trạng thái xử lý và gửi phản hồi từ nhân viên."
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
            <div className="flex flex-wrap items-center gap-3"><h2 className="text-sm font-semibold">Bàn giao từ trợ lý AI</h2>
              {!ticket.assignedStaffId && !isClosed && <Button onClick={() => void claimTicket()} isLoading={claiming}><UserRound size={16} />Nhận xử lý</Button>}
              <Button variant="ghost" size="sm" onClick={() => void readAssistantHistory()}>Xem hội thoại đã bàn giao</Button>
            </div>
            {assistantHistory.length > 0 && <div className="mt-4 max-h-96 space-y-3 overflow-y-auto">{assistantHistory.map((item) => <div key={item.id} className="border-l-2 border-emerald-200 pl-3"><p className="text-xs font-semibold text-text-muted">{item.role === "user" ? "Khách hàng" : item.role === "staff" ? "Nhân viên" : "Trợ lý AI"}</p><p className="whitespace-pre-wrap break-words text-sm leading-6">{item.content}</p></div>)}</div>}
          </section>}
          <SectionPanel title="Trao đổi" description="Tin nhắn của nhân viên nằm bên phải, tin nhắn của người yêu cầu nằm bên trái.">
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
            title="Phản hồi người yêu cầu"
            description={isClosed ? "Ticket đã kết thúc. Chuyển trạng thái về đang xử lý nếu cần phản hồi thêm." : "Gửi phản hồi rõ ràng, kèm ảnh nếu cần hướng dẫn người dùng."}
          >
            {isClosed ? (
              <p className="text-sm text-text-secondary">Ticket này đã kết thúc.</p>
            ) : (
              <form onSubmit={submitReply} className="space-y-3">
                <OperationsFilterField label="Nhập phản hồi cho người yêu cầu..."><textarea
                  disabled={!canHandle}
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  required
                  maxLength={4000}
                  rows={5}
                  placeholder="Nhập phản hồi cho người yêu cầu..."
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
                    Gửi phản hồi
                  </Button>
                </div>
              </form>
            )}
          </SectionPanel>
        </div>

        <div className="space-y-6">
          <TicketQualityPanel ticketId={ticket.id} revision={`${ticket.status}:${ticket.messages.length}`} />
          <SectionPanel title="Xử lý ticket" description="Cập nhật trạng thái để người gửi yêu cầu biết tiến độ.">
            <div className="space-y-4">
              <label className="block text-sm font-semibold text-text-secondary">
                Trạng thái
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
                Lưu trạng thái
              </Button>
            </div>
          </SectionPanel>

          <SectionPanel title="Thông tin" contentClassName="space-y-4 text-sm">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-text-muted">Người yêu cầu</p>
              <p className="mt-1 font-semibold text-text-primary">{ticket.customerName}</p>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-text-muted">Nhóm</p>
              <p className="mt-1 font-semibold text-text-primary">{ticket.category}</p>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-text-muted">Staff phụ trách</p>
              <p className="mt-1 font-semibold text-text-primary">{ticket.assignedStaffName ?? "Chưa nhận"}</p>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-text-muted">Tạo lúc</p>
              <p className="mt-1 font-semibold text-text-primary">{formatSupportTicketDateTime(ticket.createdAt)}</p>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-text-muted">Cập nhật</p>
              <p className="mt-1 font-semibold text-text-primary">{formatSupportTicketDateTime(ticket.lastMessageAt ?? ticket.createdAt)}</p>
            </div>
          </SectionPanel>
        </div>
      </div>
    </div>
  );
}
