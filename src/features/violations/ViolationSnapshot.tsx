import { useTranslation } from "react-i18next";

const labelKeys: Record<string, string> = { Id: "snapshot.fields.id", FullName: "snapshot.fields.fullName", Status: "snapshot.fields.status",
  OwnerId: "snapshot.fields.ownerId", CustomerId: "snapshot.fields.customerId", VehicleId: "snapshot.fields.vehicleId", LicensePlate: "snapshot.fields.licensePlate",
  Description: "snapshot.fields.description", BookingCode: "snapshot.fields.bookingCode", StartDate: "snapshot.fields.startDate", EndDate: "snapshot.fields.endDate" };
const statusKeys: Record<string, string> = { Active: "snapshot.statuses.active", Suspended: "snapshot.statuses.suspended", Deleted: "snapshot.statuses.deleted",
  Pending: "snapshot.statuses.pending", Approved: "snapshot.statuses.approved", Hidden: "snapshot.statuses.hidden", Rejected: "snapshot.statuses.rejected",
  Confirmed: "snapshot.statuses.confirmed", InProgress: "snapshot.statuses.inProgress", Returning: "snapshot.statuses.returning",
  Completed: "snapshot.statuses.completed", Cancelled: "snapshot.statuses.cancelled" };
export default function ViolationSnapshot({ json }: { json: string }) {
  const { t } = useTranslation("violations");
  let entries: [string, unknown][];
  try { entries = Object.entries(JSON.parse(json)); } catch { return <p className="text-sm text-text-muted">{t("snapshot.unreadable")}</p>; }
  return <dl className="mt-3 space-y-2 text-sm">{entries.filter(([key]) => labelKeys[key]).map(([key, value]) => <div key={key} className="grid gap-1 sm:grid-cols-[190px_minmax(0,1fr)]">
    <dt className="text-text-muted">{t(labelKeys[key])}</dt><dd className="whitespace-pre-wrap break-words">{value == null ? t("snapshot.empty") : key === "Status" ? statusKeys[String(value)] ? t(statusKeys[String(value)]) : String(value)
      : key === "StartDate" || key === "EndDate" ? new Date(String(value)).toLocaleString("vi-VN") : String(value)}</dd></div>)}</dl>;
}
