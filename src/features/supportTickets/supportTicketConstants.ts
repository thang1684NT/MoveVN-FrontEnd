import { localizedOption, translatedLabels } from "@/i18n/liveLabels";

const NS = "support";

// Nhãn được resolve tại thời điểm đọc để theo kịp khi đổi ngôn ngữ trong app.
const STATUS_KEYS = {
  Open: "status.open",
  InProgress: "status.inProgress",
  Resolved: "status.resolved",
  Closed: "status.closed",
} as const;

export const supportTicketStatusLabels: Record<string, string> = translatedLabels(NS, STATUS_KEYS);

export const supportTicketStatusColors: Record<string, string> = {
  Open: "bg-blue-100 text-blue-700",
  InProgress: "bg-amber-100 text-amber-700",
  Resolved: "bg-emerald-100 text-emerald-700",
  Closed: "bg-surface-subtle text-text-secondary",
};

const PRIORITY_KEYS = {
  Low: "priority.low",
  Normal: "priority.normal",
  High: "priority.high",
  Urgent: "priority.urgent",
} as const;

export const supportTicketPriorityLabels: Record<string, string> = translatedLabels(NS, PRIORITY_KEYS);

export const supportTicketPriorityColors: Record<string, string> = {
  Low: "bg-surface-subtle text-text-secondary",
  Normal: "bg-blue-100 text-blue-700",
  High: "bg-orange-100 text-orange-700",
  Urgent: "bg-red-100 text-red-700",
};

export const supportTicketStatusOptions = [
  localizedOption("", NS, "status.all", "Tất cả"),
  ...Object.entries(STATUS_KEYS).map(([value, key]) => localizedOption(value, NS, key)),
];

export const supportTicketEditableStatusOptions = supportTicketStatusOptions.filter((option) => option.value);

export const supportTicketPriorityOptions = Object.entries(PRIORITY_KEYS).map(([value, key]) => localizedOption(value, NS, key));

const CATEGORY_KEYS = {
  Booking: "category.booking",
  Payment: "category.payment",
  Vehicle: "category.vehicle",
  Account: "category.account",
  Other: "category.other",
} as const;

export const supportTicketCategoryOptions = Object.entries(CATEGORY_KEYS).map(([value, key]) => localizedOption(value, NS, key));

export function ticketCategory(value: string) {
  const option = supportTicketCategoryOptions.find((item) => item.value === value);
  return option ? option.label : value;
}

export function formatSupportTicketDateTime(value?: string | null) {
  if (!value) return "-";
  const date = new Date(value);
  return `${date.getDate().toString().padStart(2, "0")}/${(date.getMonth() + 1).toString().padStart(2, "0")}/${date.getFullYear()} ${date
    .getHours()
    .toString()
    .padStart(2, "0")}:${date.getMinutes().toString().padStart(2, "0")}`;
}
