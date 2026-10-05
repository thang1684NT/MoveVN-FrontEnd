function upsertMeta(selector: string, create: () => HTMLMetaElement) {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = create();
    document.head.appendChild(el);
  }
  return el;
}

export type CmsSeoInput = {
  title: string;
  description?: string | null;
  canonicalPath?: string;
  image?: string | null;
};

/**
 * SPA-level metadata only (no SSR/prerender in this project).
 * Updates document title + description/canonical/OpenGraph tags.
 */
export function setCmsPageMeta({ title, description, canonicalPath, image }: CmsSeoInput) {
  document.title = `${title} | MoveVN`;

  if (description) {
    upsertMeta('meta[name="description"]', () => {
      const el = document.createElement("meta");
      el.setAttribute("name", "description");
      return el;
    }).setAttribute("content", description.slice(0, 160));
  }

  if (canonicalPath) {
    let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = document.createElement("link");
      link.setAttribute("rel", "canonical");
      document.head.appendChild(link);
    }
    link.setAttribute("href", canonicalPath);
  }

  const og: Array<[string, string | null | undefined]> = [
    ["og:title", title],
    ["og:description", description],
    ["og:image", image],
  ];
  for (const [property, content] of og) {
    if (!content) continue;
    upsertMeta(`meta[property="${property}"]`, () => {
      const el = document.createElement("meta");
      el.setAttribute("property", property);
      return el;
    }).setAttribute("content", property === "og:description" ? content.slice(0, 160) : content);
  }
}
