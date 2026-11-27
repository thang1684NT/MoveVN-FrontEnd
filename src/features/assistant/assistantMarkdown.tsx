import type { ReactNode } from "react";

// Render nội dung AI trả về (dạng markdown đơn giản) thành React nodes an toàn:
// React tự escape text, không dùng dangerouslySetInnerHTML; link chỉ render khi là http(s).

const INLINE_RE = /(\*\*[^*\n]+\*\*|`[^`\n]+`|\[[^\]\n]+\]\((?:https?:\/\/)[^)\s]+\))/g;
const ORDERED_RE = /^\s*\d+[.)]\s+/;
const UNORDERED_RE = /^\s*[-*•]\s+/;

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  return text.split(INLINE_RE).map((part, index) => {
    if (part === "") return null;
    const key = `${keyPrefix}-${index}`;
    const bold = /^\*\*([^*\n]+)\*\*$/.exec(part);
    if (bold) return <strong key={key}>{bold[1]}</strong>;
    const code = /^`([^`\n]+)`$/.exec(part);
    if (code) return <code key={key} className="rounded bg-surface-subtle px-1 py-0.5">{code[1]}</code>;
    const link = /^\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)$/.exec(part);
    if (link) return <a key={key} href={link[2]} target="_blank" rel="noopener noreferrer" className="font-medium text-emerald-700 underline">{link[1]}</a>;
    return <span key={key}>{part}</span>;
  });
}

export function AssistantMarkdown({ content }: { content: string }) {
  const lines = content.split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (!trimmed) { i++; continue; }

    if (ORDERED_RE.test(trimmed)) {
      const items: ReactNode[] = [];
      while (i < lines.length && ORDERED_RE.test(lines[i].trim())) {
        const body = lines[i].trim().replace(ORDERED_RE, "");
        items.push(<li key={i}>{renderInline(body, `ol-${key}-${i}`)}</li>);
        i++;
      }
      blocks.push(<ol key={`ol-${key}`} className="my-1 list-decimal space-y-1 pl-5">{items}</ol>);
      key++;
      continue;
    }

    if (UNORDERED_RE.test(trimmed)) {
      const items: ReactNode[] = [];
      while (i < lines.length && UNORDERED_RE.test(lines[i].trim())) {
        const body = lines[i].trim().replace(UNORDERED_RE, "");
        items.push(<li key={i}>{renderInline(body, `ul-${key}-${i}`)}</li>);
        i++;
      }
      blocks.push(<ul key={`ul-${key}`} className="my-1 list-disc space-y-1 pl-5">{items}</ul>);
      key++;
      continue;
    }

    const nodes: ReactNode[] = [];
    while (i < lines.length && lines[i].trim() !== "" && !ORDERED_RE.test(lines[i].trim()) && !UNORDERED_RE.test(lines[i].trim())) {
      if (nodes.length > 0) nodes.push(<br key={`br-${key}-${nodes.length}`} />);
      for (const node of renderInline(lines[i], `p-${key}-${i}`)) nodes.push(node);
      i++;
    }
    blocks.push(<p key={`p-${key}`} className="break-words leading-6 [overflow-wrap:anywhere]">{nodes}</p>);
    key++;
  }

  return <div className="space-y-1.5">{blocks}</div>;
}
