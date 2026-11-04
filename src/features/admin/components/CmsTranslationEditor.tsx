import { AlertTriangle, CheckCircle2, Copy, Languages, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import { showToast } from "@/components/common/toastStore";
import CmsContentEditor from "@/features/cms/components/CmsContentEditor";
import {
  getAdminCmsPageTranslation,
  saveAdminCmsPageTranslation,
} from "@/features/admin/services/adminCmsService";
import { getApiErrorCode, getApiErrorMessage } from "@/services/apiClient";

export type TranslationSource = {
  title: string;
  description: string;
  content: string;
};

export type GetTranslationSourceResult = {
  ok: boolean;
  source?: TranslationSource;
  error?: string;
};

type Props = {
  /** Null/undefined = create mode: the draft is held by the parent and saved with the new page. */
  pageId?: number | null;
  /** Trả về nội dung VI hiện tại trên form (chưa lưu) để "Sao chép từ bản VI". */
  getSource: () => GetTranslationSourceResult;
  /** Create mode: parent-owned draft state. */
  draft?: {
    value: TranslationSource | null;
    onChange: (value: TranslationSource | null) => void;
  };
  /** Edit mode: prefill when the page was just created but its EN save failed. */
  initialDraft?: TranslationSource | null;
};

type EnState = "missing" | "ok" | "stale";

function normalizeState(raw: string | null | undefined): EnState {
  return raw === "ok" || raw === "stale" ? raw : "missing";
}

function StateBadge({ state }: { state: EnState }) {
  if (state === "ok") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-300">
        <CheckCircle2 className="h-3.5 w-3.5" /> Đã dịch
      </span>
    );
  }
  if (state === "stale") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700 ring-1 ring-inset ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-300">
        <AlertTriangle className="h-3.5 w-3.5" /> Bản VI đã thay đổi
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-surface-subtle px-2 py-0.5 text-xs font-semibold text-text-secondary ring-1 ring-inset ring-slate-500/20 dark:bg-surface-elevated dark:text-text-muted">
      Chưa có bản dịch
    </span>
  );
}

