import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

type Option = { value: string; label: string; description?: string };

export default function DisputeSelect({ label, value, options, onChange, disabled = false }: {
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const selected = options.find(option => option.value === value);
  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  useEffect(() => {
    if (open) root.current?.querySelector<HTMLElement>(`[data-option-index="${active}"]`)?.focus();
  }, [open, active]);
  function choose(option: Option) {
    onChange(option.value);
    setOpen(false);
    trigger.current?.focus();
  }
  return <div ref={root} className="dispute-select" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }} onKeyDownCapture={event => {
    if (open && event.key === "Escape") { event.preventDefault(); event.stopPropagation(); setOpen(false); trigger.current?.focus(); }
  }}>
    <span id={`${id}-label`} className="block text-sm font-medium text-text-secondary">{label}</span>
    <button ref={trigger} type="button" disabled={disabled} aria-labelledby={`${id}-label`} aria-describedby={`${id}-value`} aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? `${id}-options` : undefined} className="dispute-select-trigger" onClick={() => { setActive(Math.max(0, options.findIndex(option => option.value === value))); setOpen(current => !current); }} onKeyDown={event => {
      if (["ArrowDown", "ArrowUp"].includes(event.key)) { event.preventDefault(); setActive(Math.max(0, options.findIndex(option => option.value === value))); setOpen(true); }
    }}>
      <span id={`${id}-value`} className="min-w-0 flex-1 text-left">{selected?.label}</span><ChevronDown aria-hidden="true" className={`h-4 w-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
    </button>
    {open && <div id={`${id}-options`} role="listbox" aria-labelledby={`${id}-label`} className="dispute-select-options" onKeyDown={event => {
      const moves: Record<string, number> = { ArrowDown: (active + 1) % options.length, ArrowUp: (active - 1 + options.length) % options.length, Home: 0, End: options.length - 1 };
      if (event.key in moves) { event.preventDefault(); setActive(moves[event.key]); }
    }}>
      {options.map((option, index) => <button key={option.value} data-option-index={index} type="button" role="option" aria-selected={option.value === value} tabIndex={active === index ? 0 : -1} className="dispute-select-option" onClick={() => choose(option)}>
        <span className="min-w-0 flex-1 text-left"><span className="block font-medium">{option.label}</span>{option.description && <span className="mt-1 block text-xs leading-relaxed text-text-secondary">{option.description}</span>}</span>
        {option.value === value && <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />}
      </button>)}
    </div>}
  </div>;
}
