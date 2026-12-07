import { ChevronDown } from "lucide-react";
import { useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/utils/cn";
import { useOperationsScope } from "@/components/operations/operationsContext";
import { useMemberScope } from "@/components/dashboard/memberContext";
import FloatingDropdownMenu, { type FloatingDropdownOption } from "./FloatingDropdownMenu";

type FormDropdownOption = FloatingDropdownOption;

type FormDropdownProps = {
  value: string;
  options: FormDropdownOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
  menuClassName?: string;
  id?: string;
  searchable?: boolean;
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
  menuClassName,
  id,
  searchable = false,
  "aria-label": ariaLabel,
}: FormDropdownProps) {
  const { t } = useTranslation("common");
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const operationScope = useOperationsScope();
  const memberScope = useMemberScope();
  const operations = operationScope ?? memberScope;
  const current = options.find((option) => option.value === value);
  const resolvedPlaceholder = placeholder ?? t("selectPlaceholder");

  return (
    <div className={cn("relative mt-1", className)} ref={rootRef}>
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
      <FloatingDropdownMenu
        menuId={menuId}
        open={open && !disabled}
        anchorRef={rootRef}
        options={options}
        value={value}
        searchable={searchable}
        menuClassName={menuClassName}
        listbox={!!operations}
        ariaLabel={operations ? ariaLabel ?? t("selectListAriaLabel") : undefined}
        onSelect={(next) => { onChange(next); setOpen(false); }}
        onClose={() => setOpen(false)}
      />
    </div>
  );
}
