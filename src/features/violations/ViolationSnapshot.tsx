const labels: Record<string, string> = { Id: "Mã đối tượng", FullName: "Họ tên", Status: "Trạng thái khi báo cáo",
  OwnerId: "Mã chủ xe", CustomerId: "Mã khách thuê", VehicleId: "Mã xe", LicensePlate: "Biển số",
  Description: "Mô tả tin xe", BookingCode: "Mã booking", StartDate: "Ngày nhận xe", EndDate: "Ngày trả xe" };
const statuses: Record<string, string> = { Active: "Hoạt động", Suspended: "Tạm khóa", Deleted: "Đã xóa",
  Pending: "Chờ xử lý", Approved: "Đã duyệt", Hidden: "Đã ẩn", Rejected: "Từ chối", Confirmed: "Đã xác nhận",
  InProgress: "Đang thuê", Returning: "Đang trả xe", Completed: "Hoàn tất", Cancelled: "Đã hủy" };
export default function ViolationSnapshot({ json }: { json: string }) {
  let entries: [string, unknown][];
  try { entries = Object.entries(JSON.parse(json)); } catch { return <p className="text-sm text-text-muted">Không đọc được thông tin lưu tại thời điểm báo cáo.</p>; }
  return <dl className="mt-3 space-y-2 text-sm">{entries.filter(([key]) => labels[key]).map(([key, value]) => <div key={key} className="grid gap-1 sm:grid-cols-[190px_minmax(0,1fr)]">
    <dt className="text-text-muted">{labels[key]}</dt><dd className="whitespace-pre-wrap break-words">{value == null ? "Không có thông tin" : key === "Status" ? statuses[String(value)] ?? String(value)
      : key === "StartDate" || key === "EndDate" ? new Date(String(value)).toLocaleString("vi-VN") : String(value)}</dd></div>)}</dl>;
}
