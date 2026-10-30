import type { InspectionReportResponse } from "../types";

export default function CheckoutReportHistory({ report }: { report: InspectionReportResponse }) {
  return <details className="rounded-md border border-ui-border bg-surface-card p-3 text-sm">
    <summary className="cursor-pointer font-semibold">Biên bản phiên bản {report.version ?? 1} — lịch sử chỉnh sửa</summary>
    <div className="mt-2 space-y-2">
      {(report.revisions ?? []).map(revision => {
        let snapshot: { ActualReturnAt?: string; OdometerKm?: number; LateReturnFee?: number; ExcessMileageFee?: number; AdditionalSurcharges?: { TermId: number; Name: string; Amount: number; Note?: string }[] } = {};
        try { snapshot = JSON.parse(revision.snapshotJson); } catch { /* Retain the audit metadata if old snapshots differ. */ }
        return <div key={revision.version} className="rounded-md bg-surface-base p-2">
          <p>Phiên bản {revision.version} · {new Date(revision.createdAt).toLocaleString("vi-VN")}</p>
          <p>{revision.reason}</p>
          <p>Giờ bàn giao: {snapshot.ActualReturnAt ? new Date(snapshot.ActualReturnAt).toLocaleString("vi-VN") : "—"} · Km: {snapshot.OdometerKm ?? "—"} · Phí trả trễ: {(snapshot.LateReturnFee ?? 0).toLocaleString("vi-VN")}đ · Phí vượt km: {(snapshot.ExcessMileageFee ?? 0).toLocaleString("vi-VN")}đ</p>
          {(snapshot.AdditionalSurcharges ?? []).map(f => <p key={f.TermId}>{f.Name}: {f.Amount.toLocaleString("vi-VN")}đ · {f.Note}</p>)}
        </div>;
      })}
    </div>
  </details>;
}
