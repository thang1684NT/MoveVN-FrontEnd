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
    <div className={cn("divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white dark:divide-neutral-800 dark:border-neutral-800 dark:bg-neutral-950/70", className)}>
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
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-400 dark:text-gray-200 dark:hover:bg-neutral-800/60"
            >
              <span className="min-w-0 flex-1">{item.title}</span>
              <ChevronDown
                className={cn("h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200", open && "rotate-180")}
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
                <div className="min-w-0 overflow-hidden px-4 pb-4 text-sm leading-7 text-slate-600 dark:text-gray-400">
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
