import { ArrowLeft, ArrowDown, ArrowUp, Eye, FileText, ImagePlus, Link2, Trash2, Upload, X } from "lucide-react";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Button from "@/components/common/Button";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import RichTextEditor from "@/components/editor/RichTextEditor";
import {
  getAdminCmsPageById,
  getAdminCmsPages,
  saveAdminCmsPage,
} from "@/features/admin/services/adminCmsService";
import {
  MAX_PENDING_IMAGES,
  applyUploadedUrls,
  collectPendingClientIds,
  replacePreviewsWithMarkers,
  restorePreviewsForFailed,
  type AddedPendingImage,
  type PendingImage,
} from "@/features/cms/utils/pendingImages";
import { showToast } from "@/components/common/toastStore";
import { getApiErrorCode, getApiErrorMessage } from "@/services/apiClient";
import {
  CATEGORY_OPTIONS,
  CONTENT_TYPE_OPTIONS,
  STATUS_OPTIONS,
  allowedCategories,
  isValidCombination,
} from "@/features/cms/utils/labels";
import mammoth from "mammoth";
import * as pdfjsLib from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import * as XLSX from "xlsx";
pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

type Section = { id: string; title: string; content: string[] };

type V2AccordionItem = { key: string; id: string; title: string; content: string };

type V2Section =
  | { key: string; id: string; type: "richtext"; title: string; content: string }
  | { key: string; id: string; type: "accordion"; title: string; items: V2AccordionItem[] };

type EditorMode = "sections" | "single" | "v2";

let sectionCounter = 0;
function generateId(title: string) {
  const base = title
    .toLowerCase()
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return base || `section-${++sectionCounter}`;
}

function isHtmlContent(content: string): boolean {
  const trimmed = content.trim();
  return trimmed.startsWith("<") || !trimmed.startsWith("[");
}

