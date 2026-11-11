import { ArrowDown, ArrowUp, FileText, Trash2, X } from "lucide-react";
import { Fragment, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import RichTextEditor from "@/components/editor/RichTextEditor";
import OperationsField from "@/components/operations/OperationsField";
import OperationsFilterField from "@/components/operations/OperationsFilterField";
import type { AddedPendingImage } from "@/features/cms/utils/pendingImages";
import {
  generateId,
  isHtmlContent,
  isV2EnvelopeContent,
  parseContent,
  sectionsToJson,
  v2FromEnvelope,
  v2Key,
  v2ToEnvelopeJson,
  type EditorMode,
  type Section,
  type V2AccordionItem,
  type V2Section,
} from "@/features/cms/utils/editorContent";

type Props = {
  content: string;
  onChange: (content: string) => void;
  /**
   * When provided, image upload buttons appear in the editor. EN translations must
   * NOT pass this: they reuse absolute Cloudinary URLs from the VI version.
   */
  onAddPendingImages?: (files: File[]) => AddedPendingImage[];
};

type InitialState =
  | { mode: "v2"; sections: V2Section[] }
  | { mode: "single"; single: string }
  | { mode: "sections"; sections: Section[] };

function parseInitial(content: string): InitialState {
  if (isV2EnvelopeContent(content)) {
    return { mode: "v2", sections: v2FromEnvelope(content) };
  }
  if (!content.trim()) {
    return { mode: "v2", sections: [] };
  }
  if (isHtmlContent(content)) {
    return { mode: "single", single: content };
  }
  const parsed = parseContent(content);
  return {
    mode: "sections",
    sections: parsed.length ? parsed : [{ id: generateId("section"), title: "", content: [""] }],
  };
}

function serialize(mode: EditorMode, sections: Section[], single: string, v2Sections: V2Section[]): string {
  if (mode === "v2") return v2ToEnvelopeJson(v2Sections);
  if (mode === "single") return single;
  return sectionsToJson(sections.filter((s) => s.title.trim()));
}

export default function CmsContentEditor({ content, onChange, onAddPendingImages }: Props) {
  const { t } = useTranslation("admin");
  // Mount-time snapshot: the parent remounts this component (key) when it replaces
  // the whole content, e.g. "Sao chép từ bản VI". Typing never feeds props back here.
  const [initial] = useState<InitialState>(() => parseInitial(content));
  const mode = initial.mode;
  const [sections, setSections] = useState<Section[]>(initial.mode === "sections" ? initial.sections : []);
  const [singleContent, setSingleContent] = useState(initial.mode === "single" ? initial.single : "");
  const [v2Sections, setV2Sections] = useState<V2Section[]>(initial.mode === "v2" ? initial.sections : []);
  const mountedRef = useRef(false);

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    onChange(serialize(mode, sections, singleContent, v2Sections));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, sections, singleContent, v2Sections]);

  function addSection() {
    setSections((prev) => [...prev, { id: generateId("section"), title: "", content: [""] }]);
  }

  function removeSection(index: number) {
    setSections((prev) => prev.filter((_, i) => i !== index));
  }

  function updateSectionTitle(index: number, title: string) {
    setSections((prev) => prev.map((s, i) => (i === index ? { ...s, title, id: generateId(title) } : s)));
  }

  function addContentItem(sectionIndex: number) {
    setSections((prev) => prev.map((s, i) => (i === sectionIndex ? { ...s, content: [...s.content, ""] } : s)));
  }

  function updateContentItem(sectionIndex: number, contentIndex: number, html: string) {
    setSections((prev) =>
      prev.map((s, i) =>
        i === sectionIndex
          ? { ...s, content: s.content.map((c, j) => (j === contentIndex ? html : c)) }
          : s,
      ),
    );
  }

  function removeContentItem(sectionIndex: number, contentIndex: number) {
    setSections((prev) =>
      prev.map((s, i) =>
        i === sectionIndex
          ? { ...s, content: s.content.filter((_, j) => j !== contentIndex) }
          : s,
      ),
    );
  }

  function addV2Section(type: "richtext" | "accordion") {
    setV2Sections((prev) => [
      ...prev,
      type === "accordion"
        ? { key: v2Key(), id: generateId("section"), type, title: "", items: [] }
        : { key: v2Key(), id: generateId("section"), type, title: "", content: "" },
    ]);
  }

  function removeV2Section(key: string) {
    setV2Sections((prev) => prev.filter((s) => s.key !== key));
  }

  function moveV2Section(key: string, delta: -1 | 1) {
    setV2Sections((prev) => {
      const index = prev.findIndex((s) => s.key === key);
      const target = index + delta;
      if (index < 0 || target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  }

  function updateV2Section(key: string, patch: Partial<V2Section>) {
    setV2Sections((prev) => prev.map((s) => (s.key === key ? ({ ...s, ...patch } as V2Section) : s)));
  }

  function addV2Item(sectionKey: string) {
    setV2Sections((prev) =>
      prev.map((s) =>
        s.key === sectionKey && s.type === "accordion"
          ? { ...s, items: [...s.items, { key: v2Key(), id: generateId("item"), title: "", content: "" }] }
          : s,
      ),
    );
  }

  function removeV2Item(sectionKey: string, itemKey: string) {
    setV2Sections((prev) =>
      prev.map((s) =>
        s.key === sectionKey && s.type === "accordion"
          ? { ...s, items: s.items.filter((i) => i.key !== itemKey) }
          : s,
      ),
    );
  }

  function moveV2Item(sectionKey: string, itemKey: string, delta: -1 | 1) {
    setV2Sections((prev) =>
      prev.map((s) => {
        if (s.key !== sectionKey || s.type !== "accordion") return s;
        const index = s.items.findIndex((i) => i.key === itemKey);
        const target = index + delta;
        if (index < 0 || target < 0 || target >= s.items.length) return s;
        const items = [...s.items];
        const [moved] = items.splice(index, 1);
        items.splice(target, 0, moved);
        return { ...s, items };
      }),
    );
  }

  function updateV2Item(sectionKey: string, itemKey: string, patch: Partial<V2AccordionItem>) {
    setV2Sections((prev) =>
      prev.map((s) =>
        s.key === sectionKey && s.type === "accordion"
          ? { ...s, items: s.items.map((i) => (i.key === itemKey ? { ...i, ...patch } : i)) }
          : s,
      ),
    );
  }

  if (mode === "v2") {
    return (
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <label className="flex items-center gap-1.5 text-sm font-semibold text-text-secondary">
            <FileText className="h-4 w-4 text-text-muted" /> {t("cmsEditor.contentV2")}
          </label>
          <div className="flex gap-2">
            <button type="button" onClick={() => addV2Section("richtext")} className="rounded-lg border border-dashed border-ui-border-strong px-3 py-1.5 text-xs font-semibold text-text-muted hover:border-brand-400 hover:text-brand-600">
              {t("cmsEditor.addRichtext")}
            </button>
            <button type="button" onClick={() => addV2Section("accordion")} className="rounded-lg border border-dashed border-ui-border-strong px-3 py-1.5 text-xs font-semibold text-text-muted hover:border-brand-400 hover:text-brand-600">
              {t("cmsEditor.addAccordion")}
            </button>
          </div>
        </div>
        {v2Sections.length === 0 && (
          <p className="rounded-lg border border-dashed border-ui-border-strong px-4 py-6 text-center text-xs text-text-muted">
            {t("cmsEditor.emptySections")}
          </p>
        )}
        <div className="space-y-5">
          {v2Sections.map((section, si) => (
            <div key={section.key} className="ops-card rounded-xl border border-ui-border bg-surface-card p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                  {t("cmsEditor.sectionIndex", { index: si + 1 })} · {section.type === "accordion" ? t("cmsEditor.sectionType.accordion") : t("cmsEditor.sectionType.richtext")}
                </span>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => moveV2Section(section.key, -1)} aria-label={t("cmsEditor.moveUp")} className="inline-flex h-7 w-7 items-center justify-center rounded-md text-text-muted hover:bg-surface-subtle hover:text-text-secondary">
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => moveV2Section(section.key, 1)} aria-label={t("cmsEditor.moveDown")} className="inline-flex h-7 w-7 items-center justify-center rounded-md text-text-muted hover:bg-surface-subtle hover:text-text-secondary">
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => removeV2Section(section.key)} className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-red-500 transition-colors hover:bg-red-50">
                    <Trash2 className="h-3.5 w-3.5" /> {t("cmsEditor.removeSection")}
                  </button>
                </div>
              </div>
              <OperationsField className="mb-4 space-y-1.5">
                <label className="text-xs font-semibold text-text-muted">{t("cmsEditor.title")}</label>
                <input
                  type="text"
                  value={section.title}
                  onChange={(e) => updateV2Section(section.key, { title: e.target.value })}
                  className="h-11 w-full rounded-lg border border-ui-border-strong px-3 text-sm outline-none transition-shadow focus:border-brand-400 focus:ring-2 focus:ring-brand-400/20"
                  placeholder={t("cmsEditor.titlePlaceholder")}
                />
              </OperationsField>
              {section.type === "richtext" ? (
                <RichTextEditor
                  content={section.content}
                  onChange={(html) => updateV2Section(section.key, { content: html })}
                  placeholder={t("cmsEditor.contentPlaceholder")}
                  onAddPendingImages={onAddPendingImages}
                />
              ) : (
                <div className="space-y-3">
                  {section.items.map((item, ii) => (
                    <div key={item.key} className="rounded-lg border border-ui-border bg-surface-base/60 p-4">
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-text-muted">{t("cmsEditor.subItemIndex", { index: ii + 1 })}</span>
                        <div className="flex items-center gap-1">
                          <button type="button" onClick={() => moveV2Item(section.key, item.key, -1)} aria-label={t("cmsEditor.moveUp")} className="inline-flex h-7 w-7 items-center justify-center rounded-md text-text-muted hover:bg-surface-subtle hover:text-text-secondary">
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" onClick={() => moveV2Item(section.key, item.key, 1)} aria-label={t("cmsEditor.moveDown")} className="inline-flex h-7 w-7 items-center justify-center rounded-md text-text-muted hover:bg-surface-subtle hover:text-text-secondary">
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button aria-label={t("ui.close")} type="button" onClick={() => removeV2Item(section.key, item.key)} className="inline-flex h-7 w-7 items-center justify-center rounded-md text-red-500 hover:bg-red-50">
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <OperationsFilterField label={t("cmsEditor.subItemTitle")}><input
                        type="text"
                        value={item.title}
                        onChange={(e) => updateV2Item(section.key, item.key, { title: e.target.value })}
                        className="mb-3 h-10 w-full rounded-lg border border-ui-border-strong bg-surface-card px-3 text-sm outline-none focus:border-brand-400"
                        placeholder={t("cmsEditor.subItemTitlePlaceholder")}
                      /></OperationsFilterField>
                      <div className="bg-surface-card">
                        <RichTextEditor
                          content={item.content}
                          onChange={(html) => updateV2Item(section.key, item.key, { content: html })}
                          placeholder={t("cmsEditor.subItemContentPlaceholder")}
                          onAddPendingImages={onAddPendingImages}
                        />
                      </div>
                    </div>
                  ))}
                  <button type="button" onClick={() => addV2Item(section.key)} className="flex items-center gap-1 rounded-lg border border-dashed border-ui-border-strong px-4 py-2 text-xs font-semibold text-text-muted transition-colors hover:border-brand-400 hover:text-brand-600">
                    {t("cmsEditor.addSubItem")}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (mode === "sections") {
    return (
      <div>
        <label className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-text-secondary">
          <FileText className="h-4 w-4 text-text-muted" /> {t("cmsEditor.content")}
        </label>
        <div className="space-y-5">
          {sections.map((section, si) => (
            <Fragment key={section.id}>
              <div className="ops-card rounded-xl border border-ui-border bg-surface-card p-5 shadow-sm">
                <div className="mb-5 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-text-muted">{t("cmsEditor.sectionHeading", { index: si + 1 })}</span>
                  <button type="button" onClick={() => removeSection(si)} className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-red-500 transition-colors hover:bg-red-50">
                    <Trash2 className="h-3.5 w-3.5" />
                    {t("cmsEditor.removeSection")}
                  </button>
                </div>
                <OperationsField className="mb-5 space-y-1.5">
                  <label className="text-xs font-semibold text-text-muted">{t("cmsEditor.title")}</label>
                  <input
                    type="text"
                    value={section.title}
                    onChange={(e) => updateSectionTitle(si, e.target.value)}
                    className="h-11 w-full rounded-lg border border-ui-border-strong px-3 text-sm outline-none transition-shadow focus:border-brand-400 focus:ring-2 focus:ring-brand-400/20"
                    placeholder={t("cmsEditor.titlePlaceholder")}
                  />
                </OperationsField>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-text-muted">{t("cmsEditor.content")}</label>
                  </div>
                  <div className="space-y-4">
                    {section.content.map((text, ci) => (
                      <div key={ci} className="group relative">
                        <RichTextEditor
                          content={text}
                          onChange={(html) => updateContentItem(si, ci, html)}
                          placeholder={t("cmsEditor.contentPlaceholder")}
                          onAddPendingImages={onAddPendingImages}
                        />
                        {section.content.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeContentItem(si, ci)}
                            className="absolute -right-2 -top-2 hidden h-5 w-5 items-center justify-center rounded-full bg-red-500 text-caption text-white group-hover:flex"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
                <div className="mt-4">
                  <button type="button" onClick={() => addContentItem(si)} className="flex items-center gap-1 rounded-lg border border-dashed border-ui-border-strong px-4 py-2 text-xs font-semibold text-text-muted transition-colors hover:border-brand-400 hover:text-brand-600">
                    <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" /></svg>
                    {t("cmsEditor.addParagraph")}
                  </button>
                </div>
              </div>
            </Fragment>
          ))}
        </div>
        <div className="mt-5">
          <button type="button" onClick={addSection} className="flex items-center gap-1.5 rounded-lg border border-dashed border-ui-border-strong px-5 py-2.5 text-sm font-semibold text-text-muted transition-colors hover:border-brand-400 hover:text-brand-600">
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" /></svg>
            {t("cmsEditor.addSection")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <label className="flex items-center gap-1.5 text-sm font-semibold text-text-secondary">
        <FileText className="h-4 w-4 text-text-muted" /> {t("cmsEditor.content")}
      </label>
      <RichTextEditor
        content={singleContent}
        onChange={setSingleContent}
        placeholder={t("cmsEditor.singlePlaceholder")}
        onAddPendingImages={onAddPendingImages}
        showHeadings
      />
    </div>
  );
}
