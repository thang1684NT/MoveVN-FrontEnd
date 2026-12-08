import type { ContractItem } from "@/features/contract/types";
import type { BookingResponse, InspectionReportResponse } from "./types";
import { bookingPhases } from "./bookingPhases";

export type BookingNextSection = "Contract" | "CheckIn" | "CheckOut";

export function bookingNextSection(booking: BookingResponse, reports: InspectionReportResponse[], contracts?: ContractItem[]): BookingNextSection | null {
  return bookingPhases(booking, reports, contracts).find(phase => phase.state === "current")?.id ?? null;
}
