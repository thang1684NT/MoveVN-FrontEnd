import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useEditor, EditorContent, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import { Bold, Italic, Underline as UnderlineIcon, List, ListOrdered, Link as LinkIcon, Heading1, Heading2, Heading3, ImagePlus, Trash2 } from "lucide-react";
import useClickOutside from "@/hooks/useClickOutside";
import type { AddedPendingImage } from "@/features/cms/utils/pendingImages";

type Props = {
  content: string;
  onChange: (html: string) => void;
  placeholder?: string;
  showHeadings?: boolean;
  /**
   * When provided, an image button is shown. Selected/pasted/dropped files are kept
   * LOCAL (no upload): the handler creates blob previews and returns one entry per
   * accepted file. The editor inserts a preview <img> per entry.
   */
  onAddPendingImages?: (files: File[]) => AddedPendingImage[];
};

function ToolbarButton({ onClick, isActive, children, title }: { onClick: () => void; isActive: boolean; children: React.ReactNode; title?: string }) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={`inline-flex h-8 w-8 items-center justify-center rounded text-sm transition-colors ${
        isActive ? "bg-brand-100 text-brand-700" : "text-text-muted hover:bg-surface-subtle"
      }`}
    >
      {children}
    </button>
  );
}

const IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"];
const IMAGE_MAX_BYTES = 5 * 1024 * 1024;

function isSafeLinkUrl(url: string): boolean {
  const value = url.trim();
  return (
    value.startsWith("https://") ||
    value.startsWith("http://") ||
    value.startsWith("mailto:") ||
    value.startsWith("tel:") ||
    value.startsWith("/")
  );
}

function extractImageFiles(source: DataTransfer | null | undefined): File[] {
  if (!source?.files?.length) return [];
  return Array.from(source.files).filter((file) => file.type.startsWith("image/"));
}

