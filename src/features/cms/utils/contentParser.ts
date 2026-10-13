import type {
  CmsAccordionItem,
  CmsSection,
  CmsTocItem,
  ParsedCmsContent,
} from "@/features/cms/types";

let sectionIdCounter = 0;

export function generateSectionId(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return base || `section-${++sectionIdCounter}`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Legacy Schema A: JSON array [{ id, title, content[] }]. Returns null when not applicable. */
function parseLegacyJsonArray(content: string): CmsSection[] | null {
  try {
    const parsed: unknown = JSON.parse(content);
    if (!Array.isArray(parsed) || !parsed.length) return null;
    const ids = new Set<string>();
    const sections: CmsSection[] = [];
    for (const raw of parsed) {
      if (typeof raw !== "object" || raw === null) return null;
      const item = raw as Record<string, unknown>;
      const title = typeof item.title === "string" ? item.title : typeof item.Title === "string" ? item.Title : "";
      let id =
        typeof item.id === "string" && item.id
          ? item.id
          : typeof item.Id === "string" && item.Id
            ? item.Id
            : "";
      if (!id || ids.has(id)) id = generateSectionId(title);
      ids.add(id);
      const rawContent = Array.isArray(item.content)
        ? item.content
        : Array.isArray(item.Content)
          ? item.Content
          : null;
      if (rawContent === null) return null;
      const html = rawContent
        .map((part) => {
          if (typeof part !== "string") return "";
          if (part.startsWith("<")) return part;
          if (part.startsWith("–") || part.startsWith("•"))
            return `<ul><li>${escapeHtml(part.substring(2).trim())}</li></ul>`;
          if (part === "") return "<div><br></div>";
          return `<p>${escapeHtml(part)}</p>`;
        })
        .join("\n");
      sections.push({ kind: "richtext", id, title, html });
    }
    return sections;
  } catch {
    return null;
  }
}

function asNonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value ? value : null;
}

/** V2 envelope: { version, sections: [{ id, type, title, content?, items? }] }. Returns null when not applicable. */
function parseV2Envelope(content: string): CmsSection[] | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return null;
  const envelope = parsed as Record<string, unknown>;
  if (!Array.isArray(envelope.sections)) return null;
  const ids = new Set<string>();
  const sections: CmsSection[] = [];
  for (const raw of envelope.sections) {
    if (typeof raw !== "object" || raw === null) return null;
    const item = raw as Record<string, unknown>;
    const title = asNonEmptyString(item.title) ?? "";
    let id = asNonEmptyString(item.id) ?? "";
    if (!id || ids.has(id)) id = generateSectionId(title || "section");
    ids.add(id);
    const type = asNonEmptyString(item.type) ?? "richtext";
    if (type === "accordion") {
      const items: CmsAccordionItem[] = [];
      const itemIds = new Set<string>();
      if (Array.isArray(item.items)) {
        for (const rawChild of item.items) {
          if (typeof rawChild !== "object" || rawChild === null) continue;
          const child = rawChild as Record<string, unknown>;
          const childTitle = asNonEmptyString(child.title) ?? "";
          let childId = asNonEmptyString(child.id) ?? "";
          if (!childId || itemIds.has(childId)) childId = generateSectionId(childTitle || "item");
          itemIds.add(childId);
          items.push({
            id: childId,
            title: childTitle,
            content: asNonEmptyString(child.content) ?? "",
          });
        }
      }
      sections.push({ kind: "accordion", id, title, items });
    } else if (type === "richtext") {
      sections.push({ kind: "richtext", id, title, html: asNonEmptyString(item.content) ?? "" });
    } else {
      // Unknown future section type: keep a safe, visible fallback instead of crashing.
      sections.push({
        kind: "richtext",
        id,
        title,
        html: `<p>${escapeHtml(`N\u1ED9i dung t\u1EA1m th\u1EDDi ch\u01B0a \u0111\u01B0\u1EE3c h\u1ED7 tr\u1EE3 hi\u1EC3n th\u1ECB (lo\u1EA1i: ${type}).`)}</p>`,
      });
    }
  }
  return sections;
}

export function parseHtmlHeadings(html: string): { html: string; toc: CmsTocItem[] } {
  const toc: CmsTocItem[] = [];
  let idCounter = 0;

  const result = html.replace(/<h([23])([^>]*)>(.*?)<\/h\1>/gi, (_match, level, attrs, content) => {
    const text = content.replace(/<[^>]*>/g, "").trim();
    const rawId =
      text
        .toLowerCase()
        .replace(/đ/g, "d")
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || `heading-${idCounter}`;
    const id = toc.some((t) => t.id === rawId) ? `${rawId}-${idCounter}` : rawId;

    toc.push({ id, text, level: parseInt(level) });
    idCounter++;

    if (/\bid=/.test(attrs)) return _match;
    return `<h${level} id="${id}"${attrs}>${content}</h${level}>`;
  });

  return { html: result, toc };
}

export function hasHeadings(html: string): boolean {
  return /<h[23][^>]*>/i.test(html);
}

/**
 * Normalize every supported CMS content format into a common representation.
 * Never throws: invalid content falls back to generic HTML.
 */
export function parseCmsContent(content: string, pageTitle: string): ParsedCmsContent {
  if (!content) return { sections: [], toc: [] };

  const v2 = parseV2Envelope(content);
  if (v2) return { sections: v2, toc: [] };

  const legacy = parseLegacyJsonArray(content);
  if (legacy) return { sections: legacy, toc: [] };

  if (hasHeadings(content)) {
    const { html, toc } = parseHtmlHeadings(content);
    return {
      sections: [{ kind: "richtext", id: "page", title: pageTitle, html, bare: true }],
      toc,
    };
  }

  return {
    sections: content.trim() ? [{ kind: "richtext", id: "page", title: pageTitle, html: content, bare: true }] : [],
    toc: [],
  };
}
