import { MessageCircle, Pencil, Send, X } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { Link } from "react-router-dom";
import Button from "@/components/common/Button";
import UserAvatar from "@/components/common/UserAvatar";
import { getApiErrorMessage } from "@/services/apiClient";
import type { ReviewReply } from "../reviewService";

type Props = {
  reply?: ReviewReply | null;
  canReply?: boolean;
  onSubmit?: (comment: string, version?: number) => Promise<void>;
};

export default function ReviewReplyBox({ reply, canReply = false, onSubmit }: Props) {
  const inputId = useId();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(reply?.comment ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const editable = canReply && Boolean(onSubmit);

  useEffect(() => {
    setDraft(reply?.comment ?? "");
    setEditing(false);
    setError("");
  }, [reply]);

  if (!reply && !editable) return null;

  function openEditor() {
    setDraft(reply?.comment ?? "");
    setError("");
    setEditing(true);
  }

  async function submit() {
    const comment = draft.trim();
    if (!editable || !onSubmit || !comment || comment.length > 1000 || saving) return;
    setSaving(true);
    setError("");
    try {
      await onSubmit(comment, reply?.version);
      setEditing(false);
    } catch (err) {
      setError(getApiErrorMessage(err, "Không thể lưu phản hồi. Vui lòng thử lại."));
    } finally {
      setSaving(false);
    }
  }

  if (!reply && !editing) {
    return <button type="button" onClick={openEditor} className="mt-3 inline-flex min-h-9 items-center gap-2 rounded-lg px-3 text-xs font-semibold text-brand-700 hover:bg-brand-50 dark:text-brand-300 dark:hover:bg-brand-950/30 sm:ml-10"><MessageCircle className="h-4 w-4" /> Phản hồi đánh giá</button>;
  }

  return (
    <section aria-label="Phản hồi đánh giá" className="mt-3 min-w-0 rounded-xl border border-brand-100 bg-brand-50/60 p-3 dark:border-brand-900/60 dark:bg-brand-950/20 sm:ml-10">
      <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-brand-800 dark:text-brand-200">
        <MessageCircle className="h-4 w-4 shrink-0" />
        Phản hồi từ người nhận đánh giá
      </div>
      {editing && editable ? (
        <form onSubmit={(event) => { event.preventDefault(); void submit(); }}>
          <label htmlFor={inputId} className="mb-1.5 block text-xs font-medium text-text-secondary dark:text-text-secondary">Nội dung phản hồi</label>
          <textarea
            id={inputId}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={1000}
            rows={3}
            autoFocus
            disabled={saving}
            aria-invalid={Boolean(error)}
            aria-describedby={`${inputId}-hint${error ? ` ${inputId}-error` : ""}`}
            placeholder="Chia sẻ phản hồi lịch sự, rõ ràng…"
            className="w-full resize-y rounded-lg border border-brand-200 bg-surface-card px-3 py-2 text-sm text-text-primary outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 disabled:opacity-60 dark:border-brand-800 dark:bg-surface-card dark:text-text-primary dark:focus:ring-brand-950"
          />
          <p id={`${inputId}-hint`} className="mt-1 text-caption leading-relaxed text-text-muted dark:text-text-muted">Phản hồi hiển thị công khai. Không chia sẻ số điện thoại hoặc thông tin thanh toán.</p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-caption text-text-muted dark:text-text-muted">{draft.length}/1000 ký tự</span>
            <div className="flex gap-2">
              <Button type="button" variant="ghost" size="sm" disabled={saving} onClick={() => { setDraft(reply?.comment ?? ""); setEditing(false); setError(""); }}><X className="h-3.5 w-3.5" /> Hủy</Button>
              <Button type="submit" size="sm" isLoading={saving} disabled={!draft.trim() || draft.trim().length > 1000}>
                <Send className="h-3.5 w-3.5" /> {reply ? "Lưu chỉnh sửa" : "Gửi phản hồi"}
              </Button>
            </div>
          </div>
          {error ? <p id={`${inputId}-error`} role="alert" className="mt-2 text-xs text-rose-600 dark:text-rose-400">{error}</p> : null}
        </form>
      ) : reply ? (
        <>
          <div className="mb-2 flex items-center gap-2">
            <UserAvatar fullName={reply.replierName} avatarUrl={reply.replierAvatar} className="h-7 w-7 shrink-0 text-xs" alt="" />
            <Link to={`/users/${reply.replierId}`} className="min-w-0 break-words text-xs font-semibold text-text-primary hover:text-brand-700 dark:text-text-primary">{reply.replierName}</Link>
          </div>
          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-text-secondary dark:text-text-secondary">{reply.comment}</p>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-caption text-text-muted dark:text-text-muted">
            <time dateTime={reply.updatedAt}>{new Date(reply.updatedAt).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}{reply.version > 1 ? " · Đã chỉnh sửa" : ""}</time>
            {editable ? <button type="button" onClick={openEditor} className="inline-flex min-h-8 items-center gap-1 font-semibold text-brand-700 hover:text-brand-900 dark:text-brand-300"><Pencil className="h-3 w-3" /> Chỉnh sửa phản hồi</button> : null}
          </div>
        </>
      ) : null}
    </section>
  );
}
