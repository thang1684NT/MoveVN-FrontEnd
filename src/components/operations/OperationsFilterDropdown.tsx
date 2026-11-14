import { ChevronDown } from "lucide-react";
import { useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import FloatingDropdownMenu, { type FloatingDropdownOption } from "@/components/common/FloatingDropdownMenu";

type OperationsFilterDropdownProps = {
  value: string;
  label: string;
  options: FloatingDropdownOption[];
  onChange: (value: string) => void;
};

export default function OperationsFilterDropdown({ value, label, options, onChange }: OperationsFilterDropdownProps) {
  const { t } = useTranslation("admin");
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const current = options.find((option) => option.value === value);

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-haspopup="listbox"
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
          }
        }}
        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-ui-border-strong bg-surface-card px-2.5 text-sm text-text-secondary transition-colors hover:bg-surface-base"
      >
        <span className="text-xs text-text-muted">{label}:</span>
        <span className="font-medium">{current?.label ?? t("ui.all")}</span>
        <ChevronDown className={`h-3.5 w-3.5 text-text-muted transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      <FloatingDropdownMenu
        menuId={menuId}
        open={open}
        anchorRef={rootRef}
        options={options}
        value={value}
        listbox
        ariaLabel={label}
        menuClassName="ops-card"
        onSelect={(next) => { onChange(next); setOpen(false); }}
        onClose={() => setOpen(false)}
      />
    </div>
  );
}
