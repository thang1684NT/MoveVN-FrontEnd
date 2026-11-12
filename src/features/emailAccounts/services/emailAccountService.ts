import i18n from "@/i18n";
import { apiClient } from "@/services/apiClient";
import { endpoints } from "@/services/endpoints";
import type { ApiResponse } from "@/features/auth/types";
import type { PagedResult } from "@/features/admin/types";
import type {
  EmailAccountFilters,
  EmailAccountOption,
  EmailAccountRequest,
  EmailAccountResponse,
  EmailRoutingRule,
  UpdateEmailRoutingRuleRequest,
} from "@/features/emailAccounts/types";

function adminMessage(key: string) {
  return i18n.t(key, { ns: "admin" });
}

function ensureData<T>(res: { data: ApiResponse<T> }, fallbackKey: string): T {
  if (!res.data.status || res.data.data === null || res.data.data === undefined) {
    throw new Error(res.data.message || adminMessage(fallbackKey));
  }
  return res.data.data;
}

export async function getEmailAccounts(
  params: EmailAccountFilters,
): Promise<PagedResult<EmailAccountResponse>> {
  const res = await apiClient.get<ApiResponse<PagedResult<EmailAccountResponse>>>(
    endpoints.admin.emailAccounts,
    { params },
  );
  return ensureData(res, "emailAccounts.errors.loadFailed");
}

export async function getEmailAccountOptions(): Promise<EmailAccountOption[]> {
  const res = await apiClient.get<ApiResponse<EmailAccountOption[]>>(endpoints.admin.emailAccountOptions);
  return ensureData(res, "emailAccounts.errors.loadFailed") ?? [];
}

export async function createEmailAccount(request: EmailAccountRequest): Promise<EmailAccountResponse> {
  const res = await apiClient.post<ApiResponse<EmailAccountResponse>>(endpoints.admin.emailAccounts, request);
  return ensureData(res, "emailAccounts.errors.saveFailed");
}

export async function updateEmailAccount(
  id: number,
  request: EmailAccountRequest,
): Promise<EmailAccountResponse> {
  const res = await apiClient.put<ApiResponse<EmailAccountResponse>>(
    endpoints.admin.emailAccountById(id),
    request,
  );
  return ensureData(res, "emailAccounts.errors.saveFailed");
}

export async function deleteEmailAccount(id: number): Promise<void> {
  const res = await apiClient.delete<ApiResponse<object>>(endpoints.admin.emailAccountById(id));
  if (!res.data.status) {
    throw new Error(res.data.message || adminMessage("emailAccounts.errors.deleteFailed"));
  }
}

export async function setEmailAccountStatus(
  id: number,
  isActive: boolean,
): Promise<EmailAccountResponse> {
  const res = await apiClient.patch<ApiResponse<EmailAccountResponse>>(
    endpoints.admin.emailAccountStatus(id),
    { isActive },
  );
  return ensureData(res, "emailAccounts.errors.saveFailed");
}

export async function testEmailAccount(id: number, toEmail: string): Promise<void> {
  const res = await apiClient.post<ApiResponse<object>>(endpoints.admin.emailAccountTest(id), { toEmail });
  if (!res.data.status) {
    throw new Error(res.data.message || adminMessage("emailAccounts.errors.testFailed"));
  }
}

export async function getEmailRouting(): Promise<EmailRoutingRule[]> {
  const res = await apiClient.get<ApiResponse<EmailRoutingRule[]>>(endpoints.admin.emailAccountRouting);
  return ensureData(res, "emailAccounts.errors.loadFailed") ?? [];
}

export async function updateEmailRouting(
  emailType: string,
  request: UpdateEmailRoutingRuleRequest,
): Promise<EmailRoutingRule> {
  const res = await apiClient.put<ApiResponse<EmailRoutingRule>>(
    endpoints.admin.emailAccountRoutingByType(emailType),
    request,
  );
  return ensureData(res, "emailAccounts.errors.routingFailed");
}
