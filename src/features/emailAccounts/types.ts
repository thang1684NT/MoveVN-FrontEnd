export interface EmailAccountResponse {
  id: number;
  code: string;
  displayName: string;
  fromEmail: string;
  fromName: string;
  replyToEmail: string | null;
  smtpHost: string;
  smtpPort: number;
  enableSsl: boolean;
  smtpUsername: string | null;
  hasPassword: boolean;
  dailyQuota: number;
  sentToday: number;
  remainingQuota: number;
  quotaResetAt: string;
  isActive: boolean;
  lastTestedAt: string | null;
  lastTestResult: string | null;
  createdAt: string;
  updatedAt: string;
  purposes: string[];
}

export interface EmailAccountOption {
  id: number;
  code: string;
  displayName: string;
  fromEmail: string;
  fromName: string;
  dailyQuota: number;
  remainingQuota: number;
}

export interface EmailAccountRequest {
  code: string;
  displayName: string;
  fromEmail: string;
  fromName: string;
  replyToEmail: string | null;
  smtpHost: string;
  smtpPort: number;
  enableSsl: boolean;
  smtpUsername: string | null;
  smtpPassword: string | null;
  dailyQuota: number;
  isActive: boolean;
}

export interface EmailAccountFilters {
  keyword?: string;
  isActive?: boolean;
  page: number;
  pageSize: number;
}

export interface EmailRoutingRule {
  emailType: string;
  primaryEmailAccountId: number | null;
  primaryEmailAccountName: string | null;
  primaryFromEmail: string | null;
  fallbackEmailAccountId: number | null;
  fallbackEmailAccountName: string | null;
  fallbackFromEmail: string | null;
}

export interface UpdateEmailRoutingRuleRequest {
  primaryEmailAccountId: number | null;
  fallbackEmailAccountId: number | null;
}
