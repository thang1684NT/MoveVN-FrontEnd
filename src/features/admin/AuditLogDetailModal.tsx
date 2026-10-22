import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, CalendarDays, Check, Copy, FileText, Scale, UserRound, Wallet } from "lucide-react";
import Modal from "@/components/common/Modal";
import Button from "@/components/common/Button";
import type { AuditLogItem } from "./services/auditLogService";
import {
  formatAuditAction,
  formatAuditDateTime,
  formatAuditEntity,
  formatAuditRole,
  parseAuditDetailEntries,
  type AuditDetailEntry,
} from "./auditLogLabels";
import { getAuditTargetUrl } from "./auditLogNavigation";

const sources: Record<string, string> = {
  Business: "Nghiệp vụ hệ thống",
  UserManagement: "Quản lý người dùng",
  ContractHistory: "Lịch sử hợp đồng",
  WithdrawalHistory: "Lịch sử rút tiền",
  LegacySQL: "Lịch sử đã đồng bộ",
};

const roleTones: Record<string, string> = {
  Admin: "bg-purple-100 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300",
  Staff: "bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300",
  Owner: "bg-brand-100 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300",
  Customer: "bg-cyan-100 text-cyan-700 dark:bg-cyan-950/40 dark:text-cyan-300",
  System: "bg-slate-200 text-slate-600 dark:bg-white/10 dark:text-gray-300",
};

type Props = {
  log: AuditLogItem | null;
  onClose: () => void;
};

/** So sánh Trước/Sau theo label để highlight field bị thay đổi ở cột Sau. */
function getChangedLabels(before: AuditDetailEntry[], after: AuditDetailEntry[]): Set<string> {
  const beforeMap = new Map<string, string>();
  for (const entry of before) {
    if (entry.label) beforeMap.set(entry.label, entry.value);
  }
  const changed = new Set<string>();
  for (const entry of after) {
    if (!entry.label) {
      if (before.length !== after.length || before.some((b, i) => b.value !== after[i]?.value)) changed.add("");
    } else if (beforeMap.get(entry.label) !== entry.value) {
      changed.add(entry.label);
    }
  }
  return changed;
}

function ChangeEntries({
  entries,
  changed,
  tone,
}: {
  entries: AuditDetailEntry[];
  changed: Set<string>;
  tone: "before" | "after";
}) {
  if (entries.length === 0) {
    return <p className="px-3 py-2.5 text-[13px] text-slate-400 dark:text-gray-500">Chưa có dữ liệu được ghi nhận</p>;
  }
  return (
    <dl className="divide-y divide-slate-100 dark:divide-ui-border">
      {entries.map((entry, index) => {
        const isChanged = tone === "after" && changed.has(entry.label);
        return (
          <div key={`${entry.label}-${index}`} className={`flex items-start justify-between gap-3 px-3 py-1.5 ${isChanged ? "bg-brand-50/70 dark:bg-brand-950/20" : ""}`}>
            {entry.label ? (
              <>
                <dt className="shrink-0 pt-px text-xs text-slate-400 dark:text-gray-500">{entry.label}</dt>
                <dd className={`min-w-0 flex-1 break-words text-right text-[13px] leading-5 ${isChanged ? "font-semibold text-brand-800 dark:text-brand-200" : tone === "after" ? "font-medium text-slate-700 dark:text-gray-200" : "text-slate-500 dark:text-gray-400"}`}>
                  {entry.value}
                </dd>
              </>
            ) : (
              <dd className={`min-w-0 flex-1 break-words text-[13px] leading-5 ${isChanged ? "font-semibold text-brand-800 dark:text-brand-200" : tone === "after" ? "font-medium text-slate-700 dark:text-gray-200" : "text-slate-500 dark:text-gray-400"}`}>
                {entry.value}
              </dd>
            )}
          </div>
        );
      })}
    </dl>
  );
}

