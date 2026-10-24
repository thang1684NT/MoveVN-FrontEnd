export type TicketAudience = "Customer" | "Owner";

export function supportTicketRoot(roles: readonly string[], activeRole?: string | null) {
  const role = activeRole && roles.includes(activeRole) ? activeRole
    : ["Admin", "Staff", "Owner", "Customer"].find(value => roles.includes(value));
  if (role === "Admin" || role === "Staff") return "/support-tickets";
  return role === "Owner" ? "/owner/support-tickets" : "/customer/support-tickets";
}

// Existing notifications and assistant handoffs can contain the old customer URL.
// Choose a UI destination; the API still checks ticket ownership independently.
export function ticketNotificationTarget(data: { targetPath?: unknown; ticketId?: unknown }, roles: readonly string[], activeRole?: string | null) {
  const match = typeof data.targetPath === "string"
    ? /^\/(?:customer\/|owner\/|staff\/|admin\/)?support-tickets\/(\d+)$/.exec(data.targetPath) : null;
  const id = match ? Number(match[1]) : data.ticketId;
  return typeof id === "number" && Number.isSafeInteger(id) && id > 0
    ? `${supportTicketRoot(roles, activeRole)}/${id}` : null;
}
