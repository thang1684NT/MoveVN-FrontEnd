import { ChevronDown } from "lucide-react";
import { useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import useClickOutside from "@/hooks/useClickOutside";
import { cn } from "@/utils/cn";
import { useOperationsScope } from "@/components/operations/operationsContext";

type FormDropdownOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

type FormDropdownProps = {
  value: string;
  options: FormDropdownOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
  id?: string;
  "aria-label"?: string;
};

export default function FormDropdown({
  value,
  options,
  onChange,
  placeholder,
  disabled = false,
  className,
  triggerClassName,
  id,
  "aria-label": ariaLabel,
}: FormDropdownProps) {
  const { t } = useTranslation("common");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const operations = useOperationsScope();
  const current = options.find((option) => option.value === value);
  const resolvedPlaceholder = placeholder ?? t("selectPlaceholder");

  useClickOutside(ref, () => setOpen(false));

  return (
    <div className={cn("relative mt-1", className)} ref={ref}>
      <button
        type="button"
        id={id}
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-haspopup={operations ? "listbox" : undefined}
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={event => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
            requestAnimationFrame(() => {
              const choices = ref.current?.querySelectorAll<HTMLButtonElement>('[data-dropdown-option]:not(:disabled)');
              const selected = ref.current?.querySelector<HTMLButtonElement>('[data-dropdown-option][data-selected="true"]:not(:disabled)');
              (selected ?? choices?.[event.key === "ArrowUp" ? choices.length - 1 : 0])?.focus();
            });
          }
        }}
        className={cn(
          "ui-control flex min-h-11 w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm leading-normal outline-none hover:border-ui-border-strong hover:bg-surface-hover focus:border-primary focus:ring-4 focus:ring-primary-subtle disabled:cursor-not-allowed disabled:opacity-50",
          triggerClassName,
        )}
      >
        <span className={current ? "truncate" : "truncate text-text-muted"}>{current?.label ?? resolvedPlaceholder}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-text-muted transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && !disabled && (
        <div id={menuId} role={operations ? "listbox" : undefined} aria-label={operations ? ariaLabel ?? t("selectListAriaLabel") : undefined} className="dropdown-scrollbar absolute left-0 top-full z-50 mt-1 max-h-72 w-full overflow-auto rounded-md border border-ui-border bg-surface-card py-1 shadow-xl shadow-slate-950/10"
          onKeyDown={event => {
            const choices = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[data-dropdown-option]:not(:disabled)'));
            const index = choices.indexOf(document.activeElement as HTMLButtonElement);
            if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
              event.preventDefault();
              choices[event.key === "Home" ? 0 : event.key === "End" ? choices.length - 1 : (index + (event.key === "ArrowDown" ? 1 : -1) + choices.length) % choices.length]?.focus();
            } else if (event.key === "Escape") {
              event.preventDefault(); event.stopPropagation(); setOpen(false); ref.current?.querySelector<HTMLButtonElement>(":scope > button")?.focus();
            } else if (event.key === "Tab") setOpen(false);
          }}>
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role={operations ? "option" : undefined}
              aria-selected={operations ? option.value === value : undefined}
              data-dropdown-option=""
              data-selected={option.value === value}
              disabled={option.disabled}
              onClick={() => {
                if (option.disabled) return;
                onChange(option.value);
                setOpen(false);
                ref.current?.querySelector<HTMLButtonElement>(":scope > button")?.focus();
              }}
              className={cn(
                "flex w-full items-center px-3 py-1.5 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:text-text-muted",
                option.value === value ? "bg-brand-100 font-medium text-brand-700" : "text-text-secondary hover:bg-brand-50 hover:text-brand-700",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
