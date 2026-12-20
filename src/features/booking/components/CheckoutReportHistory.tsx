import type { InspectionReportResponse } from "../types";
import { useTranslation } from "react-i18next";
import { getFormatLocale } from "@/i18n/formatLocale";
import { formatVietnamDateTime } from "@/utils/formatDate";

const fmt = (value: number) => `${new Intl.NumberFormat(getFormatLocale()).format(value)}đ`;

export default function CheckoutReportHistory({ report }: { report: InspectionReportResponse }) {
  const { t } = useTranslation("booking");
  return <details className="rounded-md border border-ui-border bg-surface-card p-3 text-sm">
    <summary className="cursor-pointer font-semibold">{t("checkout.historySummary", { version: report.displayVersion ?? report.version ?? 1 })}</summary>
    <div className="mt-2 space-y-2">
      {(report.revisions ?? []).map((revision, index) => {
        let snapshot: { ActualReturnAt?: string; OdometerKm?: number; LateReturnFee?: number; ExcessMileageFee?: number; AdditionalSurcharges?: { TermId: number; Name: string; Amount: number; Note?: string }[] } = {};
        try { snapshot = JSON.parse(revision.snapshotJson); } catch { /* Retain the audit metadata if old snapshots differ. */ }
        return <div key={revision.version} className="rounded-md bg-surface-base p-2">
          <p>{t("checkout.historyVersion", { version: report.displayVersion == null ? revision.version : index + 1, time: formatVietnamDateTime(revision.createdAt) })}</p>
          <p>{revision.reason}</p>
          <p>{t("checkout.historyLine", {
            time: snapshot.ActualReturnAt ? formatVietnamDateTime(snapshot.ActualReturnAt) : "—",
            km: snapshot.OdometerKm ?? "—",
            lateFee: fmt(snapshot.LateReturnFee ?? 0),
            excessFee: fmt(snapshot.ExcessMileageFee ?? 0),
          })}</p>
          {(snapshot.AdditionalSurcharges ?? []).map(f => <p key={f.TermId}>{f.Name}: {new Intl.NumberFormat(getFormatLocale()).format(f.Amount)}đ · {f.Note}</p>)}
        </div>;
      })}
    </div>
  </details>;
}
