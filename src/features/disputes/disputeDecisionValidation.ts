import type { DisputeDetailResponse } from "./types";
import { validResponsibilityPercent } from "./compensationAllocation";

type DecisionDraft = {
  resolution: string;
  compensationDirection: string;
  compensationAmount: string;
  customerResponsibilityPercent?: string;
  ownerResponsibilityPercent?: string;
};

function isVnd(value: string, max = Number.MAX_SAFE_INTEGER) {
  return !!value.trim() && Number.isSafeInteger(Number(value)) && Number(value) >= 0 && Number(value) <= max;
}

export function validateDisputeDecision(draft: DecisionDraft, paymentNote: string, dispute: DisputeDetailResponse): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!draft.resolution.trim()) errors.resolution = "validation.resolutionRequired";
  if (dispute.reportType === "Payment" && !paymentNote.trim()) errors.paymentNote = "validation.paymentNoteRequired";
  if (draft.compensationDirection !== "NoCompensation") {
    if (!isVnd(draft.compensationAmount, 1_000_000_000_000)) errors.compensationAmount = "validation.compensationAmount";
    if (draft.customerResponsibilityPercent !== undefined || draft.ownerResponsibilityPercent !== undefined) {
      if (!validResponsibilityPercent(draft.customerResponsibilityPercent ?? "") || !validResponsibilityPercent(draft.ownerResponsibilityPercent ?? "")
        || Math.round(Number(draft.customerResponsibilityPercent) * 100) + Math.round(Number(draft.ownerResponsibilityPercent) * 100) !== 10000) errors.responsibilityPercent = "allocation.percentError";
    }
  }
  return errors;
}
