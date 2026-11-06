import type { AssistantAnswer, ResourceCard } from "@/features/assistant/assistantService";

export type FunnelStep = "dates" | "vehicle" | "promo" | "info" | "confirm" | "payment";

// Labels are keys in the "booking" namespace; render them with t(`booking:${label}`).
export const FUNNEL_STEPS: { id: FunnelStep; label: string }[] = [
  { id: "dates", label: "funnel.dates" },
  { id: "vehicle", label: "funnel.vehicle" },
  { id: "promo", label: "funnel.promo" },
  { id: "info", label: "funnel.info" },
  { id: "confirm", label: "funnel.confirm" },
  { id: "payment", label: "funnel.payment" },
];

export interface FunnelPrefill {
  startDateTimeLocal: string;
  endDateTimeLocal: string;
  vehicles: ResourceCard[];
}

/** Rút ngày + danh sách xe từ câu trả lời tìm xe gần nhất của AI để điền sẵn funnel. */
export function prefillFromAnswer(answer: AssistantAnswer | null | undefined): FunnelPrefill | null {
  if (!answer) return null;
  const group = answer.cards.find((c) => c.name === "vehicles.search");
  if (!group) return null;
  const data = group.data as {
    startDate?: string;
    endDate?: string;
    items?: ResourceCard[];
  } & ResourceCard;
  const items = (data.items ?? []).filter((c) => c.id);
  if (items.length === 0) return null;
  const toLocal = (iso?: string) => {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };
  return {
    startDateTimeLocal: toLocal(data.startDate),
    endDateTimeLocal: toLocal(data.endDate),
    vehicles: items.slice(0, 5),
  };
}

/** So giá lúc chọn xe với giá báo mới nhất: dương = tăng giá, cần cảnh báo. */
export function priceDiff(oldTotal: number | null, freshTotal: number | null): number | null {
  if (oldTotal == null || freshTotal == null) return null;
  return Math.round(freshTotal - oldTotal);
}

export const toIso = (local: string) => (local ? new Date(local).toISOString() : "");