export default function CmsTranslationEditor({ pageId, getSource, draft, initialDraft }: Props) {
  const navigate = useNavigate();
  const isDraftMode = pageId == null;
  const seed = isDraftMode ? draft?.value : initialDraft;

  const [loading, setLoading] = useState(!isDraftMode);
  const [loadError, setLoadError] = useState("");
  const [title, setTitle] = useState(seed?.title ?? "");
  const [description, setDescription] = useState(seed?.description ?? "");
  const [content, setContent] = useState(seed?.content ?? "");
  const [version, setVersion] = useState<number | null>(null);
  const [state, setState] = useState<EnState>("missing");
  const [editorKey, setEditorKey] = useState(0);
  const [confirmCopy, setConfirmCopy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [versionConflict, setVersionConflict] = useState(false);

  const load = useCallback(async () => {
    if (isDraftMode) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError("");
    try {
      const translation = await getAdminCmsPageTranslation(pageId!, "en");
      if (translation) {
        setTitle(translation.title);
        setDescription(translation.description ?? "");
        setContent(translation.content);
        setVersion(translation.version);
        setState(normalizeState(translation.state));
      } else if (initialDraft) {
        setTitle(initialDraft.title);
        setDescription(initialDraft.description);
        setContent(initialDraft.content);
        setVersion(null);
        setState("missing");
      } else {
        setTitle("");
        setDescription("");
        setContent("");
        setVersion(null);
        setState("missing");
      }
      setEditorKey((key) => key + 1);
      setConfirmCopy(false);
      setCopied(false);
      setFormError("");
      setVersionConflict(false);
    } catch {
      setLoadError("Không thể tải bản dịch tiếng Anh.");
    } finally {
      setLoading(false);
    }
  }, [pageId, isDraftMode, initialDraft]);

  useEffect(() => {
    void load();
  }, [load]);

  const onDraftChange = draft?.onChange;
  useEffect(() => {
    if (!isDraftMode || !onDraftChange) return;
    onDraftChange(
      title.trim() || description.trim() || content.trim()
        ? { title, description, content }
        : null,
    );
  }, [isDraftMode, onDraftChange, title, description, content]);

  function doCopy() {
    const result = getSource();
    if (!result.ok || !result.source) {
      setConfirmCopy(false);
      setFormError(result.error ?? "Nội dung bản VI chưa hợp lệ.");
      return;
    }
    setTitle(result.source.title);
    setDescription(result.source.description);
    setContent(result.source.content);
    setEditorKey((key) => key + 1);
    setConfirmCopy(false);
    setCopied(true);
    setFormError("");
  }

  function handleCopyClick() {
    if (title.trim() || content.trim()) {
      setConfirmCopy(true);
      return;
    }
    doCopy();
  }

  async function handleSave() {
    if (pageId == null) return;
    if (!title.trim()) {
      setFormError("Vui lòng nhập tiêu đề tiếng Anh.");
      return;
    }
    if (!content.trim()) {
      setFormError("Vui lòng nhập nội dung tiếng Anh.");
      return;
    }

    setSaving(true);
    setFormError("");
    setVersionConflict(false);
    try {
      const saved = await saveAdminCmsPageTranslation(pageId, "en", {
        title: title.trim(),
        description: description.trim() || null,
        content,
        expectedVersion: version,
      });
      setVersion(saved.version);
      setState(normalizeState(saved.state));
      setCopied(false);
      showToast({
        type: "success",
        title: "Đã lưu bản dịch",
        message: "Bản tiếng Anh đã được cập nhật.",
      });
    } catch (err) {
      if (getApiErrorCode(err) === "CMS_11003") {
        setVersionConflict(true);
        setFormError("Bản dịch vừa được người khác cập nhật. Vui lòng tải lại bản dịch trước khi tiếp tục.");
      } else {
        setFormError(getApiErrorMessage(err, "Không thể lưu bản dịch. Vui lòng thử lại."));
      }
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <LoadingSpinner />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
        <p>{loadError}</p>
        <button
          type="button"
          onClick={() => void load()}
          className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Thử lại
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Languages className="h-5 w-5 text-text-muted" />
          <h2 className="text-base font-semibold text-text-primary">Bản tiếng Anh</h2>
          {isDraftMode ? (
            <span className="inline-flex items-center rounded-full bg-surface-subtle px-2 py-0.5 text-xs font-semibold text-text-secondary ring-1 ring-inset ring-slate-500/20 dark:bg-surface-elevated dark:text-text-muted">
              Chưa lưu
            </span>
          ) : (
            <StateBadge state={state} />
          )}
        </div>
        <button
          type="button"
          onClick={handleCopyClick}
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-lg border border-ui-border-strong px-3 py-1.5 text-xs font-semibold text-text-secondary transition-colors hover:border-brand-400 hover:text-brand-600 disabled:opacity-50"
        >
          <Copy className="h-3.5 w-3.5" /> Sao chép từ bản VI
        </button>
      </div>

      {!isDraftMode && state === "stale" && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs leading-5 text-amber-800">
          Bản tiếng Việt đã được cập nhật sau lần lưu bản EN gần nhất. Hãy kiểm tra lại nội dung
          tiếng Anh và lưu lại để tránh hiển thị thông tin cũ.
        </p>
      )}

      {copied && (
        <p className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs leading-5 text-blue-800">
          Đã sao chép nội dung từ bản VI. Hãy dịch phần chữ và bấm “Lưu bản dịch” để hoàn tất.
        </p>
      )}

      {confirmCopy && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
          <p className="text-xs text-amber-800">
            Ghi đè toàn bộ nội dung EN đang nhập bằng bản VI? Thay đổi chưa lưu sẽ mất.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={doCopy}
              className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
            >
              Ghi đè
            </button>
            <button
              type="button"
              onClick={() => setConfirmCopy(false)}
              className="rounded-lg border border-amber-300 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
            >
              Huỷ
            </button>
          </div>
        </div>
      )}

      {formError && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-red-600">{formError}</p>
          {versionConflict && (
            <button
              type="button"
              onClick={() => void load()}
              className="rounded-lg border border-ui-border-strong px-3 py-1.5 text-xs font-semibold text-text-secondary hover:border-brand-400 hover:text-brand-600"
            >
              Tải lại bản dịch
            </button>
          )}
        </div>
      )}

      <div className="space-y-1.5">
        <label className="flex items-center gap-1.5 text-sm font-semibold text-text-secondary">
          Tiêu đề (EN)
        </label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          disabled={saving}
          className="h-11 w-full rounded-lg border border-ui-border-strong px-3 text-sm outline-none transition-shadow focus:border-brand-400 focus:ring-2 focus:ring-brand-400/20 disabled:opacity-60"
          placeholder="VD: Privacy Policy"
        />
      </div>

      <div className="space-y-1.5">
        <label className="flex items-center gap-1.5 text-sm font-semibold text-text-secondary">
          Mô tả ngắn (EN)
        </label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          disabled={saving}
          rows={2}
          maxLength={500}
          className="w-full rounded-lg border border-ui-border-strong px-3 py-2 text-sm outline-none focus:border-brand-400 disabled:opacity-60"
          placeholder="Short description shown under the title"
        />
      </div>

      <div className="rounded-lg border border-dashed border-ui-border-strong px-4 py-3 text-xs leading-5 text-text-muted">
        Bản EN dùng chung ảnh và banner với bản VI (URL Cloudinary tuyệt đối). Không cần tải ảnh mới;
        chỉ dịch phần chữ, giữ nguyên cấu trúc mục và đường dẫn ảnh.
      </div>

      {content.trim() ? (
        <CmsContentEditor
          key={editorKey}
          content={content}
          onChange={setContent}
          // No pending-image uploader for EN: reuse absolute URLs from the VI version.
          onAddPendingImages={undefined}
        />
      ) : (
        <div className="rounded-xl border border-dashed border-ui-border-strong px-6 py-10 text-center">
          <Languages className="mx-auto h-8 w-8 text-text-muted" />
          <p className="mt-3 text-sm font-semibold text-text-secondary">Chưa có nội dung tiếng Anh</p>
          <p className="mt-1 text-xs text-text-muted">
            Bắt đầu bằng cách sao chép cấu trúc nội dung từ bản VI, sau đó dịch phần chữ.
          </p>
          <button
            type="button"
            onClick={handleCopyClick}
            disabled={saving}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-brand-700 disabled:opacity-50"
          >
            <Copy className="h-3.5 w-3.5" /> Sao chép từ bản VI
          </button>
        </div>
      )}

      <hr className="border-ui-border" />
      {isDraftMode ? (
        <p className="text-xs leading-5 text-text-muted">
          Bản EN sẽ được lưu cùng trang khi bạn bấm <span className="font-semibold text-text-secondary">Lưu</span> ở tab
          tiếng Việt.
        </p>
      ) : (
        <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
          <Button variant="ghost" onClick={() => navigate("/admin/cms-pages")}>Huỷ</Button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="rounded-lg bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-brand-700 disabled:opacity-50"
          >
            {saving ? "Đang lưu..." : "Lưu bản dịch"}
          </button>
        </div>
      )}
    </div>
  );
}
