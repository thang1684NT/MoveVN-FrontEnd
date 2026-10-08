export default function CheckoutDecisionSummary({ json, appliedAt }: { json?: string | null; appliedAt?: string | null }) {
  if (!json) return null;
  let decision: { FinalLateReturnFee: number; ActualReturnAt?: string };
  try { decision = JSON.parse(json); } catch { return null; }
  return <div className="mt-3 rounded-md border border-blue-200 bg-blue-50 p-3 text-sm">
    <p>Phụ phí checkout cuối cùng theo quyết định: {decision.FinalLateReturnFee.toLocaleString("vi-VN")}đ.</p>
    {decision.ActualReturnAt && <p>Giờ bàn giao điều chỉnh: {new Date(decision.ActualReturnAt).toLocaleString("vi-VN")}</p>}
    <p>{appliedAt ? `Đã áp dụng ngày ${new Date(appliedAt).toLocaleString("vi-VN")}.` : "Chưa áp dụng; chờ quyết định có hiệu lực."}</p>
  </div>;
}
