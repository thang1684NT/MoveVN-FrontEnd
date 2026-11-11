import { CheckCircle2, Fingerprint, KeyRound, Send, ShieldCheck, Users, XCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import SectionPanel from "@/components/dashboard/SectionPanel";
import StatCard from "@/components/dashboard/StatCard";
import i18n from "@/i18n";
import { getVerificationExplorer } from "../reportService";
import { useReportExplorer } from "../useReportExplorer";
import { numberFormat, reportDateTime } from "../reportUtils";
import type { ReportFilters } from "../types";
import { ExplorerState, ExplorerTable, explorerCell } from "./ExplorerCommon";

const t = (key: string, vars?: Record<string, string | number>) => i18n.t(key, { ns: "reporting", ...vars });
const translated = (keys: Record<string, string>): Record<string, string> => {
  const result: Record<string, string> = {};
  Object.entries(keys).forEach(([code, key]) => Object.defineProperty(result, code, { get: () => t(key), enumerable: true }));
  return result;
};
const purposes = translated({
  Register: "verification.purposes.Register", VerifyEmail: "verification.purposes.VerifyEmail", ForgotPassword: "verification.purposes.ForgotPassword",
  BankAccountUpdate: "verification.purposes.BankAccountUpdate", SetupPin: "verification.purposes.SetupPin", ForgotPin: "verification.purposes.ForgotPin",
  ContractView: "verification.purposes.ContractView", ContractSign: "verification.purposes.ContractSign",
});
const statusLabels = translated({
  Processing: "verification.statuses.Processing", Pending: "verification.statuses.Pending", NeedMoreInfo: "verification.statuses.NeedMoreInfo",
  Verified: "verification.statuses.Verified", Rejected: "verification.statuses.Rejected", Failed: "verification.statuses.Failed",
});
const statusTones: Record<string, string> = {
  Verified: "text-emerald-700 dark:text-emerald-400", Rejected: "text-rose-700 dark:text-rose-400",
  Failed: "text-rose-700 dark:text-rose-400", Pending: "text-amber-700 dark:text-amber-400",
  NeedMoreInfo: "text-amber-700 dark:text-amber-400", Processing: "text-blue-700 dark:text-blue-400",
};

export default function VerificationReportPanel({ filters }: { filters: ReportFilters }) {
  const { t: tr } = useTranslation("reporting");
  const result = useReportExplorer(getVerificationExplorer, { ...filters, page: 1, pageSize: 10 });
  const data = result.data;
  return <div className="space-y-5" aria-busy={result.loading} aria-label={tr("verification.aria")}>
    <ExplorerState {...result} />
    {data && <>
      <SectionPanel title={tr("verification.otpTitle")} description={tr("verification.otpDescription")}>
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label={tr("verification.otpCreated")} value={numberFormat.format(data.otp.created)} icon={Send} description={tr("verification.otpCreatedDescription")} />
          <StatCard label={tr("verification.otpSuccessful")} value={numberFormat.format(data.otp.successfulInPeriod)} icon={CheckCircle2} tone="emerald" description={tr("verification.otpSuccessfulDescription")} />
          <StatCard label={tr("verification.otpFailed")} value={numberFormat.format(data.otp.failedAttempts)} icon={XCircle} tone="rose" description={tr("verification.otpFailedDescription")} />
        </div>
        <div className="mt-5"><ExplorerTable centeredHeaders={[tr("verification.headers.created"), tr("verification.headers.used"), tr("verification.headers.unused"), tr("verification.headers.failed"), tr("verification.headers.successful")]} headers={[tr("verification.headers.purpose"), tr("verification.headers.created"), tr("verification.headers.used"), tr("verification.headers.unused"), tr("verification.headers.failed"), tr("verification.headers.successful")]}>
          {data.otp.purposes.map(row => <tr key={row.purpose}>
            <td className={explorerCell}><span className="flex items-center gap-2"><KeyRound aria-hidden="true" className="h-4 w-4 shrink-0 text-text-secondary" />{purposes[row.purpose] ?? row.purpose}</span></td>
            {[row.created, row.used, row.unused, row.failedAttempts, row.successfulInPeriod].map((value, index) => <td key={index} className={`${explorerCell} text-center tabular-nums`}>{numberFormat.format(value)}</td>)}
          </tr>)}
          <tr className="bg-surface-subtle font-semibold"><td className={explorerCell}>{tr("verification.total")}</td>{[data.otp.created, data.otp.used, data.otp.unused, data.otp.failedAttempts, data.otp.successfulInPeriod].map((value, index) => <td key={index} className={`${explorerCell} text-center tabular-nums`}>{numberFormat.format(value)}</td>)}</tr>
        </ExplorerTable></div>
        <div className="mt-4 space-y-2 rounded-md bg-surface-subtle p-4 text-sm leading-6 text-text-secondary">
          <p>{tr("verification.note1")}</p>
          <p>{tr("verification.note2")}</p>
          <p>{tr("verification.note3")}</p>
        </div>
        {data.otp.usedWithoutTimestamp > 0 && <p role="status" className="mt-3 text-sm text-amber-700 dark:text-amber-300">{tr("verification.usedWithoutTimestamp", { value: numberFormat.format(data.otp.usedWithoutTimestamp) })}</p>}
      </SectionPanel>
      <SectionPanel title={tr("verification.nidTitle")} description={tr("verification.nidDescription")}>
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label={tr("verification.nidSubmitted")} value={numberFormat.format(data.nationalId.submitted)} icon={Fingerprint} description={tr("verification.nidSubmittedDescription")} />
          <StatCard label={tr("verification.nidVerified")} value={numberFormat.format(data.nationalId.verifiedInPeriod)} icon={ShieldCheck} tone="emerald" description={tr("verification.nidVerifiedDescription")} />
          <StatCard label={tr("verification.nidApplicants")} value={numberFormat.format(data.nationalId.applicants)} icon={Users} tone="blue" description={tr("verification.nidApplicantsDescription")} />
        </div>
        <h3 className="mb-3 mt-5 text-sm font-semibold">{tr("verification.nidStatusesTitle")}</h3>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{data.nationalId.statuses.map(row => <article key={row.status} className="rounded-lg border border-ui-border bg-surface-subtle p-4">
          <p className="text-sm text-text-secondary">{statusLabels[row.status] ?? row.status}</p>
          <div className="mt-2 flex items-baseline justify-between gap-3"><strong className={`text-2xl tabular-nums ${statusTones[row.status] ?? "text-text-primary"}`}>{numberFormat.format(row.count)}</strong><span className="text-sm tabular-nums text-text-secondary">{numberFormat.format(row.percentage)}%</span></div>
        </article>)}</div>
        <p className="mt-4 rounded-md bg-surface-subtle p-4 text-sm leading-6 text-text-secondary">{tr("verification.nidStatusNote")}</p>
        {data.nationalId.verifiedWithoutTimestamp > 0 && <p role="status" className="mt-3 text-sm text-amber-700 dark:text-amber-300">{tr("verification.nidVerifiedWithoutTimestamp", { value: numberFormat.format(data.nationalId.verifiedWithoutTimestamp) })}</p>}
      </SectionPanel>
      <p className="flex items-center gap-2 text-xs text-text-secondary"><ShieldCheck aria-hidden="true" className="h-4 w-4 shrink-0" />{tr("verification.footer", { time: reportDateTime(data.snapshotAt) })}</p>
    </>}
  </div>;
}