export default function RichTextEditor({ content, onChange, placeholder, showHeadings, onAddPendingImages }: Props) {
  const { t } = useTranslation("admin");
  const [, forceRender] = useReducer(x => x + 1, 0);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkError, setLinkError] = useState("");
  const [imageError, setImageError] = useState("");
  const linkBoxRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  useClickOutside(linkBoxRef, () => setLinkOpen(false));

  const editorRef = useRef<Editor | null>(null);

  const handleImageFiles = useCallback((files: File[]) => {
    const editorInstance = editorRef.current;
    if (!editorInstance || !onAddPendingImages) return;
    const valid = files.filter((file) => {
      const ext = `.${file.name.split(".").pop()?.toLowerCase() ?? ""}`;
      return IMAGE_EXTENSIONS.includes(ext) && file.size > 0 && file.size <= IMAGE_MAX_BYTES;
    });
    if (valid.length < files.length) {
      setImageError(t("richTextEditor.imageSkipped"));
    } else {
      setImageError("");
    }
    if (!valid.length) return;
    const added = onAddPendingImages(valid);
    if (!added.length) return;
    const chain = editorInstance.chain().focus();
    for (const item of added) {
      chain.setImage({ src: item.previewUrl });
    }
    chain.run();
  }, [onAddPendingImages, t]);

  // editorProps handlers are bound once: always call the latest handler.
  const handleImageFilesRef = useRef(handleImageFiles);
  handleImageFilesRef.current = handleImageFiles;

  const editor = useEditor({
    extensions: [StarterKit.configure({ heading: { levels: showHeadings ? [1, 2, 3] : [] } }), Underline, Image, Link.configure({ openOnClick: false })],
    content,
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
    editorProps: {
      attributes: {
        class: "prose prose-slate max-w-none min-h-[220px] px-3 py-2 text-sm focus:outline-none",
        placeholder: placeholder ?? "",
      },
      handlePaste: (view, event) => {
        const files = extractImageFiles(event.clipboardData);
        if (!files.length) return false;
        event.preventDefault();
        handleImageFilesRef.current(files);
        return true;
      },
      handleDrop: (view, event, _slice, moved) => {
        if (moved) return false;
        const files = extractImageFiles(event.dataTransfer);
        if (!files.length) return false;
        event.preventDefault();
        handleImageFilesRef.current(files);
        return true;
      },
    },
  });

  useEffect(() => {
    if (!editor) return;
    editorRef.current = editor;
    editor.on("transaction", forceRender);
    return () => {
      editorRef.current = null;
      void editor.off("transaction", forceRender);
    };
  }, [editor]);

  const openLinkBox = useCallback(() => {
    if (!editor) return;
    setLinkUrl(editor.getAttributes("link").href ?? "");
    setLinkError("");
    setLinkOpen(true);
  }, [editor]);

  const applyLink = useCallback(() => {
    if (!editor) return;
    const url = linkUrl.trim();
    if (!url) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      setLinkOpen(false);
      return;
    }
    if (!isSafeLinkUrl(url)) {
      setLinkError(t("richTextEditor.linkInvalid"));
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
    setLinkOpen(false);
  }, [editor, linkUrl, t]);

  const removeLink = useCallback(() => {
    if (!editor) return;
    editor.chain().focus().extendMarkRange("link").unsetLink().run();
    setLinkOpen(false);
  }, [editor]);

  if (!editor) return null;

  const run = (fn: (chain: ReturnType<Editor["chain"]>) => ReturnType<Editor["chain"]>) => {
    fn(editor.chain().focus()).run();
  };

  return (
    <div className="overflow-hidden rounded-lg border border-ui-border-strong bg-surface-card transition-colors focus-within:border-brand-400 focus-within:ring-1 focus-within:ring-brand-400">
      <div className="relative flex flex-wrap items-center gap-0.5 border-b border-ui-border bg-surface-base px-2 py-1.5">
        {showHeadings && (
          <>
            <ToolbarButton onClick={() => run((c) => c.toggleHeading({ level: 1 }))} isActive={editor.isActive("heading", { level: 1 })}>
              <Heading1 className="h-4 w-4" />
            </ToolbarButton>
            <ToolbarButton onClick={() => run((c) => c.toggleHeading({ level: 2 }))} isActive={editor.isActive("heading", { level: 2 })}>
              <Heading2 className="h-4 w-4" />
            </ToolbarButton>
            <ToolbarButton onClick={() => run((c) => c.toggleHeading({ level: 3 }))} isActive={editor.isActive("heading", { level: 3 })}>
              <Heading3 className="h-4 w-4" />
            </ToolbarButton>
            <span className="mx-1 h-5 w-px bg-slate-300" />
          </>
        )}
        <ToolbarButton onClick={() => run((c) => c.toggleBold())} isActive={editor.isActive("bold")}>
          <Bold className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton onClick={() => run((c) => c.toggleItalic())} isActive={editor.isActive("italic")}>
          <Italic className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton onClick={() => run((c) => c.toggleUnderline())} isActive={editor.isActive("underline")}>
          <UnderlineIcon className="h-4 w-4" />
        </ToolbarButton>
        <span className="mx-1 h-5 w-px bg-slate-300" />
        <ToolbarButton onClick={() => run((c) => c.toggleBulletList())} isActive={editor.isActive("bulletList")}>
          <List className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton onClick={() => run((c) => c.toggleOrderedList())} isActive={editor.isActive("orderedList")}>
          <ListOrdered className="h-4 w-4" />
        </ToolbarButton>
        <span className="mx-1 h-5 w-px bg-slate-300" />
        <ToolbarButton onClick={openLinkBox} isActive={editor.isActive("link")} title={t("richTextEditor.linkTitle")}>
          <LinkIcon className="h-4 w-4" />
        </ToolbarButton>
        {onAddPendingImages && (
          <>
            <ToolbarButton onClick={() => fileRef.current?.click()} isActive={false} title={t("richTextEditor.imageTitle")}>
              <ImagePlus className="h-4 w-4" />
            </ToolbarButton>
            <input
              ref={fileRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp"
              multiple
              className="hidden"
              onChange={(e) => {
                const files = Array.from(e.target.files ?? []);
                e.target.value = "";
                if (files.length) handleImageFiles(files);
              }}
            />
          </>
        )}
        {imageError && <span className="px-2 text-xs text-red-600">{imageError}</span>}
        {linkOpen && (
          <div ref={linkBoxRef} className="absolute left-2 top-full z-20 mt-1 w-72 rounded-lg border border-ui-border bg-surface-card p-3 shadow-lg">
            <label className="mb-1 block text-xs font-semibold text-text-secondary">{t("richTextEditor.linkAddress")}</label>
            <input
              type="text"
              value={linkUrl}
              autoFocus
              onChange={(e) => { setLinkUrl(e.target.value); setLinkError(""); }}
              onKeyDown={(e) => { if (e.key === "Enter") applyLink(); if (e.key === "Escape") setLinkOpen(false); }}
              placeholder="https://..."
              className="h-9 w-full rounded-md border border-ui-border-strong px-2 text-sm outline-none focus:border-brand-400"
            />
            {linkError && <p className="mt-1 text-xs text-red-600">{linkError}</p>}
            <div className="mt-2 flex justify-end gap-2">
              {editor.isActive("link") && (
                <button
                  type="button"
                  onClick={removeLink}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-semibold text-red-500 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" /> {t("richTextEditor.removeLink")}
                </button>
              )}
              <button
                type="button"
                onClick={applyLink}
                className="rounded-md bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700"
              >
                {t("richTextEditor.save")}
              </button>
            </div>
          </div>
        )}
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
