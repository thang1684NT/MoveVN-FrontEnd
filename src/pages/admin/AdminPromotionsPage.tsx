import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Alert from "@/components/common/Alert";
import Button from "@/components/common/Button";
import Modal from "@/components/common/Modal";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import AdminPromotionWorkspace from "@/features/promotions/components/admin/AdminPromotionWorkspace";
import PromotionFormDialog from "@/features/promotions/components/admin/PromotionFormDialog";
import { canAdminReview } from "@/features/promotions/promotionReportUtils";
import { adminApprovePromotion, adminRejectPromotion, deletePromotion, togglePromotion } from "@/features/promotions/services/promotionService";
import type { Promotion } from "@/features/promotions/types";
import { getApiErrorMessage } from "@/services/apiClient";

export default function AdminPromotionsPage() {
  const { t } = useTranslation("admin");
  const { t: w } = useTranslation("promotionAdmin");
  const userId = useAuthStore((s) => s.user?.userId);
  const [revision, setRevision] = useState(0);
  const [form, setForm] = useState<{ item: Promotion | null } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Promotion | null>(null);
  const [reviewTarget, setReviewTarget] = useState<{ item: Promotion; approve: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const mutationLock = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [success, setSuccess] = useState("");

  async function mutate(action: () => Promise<unknown>, message: string, inDialog = false) {
    if (mutationLock.current) return;
    mutationLock.current = true; setBusy(true); setError(null); setDialogError(null); setSuccess("");
    try {
      await action();
      setRevision((v) => v + 1); setDeleteTarget(null); setReviewTarget(null); setSuccess(message);
    } catch (err) {
      const message = getApiErrorMessage(err, w("actionFailed"));
      if (inDialog) setDialogError(message); else setError(message);
      // ActiveToggle keeps its confirmation open when the server rejects a change.
      if (!inDialog) throw err;
    } finally { mutationLock.current = false; setBusy(false); }
  }
  async function requestReview(item: Promotion, approve: boolean) {
    if (!canAdminReview(item, userId)) { setError(w("selfReviewHint")); return; }
    setDialogError(null); setReviewTarget({ item, approve });
  }
  return <div className="space-y-5">
    {error && <Alert variant="error">{error}</Alert>}
    {success && <div role="status" className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200">{success}<button className="shrink-0 underline" onClick={() => setSuccess("")}>{t("ui.close")}</button></div>}
    <AdminPromotionWorkspace revision={revision} userId={userId} busy={busy}
      onCreate={() => { setSuccess(""); setForm({ item: null }); }}
      onEdit={(item) => setForm({ item })}
      onDelete={(item) => { setDialogError(null); setDeleteTarget(item); }}
      onToggle={(item) => mutate(() => togglePromotion(item.id), w("saved"))}
      onReview={requestReview}
    />
    {form && <PromotionFormDialog item={form.item} onClose={() => setForm(null)} onSaved={() => { setForm(null); setRevision((v) => v + 1); setSuccess(w("saved")); }} />}
    <Modal isOpen={!!deleteTarget} onClose={() => { if (!busy) setDeleteTarget(null); }} title={t("promotions.deleteTitle")}>
      <p className="text-sm leading-6 text-text-secondary">{t("promotions.deleteMessage", { code: deleteTarget?.code })}</p>
      {!!deleteTarget?.usageCount && <p className="mt-3 text-xs leading-6 text-amber-700 dark:text-amber-300">{w("deleteUsedHint")}</p>}
      {dialogError && <p role="alert" className="mt-3 text-sm text-rose-600">{dialogError}</p>}
      <div className="mt-5 flex justify-end gap-2"><Button variant="secondary" disabled={busy} onClick={() => setDeleteTarget(null)}>{t("ui.cancel")}</Button><Button variant="danger" disabled={!deleteTarget || !!deleteTarget.usageCount} isLoading={busy} onClick={() => { if (deleteTarget) void mutate(() => deletePromotion(deleteTarget.id), w("deleted"), true); }}>{t("promotions.confirmDelete")}</Button></div>
    </Modal>
    <Modal isOpen={!!reviewTarget} onClose={() => { if (!busy) setReviewTarget(null); }} title={w(reviewTarget?.approve ? "approve" : "reject")}>
      <p className="text-sm leading-6 text-text-secondary">{w(reviewTarget?.approve ? "approveConfirm" : "rejectConfirm", { code: reviewTarget?.item.code })}</p>
      {dialogError && <p role="alert" className="mt-3 text-sm text-rose-600">{dialogError}</p>}
      <div className="mt-5 flex justify-end gap-2"><Button variant="secondary" disabled={busy} onClick={() => setReviewTarget(null)}>{t("ui.cancel")}</Button><Button variant={reviewTarget?.approve ? "primary" : "danger"} isLoading={busy} disabled={!reviewTarget || !canAdminReview(reviewTarget.item, userId)} onClick={() => { if (reviewTarget && canAdminReview(reviewTarget.item, userId)) void mutate(() => reviewTarget.approve ? adminApprovePromotion(reviewTarget.item.id) : adminRejectPromotion(reviewTarget.item.id), w("saved"), true); }}>{w(reviewTarget?.approve ? "approve" : "reject")}</Button></div>
    </Modal>
  </div>;
}