function splitParagraphs(text: string): string[] {
  return String(text ?? "")
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

function str(value: unknown): string {
  if (typeof value === "string") return value;
  if (value == null) return "";
  return String(value);
}

function normalizeSection(raw: unknown, ids: Set<string>): Section {
  const record = asRecord(raw) ?? {};
  const title = str(record.title ?? record.Title);
  let id = str(record.id ?? record.Id);
  if (!id || ids.has(id)) id = generateId(title);
  ids.add(id);
  const rawContent = record.content ?? record.Content ?? [];
  return {
    id,
    title,
    content: Array.isArray(rawContent)
      ? (rawContent as unknown[]).map((c) => (typeof c === "string" ? c : str(c)))
      : splitParagraphs(typeof rawContent === "string" ? rawContent : str(rawContent)),
  };
}

function parseContent(content: string): Section[] {
  try {
    const parsed: unknown = JSON.parse(content);
    const ids = new Set<string>();
    if (Array.isArray(parsed)) {
      return parsed.map((s: unknown) => normalizeSection(s, ids));
    }
    // Format mới {version,sections}: richtext giữ nguyên, mỗi accordion item
    // thành một section để sửa được trong editor cũ mà không mất chữ.
    // Lưu lại sẽ thành format mảng (web + mobile đều render được).
    const record = asRecord(parsed);
    const sections = record?.sections ?? record?.Sections;
    if (record && Array.isArray(sections)) {
      const flat: Section[] = [];
      for (const s of sections as unknown[]) {
        const item = asRecord(s);
        if (!item) continue;
        const type = str(item.type).toLowerCase();
        const nested = item.items ?? item.Items;
        if (type === "accordion" && Array.isArray(nested)) {
          for (const it of nested as unknown[]) {
            const child = asRecord(it);
            if (!child) continue;
            flat.push(normalizeSection({ ...child, content: child.content ?? child.Content ?? "" }, ids));
          }
        } else {
          flat.push(normalizeSection(item, ids));
        }
      }
      return flat;
    }
  } catch { /* not JSON */ }
  return [];
}

function toSlug(value: string): string {
  return value
    .toLowerCase()
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function sectionsToJson(sections: Section[]): string {
  return JSON.stringify(
    sections.map((s) => ({
      id: s.id || generateId(s.title),
      title: s.title,
      content: s.content,
    })),
  );
}

let v2KeyCounter = 0;
function v2Key() {
  v2KeyCounter += 1;
  return `v2-${Date.now().toString(36)}-${v2KeyCounter}`;
}

function isV2EnvelopeContent(content: string): boolean {
  try {
    const parsed: unknown = JSON.parse(content);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return false;
    const sections = (parsed as Record<string, unknown>).sections;
    return Array.isArray(sections);
  } catch {
    return false;
  }
}

function v2FromEnvelope(content: string): V2Section[] {
  try {
    const parsed = JSON.parse(content) as { sections?: unknown };
    if (!Array.isArray(parsed.sections)) return [];
    return parsed.sections
      .filter((s): s is Record<string, unknown> => typeof s === "object" && s !== null)
      .map((s) => {
        const title = typeof s.title === "string" ? s.title : "";
        const id = typeof s.id === "string" && s.id ? s.id : generateId(title || "section");
        if (s.type === "accordion") {
          const items: V2AccordionItem[] = Array.isArray(s.items)
            ? (s.items as unknown[])
                .filter((c): c is Record<string, unknown> => typeof c === "object" && c !== null)
                .map((c) => ({
                  key: v2Key(),
                  id: typeof c.id === "string" && c.id ? c.id : generateId(typeof c.title === "string" ? c.title : "item"),
                  title: typeof c.title === "string" ? c.title : "",
                  content: typeof c.content === "string" ? c.content : "",
                }))
            : [];
          return { key: v2Key(), id, type: "accordion", title, items } as V2Section;
        }
        return {
          key: v2Key(),
          id,
          type: "richtext",
          title,
          content: typeof s.content === "string" ? s.content : "",
        } as V2Section;
      });
  } catch {
    return [];
  }
}

function v2ToEnvelopeJson(sections: V2Section[]): string {
  const usedIds = new Set<string>();
  const uniqueId = (candidate: string, fallbackTitle: string) => {
    let id = candidate.trim() || generateId(fallbackTitle);
    let n = 2;
    while (usedIds.has(id)) id = `${generateId(fallbackTitle)}-${n++}`;
    usedIds.add(id);
    return id;
  };
  return JSON.stringify({
    version: 1,
    sections: sections.map((s) => {
      const id = uniqueId(s.id, s.title);
      if (s.type === "accordion") {
        const itemIds = new Set<string>();
        return {
          id,
          type: "accordion",
          title: s.title,
          items: s.items.map((item) => {
            let itemId = item.id.trim() || generateId(item.title);
            let n = 2;
            while (itemIds.has(itemId)) itemId = `${generateId(item.title)}-${n++}`;
            itemIds.add(itemId);
            return { id: itemId, title: item.title, content: item.content };
          }),
        };
      }
      return { id, type: "richtext", title: s.title, content: s.content };
    }),
  });
}

function legacySectionsToV2(sections: Section[]): V2Section[] {
  return sections.map((s) => ({
    key: v2Key(),
    id: s.id || generateId(s.title),
    type: "richtext" as const,
    title: s.title,
    content: s.content.join("\n"),
  }));
}

function validateV2Sections(sections: V2Section[]): string | null {
  if (!sections.length) return "Vui l\u00F2ng th\u00EAm \u00EDt nh\u1EA5t m\u1ED9t m\u1EE5c.";
  for (let i = 0; i < sections.length; i++) {
    const s = sections[i];
    if (!s.title.trim()) return `M\u1EE5c ${i + 1} thi\u1EBFu ti\u00EAu \u0111\u1EC1.`;
    if (s.type === "accordion") {
      if (!s.items.length) return `M\u1EE5c "${s.title}" c\u1EA7n \u00EDt nh\u1EA5t m\u1ED9t m\u1EE5c con.`;
      for (let j = 0; j < s.items.length; j++) {
        if (!s.items[j].title.trim()) return `M\u1EE5c con ${j + 1} trong "${s.title}" thi\u1EBFu ti\u00EAu \u0111\u1EC1.`;
      }
    } else if (!s.content.trim()) {
      return `M\u1EE5c "${s.title}" ch\u01B0a c\u00F3 n\u1ED9i dung.`;
    }
  }
  return null;
}

export default function AdminCmsEditPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const editId = id ? Number(id) : null;
  const isEdit = editId !== null && !isNaN(editId);

  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [formTitle, setFormTitle] = useState("");
  const [formSlug, setFormSlug] = useState("");
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [formContentType, setFormContentType] = useState<string>("POLICY");
  const [formCategory, setFormCategory] = useState<string>("GENERAL");

  function defaultCategoryFor(contentType: string): string {
    const allowed = allowedCategories(contentType);
    if (allowed.includes("GENERAL")) return "GENERAL";
    return allowed[0] ?? "GENERAL";
  }

  function handleContentTypeChange(next: string) {
    setFormContentType(next);
    setFormCategory((prev) => (isValidCombination(next, prev) ? prev : defaultCategoryFor(next)));
  }
  const [formDescription, setFormDescription] = useState("");
  const [formBannerUrl, setFormBannerUrl] = useState("");
  const [formDisplayOrder, setFormDisplayOrder] = useState("0");
  // Smart order UX (create mode): suggest relative position instead of raw numbers.
  // formDisplayOrder stays the single source of truth sent to backend — unchanged payload.
  const [orderMode, setOrderMode] = useState<"first" | "last" | "custom">("last");
  const [siblingMaxOrder, setSiblingMaxOrder] = useState(-1);
  const [siblingMinOrder, setSiblingMinOrder] = useState(0);

  // Load siblings in the same contentType + category group (create mode only).
  useEffect(() => {
    if (isEdit) return;
    let cancelled = false;
    getAdminCmsPages(undefined, 1, 200, { contentType: formContentType, category: formCategory })
      .then((result) => {
        if (cancelled) return;
        const orders = result.items.map((i) => i.displayOrder ?? 0);
        setSiblingMaxOrder(orders.length ? Math.max(...orders) : -1);
        setSiblingMinOrder(orders.length ? Math.min(...orders) : 0);
      })
      .catch(() => { if (!cancelled) { setSiblingMaxOrder(-1); setSiblingMinOrder(0); } });
    return () => { cancelled = true; };
  }, [isEdit, formContentType, formCategory]);

  // Auto-apply first/last position. Custom mode never auto-touched.
  useEffect(() => {
    if (isEdit || orderMode === "custom") return;
    if (orderMode === "first") {
      setFormDisplayOrder(String(siblingMinOrder > 0 ? siblingMinOrder - 1 : 0));
    } else {
      setFormDisplayOrder(String(siblingMaxOrder + 1));
    }
  }, [isEdit, orderMode, siblingMaxOrder, siblingMinOrder, formContentType, formCategory]);
  const [formStatus, setFormStatus] = useState<string>("DRAFT");
  const [loadedVersion, setLoadedVersion] = useState<number | null>(null);
  const [loadedSlug, setLoadedSlug] = useState("");
  const [isLegacyContent, setIsLegacyContent] = useState(false);
  const [versionConflict, setVersionConflict] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ loaded: number; total: number; count: number } | null>(null);

  // Pending content images: local File + blob preview only. Zero Cloudinary requests
  // until Save. Files removed from the editor before Save are dropped here as well.
  const pendingRef = useRef<PendingImage[]>([]);
  const [, setPendingTick] = useState(0);
  const pendingCounter = useRef(0);
  const syncPending = useCallback((next: PendingImage[]) => {
    pendingRef.current = next;
    setPendingTick((t) => t + 1);
  }, []);

  const addPendingImages = useCallback((files: File[]): AddedPendingImage[] => {
    const room = MAX_PENDING_IMAGES - pendingRef.current.length;
    if (room <= 0) {
      setFormError(`Chỉ nhận tối đa ${MAX_PENDING_IMAGES} ảnh chờ cho một lần lưu.`);
      return [];
    }
    const take = files.slice(0, room);
    if (take.length < files.length) {
      setFormError(`Chỉ nhận tối đa ${MAX_PENDING_IMAGES} ảnh chờ cho một lần lưu.`);
    }
    const created: PendingImage[] = take.map((file) => {
      pendingCounter.current += 1;
      const clientId = `p${Date.now().toString(36)}${pendingCounter.current}`;
      return { clientId, file, previewUrl: URL.createObjectURL(file) };
    });
    syncPending([...pendingRef.current, ...created]);
    return created.map(({ clientId, previewUrl }) => ({ clientId, previewUrl }));
  }, [syncPending]);

  // Pending banner: local File + blob preview only. Never uploaded before Save.
  const [pendingBanner, setPendingBanner] = useState<{ file: File; previewUrl: string } | null>(null);
  const pendingBannerRef = useRef<{ file: File; previewUrl: string } | null>(null);
  const [bannerRemoved, setBannerRemoved] = useState(false);

  const [editorMode, setEditorMode] = useState<EditorMode>("v2");
  const [sections, setSections] = useState<Section[]>([]);
  const [singleContent, setSingleContent] = useState("");
  const [v2Sections, setV2Sections] = useState<V2Section[]>([]);

  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isEdit) return;
    setLoading(true);
    getAdminCmsPageById(editId)
      .then((data) => {
        setFormTitle(data.title);
        setFormSlug(data.slug);
        setLoadedSlug(data.slug);
        setFormContentType(data.contentType ?? "POLICY");
        setFormCategory(
          isValidCombination(data.contentType, data.category)
            ? (data.category ?? defaultCategoryFor(data.contentType ?? "POLICY"))
            : defaultCategoryFor(data.contentType ?? "POLICY"),
        );
        setFormDescription(data.description ?? "");
        setFormBannerUrl(data.bannerImageUrl ?? "");
        setFormDisplayOrder(String(data.displayOrder ?? 0));
        setFormStatus(data.status ?? (data.isActive ? "PUBLISHED" : "DRAFT"));
        setLoadedVersion(data.version);
        if (isV2EnvelopeContent(data.content)) {
          setEditorMode("v2");
          const parsed = v2FromEnvelope(data.content);
          setV2Sections(parsed.length ? parsed : []);
          setIsLegacyContent(false);
        } else if (isHtmlContent(data.content)) {
          setEditorMode("single");
          setSingleContent(data.content);
          setIsLegacyContent(true);
        } else {
          setEditorMode("sections");
          const parsed = parseContent(data.content);
          setSections(parsed.length ? parsed : [{ id: generateId("section"), title: "", content: [""] }]);
          setIsLegacyContent(true);
        }
      })
      .catch(() => showToast({ type: "error", title: "Lỗi", message: "Không thể tải thông tin trang CMS." }))
      .finally(() => setLoading(false));
  }, [editId, isEdit]);

  const collectAllHtml = useCallback((): string[] => {
    const htmls: string[] = [singleContent];
    for (const s of sections) htmls.push(...s.content);
    for (const s of v2Sections) {
      if (s.type === "richtext") htmls.push(s.content);
      else htmls.push(...s.items.map((i) => i.content));
    }
    return htmls;
  }, [sections, singleContent, v2Sections]);

  // Drop pending files whose preview no longer appears in any editor (removed before Save).
  // They were never uploaded, so nothing needs cleanup besides revoking blob URLs.
  useEffect(() => {
    const referenced = new Set<string>();
    for (const html of collectAllHtml()) {
      for (const id of collectPendingClientIds(html, pendingRef.current)) referenced.add(id);
    }
    const current = pendingRef.current;
    if (current.every((p) => referenced.has(p.clientId))) return;
    const kept = current.filter((p) => referenced.has(p.clientId));
    for (const dropped of current) {
      if (!referenced.has(dropped.clientId)) URL.revokeObjectURL(dropped.previewUrl);
    }
    pendingRef.current = kept;
    setPendingTick((t) => t + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sections, singleContent, v2Sections]);

  // Revoke all blob previews on unmount (Cancel / navigate away uploads nothing).
  useEffect(() => {
    const pendingAtUnmount = pendingRef;
    const bannerAtUnmount = pendingBannerRef;
    return () => {
      for (const p of pendingAtUnmount.current) URL.revokeObjectURL(p.previewUrl);
      if (bannerAtUnmount.current) URL.revokeObjectURL(bannerAtUnmount.current.previewUrl);
    };
  }, []);

  function addSection() {
    setSections((prev) => [...prev, { id: generateId("section"), title: "", content: [""] }]);
  }

  function removeSection(index: number) {
    setSections((prev) => prev.filter((_, i) => i !== index));
  }

  function updateSectionTitle(index: number, title: string) {
    setSections((prev) => prev.map((s, i) => i === index ? { ...s, title, id: generateId(title) } : s));
  }

  function addContentItem(sectionIndex: number) {
    setSections((prev) => prev.map((s, i) => i === sectionIndex ? { ...s, content: [...s.content, ""] } : s));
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
        i === sectionIndex ? { ...s, content: s.content.filter((_, j) => j !== contentIndex) } : s,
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

  function handleConvertToV2() {
    if (editorMode === "single") {
      setV2Sections([
        {
          key: v2Key(),
          id: generateId(formTitle || "section"),
          type: "richtext",
          title: formTitle,
          content: singleContent,
        },
      ]);
    } else {
      setV2Sections(legacySectionsToV2(sections.filter((s) => s.title.trim())));
    }
    setIsLegacyContent(false);
    setEditorMode("v2");
  }

  // Banner selection stays local until Save: no Cloudinary request here.
  function handleBannerSelect(file: File) {
    const allowed = [".jpg", ".jpeg", ".png", ".webp"];
    const ext = `.${file.name.split(".").pop()?.toLowerCase() ?? ""}`;
    if (!allowed.includes(ext)) {
      setFormError("Ch\u1EC9 ch\u1EA5p nh\u1EADn \u1EA3nh JPG/PNG/WebP.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFormError("\u1EA2nh banner ph\u1EA3i d\u01B0\u1EDBi 5MB.");
      return;
    }
    setFormError("");
    if (pendingBannerRef.current) URL.revokeObjectURL(pendingBannerRef.current.previewUrl);
    const next = { file, previewUrl: URL.createObjectURL(file) };
    pendingBannerRef.current = next;
    setPendingBanner(next);
    setBannerRemoved(false);
  }

  function handleBannerRemove() {
    if (pendingBannerRef.current) URL.revokeObjectURL(pendingBannerRef.current.previewUrl);
    pendingBannerRef.current = null;
    setPendingBanner(null);
    setBannerRemoved(true);
  }

  async function handleImportFile() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".docx,.html,.htm,.txt,.pdf,.xlsx,.xls";
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      try {
        const ext = file.name.toLowerCase();
        let html: string;
        if (ext.endsWith(".docx")) {
          const arrayBuffer = await file.arrayBuffer();
          const result = await mammoth.convertToHtml({ arrayBuffer });
          html = result.value;
          if (!html.trim()) { setFormError("File Word không có nội dung."); return; }
        } else if (ext.endsWith(".pdf")) {
          const arrayBuffer = await file.arrayBuffer();
          const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
          const texts: string[] = [];
          for (let i = 1; i <= Math.min(pdf.numPages, 20); i++) {
            const page = await pdf.getPage(i);
            const content = await page.getTextContent();
            texts.push(content.items.map((item: any) => item.str).join(" "));
          }
          html = texts.filter(Boolean).map(t => `<p>${t}</p>`).join("");
          if (!html.trim()) { setFormError("File PDF không có nội dung."); return; }
        } else if (ext.endsWith(".xlsx") || ext.endsWith(".xls")) {
          const arrayBuffer = await file.arrayBuffer();
          const workbook = XLSX.read(arrayBuffer);
          const sheet = workbook.Sheets[workbook.SheetNames[0]];
          html = XLSX.utils.sheet_to_html(sheet);
          if (!html.trim()) { setFormError("File Excel không có nội dung."); return; }
        } else if (ext.endsWith(".html") || ext.endsWith(".htm")) {
          html = await file.text();
        } else {
          const text = await file.text();
          html = text.split("\n").filter(Boolean).map(p => `<p>${p.trim()}</p>`).join("");
        }
        const text = html.replace(/<[^>]+>/g, "").trim();
        if (!text.length) { setFormError("File không có nội dung."); return; }
          const sectionTitle = file.name.replace(/\.[^.]+$/, "").trim() || "Nội dung import";
          const newSection: Section = { id: generateId(sectionTitle), title: sectionTitle, content: [html] };
          setV2Sections((prevV2) => [...prevV2, ...legacySectionsToV2([newSection])]);
          setEditorMode("v2");
          setIsLegacyContent(false);
        showToast({ type: "success", title: "Đã import", message: `File "${file.name}" đã được thêm làm mục "${sectionTitle}".` });
      } catch (err: any) {
        setFormError(err.message || "Lỗi đọc file.");
      }
    };
    input.click();
  }

  async function handleSave() {
    if (!formTitle.trim()) { setFormError("Vui lòng nhập tiêu đề."); titleRef.current?.focus(); return; }

    let contentValue: string;
    if (editorMode === "v2") {
      const v2Error = validateV2Sections(v2Sections);
      if (v2Error) { setFormError(v2Error); return; }
      contentValue = v2ToEnvelopeJson(v2Sections);
    } else if (editorMode === "single") {
      if (!singleContent.trim()) { setFormError("Vui lòng nhập nội dung."); return; }
      contentValue = singleContent.trim();
    } else {
      const validSections = sections.filter((s) => s.title.trim());
      if (!validSections.length) { setFormError("Vui lòng thêm ít nhất một section có tiêu đề."); return; }
      contentValue = sectionsToJson(validSections);
    }

    const displayOrder = formDisplayOrder.trim() === "" ? 0 : Number(formDisplayOrder);
    if (!Number.isInteger(displayOrder) || displayOrder < 0) {
      setFormError("DisplayOrder phải là số nguyên lớn hơn hoặc bằng 0.");
      return;
    }

    if (!isEdit && !formSlug.trim()) { setFormError("Vui lòng nhập slug."); return; }

    // Swap local blob previews for save-time markers. Only referenced files are sent;
    // anything removed from the editor beforehand never leaves the browser.
    const pendings = pendingRef.current;
    const markerHtml = replacePreviewsWithMarkers(contentValue, pendings);
    const referencedIds = new Set(collectPendingClientIds(markerHtml, pendings));
    const filesToSend = pendings.filter((p) => referencedIds.has(p.clientId));
    const bannerMode = pendingBanner ? "upload" : (bannerRemoved ? "remove" : "keep");

    const form = new FormData();
    if (isEdit) {
      form.append("id", String(editId));
    } else {
      form.append("slug", formSlug.trim());
    }
    form.append("title", formTitle.trim());
    form.append("content", markerHtml);
    form.append("contentType", formContentType);
    form.append("category", formCategory);
    if (formDescription.trim()) form.append("description", formDescription.trim());
    form.append("displayOrder", String(displayOrder));
    form.append("status", formStatus);
    form.append("isActive", formStatus === "PUBLISHED" ? "true" : "false");
    if (isEdit && loadedVersion !== null) form.append("expectedVersion", String(loadedVersion));
    form.append("bannerMode", bannerMode);
    for (const p of filesToSend) form.append(`image_${p.clientId}`, p.file, p.file.name);
    if (pendingBanner) form.append("banner", pendingBanner.file, pendingBanner.file.name);

    const totalFiles = filesToSend.length + (pendingBanner ? 1 : 0);

    setSaving(true); setFormError(""); setVersionConflict(false); setUploadProgress(null);
    try {
      const result = await saveAdminCmsPage(form, (loaded, total) =>
        setUploadProgress({ loaded, total, count: totalFiles }),
      );

      // Rewrite editor HTML: uploaded markers -> real URLs, failed markers -> blob previews (retryable).
      const toDisplay = (html: string) =>
        restorePreviewsForFailed(
          applyUploadedUrls(replacePreviewsWithMarkers(html, pendings), result.uploadedFiles),
          pendings,
        );
      setSections((prev) => prev.map((s) => ({ ...s, content: s.content.map(toDisplay) })));
      setSingleContent((prev) => toDisplay(prev));
      setV2Sections((prev) =>
        prev.map((s) =>
          s.type === "richtext"
            ? { ...s, content: toDisplay(s.content) }
            : { ...s, items: s.items.map((i) => ({ ...i, content: toDisplay(i.content) })) },
        ),
      );

      // Drop succeeded pendings (no longer referenced); keep failed ones for retry.
      const failedIds = new Set(result.failedFiles.map((f) => f.clientId));
      const kept = pendingRef.current.filter((p) => failedIds.has(p.clientId));
      for (const p of pendingRef.current) {
        if (!failedIds.has(p.clientId)) URL.revokeObjectURL(p.previewUrl);
      }
      syncPending(kept);

      // Banner: adopt the uploaded URL on success so the preview stays truthful.
      const uploadedBanner = result.uploadedFiles.find((f) => f.kind === "BANNER");
      if (uploadedBanner) {
        if (pendingBannerRef.current) URL.revokeObjectURL(pendingBannerRef.current.previewUrl);
        pendingBannerRef.current = null;
        setPendingBanner(null);
        setBannerRemoved(false);
        setFormBannerUrl(uploadedBanner.url);
      }
      if (bannerMode === "remove" && result.failedFiles.every((f) => !f.clientId.startsWith("__banner__"))) {
        setFormBannerUrl("");
        setBannerRemoved(false);
      }

      for (const warning of result.warnings) {
        showToast({ type: "info", title: "Lưu ý", message: warning });
      }

      if (result.failedFiles.length > 0) {
        const names = result.failedFiles.map((f) => f.fileName).join(", ");
        setFormError(`Đã lưu trang nhưng ${result.failedFiles.length} ảnh tải lên thất bại (${names}). Ảnh lỗi vẫn còn trong nội dung, bấm Lưu lại để thử lại.`);
        return;
      }
      showToast({ type: "success", title: isEdit ? "Đã cập nhật" : "Đã tạo", message: "Trang CMS đã được lưu." });
      navigate("/admin/cms-pages");
    } catch (err) {
      if (getApiErrorCode(err) === "CMS_11003") {
        setVersionConflict(true);
        setFormError("Nội dung đã được cập nhật bởi người khác. Vui lòng tải lại dữ liệu trước khi tiếp tục.");
      } else {
        setFormError(getApiErrorMessage(err, "Có lỗi xảy ra, vui lòng thử lại."));
      }
    }
    finally { setSaving(false); setUploadProgress(null); }
  }

  if (loading) {
    return (
      <div className="px-4 py-8 sm:px-6 lg:px-8">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex items-start gap-3">
        <button type="button" onClick={() => navigate("/admin/cms-pages")} className="mt-1 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900">
            {isEdit ? "Sửa trang nội dung" : "Tạo trang nội dung"}
          </h1>
          <p className="mt-1 text-sm text-slate-400">Quản lý nội dung hiển thị trên website</p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="space-y-4">
          {formError && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-red-600">{formError}</p>
              {versionConflict && (
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-brand-400 hover:text-brand-600"
                >
                  Tải lại trang
                </button>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-sm font-semibold text-slate-700">
              <FileText className="h-4 w-4 text-slate-400" /> Tiêu đề
            </label>
            <input
              ref={titleRef}
              type="text"
              value={formTitle}
              onChange={(e) => {
                const val = e.target.value;
                setFormTitle(val);
                if (!slugManuallyEdited && !isEdit) setFormSlug(toSlug(val));
              }}
              className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none transition-shadow focus:border-brand-400 focus:ring-2 focus:ring-brand-400/20"
              placeholder="VD: Chính sách bảo mật"
            />
          </div>

          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-sm font-semibold text-slate-700">
              <Link2 className="h-4 w-4 text-slate-400" /> Đường dẫn
            </label>
            <input
              type="text"
              value={formSlug}
              disabled={isEdit}
              onChange={(e) => { setSlugManuallyEdited(true); setFormSlug(e.target.value); }}
              onBlur={() => setFormSlug(toSlug(formSlug))}
              className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none transition-shadow focus:border-brand-400 focus:ring-2 focus:ring-brand-400/20 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500"
              placeholder="VD: chinh-sach-bao-mat"
            />
            <p className="text-xs text-slate-400">Chữ thường, không dấu, nối bằng gạch ngang. Ví dụ: huong-dan-thanh-toan.{isEdit ? " Slug không đổi sau khi tạo." : ""}</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-slate-700">Loại nội dung</label>
              <select
                value={formContentType}
                onChange={(e) => handleContentTypeChange(e.target.value)}
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-brand-400"
              >
                {CONTENT_TYPE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
              <p className="text-xs text-slate-400">Quyết định bài hiện ở đâu: chọn Hướng dẫn để bài vào cột Tìm Hiểu Thêm, Chính sách để vào cột Chính Sách.</p>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-slate-700">Nhóm chủ đề</label>
              <select
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value)}
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-brand-400"
              >
                {CATEGORY_OPTIONS.filter((o) => allowedCategories(formContentType).includes(o.value)).map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
              <p className="text-xs text-slate-400">Nhóm phân loại theo loại nội dung đã chọn. Chỉ các nhóm hợp lệ mới hiện ở đây.</p>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-slate-700">Trạng thái</label>
              <select
                value={formStatus}
                onChange={(e) => setFormStatus(e.target.value)}
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-brand-400"
              >
                {STATUS_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
              <p className="text-xs text-slate-400">Nháp: chỉ admin thấy. Đã xuất bản: hiện ngoài web. Lưu trữ: ẩn khỏi web.</p>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-slate-700">Thứ tự hiển thị</label>
              {!isEdit ? (
                <>
                  <select
                    value={orderMode}
                    onChange={(e) => setOrderMode(e.target.value as "first" | "last" | "custom")}
                    className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-brand-400"
                  >
                    <option value="first">Xuất hiện ở ĐẦU danh sách</option>
                    <option value="last">Xuất hiện ở CUỐI danh sách (Mặc định)</option>
                    <option value="custom">Tùy chỉnh vị trí cụ thể...</option>
                  </select>
                  {orderMode === "custom" && (
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={formDisplayOrder}
                      onChange={(e) => setFormDisplayOrder(e.target.value)}
                      className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-brand-400"
                      placeholder="0"
                    />
                  )}
                  <p className="text-xs text-slate-400">
                    Chọn vị trí của bài viết trong nhóm: đầu danh sách sẽ hiện trước tiên, cuối danh sách sẽ hiện sau cùng. Số càng nhỏ hiện càng lên trước.
                  </p>
                </>
              ) : (
                <>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={formDisplayOrder}
                    onChange={(e) => setFormDisplayOrder(e.target.value)}
                    className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-brand-400"
                    placeholder="0"
                  />
                  <p className="text-xs text-slate-400">Số càng nhỏ hiện càng lên trước trong menu.</p>
                </>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-slate-700">Mô tả ngắn</label>
            <textarea
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              rows={2}
              maxLength={500}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-400"
              placeholder="Mô tả ngắn hiển thị dưới tiêu đề"
            />
          </div>

          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-sm font-semibold text-slate-700">
              <ImagePlus className="h-4 w-4 text-slate-400" /> Banner
            </label>
            {(pendingBanner?.previewUrl ?? (!bannerRemoved ? formBannerUrl : "")) ? (
              <div className="flex items-start gap-3">
                <img src={pendingBanner?.previewUrl ?? formBannerUrl} alt="Banner" className="h-20 w-40 rounded-lg border border-slate-200 object-cover" />
                <div className="flex flex-col gap-2">
                  {pendingBanner && (
                    <span className="rounded-md bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-700">
                      Ảnh mới, sẽ tải lên khi bấm Lưu
                    </span>
                  )}
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-brand-400 hover:text-brand-600">
                    Thay ảnh
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp"
                      className="hidden"
                      disabled={saving}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (file) handleBannerSelect(file);
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={handleBannerRemove}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-red-500 hover:bg-red-50"
                  >
                    <X className="h-3.5 w-3.5" /> Gỡ ảnh
                  </button>
                </div>
              </div>
            ) : (
              <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-500 hover:border-brand-400 hover:text-brand-600">
                <Upload className="h-3.5 w-3.5" />
                Tải ảnh banner (JPG/PNG/WebP, tối đa 5MB) — chỉ tải lên khi bấm Lưu
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp"
                  className="hidden"
                  disabled={saving}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file) handleBannerSelect(file);
                  }}
                />
              </label>
            )}
          </div>

          <p className="border-b border-slate-200 pb-4 text-xs text-slate-400">
            Soạn thảo V2: gồm mục văn bản (tiêu đề + nội dung) và hộp đóng/mở (nhiều mục con, ngoài web khách bấm từng dòng để xem).
          </p>

          {isLegacyContent && editorMode !== "v2" && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
              <p className="text-xs text-amber-800">
                Nội dung cũ đang ở định dạng legacy. Lưu sẽ giữ nguyên định dạng này.
              </p>
              <button
                type="button"
                onClick={handleConvertToV2}
                className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
              >
                Chuyển sang định dạng V2
              </button>
            </div>
          )}

          {editorMode === "v2" ? (
            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-sm font-semibold text-slate-700">
                  <FileText className="h-4 w-4 text-slate-400" /> Nội dung (V2)
                </label>
                <div className="flex gap-2">
                  <button type="button" onClick={() => addV2Section("richtext")} className="rounded-lg border border-dashed border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-500 hover:border-brand-400 hover:text-brand-600">
                    Thêm mục văn bản
                  </button>
                  <button type="button" onClick={() => addV2Section("accordion")} className="rounded-lg border border-dashed border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-500 hover:border-brand-400 hover:text-brand-600">
                    Thêm hộp đóng/mở
                  </button>
                </div>
              </div>
              {v2Sections.length === 0 && (
                <p className="rounded-lg border border-dashed border-slate-300 px-4 py-6 text-center text-xs text-slate-400">
                  Chưa có mục nào. Hãy thêm mục văn bản hoặc accordion.
                </p>
              )}
              <div className="space-y-5">
                {v2Sections.map((section, si) => (
                  <div key={section.key} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="mb-4 flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        Mục {si + 1} · {section.type === "accordion" ? "Hộp đóng/mở" : "Văn bản"}
                      </span>
                      <div className="flex items-center gap-1">
                        <button type="button" onClick={() => moveV2Section(section.key, -1)} aria-label="Di chuyển lên" className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600">
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={() => moveV2Section(section.key, 1)} aria-label="Di chuyển xuống" className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600">
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={() => removeV2Section(section.key)} className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-red-500 transition-colors hover:bg-red-50">
                          <Trash2 className="h-3.5 w-3.5" /> Xoá mục
                        </button>
                      </div>
                    </div>
                    <div className="mb-4 space-y-1.5">
                      <label className="text-xs font-semibold text-slate-500">Tiêu đề</label>
                      <input
                        type="text"
                        value={section.title}
                        onChange={(e) => updateV2Section(section.key, { title: e.target.value })}
                        className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none transition-shadow focus:border-brand-400 focus:ring-2 focus:ring-brand-400/20"
                        placeholder="Nhập tiêu đề mục"
                      />
                    </div>
                    {section.type === "richtext" ? (
                      <RichTextEditor
                        content={section.content}
                        onChange={(html) => updateV2Section(section.key, { content: html })}
                        placeholder="Nhập nội dung..."
                        onAddPendingImages={addPendingImages}
                      />
                    ) : (
                      <div className="space-y-3">
                        {section.items.map((item, ii) => (
                          <div key={item.key} className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
                            <div className="mb-3 flex items-center justify-between gap-2">
                              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Mục con {ii + 1}</span>
                              <div className="flex items-center gap-1">
                                <button type="button" onClick={() => moveV2Item(section.key, item.key, -1)} aria-label="Di chuyển lên" className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-200 hover:text-slate-600">
                                  <ArrowUp className="h-3.5 w-3.5" />
                                </button>
                                <button type="button" onClick={() => moveV2Item(section.key, item.key, 1)} aria-label="Di chuyển xuống" className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-200 hover:text-slate-600">
                                  <ArrowDown className="h-3.5 w-3.5" />
                                </button>
                                <button type="button" onClick={() => removeV2Item(section.key, item.key)} className="inline-flex h-7 w-7 items-center justify-center rounded-md text-red-500 hover:bg-red-50">
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                            <input
                              type="text"
                              value={item.title}
                              onChange={(e) => updateV2Item(section.key, item.key, { title: e.target.value })}
                              className="mb-3 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-brand-400"
                              placeholder="Tiêu đề mục con"
                            />
                            <div className="bg-white">
                              <RichTextEditor
                                content={item.content}
                                onChange={(html) => updateV2Item(section.key, item.key, { content: html })}
                                placeholder="Nội dung mục con..."
                                onAddPendingImages={addPendingImages}
                              />
                            </div>
                          </div>
                        ))}
                        <button type="button" onClick={() => addV2Item(section.key)} className="flex items-center gap-1 rounded-lg border border-dashed border-slate-300 px-4 py-2 text-xs font-semibold text-slate-500 transition-colors hover:border-brand-400 hover:text-brand-600">
                          Thêm mục con
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : editorMode === "sections" ? (
            <div>
              <label className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-slate-700">
                <FileText className="h-4 w-4 text-slate-400" /> Nội dung
              </label>
              <div className="space-y-5">
                {sections.map((section, si) => (
                  <Fragment key={section.id}>
                  <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="mb-5 flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-400">MỤC {si + 1}</span>
                      <button type="button" onClick={() => removeSection(si)} className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-red-500 transition-colors hover:bg-red-50">
                        <Trash2 className="h-3.5 w-3.5" />
                        Xoá mục
                      </button>
                    </div>
                    <div className="mb-5 space-y-1.5">
                      <label className="text-xs font-semibold text-slate-500">Tiêu đề</label>
                      <input
                        type="text"
                        value={section.title}
                        onChange={(e) => updateSectionTitle(si, e.target.value)}
                        className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none transition-shadow focus:border-brand-400 focus:ring-2 focus:ring-brand-400/20"
                        placeholder="Nhập tiêu đề mục"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold text-slate-500">Nội dung</label>
                      </div>
                      <div className="space-y-4">
                        {section.content.map((text, ci) => (
                          <div key={ci} className="group relative">
                            <RichTextEditor
                              content={text}
                              onChange={(html) => updateContentItem(si, ci, html)}
                              placeholder="Nhập nội dung..."
                              onAddPendingImages={addPendingImages}
                            />
                            {section.content.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeContentItem(si, ci)}
                                className="absolute -right-2 -top-2 hidden h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[10px] text-white group-hover:flex"
                              >
                                ×
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="mt-4">
                      <button type="button" onClick={() => addContentItem(si)} className="flex items-center gap-1 rounded-lg border border-dashed border-slate-300 px-4 py-2 text-xs font-semibold text-slate-500 transition-colors hover:border-brand-400 hover:text-brand-600">
                        <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" /></svg>
                        Thêm đoạn
                      </button>
                    </div>
                  </div>
                  </Fragment>
                ))}
              </div>
              <div className="mt-5">
                <button type="button" onClick={addSection} className="flex items-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-500 transition-colors hover:border-brand-400 hover:text-brand-600">
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" /></svg>
                  Thêm mục
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-sm font-semibold text-slate-700">
                <FileText className="h-4 w-4 text-slate-400" /> Nội dung
              </label>
              <RichTextEditor
                content={singleContent}
                onChange={setSingleContent}
                placeholder="Soạn nội dung trang..."
                onAddPendingImages={addPendingImages}
                showHeadings
              />
            </div>
          )}

          <hr className="border-slate-200" />
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <Button variant="ghost" onClick={handleImportFile}><Upload className="mr-1.5 h-4 w-4" /> Import file</Button>
            <div className="flex items-center gap-3">
              {isEdit && loadedSlug && (
                <a
                  href={`${formContentType === "GUIDE" ? "/huong-dan" : "/policies"}/${loadedSlug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-500 hover:text-brand-600"
                >
                  <Eye className="h-4 w-4" /> Xem trước
                </a>
              )}
              <Button variant="ghost" onClick={() => navigate("/admin/cms-pages")}>Huỷ</Button>
              <div className="flex flex-col items-end gap-1">
                {saving && uploadProgress && uploadProgress.total > 0 && (
                  <span className="text-xs font-medium text-slate-500">
                    Đang tải ảnh… {Math.round((uploadProgress.loaded / uploadProgress.total) * 100)}%
                    {uploadProgress.count > 0 ? ` (${uploadProgress.count} ảnh)` : ""}
                  </span>
                )}
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="rounded-lg bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-brand-700 disabled:opacity-50"
                >
                  {saving ? "Đang lưu..." : "Lưu"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
