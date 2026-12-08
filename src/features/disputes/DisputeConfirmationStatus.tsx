import { CheckCircle2, Clock3 } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { DisputeDetailResponse } from "./types";

export default function DisputeConfirmationStatus({ dispute, settlement = false }: { dispute: DisputeDetailResponse; settlement?: boolean }) {
  const { t } = useTranslation("disputes");
  return <dl className="dispute-confirmations">
    {(["Customer", "Owner"] as const).map(party => {
      const confirmed = settlement
        ? party === "Customer" ? dispute.customerExternalConfirmed : dispute.ownerExternalConfirmed
        : party === "Customer" ? dispute.customerAccepted : dispute.ownerAccepted;
      return <div key={party} data-confirmed={confirmed}>
        <dt>{t(`party.${party}`)}</dt>
        <dd>{confirmed ? <CheckCircle2 aria-hidden="true" /> : <Clock3 aria-hidden="true" />}{t(confirmed ? "workflow.confirmed" : "workflow.awaitingConfirmation")}</dd>
      </div>;
    })}
  </dl>;
}