export default function AuditLogDetailModal({ log, onClose }: Props) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
    if (!log) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [log, onClose]);

  if (!log) return null;

  const beforeEntries = parseAuditDetailEntries(log.oldValue, log.entityType);
  const afterEntries = parseAuditDetailEntries(log.newValue, log.entityType);
  const changedLabels = getChangedLabels(beforeEntries, afterEntries);
  const targetUrl = getAuditTargetUrl(log);
  const entityLabel = `${formatAuditEntity(log.entityType)}${log.entityId != null ? ` #${log.entityId}` : ""}`;
  const EntityIcon = log.entityType === "Booking" ? CalendarDays : log.entityType === "User" ? UserRound : log.entityType === "Wallet" ? Wallet : log.entityType === "Dispute" ? Scale : FileText;
  const hasActor = log.actorId != null && log.actorId > 0;
  const actorName =
    log.actorName?.trim() ||
    (hasActor ? `Người dùng #${log.actorId}` : log.actorRole && log.actorRole !== "System" ? "Không rõ người thực hiện" : "Hệ thống");

  async function copyCorrelationId() {
    if (!log?.correlationId) return;
    try {
      await navigator.clipboard.writeText(log.correlationId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Modal isOpen backdropBlur={false} title={`Chi tiết nhật ký #${log.id}`} onClose={onClose} className="max-w-2xl shadow-lg">
      <div className="space-y-5 text-sm">
        {/* 1. Tóm tắt */}
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-gray-400">
          <span className="tabular-nums">{formatAuditDateTime(log.createdAt)}</span>
          <span aria-hidden="true">·</span>
          {log.outcome === "Succeeded" && (
            <span className="rounded-full bg-emerald-100 px-2.5 py-1 font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
              Ghi nhận thành công
            </span>
          )}
          {log.outcome === "Failed" && (
            <span className="rounded-full bg-rose-100 px-2.5 py-1 font-semibold text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
              Thất bại
            </span>
          )}
          <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium tabular-nums dark:bg-white/10">#{log.id}</span>
        </div>

        <dl className="grid gap-4 rounded-lg border border-slate-200 bg-slate-50/60 p-4 sm:grid-cols-2 dark:border-ui-border dark:bg-white/[0.02]">
          <div className="space-y-1">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Người thực hiện</dt>
            <dd className="font-semibold text-slate-800 dark:text-gray-100">
              {hasActor ? (
                <Link
                  to={`/admin/users/${log.actorId}`}
                  className="rounded-sm hover:text-brand-700 hover:underline hover:underline-offset-4 dark:hover:text-brand-300"
                >
                  {actorName}
                </Link>
              ) : (
                actorName
              )}
            </dd>
            <dd>
              <span
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${roleTones[log.actorRole ?? ""] ?? roleTones.System}`}
              >
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
                {formatAuditRole(log.actorRole)}
              </span>
            </dd>
          </div>
          <div className="space-y-1">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Hành động</dt>
            <dd className="font-semibold leading-6 text-slate-900 dark:text-gray-100">{formatAuditAction(log.action)}</dd>
            <dt className="pt-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Đối tượng</dt>
            <dd>
              {targetUrl ? (
                <Link
                  to={targetUrl}
                  className="inline-flex max-w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:border-brand-200 hover:text-brand-700 dark:border-ui-border dark:bg-white/[0.03] dark:text-gray-200 dark:hover:text-brand-300"
                >
                  <EntityIcon aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span className="truncate">{entityLabel}</span>
                  <ArrowUpRight aria-hidden="true" className="h-3 w-3 shrink-0 text-slate-400" />
                </Link>
              ) : (
                <span className="text-xs text-slate-600 dark:text-gray-300">{entityLabel}</span>
              )}
            </dd>
          </div>
        </dl>

        {/* 2. Thay đổi dữ liệu */}
        <section aria-label="Thay đổi dữ liệu">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-gray-400">
            Thay đổi dữ liệu
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-white dark:border-ui-border dark:bg-white/[0.02]">
              <p className="border-b border-slate-100 px-3 py-2 text-xs font-bold text-slate-500 dark:border-ui-border dark:text-gray-400">
                Trước
              </p>
              <div className="max-h-[220px] overflow-auto py-1">
                <ChangeEntries entries={beforeEntries} changed={changedLabels} tone="before" />
              </div>
            </div>
            <div className="rounded-lg border border-brand-200 bg-brand-50/50 dark:border-brand-900/40 dark:bg-brand-950/20">
              <p className="border-b border-brand-100 px-3 py-2 text-xs font-bold text-brand-700 dark:border-brand-900/40 dark:text-brand-300">
                Sau
              </p>
              <div className="max-h-[220px] overflow-auto py-1">
                <ChangeEntries entries={afterEntries} changed={changedLabels} tone="after" />
              </div>
            </div>
          </div>
          {changedLabels.size > 0 && (
            <p className="mt-1.5 text-xs text-slate-400 dark:text-gray-500">Hàng nền sáng là field đã thay đổi.</p>
          )}
        </section>

        {/* 3. Thông tin kỹ thuật */}
        <section aria-label="Thông tin kỹ thuật" className="rounded-lg bg-slate-50 p-4 dark:bg-white/[0.03]">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-gray-400">
            Thông tin kỹ thuật
          </h3>
          <dl className="grid gap-3 text-[13px] sm:grid-cols-2">
            <div>
              <dt className="text-slate-400">Nguồn nhật ký</dt>
              <dd className="mt-0.5 font-medium text-slate-700 dark:text-gray-200">
                {sources[log.source ?? ""] || log.source || "Chưa có thông tin nguồn"}
              </dd>
            </div>
            {log.ipAddress && (
              <div>
                <dt className="text-slate-400">Địa chỉ IP</dt>
                <dd className="mt-0.5 font-medium tabular-nums text-slate-700 dark:text-gray-200">{log.ipAddress}</dd>
              </div>
            )}
            {log.correlationId && (
              <div className="sm:col-span-2">
                <dt className="text-slate-400">Mã truy vết yêu cầu</dt>
                <dd className="mt-1 flex items-center gap-2">
                  <code className="min-w-0 flex-1 break-all rounded bg-white px-2 py-1.5 font-mono text-xs text-slate-700 dark:bg-black/20 dark:text-gray-200">
                    {log.correlationId}
                  </code>
                  <button
                    type="button"
                    onClick={() => void copyCorrelationId()}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 dark:border-ui-border dark:bg-white/5 dark:text-gray-300"
                    title="Sao chép mã truy vết"
                    aria-label="Sao chép mã truy vết"
                  >
                    {copied ? <Check aria-hidden="true" className="h-4 w-4 text-emerald-600" /> : <Copy aria-hidden="true" className="h-4 w-4" />}
                  </button>
                </dd>
              </div>
            )}
            {log.userAgent && (
              <div className="sm:col-span-2">
                <dt className="text-slate-400">Trình duyệt</dt>
                <dd className="mt-0.5 break-words text-slate-600 dark:text-gray-300">{log.userAgent}</dd>
              </div>
            )}
          </dl>
        </section>

        {/* Footer */}
        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end dark:border-ui-border">
          {targetUrl && (
            <Link
              to={targetUrl}
              className="inline-flex min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
            >
              Mở đối tượng liên quan
              <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          )}
          <Button variant="secondary" onClick={onClose}>
            Đóng
          </Button>
        </div>
      </div>
    </Modal>
  );
}
