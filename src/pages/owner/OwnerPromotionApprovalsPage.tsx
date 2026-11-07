import { CheckCircle, XCircle, ArrowLeft, Tag, TicketPercent, DollarSign } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { Link } from "react-router-dom";
import Alert from "@/components/common/Alert";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import { getPendingPromotions, approvePromotion, rejectPromotion } from "@/features/promotions/services/promotionService";
import type { Promotion } from "@/features/promotions/types";
import { showToast } from "@/components/common/toastStore";

function formatCurrency(n: number, currencySuffix: string) {
  return new Intl.NumberFormat("vi-VN").format(n) + currencySuffix;
}

function formatDiscount(p: Promotion, currencySuffix: string) {
  return p.discountType === "Fixed" ? formatCurrency(p.discountValue, currencySuffix) : `${p.discountValue}%`;
}

function formatVehicleType(value: string, t: TFunction) {
  return value === "All" ? t("promotions.option.vehicleAll") : value === "Motorbike" ? t("promotions.option.vehicleMotorbike") : t("promotions.option.vehicleCar");
}

export default function OwnerPromotionApprovalsPage() {
  const { t } = useTranslation("owner");
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState<number | null>(null);

  const fetchPending = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getPendingPromotions();
      setPromotions(data);
    } catch {
      showToast({ type: "error", title: t("promotions.common.errorTitle"), message: t("promotions.common.loadListFailed") });
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { fetchPending(); }, [fetchPending]);

  const handleApprove = useCallback(async (id: number) => {
    setActionId(id);
    try {
      await approvePromotion(id);
      showToast({ type: "success", title: t("promotions.common.approveSuccessTitle"), message: t("promotions.common.approveSuccessMessage") });
      setPromotions((prev) => prev.filter((p) => p.id !== id));
    } catch (err: any) {
      const msg = err?.response?.data?.errors?.[0] || err?.response?.data?.message || t("promotions.common.approveErrorFallback");
      showToast({ type: "error", title: t("promotions.common.errorTitle"), message: msg });
    } finally {
      setActionId(null);
    }
  }, [t]);

  const handleReject = useCallback(async (id: number) => {
    setActionId(id);
    try {
      await rejectPromotion(id);
      showToast({ type: "success", title: t("promotions.common.rejectSuccessTitle"), message: t("promotions.common.rejectSuccessMessage") });
      setPromotions((prev) => prev.filter((p) => p.id !== id));
    } catch (err: any) {
      const msg = err?.response?.data?.errors?.[0] || err?.response?.data?.message || t("promotions.common.rejectErrorFallback");
      showToast({ type: "error", title: t("promotions.common.errorTitle"), message: msg });
    } finally {
      setActionId(null);
    }
  }, [t]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <Link to="/owner/dashboard" className="inline-block group mb-6">
        <div className="flex items-center gap-2 text-sm font-medium text-text-secondary hover:text-brand-700 transition-colors">
          <ArrowLeft className="h-4 w-4 group-hover:-translate-x-1 transition-transform" />
          {t("promotions.approval.back")}
        </div>
      </Link>

      <header className="member-page-banner member-page-banner--stacked">
        <h1 className="mb-2 text-2xl font-bold text-text-primary">{t("promotions.approval.title")}</h1>
        <p className="text-sm text-text-secondary">{t("promotions.approval.description")}</p>
      </header>

      {loading ? (
        <LoadingSpinner />
      ) : promotions.length === 0 ? (
        <Alert variant="info" title={t("promotions.approval.emptyTitle")}>
          {t("promotions.approval.emptyText")}
        </Alert>
      ) : (
        <div className="space-y-4">
          {promotions.map((p) => (
            <div key={p.id} className="rounded-xl border border-ui-border bg-surface-card p-5 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex-1 space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-bold text-brand-700">
                      <Tag className="h-3 w-3" />
                      {p.code}
                    </span>
                    <span className="font-semibold text-text-primary">{p.name}</span>
                  </div>

                  {p.description && <p className="text-sm text-text-muted">{p.description}</p>}

                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-text-secondary">
                    <span className="flex items-center gap-1">
                      <TicketPercent className="h-3.5 w-3.5 text-green-600" />
                      {t("promotions.meta.discount", { value: formatDiscount(p, t("common:currencySymbol")) })}
                      {p.maxDiscountAmount && <span className="text-text-muted">{t("promotions.meta.maxDiscount", { amount: formatCurrency(p.maxDiscountAmount, t("common:currencySymbol")) })}</span>}
                    </span>
                    <span>{t("promotions.meta.vehicle", { value: formatVehicleType(p.vehicleType, t) })}</span>
                    {p.whoBears === "Shared" && p.ownerBearsPercent != null && (
                      <span className="flex items-center gap-1 text-amber-600">
                        <DollarSign className="h-3.5 w-3.5" />
                        {t("promotions.approval.ownerBearsPercent", { percent: p.ownerBearsPercent })}
                      </span>
                    )}
                    {p.whoBears === "Owner" && (
                      <span className="flex items-center gap-1 text-amber-600">
                        <DollarSign className="h-3.5 w-3.5" />
                        {t("promotions.approval.ownerBearsAll")}
                      </span>
                    )}
                    {p.minOrderAmount && <span>{t("promotions.meta.minOrder", { amount: formatCurrency(p.minOrderAmount, t("common:currencySymbol")) })}</span>}
                    <span>{t("promotions.meta.usage", { used: p.usageCount, max: p.maxUsageCount })}</span>
                    <span>{t("promotions.meta.validity", { range: `${new Date(p.startAt).toLocaleDateString("vi-VN")}${p.endAt ? ` - ${new Date(p.endAt).toLocaleDateString("vi-VN")}` : t("promotions.meta.unlimited")}` })}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    variant="primary"
                    isLoading={actionId === p.id}
                    onClick={() => handleApprove(p.id)}
                    className="flex items-center gap-1.5"
                  >
                    <CheckCircle className="h-4 w-4" />
                    {t("promotions.common.approve")}
                  </Button>
                  <Button
                    variant="danger"
                    isLoading={actionId === p.id}
                    onClick={() => handleReject(p.id)}
                    className="flex items-center gap-1.5"
                  >
                    <XCircle className="h-4 w-4" />
                    {t("promotions.common.reject")}
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
