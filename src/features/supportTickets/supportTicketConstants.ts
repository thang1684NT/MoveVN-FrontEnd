import i18n from "@/i18n";

const NS = "support";

// Nhãn gốc tiếng Việt dùng làm defaultValue khi thiếu key trong namespace "support".
const t = (key: string, defaultValue: string) => i18n.t(key, { ns: NS, defaultValue });

export const supportTicketStatusLabels: Record<string, string> = {
  Open: t("status.open", "Đang mở"),
  InProgress: t("status.inProgress", "Đang xử lý"),
  Resolved: t("status.resolved", "Đã xử lý"),
  Closed: t("status.closed", "Đã đóng"),
};

export const supportTicketStatusColors: Record<string, string> = {
  Open: "bg-blue-100 text-blue-700",
  InProgress: "bg-amber-100 text-amber-700",
  Resolved: "bg-emerald-100 text-emerald-700",
  Closed: "bg-surface-subtle text-text-secondary",
};

export const supportTicketPriorityLabels: Record<string, string> = {
  Low: t("priority.low", "Thấp"),
  Normal: t("priority.normal", "Bình thường"),
  High: t("priority.high", "Cao"),
  Urgent: t("priority.urgent", "Khẩn cấp"),
};

export const supportTicketPriorityColors: Record<string, string> = {
  Low: "bg-surface-subtle text-text-secondary",
  Normal: "bg-blue-100 text-blue-700",
  High: "bg-orange-100 text-orange-700",
  Urgent: "bg-red-100 text-red-700",
};

export const supportTicketStatusOptions = [
  { value: "", label: t("status.all", "Tất cả") },
  { value: "Open", label: supportTicketStatusLabels.Open },
  { value: "InProgress", label: supportTicketStatusLabels.InProgress },
  { value: "Resolved", label: supportTicketStatusLabels.Resolved },
  { value: "Closed", label: supportTicketStatusLabels.Closed },
];

export const supportTicketEditableStatusOptions = supportTicketStatusOptions.filter((option) => option.value);

export const supportTicketPriorityOptions = [
  { value: "Low", label: supportTicketPriorityLabels.Low },
  { value: "Normal", label: supportTicketPriorityLabels.Normal },
  { value: "High", label: supportTicketPriorityLabels.High },
  { value: "Urgent", label: supportTicketPriorityLabels.Urgent },
];

export const supportTicketCategoryOptions = [
  { value: "Booking", label: t("category.booking", "Đặt xe") },
  { value: "Payment", label: t("category.payment", "Thanh toán") },
  { value: "Vehicle", label: t("category.vehicle", "Xe/Chủ xe") },
  { value: "Account", label: t("category.account", "Tài khoản") },
  { value: "Other", label: t("category.other", "Khác") },
];

export function ticketCategory(value: string) {
  const option = supportTicketCategoryOptions.find(option => option.value === value);
  // Gọi i18n.t tại thời điểm render để nhãn cập nhật khi đổi ngôn ngữ.
  return option ? t(`category.${option.value.toLowerCase()}`, option.label) : value;
}

export function formatSupportTicketDateTime(value?: string | null) {
  if (!value) return "-";
  const date = new Date(value);
  return `${date.getDate().toString().padStart(2, "0")}/${(date.getMonth() + 1).toString().padStart(2, "0")}/${date.getFullYear()} ${date
    .getHours()
    .toString()
    .padStart(2, "0")}:${date.getMinutes().toString().padStart(2, "0")}`;
}
