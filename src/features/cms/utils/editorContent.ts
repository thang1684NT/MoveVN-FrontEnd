// Shared helpers for the admin CMS content editor (VI + EN translations).
// Supports three formats that exist in production data:
// - v2 envelope: { version?, sections: [{ id, type: "richtext"|"accordion", title, content|items[] }] }
// - legacy schema A: [{ id, title, content: string[] }]
// - legacy HTML: raw HTML string

import i18n from "@/i18n";

export type Section = { id: string; title: string; content: string[] };

export type V2AccordionItem = { key: string; id: string; title: string; content: string };

export type V2Section =
  | { key: string; id: string; type: "richtext"; title: string; content: string }
  | { key: string; id: string; type: "accordion"; title: string; items: V2AccordionItem[] };

export type EditorMode = "sections" | "single" | "v2";

export type EditorContent = {
  title: string;
  description: string;
  content: string;
};

let sectionCounter = 0;

export function generateId(title: string) {
  const base = title
    .toLowerCase()
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return base || `section-${++sectionCounter}`;
}

export function isHtmlContent(content: string): boolean {
  const trimmed = content.trim();
  return trimmed.startsWith("<") || !trimmed.startsWith("[");
}

export function parseContent(content: string): Section[] {
  try {
    const parsed = JSON.parse(content);
    if (Array.isArray(parsed)) {
      const ids = new Set<string>();
      return parsed.map((s: any) => {
        const title = s.title ?? s.Title ?? "";
        let id = s.id ?? s.Id ?? "";
        if (!id || ids.has(id)) id = generateId(title);
        ids.add(id);
        return { id, title, content: s.content ?? s.Content ?? [] };
      });
    }
  } catch { /* not JSON */ }
  return [];
}

export function sectionsToJson(sections: Section[]): string {
  return JSON.stringify(
    sections.map((s) => ({
      id: s.id || generateId(s.title),
      title: s.title,
      content: s.content,
    })),
  );
}

let v2KeyCounter = 0;

export function v2Key() {
  v2KeyCounter += 1;
  return `v2-${Date.now().toString(36)}-${v2KeyCounter}`;
}

export function isV2EnvelopeContent(content: string): boolean {
  try {
    const parsed: unknown = JSON.parse(content);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return false;
    const sections = (parsed as Record<string, unknown>).sections;
    return Array.isArray(sections);
  } catch {
    return false;
  }
}

export function v2FromEnvelope(content: string): V2Section[] {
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

export function v2ToEnvelopeJson(sections: V2Section[]): string {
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

export function legacySectionsToV2(sections: Section[]): V2Section[] {
  return sections.map((s) => ({
    key: v2Key(),
    id: s.id || generateId(s.title),
    type: "richtext" as const,
    title: s.title,
    content: s.content.join("\n"),
  }));
}

export function validateV2Sections(sections: V2Section[]): string | null {
  const t = (key: string, options?: Record<string, unknown>) =>
    i18n.t(key, { ns: "admin", ...options });
  if (!sections.length) return t("cmsEditor.validation.noSections");
  for (let i = 0; i < sections.length; i++) {
    const s = sections[i];
    if (!s.title.trim()) return t("cmsEditor.validation.sectionMissingTitle", { index: i + 1 });
    if (s.type === "accordion") {
      if (!s.items.length) return t("cmsEditor.validation.sectionNoItems", { title: s.title });
      for (let j = 0; j < s.items.length; j++) {
        if (!s.items[j].title.trim()) {
          return t("cmsEditor.validation.itemMissingTitle", { index: j + 1, title: s.title });
        }
      }
    } else if (!s.content.trim()) {
      return t("cmsEditor.validation.sectionNoContent", { title: s.title });
    }
  }
  return null;
}
