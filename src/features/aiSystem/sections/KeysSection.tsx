import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertTriangle, CheckCircle2, KeyRound, Pencil, Plus, XCircle } from "lucide-react";
import Button from "@/components/common/Button";
import { getFormatLocale } from "@/i18n/formatLocale";
import {
  CapabilityChip,
  DataTable,
  EmptyBlock,
  FilterSelect,
  InlineButton,
  Pill,
  RowActions,
  SearchField,
  SectionHeader,
  StatusPill,
} from "@/features/aiSystem/components/AiSystemUi";
import { formatNumber, relativeTime } from "@/features/aiSystem/aiSystemModel";
import type { AiSectionSharedProps } from "@/features/aiSystem/sections/types";

export default function KeysSection({ data, maps, onCreate, onEdit }: AiSectionSharedProps) {
  const { t } = useTranslation("admin");
  const locale = getFormatLocale();
  const [query, setQuery] = useState("");
  const [providerId, setProviderId] = useState("all");
  const [status, setStatus] = useState("all");

  const missingKeys = data.providerKeys.filter((key) => key.isActive && !key.hasKey);

  const keys = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return data.providerKeys.filter((key) => {
      if (providerId !== "all" && String(key.providerId) !== providerId) return false;
      if (status === "on" && !key.isActive) return false;
      if (status === "off" && key.isActive) return false;
      if (status === "missing" && key.hasKey) return false;
      if (status === "failed" && !key.lastTestStatus) return false;
      if (!needle) return true;
      return [key.name, maps.providerById.get(key.providerId)?.name ?? "", maps.providerById.get(key.providerId)?.code ?? ""]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [data.providerKeys, maps.providerById, providerId, query, status]);

  return (
    <section className="min-w-0 space-y-4">
      <SectionHeader
        icon={KeyRound}
        title={t("aiSystem.keys.title")}
        description={t("aiSystem.keys.description")}
        count={data.providerKeys.length}
        actions={
          <Button type="button" size="sm" onClick={() => onCreate("key")}>
            <Plus className="h-4 w-4" />
            {t("aiSystem.keys.create")}
          </Button>
        }
      />

      {missingKeys.length > 0 ? (
        <div
          role="status"
          className="flex min-w-0 flex-wrap items-start justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-400/20 dark:bg-amber-500/10 dark:text-amber-200"
        >
          <p className="flex min-w-0 items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{t("aiSystem.keys.missingBanner", { count: missingKeys.length })}</span>
          </p>
          <button
            type="button"
            onClick={() => onEdit("key", missingKeys[0])}
            className="text-xs font-semibold underline underline-offset-4"
          >
            {t("aiSystem.keys.fixFirst")}
          </button>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <SearchField
          value={query}
          onChange={setQuery}
          placeholder={t("aiSystem.catalog.searchHelp")}
          className="w-full sm:max-w-xs"
        />
        <FilterSelect
          value={providerId}
          onChange={setProviderId}
          ariaLabel={t("aiSystem.columns.provider")}
        >
          <option value="all">{t("aiSystem.catalog.allProviders")}</option>
          {data.providers.map((provider) => (
            <option key={provider.id} value={provider.id}>
              {provider.name}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect value={status} onChange={setStatus} ariaLabel={t("ui.status")}>
          <option value="all">{t("aiSystem.catalog.allStatuses")}</option>
          <option value="on">{t("aiSystem.statusOn")}</option>
          <option value="off">{t("aiSystem.statusOff")}</option>
          <option value="missing">{t("aiSystem.keys.filterMissing")}</option>
          <option value="failed">{t("aiSystem.keys.filterFailed")}</option>
        </FilterSelect>
      </div>

      {keys.length === 0 ? (
        <EmptyBlock
          icon={KeyRound}
          title={
            data.providerKeys.length === 0
              ? t("aiSystem.keys.emptyTitle")
              : t("aiSystem.catalog.noMatchTitle")
          }
          description={
            data.providerKeys.length === 0
              ? t("aiSystem.keys.emptyDescription")
              : t("aiSystem.catalog.noMatchDescription")
          }
          action={
            data.providerKeys.length === 0 ? (
              <Button type="button" size="sm" onClick={() => onCreate("key")}>
                <Plus className="h-4 w-4" />
                {t("aiSystem.keys.create")}
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="min-w-0 overflow-hidden rounded-2xl border border-ui-border bg-surface-card shadow-sm">
          <DataTable
            headers={[
              t("aiSystem.columns.provider"),
              t("aiSystem.columns.name"),
              t("aiSystem.columns.key"),
              t("aiSystem.columns.priority"),
              t("aiSystem.columns.limits"),
              t("aiSystem.columns.lastTest"),
              t("ui.status"),
              "",
            ]}
            rows={keys.map((key) => {
              const testOk = key.lastTestStatus?.toLowerCase() === "ok";
              const tested = !!key.lastTestStatus;
              return [
                <span key="p" className="font-mono text-xs">
                  {maps.providerById.get(key.providerId)?.code ?? key.providerId}
                </span>,
                <span key="n" className="font-medium text-text-primary">
                  {key.name}
                </span>,
                key.hasKey ? (
                  <Pill key="k" tone="success" icon={<CheckCircle2 className="h-3 w-3" />}>
                    {t("aiSystem.keyPresent")}
                  </Pill>
                ) : (
                  <Pill key="k" tone="warning" icon={<XCircle className="h-3 w-3" />}>
                    {t("aiSystem.keyMissing")}
                  </Pill>
                ),
                <span key="pr" className="tabular-nums">
                  {key.priority}
                </span>,
                <span key="l" className="whitespace-nowrap text-xs tabular-nums">
                  {t("aiSystem.keys.limitValue", {
                    daily: formatNumber(key.dailyLimit, locale),
                    monthly: formatNumber(key.monthlyLimit, locale),
                  })}
                </span>,
                tested ? (
                  <span key="lt" className="inline-flex flex-col gap-0.5" title={key.lastTestMessage ?? undefined}>
                    <CapabilityChip tone={testOk ? "success" : "danger"}>
                      {key.lastTestStatus}
                    </CapabilityChip>
                    <span className="text-[11px] text-text-muted">
                      {relativeTime(key.lastTestedAt, locale)}
                    </span>
                  </span>
                ) : (
                  <span key="lt" className="text-xs text-text-muted">
                    {t("aiSystem.routing.noTest")}
                  </span>
                ),
                <StatusPill key="s" on={key.isActive} />,
                <RowActions key="a">
                  <InlineButton onClick={() => onEdit("key", key)}>
                    <Pencil className="h-3.5 w-3.5" /> {t("ui.edit")}
                  </InlineButton>
                </RowActions>,
              ];
            })}
          />
        </div>
      )}
    </section>
  );
}
