import OperationsHero from "@/components/operations/OperationsHero";
import { ArrowLeft, ChevronRight, Star, User } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Alert from "@/components/common/Alert";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import { getAdminUserRatings } from "@/features/admin/services/adminUserService";
import type { AdminUserRatingItem, AdminUserRatings } from "@/features/admin/types";

type RatingsScopeTab = "received" | "written";
type RatingsRoleTab = "owner" | "customer";

const scopeTabs: RatingsScopeTab[] = ["received", "written"];

export default function AdminUserRatingsPage() {
  const { t } = useTranslation("admin");
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const backTo = (location.state as { from?: string } | null)?.from ?? (id ? `/admin/users/${id}` : "/admin/users");

  const [data, setData] = useState<AdminUserRatings | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [scopeTab, setScopeTab] = useState<RatingsScopeTab>("received");
  const [roleTab, setRoleTab] = useState<RatingsRoleTab>("owner");

  const load = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    setError(null);
    try {
      const result = await getAdminUserRatings(Number(id));
      if (!result) {
        setError("ratings.notFound");
      } else {
        setData(result);
      }
    } catch {
      setError("ratings.loadError");
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const counts = useMemo(() => {
    if (!data) {
      return { receivedAsOwner: 0, receivedAsCustomer: 0, writtenAsOwner: 0, writtenAsCustomer: 0 };
    }
    return {
      receivedAsOwner: data.receivedAsOwner.length,
      receivedAsCustomer: data.receivedAsCustomer.length,
      writtenAsOwner: data.writtenAsOwner.length,
      writtenAsCustomer: data.writtenAsCustomer.length,
    };
  }, [data]);

  const visibleItems = useMemo<AdminUserRatingItem[]>(() => {
    if (!data) return [];
    if (scopeTab === "received") {
      return roleTab === "owner" ? data.receivedAsOwner : data.receivedAsCustomer;
    }
    return roleTab === "owner" ? data.writtenAsOwner : data.writtenAsCustomer;
  }, [data, scopeTab, roleTab]);

  useEffect(() => {
    if (!data) return;
    const ownerCount = scopeTab === "received" ? data.receivedAsOwner.length : data.writtenAsOwner.length;
    const customerCount = scopeTab === "received" ? data.receivedAsCustomer.length : data.writtenAsCustomer.length;
    if (ownerCount === 0 && customerCount > 0) {
      setRoleTab("customer");
    } else if (customerCount === 0 && ownerCount > 0) {
      setRoleTab("owner");
    }
  }, [data, scopeTab]);

  const selectedRoleCount = scopeTab === "received"
    ? (roleTab === "owner" ? counts.receivedAsOwner : counts.receivedAsCustomer)
    : (roleTab === "owner" ? counts.writtenAsOwner : counts.writtenAsCustomer);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4">
      <OperationsHero>
<div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate(backTo)}
            title={t("createOwner.back")}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-ui-border bg-surface-card text-text-muted transition-colors hover:bg-surface-base hover:text-text-secondary dark:border-ui-border dark:bg-surface-card dark:text-text-muted dark:hover:bg-surface-hover"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-1 text-caption text-text-muted dark:text-text-muted">
              <Link to={backTo} className="truncate hover:text-text-primary dark:hover:text-white">
                {t("detail.title")}
              </Link>
              <ChevronRight className="h-3 w-3 shrink-0 text-slate-300 dark:text-text-muted" />
              <span className="shrink-0 font-medium text-brand-700 dark:text-brand-300">{t("ratings.label")}</span>
            </div>
            <h1 className="mt-0.5 truncate text-[15px] font-semibold tracking-tight text-text-primary dark:text-white">
              {t("ratings.title", { name: data?.userFullName ?? t("users.user") })}
            </h1>
          </div>
        </div>
        <span className="rounded-full border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-caption font-medium text-brand-700 dark:border-brand-900/50 dark:bg-brand-950/30 dark:text-brand-300">
          {data ? t("ratings.count", { count: data.totalReceived + data.totalWritten }) : t("authActivity.loading")}
        </span>
      </div>
      </OperationsHero>

      {error && <Alert variant="error">{t(error)}</Alert>}

      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-ui-border bg-surface-subtle dark:border-ui-border dark:bg-ui-border sm:grid-cols-4">
        <StatCell
          accent
          label={t("ratings.average")}
          value={data?.averageReceivedRating != null ? `${data.averageReceivedRating.toFixed(1)}/5` : "—"}
          helper={t("ratings.receivedCount", { count: data?.totalReceived ?? 0 })}
        />
        <StatCell
          label={t("ratings.receivedLabel")}
          value={data?.totalReceived ?? 0}
          helper={t("ratings.receivedHelp")}
        />
        <StatCell
          label={t("ratings.writtenLabel")}
          value={data?.totalWritten ?? 0}
          helper={t("ratings.writtenHelp")}
        />
        <StatCell
          label={t("ratings.ownerRole")}
          value={counts.receivedAsOwner}
          helper={t("ratings.writtenCount", { count: counts.writtenAsOwner })}
        />
      </div>

      <section className="ops-card overflow-hidden rounded-lg border border-ui-border bg-surface-card dark:border-ui-border dark:bg-surface-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ui-border px-4 dark:border-ui-border">
          <div className="flex items-center gap-4">
            {scopeTabs.map((tab) => {
              const count = tab === "received" ? data?.totalReceived ?? 0 : data?.totalWritten ?? 0;
              const active = scopeTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setScopeTab(tab)}
                  className={`-mb-px border-b-2 py-2.5 text-caption font-medium transition-colors ${
                    active
                      ? "border-brand-600 text-brand-700 dark:border-brand-400 dark:text-brand-300"
                      : "border-transparent text-text-muted hover:text-brand-700 dark:text-text-muted dark:hover:text-brand-300"
                  }`}
                >
                  {t(`ratings.${tab}`)}
                  <span className={`ml-1.5 text-caption ${active ? "text-brand-500 dark:text-brand-400" : "text-text-muted dark:text-text-muted"}`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ui-border bg-surface-base px-4 py-2 dark:border-ui-border dark:bg-surface-elevated">
          <div className="inline-flex items-center gap-0.5 rounded-md bg-surface-subtle p-0.5 dark:bg-surface-card">
            <RoleButton
              active={roleTab === "owner"}
              label={t("users.roles.Owner")}
              count={scopeTab === "received" ? counts.receivedAsOwner : counts.writtenAsOwner}
              onClick={() => setRoleTab("owner")}
            />
            <RoleButton
              active={roleTab === "customer"}
              label={t("users.roles.Customer")}
              count={scopeTab === "received" ? counts.receivedAsCustomer : counts.writtenAsCustomer}
              onClick={() => setRoleTab("customer")}
            />
          </div>
          <span className="text-caption text-text-muted dark:text-text-muted">
            {t("ratings.items", { count: selectedRoleCount })}
          </span>
        </div>

        {isLoading ? (
          <div className="flex min-h-[240px] items-center justify-center">
            <LoadingSpinner />
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="px-4 py-14 text-center">
            <p className="text-caption font-medium text-text-secondary dark:text-text-secondary">{t("ratings.empty")}</p>
            <p className="mx-auto mt-1 max-w-md text-caption leading-5 text-text-muted dark:text-text-muted">
              {t("ratings.emptyHint")}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-ui-border dark:divide-ui-border">
            {visibleItems.map((item) => (
              <RatingRow key={item.id} item={item} counterpart={scopeTab === "received" ? "reviewer" : "reviewee"} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function StatCell({ accent = false, label, value, helper }: { accent?: boolean; label: string; value: number | string; helper: string }) {
  return (
    <div className="bg-surface-card px-4 py-3 dark:bg-surface-card">
      <p className={`text-caption font-medium uppercase tracking-[0.1em] ${accent ? "text-brand-600 dark:text-brand-400" : "text-text-muted dark:text-text-muted"}`}>{label}</p>
      <p className={`mt-1 text-[15px] font-semibold tabular-nums leading-6 ${accent ? "text-brand-700 dark:text-brand-300" : "text-text-primary dark:text-white"}`}>{value}</p>
      <p className="mt-0.5 truncate text-caption text-text-muted dark:text-text-muted">{helper}</p>
    </div>
  );
}

function RoleButton({
  active,
  count,
  label,
  onClick,
}: {
  active: boolean;
  count: number;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded px-2.5 py-1 text-caption font-medium transition-colors ${
        active
          ? "bg-surface-card text-brand-700 shadow-sm ring-1 ring-brand-100 dark:bg-brand-950/50 dark:text-brand-300 dark:ring-brand-900/60"
          : "text-text-muted hover:text-brand-700 dark:text-text-muted dark:hover:text-brand-300"
      }`}
    >
      {label}
      <span className="ml-1 tabular-nums opacity-60">{count}</span>
    </button>
  );
}

function RatingRow({ item, counterpart }: { item: AdminUserRatingItem; counterpart: "reviewer" | "reviewee" }) {
  const { t } = useTranslation("admin");
  const counterpartId = counterpart === "reviewer" ? item.reviewerId : item.revieweeId;
  const counterpartName = counterpart === "reviewer" ? item.reviewerName : item.revieweeName ?? t("users.user");
  const counterpartRole = counterpart === "reviewer" ? item.reviewerRole : item.revieweeRole;
  const counterpartAvatar = counterpart === "reviewer" ? item.reviewerAvatar : null;

  return (
    <div className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-surface-base dark:hover:bg-surface-hover">
      <RatingAvatar src={counterpartAvatar} />

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
          <Link
            to={`/admin/users/${counterpartId}`}
            className="text-caption font-medium text-text-primary underline-offset-2 hover:text-brand-700 hover:underline dark:text-white dark:hover:text-brand-300"
          >
            {counterpartName}
          </Link>
          <span className="rounded border border-ui-border px-1.5 text-caption font-medium leading-4 text-text-secondary dark:border-ui-border dark:text-text-secondary">
            {counterpartRole === "Owner" ? t("users.roles.Owner") : t("users.roles.Customer")}
          </span>
          {!item.isPublic && (
            <span className="rounded border border-ui-border px-1.5 text-caption font-medium leading-4 text-text-muted dark:border-ui-border dark:text-text-muted">
              {t("ratings.hidden")}
            </span>
          )}
          <span className="text-caption text-text-muted dark:text-text-muted">
            {new Date(item.createdAt).toLocaleDateString("vi-VN")}
          </span>
        </div>

        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-caption text-text-muted dark:text-text-muted">
          <span className="flex items-center gap-0.5">
            {Array.from({ length: 5 }).map((_, index) => (
              <Star
                key={index}
                className={`h-3 w-3 ${index < item.rating ? "fill-amber-400 text-amber-400" : "text-slate-200 dark:text-text-muted"}`}
              />
            ))}
            <span className="ml-1 font-medium tabular-nums text-text-secondary dark:text-text-secondary">{item.rating}/5</span>
          </span>
          <Link
            to={`/admin/bookings/${item.bookingId}`}
            className="font-mono text-caption font-medium text-text-secondary underline-offset-2 hover:text-brand-700 hover:underline dark:text-text-secondary dark:hover:text-brand-300"
          >
            {item.bookingCode}
          </Link>
          {item.vehicleName && <span className="truncate">{t("ratings.vehicle", { name: item.vehicleName })}</span>}
        </div>

        {item.comment && (
          <p className="mt-1.5 text-caption leading-5 text-text-secondary dark:text-text-secondary">“{item.comment}”</p>
        )}

        {(item.cleanlinessScore != null || item.accuracyScore != null || item.supportScore != null) && (
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-text-muted dark:text-text-muted">
            {item.cleanlinessScore != null && <ScoreChip label={t("ratings.cleanliness")} score={item.cleanlinessScore} />}
            {item.accuracyScore != null && <ScoreChip label={t("ratings.accuracy")} score={item.accuracyScore} />}
            {item.supportScore != null && <ScoreChip label={t("ratings.support")} score={item.supportScore} />}
          </div>
        )}
      </div>
    </div>
  );
}

function RatingAvatar({ src }: { src?: string | null }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-500 dark:bg-brand-950/40 dark:text-brand-300">
        <User className="h-3.5 w-3.5" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt=""
      onError={() => setFailed(true)}
      className="h-8 w-8 shrink-0 rounded-full object-cover"
    />
  );
}

function ScoreChip({ label, score }: { label: string; score: number }) {
  return (
    <span className="inline-flex items-center gap-1">
      {label}
      <span className="font-medium tabular-nums text-text-secondary dark:text-text-secondary">{score}</span>
    </span>
  );
}
