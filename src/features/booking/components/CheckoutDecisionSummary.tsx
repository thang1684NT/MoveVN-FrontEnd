export default function CheckoutDecisionSummary({ json, appliedAt }: { json?: string | null; appliedAt?: string | null }) {
  if (!json) return null;
  let decision: { FinalLateReturnFee?: number; FinalExcessMileageFee?: number; AdditionalSurchargeAdjustments?: { TermId: number; FinalAmount: number }[]; RefundExternalPaymentsToWallet?: boolean; ActualReturnAt?: string };
  try { decision = JSON.parse(json); } catch { return null; }
  const money = (value: number) => value.toLocaleString("vi-VN") + "đ";
  return <div className="mt-3 rounded-md border border-blue-200 bg-blue-50 p-3 text-sm">
    <p>Phí trả trễ cuối cùng: {money(decision.FinalLateReturnFee ?? 0)}</p>
    {decision.FinalExcessMileageFee != null && <p>Phí vượt km cuối cùng: {money(decision.FinalExcessMileageFee)}</p>}
    {(decision.AdditionalSurchargeAdjustments ?? []).map(f => <p key={f.TermId}>Phụ thu theo điều khoản #{f.TermId}: {money(f.FinalAmount)}</p>)}
    {decision.RefundExternalPaymentsToWallet && <p>Chênh lệch khoản đã trả trực tiếp được hoàn từ ví chủ xe vào ví khách.</p>}
    {decision.ActualReturnAt && <p>Giờ bàn giao điều chỉnh: {new Date(decision.ActualReturnAt).toLocaleString("vi-VN")}</p>}
    <p>{appliedAt ? "Đã áp dụng ngày " + new Date(appliedAt).toLocaleString("vi-VN") : "Chưa áp dụng; chờ quyết định có hiệu lực."}</p>
  </div>;
}
