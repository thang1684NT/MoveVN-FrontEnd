import OperationsHero from "@/components/operations/OperationsHero";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import { Skeleton } from "@/components/common/Skeleton";
import { getAdminOwnerVehicles } from "@/features/admin/services/adminPostManagementService";
import { getAdminUserById } from "@/features/admin/services/adminUserService";
import type { AdminOwnerVehicleListItem, PagedResult } from "@/features/admin/types";
import CreateVehicleModal from "@/features/admin/components/CreateVehicleModal";
import EditVehicleModal from "@/features/admin/components/EditVehicleModal";
import { ChevronLeft, ChevronRight, Plus, Car, Bike, ArrowLeft, Pencil } from "lucide-react";
import fallbackImg from "../../../Logo/logo.png";

function statusBadge(status: string, t: TFunction<"admin">) {
  const map: Record<string, { bg: string; text: string }> = {
    Pending: { bg: "bg-amber-50", text: "text-amber-700" },
    Approved: { bg: "bg-emerald-50", text: "text-emerald-700" },
    Rejected: { bg: "bg-red-50", text: "text-red-700" },
    Hidden: { bg: "bg-surface-subtle", text: "text-text-secondary" },
  };
  const s = map[status] ?? { bg: "bg-surface-subtle", text: "text-text-secondary" };
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${s.bg} ${s.text}`}>{t(`ownerVehicles.statuses.${status}`, { defaultValue: status })}</span>;
}

function compactNumber(value: number) {
  return value.toLocaleString("vi-VN");
}

function formatOwnerName(name: string | null, fallbackId: number, t: TFunction<"admin">) {
  if (!name) return t("ownerVehicles.ownerFallback", { id: fallbackId });
  const trimmed = name.trim().replace(/\s+/g, " ");
  // Nếu tên lưu HOA toàn bộ (VD: NGUYỄN NAM THẮNG) thì chuẩn hoá về Title Case cho dễ đọc
  const letters = trimmed.replace(/[^A-Za-zÀ-ỹ]/g, "");
  const upperCount = trimmed.replace(/[^A-ZÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]/g, "").length;
  const isAllUpper = letters.length > 0 && upperCount / letters.length > 0.8;
  if (!isAllUpper) return trimmed;
  return trimmed
    .toLocaleLowerCase("vi-VN")
    .split(" ")
    .map((w) => (w ? w.charAt(0).toLocaleUpperCase("vi-VN") + w.slice(1) : w))
    .join(" ");
}

export default function AdminOwnerVehicleListPage() {
  const { t } = useTranslation("admin");
  const navigate = useNavigate();
  const location = useLocation();
  const { ownerId } = useParams<{ ownerId: string }>();
  const numericOwnerId = Number(ownerId);

  const [data, setData] = useState<PagedResult<AdminOwnerVehicleListItem> | null>(null);
  const [loading, setLoading] = useState(true);
  const [ownerName, setOwnerName] = useState<string | null>(null);
  const [ownerLoading, setOwnerLoading] = useState(true);
  const [vehicleType, setVehicleType] = useState<string>("");
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editVehicleId, setEditVehicleId] = useState<number | null>(null);
  const pageSize = 10;

  useEffect(() => {
    if (!numericOwnerId) return;
    let cancelled = false;
    setOwnerLoading(true);
    getAdminUserById(numericOwnerId)
      .then((user) => { if (!cancelled && user) setOwnerName(user.fullName); })
      .catch(() => {})
      .finally(() => { if (!cancelled) setOwnerLoading(false); });
    return () => { cancelled = true; };
  }, [numericOwnerId]);

  useEffect(() => {
    if (!numericOwnerId) return;
    let cancelled = false;
    setLoading(true);
    getAdminOwnerVehicles(numericOwnerId, { vehicleType: vehicleType || undefined, page, pageSize })
      .then((res) => { if (!cancelled) setData(res); })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [numericOwnerId, vehicleType, page, refreshKey]);

  const displayName = formatOwnerName(ownerName, numericOwnerId, t);
  const backTo = (location.state as { from?: string } | null)?.from;

  function handleBack() {
    if (backTo) {
      navigate(backTo);
    } else if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/admin/posts/owners");
    }
  }

  function goToOwnerDetail() {
    navigate(`/admin/users/${numericOwnerId}`, { state: { from: location.pathname } });
  }

  return (
    <div className="space-y-6">
      <OperationsHero>
<div className="flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleBack}
            title={backTo ? t("ownerVehicles.backTo", { path: backTo }) : t("createOwner.back")}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-ui-border bg-surface-card text-text-secondary hover:bg-surface-base transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold tracking-tight text-text-primary sm:text-2xl">
              {ownerLoading ? (
                <Skeleton className="inline-block h-7 w-48 align-middle" />
              ) : (
                <>
                  <span className="text-xl font-bold tracking-tight text-text-primary sm:text-2xl">{t("ownerVehicles.vehiclesOf")} </span>
                  <button
                    type="button"
                    onClick={goToOwnerDetail}
                    className="bg-transparent p-0 text-left align-baseline text-xl font-bold tracking-tight text-text-primary underline-offset-4 sm:text-2xl hover:text-brand-700 hover:underline"
                    title={t("ownerVehicles.userDetails")}
                  >
                    {displayName}
                  </button>
                </>
              )}
            </h1>
            <p className="text-sm text-text-muted">
              {t("ownerVehicles.listDescription")}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 transition-colors"
        >
          <Plus className="h-4 w-4" /> {t("ownerVehicles.add")}
        </button>
      </div>
      </OperationsHero>

      <div className="flex items-center gap-3">
        <div className="ops-card inline-flex items-center gap-1.5 rounded-lg border border-ui-border bg-surface-card p-1">
          {[
            { value: "", label: t("users.all") },
            { value: "Car", label: t("createOwner.car") },
            { value: "Motorbike", label: t("createOwner.motorbike") },
          ].map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => { setVehicleType(opt.value); setPage(1); }}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                vehicleType === opt.value ? "bg-brand-50 text-brand-700" : "text-text-secondary hover:bg-surface-base"
              }`}
            >
              {opt.value === "Car" && <Car className="h-3.5 w-3.5" />}
              {opt.value === "Motorbike" && <Bike className="h-3.5 w-3.5" />}
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {(data?.items ?? []).map((vehicle) => (
              <div
                key={vehicle.id}
                className="ops-card group relative overflow-hidden rounded-xl border border-ui-border bg-surface-card shadow-sm transition-all hover:shadow-md hover:-translate-y-0.5 cursor-pointer"
                onClick={() => navigate(`/admin/vehicle-listings/${vehicle.id}`, { state: { from: location.pathname } })}
              >
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); setEditVehicleId(vehicle.id); }}
                  className="absolute top-2 right-2 z-10 flex h-8 w-8 items-center justify-center rounded-lg bg-surface-card/90 text-text-muted shadow-sm backdrop-blur-sm transition-colors hover:bg-brand-50 hover:text-brand-600"
                  title={t("ownerVehicles.edit")}
                >
                  <Pencil className="h-4 w-4" />
                </button>
                {vehicle.featuredImage ? (
                  <div className="aspect-[16/9] overflow-hidden bg-surface-subtle">
                    <img src={vehicle.featuredImage} alt="" className="h-full w-full object-cover transition-transform group-hover:scale-105" loading="lazy" onError={(e) => { e.currentTarget.src = fallbackImg; }} />
                  </div>
                ) : (
                  <div className="flex aspect-[16/9] items-center justify-center bg-surface-base">
                    {vehicle.vehicleType === "Car" ? <Car className="h-10 w-10 text-slate-300" /> : <Bike className="h-10 w-10 text-slate-300" />}
                  </div>
                )}
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-semibold text-text-primary truncate">{vehicle.brandName} {vehicle.modelName}</h3>
                      {vehicle.variantName && <p className="text-xs text-text-muted truncate">{vehicle.variantName}</p>}
                    </div>
                    {statusBadge(vehicle.status, t)}
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs text-text-muted">
                    <span className="font-mono">{vehicle.licensePlate}</span>
                    <span>{vehicle.year}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-sm font-bold text-brand-700">{t("ownerVehicles.pricePerDay", { amount: compactNumber(vehicle.pricePerDay) })}</span>
                    <span className="text-xs text-text-muted">{new Date(vehicle.createdAt).toLocaleDateString("vi-VN")}</span>
                  </div>
                </div>
              </div>
            ))}
            {data?.items.length === 0 && (
              <div className="col-span-full py-10 text-center text-sm text-text-muted">{t("ownerVehicles.emptyVehicles")}</div>
            )}
          </div>

          {data && data.totalPages > 1 && (
            <div className="flex items-center justify-between">
              <p className="text-xs text-text-muted">
                {t("ownerVehicles.pagination", { from: (page - 1) * pageSize + 1, to: Math.min(page * pageSize, data.totalCount), total: data.totalCount })}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-ui-border bg-surface-card px-3 text-xs font-medium text-text-secondary hover:bg-surface-base disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" /> {t("ownerVehicles.previous")}
                </button>
                <span className="text-xs text-text-muted">{page} / {data.totalPages}</span>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
                  disabled={page >= data.totalPages}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-ui-border bg-surface-card px-3 text-xs font-medium text-text-secondary hover:bg-surface-base disabled:opacity-40"
                >
                  {t("ownerVehicles.next")} <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {showCreateModal && (
        <CreateVehicleModal
          ownerId={numericOwnerId}
          ownerName={displayName}
          onClose={() => setShowCreateModal(false)}
          onCreated={() => { setShowCreateModal(false); setPage(1); setRefreshKey((key) => key + 1); }}
        />
      )}

      {editVehicleId && (
        <EditVehicleModal
          vehicleId={editVehicleId}
          onClose={() => setEditVehicleId(null)}
          onUpdated={() => { setEditVehicleId(null); setPage(1); setRefreshKey((key) => key + 1); }}
        />
      )}
    </div>
  );
}
