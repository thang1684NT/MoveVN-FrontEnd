import Accordion from "@/components/common/Accordion";
import { sanitizeCmsHtml } from "@/features/cms/utils/sanitize";
import type { CmsSection } from "@/features/cms/types";

function Html({ html, className = "" }: { html: string; className?: string }) {
  return <div className={className} dangerouslySetInnerHTML={{ __html: sanitizeCmsHtml(html) }} />;
}

const RICH_TEXT_CLASS =
  "text-sm leading-7 text-text-secondary dark:text-text-muted [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:mt-1 [&_a]:text-brand-600 [&_a]:underline dark:[&_a]:text-brand-400 [&_table]:w-full [&_table]:border-collapse [&_th]:border [&_th]:border-ui-border [&_th]:bg-surface-base [&_th]:px-3 [&_th]:py-2 [&_td]:border [&_td]:border-ui-border [&_td]:px-3 [&_td]:py-2 [&_img]:max-w-full [&_img]:rounded-lg";

export default function SectionRenderer({ section }: { section: CmsSection }) {
  if (section.kind === "accordion") {
    if (!section.items.length) return null;
    return (
      <section id={section.id} aria-label={section.title || undefined} className="scroll-mt-28">
        {section.title ? (
          <h2 className="mb-3 text-base font-bold uppercase tracking-wider text-text-primary dark:text-white">
            {section.title}
          </h2>
        ) : null}
        <Accordion
          defaultOpenFirst
          items={section.items.map((item) => ({
            id: item.id,
            title: item.title || item.id,
            content: <Html html={item.content} />,
          }))}
        />
      </section>
    );
  }

  if (section.bare) {
    return (
      <article className="prose prose-slate max-w-none overflow-hidden dark:prose-invert">
        <Html html={section.html} />
      </article>
    );
  }

  return (
    <article
      id={section.id}
      className="scroll-mt-28 rounded-xl border border-ui-border bg-surface-card p-6 shadow-sm dark:border-ui-border dark:bg-surface-base/70"
    >
      {section.title ? (
        <h2 className="text-base font-bold uppercase tracking-wider text-text-primary dark:text-white">
          {section.title}
        </h2>
      ) : null}
      <Html html={section.html} className={`mt-4 space-y-3 ${RICH_TEXT_CLASS}`} />
    </article>
  );
}
