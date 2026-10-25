import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/utils/cn";

export type AccordionItemData = {
  id: string;
  title: React.ReactNode;
  content: React.ReactNode;
};

type AccordionProps = {
  items: AccordionItemData[];
  defaultOpenFirst?: boolean;
  className?: string;
};

export default function Accordion({ items, defaultOpenFirst = false, className = "" }: AccordionProps) {
  const baseId = useId().replace(/[^a-zA-Z0-9-_]/g, "");
  const [openIds, setOpenIds] = useState<Set<string>>(() =>
    defaultOpenFirst && items.length ? new Set([items[0].id]) : new Set(),
  );

  function toggle(id: string) {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className={cn("divide-y divide-ui-border overflow-hidden rounded-xl border border-ui-border bg-surface-card dark:divide-ui-border dark:border-ui-border dark:bg-surface-base/70", className)}>
      {items.map((item) => {
        const open = openIds.has(item.id);
        const buttonId = `${baseId}-${item.id}-button`;
        const panelId = `${baseId}-${item.id}-panel`;
        return (
          <div key={item.id}>
            <button
              type="button"
              id={buttonId}
              aria-expanded={open}
              aria-controls={panelId}
              onClick={() => toggle(item.id)}
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-semibold text-text-primary transition-colors hover:bg-surface-base focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-400 dark:text-text-secondary dark:hover:bg-surface-elevated/60"
            >
              <span className="min-w-0 flex-1">{item.title}</span>
              <ChevronDown
                className={cn("h-4 w-4 shrink-0 text-text-muted transition-transform duration-200", open && "rotate-180")}
              />
            </button>
            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              hidden={!open}
              className="grid transition-all duration-200"
            >
              {open && (
                <div className="min-w-0 overflow-hidden px-4 pb-4 text-sm leading-7 text-text-secondary dark:text-text-muted">
                  {item.content}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
